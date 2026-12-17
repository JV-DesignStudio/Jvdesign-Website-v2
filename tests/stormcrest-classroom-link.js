#!/usr/bin/env node
// Checks that the Stormcrest relay serves the demo with a LAN origin meta tag
// so the teacher's "class link" works for students on the same network.
// Run: node tests/stormcrest-classroom-link.js
'use strict';
const fs = require('fs');
const path = require('path');
const WebSocket = require('../node_modules/ws');
const { startRelay } = require('../scripts/stormcrest-lobby-relay.cjs');
const ROOT = path.resolve(__dirname, '..');
const lobby = fs.readFileSync(path.join(ROOT, 'workshop-starters', 'stormcrest-royale', 'scripts', 'classroom_lobby.gd'), 'utf8');
const main = fs.readFileSync(path.join(ROOT, 'workshop-starters', 'stormcrest-royale', 'scripts', 'main.gd'), 'utf8');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
(async () => {
  const server = startRelay({ port: 0, host: '127.0.0.1', quiet: true });
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const port = server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}/workshops/demos/stormcrest-royale/index.html?room=CLASS1`);
    const html = await response.text();
    const meta = html.match(/<meta name="stormcrest-lan-origin" content="([^"]+)">/);
    const origin = meta ? meta[1] : '';
    check('relay serves the demo page with a LAN origin meta tag', response.status === 200 && /^http:\/\/[^/]+:\d+$/.test(origin), origin);
    check('LAN origin carries the relay port', origin.endsWith(':' + port), `port=${port}`);
    check('relay still serves the normal demo shell', html.includes('Stormcrest relay configuration') && html.includes('stormcrest-p2p.js'));
    check('demo page still carries the room auto-join path', lobby.includes('pending_room = found.get_string(1).to_upper()') && main.includes('if Lobby.pending_room != "":') && main.includes('_on_lobby_join()'));
    check('share link uses the injected LAN origin and room code', lobby.includes('return share_origin() + str(js.eval("location.pathname")) + "?room=" + room_code + relay_param'));
    check('lobby treats the LAN meta tag as an available relay', lobby.includes("if(m&&m.getAttribute('content'))return '1';"));

    function openRoomClient(room) {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/stormcrest-lobby?room=${room}`);
      const inbox = [];
      ws.on('message', (raw) => { try { inbox.push(JSON.parse(String(raw))); } catch (e) {} });
      const waitFor = (test, label, timeout = 4000) => new Promise((resolve, reject) => {
        const started = Date.now();
        const tick = () => {
          const found = inbox.find(test);
          if (found) { inbox.splice(inbox.indexOf(found), 1); return resolve(found); }
          if (Date.now() - started > timeout) return reject(new Error('timeout waiting for ' + label));
          setTimeout(tick, 20);
        };
        tick();
      });
      return new Promise((resolve, reject) => {
        ws.once('open', () => resolve({ ws, waitFor, send: (obj) => ws.send(JSON.stringify(obj)) }));
        ws.once('error', reject);
      });
    }
    const host = await openRoomClient('CLASS1');
    await host.waitFor((m) => m.type === 'welcome', 'host welcome');
    host.send({ type: 'join', name: 'Teacher', character: 'ranger' });
    const guest = await openRoomClient('CLASS1');
    await guest.waitFor((m) => m.type === 'welcome', 'guest welcome');
    guest.send({ type: 'join', name: 'Student', character: 'blaze' });
    const joined = await host.waitFor((m) => m.type === 'state' && m.players && m.players.length === 2 && m.players.every((p) => p.name !== 'Ranger'), 'names');
    check('relay room join keeps both student names', joined.players.length === 2 && joined.players[0].name === 'Teacher' && joined.players[1].name === 'Student');
    host.send({ type: 'start', seed: 13579 });
    const startHost = await host.waitFor((m) => m.type === 'start', 'host start');
    const startGuest = await guest.waitFor((m) => m.type === 'start', 'guest start');
    check('relay start reaches both clients with one seed', startHost.seed === 13579 && startGuest.seed === 13579);
    guest.send({ type: 'event', event: 'shot', x: 1.5, y: 1.7, z: -2.5, dx: 0, dy: 0, dz: -1, weapon: 'ar' });
    const shot = await host.waitFor((m) => m.type === 'event' && m.event === 'shot', 'shot event');
    check('relay forwards classroom shot events', shot.name === 'Student' && shot.id === 2 && shot.weapon === 'ar' && Math.abs(shot.x - 1.5) < 0.001);
    guest.send({ type: 'event', event: 'hit', target: 1, damage: 24.5, headshot: true });
    const hit = await host.waitFor((m) => m.type === 'event' && m.event === 'hit', 'hit event');
    check('relay forwards PvP hit events with target, damage and headshot', hit.target === 1 && Math.abs(hit.damage - 24.5) < 0.001 && hit.headshot === true && hit.name === 'Student');
    host.send({ type: 'reset' });
    const reset = await guest.waitFor((m) => m.type === 'reset', 'reset');
    check('relay broadcasts a lobby reset for rematch', reset.room === 'CLASS1');
    host.ws.close();
    guest.ws.close();
    await new Promise((r) => setTimeout(r, 80));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest classroom link'); process.exit(1); }
  console.log('\nPASS: Stormcrest classroom LAN link and auto-join');
})();
