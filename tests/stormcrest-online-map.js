#!/usr/bin/env node
// Checks the Stormcrest online and map visuals pass source and docs.
// Run: node tests/stormcrest-online-map.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const world = fs.readFileSync(path.join(SRC, 'scripts', 'world.gd'), 'utf8');
const mapOverlay = fs.readFileSync(path.join(SRC, 'scripts', 'map_overlay.gd'), 'utf8');
const minimap = fs.readFileSync(path.join(SRC, 'scripts', 'minimap.gd'), 'utf8');
const remote = fs.readFileSync(path.join(SRC, 'scripts', 'remote_ranger.gd'), 'utf8');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8');
const lobby = fs.readFileSync(path.join(SRC, 'scripts', 'classroom_lobby.gd'), 'utf8');
const duel = fs.readFileSync(path.join(SRC, 'scripts', 'duel.gd'), 'utf8');
const relay = fs.readFileSync(path.join(ROOT, 'scripts', 'stormcrest-lobby-relay.cjs'), 'utf8');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('map draws the real coastline, biomes, lake bridge and layered hills',
  world.includes('func get_coast_outline') && world.includes('func coast_radius_at') && world.includes('Shallows') &&
  mapOverlay.includes('world.get_coast_outline(96)') && mapOverlay.includes('func _biome_color') &&
  mapOverlay.includes('func _draw_poi_glyph') && mapOverlay.includes('func _draw_dashed_arc') &&
  mapOverlay.includes('bridge_a') && mapOverlay.includes('STORM') && mapOverlay.includes('_card_style') &&
  mapOverlay.includes('TIME %s') && mapOverlay.includes('online friend'));
check('minimap matches with coastline, shallows, biomes, compass ticks and online friends',
  minimap.includes('func _scaled_outline') && minimap.includes('get_coast_outline(48)') && minimap.includes('func _biome_tint') &&
  minimap.includes('remote_avatars') && minimap.includes('Compass ticks') && minimap.includes('draw_arc(safe_c, safe_r'));
check('remote ranger has animated limbs, team ring, shadow and marker helpers',
  remote.includes('func get_marker_color') && remote.includes('func get_display_name') &&
  remote.includes('_leg_l = _pivot') && remote.includes('_arm_r = _pivot') && remote.includes('_disc(_root') &&
  remote.includes('sin(_walk_time)') && remote.includes('_name_label.modulate'));
check('online sync sends character colours and relays guest sync in P2P',
  game.includes('"character": str(Settings.get_character()["id"])') && game.includes('var char_id := str(data.get("character", ""))') &&
  relay.includes("character: cleanName(msg.character || player.character, 'Ranger')") &&
  lobby.includes('if kind == "sync":') && lobby.includes('_send(data)') && lobby.includes('"character": join_character'));
check('in-match online HUD shows room, role and synced roster',
  hud.includes('_online_panel = _make_panel') && hud.includes('ONLINE LOBBY') &&
  hud.includes('DIRECT P2P') && hud.includes('_online_roster_label') &&
  hud.includes('Lobby.remote_players.has(pid)'));
check('lobby UI has status pill, room card, share copy and player/standings cards',
  main.includes('func _lobby_card') && main.includes('_lobby_status_dot') && main.includes('_lobby_room_label') &&
  main.includes('_lobby_share_button') && main.includes('_on_lobby_copy_share') && main.includes('Copy Share Link') &&
  main.includes('_lobby_players_title') && main.includes('_lobby_standings_title') && main.includes('_lobby_mode_hint') &&
  main.includes('_lobby_standings_title.text = "Standings"') && main.includes('ROOM  " + Lobby.room_code'));
check('duel arena gets gradient sky, exterior trees/water, trim, towers and glass HUD',
  duel.includes('ProceduralSkyMaterial') && duel.includes('func _add_round') && duel.includes('func _add_tree') &&
  duel.includes('island_cove') && duel.includes('Wall top trim') &&
  duel.includes('_hud_card_style') && duel.includes('func _material_for_color'));
check('online sync carries weapon, kills and remote weapon models',
  game.includes('"kills": player.kills') && game.includes('str(data.get("weapon", ""))') &&
  relay.includes("kills: Math.max(0, Math.min(999, Number(msg.kills) || 0))") &&
  remote.includes('_weapon_body') && remote.includes('func _update_weapon_visual'));
check('docs describe online and map visual changes',
  /online and map visuals/i.test(notes) && /online friend/i.test(readme) && /Copy Share Link/.test(readme) &&
  /map visuals/i.test(startHere) && /online friend/i.test(startHere) && /named.*remote ranger avatars/.test(advance));
check('online visuals test exists', fs.existsSync(path.join(SRC, 'tests', 'online_visuals.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-online-map.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest online and map visuals'); process.exit(1); }
console.log('\nPASS: Stormcrest online and map visuals');
