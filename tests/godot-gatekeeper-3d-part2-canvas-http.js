/* A3199 page test for the Godot Gatekeeper 3D Part 2 build canvas.
   Loads the page in a real browser and proves the shared canvas engine renders
   all six steps, the live preview frame and the INSIGHTS fold-outs borrowed from
   the extras script, at both 390 and 1440 with no overflow or console errors. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const PAGE = 'workshops/godot-gatekeeper-3d-part2-canvas.html';
const STEPS = 6;

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 900 });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      const resp = await page.goto(base + '/' + PAGE, { waitUntil: 'load' });
      assert.equal(resp.status(), 200, 'status at ' + width);
      await page.waitForFunction(() => window.CW && document.querySelectorAll('.cw-step').length > 0, { timeout: 10000 });
      await page.evaluate(() => document.getElementById('designStartBtn').click());
      await page.waitForFunction(() => (document.getElementById('buildCanvas') || {}).style.display !== 'none', { timeout: 5000 });
      const info = await page.evaluate(() => {
        const frame = document.getElementById('gameFrame');
        return {
          cfgSteps: (window.CW_CONFIG && window.CW_CONFIG.steps || []).length,
          domSteps: document.querySelectorAll('.cw-step').length,
          active: document.querySelectorAll('.cw-step.active').length,
          editors: document.querySelectorAll('.cw-editor').length,
          insights: document.querySelectorAll('.cw-step.active .step-insights').length,
          frameHost: !!(frame && /canvas-preview\.html/.test(frame.getAttribute('src') || '')),
          canonical: (document.querySelector('link[rel="canonical"]') || {}).href || '',
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      const where = PAGE + ' @' + width;
      assert.equal(info.cfgSteps, STEPS, where + ' CW_CONFIG steps ' + info.cfgSteps);
      assert.equal(info.domSteps, info.cfgSteps, where + ' rendered steps');
      assert.equal(info.active, 1, where + ' active steps ' + info.active);
      assert.equal(info.editors, info.domSteps, where + ' editors ' + info.editors);
      assert.equal(info.insights, 1, where + ' INSIGHTS fold-out missing');
      assert.ok(info.frameHost, where + ' live preview frame missing');
      assert.ok(new RegExp(PAGE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(info.canonical), where + ' canonical ' + info.canonical);
      assert.ok(info.overflow <= 2, where + ' overflow ' + info.overflow);
      assert.deepEqual(errors, [], where + ' console/page errors: ' + errors.slice(0, 2).join(' | '));
      await page.close();
    }
    console.log('PASS: ' + PAGE + ' build canvas at 390 and 1440');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
