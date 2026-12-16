#!/usr/bin/env node
// Classroom lobby relay test: two WebSocket clients join a room, the host
// starts a seeded match, and the guest result reaches the shared standings.
// Run: node tests/stormcrest-lobby-relay.js
'use strict';
const http = require('http');
const WebSocket = require('../node_modules/ws');
const { startRelay } = require('../scripts/stormcrest-lobby-relay.cjs');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

function openClient(port, room) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/stormcrest-lobby?room=${room}`);
  const messages = [];
  ws.on('message', (raw) => { try { messages.push(JSON.parse(String(raw))); } catch (e) {} });
  return new Promise((resolve, reject) => {
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
    setTimeout(() => reject(new Error('connect timeout')), 4000);
  });
}

function waitFor(client, predicate, label) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      const matches = client.messages.filter(predicate);
      const hit = matches[matches.length - 1];
      if (hit) { clearInterval(timer); resolve(hit); return; }
      if (Date.now() - started > 4000) { clearInterval(timer); reject(new Error('timeout waiting for ' + label)); }
    }, 20);
  });
}

(async () => {
  const server = startRelay({ port: 0, host: '127.0.0.1', quiet: true });
  await new Promise((r) => server.on('listening', r));
  const port = server.address().port;
  try {
    const health = await (await fetch(`http://127.0.0.1:${port}/relay-health`)).json();
    check('relay health responds', health.ok === true, JSON.stringify(health));

    const host = await openClient(port, 'CLASS1');
    const guest = await openClient(port, 'CLASS1');
    await waitFor(host, (m) => m.type === 'welcome', 'host welcome');
    await waitFor(guest, (m) => m.type === 'welcome', 'guest welcome');
    host.ws.send(JSON.stringify({ type: 'join', name: 'Teacher', character: 'Ranger' }));
    guest.ws.send(JSON.stringify({ type: 'join', name: 'Student', character: 'Scout' }));
    const joined = await waitFor(host, (m) => m.type === 'state' && m.players && m.players.length === 2 && m.players.every((p) => p.name !== 'Ranger' || p.id === 1), 'two joined');
    check('two players appear in the room', joined.players.length === 2 && joined.hostId === 1, JSON.stringify(joined.players));
    check('first player is the host', joined.hostId === 1 && joined.players.some((p) => p.name === 'Teacher'), 'hostId=' + joined.hostId);

    host.ws.send(JSON.stringify({ type: 'start', seed: 424242 }));
    const hostStart = await waitFor(host, (m) => m.type === 'start', 'host start');
    const guestStart = await waitFor(guest, (m) => m.type === 'start', 'guest start');
    check('host start reaches every player with the same seed', hostStart.seed === 424242 && guestStart.seed === 424242, hostStart.seed + '/' + guestStart.seed);

    host.ws.send(JSON.stringify({ type: 'sync', x: 12.5, y: 0.1, z: -4.25, yaw: 0.75, health: 82, weapon: 'ar' }));
    const hostSync = await waitFor(guest, (m) => m.type === 'sync' && m.id === 1, 'host sync');
    check('host live ranger sync reaches guest', hostSync.name === 'Teacher' && Math.abs(hostSync.x - 12.5) < 0.01 && hostSync.weapon === 'ar', JSON.stringify(hostSync));
    guest.ws.send(JSON.stringify({ type: 'sync', x: -3, y: 0.1, z: 8, yaw: -0.2, health: 55, weapon: 'sniper' }));
    const guestSync = await waitFor(host, (m) => m.type === 'sync' && m.id === 2, 'guest sync');
    check('guest live ranger sync reaches host', guestSync.name === 'Student' && Math.abs(guestSync.z - 8) < 0.01 && guestSync.health === 55, JSON.stringify(guestSync));

    guest.ws.send(JSON.stringify({ type: 'result', placement: 2, kills: 7, damage: 900, time: 180, accuracy: 44, victory: false }));
    const standings = await waitFor(host, (m) => m.type === 'standings' && m.standings && m.standings.length === 1, 'standings');
    check('match result appears in shared standings', standings.standings[0].name === 'Student' && standings.standings[0].kills === 7, JSON.stringify(standings.standings[0]));

    guest.ws.send(JSON.stringify({ type: 'start', seed: 1 }));
    const denied = await waitFor(guest, (m) => m.type === 'error', 'guest start denial');
    check('guests cannot start the match', /host/i.test(denied.message), denied.message);

    guest.ws.close();
    const afterLeave = await waitFor(host, (m) => m.type === 'state' && m.players && m.players.length === 1, 'player left');
    check('leaving updates the room player list', afterLeave.players.length === 1 && afterLeave.players[0].name === 'Teacher', JSON.stringify(afterLeave.players));
    host.ws.close();
  } finally {
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log(`\n${failures} FAILED for Stormcrest classroom relay`);
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest classroom lobby relay');
})().catch((e) => { console.error(e); process.exit(1); });
