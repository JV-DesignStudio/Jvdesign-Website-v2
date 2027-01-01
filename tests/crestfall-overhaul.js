#!/usr/bin/env node
// Checks the Crestfall Royale 1.3.1 overhaul: rename, simplified main menu,
// HUD/bag redesign, customisation, crosshair options, models, moor ground,
// grenades, ammo/health auto-pickup and the crate loot screen.
// Run: node tests/crestfall-overhaul.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const WORKSPACE = path.resolve(ROOT, '..');
const SRC = path.join(WORKSPACE, 'stormcrest-royale');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const main = read('scripts/main.gd');
const settings = read('scripts/settings.gd');
const profile = read('scripts/profile.gd');
const hud = read('scripts/hud.gd');
const player = read('scripts/player.gd');
const game = read('scripts/game.gd');
const overlay = read('scripts/overlay.gd');
const world = read('scripts/world.gd');
const enemy = read('scripts/enemy.gd');
const lootManager = read('scripts/loot_manager.gd');
const lootCrate = read('scripts/loot_crate.gd');
const gearBox = read('scripts/gear_box.gd');
const grenade = read('scripts/grenade.gd');
const project = read('project.godot');
const readme = read('README.txt');
const notes = read('NOTES.md');
const startHere = read('START_HERE.md');
const changelog = read('CHANGELOG.md');

check('game renamed to Crestfall Royale and version 1.12.1',
  project.includes('config/name="Crestfall Royale"') && project.includes('config/version="1.12.1"') &&
  read('VERSION').trim() === '1.12.1' && main.includes('_make_label("CRESTFALL ROYALE", 54') &&
  hud.includes('_make_label("CRESTFALL ROYALE", 34') && /Crestfall Royale/.test(readme) && /Crestfall Royale/.test(startHere) &&
  changelog.includes('## 1.3.1') && changelog.includes('## 1.3.2') && changelog.includes('## 1.6.0') && changelog.includes('## 1.12.1'));

check('main menu is simplified with a MORE MODES panel',
  main.includes('func _build_modes_menu()') && main.includes('MORE MODES  +') &&
  main.includes('_make_simple_mode_button("Quick Match"') && main.includes('_make_simple_mode_button("Online Lobby"') &&
  main.includes('_on_modes_button') && main.includes('if _modes_layer:') && main.includes('_make_simple_mode_button("Firing Range"'));

check('character customiser adds suit and trim colours',
  settings.includes('const CUSTOM_COLORS :=') && settings.split('CUSTOM_COLORS :=')[1].split(']')[0].split('"name":').length - 1 >= 12 &&
  settings.includes('var custom_body_color := Color') && settings.includes('var custom_accent_color := Color') &&
  settings.includes('if applied_look == "custom":') && main.includes('_make_color_swatch') &&
  main.includes('_on_custom_body_selected') && main.includes('_on_custom_accent_selected') &&
  main.includes('_char_body_buttons') && main.includes('_char_accent_buttons'));

check('more banners and easier customisation unlocks',
  profile.includes('"aurora"') && profile.includes('"sunset"') && profile.includes('"ocean"') &&
  profile.includes('func is_banner_unlocked(id: String) -> bool:\n\treturn BANNERS.has(id)') &&
  settings.includes('func is_character_unlocked(index: int) -> bool:\n\tif index < 0 or index >= CHARACTERS.size():\n\t\treturn false\n\treturn true'));

check('crosshair settings add thickness, gap, opacity, outline, dot and styles',
  settings.includes('var crosshair_thickness := 1.0') && settings.includes('var crosshair_gap := 1.0') &&
  settings.includes('var crosshair_outline := true') && settings.includes('var crosshair_dot := true') &&
  settings.includes('var crosshair_opacity := 1.0') && settings.includes('"t_shape"') && settings.includes('"brackets"') &&
  overlay.includes('Settings.crosshair_thickness') && overlay.includes('Settings.crosshair_gap') &&
  overlay.includes('Settings.crosshair_opacity') && overlay.includes('Settings.crosshair_outline') && overlay.includes('Settings.crosshair_dot') &&
  main.includes('"Crosshair thickness"') && main.includes('"Crosshair gap"') && main.includes('"Crosshair opacity"') &&
  main.includes('_on_crosshair_outline_toggled') && main.includes('_on_crosshair_dot_toggled'));

check('HUD and backpack redesign with nearby loot Take All',
  hud.includes('func open_loot_screen(pos: Vector3) -> void:') && hud.includes('func _nearby_loot() -> Array:') &&
  hud.includes('func _on_inventory_take_loot(loot) -> void:') && hud.includes('func _on_inventory_take_all() -> void:') &&
  hud.includes('_inventory_take_all_button') && hud.includes('NEARBY LOOT') && hud.includes('TAKE ALL') &&
  hud.includes('_inventory_grenade_button') && hud.includes('_inventory_capacity_label.text = "PACK  %d / %d  %s"') &&
  game.includes('hud.open_loot_screen(crate_pos)') && lootCrate.includes('var rolls := 2') &&
  gearBox.includes('func open(game_ref, _opener = null) -> bool:'));

check('ammo and health pickups are plentiful and auto-collected',
  lootManager.includes('const AMMO_AMOUNTS := {"light": 48, "medium": 40, "shells": 10, "heavy": 8}') &&
  lootManager.includes('elif kind_roll < 0.61:') &&
  player.includes('return medkits < 2') && player.includes('return bandages < 5') && player.includes('return shield_items < 3') && !player.includes('return medkits < 2 and backpack_used()') &&
  game.includes('loot.kind in ["ammo", "health", "bandage", "shield"]'));

check('grenades throw and hit harder',
  player.includes('_grenade_cooldown = 0.55') && player.includes('dir * 24.0 + carry') &&
  grenade.includes('var fuse := 1.9') && grenade.includes('var radius := 9.5') &&
  game.includes('var max_damage := 120.0') && game.includes('var blast_radius := 9.5'));

check('settings jargon removed from world: heather, boulders and warm moor ground',
  world.includes('Warm highland moor') && world.includes('Faceted heather') && world.includes('Low-poly boulders') &&
  !world.includes('bush_mesh := SphereMesh.new()') && world.includes('decor_rng'));

check('better rival and first-person arm models',
  enemy.includes('# Extra model detail: rig straps, pouches, radio, holster, soles and visor.') &&
  enemy.includes('_part(Vector3(0.26, 0.1, 0.07), dark') &&
  player.includes('# Extra glove knuckles, wrist comms and forearm strap shaping.') &&
  player.includes('Color(0.4, 0.92, 1.0), Vector3(0.25, -0.155, 0.22)'));

check('docs and runtime test cover the overhaul',
  notes.includes('Release 1.6.0') && notes.includes('Release 1.3.2') && notes.includes('Release 1.3.1') && /Crestfall Royale/.test(notes) &&
  /Crestfall Royale/.test(readme) && startHere.includes('Version 1.6.0') && startHere.includes('Version 1.3.2') && startHere.includes('Version 1.3.1') &&
  fs.existsSync(path.join(SRC, 'tests', 'crestfall_overhaul.gd')));

const demo = path.join(ROOT, 'workshops', 'demos', 'stormcrest-royale', 'index.html');
check('browser demo shell is branded Crestfall Royale and built',
  fs.existsSync(demo) && /<title>Crestfall Royale/.test(fs.readFileSync(demo, 'utf8').replace(/\r\n/g, '\n')) &&
  /Crestfall Royale requires JavaScript/.test(fs.readFileSync(demo, 'utf8').replace(/\r\n/g, '\n')) &&
  fs.statSync(path.join(ROOT, 'workshops', 'demos', 'stormcrest-royale', 'index.pck')).size > 200000);

const gamePage = fs.readFileSync(path.join(ROOT, 'workshops', 'stormcrest-royale-game.html'), 'utf8').replace(/\r\n/g, '\n');
check('website game page uses the new name and version',
  /Crestfall Royale/.test(gamePage) && !/Stormcrest Royale/.test(gamePage) && gamePage.includes('Version 1.6.0') && gamePage.includes('MORE MODES'));

if (failures) { console.log('\n' + failures + ' FAILED for Crestfall Royale overhaul'); process.exit(1); }
console.log('\nPASS: Crestfall Royale 1.3.1 UI, menu, customisation, models and loot overhaul');
