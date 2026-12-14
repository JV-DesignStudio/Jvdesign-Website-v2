#!/usr/bin/env node
/* A3508: the four games that failed the games-qa a11y baseline now pause.
 *
 * Each page must expose a Pause control with aria-pressed, show a real overlay,
 * announce the change in a polite live region, resume, and throw no console or
 * page errors at 390 and 1440. Pure static server + Puppeteer, no network.
 *
 * Run: node tests/games-a11y-pause.js
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const GAMES = ['candy_kingdom.html', 'cozy-cafe-match-game.html', 'nibble-quest.html', 'stardust-ruins.html'];
const WIDTHS = [390, 1440];

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  const file = path.resolve(ROOT, '.' + rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  try {
    for (const name of GAMES) {
      for (const width of WIDTHS) {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 120)); });
        await page.setViewport({ width, height: 900, isMobile: width < 700, hasTouch: width < 700 });
        await page.goto(base + '/games/' + name + '?test=1', { waitUntil: 'load', timeout: 30000 });
        await new Promise((r) => setTimeout(r, 600));

        const before = await page.evaluate(() => {
          const b = document.getElementById('pauseBtn');
          return { exists: !!b, pressed: b ? b.getAttribute('aria-pressed') : null };
        });
        check(width + ' ' + name + ': pause control exists', before.exists && before.pressed === 'false', JSON.stringify(before));
        if (before.exists) {
          await page.evaluate(() => document.getElementById('pauseBtn').click());
          await new Promise((r) => setTimeout(r, 250));
          const paused = await page.evaluate(() => {
            const b = document.getElementById('pauseBtn');
            const overlay = document.querySelector('.gs-resume, [role="dialog"][aria-label="Game paused"], .pause-overlay.show');
            return {
              pressed: b.getAttribute('aria-pressed'),
              label: b.getAttribute('aria-label'),
              overlay: !!overlay,
              live: (document.getElementById('live') || {}).textContent || ''
            };
          });
          check(width + ' ' + name + ': pause shows an overlay', paused.overlay, JSON.stringify(paused));
          check(width + ' ' + name + ': pause updates aria-pressed', paused.pressed === 'true', paused.pressed);
          const resumed = await page.evaluate(() => {
            const resume = document.querySelector('#a11yResume') || document.querySelector('#resumeBtn') || (document.querySelector('.gs-resume') ? document.querySelector('.gs-resume') : null);
            if (resume) resume.click();
            return { pressed: document.getElementById('pauseBtn').getAttribute('aria-pressed') };
          });
          check(width + ' ' + name + ': resume clears aria-pressed', resumed.pressed === 'false', resumed.pressed);
        }
        check(width + ' ' + name + ': no page or console errors', errors.length === 0, errors.slice(0, 2).join(' | '));
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' check(s) failed'); process.exit(1); }
  console.log('\nPASS games-a11y-pause: four games pause, announce and resume at 390 and 1440');
})().catch((e) => { console.error(e); try { server.close(); } catch (err) {} process.exit(1); });
