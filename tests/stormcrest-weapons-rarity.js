#!/usr/bin/env node
// Checks meaningful weapon tiers, AI weapon pickup, headshot rewards and the
// recoil / hipfire / zoom gun-feel pass.
// Run: node tests/stormcrest-weapons-rarity.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const weapons = fs.readFileSync(path.join(SRC, 'scripts', 'weapons.gd'), 'utf8').replace(/\r\n/g, '\n');
const player = fs.readFileSync(path.join(SRC, 'scripts', 'player.gd'), 'utf8').replace(/\r\n/g, '\n');
const enemy = fs.readFileSync(path.join(SRC, 'scripts', 'enemy.gd'), 'utf8').replace(/\r\n/g, '\n');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8').replace(/\r\n/g, '\n');
const hud = fs.readFileSync(path.join(SRC, 'scripts', 'hud.gd'), 'utf8').replace(/\r\n/g, '\n');
const loot = fs.readFileSync(path.join(SRC, 'scripts', 'loot.gd'), 'utf8').replace(/\r\n/g, '\n');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8').replace(/\r\n/g, '\n');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8').replace(/\r\n/g, '\n');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8').replace(/\r\n/g, '\n');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

check('tiers have real perks: damage, magazine, recoil, spread, reload, headshot and perk name',
  weapons.includes('"mag_mult": 1.08') && weapons.includes('"mag_mult": 1.18') && weapons.includes('"mag_mult": 1.32') && weapons.includes('"mag_mult": 1.5') &&
  weapons.includes('"recoil_mult": 0.7') && weapons.includes('"spread_mult": 0.72') && weapons.includes('"reload_mult": 0.78') && weapons.includes('"head_mult": 1.35') &&
  weapons.includes('"perk": "High Caliber"') && weapons.includes('"perk": "Mythic"') &&
  weapons.includes('const BASE_HEADSHOT_MULT := 2.0') &&
  weapons.includes('static func headshot_multiplier(rarity_index: int) -> float:') &&
  weapons.includes('static func mag_size(base_mag: int, rarity_index: int, extended_mag: bool = false) -> int:'));
check('power score values tier perks so AI upgrades to better tiers',
  weapons.includes('var mag_bonus := 1.0 + (float(rar.get("mag_mult", 1.0)) - 1.0) * 0.35') &&
  weapons.includes('var control_bonus := 1.0 + (1.0 - float(rar.get("recoil_mult", 1.0))) * 0.35') &&
  weapons.includes('var head_bonus := 1.0 + (float(rar.get("head_mult", 1.0)) - 1.0) * 0.5') &&
  weapons.includes('return dps * float(rar["mult"]) * mag_bonus * control_bonus * head_bonus') &&
  enemy.includes('func _weapon_value(wid: String, rarity_idx: int) -> float:') &&
  enemy.includes('+ float(rarity_idx) * 0.8') &&
  enemy.includes('if new_score > old_score + 0.3:'));
check('rivals pick up weapons, upgrade same-gun tiers and loot dropped guns',
  enemy.includes('func _consume_loot(loot) -> void:') &&
  enemy.includes('weapon = {"id": loot.weapon_id, "rarity": loot.rarity') &&
  enemy.includes('_burst_remaining = 0') && enemy.includes('_burst_pause = 0.0') &&
  enemy.includes('return Weapons.mag_size_with_attachments(base, int(weapon.get("rarity", 0)), _effective_attachment_ids())') &&
  game.includes('loot_manager.spawn_gear_box(enemy.global_position, payload)') &&
  game.includes('"kind": "weapon", "weapon_id": drop_wid, "rarity": drop_rarity'));
check('player guns use tier stats, hipfire bloom, recoil patterns and reload perks',
  player.includes('func _mag_size(def: Dictionary, rarity_idx: int = -1, attachments_override = null) -> int:') &&
  player.includes('return Weapons.mag_size_with_attachments(int(def["mag"]), maxi(0, idx), ids)') &&
  player.includes('var entry := {"id": wid, "rarity": rarity, "mag": Weapons.mag_size(int(def["mag"]), rarity), "attachments": []}') &&
  player.includes('var recoil: float = float(def["recoil"]) * float(rar.get("recoil_mult", 1.0))') &&
  player.includes('if not aiming:\n\t\trecoil *= 1.35') && player.includes('recoil *= 0.8') &&
  player.includes('var pattern_yaw: float = float(pattern[(shots_fired - 1) % pattern.size()]) + _rng.randf_range(-0.12, 0.12)') &&
  player.includes('base_spread * (0.32 if aiming else 1.05) * bloom_mult') &&
  player.includes('spread *= float(rar.get("spread_mult", 1.0))') &&
  player.includes('spread *= 0.28') && player.includes('spread *= 1.65') &&
  player.includes('var reload_time: float = float(def["reload"]) * float(rar.get("reload_mult", 1.0))'));
check('headshots hit harder by tier and stagger rivals for real feedback',
  player.includes('zone_mult = Weapons.headshot_multiplier(int(weapon["rarity"]))') &&
  player.includes('collider.take_damage(dmg, self, true, headshot)') &&
  enemy.includes('func take_damage(amount: float, source = null, from_player: bool = false, was_headshot: bool = false) -> void:') &&
  enemy.includes('_hit_flash = 0.24 if was_headshot else 0.18') &&
  enemy.includes('_flinch = 0.48 if was_headshot else 0.25') &&
  enemy.includes('_burst_pause = maxf(_burst_pause, 0.2)') &&
  game.includes('headshot_kill = player.last_hit_headshot') &&
  game.includes('hud.add_kill_event(killer_text, killer_col, ename, col, weapon_label, headshot_kill)') &&
  player.includes('Profile.record_event("headshots", 1.0)'));
check('tiers change rival accuracy, reload, beam size and HUD perk label',
  enemy.includes('chance = minf(1.0, chance * (1.0 + (1.0 - float(rar.get("spread_mult", 1.0))) * 0.5))') &&
  enemy.includes('float(rar.get("reload_mult", 1.0))') &&
  loot.includes('var tier_scale := 1.0 + float(rarity) * 0.1') &&
  loot.includes('beam.height = 5.0 + float(rarity) * 1.15') &&
  hud.includes('var rarity_perk := "Find a gun" if not armed else str(Weapons.rarity(rarity_idx).get("perk", ""))') &&
  hud.includes('_weapon_label.text = "%s  [%s]  %s" % [player.get_display_name(), mode_text, rarity_perk]'));
check('docs explain meaningful tiers, AI weapon pickup, headshots and gun feel',
  /Weapon tiers, headshots and gun feel/i.test(readme) && /Mythic/.test(readme) && /headshot/i.test(readme) && /recoil/i.test(readme) &&
  /tier/i.test(startHere) && /headshot/i.test(startHere) && /pick up/i.test(startHere) &&
  /Weapon tiers, headshots and gun feel/.test(notes) && /weapons_rarity\.gd/.test(notes) &&
  /Mythic/.test(advance) && /headshot/i.test(advance) && /hipfire/i.test(advance));
check('rarity and gun feel tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'weapons_rarity.gd')) &&
  fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-weapons-rarity.js')));

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest weapon tiers and headshots');
  process.exit(1);
}
console.log('\nPASS: Stormcrest weapon tiers, AI weapon pickup, headshots and gun feel');
