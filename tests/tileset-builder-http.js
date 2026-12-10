/* Tileset Builder runtime checks: demo sheet, slice, atlas, tagging,
   PNG/JSON export, and reload persistence at 390 and 1440. */
const fs = require('fs');
const http = require('http');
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
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
  console.log(failures ? '\n' + failures + ' FAILURE(S)' : '\nALL TILESET BUILDER CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
