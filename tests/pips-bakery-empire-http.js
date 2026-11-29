#!/usr/bin/env node
/*
 * tests/pips-bakery-empire-http.js
 *
 * Pip's Bakery Rush used to crash on Start: the shared GameSystem and
 * AudioEffects scripts were deferred while the inline game script ran first,
 * so gameSystem was null and gameSystem.beginRun() threw. It also froze the
 * prep/decor station if you paused mid-timer, let the help modal run the clock,
 * never showed the daily strip, never scaled goals, and rebuilt every button
 * four times a second (losing keyboard focus).
 *
 * This drives the fixes in a real browser at phone and desktop width.
 *
 * Run: node tests/pips-bakery-empire-http.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.BAKERY_PORT || 8149);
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
  modalShown: !!document.getElementById('modal') && document.getElementById('modal').classList.contains('show'),
  customers: document.querySelectorAll('#customers .customer').length,
  time: Number((document.getElementById('timeVal') || {}).textContent || -1),
  pauseLabel: (document.getElementById('pauseBtn') || {}).textContent || '',
  goals: ((document.getElementById('goals') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  daily: ((document.getElementById('bakeryDaily') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  coach: ((document.getElementById('coach') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  prep: ((document.querySelector('.station.prep span') || {}).textContent || ''),
  raw: document.querySelectorAll('#rawItems .item.raw').length
});

(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  try {
    for (const vp of [{ name: '390px', width: 390, height: 844 }, { name: '1440px', width: 1440, height: 900 }]) {
      const page = await browser.newPage();
      const pageErrors = [];
      const consoleErrors = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const text = m.text();
        if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|ERR_|net::/.test(text)) return;
        consoleErrors.push(text);
      });
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.width < 700 });
      await page.goto(BASE + '/games/pips-bakery-empire.html', { waitUntil: 'load', timeout: 30000 });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('#startBtn', { timeout: 10000 });
      await wait(300);

      const start = await page.evaluate(SNAP);
      ok(vp.name + ': the daily strip is rendered', /Daily:/.test(start.daily) && /£/.test(start.daily), start.daily.slice(0, 70));
      ok(vp.name + ': day 1 goals are 8 customers and £120', /0\/8/.test(start.goals) && /25\/120/.test(start.goals), start.goals.slice(0, 70));
      ok(vp.name + ': the coach names the day 1 goal', /serve 8/.test(start.coach) && /£120/.test(start.coach), start.coach.slice(0, 80));

      // Start the shift. This used to throw on a null gameSystem.
      await page.evaluate(() => document.getElementById('startBtn').click());
      await wait(900);
      const begun = await page.evaluate(SNAP);
      ok(vp.name + ': Start opens the shift', !begun.modalShown && begun.customers >= 1, JSON.stringify({ modal: begun.modalShown, customers: begun.customers }));
      ok(vp.name + ': the clock is running', begun.time > 0 && begun.time <= 90, String(begun.time));
      ok(vp.name + ': Start does not throw', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));

      // Focus must survive the tick updates (this is early, before the 4.6s spawn).
      const focused = await page.evaluate(() => {
        const b = document.querySelector('#customers .customer');
        if (!b) return null;
        b.focus();
        return { name: b.querySelector('b') ? b.querySelector('b').textContent : '', active: document.activeElement === b };
      });
      ok(vp.name + ': a customer can take keyboard focus', !!focused && focused.active, focused ? focused.name : 'none');
      await wait(700);
      const kept = await page.evaluate(() => ({ active: document.activeElement && document.activeElement.classList.contains('customer'), name: document.activeElement && document.activeElement.querySelector('b') ? document.activeElement.querySelector('b').textContent : '' }));
      ok(vp.name + ': focus survives the tick updates', kept.active && kept.name === (focused && focused.name), JSON.stringify(kept));

      // Pause in the middle of prep: the timer must freeze, then finish on resume.
      await page.evaluate(() => { const b = document.querySelector('.station.prep'); if (b) b.click(); });
      await wait(250);
      const prepping = await page.evaluate(SNAP);
      ok(vp.name + ': prep starts', /Mixing/.test(prepping.prep), prepping.prep.slice(0, 40));
      await page.evaluate(() => document.getElementById('pauseBtn').click());
      await wait(250);
      const paused = await page.evaluate(SNAP);
      ok(vp.name + ': pause is shown', paused.pauseLabel === '\u25B6', paused.pauseLabel);
      await wait(2500);
      const frozen = await page.evaluate(SNAP);
      ok(vp.name + ': prep stays frozen while paused', /Mixing/.test(frozen.prep) && frozen.raw === 0, JSON.stringify({ prep: frozen.prep, raw: frozen.raw }));
      await page.evaluate(() => document.getElementById('pauseBtn').click());
      await wait(2200);
      const resumed = await page.evaluate(SNAP);
      ok(vp.name + ': prep finishes after resume', resumed.raw >= 1, String(resumed.raw));

      // Help must pause the clock, and closing it must resume.
      const t1 = (await page.evaluate(SNAP)).time;
      await page.evaluate(() => document.getElementById('helpBtn').click());
      await wait(300);
      const help = await page.evaluate(SNAP);
      ok(vp.name + ': help pauses the shift', help.modalShown && help.pauseLabel === '\u25B6', JSON.stringify({ modal: help.modalShown, label: help.pauseLabel }));
      await wait(1600);
      const t2 = (await page.evaluate(SNAP)).time;
      ok(vp.name + ': the clock is frozen while help is open', t2 === t1, t1 + ' -> ' + t2);
      await page.evaluate(() => document.getElementById('modalPrimary').click());
      await wait(300);
      const closed = await page.evaluate(SNAP);
      ok(vp.name + ': closing help resumes', !closed.modalShown && closed.pauseLabel === '\u23F8', JSON.stringify({ modal: closed.modalShown, label: closed.pauseLabel }));
      await wait(1600);
      const t3 = (await page.evaluate(SNAP)).time;
      ok(vp.name + ': the clock runs again after help', t3 < t2, t2 + ' -> ' + t3);

      ok(vp.name + ': no sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      ok(vp.name + ': no console errors', pageErrors.length === 0 && consoleErrors.length === 0, (pageErrors.concat(consoleErrors)).slice(0, 2).join(' | '));

      // Day 2 goals scale up.
      await page.evaluate(() => localStorage.setItem('pip_bakery_rush_progress_v3', JSON.stringify({ day: 2, bestCoins: 0, stars: 0, upgrades: { oven: 0, patience: 0, tips: 0 } })));
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('#startBtn', { timeout: 10000 });
      await wait(300);
      const day2 = await page.evaluate(SNAP);
      ok(vp.name + ': day 2 goals scale to 9 customers and £125', /0\/9/.test(day2.goals) && /25\/125/.test(day2.goals), day2.goals.slice(0, 70));
      ok(vp.name + ': the coach updates for day 2', /serve 9/.test(day2.coach) && /£125/.test(day2.coach), day2.coach.slice(0, 80));

      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures ? `\n${failures} FAILED` : '\nPip\'s Bakery Rush: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('harness error', e); server.close(); process.exit(1); });
