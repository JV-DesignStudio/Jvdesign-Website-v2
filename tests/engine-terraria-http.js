#!/usr/bin/env node
// tests/engine-terraria-http.js
// Guards the Terraria engine hub: paid game + free tools up front, Episode 1 CTA,
// 12 episodes + cheat sheet, no duplicate Start here block and no series-hub card.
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
  const source = fs.readFileSync(path.join(ROOT, 'workshops', 'engine-terraria.html'), 'utf8');
  assert.ok(/paid game/i.test(source), 'source names the paid game');
  assert.ok(/tModLoader/.test(source), 'source names tModLoader');
  assert.ok(/"coursePrerequisites"/.test(source), 'source has coursePrerequisites');
  assert.ok(!/id="s-start"|Start here with Terraria/.test(source), 'no duplicate Start here block');
  assert.ok(!/<a href="terraria-world-workshop\.html" class="course-card"/.test(source), 'no series-hub course card');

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

      const response = await page.goto(base + '/workshops/engine-terraria.html', { waitUntil: 'load', timeout: 30000 });
      assert.equal(response && response.status(), 200, width + 'px status');

      const info = await page.evaluate(() => ({
        h1: document.querySelectorAll('h1').length,
        need: (document.querySelector('.hub-need') || {}).textContent || '',
        facts: Array.from(document.querySelectorAll('.hub-fact')).map((f) => f.textContent.trim()),
        cta: Array.from(document.querySelectorAll('.hub-cta-primary')).map((a) => ({ text: a.textContent.trim(), href: a.getAttribute('href') })),
        episode1: !!document.querySelector('a[href="terraria-world-ep1-setup.html"].course-card'),
        seriesHubCard: !!document.querySelector('a[href="terraria-world-workshop.html"].course-card'),
        desc: (document.querySelector('meta[name="description"]') || {}).content || '',
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));

      assert.ok(info.h1 >= 1, width + 'px has an h1');
      assert.ok(/paid game/i.test(info.need), width + 'px need panel names the paid game');
      assert.ok(/tModLoader/.test(info.need), width + 'px need panel names tModLoader');
      assert.ok(info.facts.some((f) => /12 episodes \+ cheat sheet/i.test(f)), width + 'px hero count');
      assert.ok(info.cta.some((c) => /Start Episode 1/i.test(c.text) && c.href === 'terraria-world-ep1-setup.html'), width + 'px Episode 1 CTA');
      assert.ok(info.episode1, width + 'px Episode 1 course card');
      assert.ok(!info.seriesHubCard, width + 'px no series-hub course card');
      assert.ok(/paid Terraria game/i.test(info.desc), width + 'px description names the paid game');
      assert.ok(info.overflow <= 2, width + 'px horizontal overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px console or page errors: ' + errors.slice(0, 2).join(' | '));

      await page.close();
    }
    console.log('PASS engine-terraria-http: 390/1440, paid game + tModLoader setup, Episode 1 CTA, 12 episodes, no duplicate card, 0 errors');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error('FAIL engine-terraria-http: ' + e.message); process.exit(1); });
