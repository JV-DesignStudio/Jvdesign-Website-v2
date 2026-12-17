#!/usr/bin/env node
// Checks the Stormcrest P2P arena upgrades source and docs.
// Run: node tests/stormcrest-duel-upgrades.js
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'workshop-starters', 'stormcrest-royale');
const net = fs.readFileSync(path.join(SRC, 'scripts', 'duel_net.gd'), 'utf8');
const duel = fs.readFileSync(path.join(SRC, 'scripts', 'duel.gd'), 'utf8');
const touch = fs.readFileSync(path.join(SRC, 'scripts', 'duel_touch.gd'), 'utf8');
const lobby = fs.readFileSync(path.join(SRC, 'scripts', 'classroom_lobby.gd'), 'utf8');
const p2p = fs.readFileSync(path.join(SRC, 'tools', 'stormcrest-p2p.js'), 'utf8');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8')).join('\n');
const privacy = fs.readFileSync(path.join(ROOT, 'pages', 'privacy-policy.html'), 'utf8');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

check('arena maps include Island Cove and rematch cycles them', net.includes('const MAP_ORDER := ["courtyard", "depot", "towers", "island_cove"]') && net.includes('func next_map_id') && net.includes('"map": map_id'));
check('four arena weapons exist with distinct stats', ['pistol', 'rifle', 'shotgun', 'sniper'].every((w) => net.includes('"' + w + '": {')) && net.includes('const WEAPONS := {') && net.includes('"pellets": 5') && net.includes('"cooldown": 1.10'));
check('weapon pads and health pads both spawn', net.includes('"kind": "weapon"') && net.includes('WEAPON_RESPAWN') && net.includes('func _check_loot'));
check('duel supports up to four players', net.includes('func setup_host(seed_value: int = 0, keep_series: bool = false, map_choice: String = "", mode_choice: String = "duel", player_count: int = 2)') && net.includes('clampi(player_count, 2 if mode == "duel" else 1, 4)'));
check('co-op bot wave mode and endless Island Survival are host-authoritative', net.includes('mode == "coop"') && net.includes('mode == "survival"') && net.includes('"title": "Island Cove"') && net.includes('mini(1 + wave_num, 9)') && net.includes('func _spawn_wave') && net.includes('const MAX_WAVES := 3') && net.includes('coop_won') && net.includes('BOT_DAMAGE'));
check('rematch series score is tracked in snapshots', net.includes('series_wins') && net.includes('match_number') && net.includes('"series": out_series') && net.includes('"match": match_number'));
check('shot events carry tracer endpoints and hit flag', net.includes('"sx": eye.x') && net.includes('"ex": end_point.x') && net.includes('"hit": false') && net.includes('event["hit"] = true') && duel.includes('func _spawn_tracer'));
check('duel scene renders multiple opponents and bots', duel.includes('remote_nodes') && duel.includes('bot_nodes') && duel.includes('_update_remote_players') && duel.includes('_update_bots'));
check('duel scene rebuilds maps and shows leave/touch/weapon HUD', duel.includes('func _rebuild_arena') && duel.includes('weapon_label') && duel.includes('leave_button') && duel.includes('DuelTouchScript'));
check('touch duel overlay has stick, look drag and FIRE', touch.includes('func stick_origin') && touch.includes('func fire_center') && touch.includes('fire_held') && touch.includes('take_look_delta') && touch.includes('Settings.left_handed'));
check('lobby invites extra guests and starts duel, co-op and survival', lobby.includes('func invite_p2p_guest') && lobby.includes('func start_p2p_coop') && lobby.includes('func start_p2p_survival') && lobby.includes('"island_cove"') && lobby.includes('"duel_start"') && lobby.includes('"players": duel_player_count'));
check('main lobby offers invite, co-op and survival buttons', main.includes('Invite Another Player') && main.includes('Start Co-op Bot Waves') && main.includes('Start Co-op Island Survival') && main.includes('_on_lobby_survival_start') && main.includes('_on_lobby_invite') && main.includes('_on_lobby_coop_start'));
check('P2P transport is a 4-player host-star', p2p.includes('MAX_GUESTS = 3') && p2p.includes('function invite()') && p2p.includes('function sendTo(') && p2p.includes('__peer'));
check('Notes, README, START_HERE and advance page explain the upgrades', notes.includes('P2P arena upgrades') && /Invite Another Player/.test(readme) && /Co-op Bot Waves/.test(startHere) && /Co-op Island Survival/.test(startHere) && advance.includes('Arena maps, weapons and co-op bot waves'));
check('privacy policy covers 4 browsers and arena data', /up to four browsers/.test(privacy) && /co-op wave state/.test(privacy));
check('new tests exist', fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-p2p-multi.js')) && fs.existsSync(path.join(SRC, 'scripts', 'duel_touch.gd')));

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest duel upgrades');
  process.exit(1);
}
console.log('\nPASS: Stormcrest P2P duel upgrades (4P lobby, co-op waves, maps, weapons, touch)');
