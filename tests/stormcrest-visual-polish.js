#!/usr/bin/env node
// Checks the Stormcrest Royale visual polish pass: taller grounded trees, grounded
// landmark signs, visible Laser Sight beam, ADS framing for non-scope guns,
// redesigned compass/minimap/full map and HUD widgets.
// Run: node tests/stormcrest-visual-polish.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const read = (...p) => fs.readFileSync(path.join(SRC, ...p), 'utf8');
const world = read('scripts', 'world.gd');
const player = read('scripts', 'player.gd');
const overlay = read('scripts', 'overlay.gd');
const hud = read('scripts', 'hud.gd');
const compass = read('scripts', 'compass.gd');
const minimap = read('scripts', 'minimap.gd');
const mapOverlay = read('scripts', 'map_overlay.gd');
const weapons = read('scripts', 'weapons.gd');
const main = read('scripts', 'main.gd');
const shell = read('tools', 'brand-web.cjs');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

check('trees are taller and planted on terrain height', world.includes('trunk_mesh.height = 5.2') && world.includes('_cone_mesh(3.4, 5.6') && world.includes('_cone_mesh(1.5, 3.4') && world.includes('_tree_positions.append(Vector3(p.x, terrain_height_at(p.x, p.z), p.z))') && world.includes('var pos := Vector3(p.x, p.y + y_offset * s, p.z)'));
check('landmark labels use grounded signposts and hidden ones stay unlabelled', world.includes('if str(poi["type"]) == "hidden":') && world.includes('label.position = Vector3(p.x, gy + 2.55, p.z + 0.12)') && world.includes('Vector3(0.18, 2.2, 0.18)') && world.includes('terrain_height_at(lp.x, lp.y)'));
check('props ground themselves and clouds sit high as soft layers', world.includes('pos.y = terrain_height_at(pos.x, pos.z)') && world.includes('rng.randf_range(58.0, 84.0)') && world.includes('Color(0.98, 0.99, 1.0, 0.86)'));
check('Laser Sight renders an emissive world-space beam and dot', player.includes('func _build_laser_fx() -> void:') && player.includes('func _update_laser_beam() -> void:') && player.includes('_laser_beam.top_level = true') && player.includes('_laser_dot.top_level = true') && player.includes('beam_mat.emission_energy_multiplier = 4.6') && player.includes('var origin: Vector3 = _muzzle_world_pos()') && player.includes('_update_laser_beam()'));
check('attachments explain their effects and inventory lists them', weapons.includes('const ATTACHMENT_DESCS :=') && weapons.includes('"extended_mag": "+50% magazine size"') && weapons.includes('"laser": "-35% spread and a visible beam"') && weapons.includes('static func attachment_desc') && player.includes('Weapons.attachment_desc(aid)') && player.includes('Attached %s to all guns: %s') && hud.includes('var attach_text := "Attachments: "') && hud.includes('Weapons.attachment_name(str(pair[0]))'));
check('non-scope ADS moves the gun lower-right and draws optic framing', player.includes('func _ads_view_offset() -> Vector3:') && player.includes('Vector3(0.33, -0.38, -0.76)') && player.includes('lerpf(1.0, 0.85, ads_t)') && overlay.includes('func _draw_ads_frame(c: Vector2, colour: Color, weapon_id: String) -> void:') && overlay.includes('if weapon_id in ["sniper", "dmr"]:'));
check('compass shows degree ticks, heading pill and decluttered bearings', compass.includes('var _pill: StyleBoxFlat') && compass.includes('func _compass_label(degrees: float)') && compass.includes('marker_list.sort_custom') && compass.includes('used_x') && compass.includes('heading_text'));
check('minimap has terrain layers, forest dots, roads and diamond markers', minimap.includes('func _diamond(pos: Vector2, radius: float) -> PackedVector2Array:') && minimap.includes('_tree_positions') && minimap.includes('draw_polyline(coast_line') && minimap.includes('outer_r - 14.0'));
check('full map adds forest, safe route, view cone, distances and richer legend', mapOverlay.includes('var trees = world.get("_tree_positions")') && mapOverlay.includes('SAFE %dm') && mapOverlay.includes('cone_l') && mapOverlay.includes('"supply drop"') && mapOverlay.includes('_draw_dashed_arc') && mapOverlay.includes('storm.get_status_text'));
check('HUD adds weapon stats, map title, attachment colour and bar ticks', hud.includes('_weapon_stats_label = _make_label') && hud.includes('_map_title_label = _make_label') && hud.includes('DMG %d  |  RPM %d  |  RNG %d m') && hud.includes('for i in range(1, 10):'));
check('main menu profile card covers its text and keeps the banner clear of the title', main.includes('right_panel.offset_left = -338.0') && main.includes('banner_bar.custom_minimum_size = Vector2(0, 5)') && main.includes('_menu_profile_label = Label.new()') && main.includes('_make_label("STORMCREST", 76') && main.includes('Color(0.035, 0.06, 0.13, 0.92)'));
check('demo shell stacks its controls on the right and hides the strip on the map', shell.includes('right: 8px;') && shell.includes('body.sc-map-open #sc-controls') && shell.includes('top: calc(50% + 22px);'));
check('visual polish runtime test exists', fs.existsSync(path.join(SRC, 'tests', 'visual_polish.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-visual-polish.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest visual polish'); process.exit(1); }
console.log('\nPASS: Stormcrest visual polish, HUD, map, compass, ADS and attachments');
