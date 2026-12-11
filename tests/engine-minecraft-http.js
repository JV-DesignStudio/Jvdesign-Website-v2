#!/usr/bin/env node
// tests/engine-minecraft-http.js (WA-06)
// The Minecraft hub must say the Java Edition game is paid, not just "needs Java".
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');
const ROOT = path.resolve(__dirname, '..');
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
      const response = await page.goto(base + '/workshops/engine-minecraft.html', { waitUntil: 'load', timeout: 30000 });
      assert.equal(response && response.status(), 200, width + 'px status');
      const info = await page.evaluate(() => ({
        facts: [...document.querySelectorAll('.hub-fact')].map((f) => f.textContent.replace(/\s+/g, ' ').trim()),
        note: (document.querySelector('.hub-cta-note') || {}).textContent || '',
        text: document.body.textContent.replace(/\s+/g, ' '),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      assert.ok(info.facts.some((f) => /paid/i.test(f)), width + 'px hero names the paid game');
      assert.ok(/Minecraft Java Edition \(paid\)/i.test(info.text), width + 'px page names the paid edition');
      assert.ok(!/Free workshops, no account/i.test(info.text), width + 'px no free-no-account claim');
      assert.ok(info.overflow <= 2, width + 'px overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS engine-minecraft-http: 390/1440, paid Java Edition named, 0 errors, no overflow');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error('FAIL engine-minecraft-http: ' + e.message); process.exit(1); });
