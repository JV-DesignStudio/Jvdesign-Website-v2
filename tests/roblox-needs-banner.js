#!/usr/bin/env node
// tests/roblox-needs-banner.js (A3259)
// Proves the school-computer banner actually renders on a Roblox workshop and
// offers the browser canvas, using the real content/workshop-needs.json. Locks
// in the meta + manifest wiring so a future regeneration cannot quietly drop
// the browser alternative.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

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
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 900 });
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort()));
    const resp = await page.goto(base + '/workshops/roblox-obby-workshop.html', { waitUntil: 'load', timeout: 30000 });
    assert.equal(resp.status(), 200, 'status 200');
    await page.waitForSelector('#jvds-needs-banner', { timeout: 10000 });
    const info = await page.evaluate(() => {
      const el = document.getElementById('jvds-needs-banner');
      const a = el.querySelector('a');
      return { text: el.textContent.replace(/\s+/g, ' ').trim(), href: a ? a.getAttribute('href') : null };
    });
    assert.ok(/Roblox/.test(info.text), 'banner names Roblox');
    assert.ok(/browser/i.test(info.text), 'banner points at the browser build');
    assert.equal(info.href, '/workshops/roblox-obby-canvas.html', 'banner links the obby canvas');
    await page.close();
    console.log('PASS roblox-needs-banner: banner offers /workshops/roblox-obby-canvas.html');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
