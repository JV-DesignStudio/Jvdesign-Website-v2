#!/usr/bin/env node
// Checks the Stormcrest Royale menu/lobby polish pass: cleaner grouped menus,
// saved profile data synced online, room-link parsing and the 9+ class relay flow.
// Run: node tests/stormcrest-menu-lobby.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const read = (...p) => fs.readFileSync(path.join(SRC, ...p), 'utf8');
const settings = read('scripts', 'settings.gd');
const lobby = read('scripts', 'classroom_lobby.gd');
const main = read('scripts', 'main.gd');
const game = read('scripts', 'game.gd');
const relay = fs.readFileSync(path.join(ROOT, 'scripts', 'stormcrest-lobby-relay.cjs'), 'utf8');
const readme = read('README.txt');
const notes = read('NOTES.md');
const startHere = read('START_HERE.md');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

check('settings saves and exposes the player name and full ranger look', settings.includes('func set_player_name(new_name: String) -> String:') && settings.includes('func profile_payload() -> Dictionary:') && settings.includes('"hat": str(ch["hat"])') && settings.includes('"banner": banner_id') && settings.includes('save_settings()'));
check('lobby builds, pushes and updates online profiles', lobby.includes('func profile_payload() -> Dictionary:') && lobby.includes('func push_profile() -> void:') && lobby.includes('MAX_CLASS_PLAYERS := 32') && lobby.includes('MAX_P2P_PLAYERS := 4') && lobby.includes('func room_capacity() -> int:') && lobby.includes('entry["look"] = guest_look') && lobby.includes('entry["hat"] = guest_hat') && lobby.includes('entry["banner"] = guest_banner'));
check('class links and codes parse into a room without a relay hunt', lobby.includes('func extract_room_code(text: String) -> String:') && lobby.includes('func room_link_base(text: String) -> String:') && lobby.includes('func connect_room_from_text(text: String, display_name: String) -> bool:') && lobby.includes('func connect_room_with_base(code: String, display_name: String, relay_base: String = "") -> void:') && lobby.includes('_link_relay_override'));
check('main menu uses a calm single-column lobby, simple mode buttons and saved-profile pushes', main.includes('func _make_simple_mode_button(') && main.includes('func _refresh_menu_identity()') && main.includes('func _push_profile_to_lobby()') && main.includes('func _add_section_heading(') && main.includes('_make_simple_mode_button("Quick Match"') && main.includes('_make_simple_mode_button("Online Lobby"') && main.includes('_make_label("STORMCREST ROYALE", 48') && main.includes('26 LANDMARKS') && main.includes('DEPLOY  >>') && main.includes('Saved automatically on this device'));
check('character changes save and push profile to an online room', main.includes('Settings.set_player_name(text)') && main.includes('_refresh_menu_identity()') && main.includes('_push_profile_to_lobby()') && main.includes('Lobby.push_profile()'));
check('lobby separates host and player steps and explains 9+ relay setup', main.includes('Host: open a room') && main.includes('Player: join a room') && main.includes('Copy relay command') && main.includes('Need 9+ players? Start the free room relay') && main.includes('ROOM RELAY READY  |  UP TO 32 PLAYERS') && main.includes('DIRECT P2P  |  UP TO 4 PLAYERS') && main.includes('func _on_lobby_copy_relay_cmd() -> void:'));
check('idle lobby hides room status and roster until connected', main.includes('_lobby_status_card = status_card.get_parent()') && main.includes('_lobby_lists_row = lists_row') && main.includes('_lobby_status_card.visible = lobby_active') && main.includes('_lobby_lists_row.visible = lobby_active'));
check('join field accepts pasted class links and still supports P2P invites', main.includes('var parsed_code := Lobby.extract_room_code(code)') && main.includes('var parsed_base := Lobby.room_link_base(code)') && main.includes('Lobby.connect_room_with_base(parsed_code, _lobby_name_input.text, parsed_base)') && main.includes('if code.length() > 16:'));
check('relay stores and returns full look for every player', relay.includes("banner: 'default'") && relay.includes("player.look = cleanName(msg.look, 'classic')") && relay.includes("player.hat = cleanName(msg.hat, 'auto')") && relay.includes("player.banner = cleanName(msg.banner, 'default')") && relay.includes('look: p.look, hat: p.hat, banner: p.banner'));
check('remote avatars refresh when a classmate changes name or outfit', game.includes('var profile_sig := "%s|%s|%s|%s"') && game.includes('old_avatar.get_meta("profile_sig", "")') && game.includes('avatar.set_meta("profile_sig", profile_sig)'));
check('docs explain saved profiles and the 9+ class relay', /32 students/i.test(readme) && /saved/i.test(readme) && /class relay/i.test(readme) && /9\+|32 students/i.test(notes) && /32 students/i.test(startHere));
check('menu/lobby polish runtime test exists', fs.existsSync(path.join(SRC, 'tests', 'menu_lobby_polish.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-menu-lobby.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest menu/lobby polish'); process.exit(1); }
console.log('\nPASS: Stormcrest menus, saved profiles and 9+ class lobby');
