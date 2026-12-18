#!/usr/bin/env node
// Page test for Stormcrest Royale Stage 8 (Bring Everything Together).
// Checks the archived page loads at 390 and 1440, keeps its quiz and
// links to the full game, shows the updated pointer-lock snippet and has no overflow or
// duplicate ids. Run: node tests/stormcrest-royale-stage-8-http.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/stormcrest-royale-stage-8.html';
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
        const checkpoint = document.querySelector('.br-checkpoint[data-checkpoint="8"]');
        const code = [...document.querySelectorAll('code')].map((el) => text(el)).join('\n');
        return {
          title: document.title,
          lesson: !!document.querySelector('.br-stage-body') && !!document.getElementById('step-8'),
          checkpoint: !!checkpoint && checkpoint.querySelectorAll('input[type="radio"]').length >= 3,
          download: !!document.querySelector('a[href="demos/stormcrest-royale/index.html"]'),
          progress: !!document.querySelector('[data-progress-count]'),
          snippet: /hud\.is_inventory_open\(\)/.test(code),
          nextStage: !!document.querySelector('a[href="stormcrest-royale-stage-9.html"]'),
          duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          script: [...document.scripts].some((s) => (s.src || '').includes('assets/js/stormcrest-workshop.js'))
        };
      });
      const where = PAGE + ' @' + width;
      check('status 200 ' + where, resp && resp.status() === 200);
      check('title is Stage 8 ' + where, /Stormcrest Royale Stage 8/.test(info.title) && /Bring Everything Together/.test(info.title), info.title);
      check('lesson content and checkpoint quiz are present ' + where, info.lesson && info.checkpoint);
      check('archived stage 8 links the full game ' + where, info.download);
      check('stage 8 shows the updated backpack pointer-lock snippet ' + where, info.snippet);
      check('stage 8 links to stage 9 ' + where, info.nextStage);
      check('shared progress and workshop script load ' + where, info.progress && info.script);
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
  console.log('\nPASS: ' + PAGE + ' stage 8 content, checkpoint and responsive layout');
})().catch((e) => { console.error(e); process.exit(1); });
