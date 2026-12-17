#!/usr/bin/env node
// Browser test for the Stormcrest Royale duel exchange over direct P2P.
// Two browser pages link over WebRTC with the invite/reply codes, then trade
// duel_start, duel_move, duel_fire, duel_event and duel_state messages and
// prove both clients hold the same authoritative snapshot.
// Run: node tests/stormcrest-duel-p2p.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MODULE = path.join(ROOT, 'workshop-starters', 'stormcrest-royale', 'tools', 'stormcrest-p2p.js');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x').pathname;
    if (url === '/harness.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><meta charset="utf-8"><script src="/stormcrest-p2p.js"></script></head><body>Duel harness</body></html>');
      return;
    }
    if (url === '/stormcrest-p2p.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      fs.createReadStream(MODULE).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('missing');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const inboxes = new Map();
    async function openPage(label) {
      const page = await browser.newPage();
      inboxes.set(label, []);
      page.on('pageerror', (e) => console.log('PAGEERROR ' + label + ': ' + e.message));
      await page.goto(base + '/harness.html', { waitUntil: 'load', timeout: 20000 });
      return page;
    }
    async function pollPage(page, label) {
      const p = await page.evaluate(() => JSON.parse(StormcrestP2P.poll()));
      if (p.messages && p.messages.length) inboxes.get(label).push(...p.messages);
      return p;
    }
    async function poll(page) { return page.evaluate(() => JSON.parse(StormcrestP2P.poll())); }
    async function waitState(page, label, wanted, timeout = 15000) {
      const started = Date.now();
      let last = null;
      while (Date.now() - started < timeout) {
        last = await pollPage(page, label);
        if (last.state === wanted) return last;
        if (last.state === 'error') throw new Error(label + ' error: ' + last.error);
        await sleep(80);
      }
      throw new Error('timeout ' + label + ': ' + JSON.stringify(last));
    }
    async function waitMessage(page, label, predicate, timeout = 8000) {
      const started = Date.now();
      while (Date.now() - started < timeout) {
        const box = inboxes.get(label);
        const index = box.findIndex(predicate);
        if (index >= 0) return box.splice(index, 1)[0];
        await pollPage(page, label);
        const retry = inboxes.get(label).findIndex(predicate);
        if (retry >= 0) return inboxes.get(label).splice(retry, 1)[0];
        await sleep(50);
      }
      throw new Error('timeout waiting for ' + label);
    }

    const host = await openPage('host');
    const guest = await openPage('guest');
    await host.evaluate(() => StormcrestP2P.host());
    const offer = (await waitState(host, 'host', 'offer-ready')).code;
    await guest.evaluate((code) => StormcrestP2P.join(code), offer);
    const answer = (await waitState(guest, 'guest', 'answer-ready')).code;
    await host.evaluate((code) => StormcrestP2P.acceptAnswer(code), answer);
    await waitState(host, 'host', 'open');
    await waitState(guest, 'guest', 'open');
    check('duel clients open a direct WebRTC channel', true);

    // Host starts the compact duel.
    await host.evaluate(() => StormcrestP2P.send(JSON.stringify({ type: 'duel_start', seed: 4242 })));
    const started = await waitMessage(guest, 'guest', (m) => m.type === 'duel_start');
    check('guest receives duel_start with the host seed', started.seed === 4242);

    // Guest reports movement; host applies it and publishes an authoritative snapshot.
    await guest.evaluate(() => StormcrestP2P.send(JSON.stringify({ type: 'duel_move', x: -4.0, z: -4.0, yaw: 0.4 })));
    const move = await waitMessage(host, 'host', (m) => m.type === 'duel_move');
    check('host receives guest movement over P2P', Math.abs(move.x + 4.0) < 0.001 && Math.abs(move.z + 4.0) < 0.001);

    const hostSnapshot = {
      type: 'duel_state', seq: 1, status: 'playing', winner: 0,
      players: {
        '1': { x: -4.0, z: 4.0, yaw: 0.0, health: 100, score: 0 },
        '2': { x: -4.0, z: -4.0, yaw: 0.4, health: 100, score: 0 }
      },
      loot: [{ x: -9.0, z: -9.0, active: true }, { x: 9.0, z: 9.0, active: true }]
    };
    await host.evaluate((snap) => StormcrestP2P.send(JSON.stringify(snap)), hostSnapshot);
    const guestState = await waitMessage(guest, 'guest', (m) => m.type === 'duel_state');
    check('guest receives the host authoritative snapshot', JSON.stringify(guestState) === JSON.stringify(hostSnapshot));

    // Guest fires; host resolves a hit and both sides agree on the new health and event.
    await guest.evaluate(() => StormcrestP2P.send(JSON.stringify({ type: 'duel_fire', dx: 0.0, dy: -0.05, dz: -1.0 })));
    const fire = await waitMessage(host, 'host', (m) => m.type === 'duel_fire');
    check('host receives guest fire', fire.type === 'duel_fire' && fire.dz === -1.0);
    const hitEvent = { kind: 'hit', shooter: 2, target: 1, damage: 25, killed: false, winner: 0, score: 0 };
    const hitSnapshot = Object.assign({}, hostSnapshot, {
      seq: 2,
      players: {
        '1': Object.assign({}, hostSnapshot.players['1'], { health: 75 }),
        '2': hostSnapshot.players['2']
      }
    });
    await host.evaluate((payload) => {
      StormcrestP2P.send(JSON.stringify(payload.event));
      StormcrestP2P.send(JSON.stringify(payload.snapshot));
    }, { event: { type: 'duel_event', event: hitEvent }, snapshot: hitSnapshot });
    const guestEvent = await waitMessage(guest, 'guest', (m) => m.type === 'duel_event');
    const guestHit = await waitMessage(guest, 'guest', (m) => m.type === 'duel_state' && m.seq === 2);
    check('guest receives the host hit event', guestEvent.event.kind === 'hit' && guestEvent.event.target === 1 && guestEvent.event.damage === 25);
    check('both clients agree on health after the hit', JSON.stringify(guestHit) === JSON.stringify(hitSnapshot) && guestHit.players['1'].health === 75);

    await host.evaluate(() => StormcrestP2P.close());
    await guest.evaluate(() => StormcrestP2P.close());
    check('both clients close the duel channel cleanly', (await poll(host)).state === 'idle' && (await poll(guest)).state === 'idle');
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for Stormcrest duel P2P');
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest duel messages and authoritative snapshots agree over P2P');
})().catch((e) => { console.error(e); process.exit(1); });
