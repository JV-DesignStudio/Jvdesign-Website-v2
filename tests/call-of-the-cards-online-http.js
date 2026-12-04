#!/usr/bin/env node
/*
 * tests/call-of-the-cards-online-http.js
 *
 * Two SEPARATE browser instances (so BroadcastChannel cannot bridge them, which
 * is the real cross-browser/device case) join the same room with the WebRTC
 * offer/answer codes, then play one turn each. This proves the host link, the
 * guest reply code, the manual handshake and action syncing without a relay.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
let failures = 0;
const ok = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); if (!cond) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

async function waitFor(page, fn, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(fn)) return true;
    await sleep(150);
  }
  return false;
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const launch = () => puppeteer.launch({ headless: 'new', args: ['--no-sandbox'], protocolTimeout: 40000 });
  const hostBrowser = await launch();
  const guestBrowser = await launch();
  const errors = [];
  try {
    const host = await hostBrowser.newPage();
    host.on('pageerror', (e) => errors.push('host: ' + e.message));
    host.on('console', (m) => { if (m.type() === 'error') errors.push('host console: ' + m.text()); });
    await host.setViewport({ width: 1200, height: 900 });
    await host.goto(base + '/games/call_of_the_cards.html', { waitUntil: 'load', timeout: 30000 });
    await sleep(400);
    await host.evaluate(() => document.querySelector('.mode-btn.mode-online').click());
    const room = await waitFor(host, () => !!new URL(location.href).searchParams.get('room'));
    ok('host creates a room code', room);

    const hasOffer = await waitFor(host, () => {
      const input = document.getElementById('onlineInviteLink');
      return !!input && /#o=/.test(input.value);
    });
    ok('host invite link carries the offer code', hasOffer);
    const link = await host.evaluate(() => document.getElementById('onlineInviteLink').value);
    ok('host waits for a friend', await host.evaluate(() => /waiting|link ready/i.test(document.getElementById('onlineStatus').textContent)));

    const guest = await guestBrowser.newPage();
    guest.on('pageerror', (e) => errors.push('guest: ' + e.message));
    guest.on('console', (m) => { if (m.type() === 'error') errors.push('guest console: ' + m.text()); });
    await guest.setViewport({ width: 1200, height: 900 });
    await guest.goto(link, { waitUntil: 'load', timeout: 30000 });
    await sleep(400);
    ok('guest sees the join prompt', await guest.evaluate(() => {
      const btn = document.getElementById('onlineJoinBtn');
      return !!btn && !btn.hidden;
    }));
    await guest.evaluate(() => document.getElementById('onlineJoinBtn').click());

    const hasReply = await waitFor(guest, () => {
      const area = document.getElementById('onlineSignal');
      return !!area && area.value.length > 80;
    });
    ok('guest builds a reply code', hasReply);
    const reply = await guest.evaluate(() => document.getElementById('onlineSignal').value);

    await host.evaluate((code) => {
      const area = document.getElementById('onlineSignal');
      if (area) area.value = code;
      document.getElementById('onlineConnectBtn').click();
    }, reply);

    ok('host connects across browsers', await waitFor(host, () => typeof game !== 'undefined' && game && game.onlineConnected));
    ok('guest connects across browsers', await waitFor(guest, () => typeof game !== 'undefined' && game && game.onlineConnected));

    const hostState = await host.evaluate(() => ({
      role: game.localPlayer,
      hand: game.state.p1.hand.map((c) => c.uid),
      active: game.state.activePlayer,
      seq: game.state.actionSeq
    }));
    const guestState = await guest.evaluate(() => ({
      role: game.localPlayer,
      hand: game.state.p1.hand.map((c) => c.uid),
      active: game.state.activePlayer,
      seq: game.state.actionSeq
    }));
    ok('host controls p1', hostState.role === 'p1', hostState.role);
    ok('guest controls p2', guestState.role === 'p2', guestState.role);
    ok('both clients share the opening state', JSON.stringify(hostState.hand) === JSON.stringify(guestState.hand));

    const guestBlocked = await guest.evaluate(() => game.playCard(0) === false);
    ok('guest cannot act out of turn', guestBlocked);

    await host.evaluate(() => document.getElementById('btnEndTurn').click());
    ok('guest gets their turn after the host ends', await waitFor(guest, () => document.getElementById('turnIndicator').textContent === 'Your Turn'));
    const afterEnd = await guest.evaluate(() => ({ active: game.state.activePlayer, seq: game.state.actionSeq, role: game.localPlayer }));
    ok('turn passes to the guest', afterEnd.active === 'p2' && afterEnd.seq >= 1, JSON.stringify(afterEnd));

    const cycled = await guest.evaluate(() => game.cycleCard(0));
    ok('guest can cycle on their turn', cycled);
    await sleep(350);
    ok('host receives the cycle state', await host.evaluate(() => game.cycledThisTurn === true));
    ok('guest cannot cycle twice', await guest.evaluate(() => game.cycleCard(0) === false));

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
    ok('guest can play a card', played);
    const guestSeqAfterPlay = await guest.evaluate(() => game.state.actionSeq);
    let hostHeard = false;
    const heardDeadline = Date.now() + 12000;
    while (Date.now() < heardDeadline) {
      const hostSeqNow = await host.evaluate(() => (typeof game !== 'undefined' && game && game.state) ? game.state.actionSeq : -1);
      if (hostSeqNow >= guestSeqAfterPlay) { hostHeard = true; break; }
      await sleep(150);
    }
    ok('host receives the guest action', hostHeard);

    const hostSeq = await host.evaluate(() => game.state.actionSeq);
    const guestSeq = await guest.evaluate(() => game.state.actionSeq);
    ok('both clients stay on the same action sequence', hostSeq === guestSeq, hostSeq + ' / ' + guestSeq);
    ok('no page or console errors', errors.length === 0, errors.slice(0, 2).join(' | '));

    await host.evaluate(() => { if (typeof game !== 'undefined' && game) game.gameOver = true; });
    await guest.evaluate(() => { if (typeof game !== 'undefined' && game) game.gameOver = true; });
    await host.close();
    await guest.close();
  } finally {
    await hostBrowser.close();
    await guestBrowser.close();
    await new Promise((r) => server.close(r));
  }
  console.log(failures ? '\n' + failures + ' FAILED' : '\nOnline friend mode (WebRTC across browsers): all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
