#!/usr/bin/env node
// tests/js-breakout-remix.js (A3504)
// The finished Breakout gets a "Make it yours" remix page. Sliders must change
// the live game (ball speed, paddle width, brick colours) without a reload, and
// the workshop page must embed it.
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const REMIX = 'workshops/demos/js-breakout-remix.html';
const PAGE = 'workshops/js-breakout-workshop.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' -- ' + extra : ''));
  if (!cond) failures++;
};

const remix = fs.readFileSync(path.join(ROOT, REMIX), 'utf8');
const page = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
ok('remix has all three sliders', /id="rmSpeed"/.test(remix) && /id="rmPad"/.test(remix) && /id="rmPal"/.test(remix));
ok('remix changes speed, paddle and colours', /ball\.vx=\(ball\.vx<0\?-1:1\)\*rmSpeed/.test(remix) && /paddle\.w=rmPaddleW/.test(remix) && /PAL=/.test(remix));
ok('Breakout workshop embeds the remix', /demos\/js-breakout-remix\.html/.test(page));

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
    const page1 = await browser.newPage();
    await page1.setViewport({ width: 900, height: 900 });
    const errors = [];
    page1.on('pageerror', (e) => errors.push(e.message));
    page1.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page1.goto(base + '/' + REMIX, { waitUntil: 'load' });
    await page1.waitForFunction(() => typeof paddle === 'object' && typeof bricks !== 'undefined' && typeof ball === 'object');

    let painted = 0;
    for (let i = 0; i < 20 && painted <= 1000; i++) {
      await new Promise((r) => setTimeout(r, 100));
      painted = await page1.evaluate(() => {
        const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
        return n;
      });
    }
    ok('remix game paints the canvas', painted > 1000, painted + 'px');

    // Freeze movement so the speed value cannot be changed by a bounce.
    await page1.evaluate(() => { dead = true; });

    const baseWidth = await page1.evaluate(() => paddle.w);
    ok('remix starts with the finished paddle', baseWidth === 80, 'w=' + baseWidth);
    const width = await page1.evaluate(() => {
      const el = document.getElementById('rmPad');
      el.value = 120;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return paddle.w;
    });
    ok('paddle slider stretches the paddle live', width === 120, 'w=' + width);

    const speed = await page1.evaluate(() => {
      const el = document.getElementById('rmSpeed');
      el.value = 6;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return Math.abs(ball.vx);
    });
    ok('speed slider changes the ball live', speed === 6, 'vx=' + speed);

    const neon = ['#22d3ee', '#a3e635', '#e879f9', '#f472b6', '#facc15'];
    const colours = await page1.evaluate((neon) => {
      const el = document.getElementById('rmPal');
      el.value = 'neon';
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return bricks.filter((b) => b.alive).map((b) => b.color);
    }, neon);
    ok('colour menu recolours the bricks live', colours.length > 0 && colours.some((c) => neon.includes(c)), colours.slice(0, 5).join(','));

    ok('remix has no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));

    await page1.setViewport({ width: 390, height: 844, isMobile: true });
    await page1.goto(base + '/' + REMIX, { waitUntil: 'load' });
    await page1.waitForFunction(() => typeof paddle === 'object');
    const over = await page1.evaluate(() => document.documentElement.scrollWidth);
    ok('remix has no mobile overflow', over <= 392, over + 'px');
    await page1.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
  console.log('\nPASS: ' + REMIX + ' remixes the live game');
})().catch((e) => { console.error(e); process.exit(1); });
