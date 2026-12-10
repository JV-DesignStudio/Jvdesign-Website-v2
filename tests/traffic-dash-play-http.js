#!/usr/bin/env node
/* tests/traffic-dash-play-http.js
   Page test for workshops/traffic-dash-play.html (A3369).
   Proves the browser demo matches the Godot rules: start the run, watch the
   timer and score move, steer, finish with the bonus, crash into traffic and
   restart. Runs at 390 and 1440 with no console errors or overflow. */
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = 'workshops/traffic-dash-play.html';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 900 });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });

      const response = await page.goto(base + '/' + PAGE, { waitUntil: 'load', timeout: 30000 });
      const where = PAGE + ' @' + width;
      assert.equal(response && response.status(), 200, where + ' status');
      const decline = await page.$('#cookie-decline');
      if (decline) await decline.click();

      const initial = await page.evaluate(() => {
        const canonical = document.querySelector('link[rel="canonical"]');
        return {
          canonical: canonical ? canonical.getAttribute('href') : '',
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          canvas: !!document.getElementById('tdCanvas'),
          start: !!document.getElementById('tdStart'),
          api: !!window.TRAFFIC_DASH,
          state: window.TRAFFIC_DASH ? window.TRAFFIC_DASH.getState() : null
        };
      });
      assert.ok(initial.canonical && initial.canonical.includes(PAGE), where + ' canonical ' + initial.canonical);
      assert.ok(initial.overflow <= 2, where + ' horizontal overflow ' + initial.overflow + 'px');
      assert.ok(initial.canvas && initial.start, where + ' canvas or start button missing');
      assert.ok(initial.api, where + ' TRAFFIC_DASH API missing');
      assert.equal(initial.state.runTime, 45, where + ' run time');
      assert.equal(initial.state.finishBonus, 500, where + ' finish bonus');
      assert.equal(initial.state.lanes.length, 3, where + ' lane count');
      assert.equal(initial.state.state, 'ready', where + ' initial state');

      await page.click('#tdStart');
      await sleep(650);
      const running = await page.evaluate(() => window.TRAFFIC_DASH.getState());
      assert.equal(running.state, 'running', where + ' running state');
      assert.ok(running.timeLeft < 45, where + ' timer did not move: ' + running.timeLeft);
      assert.ok(running.score > 0, where + ' score did not move: ' + running.score);

      await page.keyboard.down('ArrowRight');
      await sleep(320);
      await page.keyboard.up('ArrowRight');
      const steered = await page.evaluate(() => window.TRAFFIC_DASH.getState());
      assert.ok(steered.playerX > 320, where + ' steering did not move right: ' + steered.playerX);

      await page.evaluate(() => window.TRAFFIC_DASH.finish());
      const finished = await page.evaluate(() => ({
        state: window.TRAFFIC_DASH.getState(),
        title: (document.getElementById('tdOverlayTitle') || {}).textContent || '',
        text: (document.getElementById('tdOverlayText') || {}).textContent || '',
        overlayHidden: document.getElementById('tdOverlay').hidden
      }));
      assert.equal(finished.state.state, 'finished', where + ' finished state');
      assert.ok(finished.state.score >= 500, where + ' finish bonus missing: ' + finished.state.score);
      assert.match(finished.title, /YOU MADE IT/i, where + ' finish title');
      assert.match(finished.text, /500/);
      assert.equal(finished.overlayHidden, false, where + ' finish overlay hidden');

      await page.keyboard.press('Enter');
      await sleep(120);
      const restarted = await page.evaluate(() => window.TRAFFIC_DASH.getState());
      assert.equal(restarted.state, 'running', where + ' Enter did not restart');
      assert.ok(restarted.timeLeft > 44, where + ' restart did not reset timer: ' + restarted.timeLeft);

      await page.evaluate(() => window.TRAFFIC_DASH.spawnTraffic(1, 304));
      await sleep(160);
      const crashed = await page.evaluate(() => ({
        state: window.TRAFFIC_DASH.getState(),
        title: (document.getElementById('tdOverlayTitle') || {}).textContent || ''
      }));
      assert.equal(crashed.state.state, 'crashed', where + ' collision did not crash');
      assert.match(crashed.title, /CRASH/i, where + ' crash title');

      await page.keyboard.press('r');
      await sleep(120);
      const afterCrashRestart = await page.evaluate(() => window.TRAFFIC_DASH.getState());
      assert.equal(afterCrashRestart.state, 'running', where + ' R did not restart after a crash');

      await page.evaluate(() => window.TRAFFIC_DASH.pause());
      assert.deepEqual(errors, [], where + ' console/page errors: ' + errors.slice(0, 3).join(' | '));
      await page.close();
    }
    console.log('PASS traffic-dash-play-http: start, score, steer, finish bonus, crash and restart at 390/1440');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => {
  console.error('FAIL traffic-dash-play-http: ' + error.message);
  process.exit(1);
});
