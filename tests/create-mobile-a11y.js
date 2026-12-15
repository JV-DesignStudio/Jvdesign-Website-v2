#!/usr/bin/env node
/* A3625: Create hub and flagship tool viewport sweep at 320, 375, 390, 430,
 * 768, 1024 and 1440. Checks horizontal overflow and page errors. The 390 and
 * 1440 tool suites remain the deeper interaction tests. */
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
  '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json',
  '.map': 'application/json'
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
const VIEWPORTS = [
  { w: 320, h: 568 }, { w: 375, h: 667 }, { w: 390, h: 844 }, { w: 430, h: 932 },
  { w: 768, h: 1024 }, { w: 1024, h: 768 }, { w: 1440, h: 900 }
];
const PAGES = [
  { url: '/pages/dev-tools.html', all: true, ready: () => true },
  { url: '/tools/pixel-studio.html', widths: [320, 768, 1024], ready: () => typeof frames !== 'undefined' && frames.length > 0 },
  { url: '/tools/sound-studio.html', widths: [320, 768, 1024], ready: () => typeof tracks !== 'undefined' && tracks.length > 0 },
  { url: '/tools/level-designer.html', widths: [320, 768, 1024], ready: () => typeof layers !== 'undefined' && layers.length > 0 },
  { url: '/tools/arcade-game-maker.html', widths: [320, 768, 1024], ready: () => typeof customSpriteDataUrl !== 'undefined' && !!window.GameAudio }
];
async function waitFor(page, fn, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { if (await page.evaluate(fn)) return true; } catch (e) {}
    await new Promise((r) => setTimeout(r, 120));
  }
  return false;
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const spec of PAGES) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|ServiceWorker|sw\.js|is\.gd|aborted|cookie|analytics|font/i.test(t)) return;
        errors.push('console: ' + t.slice(0, 100));
      });
      for (const vp of VIEWPORTS) {
        if (!spec.all && !spec.widths.includes(vp.w)) continue;
        await page.setViewport({ width: vp.w, height: vp.h, isMobile: vp.w <= 430, hasTouch: vp.w <= 430 });
        errors.length = 0;
        await page.goto(base + spec.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        const ok = await waitFor(page, spec.ready, 20000);
        await new Promise((r) => setTimeout(r, 250));
        const out = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          docW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth
        }));
        check(`${path.basename(spec.url)} @ ${vp.w}px loads`, ok);
        check(`${path.basename(spec.url)} @ ${vp.w}px no horizontal scroll`, out.overflow <= 2, `${out.docW}/${out.clientW}`);
        check(`${path.basename(spec.url)} @ ${vp.w}px no runtime errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
      }
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CREATE MOBILE VIEWPORT CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
