#!/usr/bin/env node
// Checks the updated controls across keyboard, gamepad, touch, duels and training.
// Run: node tests/stormcrest-controls.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const settings = fs.readFileSync(path.join(SRC, 'scripts', 'settings.gd'), 'utf8').replace(/\r\n/g, '\n');
const player = fs.readFileSync(path.join(SRC, 'scripts', 'player.gd'), 'utf8').replace(/\r\n/g, '\n');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8').replace(/\r\n/g, '\n');
const main = fs.readFileSync(path.join(SRC, 'scripts', 'main.gd'), 'utf8').replace(/\r\n/g, '\n');
const training = fs.readFileSync(path.join(SRC, 'scripts', 'training.gd'), 'utf8').replace(/\r\n/g, '\n');
const duel = fs.readFileSync(path.join(SRC, 'scripts', 'duel.gd'), 'utf8').replace(/\r\n/g, '\n');
const touch = fs.readFileSync(path.join(SRC, 'scripts', 'touch_controls.gd'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const stage2 = fs.readFileSync(path.join(ROOT, 'workshops', 'stormcrest-royale-stage-2.html'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('settings centralises all control help strings',
  settings.includes('const CONTROL_HELP_KEYBOARD :=') && settings.includes('const CONTROL_HELP_GAMEPAD :=') &&
  settings.includes('const CONTROL_HELP_TOUCH :=') && settings.includes('const CONTROL_HELP_DUEL :=') &&
  settings.includes('const CONTROL_HELP_TRAINING :=') && settings.includes('Q swap') && settings.includes('Ctrl / C crouch'));
check('settings stores rebindable keys and helpers',
  settings.includes('const DEFAULT_KEYBINDS := {') && settings.includes('func get_key(action: String) -> int:') &&
  settings.includes('func set_key(action: String, keycode: int) -> void:') && settings.includes('func reset_keybinds() -> void:') &&
  settings.includes('func key_name(action: String) -> String:') && settings.includes('func action_for_key(keycode: int) -> String:') &&
  settings.includes('config.set_value("input", "keybinds", keybinds)'));
check('player uses rebindable actions plus Q swap and C crouch/slide',
  player.includes('var action := Settings.action_for_key(key.physical_keycode)') &&
  player.includes('Settings.get_key("crouch")') && player.includes('Settings.get_key("sprint")') &&
  player.includes('Input.is_physical_key_pressed(KEY_C)') && player.includes('KEY_UP'));
check('main Settings has the Key bindings editor',
  main.includes('func _add_keybind_rows') && main.includes('_on_keybind_pressed') && main.includes('_on_keybinds_reset') &&
  main.includes('_refresh_keybind_buttons') && main.includes('func _input(event: InputEvent)') &&
  main.includes('Settings.set_key(_rebind_action, int(key.physical_keycode))'));
check('HUD briefing, pause and gamepad map/pause controls are updated',
  hud.includes('1-3 / wheel weapons') && hud.includes('C crouch/slide') &&
  hud.includes('["M", "Map (D-pad >)"]') && hud.includes('["ESC", "Pause (Start)"]') &&
  hud.includes('Gamepad & touch controls supported') &&
  hud.includes('JOY_BUTTON_DPAD_RIGHT') && hud.includes('JOY_BUTTON_START') && hud.includes('Settings.get_key("map")'));
check('main How to Play lists keyboard, gamepad and touch controls',
  main.includes('Q  swap weapon') && main.includes('M  island map') && main.includes('Settings.CONTROL_HELP_GAMEPAD') &&
  main.includes('Settings.CONTROL_HELP_TOUCH') && main.includes('1 - 6  switch weapon'));
check('Firing Range has touch controls and gamepad pause',
  training.includes('const TOUCH_SCRIPT = preload("res://scripts/touch_controls.gd")') &&
  training.includes('touch_controls = TOUCH_SCRIPT.new()') && training.includes('touch_controls.configure(self)') &&
  training.includes('func toggle_pause() -> void:') && training.includes('JOY_BUTTON_START') &&
  training.includes('Touch + gamepad ready'));
check('Duel Arena updates its help text and supports gamepad movement, look and fire',
  duel.includes('Settings.CONTROL_HELP_DUEL') && duel.includes('Input.get_connected_joypads()') &&
  duel.includes('JOY_AXIS_TRIGGER_RIGHT') && duel.includes('JOY_AXIS_RIGHT_X') && duel.includes('JOY_AXIS_LEFT_X'));
check('touch controls mention the map button', touch.includes('crouch/slide, map'));
check('docs and workshop cover the updated controls',
  /Q\s+quick swap/.test(readme) && /D-pad right opens the map/.test(readme) && /Key bindings/.test(readme) &&
  /Ctrl or C/.test(startHere) && /rebindable keys/.test(startHere) &&
  /Controls everywhere/.test(notes) && /DEFAULT_KEYBINDS/.test(notes) && /rebindable controls/.test(stage2) &&
  /Character \/ Loadout, controls and player UI/.test(advance) && /Key bindings/.test(advance));
check('outfit palettes unlock through progression',
  settings.includes('func is_look_palette_unlocked(id: String) -> bool:') &&
  settings.includes('func active_look_palette() -> String:') && settings.includes('"requirement": "Level 2"') &&
  settings.includes('"requirement": "2 daily contracts"') && main.includes('Settings.is_look_palette_unlocked(pid)'));
check('controls tests exist', fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-controls.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest controls'); process.exit(1); }
console.log('\nPASS: Stormcrest controls across keyboard, gamepad, touch, duels and training');
