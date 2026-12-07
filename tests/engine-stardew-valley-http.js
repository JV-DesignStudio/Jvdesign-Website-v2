#!/usr/bin/env node
// tests/engine-stardew-valley-http.js
// Renders the Stardew Valley engine hub at 390 and 1440 and proves the honest
// setup panel names the paid game, links the game and SMAPI, and stays clean.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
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
      page.on('request', (r) => {
        const url = r.url();
        if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) r.continue();
        else r.abort();
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text());
      });

      const response = await page.goto(base + '/workshops/engine-stardew-valley.html', { waitUntil: 'load', timeout: 30000 });
      assert.equal(response && response.status(), 200, width + 'px status');

      const info = await page.evaluate(() => ({
        h1: document.querySelectorAll('h1').length,
        episodes: document.querySelectorAll('a[href*="stardew-world-ep"]').length,
        setup: !!document.querySelector('.hub-setup'),
        gameLink: !!document.querySelector('.hub-setup a[href="https://www.stardewvalley.net/"]'),
        smapiLink: !!document.querySelector('.hub-setup a[href="https://smapi.io/"]'),
        desc: (document.querySelector('meta[name="description"]') || {}).content || '',
        paidFact: Array.from(document.querySelectorAll('.hub-fact')).some((f) => /Free guides, paid game/i.test(f.textContent)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));

      assert.ok(info.h1 >= 1, width + 'px has an h1');
      assert.ok(info.episodes >= 10, width + 'px lists the episodes, got ' + info.episodes);
      assert.ok(info.setup, width + 'px what-you-need setup panel');
      assert.ok(info.gameLink, width + 'px setup links the paid game');
      assert.ok(info.smapiLink, width + 'px setup links SMAPI');
      assert.ok(/paid game/i.test(info.desc), width + 'px description names the paid game');
      assert.ok(info.paidFact, width + 'px hero fact names the paid game');
      assert.ok(info.overflow <= 2, width + 'px horizontal overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px console or page errors: ' + errors.slice(0, 2).join(' | '));

      await page.close();
    }
    console.log('PASS engine-stardew-valley-http: 390/1440, paid game + SMAPI setup, episode list, 0 errors');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => {
  console.error('FAIL engine-stardew-valley-http: ' + e.message);
  process.exit(1);
});
