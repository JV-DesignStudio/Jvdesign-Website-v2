#!/usr/bin/env node
/*
 * tests/call-of-the-cards-relay-http.js
 *
 * Starts the bundled relay with the site served from the same origin, joins
 * two browser pages over WebSocket with ?relay=auto, and checks a full turn.
 */
const path = require('path');
const puppeteer = require('puppeteer');
const { startRelay } = require('../scripts/coc-online-relay.cjs');

const ROOT = path.resolve(__dirname, '..');
let failures = 0;
const ok = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); if (!cond) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(page, fn, timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(fn)) return true;
    await sleep(150);
  }
  return false;
}

(async () => {
  const server = startRelay({ port: 0, host: '127.0.0.1', root: ROOT, quiet: true });
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;
  const base = 'http://127.0.0.1:' + port;
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-features=LocalNetworkAccessChecks'],
    protocolTimeout: 30000
  });
  const errors = [];
  try {
    const health = await new Promise((resolve, reject) => {
      require('http').get(base + '/relay-health', (res) => {
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
      }).on('error', reject);
    });
    ok('relay health endpoint responds', health.ok === true, JSON.stringify(health));

    const host = await browser.newPage();
    host.on('pageerror', (e) => errors.push('host: ' + e.message));
    host.on('console', (m) => { if (m.type() === 'error') errors.push('host console: ' + m.text()); });
    await host.setViewport({ width: 1200, height: 900 });
    await host.goto(base + '/games/call_of_the_cards.html?relay=auto', { waitUntil: 'load', timeout: 30000 });
    await sleep(500);
    ok('relay transport is detected', await host.evaluate(() => !!(window.CocOnline && CocOnline.relayUrl())));
    await host.evaluate(() => document.querySelector('.mode-btn.mode-online').click());
    await sleep(500);
    const link = await host.evaluate(() => document.getElementById('onlineInviteLink').value);
    ok('invite link keeps the relay choice', /[?&]room=/.test(link) && /[?&]relay=auto/.test(link), link);

    const guest = await browser.newPage();
    guest.on('pageerror', (e) => errors.push('guest: ' + e.message));
    guest.on('console', (m) => { if (m.type() === 'error') errors.push('guest console: ' + m.text()); });
    await guest.setViewport({ width: 1200, height: 900 });
    await guest.goto(link, { waitUntil: 'load', timeout: 30000 });
    await sleep(500);
    await guest.evaluate(() => document.getElementById('onlineJoinBtn').click());

    ok('host connects over WebSocket', await waitFor(host, () => typeof game !== 'undefined' && game && game.onlineConnected));
    ok('guest connects over WebSocket', await waitFor(guest, () => typeof game !== 'undefined' && game && game.onlineConnected));
    ok('host is p1', await host.evaluate(() => game.localPlayer === 'p1'));
    ok('guest is p2', await guest.evaluate(() => game.localPlayer === 'p2'));

    await host.evaluate(() => document.getElementById('btnEndTurn').click());
    ok('turn passes over the relay', await waitFor(guest, () => document.getElementById('turnIndicator').textContent === 'Your Turn'));

    const played = await guest.evaluate(() => {
      const cards = [...document.querySelectorAll('#playerHand .coc-card')];
      const hit = cards.find((c) => !c.classList.contains('is-unaffordable'));
      if (!hit) return false;
      hit.click();
      const btn = document.querySelector('#actionPanel .action-play');
      if (!btn || btn.disabled) return false;
      btn.click();
      return true;
    });
    ok('guest can play over the relay', played);
    ok('host receives the relay action', await waitFor(host, () => typeof game !== 'undefined' && game && game.state && game.state.actionSeq >= 2));
    const seqs = await Promise.all([host.evaluate(() => game.state.actionSeq), guest.evaluate(() => game.state.actionSeq)]);
    ok('relay clients agree on the action sequence', seqs[0] === seqs[1], seqs.join(' / '));
    ok('no page or console errors', errors.length === 0, errors.slice(0, 2).join(' | '));

    await guest.close();
    ok('host sees the relay disconnect', await waitFor(host, () => typeof game !== 'undefined' && game && game.onlineConnected === false, 5000));
    await host.evaluate(() => { if (typeof game !== 'undefined' && game) game.gameOver = true; });
    await host.close();
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
  console.log(failures ? '\n' + failures + ' FAILED' : '\nRelay online mode: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
