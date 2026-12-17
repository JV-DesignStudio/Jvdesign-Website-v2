#!/usr/bin/env node
// Page test for Stormcrest Royale Stage 2 (Become the Player).
// Checks the page loads at 390 and 1440, keeps the checkpoint quiz and
// download, shows the player movement snippet and the canonical next-stage
// copy, with no overflow or duplicate ids. Run: node tests/stormcrest-royale-stage-2-http.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/stormcrest-royale-stage-2.html';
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
        const checkpoint = document.querySelector('.br-checkpoint[data-checkpoint="2"]');
        const code = [...document.querySelectorAll('code')].map((el) => text(el)).join('\n');
        return {
          title: document.title,
          lesson: !!document.querySelector('.br-stage-body') && !!document.getElementById('stage'),
          checkpoint: !!checkpoint && checkpoint.querySelectorAll('input[type="radio"]').length >= 3,
          download: !!document.querySelector('a[href="../battle-royale-checkpoint-2.zip"][download]'),
          progress: !!document.querySelector('[data-progress-count]'),
          snippet: /const MOUSE_SENS := 0\.0017/.test(code),
          nextCopy: /switches between six distinct weapons/.test(text(document.querySelector('.next-route-sub'))),
          duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          script: [...document.scripts].some((s) => (s.src || '').includes('assets/js/stormcrest-workshop.js'))
        };
      });
      const where = PAGE + ' @' + width;
      check('status 200 ' + where, resp && resp.status() === 200);
      check('title is Stage 2 Become the Player ' + where, /Stormcrest Royale Stage 2/.test(info.title) && /Become the Player/.test(info.title), info.title);
      check('lesson content and checkpoint quiz are present ' + where, info.lesson && info.checkpoint);
      check('checkpoint 2 download is linked ' + where, info.download);
      check('stage 2 shows the player movement snippet ' + where, info.snippet);
      check('next stage copy names six distinct weapons ' + where, info.nextCopy);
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
  console.log('\nPASS: ' + PAGE + ' stage 2 content, checkpoint and responsive layout');
})().catch((e) => { console.error(e); process.exit(1); });
