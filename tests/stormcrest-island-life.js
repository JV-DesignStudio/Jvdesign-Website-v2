#!/usr/bin/env node
// Checks the Stormcrest island life update source and docs.
// Run: node tests/stormcrest-island-life.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const world = fs.readFileSync(path.join(SRC, 'scripts', 'world.gd'), 'utf8').replace(/\r\n/g, '\n');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8').replace(/\r\n/g, '\n');
const settings = fs.readFileSync(path.join(SRC, 'scripts', 'settings.gd'), 'utf8').replace(/\r\n/g, '\n');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8').replace(/\r\n/g, '\n');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8').replace(/\r\n/g, '\n');
const mapOverlay = fs.readFileSync(path.join(SRC, 'scripts', 'map_overlay.gd'), 'utf8').replace(/\r\n/g, '\n');
const minimap = fs.readFileSync(path.join(SRC, 'scripts', 'minimap.gd'), 'utf8').replace(/\r\n/g, '\n');
const compass = fs.readFileSync(path.join(SRC, 'scripts', 'compass.gd'), 'utf8').replace(/\r\n/g, '\n');
const player = fs.readFileSync(path.join(SRC, 'scripts', 'player.gd'), 'utf8').replace(/\r\n/g, '\n');
const project = fs.readFileSync(path.join(SRC, 'project.godot'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('walkable hills use a height field, smooth mesh and concave colliders',
  world.includes('const HILL_DEFS :=') && world.includes('func terrain_height_at') && world.includes('func _hill_profile') &&
  world.includes('ConcavePolygonShape3D.new()') && world.includes('shape.backface_collision = true') &&
  world.includes('func _build_hills') && !world.includes('Vector3(radius * 1.3, height, radius * 1.3)'));
check('hill summits carry flags, crates and loot and scatter skips hills',
  world.includes('func is_on_hill') && world.includes('_add_banner(summit') && world.includes('_loot_point(Vector3(summit.x + 1.3, 0.2, summit.z + 1.2), true, 1)') &&
  world.includes('is_on_hill(p2.x, p2.y, 1.5)') && world.includes('is_on_hill(p.x, p.z, 2.0)'));
check('three new places are defined, built and linked by roads',
  ['Breezy Bluff', 'Stonewater Quarry', 'Dewdrop Orchard'].every((n) => world.includes(n)) &&
  ['_build_bluff', '_build_quarry', '_build_orchard'].every((f) => world.includes('func ' + f + '()')) &&
  world.includes('{"name": "Breezy Bluff", "type": "bluff", "pos": Vector2(57, -181)') &&
  world.includes('{"name": "Stonewater Quarry", "type": "quarry", "pos": Vector2(203, 30)') &&
  world.includes('{"name": "Dewdrop Orchard", "type": "orchard", "pos": Vector2(16, 190)') &&
  world.includes('[bluff, sky_dock]') && world.includes('[RIVER_CROSSING, orchard]') && world.includes('[spire, camp]'));
check('spawns use 1900 terrain-aware points and farthest-point spread',
  world.includes('for i in 1900:') && world.includes('terrain_height_at(p2.x, p2.y) + 0.05') &&
  game.includes('var start_pool: Array[Vector3] = points.duplicate()') && game.includes('_assign_spawns(spawn_list') &&
  game.includes('while chosen.size() < count and not start_pool.is_empty():'));
check('matches support up to 100 rivals and the lobby exposes Quick Match and presets',
  game.includes('const AI_COUNT := 100') && game.includes('"Viper"') &&
  settings.includes('"match_bot_count", match_bot_count)), 1, 100') &&
  main.includes('Quick Match (74 rivals, ~5 min)') && main.includes('_bot_count_slider.max_value = 100') && main.includes('clampi(int(round(value)), 1, 100)'));
check('full map and minimap draw island terrain, hills, lake, roads and a legend',
  world.includes('func get_hills()') && world.includes('func get_lake_center()') && world.includes('func get_lake_radius()') &&
  mapOverlay.includes('world.get_hills()') && mapOverlay.includes('world.get_lake_center()') && mapOverlay.includes('_draw_label') &&
  mapOverlay.includes('walkable hills') && mapOverlay.includes('50 m') && mapOverlay.includes('world.get_pois().size()') &&
  !mapOverlay.includes('14 landmarks') && mapOverlay.includes('world.weather_title()') &&
  minimap.includes('world.get_hills()') && minimap.includes('world.get_lake_center()') && minimap.includes('draw_arc(cur_c, cur_r'));
check('HUD, main menu and compass get the refreshed interface',
  hud.includes('shadow_size') && hud.includes('_health_value_label') && hud.includes('_shield_value_label') &&
  main.includes('card.add_theme_stylebox_override') && main.includes('MORE MODES  +') && main.includes('Classic Battle Royale') &&
  compass.includes('StyleBoxFlat.new()') && compass.includes('draw_style_box'));
check('smoothing changes are wired in source and project settings',
  project.includes('common/physics_interpolation=true') && world.includes('_box_meshes') && world.includes('_cyl_meshes') &&
  world.includes('SHADOW_PARALLEL_2_SPLITS') && player.includes('1.0 - exp(-16.0 * delta)'));
check('docs describe the island life update and new counts',
  /Island life update/.test(notes) && /walkable/i.test(notes) && /Breezy Bluff/.test(readme) && /60 rivals/.test(readme) &&
  /26 landmarks/.test(startHere) && /60 rivals/.test(startHere) && advance.includes('walkable hills') && advance.includes('60 rivals'));
check('island life tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'island_life.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-island-life.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest island life'); process.exit(1); }
console.log('\nPASS: Stormcrest walkable hills, new places, map, UI and smoother play');
