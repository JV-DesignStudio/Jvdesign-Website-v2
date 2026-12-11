#!/usr/bin/env node
// tests/workshop-hub-paths-http.js (WA-09)
// The hub must render every path from content/paths.json at 390 and 1440.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');
const ROOT = path.resolve(__dirname, '..');
const paths = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'paths.json'), 'utf8'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

(async () => {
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
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text()); });
      const response = await page.goto(base + '/pages/workshop.html', { waitUntil: 'networkidle0', timeout: 30000 });
      assert.equal(response && response.status(), 200, width + 'px status');
      await page.waitForFunction(() => document.querySelectorAll('#wsPathsGrid .ws-path-card').length > 0, { timeout: 15000 });
      const info = await page.evaluate(() => ({
        cards: document.querySelectorAll('#wsPathsGrid .ws-path-card').length,
        firstLevel: (document.querySelector('#wsPathsGrid .ws-path-level-link') || {}).getAttribute?.('href') || '',
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      assert.equal(info.cards, paths.length, width + 'px path cards');
      assert.ok(/^(\.\.\/|\/)workshops\//.test(info.firstLevel), width + 'px first level link ' + info.firstLevel);
      assert.ok(info.overflow <= 2, width + 'px overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS workshop-hub-paths-http: ' + paths.length + ' path cards at 390/1440, 0 errors, no overflow');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error('FAIL workshop-hub-paths-http: ' + e.message); process.exit(1); });
