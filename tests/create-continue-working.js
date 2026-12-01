#!/usr/bin/env node
// tests/create-continue-working.js (A3177)
// The Create hub has one Continue working panel. It hides on a first visit, and
// the resume card, My Stuff and Stardust strip all live inside it. The duplicate
// Quick References grid is gone, and experimental entries carry a Beta badge.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
let failures = 0;
const check = (name, ok, detail) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : '')); if (!ok) failures++; };

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const vp of [{ name: '390', width: 390, height: 844, mobile: true }, { name: '1440', width: 1440, height: 900, mobile: false }]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 100)); });
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.mobile, hasTouch: vp.mobile });
      await page.goto(base + '/create/index.html', { waitUntil: 'load', timeout: 30000 });
      await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await page.reload({ waitUntil: 'load', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 900));

      const first = await page.evaluate(() => {
        const panel = document.getElementById('continue-working');
        return {
          panel: !!panel,
          hidden: panel ? panel.hidden : null,
          resumeIn: !!document.querySelector('#continue-working #resumeLast'),
          stuffIn: !!document.querySelector('#continue-working #my-stuff'),
          stripIn: !!document.querySelector('#continue-working .continue-strip'),
          moreRefs: !!document.getElementById('more-references'),
          oldGrid: /Cheatsheets, starters and quick references/.test(document.body.textContent),
          beta: (() => {
            const a = document.querySelector('a.reference-pill[data-status="experimental"]');
            if (!a) return '';
            return String(getComputedStyle(a, '::after').content || '');
          })(),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      check(vp.name + ': Continue working panel exists', first.panel);
      check(vp.name + ': panel is hidden on a first visit', first.hidden === true, String(first.hidden));
      check(vp.name + ': resume card lives inside the panel', first.resumeIn);
      check(vp.name + ': My Stuff lives inside the panel', first.stuffIn);
      check(vp.name + ': Stardust strip lives inside the panel', first.stripIn);
      check(vp.name + ': duplicate Quick References grid is gone', first.moreRefs && !first.oldGrid);
      check(vp.name + ': experimental tools carry a Beta badge', /Beta/i.test(first.beta), first.beta);
      check(vp.name + ': no horizontal overflow', first.overflow <= 2, String(first.overflow));

      await page.evaluate(() => {
        localStorage.setItem('jvds_last_activity', JSON.stringify({ type: 'tool', url: '/tools/pixel-studio.html', title: 'Pixel Studio', ts: Date.now() }));
      });
      await page.reload({ waitUntil: 'load', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 900));
      const back = await page.evaluate(() => {
        const panel = document.getElementById('continue-working');
        const resume = document.getElementById('resumeLast');
        return { hidden: panel ? panel.hidden : null, resumeHidden: resume ? resume.hidden : null };
      });
      check(vp.name + ': panel appears once there is session data', back.hidden === false, String(back.hidden));
      check(vp.name + ': resume card is shown inside the panel', back.resumeHidden === false, String(back.resumeHidden));
      check(vp.name + ': no page or console errors', errors.length === 0, errors.slice(0, 1).join(''));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  console.log(failures ? '\n' + failures + ' FAILED' : '\nCreate Continue working: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
