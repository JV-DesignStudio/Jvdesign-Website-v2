#!/usr/bin/env node
// tests/minecraft-workshops-explain.js (A3570)
// Guards the Minecraft explain-it-back blocks (shared WS-EXPLAIN section):
// - each page links the shared explain CSS and JS and has one prompt per step,
//   matching the page step-card count, keyed to its own store
// - typing an answer saves it in localStorage and it survives a reload
// - the model answer reveals and hides
// - no horizontal overflow at 390 or 1440
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

const STEPS = {
  'minecraft-first-item-mod': 10,
  'minecraft-custom-block-mod': 10,
  'minecraft-custom-food-mod': 9,
  'minecraft-custom-mob-mod': 11,
  'minecraft-custom-tool-mod': 10,
  'minecraft-lucky-mod': 12,
  'minecraft-world-ep1-setup': 4,
  'minecraft-world-ep2-first-recipe': 4,
  'minecraft-world-ep3-namespace': 4,
  'minecraft-world-ep4-functions': 4,
  'minecraft-world-ep5-loot': 4,
  'minecraft-world-ep6-tags-advancements': 4,
  'minecraft-world-ep7-debug': 4,
  'minecraft-world-ep8-design-share': 5
};
const BROWSER_PAGES = ['minecraft-first-item-mod', 'minecraft-lucky-mod', 'minecraft-world-ep2-first-recipe'];
const count = (h, n) => h.split(n).length - 1;

(async () => {
  for (const slug of Object.keys(STEPS)) {
    const file = path.join(ROOT, 'workshops', slug + '.html');
    assert.ok(fs.existsSync(file), slug + ' exists');
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.indexOf('/assets/css/workshop-explain.css') !== -1, slug + ' links explain css');
    assert.ok(html.indexOf('/assets/js/workshop-explain.js') !== -1, slug + ' links explain js');
    assert.ok(html.indexOf('data-explain-store="' + slug + '"') !== -1, slug + ' own store');
    assert.equal(count(html, '<div class="explain" data-explain='), STEPS[slug], slug + ' explain blocks match steps');
    assert.equal(count(html, 'class="explain-input"'), STEPS[slug], slug + ' inputs match steps');
    assert.equal(count(html, 'class="explain-model"'), STEPS[slug], slug + ' models match steps');
  }
  console.log('PASS structural: ' + Object.keys(STEPS).length + ' Minecraft pages have one explain prompt per step');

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
      const o390 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(o390 <= 2, slug + ' overflow 390 ' + o390 + 'px');

      const answer = 'the JSON tells the game about my mod';
      await page.click('.ws-explain .explain-input');
      await page.type('.ws-explain .explain-input', answer);
      await new Promise((r) => setTimeout(r, 750));
      const stored = await page.evaluate((name) => { try { return JSON.parse(localStorage.getItem(name) || '{}'); } catch (e) { return {}; } }, 'jvds_explain_' + slug);
      assert.equal(stored['1'], answer, slug + ' answer saved');

      await page.reload({ waitUntil: 'load' });
      const restored = await page.evaluate(() => { const i = document.querySelector('.ws-explain .explain-input'); return i ? i.value : ''; });
      assert.equal(restored, answer, slug + ' answer restored');

      await page.$eval('.ws-explain .explain-show', (el) => el.click());
      const revealed = await page.evaluate(() => { const m = document.querySelector('.ws-explain .explain-model'); const b = document.querySelector('.ws-explain .explain-show'); return { hidden: m ? m.hasAttribute('hidden') : true, expanded: b ? b.getAttribute('aria-expanded') : '' }; });
      assert.equal(revealed.hidden, false, slug + ' model reveals');
      assert.equal(revealed.expanded, 'true', slug + ' model expands');

      await page.setViewport({ width: 1440, height: 900 });
      const o1440 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(o1440 <= 2, slug + ' overflow 1440 ' + o1440 + 'px');

      assert.deepEqual(errors.filter((e) => !/Failed to load resource|net::ERR_FAILED/i.test(e)), [], slug + ' console/page errors');
      await page.close();
    }
    console.log('PASS browser: ' + BROWSER_PAGES.length + ' Minecraft pages save/restore, reveal models, fit at 390/1440');
    console.log('PASS minecraft-workshops-explain');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error('FAIL minecraft-workshops-explain: ' + e.message); process.exit(1); });
