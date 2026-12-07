#!/usr/bin/env node
// tests/stardew-world-workshop-http.js
// Renders the Stardew World Workshop series hub at 390 and 1440: the planner
// still works, the episode list is there, and no stale browser-Studio promise.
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
  '.ico': 'image/x-icon', '.zip': 'application/zip'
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

      const response = await page.goto(base + '/workshops/stardew-world-workshop.html', { waitUntil: 'load', timeout: 30000 });
      assert.equal(response && response.status(), 200, width + 'px status');

      const info = await page.evaluate(() => ({
        h1: document.querySelectorAll('h1').length,
        episodes: document.querySelectorAll('a[href*="stardew-world-ep"]').length,
        hero: !!document.getElementById('sdHero'),
        planner: !!document.getElementById('sdPlanner'),
        progress: !!document.getElementById('sdProgText'),
        staleStudio: /browser studio|open the Studio|Start walk test|Download your mod/i.test(document.body.innerText),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));

      assert.ok(info.h1 >= 1, width + 'px has an h1');
      assert.ok(info.episodes >= 10, width + 'px lists the episodes, got ' + info.episodes);
      assert.ok(info.hero, width + 'px living-world hero');
      assert.ok(info.planner, width + 'px map planner');
      assert.ok(info.progress, width + 'px progress dashboard');
      assert.ok(!info.staleStudio, width + 'px has no stale browser-studio promise');
      assert.ok(info.overflow <= 2, width + 'px horizontal overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px console or page errors: ' + errors.slice(0, 2).join(' | '));

      await page.close();
    }
    console.log('PASS stardew-world-workshop-http: 390/1440, planner, episode list, no stale studio promise, 0 errors');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => {
  console.error('FAIL stardew-world-workshop-http: ' + e.message);
  process.exit(1);
});
