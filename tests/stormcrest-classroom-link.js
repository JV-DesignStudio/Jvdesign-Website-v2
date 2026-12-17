#!/usr/bin/env node
// Checks that the Stormcrest relay serves the demo with a LAN origin meta tag
// so the teacher's "class link" works for students on the same network.
// Run: node tests/stormcrest-classroom-link.js
'use strict';
const fs = require('fs');
const path = require('path');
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
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest classroom link'); process.exit(1); }
  console.log('\nPASS: Stormcrest classroom LAN link and auto-join');
})();
