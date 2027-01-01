#!/usr/bin/env node
// Checks the Stormcrest input/accessibility settings polish source and docs.
// Run: node tests/stormcrest-ui-polish.js
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const settings = fs.readFileSync(path.join(SRC, 'scripts', 'settings.gd'), 'utf8').replace(/\r\n/g, '\n');
const touch = fs.readFileSync(path.join(SRC, 'scripts', 'touch_controls.gd'), 'utf8').replace(/\r\n/g, '\n');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8').replace(/\r\n/g, '\n');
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

check('settings stores left-handed, compact HUD and HUD size', settings.includes('var left_handed := false') && settings.includes('var compact_hud := false') && settings.includes('var hud_scale := 1.0'));
check('settings saves and loads the new options', settings.includes('config.set_value("controls", "left_handed"') && settings.includes('config.set_value("hud", "compact_hud"') && settings.includes('config.set_value("controls", "hud_scale"') && settings.includes('config.get_value("controls", "left_handed"'));
check('settings exposes a touch layout scale helper', settings.includes('func touch_layout_scale') && settings.includes('if compact_hud'));
check('touch controls mirror the stick and buttons for left-handed mode', touch.includes('func _look_region') && touch.includes('if Settings.left_handed') && touch.includes('Vector2(left + right - p.x, p.y)') && touch.includes('safe.end.x - 110.0 * s'));
check('touch controls use HUD size and compact scaling', touch.includes('Settings.touch_layout_scale()') && touch.includes('var normal: Array[Dictionary]'));
check('pause menu offers left-handed, compact HUD, HUD size and palette options', hud.includes('"Left-handed touch"') && hud.includes('"Compact HUD"') && hud.includes('"Touch HUD size"') && hud.includes('Frame rate cap') && main.includes('Reticle palette'));
check('pause menu explains difficulty and updates live rivals', hud.includes('_difficulty_desc') && hud.includes('Settings.difficulty_label()') && hud.includes('e.reaction_scale') && hud.includes('e.squad_scale'));
check('pause menu separates keyboard, controller and menu hints', hud.includes('_pause_controls_panel') && hud.includes('["WASD", "Move (LS)"]') && hud.includes('["LMB", "Fire (RT)"]') && hud.includes('["V", "Melee (L3)"]') && hud.includes('["D-PAD", "Menus move focus"]'));
check('HUD joypad focus moves, activates and goes back', hud.includes('func _joy_focus_step') && hud.includes('func _joy_activate_focus') && hud.includes('JOY_BUTTON_B') && hud.includes('JOY_BUTTON_A') && hud.includes('JOY_AXIS_LEFT_Y'));
check('main menu joypad focus moves, activates and goes back', main.includes('func _menu_focus_step') && main.includes('func _menu_activate_focus') && main.includes('func _handle_back') && main.includes('func _ensure_focusable') && main.includes('JOY_BUTTON_DPAD_'));
check('main settings adds left-handed, compact HUD and HUD size controls', main.includes('"Left-handed touch"') && main.includes('"Compact HUD"') && main.includes('"Touch HUD size"') && main.includes('_on_left_handed_toggled') && main.includes('_on_compact_hud_toggled'));
check('main settings explains difficulty', main.includes('_difficulty_desc') && main.includes('Settings.difficulty_label()'));
check('README explains new touch, HUD and gamepad menu options', /Left-handed touch/.test(readme) && /Compact/.test(readme) && /D-pad/.test(readme));
check('START_HERE explains new settings and gamepad menu focus', /left-handed/.test(startHere) && /D-pad/.test(startHere) && /compact HUD/.test(startHere));
check('NOTES documents the polish and tests', notes.includes('Input, accessibility and settings polish') && notes.includes('tests/ui_polish.gd') && notes.includes('tests/stormcrest-ui-polish.js'));
check('advance workshop settings addon describes the new options', advance.includes('left-handed touch layout') && advance.includes('Compact HUD') && advance.includes('D-pad or left stick'));
check('colour-blind reticle palette map still has all four palettes', settings.includes('RETICLE_PALETTES := ["default", "red_green_safe", "blue_yellow_safe", "high_contrast"]') && settings.includes('"red_green_safe": {') && settings.includes('"blue_yellow_safe": {') && settings.includes('"high_contrast": {'));

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest UI polish');
  process.exit(1);
}
console.log('\nPASS: Stormcrest UI polish settings, touch layout, gamepad focus and docs');
