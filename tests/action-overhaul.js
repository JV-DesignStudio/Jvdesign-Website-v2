#!/usr/bin/env node
// Checks the Crestfall Royale 1.3.1 control/audio/animation/backpack pass.
// Run: node tests/action-overhaul.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const hud = read('scripts/hud.gd');
const player = read('scripts/player.gd');
const game = read('scripts/game.gd');
const enemy = read('scripts/enemy.gd');
const sound = read('scripts/sound.gd');
const overlay = read('scripts/overlay.gd');
const world = read('scripts/world.gd');
const lootManager = read('scripts/loot_manager.gd');
const main = read('scripts/main.gd');
const settings = read('scripts/settings.gd');
const profile = read('scripts/profile.gd');
const readme = read('README.txt');
const notes = read('NOTES.md');
const changelog = read('CHANGELOG.md');
const project = read('project.godot');

check('controls use compact badges and a Controls toggle',
  hud.includes('_pause_controls_button') && hud.includes('_pause_controls_panel') &&
  hud.includes('func _on_pause_controls_toggled()') && hud.includes('func _control_chip(keys: String, desc: String)') &&
  hud.includes('func _key_badge(keys: String)') && hud.includes('CONTROLS  ') &&
  !hud.includes('var keys_kb := _make_label') && !hud.includes('var keys_pad := _make_label'));

check('HUD weapon rarity, attachment and fire-mode chips',
  hud.includes('_rarity_chip_label') && hud.includes('_attachment_chips') && hud.includes('_fire_mode_chip') &&
  hud.includes('var short := {"extended_mag": "M"') && hud.includes('_rarity_chip_panel.add_theme_stylebox_override'));

check('damage direction arcs and layered short vignette',
  overlay.includes('var damage_dirs: Array = []') && overlay.includes('func add_damage_direction(world_source: Vector3)') &&
  overlay.includes('func _draw_hit_direction(') && overlay.includes('draw_colored_polygon(PackedVector2Array([tip') &&
  overlay.includes('for band in 3:') && hud.includes('overlay.add_damage_direction(player.last_hit_from.global_position)') &&
  player.includes('last_damage_taken = amount'));

check('NEW pulse on unlocked cosmetics and skins',
  settings.includes('func is_look_new(') && settings.includes('func is_hat_new(') &&
  profile.includes('func is_banner_new(') && profile.includes('func is_skin_new(') &&
  main.includes('_new_pulse_buttons') && main.includes('NEW') && main.includes('Settings.mark_look_seen') &&
  main.includes('_char_new_label'));

check('mantle, ledge grab and prompt',
  player.includes('func _find_mantle_target() -> Vector3:') && player.includes('func try_mantle() -> bool:') &&
  player.includes('mantle_ready') && player.includes('has_mantle_prompt') && game.includes('SPACE  Vault / Mantle'));

check('grenade ghost arc and cook timer',
  player.includes('func _build_grenade_arc()') && player.includes('func _update_grenade_arc()') &&
  player.includes('func start_grenade_cook()') && player.includes('func release_grenade_throw()') &&
  player.includes('func throw_grenade(cook_time: float = 0.0)') && player.includes('live.fuse = maxf(0.15') &&
  player.includes('elif key.physical_keycode == KEY_4:\n\t\t\tstart_grenade_cook()'));

check('weapon swap arm animation and faster reload cancel',
  player.includes('func cancel_reload() -> bool:') && player.includes('get_reload_progress() < 0.15') &&
  player.includes('if reloading:\n\t\tcancel_reload()') && player.includes('_vm_arms.rotation = Vector3(0.24 * reload_arm'));

check('early ammo by first crate and bots avoid the same crate cluster',
  lootManager.includes('Starter ammo beside the first supply crate matches the Pepper Pistol') &&
  lootManager.includes('"weapon_id": "light"') && enemy.includes('func _crate_claimed_by_other') &&
  enemy.includes('best.set_meta("bot_claim"') && enemy.includes('func _release_crate_claim') &&
  game.includes('hud.open_loot_screen(crate_pos)'));

check('rival pacing stops first-minute wipe',
  enemy.includes('var early_match: bool = game != null and float(game.match_time) < 45.0') &&
  enemy.includes('remaining *= 0.6 if early_pace else 0.85') && enemy.includes('chance *= 0.86') &&
  enemy.includes('chance *= 0.82') && enemy.includes('dist > 24.0'));

check('layered surface footsteps with random pitch and wood surface',
  player.includes('key = "footstep_wood"') && player.includes('pitch * _rng.randf_range(0.92, 1.08)') &&
  world.includes('return "wood"') && sound.includes('"footstep_wood": preload("res://assets/audio/footstep_wood.wav")') &&
  fs.existsSync(path.join(SRC, 'assets', 'audio', 'footstep_wood.wav')));

check('positional rival audio plus heartbeat and healed chime',
  sound.includes('func play_at(sound_name: String, world_pos: Vector3') && sound.includes('AudioStreamPlayer3D.new()') &&
  sound.includes('func set_zone_tension') && sound.includes('- 5.5 * _zone_tension') &&
  sound.includes('"healed": preload("res://assets/audio/healed.wav")') && sound.includes('"storm_riser": preload("res://assets/audio/storm_riser.wav")') &&
  enemy.includes('Sound.play_at(key, global_position') && enemy.includes('Sound.play_weapon(str(weapon["id"]), volume, false, global_position)') &&
  player.includes('Sound.play("healed"') && player.includes('_heartbeat_timer = lerpf(0.95, 0.55, urgency)') &&
  player.includes('AudioListener3D.new()') && game.includes('Sound.play("storm_riser"'));

check('first-person arms, rival poses, ragdoll fall and respawn materialise',
  player.includes('_vm_arms.position = arm_base + Vector3(-0.07 * use_arm') &&
  enemy.includes('_crouch_blend * 0.42') && enemy.includes('fall.tween_property(limb') &&
  enemy.includes('var attacker_dir := Vector3.ZERO') && game.includes('func spawn_respawn_effect(pos: Vector3)') &&
  game.includes('spawn_respawn_effect(spawn_pos + Vector3(0.0, 0.15, 0.0))'));

check('COD-style backpack grid and nearby loot',
  hud.includes('COD-style backpack: framed Loadout, Pack grid and Nearby loot columns') &&
  hud.includes('PACK  //  TAP TO USE') && hud.includes('func _add_inventory_empty_tile()') &&
  hud.includes('_inventory_items_grid.columns = 6') && hud.includes('columns = 3 if vw >= 900.0 else 1') &&
  hud.includes('NEARBY LOOT') && hud.includes('TAKE ALL') && hud.includes('_inventory_take_all_button') &&
  hud.includes('CLICK') && hud.includes('DROP'));

check('version 1.12.1 and docs updated',
  project.includes('config/version="1.12.1"') && read('VERSION').trim() === '1.12.1' &&
  changelog.includes('## 1.6.0') && changelog.includes('## 1.12.1') && /Release 1\.6\.0/.test(notes) &&
  /hold to aim the grenade arc/.test(readme) && /mantle ledges/i.test(readme) && /COD-style backpack/i.test(readme) &&
  fs.existsSync(path.join(SRC, 'tests', 'action_overhaul.gd')));

const page = fs.readFileSync(path.join(ROOT, 'workshops', 'stormcrest-royale-game.html'), 'utf8').replace(/\r\n/g, '\n');
check('game page carries 1.6.0 notes and new features',
  page.includes('Version 1.6.0') && /Crestfall Royale/.test(page) && !/Stormcrest Royale/.test(page) &&
  page.includes('Controls badges') && page.includes('COD-style backpack grid'));

const demo = path.join(ROOT, 'workshops', 'demos', 'stormcrest-royale', 'index.html');
check('web demo shell present', fs.existsSync(demo) && /<title>Crestfall Royale/.test(fs.readFileSync(demo, 'utf8').replace(/\r\n/g, '\n')));

if (failures) { console.log('\n' + failures + ' FAILED for Crestfall Royale 1.3.1 action pass'); process.exit(1); }
console.log('\nPASS: Crestfall Royale 1.3.1 controls, combat feel, audio, animation and COD backpack');
