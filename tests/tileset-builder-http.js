/* Tileset Builder runtime checks: demo sheet, slice, atlas, tagging,
   PNG/JSON export, and reload persistence at 390 and 1440. */
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.normalize(path.join(root, u));
  if (!f.startsWith(path.normalize(root)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

let failures = 0;
function check(name, ok, detail = '') { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); if (!ok) failures++; }
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const vp of [{ name: '390', w: 390, h: 844, m: true }, { name: '1440', w: 1440, h: 900, m: false }]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      page.on('console', m => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|ERR_ABORTED/i.test(t)) return;
        errors.push('console: ' + t.slice(0, 100));
      });
      await page.setViewport({ width: vp.w, height: vp.h, isMobile: vp.m, hasTouch: vp.m });
      await page.evaluateOnNewDocument(() => {
        try {
          if (!sessionStorage.getItem('__tb_seeded')) {
            localStorage.clear();
            try { indexedDB.deleteDatabase('jvds-tileset'); } catch (e) {}
            localStorage.setItem('jvds-cookie-consent', 'accepted');
            localStorage.setItem('jvds_mascot_coach_dismissed', '1');
            sessionStorage.setItem('__tb_seeded', '1');
          }
        } catch (e) {}
      });
      await page.goto(base + '/tools/tileset-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForSelector('#demoBtn', { timeout: 15000 });
      await sleep(500);
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline').catch(() => {});

      const shell = await page.evaluate(() => ({
        title: document.title,
        ember: /Ember/i.test(document.body.textContent),
        overflow: document.documentElement.scrollWidth - window.innerWidth
      }));
      check(vp.name + ': title names the tool', /Tileset Builder/i.test(shell.title), shell.title);
      check(vp.name + ': Ember is present', shell.ember);
      check(vp.name + ': no horizontal overflow', shell.overflow <= 2, String(shell.overflow));

      await page.click('#demoBtn');
      await page.waitForFunction(() => document.querySelectorAll('#sourceGrid .src-tile').length > 10, { timeout: 5000 });
      const sourceCount = await page.$$eval('#sourceGrid .src-tile', els => els.length);
      check(vp.name + ': demo sheet slices into tiles', sourceCount >= 16, String(sourceCount));

      await page.click('#sourceGrid .src-tile');
      await page.waitForFunction(() => document.querySelectorAll('#atlasList .atlas-item').length === 1, { timeout: 3000 });
      const metaShown = await page.evaluate(() => !document.getElementById('tileMeta').hidden);
      check(vp.name + ': clicking a tile adds it and opens its details', metaShown);

      await page.click('#addAllBtn');
      await page.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 5000 }, sourceCount);
      const atlasCount = await page.$$eval('#atlasList .atlas-item', els => els.length);
      check(vp.name + ': add all fills the atlas', atlasCount === sourceCount, atlasCount + '/' + sourceCount);

      await page.evaluate(() => {
        const n = document.getElementById('tileName');
        n.value = 'Grass'; n.dispatchEvent(new Event('input', { bubbles: true }));
        const tag = document.getElementById('tileTag');
        tag.value = 'terrain'; tag.dispatchEvent(new Event('change', { bubbles: true }));
        const solid = document.getElementById('tileSolid');
        solid.checked = true; solid.dispatchEvent(new Event('change', { bubbles: true }));
      });

      const exported = await page.evaluate(async () => {
        const orig = HTMLAnchorElement.prototype.click;
        let href = '', name = '';
        HTMLAnchorElement.prototype.click = function () { href = this.href; name = this.download; };
        document.getElementById('exportJson').click();
        HTMLAnchorElement.prototype.click = orig;
        const text = href ? await (await fetch(href)).text() : '';
        let data = null; try { data = JSON.parse(text); } catch (e) {}
        return { name, data, len: text.length };
      });
      check(vp.name + ': JSON export downloads', /\.json$/.test(exported.name) && exported.len > 20, exported.name);
      check(vp.name + ': JSON has the atlas schema', !!exported.data && exported.data.app === 'jvds-tileset' && exported.data.tileSize === 16 && Array.isArray(exported.data.tiles) && exported.data.tiles.length === sourceCount, JSON.stringify(exported.data && { app: exported.data.app, n: exported.data.tiles && exported.data.tiles.length }));
      check(vp.name + ': JSON embeds a clean atlas', !!exported.data && /^data:image\/png;base64,/.test(exported.data.image || ''), exported.data && String(exported.data.image || '').slice(0, 24));
      check(vp.name + ': tile name and solid flag are saved', !!exported.data && exported.data.tiles[0].name === 'Grass' && exported.data.tiles[0].solid === true, JSON.stringify(exported.data && exported.data.tiles[0]));

      const png = await page.evaluate(async () => {
        const orig = HTMLAnchorElement.prototype.click;
        let href = '', name = '';
        HTMLAnchorElement.prototype.click = function () { href = this.href; name = this.download; };
        document.getElementById('exportPng').click();
        await new Promise(r => setTimeout(r, 500));
        HTMLAnchorElement.prototype.click = orig;
        if (!href) return { name: '', bytes: 0 };
        const blob = await (await fetch(href)).blob();
        return { name, bytes: blob.size };
      });
      check(vp.name + ': PNG export downloads an atlas', /\.png$/.test(png.name) && png.bytes > 100, png.name + ' ' + png.bytes + 'b');

      // Autosave + reload restores the sheet and atlas.
      await sleep(700);
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction(() => document.querySelectorAll('#sourceGrid .src-tile').length > 10, { timeout: 8000 }).catch(() => {});
      const restored = await page.evaluate(() => ({
        source: document.querySelectorAll('#sourceGrid .src-tile').length,
        atlas: document.querySelectorAll('#atlasList .atlas-item').length
      }));
      check(vp.name + ': reload restores the sheet and atlas', restored.source === sourceCount && restored.atlas === sourceCount, JSON.stringify(restored));

      check(vp.name + ': no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // ── parity features: rename/filter, autotile, duplicates, undo, engine exports, re-import ──
    const seed = async (page) => {
      await page.evaluateOnNewDocument(() => {
        try {
          localStorage.clear();
          try { indexedDB.deleteDatabase('jvds-tileset'); } catch (e) {}
          localStorage.setItem('jvds-cookie-consent', 'accepted');
          localStorage.setItem('jvds_mascot_coach_dismissed', '1');
        } catch (e) {}
      });
    };
    const grab = (page, selector) => page.evaluate(async (sel) => {
      const orig = HTMLAnchorElement.prototype.click;
      let href = '', name = '';
      HTMLAnchorElement.prototype.click = function () { href = this.href; name = this.download; };
      document.querySelector(sel).click();
      HTMLAnchorElement.prototype.click = orig;
      const text = href ? await (await fetch(href)).text() : '';
      return { name, text };
    }, selector);

    const page2 = await browser.newPage();
    const errors2 = [];
    page2.on('pageerror', e => errors2.push('pageerror: ' + e.message));
    page2.on('console', m => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|ERR_ABORTED/i.test(t)) return;
      errors2.push('console: ' + t.slice(0, 100));
    });
    await page2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await seed(page2);
    await page2.goto(base + '/tools/tileset-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page2.waitForSelector('#demoBtn', { timeout: 15000 });
    await sleep(400);
    if (await page2.$('#cookie-decline')) await page2.click('#cookie-decline').catch(() => {});
    await page2.click('#demoBtn');
    await page2.waitForFunction(() => document.querySelectorAll('#sourceGrid .src-tile').length > 10, { timeout: 5000 });
    const baseCount = await page2.$$eval('#sourceGrid .src-tile', els => els.length);
    await page2.click('#addAllBtn');
    await page2.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 5000 }, baseCount);

    // Rename the selected tile, then filter by name.
    await page2.evaluate(() => {
      const li = document.querySelector('#atlasList .atlas-item');
      li.click();
      const n = document.getElementById('tileName');
      n.value = 'Grass'; n.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page2.evaluate(() => {
      const f = document.getElementById('filterText');
      f.value = 'grass'; f.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const filtered = await page2.$$eval('#atlasList .atlas-item', els => els.length);
    check('features: name filter narrows the atlas', filtered === 1, String(filtered));
    await page2.evaluate(() => {
      const f = document.getElementById('filterText');
      f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true }));
    });

    // Autotile: assign the selected tile to the first mask slot and paint the preview.
    await page2.click('#autotileSlots .mask-slot');
    await page2.waitForFunction(() => document.querySelectorAll('#autotileSlots .mask-slot.filled').length > 0, { timeout: 3000 });
    check('features: mask slot accepts the selected tile', true);
    await page2.$$eval('#autotileSlots .mask-slot', els => els[els.length - 1].click());
    await page2.waitForFunction(() => document.querySelectorAll('#autotileSlots .mask-slot.filled').length > 1, { timeout: 3000 }).catch(() => {});
    await page2.click('#autoFillBtn');
    const painted = await page2.evaluate(() => {
      const c = document.getElementById('autotilePreview');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      return n;
    });
    check('features: autotile preview paints real tiles', painted > 1000, String(painted));
    const mapJson = await grab(page2, '#exportMapJson');
    let mj = null; try { mj = JSON.parse(mapJson.text); } catch (e) {}
    check('features: autotile map JSON export', !!mj && mj.app === 'jvds-tilemap' && Array.isArray(mj.tiles) && mj.tiles.length === 9 && mj.tiles[0].length === 16 && mj.tiles.some(r => r.some(v => v >= 0)), JSON.stringify(mj && { w: mj.width, h: mj.height }));
    const mapTmj = await grab(page2, '#exportMapTmj');
    let tj = null; try { tj = JSON.parse(mapTmj.text); } catch (e) {}
    check('features: Tiled .tmj map export', !!tj && tj.type === 'map' && tj.layers[0].data.length === 144 && tj.layers[0].data.some(v => v > 0), JSON.stringify(tj && { n: tj.layers && tj.layers[0].data.length }));
    const autoJson = await grab(page2, '#exportJson');
    let aj = null; try { aj = JSON.parse(autoJson.text); } catch (e) {}
    check('features: JSON carries terrain masks', !!aj && Array.isArray(aj.terrains) && !!aj.terrains[0] && Object.keys(aj.terrains[0].masks || {}).length > 0, JSON.stringify(aj && aj.terrains));

    // Duplicate detection + remove, then undo puts them back.
    const beforeDup = await page2.$$eval('#atlasList .atlas-item', els => els.length);
    await page2.click('#dupBtn');
    await page2.waitForFunction((b) => document.querySelectorAll('#atlasList .atlas-item').length < b, { timeout: 4000 }, beforeDup);
    const afterDup = await page2.$$eval('#atlasList .atlas-item', els => els.length);
    check('features: duplicate removal drops repeated art', afterDup < beforeDup, afterDup + '/' + beforeDup);
    await page2.click('#undoBtn');
    await page2.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 4000 }, beforeDup);
    check('features: undo restores the removed tiles', true);

    // Engine exports.
    const tsx = await grab(page2, '#exportTsx');
    check('features: Tiled .tsx export', /\.tsx$/.test(tsx.name) && tsx.text.indexOf('<tileset') >= 0 && tsx.text.indexOf('<wangtile') >= 0, tsx.name);
    const tsj = await grab(page2, '#exportTsj');
    check('features: Tiled .tsj export', /\.tsj$/.test(tsj.name) && /"type":\s*"tileset"/.test(tsj.text) && /"wangsets"/.test(tsj.text), tsj.name);
    const tres = await grab(page2, '#exportGodot');
    check('features: Godot .tres export', /\.tres$/.test(tres.name) && tres.text.indexOf('gd_resource type="TileSet"') >= 0 && tres.text.indexOf('TileSetAtlasSource') >= 0, tres.name);

    // Extrude warn + atlas zoom.
    await page2.evaluate(() => { const e = document.getElementById('extrude'); e.value = '1'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    const warned = await page2.evaluate(() => ({ hidden: document.getElementById('atlasWarn').hidden, text: document.getElementById('atlasWarn').textContent }));
    check('features: extrude explains its PNG-only limit', warned.hidden === false && /extrude/i.test(warned.text), JSON.stringify(warned));
    await page2.evaluate(() => { const z = document.getElementById('atlasZoom'); z.value = '200'; z.dispatchEvent(new Event('input', { bubbles: true })); });
    const zoomW = await page2.evaluate(() => document.getElementById('atlasCanvas').style.width);
    check('features: atlas zoom scales the canvas', zoomW === '200%', zoomW);

    const finalJson = await grab(page2, '#exportJson');
    check('features: no runtime errors on the feature pass', errors2.length === 0, errors2.slice(0, 2).join(' | '));
    await page2.close();

    // Re-import the exported JSON into a fresh page and keep editing.
    const tmpFile = path.join(os.tmpdir(), 'jvds-tileset-roundtrip-' + Date.now() + '.json');
    fs.writeFileSync(tmpFile, finalJson.text, 'utf8');
    const page3 = await browser.newPage();
    const errors3 = [];
    page3.on('pageerror', e => errors3.push('pageerror: ' + e.message));
    page3.on('console', m => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|ERR_ABORTED/i.test(t)) return;
      errors3.push('console: ' + t.slice(0, 100));
    });
    await page3.setViewport({ width: 1440, height: 900 });
    await seed(page3);
    await page3.goto(base + '/tools/tileset-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page3.waitForSelector('#importJsonInput', { timeout: 15000 });
    await sleep(300);
    if (await page3.$('#cookie-decline')) await page3.click('#cookie-decline').catch(() => {});
    const input = await page3.$('#importJsonInput');
    await input.uploadFile(tmpFile);
    await page3.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 8000 }, beforeDup).catch(() => {});
    const reimport = await page3.evaluate(() => ({
      source: document.querySelectorAll('#sourceGrid .src-tile').length,
      atlas: document.querySelectorAll('#atlasList .atlas-item').length,
      firstName: (document.querySelector('#atlasList .atlas-name') || {}).textContent || ''
    }));
    check('features: re-import rebuilds the editable sheet', reimport.source > 10, String(reimport.source));
    check('features: re-import restores every atlas tile', reimport.atlas === beforeDup, reimport.atlas + '/' + beforeDup);
    check('features: re-import keeps tile names', /Grass/.test(reimport.firstName), reimport.firstName);
    const reJson = await grab(page3, '#exportJson');
    let rj = null; try { rj = JSON.parse(reJson.text); } catch (e) {}
    check('features: re-import keeps terrain masks', !!rj && Array.isArray(rj.terrains) && Object.keys((rj.terrains[0] || {}).masks || {}).length > 0, JSON.stringify(rj && rj.terrains));
    check('features: no runtime errors on re-import', errors3.length === 0, errors3.slice(0, 2).join(' | '));
    await page3.close();
    try { fs.unlinkSync(tmpFile); } catch (e) {}

    // ── slicing, per-tile/zip export, Pixel Studio hand-off ──
    const writeDataUrl = (dataUrl, name) => {
      const p = path.join(os.tmpdir(), name + '-' + Date.now() + '.png');
      fs.writeFileSync(p, Buffer.from((dataUrl.split(',')[1] || ''), 'base64'));
      return p;
    };
    const watch = (p) => {
      const errs = [];
      p.on('pageerror', e => errs.push('pageerror: ' + e.message));
      p.on('console', m => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|ERR_ABORTED/i.test(t)) return;
        errs.push('console: ' + t.slice(0, 100));
      });
      return errs;
    };
    const grabBlob = (page, selector) => page.evaluate(async (sel) => {
      const orig = HTMLAnchorElement.prototype.click;
      let href = '', name = '';
      HTMLAnchorElement.prototype.click = function () { href = this.href; name = this.download; };
      document.querySelector(sel).click();
      HTMLAnchorElement.prototype.click = orig;
      if (!href) return { name, bytes: 0, sig: '' };
      const buf = await (await fetch(href)).arrayBuffer();
      const u = new Uint8Array(buf);
      return { name, bytes: u.length, sig: String.fromCharCode(u[0], u[1], u[2], u[3]) };
    }, selector);

    const page4 = await browser.newPage();
    const errors4 = watch(page4);
    await page4.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await seed(page4);
    await page4.goto(base + '/tools/tileset-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page4.waitForSelector('#demoBtn', { timeout: 15000 });
    await sleep(300);
    if (await page4.$('#cookie-decline')) await page4.click('#cookie-decline').catch(() => {});
    await page4.click('#demoBtn');
    await page4.waitForFunction(() => document.querySelectorAll('#sourceGrid .src-tile').length > 10, { timeout: 5000 });
    const demoCount = await page4.$$eval('#sourceGrid .src-tile', els => els.length);
    await page4.click('#addAllBtn');
    await page4.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 5000 }, demoCount);

    check('features: Pixel Studio hand-off link present', !!(await page4.$('a[href*="pixel-studio"]')));

    // Auto tile-size guessing.
    await page4.evaluate(() => { const s = document.getElementById('tileSize'); s.value = '8'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await page4.click('#autoSize');
    await page4.waitForFunction(() => document.getElementById('tileSize').value === '16', { timeout: 4000 }).catch(() => {});
    const autoTiles = await page4.$$eval('#sourceGrid .src-tile', els => els.length);
    check('features: auto size guesses 16px on the demo', autoTiles === demoCount, autoTiles + '/' + demoCount);

    // Zip of sliced tiles.
    const zip = await grabBlob(page4, '#exportTilesZip');
    check('features: tiles .zip export', /\.zip$/.test(zip.name) && zip.bytes > 200 && zip.sig.indexOf('PK') === 0, zip.name + ' ' + zip.bytes + ' ' + zip.sig);

    // Single tile PNG.
    await page4.evaluate(() => document.querySelector('#atlasList .atlas-item').click());
    const one = await grabBlob(page4, '#exportTilePng');
    check('features: single tile PNG export', /\.png$/.test(one.name) && one.bytes > 50, one.name + ' ' + one.bytes);

    // Replace the selected tile's art, which should clear its duplicate.
    const dupBefore = await page4.$$eval('#atlasList .badge', els => els.length);
    check('features: duplicate badges present before replace', dupBefore > 0, String(dupBefore));
    const tileUrl = await page4.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const x = c.getContext('2d'); x.fillStyle = '#ff00ff'; x.fillRect(0, 0, 16, 16);
      return c.toDataURL('image/png');
    });
    const tilePng = writeDataUrl(tileUrl, 'jvds-replace-tile');
    await (await page4.$('#replaceTileInput')).uploadFile(tilePng);
    await page4.waitForFunction((b) => document.querySelectorAll('#atlasList .badge').length < b, { timeout: 5000 }, dupBefore).catch(() => {});
    const dupAfter = await page4.$$eval('#atlasList .badge', els => els.length);
    check('features: replacing art clears that duplicate', dupAfter < dupBefore, dupAfter + '/' + dupBefore);
    try { fs.unlinkSync(tilePng); } catch (e) {}

    // Sheet gap changes the sliced grid.
    await page4.evaluate(() => { const g = document.getElementById('sheetGap'); g.value = '8'; g.dispatchEvent(new Event('change', { bubbles: true })); });
    await sleep(100);
    const gapped = await page4.$$eval('#sourceGrid .src-tile', els => els.length);
    check('features: sheet gap reduces the sliced grid', gapped > 0 && gapped < demoCount, String(gapped));
    await page4.evaluate(() => { const g = document.getElementById('sheetGap'); g.value = '0'; g.dispatchEvent(new Event('change', { bubbles: true })); });
    await sleep(100);
    const ungapped = await page4.$$eval('#sourceGrid .src-tile', els => els.length);
    check('features: removing the gap restores the grid', ungapped === demoCount, String(ungapped));
    check('features: no runtime errors on the slicing pass', errors4.length === 0, errors4.slice(0, 2).join(' | '));
    await page4.close();

    // Detect a transparent border on a padded sheet.
    const page5 = await browser.newPage();
    const errors5 = watch(page5);
    await page5.setViewport({ width: 1440, height: 900 });
    await seed(page5);
    await page5.goto(base + '/tools/tileset-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page5.waitForSelector('#fileInput', { timeout: 15000 });
    await sleep(300);
    if (await page5.$('#cookie-decline')) await page5.click('#cookie-decline').catch(() => {});
    const sheetUrl = await page5.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 136; c.height = 72;
      const x = c.getContext('2d'); x.fillStyle = '#3366cc'; x.fillRect(4, 4, 128, 64);
      return c.toDataURL('image/png');
    });
    const sheetPng = writeDataUrl(sheetUrl, 'jvds-padded-sheet');
    await (await page5.$('#fileInput')).uploadFile(sheetPng);
    await page5.waitForFunction(() => document.querySelectorAll('#sourceGrid .src-tile').length > 0, { timeout: 6000 });
    await page5.click('#detectBorder');
    await page5.waitForFunction(() => document.getElementById('sheetPadX').value === '4', { timeout: 4000 }).catch(() => {});
    const border = await page5.evaluate(() => ({
      x: document.getElementById('sheetPadX').value,
      y: document.getElementById('sheetPadY').value,
      tiles: document.querySelectorAll('#sourceGrid .src-tile').length
    }));
    check('features: detect border sets the offset', border.x === '4' && border.y === '4', JSON.stringify(border));
    check('features: border offset keeps the tile grid', border.tiles === 32, String(border.tiles));

    // Offset/gap are stored per sheet, and the controls follow the active sheet.
    await page5.click('#sourceGrid .src-tile');
    const sheetJson = await grab(page5, '#exportJson');
    let sj = null; try { sj = JSON.parse(sheetJson.text); } catch (e) {}
    check('features: JSON stores per-sheet offset', !!sj && sj.sources && sj.sources[0] && sj.sources[0].padX === 4, JSON.stringify(sj && sj.sources && sj.sources.map(s => ({ p: s.padX }))));
    const sheet2Url = await page5.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      const x = c.getContext('2d'); x.fillStyle = '#22aa55'; x.fillRect(0, 0, 32, 32);
      return c.toDataURL('image/png');
    });
    const sheet2 = writeDataUrl(sheet2Url, 'jvds-packed-sheet-2');
    await (await page5.$('#fileInput')).uploadFile(sheet2);
    await page5.waitForFunction(() => document.querySelectorAll('#sourceChips .chip').length >= 2, { timeout: 6000 });
    const secondPad = await page5.evaluate(() => document.getElementById('sheetPadX').value);
    check('features: a new sheet keeps its own offset', secondPad === '0', secondPad);
    await page5.evaluate(() => document.querySelectorAll('#sourceChips .chip .nm')[0].click());
    const backPad = await page5.evaluate(() => document.getElementById('sheetPadX').value);
    check('features: switching sheet shows its own offset', backPad === '4', backPad);
    check('features: no runtime errors on the detect pass', errors5.length === 0, errors5.slice(0, 2).join(' | '));
    await page5.close();
    try { fs.unlinkSync(sheetPng); } catch (e) {}
    try { fs.unlinkSync(sheet2); } catch (e) {}

    // ── projects/save slots, one-way, palette key ──
    const page6 = await browser.newPage();
    const errors6 = watch(page6);
    page6.on('dialog', d => d.accept());
    await page6.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await seed(page6);
    await page6.goto(base + '/tools/tileset-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page6.waitForSelector('#demoBtn', { timeout: 15000 });
    await sleep(400);
    if (await page6.$('#cookie-decline')) await page6.click('#cookie-decline').catch(() => {});
    check('dev: project controls exist', !!(await page6.$('#projectSel')) && !!(await page6.$('#projectName')));
    await page6.click('#demoBtn');
    await page6.waitForFunction(() => document.querySelectorAll('#sourceGrid .src-tile').length > 10, { timeout: 5000 });
    const projCount = await page6.$$eval('#sourceGrid .src-tile', els => els.length);
    await page6.click('#addAllBtn');
    await page6.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 5000 }, projCount);

    // One-way flag round-trips through the JSON export.
    await page6.evaluate(() => document.querySelector('#atlasList .atlas-item').click());
    await page6.evaluate(() => { const o = document.getElementById('tileOneway'); o.checked = true; o.dispatchEvent(new Event('change', { bubbles: true })); });
    const owJson = await grab(page6, '#exportJson');
    let ow = null; try { ow = JSON.parse(owJson.text); } catch (e) {}
    check('dev: one-way flag exports', !!ow && ow.tiles[0] && ow.tiles[0].oneway === true, JSON.stringify(ow && ow.tiles && ow.tiles[0] && { oneway: ow.tiles[0].oneway }));

    // Palette-key background removal.
    await page6.evaluate(() => { document.getElementById('keyColor').value = '#5e8c5a'; });
    await page6.click('#keyRemoveBtn');
    await sleep(300);
    const keyToast = await page6.evaluate(() => document.getElementById('toast').textContent);
    check('dev: palette key removes matching pixels', /Removed \d+ pixels/.test(keyToast), keyToast);

    // Named projects: new, switch, rename, duplicate, delete.
    await sleep(500);
    await page6.click('#newProjectBtn');
    await page6.waitForFunction(() => document.querySelectorAll('#atlasList .atlas-item').length === 0 && document.querySelectorAll('#projectSel option').length >= 2, { timeout: 6000 });
    check('dev: New project starts empty', true);
    const firstId = await page6.$$eval('#projectSel option', els => els[0].value);
    await page6.select('#projectSel', firstId);
    await page6.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 8000 }, projCount).catch(() => {});
    const switched = await page6.$$eval('#atlasList .atlas-item', els => els.length);
    check('dev: switching projects restores the tiles', switched === projCount, switched + '/' + projCount);
    await page6.evaluate(() => {
      const n = document.getElementById('projectName'); n.value = 'Space Kit';
      n.dispatchEvent(new Event('input', { bubbles: true }));
      n.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const renamed = await page6.$$eval('#projectSel option', els => els[0].textContent);
    check('dev: rename updates the project list', /Space Kit/.test(renamed), renamed);
    await page6.click('#dupProjectBtn');
    await page6.waitForFunction(() => document.querySelectorAll('#projectSel option').length >= 3, { timeout: 6000 });
    const dupName = await page6.$$eval('#projectSel option', els => els[els.length - 1].textContent);
    check('dev: duplicate copies the project', /copy/.test(dupName), dupName);
    const beforeDelete = await page6.$$eval('#projectSel option', els => els.length);
    await page6.click('#delProjectBtn');
    await page6.waitForFunction((n) => document.querySelectorAll('#projectSel option').length < n, { timeout: 6000 }, beforeDelete);
    check('dev: delete removes a project', true);
    check('dev: no runtime errors on the project pass', errors6.length === 0, errors6.slice(0, 2).join(' | '));
    await page6.close();

    // ── 47-tile corner autotile ──
    const page7 = await browser.newPage();
    const errors7 = watch(page7);
    await page7.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await seed(page7);
    await page7.goto(base + '/tools/tileset-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page7.waitForSelector('#demoBtn', { timeout: 15000 });
    await sleep(300);
    if (await page7.$('#cookie-decline')) await page7.click('#cookie-decline').catch(() => {});
    await page7.click('#demoBtn');
    await page7.waitForFunction(() => document.querySelectorAll('#sourceGrid .src-tile').length > 10, { timeout: 5000 });
    const cCount = await page7.$$eval('#sourceGrid .src-tile', els => els.length);
    await page7.click('#addAllBtn');
    await page7.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 5000 }, cCount);
    await page7.evaluate(() => document.querySelector('#atlasList .atlas-item').click());
    const edgeSlots = await page7.$$eval('#autotileSlots .mask-slot', els => els.length);
    check('corner: edge mode shows 16 masks', edgeSlots === 16, String(edgeSlots));
    await page7.select('#terrainMode', 'corner');
    await page7.waitForFunction(() => document.querySelectorAll('#autotileSlots .mask-slot').length === 47, { timeout: 4000 }).catch(() => {});
    const cornerSlots = await page7.$$eval('#autotileSlots .mask-slot', els => els.length);
    check('corner: corner mode shows 47 masks', cornerSlots === 47, String(cornerSlots));
    await page7.$$eval('#autotileSlots .mask-slot', els => els[els.length - 1].click());
    await page7.waitForFunction(() => document.querySelectorAll('#autotileSlots .mask-slot.filled').length > 0, { timeout: 3000 }).catch(() => {});
    await page7.click('#autoFillBtn');
    const cornerMap = await grab(page7, '#exportMapJson');
    let cmj = null; try { cmj = JSON.parse(cornerMap.text); } catch (e) {}
    check('corner: map export uses corner tiles', !!cmj && cmj.tiles.some(r => r.some(v => v >= 0)), JSON.stringify(cmj && { w: cmj.width }));
    const cornerJson = await grab(page7, '#exportJson');
    let cj = null; try { cj = JSON.parse(cornerJson.text); } catch (e) {}
    check('corner: JSON carries the corner mode', !!cj && cj.terrains && cj.terrains[0] && cj.terrains[0].mode === 'corner', JSON.stringify(cj && cj.terrains && cj.terrains[0] && { mode: cj.terrains[0].mode }));
    await page7.select('#terrainMode', 'edge');
    await page7.waitForFunction(() => document.querySelectorAll('#autotileSlots .mask-slot').length === 16, { timeout: 4000 }).catch(() => {});
    const backSlots = await page7.$$eval('#autotileSlots .mask-slot', els => els.length);
    check('corner: switching back shows edge masks', backSlots === 16, String(backSlots));
    check('corner: no runtime errors on the corner pass', errors7.length === 0, errors7.slice(0, 2).join(' | '));
    await page7.close();

    // ── World Builder round-trip: our JSON -> World Builder import ──
    const page8 = await browser.newPage();
    const errors8 = watch(page8);
    await page8.setViewport({ width: 1440, height: 900 });
    await seed(page8);
    await page8.goto(base + '/tools/tileset-builder.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page8.waitForSelector('#demoBtn', { timeout: 15000 });
    await sleep(300);
    if (await page8.$('#cookie-decline')) await page8.click('#cookie-decline').catch(() => {});
    await page8.click('#demoBtn');
    await page8.waitForFunction(() => document.querySelectorAll('#sourceGrid .src-tile').length > 10, { timeout: 5000 });
    const wbCount = await page8.$$eval('#sourceGrid .src-tile', els => els.length);
    await page8.click('#addAllBtn');
    await page8.waitForFunction((n) => document.querySelectorAll('#atlasList .atlas-item').length === n, { timeout: 5000 }, wbCount);
    await page8.evaluate(() => {
      document.querySelector('#atlasList .atlas-item').click();
      const s = document.getElementById('tileSolid'); s.checked = true; s.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const wbJson = await grab(page8, '#exportJson');
    check('wb: builder exports a tileset JSON', /\.json$/.test(wbJson.name) && wbJson.text.length > 50, wbJson.name);
    check('wb: no runtime errors on the builder export', errors8.length === 0, errors8.slice(0, 2).join(' | '));
    await page8.close();
    const wbFile = path.join(os.tmpdir(), 'jvds-wb-roundtrip-' + Date.now() + '.json');
    fs.writeFileSync(wbFile, wbJson.text, 'utf8');

    const page9 = await browser.newPage();
    const errors9 = watch(page9);
    await page9.setViewport({ width: 1440, height: 900 });
    await seed(page9);
    await page9.goto(base + '/tools/level-designer.html', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page9.waitForSelector('#tilesetInput', { timeout: 20000 });
    await sleep(1200);
    if (await page9.$('#cookie-decline')) await page9.click('#cookie-decline').catch(() => {});
    await (await page9.$('#tilesetInput')).uploadFile(wbFile);
    const imported = await page9.waitForFunction(() => /Tileset imported/.test((document.getElementById('toast') || {}).textContent || ''), { timeout: 10000 }).then(() => true).catch(() => false);
    const wbToast = await page9.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
    check('wb: World Builder imports the tileset', imported && /Tileset imported:/.test(wbToast), wbToast.slice(0, 90));
    const wbMatch = wbToast.match(/Tileset imported:\s*(\d+)/);
    check('wb: World Builder receives every tile', !!wbMatch && Number(wbMatch[1]) === wbCount, wbToast.slice(0, 90));
    check('wb: no runtime errors importing into World Builder', errors9.length === 0, errors9.slice(0, 2).join(' | '));
    await page9.close();
    try { fs.unlinkSync(wbFile); } catch (e) {}
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
  console.log(failures ? '\n' + failures + ' FAILURE(S)' : '\nALL TILESET BUILDER CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
