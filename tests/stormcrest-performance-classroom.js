#!/usr/bin/env node
// Checks the Stormcrest performance pass and easier classroom join/start flow.
// Run: node tests/stormcrest-performance-classroom.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const loot = fs.readFileSync(path.join(SRC, 'scripts', 'loot.gd'), 'utf8').replace(/\r\n/g, '\n');
const lootManager = fs.readFileSync(path.join(SRC, 'scripts', 'loot_manager.gd'), 'utf8').replace(/\r\n/g, '\n');
const crate = fs.readFileSync(path.join(SRC, 'scripts', 'loot_crate.gd'), 'utf8').replace(/\r\n/g, '\n');
const enemy = fs.readFileSync(path.join(SRC, 'scripts', 'enemy.gd'), 'utf8').replace(/\r\n/g, '\n');
const world = fs.readFileSync(path.join(SRC, 'scripts', 'world.gd'), 'utf8').replace(/\r\n/g, '\n');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8').replace(/\r\n/g, '\n');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8').replace(/\r\n/g, '\n');
const minimap = fs.readFileSync(path.join(SRC, 'scripts', 'minimap.gd'), 'utf8').replace(/\r\n/g, '\n');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8').replace(/\r\n/g, '\n');
const lobby = fs.readFileSync(path.join(SRC, 'scripts', 'classroom_lobby.gd'), 'utf8').replace(/\r\n/g, '\n');
const relay = fs.readFileSync(path.join(ROOT, 'scripts', 'stormcrest-lobby-relay.cjs'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
const pkg = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8').replace(/\r\n/g, '\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

check('loot pickups share meshes/materials, skip shadows and cull with distance',
  loot.includes('static var _box_meshes: Dictionary = {}') &&
  loot.includes('static var _materials: Dictionary = {}') &&
  loot.includes('func _shared_material(color: Color, roughness: float, metallic: float) -> StandardMaterial3D:') &&
  loot.includes('func _shared_fx_material(kind: String, color: Color) -> StandardMaterial3D:') &&
  loot.includes('func _merge_pivot_meshes() -> void:') &&
  loot.includes('mi.visibility_range_end = _detail_range()') &&
  loot.includes('mi.visibility_range_end = _beam_range()') &&
  loot.includes('mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF') &&
  loot.includes('func advance_animation(delta: float) -> void:') &&
  loot.includes('set_process(false)') &&
  lootManager.includes('distance_squared_to(cam_pos) > 2500.0') &&
  loot.includes('ring_mi.visible = false'));
check('loot crates idle without processing until opened', crate.includes('set_process(false)') && crate.includes('set_process(true)') && crate.includes('absf(_lid.rotation.x - _lid_target) < 0.01'));
check('rivals merge meshes, cap materials, cull parts and update quality live',
  enemy.includes('static var _part_meshes: Dictionary = {}') &&
  enemy.includes('static var _weapon_mats: Dictionary = {}') &&
  enemy.includes('func _merge_visual_parts() -> void:') &&
  enemy.includes('func _merge_group(root: Node3D, cache_key: String = "") -> MeshInstance3D:') &&
  enemy.includes('func refresh_quality() -> void:') &&
  enemy.includes('nav_agent.avoidance_enabled = Settings.quality > 0') &&
  enemy.includes('if game != null and game.get("enemies") != null:') &&
  enemy.includes('var dist_sq := global_position.distance_squared_to(loot.global_position)') &&
  enemy.includes('var _lod_accum := 0.0') && enemy.includes('lod_interval = 0.033') && enemy.includes('skip_animation = player_dist_sq > 6400.0'));
check('world batches static meshes and controls shadow splits, distance and weather particles',
  world.includes('func _batch_static_meshes() -> void:') &&
  world.includes('static_batch_source_meshes += 1') &&
  world.includes('_batch_static_meshes()') &&
  world.includes('func _apply_weather_quality() -> void:') &&
  world.includes('_sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL') &&
  world.includes('_sun.directional_shadow_max_distance = 52.0') &&
  world.includes('_sun.directional_shadow_max_distance = 74.0 if q == 1 else 96.0') &&
  world.includes('visible_instance_count = maxi(12, int(total * 0.35))') &&
  world.includes('static_batch_chunks') && world.includes('STATIC_CHUNK_SIZE := 80.0') &&
  world.includes('var weather_interval: float = 0.066 if Settings.quality == 0 else 0.033'));
check('game applies quality, reduces loot budget and stops copying loot every frame',
  game.includes('func apply_quality() -> void:') &&
  game.includes('for e in enemies:') &&
  game.includes('200 + maxi(0, bot_target - 30)') && game.includes('Settings.match_modifier == "loot_rush"') &&
  game.includes('var loot_nodes: Array = loot_manager.loot_nodes') &&
  game.includes('for i in range(loot_nodes.size() - 1, -1, -1):') &&
  game.includes('_ammo_pickup_timer') &&
  !game.includes('loot_manager.loot_nodes.duplicate()'));
check('HUD steps render scale down when FPS stays under the slow threshold and quality reaches rivals',
  hud.includes('fps_now < slow_threshold') && hud.includes('_low_fps_time > 0.8 and _perf_steps < 6') &&
  hud.includes('Settings.render_scale - 0.08') && hud.includes('Settings.foliage = false') &&
  hud.includes('func _apply_game_quality() -> void:') &&
  hud.includes('game.apply_quality()') && hud.includes('Performance mode: render %d%%') && hud.includes('RENDER_TOTAL_DRAW_CALLS_IN_FRAME'));
check('main Low quality disables shadows and minimap redraws at 10 Hz',
  main.includes('quality_option.add_item("Low (fast)")') &&
  main.includes('if index == 0:') && main.includes('Settings.shadows = false') &&
  minimap.includes('_redraw_timer = 0.1') && minimap.includes('if not is_visible_in_tree():'));
check('relay injects the LAN origin for classroom class links',
  relay.includes('function lanScore(name, address)') &&
  relay.includes('out.sort((a, b) => lanScore(b.name, b.address) - lanScore(a.name, a.address))') &&
  relay.includes("meta name=\"stormcrest-lan-origin\"") &&
  relay.includes("const origin = 'http://' + lan + ':' + actualPort;") &&
  relay.includes("relPath.includes('stormcrest-royale')") &&
  relay.includes('index.html?relay=auto&host=1') &&
  relay.includes('Class flow: open the teacher link (it makes a room), send the class link to students, then press Start Match.') &&
  relay.includes("process.argv.includes('--open')"));
check('lobby builds the class link from the LAN meta tag and accepts it as a relay',
  lobby.includes('func share_origin() -> String:') &&
  lobby.includes("meta[name=stormcrest-lan-origin]") &&
  lobby.includes('return share_origin() + str(js.eval("location.pathname")) + "?room=" + room_code + relay_param') &&
  lobby.includes("if(m&&m.getAttribute('content'))return '1';") &&
  lobby.includes('var pending_host := false'));
check('main lobby auto-copies the room link, shows quick steps and hides P2P when relay is active',
  main.includes('Host presses Create Room') &&
  main.includes('1. Host: Create Room.') &&
  main.includes('DisplayServer.clipboard_set(link)') &&
  main.includes('_lobby_p2p_card.visible = Lobby.p2p_role != ""') &&
  main.includes('Room link (copied):') &&
  main.includes('_lobby_create_button.call_deferred("grab_focus")'));
check('relay open script is available', pkg.includes('"relay:stormcrest:open": "node scripts/stormcrest-lobby-relay.cjs --open"'));
check('docs explain performance and the easier classroom start',
  /Performance on school laptops/.test(readme) && /relay:stormcrest -- --open/.test(readme) &&
  /joins the room on load/.test(readme.replace(/\n/g, ' ')) &&
  /Low \(fast\)/.test(startHere) && /relay:stormcrest -- --open/.test(startHere) &&
  /Easy classroom joins and performance/.test(notes) && /tests\/performance\.gd/.test(notes) &&
  /stormcrest-lan-origin/.test(advance) && /relay:stormcrest -- --open/.test(advance) &&
  /Low \(fast\) quality/.test(advance));
check('performance and classroom tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'performance.gd')) &&
  fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-performance-classroom.js')) &&
  fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-classroom-link.js')));

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest performance and classroom flow');
  process.exit(1);
}
console.log('\nPASS: Stormcrest performance pass and easier classroom join/start');
