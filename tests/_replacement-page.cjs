'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');
const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.zip': 'application/zip' };

module.exports = async function runReplacementPage(opts) {
  const { page: rel, label, widths = [390, 1440], check } = opts;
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
    for (const width of widths) {
      const p = await browser.newPage();
      await p.setViewport({ width, height: 900 });
      await p.setRequestInterception(true);
      p.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      const resp = await p.goto(base + '/' + rel, { waitUntil: 'load', timeout: 45000 });
      assert.equal(resp && resp.status(), 200, rel + ' @' + width + ' status');
      const info = await p.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        title: document.title,
        h1: (document.querySelector('h1') || {}).textContent || ''
      }));
      assert.ok(info.overflow <= 2, rel + ' @' + width + ' no horizontal overflow (' + info.overflow + 'px)');
      assert.ok(info.h1.trim().length > 0, rel + ' @' + width + ' has an h1');
      assert.equal(errors.length, 0, rel + ' @' + width + ' no page errors: ' + errors.slice(0, 2).join(' | '));
      if (check) await check(p, width, base);
      await p.close();
    }
    console.log('PASS ' + label + ': ' + widths.join('/') + ', 0 errors, no overflow');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
};
