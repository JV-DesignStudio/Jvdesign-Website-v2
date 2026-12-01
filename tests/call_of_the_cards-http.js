#!/usr/bin/env node
// tests/call_of_the_cards-http.js (A3165)
// The catalogue page must own the screen (no page scroll), open on the rival
// picker, start a real hand, and keep the rules in the How to play panel.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
let failures = 0;
const check = (name, ok, detail) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : '')); if (!ok) failures++; };

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const vp of [{ name: '390', width: 390, height: 844, mobile: true }, { name: '1440', width: 1440, height: 900, mobile: false }]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 100)); });
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.mobile, hasTouch: vp.mobile });
      await page.goto(base + '/games/call_of_the_cards.html', { waitUntil: 'load', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 800));

      const load = await page.evaluate(() => ({
        scroll: document.documentElement.scrollHeight - window.innerHeight,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        overlay: !!document.getElementById('modeOverlay') && getComputedStyle(document.getElementById('modeOverlay')).display !== 'none',
        help: !!document.getElementById('cocHelpBtn'),
        playVisible: (() => { const b = document.querySelector('.mode-btn.mode-ai'); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; })()
      }));
      check(vp.name + ': no vertical page scroll', load.scroll <= 2, String(load.scroll));
      check(vp.name + ': no horizontal overflow', load.overflowX <= 2, String(load.overflowX));
      check(vp.name + ': opens on the rival picker', load.overlay);
      check(vp.name + ': Play vs AI is visible', load.playVisible);
      check(vp.name + ': How to play button present', load.help);

      const opened = await page.evaluate(() => {
        const b = document.getElementById('cocHelpBtn');
        if (!b) return false;
        b.click();
        return document.getElementById('rules').classList.contains('coc-help-open');
      });
      check(vp.name + ': How to play opens the rules panel', opened);
      const closed = await page.evaluate(() => {
        const b = document.getElementById('cocHelpClose');
        if (!b) return false;
        b.click();
        return !document.getElementById('rules').classList.contains('coc-help-open');
      });
      check(vp.name + ': rules panel closes', closed);

      const started = await page.evaluate(() => {
        const b = document.querySelector('.mode-btn.mode-ai');
        if (!b) return false;
        b.click();
        return true;
      });
      await new Promise((r) => setTimeout(r, 800));
      const hand = await page.evaluate(() => (document.getElementById('playerHand') ? document.getElementById('playerHand').children.length : 0));
      check(vp.name + ': vs AI starts a real hand', started && hand > 0, 'cards=' + hand);
      check(vp.name + ': no page or console errors', errors.length === 0, errors.slice(0, 1).join(''));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  console.log(failures ? '\n' + failures + ' FAILED' : '\nCall of the Cards fullscreen: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
