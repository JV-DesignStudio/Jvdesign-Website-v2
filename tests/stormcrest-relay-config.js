#!/usr/bin/env node
// Checks the Stormcrest Royale classroom lobby relay configuration:
// the exported demo shell picks ?relay= / ?relay=auto / the hosted relay,
// the Godot script reads it, and the local relay advertises the auto link.
// Run: node tests/stormcrest-relay-config.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const DEMO = path.join(ROOT, 'workshops', 'demos', 'stormcrest-royale', 'index.html');
const STARTER = path.join(ROOT, 'workshop-starters', 'stormcrest-royale');
const BRAND = path.join(STARTER, 'tools', 'brand-web.cjs');
const LOBBY = path.join(STARTER, 'scripts', 'classroom_lobby.gd');
const RELAY = path.join(ROOT, 'scripts', 'stormcrest-lobby-relay.cjs');
const P2P = path.join(STARTER, 'tools', 'stormcrest-p2p.js');
const DEMO_P2P = path.join(ROOT, 'workshops', 'demos', 'stormcrest-royale', 'stormcrest-p2p.js');
const BUILD_P2P = path.join(STARTER, 'build', 'web', 'stormcrest-p2p.js');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

function extractRelayScript(html) {
  const marker = 'Stormcrest relay configuration';
  const at = html.indexOf(marker);
  if (at < 0) return '';
  const open = html.lastIndexOf('<script>', at);
  const close = html.indexOf('</script>', at);
  return open >= 0 && close > open ? html.slice(open + '<script>'.length, close) : '';
}

function runRelayScript(html, search, port) {
  const script = extractRelayScript(html);
  if (!script) throw new Error('relay config script missing');
  const context = {
    URLSearchParams,
    window: { location: { search, port } }
  };
  vm.createContext(context);
  vm.runInContext(script, context);
  return context.window.STORMCREST_RELAY;
}

const demoHtml = fs.readFileSync(DEMO, 'utf8');
const buildHtml = fs.readFileSync(path.join(STARTER, 'build', 'web', 'index.html'), 'utf8');
const brand = fs.readFileSync(BRAND, 'utf8');
const lobby = fs.readFileSync(LOBBY, 'utf8');
const relay = fs.readFileSync(RELAY, 'utf8');
const p2p = fs.readFileSync(P2P, 'utf8');

check('demo shell carries the relay configuration script', demoHtml.includes('Stormcrest relay configuration') && demoHtml.includes('STORMCREST_RELAY'));
check('starter web build carries the same relay configuration', buildHtml.includes('Stormcrest relay configuration') && buildHtml.includes('STORMCREST_RELAY'));
check('no hosted relay is baked in by default', /const HOSTED_RELAY = '';/.test(brand));
check('brand-web copies the P2P transport into web builds', /stormcrest-p2p\.js/.test(brand) && /copyFileSync/.test(brand));
check('relay config runs before the Godot engine script', demoHtml.indexOf('Stormcrest relay configuration') < demoHtml.indexOf('src="index.js"'));
check('demo shell loads the P2P transport script', /<script src="stormcrest-p2p\.js"><\/script>/.test(demoHtml) && fs.existsSync(DEMO_P2P) && fs.existsSync(BUILD_P2P));
check('P2P module exposes the WebRTC transport', ['StormcrestP2P', 'RTCPeerConnection', 'createDataChannel', 'createOffer', 'createAnswer'].every((t) => p2p.includes(t)));
check('P2P module supports a 4-player host-star', p2p.includes('MAX_GUESTS = 3') && p2p.includes('function invite()') && p2p.includes('function sendTo(') && p2p.includes('__peer'));
check('demo includes the compact duel arena and host-authoritative duel model', fs.existsSync(path.join(STARTER, 'scripts', 'duel.gd')) && fs.existsSync(path.join(STARTER, 'scripts', 'duel_net.gd')) && fs.existsSync(path.join(STARTER, 'scenes', 'duel.tscn')) && fs.existsSync(path.join(ROOT, 'workshops', 'demos', 'stormcrest-royale', 'index.pck')));
check('?relay=auto uses the page origin relay', runRelayScript(demoHtml, '?relay=auto', '443') === '', JSON.stringify(runRelayScript(demoHtml, '?relay=auto', '443')));
check('?relay=https://host uses the given relay', runRelayScript(demoHtml, '?relay=https%3A%2F%2Frelay.example.org', '443') === 'https://relay.example.org');
check('?relay=http://LAN:port uses the given relay', runRelayScript(demoHtml, '?relay=http%3A%2F%2F192.168.1.20%3A8789', '443') === 'http://192.168.1.20:8789');
check('?relay=ws://host uses the given socket relay', runRelayScript(demoHtml, '?relay=ws%3A%2F%2F192.168.1.20%3A8789', '443') === 'ws://192.168.1.20:8789');
check('unsafe ?relay value falls back to same origin', runRelayScript(demoHtml, '?relay=javascript%3Aalert(1)', '443') === '');
check('relay served on port 8789 uses the same origin by default', runRelayScript(demoHtml, '', '8789') === '');
check('public demo defaults to same-origin when no relay is hosted', runRelayScript(demoHtml, '', '443') === '', JSON.stringify(runRelayScript(demoHtml, '', '443')));

check('Godot lobby reads window.STORMCREST_RELAY', /window\.STORMCREST_RELAY/.test(lobby) && /_configured_relay/.test(lobby));
check('Godot lobby exposes the P2P host, join and reply methods', ['start_p2p_host', 'join_p2p', 'accept_p2p_reply', 'StormcrestP2P.poll', 'StormcrestP2P.send'].every((t) => lobby.includes(t)));
check('Godot lobby offers multi-player invite and co-op start', lobby.includes('invite_p2p_guest') && lobby.includes('start_p2p_coop') && lobby.includes('duel_mode') && lobby.includes('duel_player_count'));
check('Godot lobby converts http/https relay bases to ws/wss', lobby.includes('url.begins_with("https://")') && lobby.includes('url.begins_with("http://")') && lobby.includes('_lobby_url_from_base'));
check('Godot share link keeps the relay parameter', /room=" \+ room_code \+ relay_param/.test(lobby) && /"&relay=" \+ relay\.uri_encode\(\)/.test(lobby));
check('local relay health aliases include stormcrest-health', relay.includes("'/stormcrest-health'"));
check('local relay prints the ?relay=auto join link', relay.includes('index.html?relay=auto'));

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest relay configuration');
  process.exit(1);
}
console.log('\nPASS: Stormcrest relay configuration');
