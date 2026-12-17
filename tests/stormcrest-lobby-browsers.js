#!/usr/bin/env node
// Real-browser classroom lobby check: teacher link auto-hosts, student room
// link auto-joins, the lobby shows both players and Start Match sends both
// browsers into the shared-seed game. Run: node tests/stormcrest-lobby-browsers.js
'use strict';
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const { startRelay } = require('../scripts/stormcrest-lobby-relay.cjs');
const ROOT = path.resolve(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const server = startRelay({ port: 0, host: '127.0.0.1', quiet: true });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/workshops/demos/stormcrest-royale/index.html`;
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
  });
  const errors = [];
  try {
    const host = await browser.newPage();
    host.on('pageerror', (e) => errors.push('host ' + e.message));
    await host.setViewport({ width: 1280, height: 720 });
    const hostResp = await host.goto(`${base}?relay=auto&host=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(11000);
    const roomEntry = [...server.relayRooms.entries()][0];
    const code = roomEntry ? roomEntry[0] : '';
    const hostPlayers = roomEntry ? [...roomEntry[1].clients.values()] : [];
    check('teacher link returns 200 and auto-creates a room', hostResp && hostResp.status() === 200 && /^[A-Z0-9]{4}$/.test(code), `room=${code}`);
    check('teacher client joins the auto-created room', hostPlayers.length === 1 && hostPlayers[0].name !== 'Ranger', hostPlayers.map((p) => p.name).join(','));

    const guest = await browser.newPage();
    guest.on('pageerror', (e) => errors.push('guest ' + e.message));
    await guest.setViewport({ width: 1280, height: 720 });
    const guestResp = await guest.goto(`${base}?room=${code}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(11000);
    const roomNow = server.relayRooms.get(code);
    const names = roomNow ? [...roomNow.clients.values()].map((p) => p.name) : [];
    check('student room link returns 200 and auto-joins', guestResp && guestResp.status() === 200 && names.length === 2 && names.every((n) => n !== 'Ranger'), names.join(','));
    check('lobby page has no errors', errors.length === 0, errors.slice(0, 2).join(' | '));

    // Start Match (host) sits in the top lobby card at 1280x720.
    await host.mouse.click(661, 374);
    await sleep(1600);
    check('host Start Match starts the shared seeded game for the room', roomNow.status === 'playing' && roomNow.seed > 0, `status=${roomNow.status} seed=${roomNow.seed}`);
    await sleep(2500);
    check('no page errors after the match starts', errors.length === 0, errors.slice(0, 2).join(' | '));
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for Stormcrest classroom lobby browser flow');
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest classroom lobby auto-host, auto-join and host start');
})().catch((e) => { console.error(e); process.exit(1); });
