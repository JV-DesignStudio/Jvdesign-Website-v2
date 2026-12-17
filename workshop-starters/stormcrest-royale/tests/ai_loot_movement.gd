extends SceneTree
## Headless checks for rival AI: looting and upgrading weapons, attachments,
## healing and shield items, sprinting, jumping, sliding, crouching and vaulting.
## Run: godot --headless --fixed-fps 60 --path . -s tests/ai_loot_movement.gd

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


func _clear_loot_near(manager, pos: Vector3, radius: float) -> void:
	for loot in manager.loot_nodes.duplicate():
		if is_instance_valid(loot) and not loot.collected and loot.global_position.distance_to(pos) < radius:
			manager.remove_loot(loot)


func _wait_for_loot(enemy, loot, max_frames: int = 300) -> bool:
	for i in max_frames:
		await physics_frame
		if not is_instance_valid(loot) or loot.collected:
			return true
		if not is_instance_valid(enemy) or not enemy.alive:
			return false
	return false


func _run() -> void:
	var settings = root.get_node("Settings")
	var original_bots := int(settings.match_bot_count)
	var original_seed := int(settings.match_seed)
	settings.match_bot_count = 1
	settings.match_seed = 1357
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(6)
	game.start_match()
	await _wait_physics(2)
	var enemy = game.enemies[0]
	var player = game.player
	# Put the player far away so the rival can loot in peace.
	player.global_position = Vector3(-90.0, 0.1, -90.0)
	enemy.global_position = Vector3(90.0, 0.4, 90.0)
	enemy.target = null
	enemy.target_visible = false
	enemy.state = "explore"
	await _wait_physics(20)
	enemy.global_position = Vector3(90.0, 0.1, 90.0)
	enemy.velocity = Vector3.ZERO
	await _wait_physics(4)
	check("rivals start with just a sidearm", str(enemy.weapon["id"]) == "pistol" and str(enemy.weapon.get("id", "")) == "pistol", str(enemy.weapon))
	# Clear all loot so only the test loot is around.
	_clear_loot_near(game.loot_manager, enemy.global_position, 500.0)
	enemy.state = "explore"
	enemy.loot_target = null
	enemy.loot_seek_cooldown = 0.0
	enemy.loot_scan_timer = 0.0
	enemy.loot_state_timer = 0.0
	enemy.move_target = enemy.global_position
	enemy.move_retarget_timer = 0.0

	# 1. Pick up a better weapon from the ground.
	var dmr = game.loot_manager.spawn_loot(enemy.global_position + Vector3(2.6, 0.0, 0.0), {"kind": "weapon", "weapon_id": "dmr", "rarity": 2, "display_name": "Rare Crestfall DMR"})
	var got_dmr: bool = await _wait_for_loot(enemy, dmr, 360)
	var dmr_dbg := ""
	if not got_dmr or str(enemy.weapon["id"]) != "dmr":
		dmr_dbg = "got=%s state=%s pos=%s loot_valid=%s loot_col=%s dist=%.1f target=%s cd=%.1f scan=%.1f" % [str(got_dmr), enemy.state, str(enemy.global_position), str(is_instance_valid(dmr)), str(dmr.collected if is_instance_valid(dmr) else true), enemy.global_position.distance_to(dmr.global_position) if is_instance_valid(dmr) else -1.0, str(enemy.loot_target), enemy.loot_seek_cooldown, enemy.loot_scan_timer]
	check("rival walks to a better weapon and picks it up", got_dmr and str(enemy.weapon["id"]) == "dmr", str(enemy.weapon) + " " + dmr_dbg)

	# 1b. A higher tier of the same gun is a real upgrade, and the rival takes it.
	var mag_before_tier: int = enemy._mag_size()
	enemy.global_position = Vector3(90.0, 0.1, 90.0)
	enemy.velocity = Vector3.ZERO
	enemy.state = "explore"
	enemy.loot_target = null
	enemy.move_target = enemy.global_position
	enemy.target = null
	enemy.target_visible = false
	enemy.loot_seek_cooldown = 0.0
	enemy.loot_scan_timer = 0.0
	_clear_loot_near(game.loot_manager, enemy.global_position, 12.0)
	var legendary_dmr = game.loot_manager.spawn_loot(enemy.global_position + Vector3(2.6, 0.0, 0.0), {"kind": "weapon", "weapon_id": "dmr", "rarity": 4, "display_name": "Legendary Crestfall DMR"})
	var got_legendary: bool = await _wait_for_loot(enemy, legendary_dmr, 360)
	check("rival picks up a higher-tier copy of its weapon for the mag and headshot bonus", got_legendary and str(enemy.weapon["id"]) == "dmr" and int(enemy.weapon["rarity"]) == 4 and enemy._mag_size() > mag_before_tier, "weapon=%s mag=%d->%d" % [str(enemy.weapon), mag_before_tier, enemy._mag_size()])

	# 2. Pick up all three attachment pickups and apply them.
	_clear_loot_near(game.loot_manager, enemy.global_position, 10.0)
	enemy.target = null
	enemy.target_visible = false
	enemy.state = "explore"
	enemy.loot_seek_cooldown = 0.0
	enemy.loot_scan_timer = 0.0
	var mag_timer := 0
	var items := [
		{"kind": "attachment", "weapon_id": "extended_mag", "rarity": 1, "display_name": "Extended Mag"},
		{"kind": "attachment", "weapon_id": "grip", "rarity": 1, "display_name": "Tactical Grip"},
		{"kind": "attachment", "weapon_id": "laser", "rarity": 1, "display_name": "Laser Sight"},
		{"kind": "attachment", "weapon_id": "muzzle_brake", "rarity": 1, "display_name": "Muzzle Brake"},
		{"kind": "attachment", "weapon_id": "speed_loader", "rarity": 1, "display_name": "Speed Loader"},
	]
	var last_loot = null
	for i in items.size():
		enemy.global_position = Vector3(90.0, 0.1, 90.0)
		enemy.velocity = Vector3.ZERO
		enemy.state = "explore"
		enemy.loot_target = null
		enemy.move_target = enemy.global_position
		enemy.target = null
		enemy.target_visible = false
		enemy.loot_seek_cooldown = 0.0
		enemy.loot_scan_timer = 0.0
		enemy.loot_state_timer = 0.0
		_clear_loot_near(game.loot_manager, enemy.global_position, 12.0)
		last_loot = game.loot_manager.spawn_loot(enemy.global_position + Vector3(2.6, 0.0, 0.0), items[i])
		await _wait_for_loot(enemy, last_loot, 360)
		enemy.loot_seek_cooldown = 0.0
		enemy.loot_scan_timer = 0.0
	var expected_mag: int = Weapons.mag_size(int(Weapons.get_def(str(enemy.weapon["id"]))["mag"]), int(enemy.weapon["rarity"]), true)
	check("rival picks up and uses all attachment pickups", enemy.has_extended_mag and enemy.has_grip and enemy.has_laser and enemy.has_muzzle_brake and enemy.has_speed_loader and enemy.attachments.size() >= 5 and enemy._mag_size() == expected_mag, "attachments=%s mag=%d" % [str(enemy.attachments), enemy._mag_size()])

	# 3. Pick up healing and shield items and use them.
	enemy.global_position = Vector3(90.0, 0.1, 90.0)
	enemy.velocity = Vector3.ZERO
	_clear_loot_near(game.loot_manager, enemy.global_position, 12.0)
	enemy.hp = 40.0
	enemy.heal_items = 0
	enemy.state = "explore"
	enemy.loot_target = null
	enemy.move_target = enemy.global_position
	enemy.loot_state_timer = 0.0
	enemy.target = null
	enemy.target_visible = false
	enemy.loot_seek_cooldown = 0.0
	enemy.loot_scan_timer = 0.0
	var bandage = game.loot_manager.spawn_loot(enemy.global_position + Vector3(2.6, 0.0, 0.0), {"kind": "bandage", "weapon_id": "", "rarity": 0, "amount": 25, "display_name": "Bandage"})
	var got_bandage: bool = await _wait_for_loot(enemy, bandage, 360)
	check("hurt rival picks up a healing item and recovers health", got_bandage and enemy.hp > 40.0, "hp=%.0f" % enemy.hp)
	enemy.global_position = Vector3(90.0, 0.1, 90.0)
	enemy.velocity = Vector3.ZERO
	_clear_loot_near(game.loot_manager, enemy.global_position, 12.0)
	enemy.hp = 100.0
	enemy.shield_val = 0.0
	enemy.shield_items = 0
	enemy.state = "explore"
	enemy.loot_target = null
	enemy.move_target = enemy.global_position
	enemy.loot_state_timer = 0.0
	enemy.loot_seek_cooldown = 0.0
	enemy.loot_scan_timer = 0.0
	var shield_loot = game.loot_manager.spawn_loot(enemy.global_position + Vector3(2.6, 0.0, 0.0), {"kind": "shield", "weapon_id": "", "rarity": 0, "amount": 50, "display_name": "Shield Potion"})
	var got_shield: bool = await _wait_for_loot(enemy, shield_loot, 360)
	check("rival picks up a shield potion and gains shield", got_shield and enemy.shield_val > 0.0, "shield=%.0f" % enemy.shield_val)

	# 4. Crouch rest, sprint, jump, slide and vault.
	enemy.hp = 40.0
	enemy.heal_items = 1
	enemy.target_visible = false
	enemy.state = "explore"
	var rested: bool = enemy._try_rest_and_heal()
	check("hurt rival crouches in a rest state to heal", rested and enemy.state == "rest" and enemy.crouching, "state=%s crouch=%s" % [enemy.state, str(enemy.crouching)])
	enemy.state = "explore"
	enemy.crouching = false
	enemy.hp = 100.0
	enemy.sliding = false
	enemy.slide_timer = 0.0
	enemy.slide_cooldown = 0.0
	enemy.jump_cooldown = 0.0
	await _wait_physics(4)
	var jumped: bool = enemy.try_jump()
	check("rival can jump", jumped and enemy.jump_cooldown > 0.0 and enemy.velocity.y > 2.0, "vy=%.1f" % enemy.velocity.y)
	await _wait_physics(60)
	enemy.sliding = false
	enemy.slide_timer = 0.0
	enemy.slide_cooldown = 0.0
	var slid: bool = enemy.try_slide(Vector3(1, 0, 0))
	check("rival can slide", slid and enemy.sliding and enemy.slide_timer > 0.0)
	await _wait_physics(50)

	# Sprinting when the target is far away.
	enemy.global_position = Vector3(90.0, 0.1, 90.0)
	enemy.velocity = Vector3.ZERO
	enemy.slide_cooldown = 99.0
	enemy.loot_seek_cooldown = 99.0
	enemy.loot_scan_timer = 99.0
	enemy.target = null
	enemy.target_visible = false
	enemy.hp = 100.0
	enemy.state = "explore"
	enemy.move_target = enemy.global_position + Vector3(-26.0, 0.0, 0.0)
	enemy.move_retarget_timer = 99.0
	enemy._idle_time = 0.0
	await _wait_physics(30)
	check("rival sprints on long runs", enemy.sprinting, "state=%s sprint=%s" % [enemy.state, str(enemy.sprinting)])

	# Vaulting a low obstacle.
	enemy.global_position = Vector3(90.0, 0.1, 90.0)
	enemy.velocity = Vector3.ZERO
	enemy.rotation.y = 0.0
	enemy.state = "explore"
	enemy.move_target = Vector3(90.0, 0.1, 60.0)
	enemy.move_retarget_timer = 99.0
	enemy.loot_seek_cooldown = 99.0
	await _wait_physics(6)
	var vault_body := StaticBody3D.new()
	vault_body.collision_layer = 1
	vault_body.collision_mask = 0
	var vault_shape := CollisionShape3D.new()
	var vault_box := BoxShape3D.new()
	vault_box.size = Vector3(1.4, 1.0, 1.4)
	vault_shape.shape = vault_box
	vault_body.add_child(vault_shape)
	vault_body.position = enemy.global_position + Vector3(0.0, 0.5, -1.8)
	game.add_child(vault_body)
	await _wait_physics(2)
	var vaulted: bool = enemy.try_vault()
	check("rival can vault a low obstacle", vaulted and enemy._vault_active)
	await _wait_physics(30)
	vault_body.queue_free()
	await _wait_physics(2)

	game.queue_free()
	await _wait_physics(4)
	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
