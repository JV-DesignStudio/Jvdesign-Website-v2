#!/usr/bin/env node
/* Backup & Restore page: unified JSON export includes workshop progress and
 * the artwork/sound store, and a .jvds unified backup imports through the page. */
'use strict';
const fs = require('fs');
const os = require('os');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json'
};
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
};
const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(path.normalize(ROOT))) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const vp of [{ name: '390', w: 390, h: 844, m: true }, { name: '1440', w: 1440, h: 900, m: false }]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('dialog', (d) => d.accept());
      await page.setViewport({ width: vp.w, height: vp.h, isMobile: vp.m, hasTouch: vp.m });
      await page.goto(base + '/tools/backup-restore.html', { waitUntil: 'networkidle2', timeout: 30000 });
      const state = await page.evaluate(async () => {
        await (window.JVDS_AssetStore && JVDS_AssetStore.ready);
        return {
          title: document.title,
          hasBackpack: !!(window.JVDS && JVDS.backpack && typeof JVDS.backpack.restoreFull === 'function'),
          hasStore: !!(window.JVDS_AssetStore && typeof JVDS_AssetStore.exportBundleSync === 'function'),
          text: document.body.textContent,
          buttons: ['btnJSON', 'btnZIP', 'btnPreview', 'btnImport'].every((id) => !!document.getElementById(id)),
          overflow: document.documentElement.scrollWidth - window.innerWidth
        };
      });
      check(vp.name + 'px: page loads with the backup title', /Backup/.test(state.title), state.title);
      check(vp.name + 'px: unified backpack and asset store load', state.hasBackpack && state.hasStore);
      check(vp.name + 'px: page explains workshop progress and artwork/sounds', /workshop progress/i.test(state.text) && /artwork/i.test(state.text));
      check(vp.name + 'px: export/import controls exist', state.buttons);
      check(vp.name + 'px: no horizontal overflow', state.overflow <= 2, String(state.overflow));
      check(vp.name + 'px: no runtime errors', errors.length === 0, errors.join(' | '));

      if (vp.name === '390') {
        const out = await page.evaluate(async () => {
          localStorage.setItem('jvds_pixel', JSON.stringify({ cW: 8, cH: 8, frames: [] }));
          localStorage.setItem('wkp_workshops_test_html', '[1,2]');
          localStorage.setItem('unrelated-key', 'stay');
          await JVDS_AssetStore.putAsset({ id: 'asset-1', kind: 'sprite', name: 'Hero', tool: 'pixel-studio', at: new Date().toISOString(), payload: { dataUrl: 'data:image/png;base64,AA' } });
          await JVDS_AssetStore.flush();
          const captured = { text: '' };
          const origCreate = URL.createObjectURL.bind(URL);
          URL.createObjectURL = function (blob) { try { blob.text().then((t) => { captured.text = t; }); } catch (e) {} return origCreate(blob); };
          const origClick = HTMLAnchorElement.prototype.click;
          HTMLAnchorElement.prototype.click = function () {};
          await exportJSON();
          for (let i = 0; i < 40 && !captured.text; i++) await new Promise((r) => setTimeout(r, 50));
          HTMLAnchorElement.prototype.click = origClick;
          URL.createObjectURL = origCreate;
          const parsed = JSON.parse(captured.text || '{}');
          return {
            keys: Object.keys(parsed.data || {}),
            assets: parsed.store && Array.isArray(parsed.store.assets) ? parsed.store.assets.length : 0
          };
        });
        check('JSON export includes workshop progress', out.keys.includes('wkp_workshops_test_html'), out.keys.join(','));
        check('JSON export includes the artwork/sound store', out.assets === 1, String(out.assets));
        check('JSON export still leaves unrelated keys out', !out.keys.includes('unrelated-key'));

        // A .jvds unified backup imports through the page.
        const tmp = path.join(os.tmpdir(), 'jvds-backup-page-' + Date.now() + '.jvds');
        fs.writeFileSync(tmp, JSON.stringify({
          format: 'jvds-backpack', v: 1,
          keys: { jvds_level_autosave: JSON.stringify({ name: 'Unified Level' }), wkp_workshops_restored_html: '[1]' },
          store: { app: 'jvds-asset-store', v: 1, handoff: {}, assets: [{ id: 'asset-2', kind: 'sound', name: 'Beep', tool: 'sound-studio', at: new Date().toISOString(), payload: { dataUrl: 'data:audio/wav;base64,AA' } }] }
        }));
        const input = await page.$('#fileIn');
        await input.uploadFile(tmp);
        await page.click('#btnImport');
        await page.waitForFunction(() => localStorage.getItem('wkp_workshops_restored_html') === '[1]', { timeout: 10000 });
        const restored = await page.evaluate(async () => {
          await JVDS_AssetStore.flush();
          const assets = await JVDS_AssetStore.getAssets();
          return {
            level: JSON.parse(localStorage.getItem('jvds_level_autosave') || '{}').name,
            unrelated: localStorage.getItem('unrelated-key'),
            asset: assets.some((a) => a.id === 'asset-2')
          };
        });
        check('.jvds unified backup restores saves through the page', restored.level === 'Unified Level', String(restored.level));
        check('.jvds unified backup restores artwork/sound assets', restored.asset);
        check('.jvds unified backup leaves unrelated saves alone', restored.unrelated === 'stay');
        fs.unlinkSync(tmp);
      }
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL BACKUP RESTORE PAGE CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
