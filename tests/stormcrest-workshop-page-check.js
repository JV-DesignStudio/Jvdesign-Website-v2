'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function runPageCheck(opts) {
  let failures = 0;
  function check(name, ok, detail = '') {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  }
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
      const resp = await page.goto(base + opts.path, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(450);
      const info = await page.evaluate(() => {
        const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        const next = document.querySelector('.br-lesson-next');
        const dl = document.querySelector('.br-stage-download a');
        return {
          title: document.title,
          h1s: [...document.querySelectorAll('h1')].map((el) => text(el)),
          total: document.body.getAttribute('data-workshop-total') || '',
          key: document.body.getAttribute('data-steps-key') || '',
          archived: document.body.getAttribute('data-workshop-archived') === 'true',
          robots: (document.querySelector('meta[name="robots"]') || {}).content || '',
          script: [...document.scripts].some((s) => (s.src || '').includes('assets/js/stormcrest-workshop.js')),
          navLinks: [...document.querySelectorAll('.br-course-nav a')].map((a) => a.getAttribute('href') || ''),
          fullLinks: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') || ''),
          archiveNote: text(document.getElementById('brArchivedNote')),
          nextHref: next ? next.getAttribute('href') : '',
          downloadHref: dl ? dl.getAttribute('href') : '',
          downloadAttr: dl ? dl.hasAttribute('download') : false,
          dbgCards: document.querySelectorAll('.dbg-card').length,
          duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      const where = opts.path + ' @' + width;
      check('status 200 ' + where, resp && resp.status() === 200);
      check('title and heading ' + where, opts.titleRe.test(info.title) && info.h1s.length === 1 && info.h1s[0].length > 3 && (!opts.headingRe || opts.headingRe.test(info.h1s[0])), info.title + ' | ' + info.h1s.join(' | '));
      check('page shares the five-stage progress key ' + where, info.key === 'jvds-stormcrest-royale-v1' && info.total === '5' && info.script, info.key + ' / ' + info.total);
      if (opts.archived) {
        check('archived page is noindex with the archive notice ' + where, info.archived && /noindex/i.test(info.robots) && /Archived stage/.test(info.archiveNote), info.archiveNote.slice(0, 120));
        check('archived page points at the full game ' + where, info.fullLinks.includes('demos/stormcrest-royale/index.html') && !info.fullLinks.some((h) => /checkpoint-[6-9]/.test(h)), info.downloadHref || 'nav/demo link');
      } else {
        check('active page nav links contents and the full game ' + where, info.navLinks.includes('stormcrest-royale-workshop.html#course-map') && info.navLinks.includes('demos/stormcrest-royale/index.html') && !info.navLinks.some((h) => /labs|advance/.test(h)), info.navLinks.join(','));
        check('checkpoint download is linked ' + where, info.downloadHref === '../battle-royale-checkpoint-' + opts.checkpoint + '.zip' && info.downloadAttr, info.downloadHref);
        if (opts.nextHref) check('next link points to the next step ' + where, info.nextHref === opts.nextHref, info.nextHref);
      }
      if (opts.dbgCards) check('debug cards present ' + where, info.dbgCards === opts.dbgCards, String(info.dbgCards));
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
    console.log('\n' + failures + ' FAILED for ' + opts.path);
    process.exit(1);
  }
  console.log('\nPASS: ' + opts.path + ' ' + (opts.label || '') + ' content and responsive layout');
}

module.exports = { runPageCheck };
