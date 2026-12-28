#!/usr/bin/env node
/* A3175: cross-tool handoff uses the centralised IndexedDB store.
 * Proves on a fresh browser profile that a large sprite sheet survives Pixel
 * Studio -> Arcade Game Maker, that a real localStorage QuotaExceededError is
 * surfaced with a recoverable prompt, and that a .jvds backup restores work. */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json',
  '.map': 'application/json', '.txt': 'text/plain'
};

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : ''));
  if (!ok) failures++;
}

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

function watchErrors(page, errors) {
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|ServiceWorker|sw\.js|is\.gd|The operation was aborted/i.test(t)) return;
    errors.push('console: ' + t.slice(0, 140));
  });
}

(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  // Puppeteer launches with a fresh temporary profile, so this is a first visit.
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    // ---- Pixel Studio: large sprite sheet goes through IndexedDB --------
    {
      const errors = [];
      const page = await browser.newPage();
      watchErrors(page, errors);
      await page.setViewport({ width: 1280, height: 900 });
      await page.goto(base + '/tools/pixel-studio.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction('(typeof frames!=="undefined") && frames.length>0 && !!window.JVDS_AssetStore && !!window.JVDSAssetBus', { timeout: 25000 });

      const big = await page.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        const c = document.createElement('canvas');
        c.width = 1400; c.height = 1400;
        const x = c.getContext('2d');
        const img = x.createImageData(1400, 1400);
        let seed = 123456789;
        for (let i = 0; i < img.data.length; i += 4) {
          seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
          img.data[i] = seed & 255;
          img.data[i + 1] = (seed >>> 8) & 255;
          img.data[i + 2] = (seed >>> 16) & 255;
          img.data[i + 3] = 255;
        }
        x.putImageData(img, 0, 0);
        const dataUrl = c.toDataURL('image/png');
        await window.JVDS_AssetStore.setItem('jvds_sprite_player', dataUrl);
        const pub = window.JVDSAssetBus.publishSprite({ name: 'Big sprite sheet', tool: 'pixel-studio', dataUrl, frameW: 1400, frameH: 1400, frameCount: 1 });
        await window.JVDS_AssetStore.flush();
        await new Promise((r) => setTimeout(r, 120));
        return {
          len: dataUrl.length,
          pubId: pub && pub.id,
          handoff: window.JVDS_AssetStore.getItemSync('jvds_sprite_player') === dataUrl,
          lsRead: localStorage.getItem('jvds_sprite_player') === dataUrl,
          busIds: window.JVDSAssetBus.list('sprite').map((i) => i.id)
        };
      });
      check('large sprite sheet is over 5 MB', big.len > 5 * 1024 * 1024, String(big.len));
      check('large handoff and localStorage bridge keep the value', big.handoff && big.lsRead);
      check('large sprite sheet is on the asset bus', big.busIds.includes(big.pubId));

      const idb = await page.evaluate(async () => {
        const db = await new Promise((resolve, reject) => {
          const req = indexedDB.open('jvds_asset_store');
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        const read = (store, key) => new Promise((resolve, reject) => {
          const tx = db.transaction(store, 'readonly');
          const req = key === undefined ? tx.objectStore(store).getAll() : tx.objectStore(store).get(key);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        const kv = await read('kv', 'jvds_sprite_player');
        const assets = await read('assets');
        return { kvLen: kv && kv.value && kv.value.length, assets: assets.length };
      });
      check('IndexedDB kv store holds the large handoff value', idb.kvLen === big.len, String(idb.kvLen));
      check('IndexedDB assets store holds the bus item', idb.assets >= 1, String(idb.assets));
      check('pixel studio: no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // ---- Fresh Arcade Game Maker page imports the big sprite ------------
    {
      const errors = [];
      const page = await browser.newPage();
      watchErrors(page, errors);
      await page.setViewport({ width: 390, height: 844, isMobile: true });
      await page.goto(base + '/tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction('(typeof customSpriteDataUrl!=="undefined") && !!window.JVDS_AssetStore && !!window.JVDSAssetBus', { timeout: 25000 });
      const out = await page.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        await window.JVDSAssetBus.ready;
        if (typeof importSpriteFromBus !== 'function' || typeof importSpriteFromPixelStudio !== 'function') {
          return { missing: true };
        }
        const raw = localStorage.getItem('jvds_sprite_player') || '';
        customSpriteDataUrl = null;
        importSpriteFromPixelStudio();
        const fromPixel = customSpriteDataUrl || '';
        customSpriteDataUrl = null;
        importSpriteFromBus();
        const fromBus = customSpriteDataUrl || '';
        return { rawLen: raw.length, fromPixelLen: fromPixel.length, fromBusLen: fromBus.length, same: fromBus === raw };
      });
      check('fresh Arcade page restores the large handoff value', out.rawLen > 5 * 1024 * 1024, String(out.rawLen));
      check('Arcade imports the large sprite from Pixel Studio', out.fromPixelLen === out.rawLen, String(out.fromPixelLen));
      check('Arcade imports the large sprite from the asset bus', out.fromBusLen === out.rawLen && out.same, String(out.fromBusLen));
      check('arcade: no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // ---- Real localStorage quota error: caught, prompted and recoverable --
    const quotaServerPage = await browser.newPage();
    const quotaErrors = [];
    watchErrors(quotaServerPage, quotaErrors);
    await quotaServerPage.goto(base + '/tools/colour-palette.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await quotaServerPage.waitForFunction('!!window.JVDS_AssetStore', { timeout: 20000 });
    const quota = await quotaServerPage.evaluate(async () => {
      await window.JVDS_AssetStore.ready;
      let filled = 0;
      const sizes = [1024 * 1024, 256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4, 1];
      for (const size of sizes) {
        for (let i = 0; i < 64; i++) {
          try { localStorage.setItem('__jvds_quota_fill_' + filled, 'x'.repeat(size)); filled++; }
          catch (e) { break; }
        }
      }
      const payload = '{"name":"Quota palette","cols":["#111111","#222222"]}';
      let threw = '';
      try { localStorage.setItem('jvds_palette_last', payload); }
      catch (e) { threw = e.name || 'error'; }
      await new Promise((r) => setTimeout(r, 120));
      const prompt = document.getElementById('jvds-quota-prompt');
      const buttons = prompt ? [...prompt.querySelectorAll('[data-quota-action]')].map((b) => b.getAttribute('data-quota-action')) : [];
      let backupName = '';
      window.downloadBlob = function (blob, name) { backupName = name; window.__jvdsBackup = blob; };
      const backupBtn = prompt && prompt.querySelector('[data-quota-action="backup"]');
      if (backupBtn) backupBtn.click();
      let status = '';
      for (let i = 0; i < 30; i++) {
        status = (prompt && prompt.querySelector('[data-quota-status]') ? prompt.querySelector('[data-quota-status]').textContent : '') || '';
        if (/Saved/.test(status)) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      const value = window.JVDS_AssetStore.getItemSync('jvds_palette_last');
      await window.JVDS_AssetStore.flush();
      const bundle = await window.JVDS_AssetStore.exportBundle();
      const backupText = window.__jvdsBackup ? await window.__jvdsBackup.text() : '';
      for (let i = 0; i < filled; i++) {
        try { localStorage.removeItem('__jvds_quota_fill_' + i); } catch (e) {}
      }
      const dismiss = document.querySelector('#jvds-quota-prompt [data-quota-action="dismiss"]');
      if (dismiss) dismiss.click();
      return {
        filled, threw, value, status, backupName, backupText,
        prompt: !!prompt,
        role: prompt && prompt.getAttribute('role'),
        buttons,
        bundleApp: bundle.app,
        bundleVal: bundle.handoff['jvds_palette_last'],
        dismissed: !document.getElementById('jvds-quota-prompt')
      };
    });
    check('a real localStorage quota error was reached', quota.filled > 0, 'filled ' + quota.filled + ' MB');
    check('handoff write was caught instead of losing work', quota.threw === '' && quota.value === '{"name":"Quota palette","cols":["#111111","#222222"]}', quota.threw || '');
    check('quota prompt is shown as an alert dialog', quota.prompt && quota.role === 'alertdialog', quota.role || 'missing');
    check('quota prompt offers recoverable actions', ['backup', 'free', 'retry', 'dismiss'].every((a) => quota.buttons.includes(a)), quota.buttons.join(','));
    check('backup button downloads a .jvds file', /\.jvds$/.test(quota.backupName) && /Saved/.test(quota.status), quota.backupName + ' | ' + quota.status);
    check('downloaded backup carries the kept key', /"app":"jvds-asset-store"/.test(quota.backupText) && /Quota palette/.test(quota.backupText));
    check('store export bundle includes the kept key', quota.bundleApp === 'jvds-asset-store' && quota.bundleVal === quota.value);
    check('dismiss closes the prompt', quota.dismissed);

    const round = await quotaServerPage.evaluate(async () => {
      await window.JVDS_AssetStore.ready;
      const bundle = await window.JVDS_AssetStore.exportBundle();
      const savedVal = bundle.handoff['jvds_palette_last'];
      window.JVDS_AssetStore.removeItem('jvds_palette_last');
      if (window.JVDSAssetBus) await window.JVDSAssetBus.clear();
      else await window.JVDS_AssetStore.clearAssets();
      await window.JVDS_AssetStore.flush();
      const cleared = window.JVDS_AssetStore.getItemSync('jvds_palette_last');
      const res = await window.JVDS_AssetStore.importBundle(JSON.stringify(bundle));
      await window.JVDS_AssetStore.flush();
      return { cleared, restored: window.JVDS_AssetStore.getItemSync('jvds_palette_last'), keys: res.keys, assets: res.assets, savedVal };
    });
    check('backup clears cleanly then restores the kept key', round.cleared === null && round.restored === round.savedVal);
    check('import reports restored keys and assets', round.keys >= 1 && round.assets >= 1, JSON.stringify({ keys: round.keys, assets: round.assets }));
    await quotaServerPage.close();

    // ---- Reload after restore still has the work ------------------------
    {
      const page = await browser.newPage();
      await page.goto(base + '/tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction('!!window.JVDS_AssetStore && !!window.JVDSAssetBus', { timeout: 20000 });
      const after = await page.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        await window.JVDSAssetBus.ready;
        return {
          palette: window.JVDS_AssetStore.getItemSync('jvds_palette_last'),
          sprites: window.JVDSAssetBus.list('sprite').length,
          assets: window.JVDSAssetBus.list().length
        };
      });
      check('reload keeps the restored palette', /Quota palette/.test(after.palette || ''));
      check('reload keeps the asset bus pieces', after.sprites >= 1 && after.assets >= 1, JSON.stringify({ sprites: after.sprites, assets: after.assets }));
      await page.close();
    }

    // ---- A3972: a failed IndexedDB write during import fails loudly ------
    {
      const page = await browser.newPage();
      await page.goto(base + '/tools/colour-palette.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction('!!window.JVDS_AssetStore', { timeout: 20000 });
      const failed = await page.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        const realPut = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function () { throw new DOMException('full', 'QuotaExceededError'); };
        let res = null, err = '';
        try {
          res = await window.JVDS_AssetStore.importBundle({
            app: 'jvds-asset-store', v: 1,
            handoff: { jvds_palette_last: JSON.stringify({ name: 'Quota import' }) },
            assets: [{ id: 'a1', kind: 'sprite', name: 'Lost art', payload: { dataUrl: 'data:image/png;base64,AA' } }]
          });
        } catch (e) { err = e.message; }
        IDBObjectStore.prototype.put = realPut;
        const prompt = document.getElementById('jvds-quota-prompt');
        const out = {
          res, err,
          prompt: !!prompt,
          promptText: prompt ? prompt.textContent.slice(0, 80) : ''
        };
        if (prompt) prompt.remove();
        return out;
      });
      check('importBundle reports ok:false and counts failed keys/assets', !!failed.res && failed.res.ok === false && failed.res.keysFailed === 1 && failed.res.assetsFailed === 1 && failed.res.failed === 2, JSON.stringify(failed));
      check('failed importBundle shows the recoverable quota prompt', failed.prompt && /Storage/.test(failed.promptText), failed.promptText);

      const me = await browser.newPage();
      await me.goto(base + '/me.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await me.waitForFunction('!!(window.JVDS && JVDS.backpack && JVDS_AssetStore)', { timeout: 20000 });
      const restored = await me.evaluate(async () => {
        await window.JVDS_AssetStore.ready;
        localStorage.setItem('jvds_gdd', 'OLD');
        const realPut = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function () { throw new DOMException('full', 'QuotaExceededError'); };
        let msg = '';
        try {
          await window.JVDS.backpack.restoreFull({
            format: 'jvds-backpack', v: 1,
            keys: { jvds_gdd: '"NEW"' },
            store: { app: 'jvds-asset-store', v: 1, handoff: { jvds_gdd_last: '{"title":"New"}' }, assets: [] }
          });
        } catch (e) { msg = e.message; }
        IDBObjectStore.prototype.put = realPut;
        const prompt = document.getElementById('jvds-quota-prompt');
        if (prompt) prompt.remove();
        return { msg, gdd: localStorage.getItem('jvds_gdd'), prompt: !!prompt };
      });
      check('backpack restore reports a store failure as storage full and leaves keys alone', /storage is full/i.test(restored.msg) && restored.gdd === 'OLD', JSON.stringify(restored));
      await me.close();

      const shelf = await browser.newPage();
      await shelf.goto(base + '/pages/dev-tools.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await shelf.waitForFunction('typeof window.myStuffImportFile === "function"', { timeout: 15000 });
      const shelfOut = await shelf.evaluate(async () => {
        localStorage.clear();
        const realPut = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function () { throw new DOMException('full', 'QuotaExceededError'); };
        const file = new File([JSON.stringify({
          v: 1, app: 'jvds-my-stuff', items: { jvds_pixel: { cW: 4 } },
          store: { app: 'jvds-asset-store', v: 1, handoff: { jvds_gdd_last: '{"title":"New"}' }, assets: [] }
        })], 'full.jvds', { type: 'application/json' });
        window.myStuffImportFile({ files: [file], value: '' });
        for (let i = 0; i < 40; i++) {
          const el = document.getElementById('myStuffStatus');
          if (el && /artwork and sounds could not be restored/i.test(el.textContent)) break;
          await new Promise((r) => setTimeout(r, 100));
        }
        IDBObjectStore.prototype.put = realPut;
        const prompt = document.getElementById('jvds-quota-prompt');
        if (prompt) prompt.remove();
        return { msg: (document.getElementById('myStuffStatus') || {}).textContent || '', pixel: !!localStorage.getItem('jvds_pixel') };
      });
      check('My Stuff import says artwork could not be restored when the store is full', /artwork and sounds could not be restored/i.test(shelfOut.msg) && /storage is full/i.test(shelfOut.msg) && shelfOut.pixel, shelfOut.msg);
      await shelf.close();
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL ASSET STORE INDEXEDDB CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
