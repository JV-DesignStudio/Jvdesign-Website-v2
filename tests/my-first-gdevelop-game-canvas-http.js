#!/usr/bin/env node
// tests/my-first-gdevelop-game-canvas-http.js (A3110)
// Page test for the My First GDevelop Game canvas page at 390 and 1440.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/my-first-gdevelop-game-canvas.html';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.sb3': 'application/octet-stream',
  '.zip': 'application/zip'
};

(async () => {
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (url.endsWith('/')) url += 'index.html';
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
      });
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
      await page.setRequestInterception(true);
      page.on('request', (r) =>
        r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')
          ? r.continue() : r.abort()
      );
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      const resp = await page.goto(base + '/' + PAGE, { waitUntil: 'load', timeout: 30000 });
      const where = PAGE + ' @' + width;
      assert.equal(resp && resp.status(), 200, where + ' status');
      const info = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        title: document.title
      }));
      assert.ok(info.overflow <= 2, where + ' horizontal overflow ' + info.overflow + 'px');
      assert.ok(info.title.length > 5, where + ' has a title');
      const realErrors = errors.filter((e) => !/Failed to load resource|net::ERR_FAILED/i.test(e));
      assert.deepEqual(realErrors, [], where + ' console/page errors');
      await page.close();
    }
    console.log('PASS my-first-gdevelop-game-canvas-http: page at 390/1440, no overflow, no errors');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error('FAIL my-first-gdevelop-game-canvas-http: ' + e.message); process.exit(1); });
