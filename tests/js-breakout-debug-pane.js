#!/usr/bin/env node
// tests/js-breakout-debug-pane.js (A3531)
// Studio pages get a console and live-state pane. console.log from learner code
// must appear, warn lines are styled, the Breakout state line updates, a new
// preview clears the pane, and non-studio canvas pages get nothing.
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/js-breakout-workshop.html';
const PLAIN = 'workshops/python-breakout-workshop.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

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
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(base + '/' + PAGE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.CW && document.querySelectorAll('.cw-step').length > 0);

    const has = await page.evaluate(() => ({
      pane: !!document.getElementById('cwDebug'),
      consoleBox: !!document.getElementById('cwConsole'),
      state: !!document.getElementById('cwState')
    }));
    ok('studio page shows the debug pane', has.pane && has.consoleBox && has.state);

    const runCode = async (code) => {
      await page.evaluate((code) => {
        const active = document.querySelector('.cw-step.active');
        const num = Number(active.id.replace('card-', ''));
        const ta = document.getElementById('editor-' + num);
        ta.disabled = false; ta.readOnly = false;
        ta.value = code;
        const run = active.querySelector('.cw-btn-run');
        if (run) run.click();
      }, code);
      await new Promise((r) => setTimeout(r, 900));
    };

    await runCode('console.log("paddle at", Math.round(paddle.x));');
    const logText = await page.evaluate(() => document.getElementById('cwConsole').textContent);
    ok('console.log from learner code appears in the pane', /paddle at/.test(logText), logText.slice(0, 80));
    const stateText = await page.evaluate(() => document.getElementById('cwState').textContent);
    ok('live state shows the paddle position', /Paddle \d+/.test(stateText), stateText.slice(0, 80));

    await runCode('console.warn("careful now");');
    const warnClass = await page.evaluate(() => {
      const line = [...document.querySelectorAll('#cwConsole .cw-debug-line')].find((el) => /careful now/.test(el.textContent));
      return line ? line.className : '';
    });
    ok('console.warn is styled as a warning', /cw-log-warn/.test(warnClass), warnClass);

    await page.evaluate(() => {
      const active = document.querySelector('.cw-step.active');
      const num = Number(active.id.replace('card-', ''));
      const step = window.CW_CONFIG.steps.find((s) => s.num === num);
      const ta = document.getElementById('editor-' + num);
      ta.value = step.solution;
      const run = active.querySelector('.cw-btn-run');
      if (run) run.click();
    });
    await new Promise((r) => setTimeout(r, 800));
    const cleared = await page.evaluate(() => document.getElementById('cwConsole').textContent);
    ok('a new preview clears the console', !/careful now|paddle at/.test(cleared), cleared.slice(0, 80));

    ok('debug pane has no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));

    await page.goto(base + '/' + PLAIN, { waitUntil: 'load' });
    await page.waitForFunction(() => window.CW, { timeout: 8000 });
    const plain = await page.evaluate(() => !!document.getElementById('cwDebug'));
    ok('a non-studio canvas page shows no debug pane', plain === false);
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: the studio debug pane shows console output and live state');
})().catch((e) => { console.error(e); process.exit(1); });
