#!/usr/bin/env node
// Checks the serverless Create Room / Join Room fallback in the online lobby.
// Run: node tests/stormcrest-online-room-fix.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'workshop-starters', 'stormcrest-royale');
const lobby = fs.readFileSync(path.join(SRC, 'scripts', 'classroom_lobby.gd'), 'utf8');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('lobby detects whether a relay is available and explains a missing relay',
  lobby.includes('func relay_available()') && lobby.includes('STORMCREST_RELAY') && lobby.includes("==='8789'") &&
  lobby.includes('No classroom relay here. Create Room starts Direct P2P, or run the teacher relay.'));
check('Create Room uses the relay when present and Direct P2P otherwise',
  main.includes('if Lobby.relay_available():') && main.includes('Lobby.create_room(_lobby_name_input.text)') &&
  main.includes('Lobby.start_p2p_host(_lobby_name_input.text)') && main.includes('_lobby_code_input.max_length = 2048'));
check('Join Room accepts either a room code or a long P2P invite code',
  main.includes('var use_p2p := false') && main.includes('if code.length() > 16:') && main.includes('Lobby.join_p2p(_lobby_name_input.text, join_code)') &&
  main.includes('Lobby.connect_room(code.to_upper(), _lobby_name_input.text)') &&
  main.includes('_lobby_p2p_offer.text.strip_edges()') && main.includes('_lobby_room_hint'));
check('Join P2P can read the invite code from the room field too',
  main.includes('invite = _lobby_code_input.text.strip_edges()') && main.includes('Lobby.join_p2p(_lobby_name_input.text, invite)'));
check('lobby tells the player which flow works without a server',
  main.includes('No server needed: Create Room starts Direct P2P') && main.includes('Create Room and Join Room use this Direct P2P flow automatically') &&
  main.includes('Copy Invite Link') && main.includes('Connect Reply'));
check('docs explain the room fix and P2P fallback',
  /Create Room/.test(readme) && /Direct P2P/.test(readme) && /No server needed|no server/.test(startHere) &&
  /Create Room/.test(notes) && /Direct P2P/.test(advance));
check('online room fix tests exist', fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-online-room-fix.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest online room fix'); process.exit(1); }
console.log('\nPASS: Stormcrest online Create Room and Join Room fallback');
