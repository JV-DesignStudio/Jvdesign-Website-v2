#!/usr/bin/env node
// tests/tinkercad-maker-track-http.js (A3930): the 3-part TinkerCAD maker
// track hub links Custom Name Keyring, Fidget Toy and Desk Organiser, and
// summarises the Bambu and 3D-print-ready checklist at 390px and 1440px.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/tinkercad-maker-track.html';
const EXPECTED = [
  ['tinkercad-ep7-keychain.html', 'Custom Name Keyring'],
  ['tinkercad-ep1-spinner.html', 'Fidget Toy'],
  ['tinkercad-desk-organiser.html', 'Desk Organiser']
];
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

(async () => {
  const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
  for (const [href, label] of EXPECTED) {
    assert.ok(html.includes('href="' + href + '"'), 'links ' + href);
    assert.ok(html.includes(label), 'names ' + label);
  }
  assert.ok(html.includes('data-workshop-outcome="tinkercad-maker-track"'), 'outcome block');
  assert.ok(/flat build plate contact/i.test(html) && /overhang angles/i.test(html) && /minimum wall thickness/i.test(html) && /Bambu/i.test(html) && /STL export/i.test(html), 'checklist summary');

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
        const cards = [...document.querySelectorAll('.mt-card')];
        const links = [...document.querySelectorAll('main a')].map((a) => a.getAttribute('href') || '');
        return {
          cards: cards.map((a) => ({ href: a.getAttribute('href'), name: (a.querySelector('.mt-name') || {}).textContent || '', height: a.getBoundingClientRect().height })),
          links,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      assert.equal(info.cards.length, 3, width + 'px three cards');
      EXPECTED.forEach(([href, label], i) => {
        assert.equal(info.cards[i].href, href, width + 'px card ' + (i + 1) + ' href');
        assert.equal(info.cards[i].name, label, width + 'px card ' + (i + 1) + ' name');
        assert.ok(info.cards[i].height > 40, width + 'px card ' + (i + 1) + ' visible');
        assert.ok(info.links.includes(href), width + 'px links ' + href);
      });
      assert.ok(info.links.includes('engine-tinkercad.html'), width + 'px links the TinkerCAD hub');
      assert.ok(info.overflow <= 2, width + 'px horizontal overflow ' + info.overflow);
      assert.deepEqual(errors, [], width + 'px console/page errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS tinkercad-maker-track-http: 390/1440, three linked episodes, print-ready summary, 0 errors, no overflow');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error('FAIL tinkercad-maker-track-http: ' + (e && e.stack ? e.stack : e)); process.exit(1); });
