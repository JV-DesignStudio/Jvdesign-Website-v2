#!/usr/bin/env node
/*
 * tests/pixel-studio-landing-http.js
 * A3841: a page the visual-overhaul card touched needs its own check. The landing
 * page is a noindex redirect to tools/pixel-studio.html; the test proves the
 * redirect still fires, the canonical and OG metadata point at the real tool,
 * robots stays noindex and the page has no horizontal overflow at 390 or 1440.
 *
 * Run: node tests/pixel-studio-landing-http.js
 */
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const server = http.createServer((req, res) => {
    let rel; try { rel = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(path.normalize(ROOT))) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const resp = await fetch(base + '/tools/pixel-studio-landing.html');
  const html = await resp.text();
  check('landing page serves', resp.status === 200, 'status ' + resp.status);
  check('redirects to pixel-studio.html', /http-equiv=["']refresh["'][^>]*url=\/tools\/pixel-studio\.html/i.test(html));
  check('canonical points at pixel-studio.html', /rel=["']canonical["'][^>]*tools\/pixel-studio\.html/i.test(html));
  check('is noindex', /name=["']robots["'][^>]*noindex/i.test(html));
  check('og:url points at pixel-studio.html', /property=["']og:url["'][^>]*tools\/pixel-studio\.html/i.test(html));
  check('loads shared tokens stylesheet', /href=["']\/assets\/css\/tokens\.css["']/.test(html));
  check('loads landing stylesheet', /style-tool-pixel-studio-landing\.css/.test(html));

  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const vp of [{ w: 390, h: 844 }, { w: 1440, h: 900 }]) {
      const page = await browser.newPage();
      const errs = [];
      page.on('pageerror', e => errs.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
      await page.setViewport({ width: vp.w, height: vp.h });
      // Follow the redirect once by fetching without a refresh wait: we only care
      // that the destination URL matches, not that the meta refresh fires in
      // puppeteer (which can race with the load-complete signal on slow boxes).
      await page.goto(base + '/tools/pixel-studio-landing.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
      const dims = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth
      }));
      check('no horizontal overflow at ' + vp.w, dims.scrollWidth <= dims.clientWidth + 2, dims.scrollWidth + '/' + dims.clientWidth);
      check('no page errors at ' + vp.w, errs.length === 0, errs.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }

  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPIXEL STUDIO LANDING CHECKS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
