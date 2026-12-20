#!/usr/bin/env node
// tests/tinkercad-desk-organiser-http.js (A3930): the third episode of the
// 3-part TinkerCAD maker track. Checks the STL export step, print-ready
// checklist and maker-track navigation at 390px and 1440px.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/tinkercad-desk-organiser.html';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

(async () => {
  const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
  assert.ok(html.includes('data-workshop-outcome="tinkercad-desk-organiser"'), 'outcome block');
  assert.ok(html.includes('data-workshop-stuck="tinkercad-desk-organiser"'), 'recovery block');
  assert.ok(html.includes('data-workshop-print-check="tinkercad-desk-organiser"'), 'print-ready checklist');
  assert.ok(/flat build plate contact/i.test(html) && /overhang angles/i.test(html) && /minimum wall thickness/i.test(html), 'checklist covers the three checks');
  assert.ok(/Bambu/i.test(html) && /\.STL/i.test(html), 'names Bambu and STL');
  assert.ok((html.match(/<ol class="rl-steps">[\s\S]*?<\/ol>/) || [''])[0].length > 0, 'steps list exists');
  assert.ok(html.includes('href="tinkercad-maker-track.html"') && html.includes('href="tinkercad-ep7-keychain.html"') && html.includes('href="tinkercad-ep1-spinner.html"'), 'maker track links');
  assert.ok(html.includes('/assets/css/track-upgrades.css'), 'loads track upgrade CSS');

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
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
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 950 });
      await page.setBypassServiceWorker(true);
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort()));
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text()); });
      const resp = await page.goto(base + '/' + PAGE, { waitUntil: 'load', timeout: 30000 });
      assert.equal(resp && resp.status(), 200, width + 'px status');

      const info = await page.evaluate(() => {
        const check = document.querySelector('[data-workshop-print-check="tinkercad-desk-organiser"]');
        const boxes = check ? check.querySelectorAll('input[type="checkbox"]') : [];
        const first = boxes[0];
        if (first) first.click();
        const steps = [...document.querySelectorAll('ol.rl-steps > li')];
        const nav = document.querySelector('.tu-maker-nav');
        return {
          steps: steps.length,
          lastStep: steps.length ? steps[steps.length - 1].textContent.replace(/\s+/g, ' ').trim() : '',
          checkVisible: !!check && check.getBoundingClientRect().height > 20,
          boxes: boxes.length,
          checked: first ? first.checked : false,
          navLinks: nav ? [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href')) : [],
          current: nav ? !!nav.querySelector('a[aria-current="page"]') : false,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      assert.equal(info.steps, 8, width + 'px desk organiser has 8 steps');
      assert.ok(/Step 8/i.test(info.lastStep) && /STL/i.test(info.lastStep) && /Export/i.test(info.lastStep), width + 'px last step exports an STL');
      assert.ok(info.checkVisible && info.boxes >= 4 && info.checked, width + 'px print-ready checklist works');
      assert.ok(info.navLinks.includes('tinkercad-maker-track.html') && info.navLinks.includes('tinkercad-ep7-keychain.html') && info.navLinks.includes('tinkercad-ep1-spinner.html'), width + 'px maker nav links');
      assert.ok(info.current, width + 'px maker nav marks this page current');
      assert.ok(info.overflow <= 2, width + 'px horizontal overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px console/page errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS tinkercad-desk-organiser-http: 390/1440, 8 steps, STL export, print checklist, maker nav, 0 errors, no overflow');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error('FAIL tinkercad-desk-organiser-http: ' + (e && e.stack ? e.stack : e)); process.exit(1); });
