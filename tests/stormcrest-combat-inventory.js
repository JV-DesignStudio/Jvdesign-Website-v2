#!/usr/bin/env node
// Checks real travelling bullets, buckshot, grenades, melee animation,
// backpack drop actions and the extra audio/picture settings.
// Run: node tests/stormcrest-combat-inventory.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '..', 'stormcrest-royale');
const read = (dir) => fs.readFileSync(path.join(SRC, dir), 'utf8').replace(/\r\n/g, '\n');
const player = read('scripts/player.gd');
const game = read('scripts/game.gd');
const hud = read('scripts/hud.gd');
const overlay = read('scripts/overlay.gd');
const settings = read('scripts/settings.gd');
const main = read('scripts/main.gd');
const sound = read('scripts/sound.gd');
const world = read('scripts/world.gd');
const touch = read('scripts/touch_controls.gd');
const weapons = read('scripts/weapons.gd');
const lootManager = read('scripts/loot_manager.gd');
const loot = read('scripts/loot.gd');
const projectile = read('scripts/projectile.gd');
const grenade = read('scripts/grenade.gd');
const readme = read('README.txt');
const notes = read('NOTES.md');
const startHere = read('START_HERE.md');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

check('player guns fire real travelling projectiles',
  fs.existsSync(path.join(SRC, 'scripts', 'projectile.gd')) &&
  player.includes('const PROJECTILE_SCRIPT = preload("res://scripts/projectile.gd")') &&
  player.includes('var bullet = PROJECTILE_SCRIPT.new()') &&
  player.includes('bullet.configure(game, self, origin, dir, bullet_speed, shot_def, weapon, shot_id, float(shot_def["range"]), i == 0)') &&
  player.includes('game.add_child(bullet)') &&
  projectile.includes('extends Node3D') && projectile.includes('func _physics_process(delta: float) -> void:') &&
  projectile.includes('PhysicsRayQueryParameters3D.create(from, to, 3, exclude)') &&
  projectile.includes('var total_distance := travelled + world_dist') &&
  projectile.includes('game.spawn_bullet_impact(hit["position"], hit.get("normal", Vector3.UP), hit.get("collider"))'));

check('bullets use per-weapon speed and distance falloff',
  ['"pistol":\n\t\t\tbullet_speed = 260.0', '"smg":\n\t\t\tbullet_speed = 240.0', '"ar":\n\t\t\tbullet_speed = 330.0', '"shotgun":\n\t\t\tbullet_speed = 210.0', '"sniper":\n\t\t\tbullet_speed = 620.0', '"dmr":\n\t\t\tbullet_speed = 460.0'].every((s) => player.includes(s)) &&
  player.includes('func apply_bullet_hit(collider, hit: Dictionary, _origin: Vector3, total_distance: float, def: Dictionary, weapon: Dictionary, shot_id: int) -> Dictionary:') &&
  player.includes('var falloff: float = Weapons.damage_multiplier(def, dist)') &&
  player.includes('var falloff: float = Weapons.damage_multiplier(def, rdist)') &&
  weapons.includes('static func damage_multiplier(def: Dictionary, dist: float) -> float:') &&
  weapons.includes('var start: float = float(def.get("falloff_start", 0.45))') &&
  weapons.includes('var floor_mult: float = float(def.get("falloff_floor", 0.12))') &&
  weapons.includes('return lerpf(1.0, floor_mult, pow(k, 1.6))') &&
  (weapons.match(/"falloff_start":/g) || []).length >= 6 &&
  (weapons.match(/"falloff_floor":/g) || []).length >= 6 &&
  player.includes('collider.take_damage(dmg, self, true, headshot)') &&
  player.includes('func remote_bullet_candidate(origin: Vector3, dir: Vector3, world_dist: float) -> Dictionary:') &&
  player.includes('game.find_remote_hit(origin, dir, world_dist)') &&
  player.includes('func apply_remote_bullet_hit(') &&
  player.includes('game.send_lobby_hit(int(remote_hit.get("id", -1)), dmg, remote_headshot)'));

check('shotgun fires eight separate physical buckshot pellets',
  weapons.includes('"pellets": 8') &&
  player.includes('if current_wid == "shotgun" and not shotgun_slug:') &&
  player.includes('scatter_radius = pellet_spread * _rng.randf_range(0.58, 1.0)') &&
  player.includes('var pellet_count := 1 if shotgun_slug else int(shot_def["pellets"])') &&
  weapons.includes('SHOTGUN_SLUG') && player.includes('var shotgun_slug: bool = current_wid == "shotgun" and aiming') &&
  player.includes('for i in pellet_count:') &&
  !player.includes('func _fire() -> void:\n\tif slots.is_empty():\n\t\treturn\n\tvar weapon := slots[current_slot]\n\tvar def := _current_def()\n\tif int(weapon["mag"]) <= 0:\n\t\tSound.play("click")\n\t\tstart_reload()\n\t\treturn\n\tvar fire_rate: float = def["fire_rate"]\n\tfire_cooldown = 1.0 / fire_rate\n\tweapon["mag"] = int(weapon["mag"]) - 1\n\tshots_fired += 1\n\tvar rar := Weapons.rarity(int(weapon["rarity"]))\n\tvar spread: float = _current_spread_radians()\n\tvar did_hit := false'));

check('melee swing has a bigger lunge, arc and slash overlay',
  player.includes('var melee_wind := smoothstep(0.0, 0.2, melee_t)') &&
  player.includes('var melee_sweep := smoothstep(0.16, 0.52, melee_t)') &&
  player.includes('target_pos += Vector3(0.12 * melee_wind - 0.42 * melee_sweep') &&
  player.includes('melee_sweep * 1.65') &&
  player.includes('_screen_shake = maxf(_screen_shake, 0.22)') &&
  overlay.includes('func _draw_melee_slash(c: Vector2) -> void:') &&
  overlay.includes('_draw_melee_slash(c)'));

check('grenades bounce, explode and are thrown with keyboard, pad and touch',
  fs.existsSync(path.join(SRC, 'scripts', 'grenade.gd')) &&
  player.includes('var grenades := 0') &&
  player.includes('func throw_grenade(cook_time: float = 0.0) -> bool:') &&
  player.includes('game.spawn_grenade(start, self, throw_velocity') &&
  player.includes('elif key.physical_keycode == KEY_4:\n\t\t\tstart_grenade_cook()') &&
  player.includes('JOY_BUTTON_RIGHT_STICK') &&
  touch.includes('const GRENADE := "grenade"') && touch.includes('player.throw_grenade()') &&
  grenade.includes('func _physics_process(delta: float) -> void:') &&
  grenade.includes('game.explode_grenade(global_position, source)') &&
  game.includes('const GRENADE_SCRIPT = preload("res://scripts/grenade.gd")') &&
  game.includes('func spawn_grenade(pos: Vector3, source, throw_velocity: Vector3, visual_only: bool = false, net_id: int = 0, kind: String = "frag"):') &&
  game.includes('func explode_grenade(pos: Vector3, source) -> int:') &&
  game.includes('var max_damage := 120.0') && game.includes('var blast_radius := 9.5') &&
  lootManager.includes('"kind": "grenade"') && loot.includes('"grenade":'));

check('backpack has clickable equip, heal and drop actions',
  hud.includes('var _inventory_weapon_buttons: Array[Button] = []') &&
  hud.includes('_inventory_heal_button') && hud.includes('_inventory_bandage_button') &&
  hud.includes('_inventory_shield_button') && hud.includes('_inventory_drop_button') &&
  hud.includes('_inventory_drop_all_button') &&
  hud.includes('func _on_inventory_equip(index: int) -> void:') &&
  hud.includes('func _on_inventory_drop_current() -> void:') &&
  hud.includes('func _on_inventory_drop_all() -> void:') &&
  hud.includes('player.equip_slot(index)') && hud.includes('player.drop_current_weapon()') && hud.includes('player.drop_all_gear()') &&
  hud.includes('func is_inventory_open() -> bool:') &&
  hud.includes('if _inventory_open and (key.physical_keycode == Settings.get_key("inventory") or key.physical_keycode == KEY_ESCAPE):') &&
  game.includes('hud.is_inventory_open()') &&
  player.includes('func drop_slot(index: int) -> bool:') &&
  player.includes('func drop_current_weapon() -> bool:') &&
  player.includes('func drop_all_gear() -> int:') &&
  player.includes('game.loot_manager.spawn_loot(drop_pos, {') &&
  player.includes('func use_medkit() -> bool:') && player.includes('func use_bandage() -> bool:') &&
  player.includes('func equip_slot(index: int) -> bool:'));

check('audio and picture settings are saved, wired and adjustable in main Settings',
  ['var music_volume := 0.75', 'var sfx_volume := 0.85', 'var brightness := 1.0', 'var contrast := 1.0', 'var saturation := 1.0', 'var show_fps := false'].every((s) => settings.includes(s)) &&
  settings.includes('config.set_value("audio", "music_volume", music_volume)') &&
  settings.includes('config.set_value("audio", "sfx_volume", sfx_volume)') &&
  settings.includes('config.set_value("video", "brightness", brightness)') &&
  settings.includes('config.set_value("video", "contrast", contrast)') &&
  settings.includes('config.set_value("video", "saturation", saturation)') &&
  settings.includes('config.set_value("video", "show_fps", show_fps)') &&
  sound.includes('func _ensure_buses() -> void:') && sound.includes('AudioServer.set_bus_name(idx, bus_name)') && sound.includes('_ensure_bus("Gunshots", "SFX")') &&
  sound.includes('player.bus = "SFX"') && sound.includes('_menu_music.bus = "Music"') &&
  world.includes('env.adjustment_brightness = clampf(Settings.brightness, 0.7, 1.4)') &&
  world.includes('env.adjustment_contrast = clampf(Settings.contrast, 0.7, 1.4)') &&
  world.includes('env.adjustment_saturation = clampf(Settings.saturation, 0.0, 1.6)') &&
  main.includes('_add_percent_row(box, "Music volume", "music_volume", Settings.music_volume)') &&
  main.includes('_add_percent_row(box, "Sound effects volume", "sfx_volume", Settings.sfx_volume)') &&
  main.includes('_add_factor_row(box, "Brightness", "brightness", Settings.brightness)') &&
  main.includes('_add_factor_row(box, "Contrast", "contrast", Settings.contrast)') &&
  main.includes('_add_factor_row(box, "Saturation", "saturation", Settings.saturation)') &&
  main.includes('_on_show_fps_toggled') && hud.includes('_fps_visible = Settings.show_fps'));

check('controls and docs mention grenades, real bullets, backpack drops and picture settings',
  settings.includes('4 grenade') && settings.includes('R3 grenade') &&
  /real travelling bullets/i.test(readme) && /eight separate buckshot pellets/i.test(readme) &&
  /Press 4/.test(readme) && /Drop All Weapons|drop all weapons/i.test(readme) &&
  /Music volume/.test(readme) && /Brightness/.test(readme) && /Saturation/.test(readme) &&
  /Real bullets, grenades, backpack drops and picture settings/.test(notes) &&
  /travelling projectiles/i.test(notes) && /eight separate pellets/i.test(notes) &&
  /Music and SFX buses/.test(notes) &&
  /real travelling bullets/i.test(startHere) && /eight physical buckshot pellets/i.test(startHere) &&
  /Press 4/.test(startHere) && /drop all weapons/i.test(startHere) && /Brightness/.test(startHere));

check('combat and inventory tests exist',
  fs.existsSync(path.join(SRC, 'tests', 'combat_inventory.gd')) &&
  fs.existsSync(path.join(ROOT, 'tests', 'stormcrest-combat-inventory.js')));

if (failures) { console.log('\n' + failures + ' FAILED for Stormcrest combat, inventory and settings'); process.exit(1); }
console.log('\nPASS: Stormcrest real bullets, buckshot, grenades, backpack actions and picture settings');
