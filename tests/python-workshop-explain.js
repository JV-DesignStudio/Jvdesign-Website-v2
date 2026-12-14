#!/usr/bin/env node
// tests/python-workshop-explain.js (A3543)
// Guards the Python episode explain-it-back and Debug It blocks:
// - six explain prompts and a Debug It block with hints on each page
// - typing an answer saves it in localStorage and it survives a reload
// - the model answer reveals and hides
// - no horizontal overflow at 390px
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

const PAGES = [
  'python-catch-workshop',
  'python-platformer-workshop',
  'python-dodge-workshop',
  'python-maze-workshop',
  'python-breakout-workshop',
  'python-breakout-part2-workshop',
  'python-platformer-part2-workshop'
];

(async () => {
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (url.endsWith('/')) url += 'index.html';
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
    for (const slug of PAGES) {
      const pageUrl = base + '/workshops/' + slug + '.html';
      const page = await browser.newPage();
      await page.setViewport({ width: 390, height: 950 });
      await page.setBypassServiceWorker(true);
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

      const resp = await page.goto(pageUrl, { waitUntil: 'load', timeout: 30000 });
      assert.equal(resp && resp.status(), 200, slug + ' status');

      const info = await page.evaluate(() => {
        const root = document.querySelector('.ws-explain');
        const debug = document.querySelector('.ws-debug');
        return {
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          explains: root ? root.querySelectorAll('.explain').length : 0,
          inputs: root ? root.querySelectorAll('.explain-input').length : 0,
          debugBlocks: debug ? 1 : 0,
          hints: debug ? debug.querySelectorAll('details').length : 0
        };
      });
      assert.ok(info.overflow <= 2, slug + ' horizontal overflow ' + info.overflow + 'px');
      assert.equal(info.explains, 6, slug + ' explain prompts');
      assert.equal(info.inputs, 6, slug + ' explain inputs');
      assert.equal(info.debugBlocks, 1, slug + ' Debug It block');
      assert.ok(info.hints >= 3, slug + ' Debug It hints, got ' + info.hints);

      const answer = 'gravity pulls the player down';
      await page.click('.ws-explain .explain-input');
      await page.type('.ws-explain .explain-input', answer);
      await new Promise((r) => setTimeout(r, 750));

      const stored = await page.evaluate((name) => {
        try { return JSON.parse(localStorage.getItem(name) || '{}'); } catch (e) { return {}; }
      }, 'jvds_explain_' + slug);
      assert.equal(stored['1'], answer, slug + ' answer saved to localStorage');

      await page.reload({ waitUntil: 'load' });
      const restored = await page.evaluate(() => {
        const input = document.querySelector('.ws-explain .explain-input');
        return input ? input.value : '';
      });
      assert.equal(restored, answer, slug + ' answer restored after reload');

      const before = await page.evaluate(() => {
        const model = document.querySelector('.ws-explain .explain-model');
        return { hidden: model ? model.hasAttribute('hidden') : true };
      });
      assert.equal(before.hidden, true, slug + ' model answer starts hidden');

      await page.$eval('.ws-explain .explain-show', (el) => el.click());
      const after = await page.evaluate(() => {
        const model = document.querySelector('.ws-explain .explain-model');
        const button = document.querySelector('.ws-explain .explain-show');
        return {
          hidden: model ? model.hasAttribute('hidden') : true,
          expanded: button ? button.getAttribute('aria-expanded') : ''
        };
      });
      assert.equal(after.hidden, false, slug + ' model answer reveals');
      assert.equal(after.expanded, 'true', slug + ' model button announces expanded');

      await page.$eval('.ws-explain .explain-show', (el) => el.click());
      const hiddenAgain = await page.evaluate(() => {
        const model = document.querySelector('.ws-explain .explain-model');
        return model ? model.hasAttribute('hidden') : false;
      });
      assert.equal(hiddenAgain, true, slug + ' model answer hides again');

      assert.deepEqual(errors.filter((e) => !/Failed to load resource|net::ERR_FAILED/i.test(e)), [], slug + ' console/page errors');
      await page.close();
    }
    console.log('PASS python-workshop-explain: ' + PAGES.length + ' pages have six explain prompts, saved answers, model reveal and a Debug It block at 390px');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error('FAIL python-workshop-explain: ' + e.message); process.exit(1); });
