#!/usr/bin/env node
// Page test for the Stormcrest Royale Advance and debugging page.
// Checks the page loads at 390 and 1440, keeps the new Target Range, Bot Lobby,
// fixed-scope and fair-spawn cards, exposes their code snippets and has no
// overflow, duplicate ids or page errors.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/stormcrest-royale-advance.html';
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
        const cards = [...document.querySelectorAll('#advance .br-walk-card')];
        const headers = cards.map((c) => text(c.querySelector('h3')));
        const cardText = cards.map((c) => text(c)).join(' ');
        return {
          title: document.title,
          advance: !!document.getElementById('advance'),
          inside: !!document.getElementById('inside-the-code'),
          debug: !!document.getElementById('debug-challenges'),
          cards: cards.length,
          headers,
          cardText,
          snippets: document.querySelectorAll('#advance .br-code-wrap code').length,
          dbg: document.querySelectorAll('.dbg-card').length,
          duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          script: [...document.scripts].some((s) => (s.src || '').includes('assets/js/stormcrest-workshop.js'))
        };
      });
      const where = PAGE + ' @' + width;
      check('status 200 ' + where, resp && resp.status() === 200);
      check('title mentions Stormcrest Advance ' + where, /Stormcrest Royale/.test(info.title) && /Advance/.test(info.title), info.title);
      check('page has advance, inside-code and debug sections ' + where, info.advance && info.inside && info.debug);
      check('new cards are present ' + where, ['Fixed scopes and ADS viewmodel', 'Target Range training area', 'Bot Lobby settings', 'Fair spawns', 'Training drills, lobby presets and live co-op rangers'].every((t) => info.headers.includes(t)), info.headers.join(' | '));
      check('new cards carry verified code snippets ' + where, info.snippets >= 12 && /viewmodel\.scale = Vector3\.ONE \* fov_scale/.test(info.cardText) && /_assign_spawns/.test(info.cardText) && /func _on_target_range/.test(info.cardText) && /match_bot_count/.test(info.cardText), 'snippets ' + info.snippets);
      check('debug challenges remain ' + where, info.dbg === 5, String(info.dbg));
      check('shared progress script loads ' + where, info.script);
      check('no duplicate ids ' + where, info.duplicateIds.length === 0, info.duplicateIds.join(','));
      check('no horizontal overflow ' + where, info.overflow <= 2, info.overflow + 'px');
      check('no page errors ' + where, errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for ' + PAGE);
    process.exit(1);
  }
  console.log('\nPASS: ' + PAGE + ' advance cards, snippets and responsive layout');
})().catch((e) => { console.error(e); process.exit(1); });
