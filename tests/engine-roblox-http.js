#!/usr/bin/env node
// tests/engine-roblox-http.js (A3259)
// Focused browser check for the Roblox engine hub. Loads engine-roblox.html at
// 390px and 1440px and asserts the two-path setup: the page-build path, the
// "Building in Roblox Studio?" install card, the link to create.roblox.com and
// the link into the first workshop. Also checks the shared hub shell (one h1,
// breadcrumb, Lumo and Pip callouts, one path section, three path steps, no
// overflow, no console or page errors).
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
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 950 });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      const resp = await page.goto(base + '/workshops/engine-roblox.html', { waitUntil: 'load', timeout: 30000 });
      const info = await page.evaluate(() => {
        const q = (s) => document.querySelectorAll(s).length;
        const setup = document.getElementById('s-setup');
        const setupSection = setup ? setup.closest('section') : null;
        const links = setupSection ? [...setupSection.querySelectorAll('a')].map((a) => a.getAttribute('href')) : [];
        const pathCtas = [...document.querySelectorAll('.hub-path-card .hub-path-cta')].map((a) => a.getAttribute('href'));
        return {
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          h1: q('h1'), crumbs: q('.hub-crumbs'), lumo: q('.hub-say--lumo'), pip: q('.hub-say--pip'),
          pathSections: q('.hub-path'), primaryCta: q('.hub-cta-primary'), pathSteps: q('.hub-path-card'),
          hasSetup: !!setup,
          setupText: setupSection ? setupSection.textContent.replace(/\s+/g, ' ').trim() : '',
          setupLinks: links,
          pathCtas
        };
      });
      const where = 'engine-roblox.html @' + width;
      assert.equal(resp.status(), 200, where + ' status');
      assert.ok(info.overflow <= 2, where + ' horizontal overflow ' + info.overflow + 'px');
      assert.equal(info.h1, 1, where + ' h1 count');
      assert.equal(info.crumbs, 1, where + ' breadcrumb');
      assert.equal(info.lumo, 1, where + ' Lumo callout');
      assert.equal(info.pip, 1, where + ' Pip callout');
      assert.equal(info.pathSections, 1, where + ' one path section');
      assert.equal(info.primaryCta, 1, where + ' one primary CTA');
      assert.equal(info.pathSteps, 3, where + ' three path steps');
      assert.ok(info.hasSetup, where + ' Roblox Studio setup card');
      assert.ok(/Roblox Studio/.test(info.setupText), where + ' setup card names Roblox Studio');
      assert.ok(/Roblox account/.test(info.setupText), where + ' setup card states the free account');
      assert.ok(info.setupLinks.includes('https://www.roblox.com/'), where + ' setup links to roblox.com');
      assert.ok(info.setupLinks.includes('https://create.roblox.com/'), where + ' setup links to create.roblox.com');
      assert.ok(info.setupLinks.includes('roblox-obby-workshop.html'), where + ' setup links to the first workshop');
      assert.ok(info.pathCtas.includes('roblox-obby-workshop.html'), where + ' path links into the first workshop');
      assert.deepEqual(errors, [], where + ' console/page errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS engine-roblox-http: two-path setup + hub shell at 390/1440');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
