#!/usr/bin/env node
// Kiosk mode test: one button enters a 16:9 letterboxed high-contrast view on a
// tool and a game page at 390 and 1440, hides site chrome, keeps no horizontal
// scroll, and exits with Escape or the same button.
// Run: node tests/kiosk-mode.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const PAGES = [
  { p: 'tools/pixel-studio.html', label: 'tool' },
  { p: 'games/candy_kingdom.html', label: 'game' }
];
const VIEWPORTS = [{ w: 390, h: 844, mobile: true }, { w: 1440, h: 900, mobile: false }];
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  const file = path.resolve(ROOT, '.' + rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const vp of VIEWPORTS) {
      for (const cfg of PAGES) {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 120)); });
        await page.setViewport({ width: vp.w, height: vp.h, isMobile: vp.mobile, hasTouch: vp.mobile });
        await page.goto(base + '/' + cfg.p + '?test=1', { waitUntil: 'load', timeout: 30000 });
        await page.waitForFunction(() => !!window.JVDSKiosk && !!document.getElementById('jvds-kiosk-btn'), { timeout: 15000 });
        await new Promise((r) => setTimeout(r, 400));
        const btn = await page.evaluate(() => {
          const b = document.getElementById('jvds-kiosk-btn');
          const r = b.getBoundingClientRect();
          return { text: b.textContent.trim(), h: r.height, w: r.width, visible: r.width > 10 && r.height > 10 };
        });
        check(`${vp.w} ${cfg.label}: kiosk button is visible and 44px`, btn.visible && btn.h >= 44 && btn.w >= 44 && btn.text === 'Kiosk', JSON.stringify(btn));

        await page.evaluate(() => document.getElementById('jvds-kiosk-btn').click());
        await new Promise((r) => setTimeout(r, 200));
        const on = await page.evaluate(() => {
          const k = window.JVDSKiosk;
          const t = k.getTarget();
          const r = t ? t.getBoundingClientRect() : null;
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const header = document.querySelector('.site-header, #siteHeader, header');
          const b = document.getElementById('jvds-kiosk-btn');
          return {
            active: k.isActive(),
            cls: document.documentElement.classList.contains('jvds-kiosk'),
            backdrop: !!document.getElementById('jvds-kiosk-backdrop'),
            target: t ? t.tagName + (t.id ? '#' + t.id : '') + (t.className ? '.' + String(t.className).split(' ')[0] : '') : null,
            rect: r ? { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), t: Math.round(r.top) } : null,
            ratio: r ? r.width / r.height : 0,
            fits: !!(r && r.width <= vw + 2 && r.height <= vh + 2 && r.left >= -2 && r.top >= -2),
            centered: !!(r && Math.abs((r.left + r.width / 2) - vw / 2) < 3 && Math.abs((r.top + r.height / 2) - vh / 2) < 3),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            btnText: b.textContent.trim(),
            pressed: b.getAttribute('aria-pressed'),
            chromeHidden: header ? getComputedStyle(header).display === 'none' : true
          };
        });
        check(`${vp.w} ${cfg.label}: kiosk enters, hides chrome and fits 16:9`,
          on.active && on.cls && on.backdrop && on.target && Math.abs(on.ratio - 16 / 9) < 0.03 && on.fits && on.centered && on.overflow <= 1 && on.btnText === 'Exit kiosk' && on.pressed === 'true' && on.chromeHidden,
          JSON.stringify(on));

        await page.keyboard.press('Escape');
        await new Promise((r) => setTimeout(r, 150));
        const off = await page.evaluate(() => {
          const b = document.getElementById('jvds-kiosk-btn');
          return {
            active: window.JVDSKiosk.isActive(),
            cls: document.documentElement.classList.contains('jvds-kiosk'),
            backdrop: !!document.getElementById('jvds-kiosk-backdrop'),
            target: window.JVDSKiosk.getTarget(),
            btnText: b.textContent.trim(),
            pressed: b.getAttribute('aria-pressed')
          };
        });
        check(`${vp.w} ${cfg.label}: Escape exits kiosk and restores the view`,
          !off.active && !off.cls && !off.backdrop && off.target === null && off.btnText === 'Kiosk' && off.pressed === 'false', JSON.stringify(off));

        await page.evaluate(() => document.getElementById('jvds-kiosk-btn').click());
        await new Promise((r) => setTimeout(r, 100));
        const reentered = await page.evaluate(() => window.JVDSKiosk.isActive());
        await page.evaluate(() => document.getElementById('jvds-kiosk-btn').click());
        await new Promise((r) => setTimeout(r, 100));
        const reexited = await page.evaluate(() => !window.JVDSKiosk.isActive() && !document.documentElement.classList.contains('jvds-kiosk'));
        check(`${vp.w} ${cfg.label}: the same button enters and exits kiosk`, reentered && reexited);
        check(`${vp.w} ${cfg.label}: no page or console errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
        await page.close();
      }
    }
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nALL KIOSK MODE CHECKS PASSED');
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
