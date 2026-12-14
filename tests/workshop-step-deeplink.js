#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

(async () => {
  const root = path.resolve(__dirname, '..');
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(err ? '' : data);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    const page = await browser.newPage();
    await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text());
    });
    await page.setViewport({ width: 1440, height: 1000 });

    const check = async (step, part) => {
      await page.goto(base + '/workshops/scratch-platformer-workshop.html?step=' + step, { waitUntil: 'load', timeout: 30000 });
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
      await page.waitForSelector('#card-' + step + '.active', { timeout: 15000 });
      await page.waitForSelector('#pitPassHandoff', { timeout: 15000 });
      const state = await page.evaluate(() => ({
        active: document.querySelector('.cw-step.active') && document.querySelector('.cw-step.active').id,
        note: document.getElementById('pitPassHandoff').textContent,
        back: document.querySelector('#pitPassHandoff a').getAttribute('href')
      }));
      assert.equal(state.active, 'card-' + step, 'step ' + step + ' is active');
      assert.match(state.note, new RegExp(part, 'i'), 'handoff note names the ' + part);
      assert.equal(state.back, '../pages/workshop.html#try-the-loop', 'handoff links back to the pass');
    };

    await check(4, 'jump');
    await check(5, 'coin');
    await check(6, 'win');

    for (const width of [390, 320]) {
      await page.setViewport({ width, height: 950 });
      await page.goto(base + '/workshops/scratch-platformer-workshop.html?step=4', { waitUntil: 'load', timeout: 30000 });
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
      await page.waitForSelector('#card-4.active', { timeout: 15000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 2, width + 'px no overflow (' + overflow + ')');
    }
    assert.deepEqual(errors, []);
    console.log('PASS workshop-step-deeplink: steps 4/5/6 open, handoff note, pass link, 390/320 no overflow');
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error('FAIL workshop-step-deeplink: ' + error.message);
  process.exit(1);
});
