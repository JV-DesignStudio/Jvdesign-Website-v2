#!/usr/bin/env node
// tests/engine-gdevelop-http.js (A1906)
// Checks the GDevelop hub uses one age standard and explains support and
// experience, at 390px and 1440px.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

// A2608: the hub must not point at the removed -canvas ids.
const { assertHubData } = require('./lib/engine-hub');
assertHubData('gdevelop', {
  expectedStart: 'gdevelop-pong-workshop',
  absent: ['gdevelop-pong-canvas', 'gdevelop-adventure-canvas', 'gdevelop-platformer-canvas', 'gdevelop-pointclick-canvas', 'gdevelop-shooter-canvas', 'gdevelop-snake-canvas']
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
      await page.setBypassServiceWorker(true);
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

      let response = null;
      for (let attempt = 0; attempt < 2 && !(response && response.status() === 200); attempt++) {
        response = await page.goto(base + '/workshops/engine-gdevelop.html', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null);
        if (!(response && response.status() === 200)) await new Promise((r) => setTimeout(r, 300));
      }
      assert.equal(response && response.status(), 200, width + 'px status');

      const info = await page.evaluate(() => {
        const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
        return {
          ageNote: text(document.querySelector('.hub-age-note')),
          tags: [...document.querySelectorAll('.course-card .course-tag')].map(text),
          facts: [...document.querySelectorAll('.hub-fact')].map(text),
          heroNote: text(document.querySelector('.hub-cta-note')),
          heroLinks: [...document.querySelectorAll('.hub-cta-row a')].map((a) => a.getAttribute('href')),
          notice: text(document.querySelector('.hub-legacy')),
          foot: text(document.querySelector('.hub-foot')),
          editorLinks: document.querySelectorAll('a[href="https://editor.gdevelop.io"]').length,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });

      assert.ok(/Recommended age: 8\+/.test(info.ageNote), width + 'px hub note names 8+');
      assert.ok(/Adult guidance/.test(info.ageNote), width + 'px hub note names support');
      assert.ok(/no previous coding is needed/i.test(info.ageNote), width + 'px hub note names experience');
      assert.ok(info.tags.length > 0, width + 'px has cards');
      assert.ok(info.tags.every((tag) => /Ages \d+(-\d+)?\+?/.test(tag)), width + 'px every card shows one age format');
      assert.ok(info.facts.some((fact) => /Runs in your browser/i.test(fact)), width + 'px hero names the browser editor');
      assert.ok(info.editorLinks >= 1, width + 'px links the GDevelop browser editor');
      assert.ok(info.heroLinks.some((href) => /^demos\/gdevelop-.*-workshop\.html$/.test(href || '')), width + 'px hero links a finished demo');
      assert.ok(/school and library computers/i.test(info.heroNote), width + 'px hero note names school computers');
      assert.ok(!/not adding new lessons/i.test(info.notice), width + 'px hub notice is no longer dismissive');
      assert.ok(/browser/i.test(info.notice), width + 'px hub notice names the browser editor');
      assert.ok(/nothing to install/i.test(info.foot), width + 'px foot note says nothing to install');
      assert.ok(info.overflow <= 2, width + 'px horizontal overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px console or page errors: ' + errors.slice(0, 2).join(' | '));

      await page.close();
    }
    console.log('PASS engine-gdevelop-http: 390/1440, Ages 8+ cards, support and experience note, 0 errors, no overflow');
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error('FAIL engine-gdevelop-http: ' + error.message);
  process.exit(1);
});
