#!/usr/bin/env node
// tests/engine-defold-http.js (A1882)
// Checks the Defold engine hub shows one age and difficulty format on every
// card, and the hub note explains the recommended age separately from the
// difficulty. Runs at 390px and 1440px with no overflow or page errors.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

// A2607: the hub must not point at the removed -canvas ids.
const { assertHubData } = require('./lib/engine-hub');
assertHubData('defold', {
  expectedStart: 'defold-pong-workshop',
  absent: ['defold-pong-canvas', 'defold-dungeon-canvas', 'defold-platformer-canvas', 'defold-puzzle-canvas', 'defold-shooter-canvas', 'defold-snake-canvas']
});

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
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
      });
      res.end(err ? '' : data);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 950 });
      await page.setRequestInterception(true);
      page.on('request', (r) => (
        r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')
          ? r.continue()
          : r.abort()
      ));

      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) {
          errors.push(m.text());
        }
      });

      const response = await page.goto(base + '/workshops/engine-defold.html', { waitUntil: 'load', timeout: 30000 });
      assert.equal(response && response.status(), 200, width + 'px status');

      const info = await page.evaluate(() => {
        const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
        const tags = [...document.querySelectorAll('.course-card .course-tag')].map(text);
        const ladder = [...document.querySelectorAll('.hub-ladder li')].map((li) => ({
          title: text(li.querySelector('a')),
          level: text(li.querySelector('.hub-ladder-level')),
          href: (li.querySelector('a') || {}).getAttribute ? li.querySelector('a').getAttribute('href') : ''
        }));
        const setup = document.getElementById('defold-setup');
        const setupText = setup ? setup.textContent.replace(/\s+/g, ' ').trim() : '';
        return {
          tags,
          ladder,
          ageNote: text(document.querySelector('.hub-age-note')),
          setup: !!setup,
          setupTwoWays: /Two ways to follow along/.test(setupText),
          setupDownload: !!(setup && setup.querySelector('a[href="https://defold.com/download/"]')),
          setupFirstWorkshop: !!(setup && setup.querySelector('a[href="defold-pong-workshop.html"]')),
          setupSchool: /school computer/i.test(setupText),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });

      assert.ok(info.tags.length > 0, width + 'px has workshop cards');
      assert.ok(info.tags.every((tag) => /Ages \d+(-\d+)?\+?/.test(tag)), width + 'px every card shows one age format');
      assert.ok(info.tags.every((tag) => /(Beginner|Intermediate|Advanced)/.test(tag)), width + 'px every card names a level');
      assert.ok(/Recommended age: 10\+/.test(info.ageNote), width + 'px hub note names the recommended age');

      const expectedLadder = [
        ['Pong', 'Beginner'],
        ['Snake', 'Beginner+'],
        ['Space Shooter', 'Intermediate'],
        ['Puzzle Match', 'Intermediate'],
        ['Dungeon Crawler', 'Advanced'],
        ['Platformer', 'Advanced capstone']
      ];
      assert.equal(info.ladder.length, expectedLadder.length, width + 'px ladder length');
      expectedLadder.forEach(([title, level], i) => {
        assert.equal(info.ladder[i].title, title, width + 'px ladder title ' + i);
        assert.equal(info.ladder[i].level, level, width + 'px ladder level ' + i);
        assert.ok(/^defold-.+-workshop\.html$/.test(info.ladder[i].href), width + 'px ladder href ' + i);
      });
      assert.ok(/Beginner/.test(info.ageNote), width + 'px hub note names the difficulty separately');
      assert.ok(/adult/i.test(info.ageNote), width + 'px hub note names adult support');
      assert.ok(info.setup, width + 'px clear setup section');
      assert.ok(info.setupTwoWays, width + 'px setup names two ways to follow along');
      assert.ok(info.setupDownload, width + 'px setup links the Defold download');
      assert.ok(info.setupFirstWorkshop, width + 'px setup links the first workshop');
      assert.ok(info.setupSchool, width + 'px setup keeps the school-computer note');
      assert.ok(info.overflow <= 2, width + 'px horizontal overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px console or page errors: ' + errors.slice(0, 2).join(' | '));

      await page.close();
    }
    console.log('PASS engine-defold-http: 390/1440, one age and difficulty format, hub note, 0 errors, no overflow');
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error('FAIL engine-defold-http: ' + error.message);
  process.exit(1);
});
