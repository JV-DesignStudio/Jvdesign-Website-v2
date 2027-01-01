#!/usr/bin/env node
// Checks the Stormcrest Battle Royale world pass source and docs.
// Run: node tests/stormcrest-world-update.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8').replace(/\r\n/g, '\n');
const enemy = fs.readFileSync(path.join(SRC, 'scripts', 'enemy.gd'), 'utf8').replace(/\r\n/g, '\n');
const world = fs.readFileSync(path.join(SRC, 'scripts', 'world.gd'), 'utf8').replace(/\r\n/g, '\n');
const storm = fs.readFileSync(path.join(SRC, 'scripts', 'storm.gd'), 'utf8').replace(/\r\n/g, '\n');
const weapons = fs.readFileSync(path.join(SRC, 'scripts', 'weapons.gd'), 'utf8').replace(/\r\n/g, '\n');
const player = fs.readFileSync(path.join(SRC, 'scripts', 'player.gd'), 'utf8').replace(/\r\n/g, '\n');
const icon = fs.readFileSync(path.join(SRC, 'scripts', 'weapon_icon.gd'), 'utf8').replace(/\r\n/g, '\n');
const settings = fs.readFileSync(path.join(SRC, 'scripts', 'settings.gd'), 'utf8').replace(/\r\n/g, '\n');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('spawns use farthest-point spread with no clustered fallback', game.includes('while chosen.size() < count and not start_pool.is_empty()') && game.includes('var best_score := -1.0') && game.includes('const MIN_DROP_FROM_PLAYER := 24.0') && game.includes('_assign_drop_seats') && !game.includes('for min_dist in [26.0, 20.0, 14.0, 9.0, 0.0]'));
check('match supports up to 100 rivals and scales loot', game.includes('const AI_COUNT := 100') && game.includes('bot_target - 30)') && game.includes('"Viper"') && game.includes('"Zulu"'));
check('first storm wait is 120 seconds', storm.includes('{"wait": 120.0, "shrink": 50.0, "radius": 190.0, "dps": 1.0}'));
check('AI searches loot and crates, rests and heals', enemy.includes('func _try_rest_and_heal') && enemy.includes('func _find_nearest_crate') && enemy.includes('"rest":') && enemy.includes('_update_rest_state') && enemy.includes('crate.open(game)') && enemy.includes('loot_scan_timer = 0.5') && enemy.includes('heal_items = 1'));
check('AI calms early fights and retreats to heal', enemy.includes('engage_range *= 0.65') && enemy.includes('retreat_timer = 2.4') && enemy.includes('"heal_at": 0.68'));
check('island adds Ranger Camp, roads, barricades and more spawn points', world.includes('"name": "Ranger Camp"') && world.includes('func _build_ranger_camp') && world.includes('func _build_world_props') && world.includes('for i in 1900:') && world.includes('Vector2(-165, -113)'));
check('new Crestfall DMR has stats, model, icon and sound', weapons.includes('"dmr": {') && weapons.includes('"name": "Crestfall DMR"') && weapons.includes('const WEAPON_IDS := ["pistol", "smg", "ar", "shotgun", "sniper", "dmr", "burst", "lmg", "revolver"]') && player.includes('"dmr":') && player.includes('KEY_6:') && icon.includes('"dmr":') && fs.readFileSync(path.join(SRC, 'scripts', 'sound.gd'), 'utf8').replace(/\r\n/g, '\n').includes('"dmr":'));
check('training and bot lobby expose more players and weapons', settings.includes('"match_bot_count", match_bot_count)), 1, 100') && main.includes('Big Island (40 rivals)') && main.includes('Mega Island (60 rivals)') && main.includes('_bot_count_slider.max_value = 100') && fs.readFileSync(path.join(SRC, 'scripts', 'training.gd'), 'utf8').replace(/\r\n/g, '\n').includes('"sniper", "dmr"'));
check('docs mention the world pass, camp, DMR and 60 rivals', notes.includes('World pass') && /Ranger Camp/.test(notes) && /Crestfall DMR/.test(readme) && /60 rivals/.test(readme) && /Crestfall DMR/.test(startHere) && advance.includes('Crestfall DMR'));
check('world pass tests exist', fs.existsSync(path.join(SRC, 'tests', 'world_pass.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-world-update.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest world pass'); process.exit(1); }
console.log('\nPASS: Stormcrest world pass, spread spawns, AI survival and new DMR');
