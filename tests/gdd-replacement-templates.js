#!/usr/bin/env node
/* tests/gdd-replacement-templates.js (A3929)
 * GDD Builder opens the Castle Siege and Hellfire Descent templates from the
 * ?template= deep link, both at 390 and 1440, with no page errors. */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');
const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const CASES = [
  ['castle', 'Castle Siege'],
  ['hellfire', 'Hellfire Descent']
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
    for (const width of [390, 1440]) {
      for (const [key, title] of CASES) {
        const ctx = await browser.createBrowserContext();
        const p = await ctx.newPage();
        await p.setViewport({ width, height: 900 });
        await p.setRequestInterception(true);
        p.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort()));
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.message));
        const resp = await p.goto(base + '/tools/gdd-builder.html?template=' + key, { waitUntil: 'load', timeout: 45000 });
        assert.equal(resp && resp.status(), 200, key + ' @' + width + ' status');
        await p.waitForFunction((want) => {
          const inp = document.getElementById('gameTitle');
          return inp && inp.value === want;
        }, { timeout: 10000 }, title);
        const info = await p.evaluate(() => ({
          title: (document.getElementById('gameTitle') || {}).value || '',
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          buttons: [...document.querySelectorAll('.template-btn')].map((b) => b.textContent.trim()).join(' | ')
        }));
        assert.equal(info.title, title, key + ' @' + width + ' template title');
        assert.ok(info.overflow <= 2, key + ' @' + width + ' no horizontal overflow (' + info.overflow + 'px)');
        assert.ok(/Castle Siege/.test(info.buttons) && /Hellfire Descent/.test(info.buttons), key + ' @' + width + ' template buttons present');
        assert.equal(errors.length, 0, key + ' @' + width + ' no page errors: ' + errors.slice(0, 2).join(' | '));
        await ctx.close();
      }
    }
    console.log('PASS gdd-replacement-templates: Castle Siege and Hellfire Descent open from ?template= at 390 and 1440');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error('FAIL gdd-replacement-templates: ' + e.message); process.exit(1); });
