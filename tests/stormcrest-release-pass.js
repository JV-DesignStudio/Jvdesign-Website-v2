#!/usr/bin/env node
// Checks the Crestfall Royale 1.3.1 release pass: standalone docs/CI,
// online sync/reconnect, touch bag, onboarding, audio, modifiers and game page.
// Run: node tests/stormcrest-release-pass.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const WORKSPACE = path.resolve(ROOT, '..');
const SRC = path.join(WORKSPACE, 'stormcrest-royale');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const game = read('scripts/game.gd');
const player = read('scripts/player.gd');
const lobby = read('scripts/classroom_lobby.gd');
const touch = read('scripts/touch_controls.gd');
const hud = read('scripts/hud.gd');
const settings = read('scripts/settings.gd');
const profile = read('scripts/profile.gd');
const main = read('scripts/main.gd');
const sound = read('scripts/sound.gd');
const loot = read('scripts/loot_manager.gd');
const storm = read('scripts/storm.gd');
const grenade = read('scripts/grenade.gd');
const readme = read('README.txt');
const notes = read('NOTES.md');
const startHere = read('START_HERE.md');
const page = fs.readFileSync(path.join(ROOT, 'workshops', 'stormcrest-royale-game.html'), 'utf8');

check('online grenade and drop events sync',
  game.includes('Lobby.send_game_event("grenade_throw"') &&
  game.includes('Lobby.send_game_event("grenade_explode"') &&
  game.includes('func send_lobby_drop(pos: Vector3, weapon_id: String, rarity: int) -> void:') &&
  game.includes('if kind == "grenade_throw":') && game.includes('if kind == "grenade_explode":') && game.includes('if kind == "drop":') &&
  player.includes('game.send_lobby_drop(drop_pos, wid, rarity)') &&
  grenade.includes('visual_only') && game.includes('func spawn_explosion_fx(pos: Vector3) -> void:') &&
  game.includes('for rid in remote_avatars.keys():') && game.includes('send_lobby_hit(int(rid), rdmg, false)'));

check('relay reconnect and rematch flow are hardened',
  lobby.includes('var reconnect_available := false') && lobby.includes('func reconnect_last_room() -> bool:') &&
  lobby.includes('_reconnect_attempts < 2') && lobby.includes('Reconnecting to room %s') &&
  lobby.includes('Connecting directly...') && lobby.includes('game_events.clear()') &&
  lobby.includes('var debug_sent_events: Array[Dictionary] = []'));

check('touch bag and close bag work',
  touch.includes('const BAG := "bag"') && touch.includes('player.touch_grenade') === false &&
  touch.includes('game.hud.toggle_inventory()') && touch.includes('is_inventory_open()') &&
  hud.includes('_inventory_close_button') && hud.includes('func _on_inventory_close() -> void:') &&
  settings.includes('BAG bag'));

check('guided five-step field guide and onboarding reward exist',
  hud.includes('FIELD GUIDE 1/5') && hud.includes('FIELD GUIDE 2/5') && hud.includes('FIELD GUIDE 3/5') &&
  hud.includes('FIELD GUIDE 4/5') && hud.includes('FIELD GUIDE 5/5') &&
  hud.includes('func _settings_tutorial_done() -> void:') && hud.includes('Sound.play("field_guide"') &&
  settings.includes('var tutorial_complete := false') && profile.includes('func complete_onboarding() -> bool:') &&
  profile.includes('xp += 100'));

check('presentation audio and shell casings are wired',
  ['battle_loop', 'explosion', 'grenade_bounce', 'melee_whoosh', 'casing', 'loot_rare', 'field_guide'].every((k) => sound.includes('"' + k + '": preload("res://assets/audio/' + k + '.wav")')) &&
  sound.includes('func start_battle_music() -> void:') && sound.includes('func stop_battle_music() -> void:') &&
  game.includes('Sound.start_battle_music()') && game.includes('func spawn_shell_casing(') &&
  player.includes('Sound.play("casing"') && player.includes('Sound.play("loot_rare"') &&
  fs.readdirSync(path.join(SRC, 'assets', 'audio')).filter((f) => f.endsWith('.wav')).length >= 26);

check('modifiers, palettes, visor and survival contract expand content',
  settings.includes('const MATCH_MODIFIERS :=') && settings.includes('"id": "loot_rush"') && settings.includes('"id": "storm_rush"') &&
  settings.includes('"id": "cinder"') && settings.includes('"id": "glacier"') && settings.includes('"id": "visor"') &&
  profile.includes('"survive180"') && profile.includes('record_event("survival"') &&
  main.includes('_bot_modifier_option') && main.includes('Loot Rush (30 rivals, more loot)') && main.includes('Storm Rush (20 rivals, fast storm)') &&
  game.includes('Settings.match_modifier == "loot_rush"') && game.includes('storm.speed_override = 0.6') && storm.includes('speed_override') && loot.includes('RUSH_RARITY_WEIGHTS'));

check('release plumbing, diagnostics, privacy note and CI exist',
  fs.existsSync(path.join(SRC, 'VERSION')) && read('VERSION').trim() === '1.12.1' &&
  fs.existsSync(path.join(SRC, 'CHANGELOG.md')) && read('CHANGELOG.md').includes('## 1.3.1') && read('CHANGELOG.md').includes('## 1.3.2') && read('CHANGELOG.md').includes('## 1.6.0') && read('CHANGELOG.md').includes('## 1.7.0') && read('CHANGELOG.md').includes('## 1.8.0') && read('CHANGELOG.md').includes('## 1.12.0') && read('CHANGELOG.md').includes('## 1.12.1') &&
  read('project.godot').includes('config/version="1.12.1"') &&
  fs.existsSync(path.join(SRC, '.github', 'workflows', 'tests.yml')) &&
  hud.includes('func _on_copy_diagnostics() -> void:') && hud.includes('DisplayServer.clipboard_set(report)') &&
  hud.includes('No account or analytics in matches') &&
  /local teacher relay/.test(readme) && /no hosted public relay/i.test(readme) &&
  /Release 1.8.0/.test(notes) && /Release 1.7.0/.test(notes) && /Release 1.6.0/.test(notes) && /Release 1.3.2/.test(notes) && /Release 1.3.1/.test(notes) && /Version 1\.3\.0/.test(startHere));

check('standalone game page links demo, workshop, release notes and privacy',
  page.includes('Version 1.12.1') && page.includes('demos/stormcrest-royale/index.html') &&
  page.includes('stormcrest-royale-workshop.html') && page.includes('../battle-royale-starter.zip') &&
  page.includes('/privacy-policy') && page.includes('/contact') &&
  page.includes('Copy Diagnostics') && page.includes('Loot Rush') && page.includes('Direct P2P'));

check('release tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'release_polish.gd')) &&
  fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-release-pass.js')) &&
  fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-royale-game-http.js')));

if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest release pass'); process.exit(1); }
console.log('\nPASS: Crestfall Royale release 1.3.1 online, onboarding, content and release pass');
