#!/usr/bin/env node
/* A3595: one unified backpack carries localStorage saves (artwork keys,
 * animation, sound, level, game source, project info and workshop progress)
 * plus the IndexedDB asset store, restores on a clean profile, preserves
 * unrelated work, and fails safely on corrupt files or quota errors. */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json'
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
  if (!file.startsWith(path.normalize(ROOT))) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

async function waitFor(page, fn, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { if (await page.evaluate(fn)) return true; } catch (e) {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Timed out');
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const BIG = 'data:image/png;base64,' + 'A'.repeat(300000);

  // ---- Device A: make work across tools and export one unified backup ----
  let bundleText = '';
  let fileName = '';
  let deviceAOut = null;
  {
    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.goto(base + '/me.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(page, () => !!(window.JVDS && JVDS.backpack && JVDS_AssetStore && typeof JVDS_AssetStore.exportBundleSync === 'function'));
    const out = await page.evaluate(async (BIG) => {
      await JVDS_AssetStore.ready;
      await JVDS_AssetStore.setItem('jvds_sprite_player', BIG);
      await JVDS_AssetStore.putAsset({
        id: 'asset-sound-1', kind: 'sound', name: 'Hero beep', tool: 'sound-studio',
        at: new Date().toISOString(), payload: { dataUrl: 'data:audio/wav;base64,AAAA' }
      });
      await JVDS_AssetStore.flush();
      localStorage.setItem('jvds_sprite_anim', JSON.stringify({ name: 'Hop', frames: 2 }));
      localStorage.setItem('jvds_sound_auto', JSON.stringify({ bpm: 120, tracks: [{ name: 'tune' }] }));
      localStorage.setItem('jvds_level_autosave', JSON.stringify({ name: 'Level 1', gridW: 8, gridH: 8 }));
      localStorage.setItem('jv_arcade_autosave', JSON.stringify({ title: 'Star Hop', genre: 'platformer', code: 'function update(){}' }));
      localStorage.setItem('jvds_gdd', JSON.stringify({ gameTitle: 'Star Hop' }));
      localStorage.setItem('wkp_workshops_python_catch_html', '[1,2,3]');
      localStorage.setItem('jvds_profile', JSON.stringify({ globalXP: 240, completedWorkshops: ['python-catch'] }));
      localStorage.setItem('gh_pat', 'secret-token');

      const captured = { name: '', text: '' };
      const origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (blob) {
        try { blob.text().then((t) => { captured.text = t; }); } catch (e) {}
        return origCreate(blob);
      };
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { captured.name = this.download || ''; };
      const count = JVDS.backpack.download();
      for (let i = 0; i < 60 && !captured.text; i++) await new Promise((r) => setTimeout(r, 50));
      HTMLAnchorElement.prototype.click = origClick;
      URL.createObjectURL = origCreate;
      return { count, name: captured.name, text: captured.text };
    }, BIG);
    bundleText = out.text;
    fileName = out.name;
    let bundle = null;
    try { bundle = JSON.parse(bundleText); } catch (e) {}
    deviceAOut = {
      count: out.count,
      format: bundle && bundle.format,
      keys: bundle && bundle.keys ? Object.keys(bundle.keys) : [],
      handoffSprite: bundle && bundle.store && bundle.store.handoff && bundle.store.handoff.jvds_sprite_player,
      assetIds: bundle && bundle.store && bundle.store.assets ? bundle.store.assets.map((a) => a.id) : []
    };
    check('backpack download keeps the .json filename', /^my-jvds-backpack-\d{4}-\d{2}-\d{2}\.json$/.test(fileName), fileName);
    check('export is a jvds-backpack', deviceAOut.format === 'jvds-backpack', String(deviceAOut.format));
    check('backpack carries animation, sound, level, game source, project info and workshop progress',
      ['jvds_sprite_anim', 'jvds_sound_auto', 'jvds_level_autosave', 'jv_arcade_autosave', 'jvds_gdd', 'wkp_workshops_python_catch_html', 'jvds_profile']
        .every((k) => deviceAOut.keys.includes(k)), deviceAOut.keys.join(','));
    check('backpack carries the large IndexedDB sprite handoff', deviceAOut.handoffSprite === BIG, String((deviceAOut.handoffSprite || '').length));
    check('backpack carries the IndexedDB asset bus item', deviceAOut.assetIds.includes('asset-sound-1'), deviceAOut.assetIds.join(','));
    check('backpack leaves secrets out', !deviceAOut.keys.includes('gh_pat'));
    await browser.close();
  }

  // ---- Device B: clean profile imports and continues --------------------
  {
    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.goto(base + '/me.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(page, () => !!(window.JVDS && JVDS.backpack && JVDS_AssetStore && JVDS_AssetStore.restoreBundle === undefined && typeof JVDS_AssetStore.importBundle === 'function'));
    const out = await page.evaluate(async (bundleText) => {
      await JVDS_AssetStore.ready;
      localStorage.setItem('jvds_level_autosave', JSON.stringify({ name: 'Newer local level' }));
      localStorage.setItem('unrelated-key', 'keep-me');
      const file = new File([bundleText], 'my-jvds-backpack.json', { type: 'application/json' });
      const n = await JVDS.backpack.restoreFile(file);
      await JVDS_AssetStore.flush();
      const assets = await JVDS_AssetStore.getAssets();
      return {
        n,
        anim: localStorage.getItem('jvds_sprite_anim'),
        sound: localStorage.getItem('jvds_sound_auto'),
        level: localStorage.getItem('jvds_level_autosave'),
        game: localStorage.getItem('jv_arcade_autosave'),
        gdd: localStorage.getItem('jvds_gdd'),
        progress: localStorage.getItem('wkp_workshops_python_catch_html'),
        profile: localStorage.getItem('jvds_profile'),
        unrelated: localStorage.getItem('unrelated-key'),
        secret: localStorage.getItem('gh_pat'),
        sprite: await JVDS_AssetStore.getItem('jvds_sprite_player'),
        assetIds: assets.map((a) => a.id)
      };
    }, bundleText);
    check('import reports the restored key count', out.n === deviceAOut.count, String(out.n));
    check('import restores animation and sound data', JSON.parse(out.anim || '{}').name === 'Hop' && JSON.parse(out.sound || '{}').bpm === 120);
    check('import replaces the matching level save with the backup', JSON.parse(out.level || '{}').name === 'Level 1', out.level);
    check('import restores game source and project info', JSON.parse(out.game || '{}').title === 'Star Hop' && JSON.parse(out.gdd || '{}').gameTitle === 'Star Hop');
    check('import restores workshop progress and XP profile', out.progress === '[1,2,3]' && JSON.parse(out.profile || '{}').globalXP === 240);
    check('import keeps unrelated local saves', out.unrelated === 'keep-me');
    check('import does not bring back secrets', out.secret === null);
    check('import restores the large IndexedDB sprite handoff', out.sprite === BIG, String((out.sprite || '').length));
    check('import restores the asset bus item', out.assetIds.includes('asset-sound-1'), out.assetIds.join(','));

    const bad = await page.evaluate(async (bundleText) => {
      const before = {
        level: localStorage.getItem('jvds_level_autosave'),
        gdd: localStorage.getItem('jvds_gdd'),
        sprite: await JVDS_AssetStore.getItem('jvds_sprite_player')
      };
      let fileErr = '';
      try { await JVDS.backpack.restoreFile(new File(['{not json'], 'broken.json', { type: 'application/json' })); }
      catch (e) { fileErr = e.message; }
      let shapeErr = '';
      try {
        await JVDS.backpack.restoreFull({
          format: 'jvds-backpack', v: 1,
          keys: { jvds_level_autosave: '"WRONG"', jvds_gdd: '"WRONG"' },
          store: { app: 'not-a-store' }
        });
      } catch (e) { shapeErr = e.message; }
      return {
        fileErr, shapeErr, before,
        afterLevel: localStorage.getItem('jvds_level_autosave'),
        afterGdd: localStorage.getItem('jvds_gdd'),
        afterSprite: await JVDS_AssetStore.getItem('jvds_sprite_player')
      };
    }, bundleText);
    check('corrupt JSON is rejected without changing work',
      !!bad.fileErr && bad.afterLevel === bad.before.level && bad.afterGdd === bad.before.gdd && bad.afterSprite === bad.before.sprite,
      bad.fileErr);
    check('bad backup shape is rejected before writing anything',
      !!bad.shapeErr && bad.afterLevel === bad.before.level && bad.afterGdd === bad.before.gdd, bad.shapeErr);

    const quota = await page.evaluate(async () => {
      const beforeLevel = localStorage.getItem('jvds_level_autosave');
      const beforeGdd = localStorage.getItem('jvds_gdd');
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'jvds_gdd') {
          const err = new Error('quota');
          err.name = 'QuotaExceededError';
          throw err;
        }
        return orig.apply(this, arguments);
      };
      let msg = '';
      let ok = false;
      try {
        await JVDS.backpack.restoreFull({
          format: 'jvds-backpack', v: 1,
          keys: { jvds_level_autosave: '"WRONG"', jvds_gdd: '"WRONG"' }
        });
        ok = true;
      } catch (e) { msg = e.message; }
      Storage.prototype.setItem = orig;
      return {
        ok, msg,
        levelOk: localStorage.getItem('jvds_level_autosave') === beforeLevel,
        gddOk: localStorage.getItem('jvds_gdd') === beforeGdd
      };
    });
    check('a storage quota failure is reported, not swallowed', !quota.ok && /full or blocked/i.test(quota.msg), quota.msg);
    check('a quota failure rolls back earlier keys and keeps existing work', quota.levelOk && quota.gddOk);

    const myStuff = await page.evaluate(async () => {
      const n = await JVDS.backpack.restoreFull({
        app: 'jvds-my-stuff', v: 1,
        items: { jvds_pixel: { cW: 9, cH: 9, frames: [] } },
        store: {
          app: 'jvds-asset-store', v: 1,
          handoff: { jvds_sfx_last: 'data:audio/wav;base64,BB' },
          assets: []
        }
      });
      return {
        n,
        pixelW: JSON.parse(localStorage.getItem('jvds_pixel') || '{}').cW,
        sfx: await JVDS_AssetStore.getItem('jvds_sfx_last')
      };
    });
    check('a My Stuff .jvds bundle also restores through the unified backpack', myStuff.pixelW === 9 && myStuff.sfx === 'data:audio/wav;base64,BB', String(myStuff.n));
    await browser.close();
  }

  await new Promise((r) => server.close(r));
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL UNIFIED BACKUP CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
