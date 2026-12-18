#!/usr/bin/env node
// Classroom lobby relay test: nine WebSocket clients join a room (a host plus
// eight classmates), the host starts a seeded match, live ranger sync reaches
// the others, every classmate finishes and the shared standings list all eight.
// Run: node tests/stormcrest-lobby-relay.js
'use strict';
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

function waitFor(client, predicate, label, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      const matches = client.messages.filter(predicate);
      const hit = matches[matches.length - 1];
      if (hit) { clearInterval(timer); resolve(hit); return; }
      if (Date.now() - started > timeout) { clearInterval(timer); reject(new Error('timeout waiting for ' + label)); }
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
    const healthAlias = await fetch(`http://127.0.0.1:${port}/stormcrest-health`);
    check('relay health alias responds', healthAlias.status === 200 && (await healthAlias.json()).ok === true, 'status ' + healthAlias.status);
    const emptyRooms = await (await fetch(`http://127.0.0.1:${port}/stormcrest-rooms`)).json();
    check('room browser starts empty', emptyRooms.ok === true && Array.isArray(emptyRooms.rooms) && emptyRooms.rooms.length === 0, JSON.stringify(emptyRooms));
    const preflight = await fetch(`http://127.0.0.1:${port}/stormcrest-rooms`, { method: 'OPTIONS' });
    check('room browser allows cross-origin reads', preflight.status === 204 && preflight.headers.get('access-control-allow-origin') === '*', 'status ' + preflight.status);

    const clients = [];
    for (let i = 0; i < 9; i++) clients.push(await openClient(port, 'CLASS1'));
    const host = clients[0];
    const guest = clients[1];
    for (const client of clients) await waitFor(client, (m) => m.type === 'welcome', 'welcome');
    for (let i = 0; i < clients.length; i++) {
      clients[i].ws.send(JSON.stringify({ type: 'join', name: i === 0 ? 'Teacher' : 'Student ' + i, character: 'Ranger' }));
    }
    const joined = await waitFor(host, (m) => m.type === 'state' && m.players && m.players.length === 9, 'nine joined');
    check('nine players appear in the room', joined.players.length === 9 && joined.hostId === 1, joined.players.length + ' players');
    check('first player is the host', joined.hostId === 1 && joined.players.some((p) => p.name === 'Teacher'), 'hostId=' + joined.hostId);
    const listedRooms = await (await fetch(`http://127.0.0.1:${port}/stormcrest-rooms`)).json();
    check('room browser lists the open room with its host and count', listedRooms.rooms.length === 1 && listedRooms.rooms[0].code === 'CLASS1' && listedRooms.rooms[0].players === 9 && listedRooms.rooms[0].host === 'Teacher', JSON.stringify(listedRooms.rooms[0]));

    host.ws.send(JSON.stringify({ type: 'start', seed: 424242 }));
    const hostStart = await waitFor(host, (m) => m.type === 'start', 'host start');
    const guestStart = await waitFor(guest, (m) => m.type === 'start', 'guest start');
    check('host start reaches every player with the same seed', hostStart.seed === 424242 && guestStart.seed === 424242, hostStart.seed + '/' + guestStart.seed);

    host.ws.send(JSON.stringify({ type: 'sync', x: 12.5, y: 0.1, z: -4.25, yaw: 0.75, health: 82, weapon: 'ar' }));
    const hostSync = await waitFor(guest, (m) => m.type === 'sync' && m.id === 1, 'host sync');
    check('host live ranger sync reaches guest', hostSync.name === 'Teacher' && Math.abs(hostSync.x - 12.5) < 0.01 && hostSync.weapon === 'ar', JSON.stringify(hostSync));
    guest.ws.send(JSON.stringify({ type: 'sync', x: -3, y: 0.1, z: 8, yaw: -0.2, health: 55, weapon: 'sniper' }));
    const guestSync = await waitFor(host, (m) => m.type === 'sync' && m.id === 2, 'guest sync');
    check('guest live ranger sync reaches host', guestSync.name === 'Student 1' && Math.abs(guestSync.z - 8) < 0.01 && guestSync.health === 55, JSON.stringify(guestSync));

    for (let i = 1; i < clients.length; i++) {
      clients[i].ws.send(JSON.stringify({
        type: 'result', placement: i + 1, kills: 10 - i, damage: 800 + i, time: 180, accuracy: 44, victory: i === 1
      }));
    }
    const standings = await waitFor(host, (m) => m.type === 'standings' && m.standings && m.standings.length === 8, 'standings', 6000);
    check('eight match results fill the shared standings', standings.standings.length === 8 && standings.standings[0].name === 'Student 1' && standings.standings[0].kills === 9, JSON.stringify(standings.standings[0]));
    check('standings are sorted by placement', standings.standings.every((row, i) => i === 0 || standings.standings[i - 1].placement <= row.placement), standings.standings.map((r) => r.placement).join(','));

    guest.ws.send(JSON.stringify({ type: 'start', seed: 1 }));
    const denied = await waitFor(guest, (m) => m.type === 'error', 'guest start denial');
    check('guests cannot start the match', /host/i.test(denied.message), denied.message);

    guest.ws.send(JSON.stringify({ type: 'ping' }));
    const pong = await waitFor(guest, (m) => m.type === 'pong', 'pong');
    check('ping answers pong', pong.type === 'pong');

    guest.ws.send(JSON.stringify({ type: 'rematch_vote' }));
    const voteState = await waitFor(host, (m) => m.type === 'state' && m.rematchVotes === 1, 'rematch vote state');
    check('rematch votes are counted in room state', voteState.rematchVotes === 1 && voteState.rematchNeeded === 5 && voteState.players.find((p) => p.id === 2).rematch === true, voteState.rematchVotes + '/' + voteState.rematchNeeded);
    for (let i = 2; i < 6; i++) clients[i].ws.send(JSON.stringify({ type: 'rematch_vote' }));
    const rematchReset = await waitFor(host, (m) => m.type === 'reset' && m.rematch === true, 'rematch reset');
    check('a majority rematch vote resets the room to the lobby', rematchReset.room === 'CLASS1' && rematchReset.rematch === true);

    guest.ws.close();
    const afterLeave = await waitFor(host, (m) => m.type === 'state' && m.players && m.players.length === 8, 'player left');
    check('leaving updates the room player list', afterLeave.players.length === 8 && !afterLeave.players.some((p) => p.name === 'Student 1'), afterLeave.players.length + ' players');
    for (const client of clients.slice(2)) client.ws.close();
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
