#!/usr/bin/env node
// Checks rival AI looting, weapons, movement and item use.
// Run: node tests/stormcrest-ai-loot-movement.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const enemy = fs.readFileSync(path.join(SRC, 'scripts', 'enemy.gd'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const stage4 = fs.readFileSync(path.join(ROOT, 'workshops', 'stormcrest-royale-stage-4.html'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
check('rivals start unarmed and look for upgrades',
  enemy.includes('weapon = {"id": "", "rarity": 0, "attachments": []}') &&
  enemy.includes('func _find_best_loot(max_dist: float) -> Node3D:') &&
  enemy.includes('func _weapon_value(wid: String, rarity_idx: int) -> float:') &&
  enemy.includes('var loot = _find_best_loot(search_radius)') &&
  enemy.includes('loot_state_timer = clampf(global_position.distance_to(loot.global_position)'));
check('rivals actually pick up and use better weapons',
  enemy.includes('var new_score := _weapon_value(str(loot.weapon_id), int(loot.rarity))') &&
  enemy.includes('if new_score > old_score + 0.3:') && enemy.includes('ammo_in_mag = _mag_size()') &&
  enemy.includes('_update_weapon_visual()'));
check('rivals pick up and apply all attachments',
  enemy.includes('"attachment":') && enemy.includes('func attachment_active(aid: String) -> bool:') &&
  enemy.includes('func _effective_attachment_ids() -> Array:') &&
  enemy.includes('Weapons.mag_size_with_attachments(base, int(weapon.get("rarity", 0)), _effective_attachment_ids())') &&
  enemy.includes('Weapons.attachment_mod(_effective_attachment_ids(), "reload_mult")') &&
  enemy.includes('Weapons.apply_attachment_mods(Weapons.get_def(str(weapon["id"])), _effective_attachment_ids())') &&
  enemy.includes('func _mag_size() -> int:') && enemy.includes('if attachment_active("muzzle_brake"):'));
check('rivals pick up and use healing and shield items',
  enemy.includes('"health", "bandage":') && enemy.includes('"shield":') &&
  enemy.includes('var need_heal: bool = hp < 68.0 or heal_items <= 0') &&
  enemy.includes('var need_shield: bool = shield_val < 45.0 or shield_items <= 0') &&
  enemy.includes('hp = minf(100.0, hp + float(loot.amount))') && enemy.includes('shield_val = minf(100.0, shield_val + float(loot.amount))'));
check('rivals use sprinting, crouching, jumping, sliding and vaulting',
  enemy.includes('func try_jump() -> bool:') && enemy.includes('func try_slide(dir: Vector3 = Vector3.ZERO) -> bool:') &&
  enemy.includes('func try_vault() -> bool:') && enemy.includes('sprinting = not crouching and not sliding and (state == "storm" or state == "retreat" or travel > 10.0)') &&
  enemy.includes('crouching = state == "rest" or (state == "combat" and cover_timer > 0.0 and reload_timer > 0.0)') &&
  enemy.includes('if _stuck_timer > 0.22 and jump_cooldown <= 0.0:') && enemy.includes('if _stuck_timer > 0.45 and not _vault_active:') &&
  enemy.includes('if is_on_floor() and slide_cooldown <= 0.0:') && enemy.includes('try_slide(dir)'));
check('docs and workshop describe rival looting and movement',
  /Rivals start unarmed/.test(readme) && /Rival looting/.test(notes) &&
  stage4.includes('Rivals now start unarmed') && stage4.includes('func try_slide') &&
  advance.includes('Rivals loot weapons, move and use items') && advance.includes('func _weapon_value'));
check('ai loot movement tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'ai_loot_movement.gd')) && fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-ai-loot-movement.js')));
if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest AI loot movement'); process.exit(1); }
console.log('\nPASS: Stormcrest rival looting, movement and item use');
