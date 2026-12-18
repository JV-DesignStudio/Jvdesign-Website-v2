#!/usr/bin/env node
// Page test for the standalone Stormcrest Royale game page.
// Run: node tests/stormcrest-royale-game-http.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/stormcrest-royale-game.html';
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('missing'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setRequestInterception(true);
      page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort());
      await page.setViewport({ width, height: 900 });
      const resp = await page.goto(base + PAGE, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(350);
      const info = await page.evaluate(() => {
        const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        const links = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') || '');
        return {
          title: document.title,
          h1: text(document.querySelector('h1')),
          version: /Version 1\.1\.0/.test(text(document.body)),
          links,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
          csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]'),
          script: [...document.scripts].some((s) => (s.src || '').includes('player-profile.js'))
        };
      });
      const where = PAGE + ' @' + width;
      check('status 200 ' + where, resp && resp.status() === 200);
      check('title and heading ' + where, /Stormcrest Royale/.test(info.title) && /Stormcrest Royale/.test(info.h1), info.title + ' | ' + info.h1);
      check('version 1.1.0 and release notes are present ' + where, info.version && info.links.includes('demos/stormcrest-royale/index.html'));
      check('game, workshop, upload and support links present ' + where, ['demos/stormcrest-royale/index.html', 'stormcrest-royale-workshop.html', '../battle-royale-starter.zip', '../pages/privacy-policy.html', '../pages/contact.html'].every((h) => info.links.includes(h)), 'links ' + info.links.length);
      check('CSP and shared profile script load ' + where, info.csp && info.script);
      check('no duplicate ids ' + where, info.duplicateIds.length === 0, info.duplicateIds.join(','));
      check('no horizontal overflow ' + where, info.overflow <= 2, info.overflow + 'px');
      check('no page errors ' + where, errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  if (failures) { console.log('\n' + failures + ' FAILED for ' + PAGE); process.exit(1); }
  console.log('\nPASS: ' + PAGE + ' standalone game page, release notes and links');
})().catch((e) => { console.error(e); process.exit(1); });
