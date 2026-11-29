#!/usr/bin/env node
/*
 * tests/candy_kingdom-http.js
 *
 * Lumo... sorry, Pip's Candy Kingdom Adventure is a one-roll tabletop RPG.
 * It also regressed when the shared GameSystem script was deferred: the inline
 * game built gameSystem = null and a roll threw on addScore.
 *
 * This drives the page in a real browser at phone and desktop width: the shared
 * GameSystem must exist, choosing a hero enables the roll, a roll banks a score
 * and best, replay resets the run, and there are no console errors.
 *
 * Run: node tests/candy_kingdom-http.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.CANDY_PORT || 8150);
const BASE = `http://127.0.0.1:${PORT}`;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.m4a': 'audio/mp4' };

let failures = 0;
const ok = (name, cond, detail) => {
  console.log((cond ? '  [PASS] ' : '  [FAIL] ') + name + (detail ? ' - ' + detail : ''));
  if (!cond) failures++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  const file = path.join(ROOT, rel === '/' ? 'index.html' : rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const SNAP = () => ({
  title: document.title,
  text: (document.body.textContent || '').replace(/\s+/g, ' ').trim(),
  choices: document.querySelectorAll('#choices [data-id]').length,
  rollDisabled: document.getElementById('rollBtn') ? document.getElementById('rollBtn').disabled : null,
  rollText: (document.getElementById('rollBtn') || {}).textContent || '',
  score: (document.getElementById('score') || {}).textContent || '',
  best: (document.getElementById('best') || {}).textContent || '',
  resultShown: !!document.getElementById('result') && document.getElementById('result').classList.contains('show'),
  result: (document.getElementById('result') || {}).textContent || '',
  scrolls: document.documentElement.scrollWidth > window.innerWidth + 1
});

(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  try {
    for (const vp of [{ name: '390px', width: 390, height: 844 }, { name: '1440px', width: 1440, height: 900 }]) {
      const page = await browser.newPage();
      const errors = [];
      const consoleErrors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const text = m.text();
        if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|ERR_|net::/.test(text)) return;
        consoleErrors.push(text);
      });
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.width < 700 });
      await page.goto(BASE + '/games/candy_kingdom.html', { waitUntil: 'load', timeout: 30000 });
      await page.waitForSelector('#rollBtn', { timeout: 10000 });
      await wait(300);

      const start = await page.evaluate(SNAP);
      ok(vp.name + ': the page loads', /Candy Kingdom/.test(start.title), start.title);
      ok(vp.name + ': the shared GameSystem is built', await page.evaluate(() => !!(window.GameSystem && window.GameSystem.lastInstance && window.GameSystem.lastInstance.gameId === 'candy-kingdom')), '');
      ok(vp.name + ': three heroes are offered', start.choices === 3, String(start.choices));
      ok(vp.name + ': the roll is locked until a hero is chosen', start.rollDisabled === true && /roll the d6|choose a hero/i.test(start.rollText), JSON.stringify({ disabled: start.rollDisabled, text: start.rollText }));

      // Choose the hero that matches the clue, then roll.
      await page.evaluate(() => { const b = document.querySelector('#choices [data-id="choc"]'); if (b) b.click(); });
      await wait(200);
      const chosen = await page.evaluate(SNAP);
      ok(vp.name + ': choosing a hero enables the roll', chosen.rollDisabled === false, String(chosen.rollDisabled));
      await page.evaluate(() => document.getElementById('rollBtn').click());
      await wait(400);
      const rolled = await page.evaluate(SNAP);
      ok(vp.name + ': the roll banks a score', Number(rolled.score) > 0, rolled.score);
      ok(vp.name + ': the ending card shows', rolled.resultShown && /Final score/.test(rolled.result), rolled.result.slice(0, 70));
      ok(vp.name + ': the roll records a best score', Number(rolled.best) > 0, rolled.best);
      ok(vp.name + ': rolling does not throw', errors.length === 0, errors.slice(0, 2).join(' | '));

      // The result offers replay back to a fresh adventure.
      await page.evaluate(() => { const b = document.querySelector('#result [data-on="restart"]'); if (b) b.click(); });
      await wait(300);
      const replayed = await page.evaluate(SNAP);
      ok(vp.name + ': replay resets the adventure', replayed.score === '0' && !replayed.resultShown, JSON.stringify({ score: replayed.score, shown: replayed.resultShown }));

      ok(vp.name + ': no sideways scrolling', !replayed.scrolls);
      ok(vp.name + ': no console errors', errors.length === 0 && consoleErrors.length === 0, errors.concat(consoleErrors).slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures ? `\n${failures} FAILED` : '\nCandy Kingdom: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('harness error', e); server.close(); process.exit(1); });
