#!/usr/bin/env node
// Checks melee, pistol-only spawns, gun recoil/hipfire spread and attachment effects.
// Run: node tests/stormcrest-melee-combat.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const player = fs.readFileSync(path.join(SRC, 'scripts', 'player.gd'), 'utf8').replace(/\r\n/g, '\n');
const enemy = fs.readFileSync(path.join(SRC, 'scripts', 'enemy.gd'), 'utf8').replace(/\r\n/g, '\n');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8').replace(/\r\n/g, '\n');
const weapons = fs.readFileSync(path.join(SRC, 'scripts', 'weapons.gd'), 'utf8').replace(/\r\n/g, '\n');
const lootManager = fs.readFileSync(path.join(SRC, 'scripts', 'loot_manager.gd'), 'utf8').replace(/\r\n/g, '\n');
const touch = fs.readFileSync(path.join(SRC, 'scripts', 'touch_controls.gd'), 'utf8').replace(/\r\n/g, '\n');
const settings = fs.readFileSync(path.join(SRC, 'scripts', 'settings.gd'), 'utf8').replace(/\r\n/g, '\n');
const duel = fs.readFileSync(path.join(SRC, 'scripts', 'duel.gd'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('battle royale always starts unarmed (melee only)',
  player.includes('slots = []') &&
  player.includes('ammo_pool = {"light": 0, "medium": 0, "shells": 0, "heavy": 0}') &&
  !player.includes('Settings.get_loadout()'));
check('melee has keyboard, gamepad and touch bindings',
  settings.includes('"melee": KEY_V') && player.includes('func try_melee() -> bool:') &&
  player.includes('"melee":') && player.includes('try_melee()') && player.includes('JOY_BUTTON_LEFT_STICK') &&
  touch.includes('const MELEE := "melee"') && touch.includes('{"action": MELEE') && touch.includes('player.try_melee()') &&
  hud.includes('V melee') && hud.includes('["V", "Melee (L3)"]') && /V\s+melee/.test(readme));
check('melee does damage with range, cooldown and no ammo use',
  player.includes('_melee_cooldown = 0.55') && player.includes('best_dist := 2.6') &&
  player.includes('best.take_damage(55.0, self, true)') && player.includes('hit_marker.emit()') &&
  player.includes('_melee_swing = 1.0'));
check('guns have stronger outward recoil and hipfire spread',
  player.includes('if not aiming:\n\t\trecoil *= 1.35') && player.includes('recoil *= _attach_mod("recoil_mult")') &&
  player.includes('recoil_pitch += recoil * 0.72 * _rng.randf_range(0.85, 1.15)') && player.includes('Weapons.RECOIL_PATTERNS.get(current_wid') &&
  player.includes('base_spread * (0.32 if aiming else 1.05) * bloom_mult') &&
  duel.includes('_cam_recoil_pitch') && duel.includes('_cam_recoil_yaw') &&
  weapons.includes('"recoil": 0.03') && weapons.includes('"spread": 0.012') && weapons.includes('"recoil_mult": 0.6'));
check('all five attachments exist and have real effects',
  weapons.includes('"muzzle_brake": {"name": "Muzzle Brake"') && weapons.includes('"speed_loader": {"name": "Speed Loader"') &&
  weapons.includes('const ATTACHMENT_IDS := ["extended_mag", "grip", "laser", "muzzle_brake", "speed_loader"]') &&
  lootManager.includes('Weapons.ATTACHMENT_IDS') &&
  player.includes('has_muzzle_brake := false') && player.includes('has_speed_loader := false') &&
  player.includes('attachment_active("muzzle_brake")') && player.includes('_attach_mod("recoil_mult")') &&
  player.includes('attachment_active("speed_loader")') && player.includes('_attach_mod("reload_mult")') &&
  player.includes('Weapons.mag_size_with_attachments(int(def["mag"]), maxi(0, idx), ids)') &&
  weapons.includes('"mag_mult": 1.5') && weapons.includes('"reload_mult": 0.68'));
check('enemy rivals also loot and use all five attachments',
  enemy.includes('has_muzzle_brake := false') && enemy.includes('has_speed_loader := false') &&
  enemy.includes('func _effective_attachment_ids()') && enemy.includes('["muzzle_brake", has_muzzle_brake], ["speed_loader", has_speed_loader]') &&
  enemy.includes('Weapons.attachment_mod(_effective_attachment_ids(), "reload_mult")') &&
  enemy.includes('Weapons.apply_attachment_mods(Weapons.get_def(str(weapon["id"])), _effective_attachment_ids())') &&
  enemy.includes('if attachment_active("muzzle_brake"):'));
check('HUD shows active attachments and new control hints',
  hud.includes('_attachment_label = _make_label') && hud.includes('Attachments: ') &&
  hud.includes('player.attachment_active("muzzle_brake")') && hud.includes('player.attachment_active("speed_loader")') &&
  hud.includes('V melee') && hud.includes('["V", "Melee (L3)"]'));
check('docs describe unarmed start, attachments, recoil and melee',
  /unarmed/i.test(readme.replace(/\s+/g, ' ')) &&
  /Muzzle Brake/.test(readme) && /Speed Loader/.test(readme) && /melee/i.test(readme) &&
  /unarmed/i.test(startHere) && /melee/i.test(startHere) &&
  /Pistol-only|Unarmed start/.test(notes) && /Muzzle Brake/.test(notes) && /melee/i.test(notes) &&
  /melee/i.test(advance) && /attachment/i.test(advance));
check('melee and attachment tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'melee_combat.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-melee-combat.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest melee, attachments and recoil'); process.exit(1); }
console.log('\nPASS: Stormcrest melee, pistol-only spawns, attachments, recoil and hipfire spread');
