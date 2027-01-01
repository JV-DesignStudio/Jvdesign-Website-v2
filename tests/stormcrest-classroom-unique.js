#!/usr/bin/env node
// Classroom unique-modes relay test: Game Master events (host only + cooldown),
// team colours, automatic bracket schedule with champion, bracket reset,
// per-seed leaderboards and board persistence across relay restarts.
// Run: node tests/stormcrest-classroom-unique.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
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

async function sendResults(host, guest, seed, hostVictory) {
  host.ws.send(JSON.stringify({ type: 'result', placement: hostVictory ? 1 : 2, kills: hostVictory ? 6 : 3, damage: 400, time: 120, accuracy: 50, victory: hostVictory, seed }));
  guest.ws.send(JSON.stringify({ type: 'result', placement: hostVictory ? 2 : 1, kills: hostVictory ? 3 : 5, damage: 380, time: 120, accuracy: 42, victory: !hostVictory, seed }));
}

(async () => {
  const dataFile = path.join(os.tmpdir(), 'stormcrest-relay-unique-' + process.pid + '-' + Date.now() + '.json');
  const server = startRelay({ port: 0, host: '127.0.0.1', quiet: true, dataFile });
  await new Promise((r) => server.on('listening', r));
  const port = server.address().port;
  try {
    const host = await openClient(port, 'ROOM9');
    const guest = await openClient(port, 'ROOM9');
    await waitFor(host, (m) => m.type === 'welcome', 'host welcome');
    await waitFor(guest, (m) => m.type === 'welcome', 'guest welcome');
    host.ws.send(JSON.stringify({ type: 'join', name: 'Teacher' }));
    guest.ws.send(JSON.stringify({ type: 'join', name: 'Student' }));
    const joined = await waitFor(host, (m) => m.type === 'state' && m.players && m.players.length === 2, 'two players');
    const teacher = joined.players.find((p) => p.name === 'Teacher');
    const student = joined.players.find((p) => p.name === 'Student');
    check('room splits players into Red and Blue teams', teacher.team === 0 && teacher.teamName === 'Red' && student.team === 1 && student.teamName === 'Blue', JSON.stringify(joined.players));

    host.ws.send(JSON.stringify({ type: 'bracket_start', rounds: 2 }));
    const bracketStart = await waitFor(guest, (m) => m.type === 'bracket' && m.active === true, 'bracket start');
    check('host starts a two-round class bracket', bracketStart.round === 1 && bracketStart.rounds === 2);
    host.ws.send(JSON.stringify({ type: 'start', seed: 555 }));
    await waitFor(host, (m) => m.type === 'start', 'start');

    host.ws.send(JSON.stringify({ type: 'gm', action: 'storm_surge' }));
    const gm = await waitFor(guest, (m) => m.type === 'gm', 'gm event');
    check('host Game Master event reaches the room', gm.action === 'storm_surge' && gm.name === 'Teacher', JSON.stringify(gm));
    host.ws.send(JSON.stringify({ type: 'gm', action: 'reveal' }));
    const cooled = await waitFor(host, (m) => m.type === 'error', 'gm cooldown');
    check('Game Master has a cooldown between events', /cooling/i.test(cooled.message), cooled.message);

    guest.ws.send(JSON.stringify({ type: 'gm', action: 'lightning' }));
    const denied = await waitFor(guest, (m) => m.type === 'error', 'gm denial');
    check('students cannot trigger Game Master events', /host/i.test(denied.message), denied.message);

    await sendResults(host, guest, 555, true);
    const boardState = await waitFor(host, (m) => m.type === 'state' && m.seedBoards && m.seedBoards['555'] && m.seedBoards['555'].length === 2, 'seed board');
    check('per-seed board records both results', boardState.seedBoards['555'][0].name === 'Teacher' && boardState.seedBoards['555'][0].placement === 1, JSON.stringify(boardState.seedBoards['555'][0]));
    const autoReset = await waitFor(guest, (m) => m.type === 'reset' && m.bracket === true && m.auto === true, 'auto bracket reset');
    check('bracket auto-advances when all results arrive', autoReset.round === 2, JSON.stringify(autoReset));
    const roundTwo = await waitFor(host, (m) => m.type === 'state' && m.bracketRound === 2, 'round two state');
    check('bracket points carry across automatic rounds', roundTwo.bracketPoints.length === 2 && roundTwo.bracketPoints[0].name === 'Teacher' && roundTwo.bracketPoints[0].points === 2, JSON.stringify(roundTwo.bracketPoints));

    host.ws.send(JSON.stringify({ type: 'start', seed: 555 }));
    await waitFor(host, (m) => m.type === 'start', 'round two start');
    await sendResults(host, guest, 555, false);
    const done = await waitFor(guest, (m) => m.type === 'bracket_done', 'bracket done');
    check('final round completes the bracket with a champion', done.champion === 'Student' && done.points.find((p) => p.name === 'Student').points === 3, JSON.stringify(done));
    const doneState = await waitFor(host, (m) => m.type === 'state' && m.bracketComplete === true, 'bracket complete state');
    check('state reports the completed bracket', doneState.bracketChampion === 'Student' && doneState.bracketRounds === 2, JSON.stringify({ champion: doneState.bracketChampion, rounds: doneState.bracketRounds }));

    host.ws.send(JSON.stringify({ type: 'bracket_reset' }));
    const cleared = await waitFor(guest, (m) => m.type === 'bracket_reset', 'bracket clear');
    const clearState = await waitFor(host, (m) => m.type === 'state' && m.bracketActive === false && m.bracketRound === 0, 'bracket clear state');
    check('host can reset the bracket', cleared.active === false && clearState.bracketPoints.length === 0 && clearState.bracketComplete === false, JSON.stringify(clearState.bracketPoints));

    host.ws.close();
    guest.ws.close();
  } finally {
    await new Promise((r) => server.close(r));
  }

  const server2 = startRelay({ port: 0, host: '127.0.0.1', quiet: true, dataFile });
  await new Promise((r) => server2.on('listening', r));
  try {
    const checkClient = await openClient(server2.address().port, 'ROOM9');
    await waitFor(checkClient, (m) => m.type === 'welcome', 'second welcome');
    checkClient.ws.send(JSON.stringify({ type: 'join', name: 'Teacher' }));
    const restored = await waitFor(checkClient, (m) => m.type === 'state' && m.seedBoards && m.seedBoards['555'] && m.seedBoards['555'].length >= 2, 'persisted seed board');
    check('per-seed boards survive a relay restart', restored.seedBoards['555'][0].name === 'Teacher', JSON.stringify(restored.seedBoards['555'][0]));
    checkClient.ws.send(JSON.stringify({ type: 'boards_reset' }));
    const clearedBoards = await waitFor(checkClient, (m) => m.type === 'state' && m.seedBoards && Object.keys(m.seedBoards).length === 0, 'boards reset');
    check('host can clear the persisted seed boards', Object.keys(clearedBoards.seedBoards).length === 0);
    checkClient.ws.close();
  } finally {
    await new Promise((r) => server2.close(r));
    try { fs.unlinkSync(dataFile); } catch (e) {}
  }

  if (failures) {
    console.log(`\n${failures} FAILED for Stormcrest classroom unique modes`);
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest classroom Game Master, teams, auto bracket, seed board and persistence');
})().catch((e) => { console.error(e); process.exit(1); });
