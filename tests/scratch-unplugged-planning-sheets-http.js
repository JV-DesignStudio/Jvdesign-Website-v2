#!/usr/bin/env node
// tests/scratch-unplugged-planning-sheets-http.js (A3930): the printable
// Scratch unplugged planning activity sheets. Checks six sheets, print
// controls and zero overflow at 390px and 1440px.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/run-sheets/scratch-unplugged-planning-sheets.html';
const SHEETS = ['sheet-catch', 'sheet-platformer', 'sheet-quiz', 'sheet-maze', 'sheet-clicker', 'sheet-story'];
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

(async () => {
  const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
  for (const id of SHEETS) assert.ok(html.includes('id="' + id + '"'), 'has sheet ' + id);
  assert.ok(/@media print/.test(html), 'has print styles');
  assert.ok(html.includes('data-tu-print'), 'has a print button');
  assert.ok(/Unplugged activity/i.test(html), 'has unplugged activities');
  assert.ok(html.includes('track-upgrades.js'), 'loads the print script');
  for (const anchor of SHEETS) assert.ok(html.includes('#sheet-' + anchor.replace('sheet-', '')), 'nav link for ' + anchor);

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(err ? '' : data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 950 });
      await page.setBypassServiceWorker(true);
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort()));
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text()); });
      const resp = await page.goto(base + '/' + PAGE, { waitUntil: 'load', timeout: 30000 });
      assert.equal(resp && resp.status(), 200, width + 'px status');

      const info = await page.evaluate(() => {
        const sections = [...document.querySelectorAll('.us-sheet')];
        return {
          sheets: sections.map((s) => s.id),
          allVisible: sections.every((s) => s.getBoundingClientRect().height > 40),
          printBtn: !!document.querySelector('[data-tu-print]') && document.querySelector('[data-tu-print]').getBoundingClientRect().height > 10,
          backLink: !!document.querySelector('a[href="../my-first-scratch-game.html"]'),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      assert.deepEqual(info.sheets, SHEETS, width + 'px six sheets in order');
      assert.ok(info.allVisible, width + 'px every sheet is visible');
      assert.ok(info.printBtn, width + 'px print button visible');
      assert.ok(info.backLink, width + 'px back link to the Scratch hub');
      assert.ok(info.overflow <= 2, width + 'px horizontal overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px console/page errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS scratch-unplugged-planning-sheets-http: 390/1440, six planning sheets, print button, 0 errors, no overflow');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error('FAIL scratch-unplugged-planning-sheets-http: ' + (e && e.stack ? e.stack : e)); process.exit(1); });
