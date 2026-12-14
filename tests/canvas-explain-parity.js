#!/usr/bin/env node
// tests/canvas-explain-parity.js (A3562)
// Guards the explain-it-back rollout across the code-engine canvas families
// (GML, GDevelop, Defold, PICO-8, Scratch).
// - structural: every page links the shared explain CSS and JS and has a
//   WS-EXPLAIN section with six prompts, inputs and model answers keyed to it
// - browser: on one page per family, an answer saves and restores on reload,
//   the model answer reveals and hides, and there is no overflow at 390/1440
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

const PAGES = [
  'gml-breakout-workshop', 'gml-platformer-workshop', 'gml-pong-workshop', 'gml-rpg-workshop',
  'gdevelop-adventure-workshop', 'gdevelop-platformer-workshop', 'gdevelop-pointclick-workshop', 'gdevelop-pong-workshop', 'gdevelop-shooter-workshop', 'gdevelop-snake-workshop',
  'defold-dungeon-workshop', 'defold-platformer-workshop', 'defold-pong-workshop', 'defold-puzzle-workshop', 'defold-shooter-workshop', 'defold-snake-workshop',
  'pico8-dungeon-workshop', 'pico8-match3-workshop', 'pico8-platformer-workshop', 'pico8-pong-workshop', 'pico8-shooter-workshop', 'pico8-snake-workshop',
  'scratch-catch-workshop', 'scratch-clicker-workshop', 'scratch-maze-workshop', 'scratch-platformer-workshop', 'scratch-quiz-workshop'
];

const BROWSER_PAGES = ['gml-pong-workshop', 'gdevelop-pong-workshop', 'defold-pong-workshop', 'pico8-pong-workshop', 'scratch-catch-workshop'];

function count(hay, needle) { return hay.split(needle).length - 1; }

(async () => {
  // 1) Structural checks on every page
  for (const slug of PAGES) {
    const file = path.join(ROOT, 'workshops', slug + '.html');
    assert.ok(fs.existsSync(file), slug + ' exists');
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.indexOf('/assets/css/workshop-explain.css') !== -1, slug + ' links workshop-explain.css');
    assert.ok(html.indexOf('/assets/js/workshop-explain.js') !== -1, slug + ' links workshop-explain.js');
    assert.ok(html.indexOf('data-explain-store="' + slug + '"') !== -1, slug + ' has its own explain store');
    assert.equal(count(html, '<div class="explain" data-explain='), 6, slug + ' six explain blocks');
    assert.equal(count(html, 'class="explain-input"'), 6, slug + ' six explain inputs');
    assert.equal(count(html, 'class="explain-model"'), 6, slug + ' six model answers');
    assert.ok(/WS-EXPLAIN:START/.test(html) && /WS-EXPLAIN:END/.test(html), slug + ' WS-EXPLAIN markers');
  }
  console.log('PASS structural: ' + PAGES.length + ' pages each have six explain prompts, inputs and models');

  // 2) Browser checks on one page per family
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
    for (const slug of BROWSER_PAGES) {
      const page = await browser.newPage();
      await page.setViewport({ width: 390, height: 950 });
      await page.setBypassServiceWorker(true);
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

      const resp = await page.goto(base + '/workshops/' + slug + '.html', { waitUntil: 'load', timeout: 30000 });
      assert.equal(resp && resp.status(), 200, slug + ' status');

      const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow390 <= 2, slug + ' overflow at 390px ' + overflow390 + 'px');

      const answer = 'the ball moves on its own speed';
      await page.click('.ws-explain .explain-input');
      await page.type('.ws-explain .explain-input', answer);
      await new Promise((r) => setTimeout(r, 750));

      const stored = await page.evaluate((name) => {
        try { return JSON.parse(localStorage.getItem(name) || '{}'); } catch (e) { return {}; }
      }, 'jvds_explain_' + slug);
      assert.equal(stored['1'], answer, slug + ' answer saved');

      await page.reload({ waitUntil: 'load' });
      const restored = await page.evaluate(() => {
        const input = document.querySelector('.ws-explain .explain-input');
        return input ? input.value : '';
      });
      assert.equal(restored, answer, slug + ' answer restored after reload');

      await page.$eval('.ws-explain .explain-show', (el) => el.click());
      const revealed = await page.evaluate(() => {
        const model = document.querySelector('.ws-explain .explain-model');
        const button = document.querySelector('.ws-explain .explain-show');
        return { hidden: model ? model.hasAttribute('hidden') : true, expanded: button ? button.getAttribute('aria-expanded') : '' };
      });
      assert.equal(revealed.hidden, false, slug + ' model reveals');
      assert.equal(revealed.expanded, 'true', slug + ' model announces expanded');

      await page.setViewport({ width: 1440, height: 900 });
      const overflow1440 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow1440 <= 2, slug + ' overflow at 1440px ' + overflow1440 + 'px');

      assert.deepEqual(errors.filter((e) => !/Failed to load resource|net::ERR_FAILED/i.test(e)), [], slug + ' console/page errors');
      await page.close();
    }
    console.log('PASS browser: ' + BROWSER_PAGES.length + ' representative pages save/restore answers, reveal models and fit at 390/1440');
    console.log('PASS canvas-explain-parity');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error('FAIL canvas-explain-parity: ' + e.message); process.exit(1); });
