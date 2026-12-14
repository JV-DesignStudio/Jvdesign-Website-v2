#!/usr/bin/env node
// tests/js-breakout-demo-controls.js (A3503)
// The finished Breakout demo and the workshop templates must let a learner
// steer the paddle with the mouse, a touch drag and the Left/Right arrows, and
// clamp it to the court. This runs the demo in a real browser and checks each.
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const DEMO = 'workshops/demos/js-breakout-workshop.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const demo = fs.readFileSync(path.join(ROOT, DEMO), 'utf8');
const inline = fs.readFileSync(path.join(ROOT, 'assets/js/inline/workshops-js-breakout-workshop-2.js'), 'utf8');
let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' -- ' + extra : ''));
  if (!cond) failures++;
};

ok('workshop templates add touch and pointer control', /touchstart/.test(inline) && /pointermove/.test(inline));
ok('workshop templates add arrow key control', /arrowleft/i.test(inline) && /arrowright/i.test(inline));
ok('workshop templates keep the mouse handler', /mousemove/.test(inline));
ok('demo adds touch and pointer control', /touchstart/.test(demo) && /pointermove/.test(demo));
ok('demo adds arrow key control', /arrowleft/i.test(demo) && /arrowright/i.test(demo));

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
    await page.setViewport({ width: 900, height: 800 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(base + '/' + DEMO, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof paddle === 'object' && typeof canvas !== 'undefined');

    const px = () => page.evaluate(() => paddle.x);
    const y = await px();
    ok('demo paddle starts on the court', y >= 0 && y <= 400 - 80, 'x=' + y);

    // Mouse still works.
    const mouse = await page.evaluate(() => {
      const r = canvas.getBoundingClientRect();
      canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: r.left + 200, clientY: r.top + 200, bubbles: true }));
      return Math.round(paddle.x);
    });
    ok('mouse moves the paddle', mouse === 160, 'x=' + mouse);

    // Arrow keys move it and clamp at the right edge.
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    await new Promise((r) => setTimeout(r, 220));
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true })));
    const right = await px();
    ok('ArrowRight moves the paddle right', right > mouse, mouse + ' -> ' + right);
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    await new Promise((r) => setTimeout(r, 1200));
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true })));
    const maxed = await px();
    ok('arrow keys clamp at the right edge', maxed === 400 - 80, 'x=' + maxed);

    // Left arrow clamps at the left edge.
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })));
    await new Promise((r) => setTimeout(r, 1600));
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true })));
    const minned = await px();
    ok('arrow keys clamp at the left edge', minned === 0, 'x=' + minned);

    // A touch pointer drag (pointerType "touch") moves the paddle.
    const touch = await page.evaluate(() => {
      const r = canvas.getBoundingClientRect();
      canvas.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'touch', clientX: r.left + 300, clientY: r.top + 200, bubbles: true }));
      return Math.round(paddle.x);
    });
    ok('touch drag moves the paddle', touch === 260, 'x=' + touch);

    // A raw touch event works too (older browsers).
    const rawTouch = await page.evaluate(() => {
      const r = canvas.getBoundingClientRect();
      try {
        const t = new Touch({ identifier: 1, target: canvas, clientX: r.left + 100, clientY: r.top + 200 });
        canvas.dispatchEvent(new TouchEvent('touchmove', { touches: [t], bubbles: true, cancelable: true }));
      } catch (e) { return -1; }
      return Math.round(paddle.x);
    });
    if (rawTouch !== -1) ok('raw touch events move the paddle', rawTouch === 60, 'x=' + rawTouch);

    // The workshop preview runs the same templates, so check its stage too.
    await page.goto(base + '/workshops/js-breakout-workshop.html', { waitUntil: 'load' });
    await page.waitForFunction(() => window.CW && document.querySelectorAll('.cw-step').length > 0);
    let stage = null;
    for (let i = 0; i < 50 && !stage; i++) {
      await new Promise((r) => setTimeout(r, 150));
      for (const f of page.frames()) {
        if (f === page.mainFrame()) continue;
        try {
          const has = await f.evaluate(() => typeof paddle === 'object' && !/demos\/js-breakout-workshop/.test(location.href));
          if (has) { stage = f; break; }
        } catch (e) {}
      }
    }
    ok('workshop preview stage is running', !!stage);
    if (stage) {
      const before = await stage.evaluate(() => Math.round(paddle.x));
      await stage.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
      await new Promise((r) => setTimeout(r, 240));
      await stage.evaluate(() => document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true })));
      const afterKey = await stage.evaluate(() => Math.round(paddle.x));
      ok('workshop preview paddle follows the arrow keys', afterKey > before, before + ' -> ' + afterKey);
      const touchX = await stage.evaluate(() => {
        const r = canvas.getBoundingClientRect();
        canvas.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'touch', clientX: r.left + 300, clientY: r.top + 200, bubbles: true }));
        return Math.round(paddle.x);
      });
      ok('workshop preview paddle follows a touch drag', touchX === 260, 'x=' + touchX);
    }

    ok('no runtime errors while driving the controls', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: ' + DEMO + ' responds to mouse, touch and arrow keys');
})().catch((e) => { console.error(e); process.exit(1); });
