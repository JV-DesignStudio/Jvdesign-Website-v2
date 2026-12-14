#!/usr/bin/env node
// tests/js-canvas-studio-mode.js (A3505)
// Studio mode gives a canvas workshop numbered code lines, a Run button and a
// playable preview before the blanks are filled. Breakout opted in first; the
// rest of the JS canvas series must match it.
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const PAGES = [
  'workshops/js-breakout-workshop.html',
  'workshops/js-snake-workshop.html',
  'workshops/js-flappy-workshop.html',
  'workshops/js-platformer-part2-workshop.html'
];

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' -- ' + extra : ''));
  if (!cond) failures++;
};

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
    for (const rel of PAGES) {
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 900 });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await page.goto(base + '/' + rel, { waitUntil: 'load' });
      await page.waitForFunction(() => window.CW && document.querySelectorAll('.cw-step').length > 0);
      const info = await page.evaluate(() => {
        const cfg = window.CW_CONFIG || {};
        const steps = cfg.steps || [];
        const active = document.querySelector('.cw-step.active');
        const num = active ? Number(active.id.replace('card-', '')) : (steps[0] && steps[0].num);
        const ed = document.getElementById('editor-' + num);
        const gut = document.getElementById('gutter-' + num);
        const hint = document.getElementById('canvasHint');
        const before = hint ? hint.textContent : '';
        const run = document.querySelector('.cw-step.active .cw-btn-run');
        if (run) run.click();
        return {
          studio: cfg.studio === true,
          preview: cfg.previewSolutionWhenBlank === true,
          steps: steps.length,
          studios: document.querySelectorAll('.cw-studio').length,
          gutters: document.querySelectorAll('.cw-gutter').length,
          runButtons: document.querySelectorAll('.cw-btn-run').length,
          activeRun: !!run,
          gutterLines: gut ? gut.children.length : 0,
          editorLines: ed ? String(ed.value || '').split('\n').length : 0,
          hintBefore: before,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      await new Promise((r) => setTimeout(r, 250));
      const after = await page.evaluate(() => (document.getElementById('canvasHint') || {}).textContent || '');
      ok(rel + ' opts into studio mode', info.studio && info.preview);
      ok(rel + ' wraps every editor', info.studios === info.steps && info.gutters === info.steps, info.studios + '/' + info.steps);
      ok(rel + ' numbers the active code lines', info.activeRun && info.gutterLines === info.editorLines && info.gutterLines > 0, info.gutterLines + '/' + info.editorLines);
      ok(rel + ' has a Run button on the active step', info.activeRun && info.runButtons >= 1, 'buttons ' + info.runButtons);
      ok(rel + ' Run gives feedback', !!after && after !== info.hintBefore, after.slice(0, 60));
      ok(rel + ' no desktop overflow', info.overflow <= 2, info.overflow + 'px');
      ok(rel + ' no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));

      await page.setViewport({ width: 390, height: 844, isMobile: true });
      await page.goto(base + '/' + rel, { waitUntil: 'load' });
      await page.waitForFunction(() => window.CW, { timeout: 8000 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth);
      ok(rel + ' no mobile overflow', over <= 392, over + 'px');
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: the JS canvas series all run studio mode');
})().catch((e) => { console.error(e); process.exit(1); });
