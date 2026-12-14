#!/usr/bin/env node
// tests/js-breakout-break-it.js (A3506)
// Breakout teaches alone, so it needs the three-tier hint path and Echo's
// break-it clues. The clues must replace the worked example on those steps, and
// the hints must reveal one tier at a time rather than dumping the answer.
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/js-breakout-workshop.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' -- ' + extra : ''));
  if (!cond) failures++;
};

const inline = fs.readFileSync(path.join(ROOT, 'assets/js/inline/workshops-js-breakout-workshop-2.js'), 'utf8');
ok('every Breakout step has three hint tiers',
  (inline.match(/nudge:/g) || []).length === 6 && (inline.match(/concept:/g) || []).length === 6 && (inline.match(/next:/g) || []).length === 6);
ok('at least three steps have Echo break-it clues, clue1, clue2 and answer',
  (inline.match(/debugClues:\s*\{/g) || []).length >= 3 && (inline.match(/clue1:/g) || []).length >= 3 && (inline.match(/clue2:/g) || []).length >= 3);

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
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(base + '/' + PAGE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.CW && document.querySelectorAll('.cw-step').length > 0);

    const info = await page.evaluate(() => {
      const steps = (window.CW_CONFIG && window.CW_CONFIG.steps) || [];
      const hints = (window.CW_CONFIG && window.CW_CONFIG.hints) || [];
      const active = document.querySelector('.cw-step.active');
      const clues = active ? active.querySelector('.cw-debug-clues') : null;
      return {
        steps: steps.length,
        debugSteps: steps.filter((s) => s.debugClues).length,
        tiered: hints.length === steps.length && hints.every((h) => h && h.nudge && h.concept && h.next),
        hasClues: !!clues,
        clueDetails: clues ? clues.querySelectorAll('details').length : 0,
        clueText: clues ? clues.textContent.trim().length : 0,
        workedExample: active ? !!active.querySelector('.cw-example') : null
      };
    });
    ok('Breakout config has at least three break-it steps', info.debugSteps >= 3, info.debugSteps + '/' + info.steps);
    ok('every Breakout step has all three hint tiers', info.tiered);
    ok('the active step shows Echo clues', info.hasClues && info.clueDetails === 3 && info.clueText > 80, info.clueDetails + ' details');
    ok('the worked example is hidden on a break-it step', info.workedExample === false);

    const hintState = await page.evaluate(async () => {
      const counts = [];
      for (let i = 0; i < 3; i++) {
        const btn = document.querySelector('#canvasHint .cw-hint-next');
        if (btn) btn.click();
        await new Promise((r) => setTimeout(r, 60));
        counts.push(document.querySelectorAll('#canvasHint .cw-hint-tier').length);
      }
      return { counts, remaining: !!document.querySelector('#canvasHint .cw-hint-next') };
    });
    ok('hints reveal one tier at a time', hintState.counts.join(',') === '1,2,3' && !hintState.remaining, hintState.counts.join(','));

    ok('break-it has no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: Breakout has tiered hints and Echo break-it clues');
})().catch((e) => { console.error(e); process.exit(1); });
