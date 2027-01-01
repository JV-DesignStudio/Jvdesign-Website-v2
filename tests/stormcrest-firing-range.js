#!/usr/bin/env node
// Checks the Firing Range still bot source, docs and menu wiring.
// Run: node tests/stormcrest-firing-range.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const training = fs.readFileSync(path.join(SRC, 'scripts', 'training.gd'), 'utf8').replace(/\r\n/g, '\n');
const bot = fs.readFileSync(path.join(SRC, 'scripts', 'still_bot.gd'), 'utf8').replace(/\r\n/g, '\n');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('firing range spawns a still bot straight ahead of the player',
  training.includes('const STILL_BOT_SCRIPT = preload("res://scripts/still_bot.gd")') &&
  training.includes('still_bot = STILL_BOT_SCRIPT.new()') &&
  training.includes('still_bot.position = Vector3(0.0, 0.0, -14.0)') &&
  training.includes('var still_bot') && training.includes('targets.append(still_bot)'));
check('firing range keeps four distance targets in side lanes',
  training.includes('[-7.0, -4.6, "10 m target"') && training.includes('[-22.0, -5.5, "25 m target"') &&
  training.includes('[-47.0, 5.0, "50 m target"') && training.includes('"Moving target"'));
check('firing range is just the player and targets, with no fighter AI',
  !training.includes('enemy.tscn') && !bot.includes('NavigationAgent3D') && !bot.includes('func _shoot_at') &&
  !bot.includes('move_target') && bot.includes('extends StaticBody3D'));
check('still bot is a stationary humanoid target with head and body hitboxes',
  bot.includes('add_to_group("enemy")') && bot.includes('CapsuleShape3D.new()') && bot.includes('capsule.height = 1.8') &&
  bot.includes('func take_damage') && bot.includes('func update_label') && bot.includes('func reset_target') &&
  bot.includes('STILL BOT  %d HP') && bot.includes('STILL BOT  DOWN') && bot.includes('_respawn = 1.4') &&
  !bot.includes('position.x ='));
check('firing range labels, HUD, reset and tracer call match the still bot',
  training.includes('FIRING RANGE') && training.includes('STILL BOT') && training.includes('"Still bot: %d HP"') &&
  training.includes('func spawn_tracer(from: Vector3, to: Vector3, _enemy_shot: bool = false, _weapon_id: String = "")') &&
  training.includes('for target in targets:\n\t\ttarget.reset_target()'));
check('main menu opens the Firing Range', main.includes('_make_simple_mode_button("Firing Range"') && main.includes('_on_target_range') && main.includes('func _on_target_range'));
check('docs explain the still bot and the firing range',
  /STILL BOT/i.test(readme) && /Firing Range/i.test(readme) && /still bot/i.test(startHere) &&
  /Firing Range still bot/.test(notes) && /STILL BOT/i.test(advance) && /Firing Range/i.test(advance));
check('firing range tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'firing_range.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-firing-range.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest firing range'); process.exit(1); }
console.log('\nPASS: Stormcrest Firing Range still bot');
