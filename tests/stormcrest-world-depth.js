#!/usr/bin/env node
// Checks the Stormcrest island depth and gun feel update source and docs.
// Run: node tests/stormcrest-world-depth.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const world = fs.readFileSync(path.join(SRC, 'scripts', 'world.gd'), 'utf8').replace(/\r\n/g, '\n');
const weapons = fs.readFileSync(path.join(SRC, 'scripts', 'weapons.gd'), 'utf8').replace(/\r\n/g, '\n');
const player = fs.readFileSync(path.join(SRC, 'scripts', 'player.gd'), 'utf8').replace(/\r\n/g, '\n');
const loot = fs.readFileSync(path.join(SRC, 'scripts', 'loot.gd'), 'utf8').replace(/\r\n/g, '\n');
const lootManager = fs.readFileSync(path.join(SRC, 'scripts', 'loot_manager.gd'), 'utf8').replace(/\r\n/g, '\n');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8').replace(/\r\n/g, '\n');
const sound = fs.readFileSync(path.join(SRC, 'scripts', 'sound.gd'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('weather presets change sky, sun, fog and ambient', world.includes('const WEATHER_ORDER := ["clear", "golden", "misty", "stormy"]') && world.includes('const WEATHER_PRESETS :=') && world.includes('func _apply_weather') && world.includes('_base_fog_density = float(preset["fog_density"])') && world.includes('env.fog_density = _base_fog_density / clampf(Settings.view_distance, 0.6, 1.5)'));
check('weather adds particles, lightning and looping ambience', world.includes('func _setup_weather_particles') && world.includes('_weather_kind = "rain"') && world.includes('_lightning_flash') && world.includes('set_weather_ambience') && fs.existsSync(path.join(SRC, 'assets', 'audio', 'rain_loop.wav')) && fs.existsSync(path.join(SRC, 'assets', 'audio', 'wind_loop.wav')) && fs.readFileSync(path.join(SRC, 'scripts', 'sound.gd'), 'utf8').replace(/\r\n/g, '\n').includes('func set_weather_ambience'));
check('lake bridge, pier and themed POI props are built', world.includes('func _build_lake_bridge') && world.includes('func _build_poi_themes') && world.includes('func _poi_base') && world.includes('func get_theme_prop_count') && world.includes('Ranger Camp'));
check('houses gained interior shelf and bed details', world.includes('Color(0.56, 0.62, 0.72), false') && world.includes('Color(0.9, 0.88, 0.8), false'));
check('attachments exist as loot and player pickups', weapons.includes('const ATTACHMENTS :=') && weapons.includes('static func attachment_name') && lootManager.includes('"kind": "attachment"') && player.includes('"attachment":') && loot.includes('"attachment":'));
check('attachments change magazine, recoil and spread', player.includes('func _mag_size') && player.includes('attachment_active("extended_mag")') && player.includes('recoil *= _attach_mod("recoil_mult")') && player.includes('_attach_mod("bloom_mult")') && player.includes('attachment_active("laser")') && weapons.includes('"spread_mult": 0.65'));
check('gun feel has per-weapon tracers, muzzle flash and pitch', game.includes('weapon_id: String = ""') && game.includes('_tracer_weapon_mats') && player.includes('_muzzle_flash.scale = Vector3.ONE * fsize') && sound.includes('pitch = 0.82'));
check('DMR has ground model, scope fov, viewmodel and loot', loot.includes('"dmr":') && player.includes('DMR_SCOPE_FOVS') && player.includes('"dmr":') && player.includes('in ["sniper", "dmr"]'));
check('attachments add visible viewmodel parts', player.includes('if attachment_active("grip"):') && player.includes('if attachment_active("laser"):') && player.includes('if attachment_active("extended_mag") and _vm_mag:') && player.includes('_vm_mag.scale.y *= 1.35'));
check('docs describe weather, bridge, themes and gun attachments', notes.includes('Island depth and gun feel') && /weather/i.test(readme) && /attachment/i.test(startHere) && advance.includes('weather presets') && advance.includes('Extended Mag') && /particles|rain/i.test(notes));
check('world depth tests exist', fs.existsSync(path.join(SRC, 'tests', 'world_depth.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-world-depth.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest world depth'); process.exit(1); }
console.log('\nPASS: Stormcrest island depth, weather, POI themes and gun feel');
