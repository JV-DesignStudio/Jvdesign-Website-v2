#!/usr/bin/env node
/* A3624: My Stuff backup across two fresh browser profiles.
 * Exports a .jvds bundle on device A, imports it on a clean device B, proves
 * matching saves are replaced while unrelated saves stay, handoff keys in the
 * IndexedDB store come back, and corrupt files fail without wiping work. */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.map': 'application/json'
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
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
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
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  const pixel = JSON.stringify({ cW: 8, cH: 8, frames: [[new Array(8 * 8 * 4).fill(255)]] });
  const gdd = JSON.stringify({ gameTitle: 'Moon Quest' });

  // ---- Device A: make work and export a .jvds backup -------------------
  let bundleText = '';
  let fileName = '';
  {
    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.goto(base + '/pages/dev-tools.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(page, () => typeof window.myStuffExportAll === 'function');
    const out = await page.evaluate(async ({ PNG, pixel, gdd }) => {
      localStorage.setItem('jvds_pixel', pixel);
      localStorage.setItem('jvds_gdd', gdd);
      localStorage.setItem('jvds_sprite_player', PNG);
      const captured = { name: '', text: '' };
      const origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (blob) {
        try { blob.text().then((t) => { captured.text = t; }); } catch (e) {}
        return origCreate(blob);
      };
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { captured.name = this.download || ''; };
      window.myStuffExportAll();
      for (let i = 0; i < 60 && !captured.text; i++) await new Promise((r) => setTimeout(r, 50));
      HTMLAnchorElement.prototype.click = origClick;
      URL.createObjectURL = origCreate;
      return captured;
    }, { PNG, pixel, gdd });
    bundleText = out.text;
    fileName = out.name;
    await browser.close();
  }
  check('My Stuff exports a .jvds backup filename', /\.jvds$/.test(fileName), fileName);
  let bundle = null;
  try { bundle = JSON.parse(bundleText); } catch (e) {}
  check('export contains My Stuff items', !!(bundle && bundle.items && bundle.items.jvds_pixel && bundle.items.jvds_gdd));
  check('export contains the central handoff store and sprite key', !!(bundle && bundle.store && bundle.store.app === 'jvds-asset-store' && bundle.store.handoff && bundle.store.handoff.jvds_sprite_player === PNG));

  // ---- Device B: clean profile imports and replaces matching saves ------
  {
    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.goto(base + '/pages/dev-tools.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(page, () => typeof window.myStuffImportFile === 'function');
    const out = await page.evaluate(async (text) => {
      localStorage.setItem('jvds_pixel', JSON.stringify({ cW: 4, cH: 4, frames: [[new Array(64).fill(0)]] }));
      localStorage.setItem('jvds_bitmapfont', JSON.stringify({ gw: 8, gh: 8, chars: { A: [0] } }));
      const file = new File([text], 'my-stuff-bundle.jvds', { type: 'application/json' });
      window.myStuffImportFile({ files: [file], value: '' });
      for (let i = 0; i < 60; i++) {
        const ok = await window.JVDS_AssetStore && await window.JVDS_AssetStore.getItem('jvds_sprite_player');
        if (ok) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 300));
      const pixel = JSON.parse(localStorage.getItem('jvds_pixel') || '{}');
      const gdd = JSON.parse(localStorage.getItem('jvds_gdd') || '{}');
      const font = JSON.parse(localStorage.getItem('jvds_bitmapfont') || '{}');
      const sprite = localStorage.getItem('jvds_sprite_player') || '';
      const cards = [...document.querySelectorAll('#myStuffGrid .my-stuff-card-name')].map((x) => x.textContent);
      await window.JVDS_AssetStore.flush();
      const exported = await window.JVDS_AssetStore.exportBundle();
      return { pixelW: pixel.cW, gddTitle: gdd.gameTitle, fontA: font.chars && font.chars.A ? 1 : 0, sprite, cards, storeKey: exported.handoff.jvds_sprite_player };
    }, bundleText);
    check('import replaces the matching Pixel Studio save', out.pixelW === 8, String(out.pixelW));
    check('import replaces the matching Game Design Studio save', out.gddTitle === 'Moon Quest', out.gddTitle);
    check('import keeps unrelated local saves', out.fontA === 1);
    check('import restores the handoff sprite through the store', !!PNG && out.sprite === PNG && out.storeKey === PNG);
    check('My Stuff shelf lists the restored work', out.cards.includes('Pixel Studio') && out.cards.includes('Game Design Studio'), out.cards.join(', '));

    const corrupt = await page.evaluate(async () => {
      const file = new File(['{not json'], 'broken.jvds', { type: 'application/json' });
      window.myStuffImportFile({ files: [file], value: '' });
      await new Promise((r) => setTimeout(r, 300));
      return { pixel: JSON.parse(localStorage.getItem('jvds_pixel') || '{}').cW };
    });
    check('a corrupt import file leaves existing work intact', corrupt.pixel === 8, String(corrupt.pixel));
    await browser.close();
  }

  await new Promise((r) => server.close(r));
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL MY STUFF BACKUP CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
