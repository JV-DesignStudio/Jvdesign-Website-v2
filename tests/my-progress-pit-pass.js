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
    const open = async (pass) => {
      await page.goto(base + '/workshops/my-progress.html', { waitUntil: 'load', timeout: 30000 });
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
      await page.evaluate((value) => {
        if (value) localStorage.setItem('jvds_pit_pass', JSON.stringify(value));
        else localStorage.removeItem('jvds_pit_pass');
      }, pass);
      await page.reload({ waitUntil: 'load' });
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
      await page.waitForSelector('#pitPassProgress .pit-pass-stamp');
    };

    await open(null);
    let state = await page.evaluate(() => ({
      stamps: document.querySelectorAll('#pitPassProgress .pit-pass-stamp').length,
      done: document.querySelectorAll('#pitPassProgress .pit-pass-stamp.is-done').length,
      summary: document.querySelector('.pit-pass-summary').textContent,
      link: document.getElementById('pitPassLink').textContent
    }));
    assert.equal(state.stamps, 3, 'three stamps on My Progress');
    assert.equal(state.done, 0, 'no stamps before starting');
    assert.match(state.summary, /no stamps yet/i);
    assert.match(state.link, /start the pit pass/i);

    await open({ jump: true, coin: false, finish: false });
    state = await page.evaluate(() => ({
      done: document.querySelectorAll('#pitPassProgress .pit-pass-stamp.is-done').length,
      summary: document.querySelector('.pit-pass-summary').textContent,
      hrefs: [...document.querySelectorAll('#pitPassProgress .pit-pass-stamp')].map((a) => a.getAttribute('href'))
    }));
    assert.equal(state.done, 1, 'partial pass shows one stamp');
    assert.match(state.summary, /1 of 3 stamps/i);
    assert.deepEqual(state.hrefs, ['scratch-platformer-workshop.html?step=4', '../pages/workshop.html#try-the-loop', '../pages/workshop.html#try-the-loop'], 'done stamps deep-link, empty stamps go to the pass');

    await open({ jump: true, coin: true, finish: true });
    state = await page.evaluate(() => ({
      done: document.querySelectorAll('#pitPassProgress .pit-pass-stamp.is-done').length,
      summary: document.querySelector('.pit-pass-summary').textContent,
      link: document.getElementById('pitPassLink').textContent
    }));
    assert.equal(state.done, 3, 'complete pass shows three stamps');
    assert.match(state.summary, /pass complete/i);
    assert.match(state.link, /pit pass lab/i);

    await page.waitForFunction(() => !!(window.JVDS && window.JVDS.backpack), { timeout: 5000 });
    const backpack = await page.evaluate(() => {
      const pack = window.JVDS.backpack.collect();
      const had = !!pack.keys.jvds_pit_pass;
      localStorage.removeItem('jvds_pit_pass');
      window.JVDS.backpack.restore(pack);
      return { had: had, restored: !!localStorage.getItem('jvds_pit_pass') };
    });
    assert.ok(backpack.had && backpack.restored, 'backpack carries the Pit Pass');

    for (const width of [390, 320]) {
      await page.setViewport({ width, height: 950 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 2, width + 'px no overflow (' + overflow + ')');
    }
    assert.deepEqual(errors, []);
    console.log('PASS my-progress-pit-pass: 0/1/3 stamps, summaries, step links, 390/320 no overflow');
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error('FAIL my-progress-pit-pass: ' + error.message);
  process.exit(1);
});
