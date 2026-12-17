extends SceneTree
## Headless checks for melee combat, gun recoil and hipfire spread, and the
## attachment effects that change gameplay.
## Run: godot --headless --fixed-fps 60 --path . -s tests/melee_combat.gd

var failures := 0
var checks := 0


func check(name: String, ok: bool, detail: String = "") -> void:
	checks += 1
	if ok:
		print("PASS %s %s" % [name, detail])
	else:
		failures += 1
		print("FAIL %s %s" % [name, detail])


func _wait_physics(n: int) -> void:
	for i in n:
		await physics_frame


func _wait_frames(n: int) -> void:
	for i in n:
		await process_frame


func _run() -> void:
	var settings = root.get_node("Settings")
	var original_bots := int(settings.match_bot_count)
	var original_seed := int(settings.match_seed)
	settings.match_bot_count = 1
	settings.match_seed = 2468
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(6)
	game.start_match()
	await _wait_physics(3)
	var player = game.player
	var enemy = game.enemies[0]
	enemy.set_physics_process(false)
	enemy.set_process(false)
	player.rotation.y = 0.0
	player.yaw = 0.0
	player.pitch = 0.0
	enemy.global_position = player.global_position + Vector3(0.0, 0.1, -1.7)
	enemy.hp = 100.0
	enemy.shield_val = 0.0
	enemy.alive = true
	await _wait_physics(3)

	# Hipfire spread is wider than aiming down sights.
	player.aiming = false
	player.spread_bloom = 0.0
	player.velocity = Vector3.ZERO
	var hip_spread: float = float(player._current_spread_radians())
	player.aiming = true
	var ads_spread: float = float(player._current_spread_radians())
	player.aiming = false
	check("guns have wider hipfire spread than ADS", hip_spread > ads_spread * 1.5, "hip=%.4f ads=%.4f" % [hip_spread, ads_spread])

	# Firing produces real recoil, and Muzzle Brake reduces it.
	player.slots[0]["mag"] = 12
	player.fire_cooldown = 0.0
	player.has_muzzle_brake = false
	player.has_grip = false
	player.pitch = 0.0
	player.recoil_pitch = 0.0
	player.recoil_yaw = 0.0
	player.spread_bloom = 0.0
	player._fire()
	var recoil_plain: float = player.recoil_pitch + player.pitch
	player.slots[0]["mag"] = 12
	player.fire_cooldown = 0.0
	player.has_muzzle_brake = true
	player.pitch = 0.0
	player.recoil_pitch = 0.0
	player.recoil_yaw = 0.0
	player.spread_bloom = 0.0
	player._fire()
	var recoil_brake: float = player.recoil_pitch + player.pitch
	check("guns kick with recoil and Muzzle Brake reduces it", recoil_plain > 0.0 and recoil_brake < recoil_plain * 0.8, "plain=%.4f brake=%.4f" % [recoil_plain, recoil_brake])

	# Speed Loader shortens reloads.
	player.slots[0]["mag"] = 0
	player.reloading = false
	player.has_speed_loader = false
	player.start_reload()
	var reload_plain: float = player.reload_total
	player.reloading = false
	player.slots[0]["mag"] = 0
	player.has_speed_loader = true
	player.start_reload()
	var reload_fast: float = player.reload_total
	player.reloading = false
	player.slots[0]["mag"] = 12
	check("Speed Loader shortens reload time", reload_plain > 0.0 and reload_fast < reload_plain * 0.8, "%.2f -> %.2f" % [reload_plain, reload_fast])

	# Extended Mag tops up the current magazine, grip adds recoil control.
	player.slots[0]["mag"] = 12
	player.has_extended_mag = false
	player._finish_reload()
	player.has_extended_mag = true
	player.slots[0]["mag"] = 12
	player._finish_reload()
	check("Extended Mag expands the live magazine", int(player.slots[0]["mag"]) == 18, str(player.slots[0]["mag"]))

	# HUD shows the collected attachments.
	player.has_grip = true
	player.has_laser = true
	await _wait_frames(3)
	check("HUD lists active attachments", game.hud._attachment_label != null and game.hud._attachment_label.text.contains("EXT MAG") and game.hud._attachment_label.text.contains("BRAKE") and game.hud._attachment_label.text.contains("SPEED LOAD"), game.hud._attachment_label.text)

	# Melee: default key, hit damage, cooldown and no ammo use.
	check("melee has a default key binding", settings.get_key("melee") == KEY_V)
	enemy.alive = true
	enemy.hp = 100.0
	enemy.shield_val = 0.0
	enemy.global_position = player.global_position + Vector3(0.0, 0.1, -1.7)
	await _wait_physics(2)
	var mag_before: int = int(player.slots[0]["mag"])
	var hp_before: float = enemy.hp
	var hit: bool = player.try_melee()
	check("melee hits a rival in front", hit and enemy.hp < hp_before, "hp %.0f -> %.0f" % [hp_before, enemy.hp])
	check("melee uses a cooldown and no ammo", player._melee_cooldown > 0.0 and int(player.slots[0]["mag"]) == mag_before and player._melee_swing > 0.0)
	check("melee cannot be spammed instantly", not player.try_melee())
	player._melee_cooldown = 0.0
	var second: bool = player.try_melee()
	check("second melee can finish a wounded rival", second and not enemy.alive)

	game.queue_free()
	await _wait_physics(4)
	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
