extends SceneTree
## Headless smoke test for Stormcrest Royale.
## Run: godot --headless --path workshop-starters/stormcrest-royale -s tests/smoke.gd

var failures := 0
var checks := 0


func check(name: String, ok: bool, detail: String = "") -> void:
	checks += 1
	if ok:
		print("PASS %s %s" % [name, detail])
	else:
		failures += 1
		print("FAIL %s %s" % [name, detail])


func _wait_physics(frames: int) -> void:
	for i in frames:
		await physics_frame


func _find_clear_pair(game) -> Array:
	var points: Array[Vector3] = game.world.get_spawn_points()
	var space = game.get_world_3d().direct_space_state
	for a in points:
		for b in points:
			var d := a.distance_to(b)
			if d < 8.0 or d > 14.0:
				continue
			var query := PhysicsRayQueryParameters3D.create(a + Vector3(0, 1.5, 0), b + Vector3(0, 1.2, 0), 3)
			var hit: Dictionary = space.intersect_ray(query)
			if hit.is_empty():
				return [a, b]
	return [Vector3(0, 0.1, 10), Vector3(0, 0.1, 20)]


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var settings = root.get_node("Settings")
	settings.match_bot_count = 30
	settings.storm_speed = 1.0
	settings.match_seed = 0
	settings.lobby_preset = "standard"
	root.get_node("Lobby").in_match = false
	root.get_node("Profile").practice_next = false
	settings.champion_unlocked = false
	check("seven characters with a locked champion", Settings.CHARACTERS.size() == 7 and not settings.is_character_unlocked(6))
	settings.character_index = 6
	check("locked champion falls back to ranger", settings.get_character()["name"] == "Ranger")
	settings.character_index = 2
	settings.crosshair_style = "chevron"
	settings.crosshair_color_name = "cyan"
	var game_scene = load("res://scenes/game.tscn")
	var game = game_scene.instantiate()
	root.add_child(game)
	await _wait_physics(4)
	check("world built", game.world != null and game.world.nav_polygon_count > 0, "nav polygons=%d loot=%d spawns=%d" % [game.world.nav_polygon_count, game.loot_manager.total_spawned, game.world.get_spawn_points().size()])
	check("spawn points exist", game.world.get_spawn_points().size() > 20, "spawns=%d" % game.world.get_spawn_points().size())
	check("world has 18 landmarks and radius helpers", game.world.get_pois().size() == 18 and game.world.get_island_radius() == 140.0 and game.world.get_play_radius() == 135.0, "pois=%d" % game.world.get_pois().size())
	check("map detail adds lamps and an animated windmill", game.world._road_links.size() >= 10 and game.world._windmill_rotor != null and game.world._veg.get_child_count() >= 3, "links=%d veg=%d" % [game.world._road_links.size(), game.world._veg.get_child_count()])
	check("building details and animated map props exist", game.world._cloud_mmi != null and game.world._banners.size() >= 2 and game.world._ocean != null, "banners=%d" % game.world._banners.size())
	check("openable doors and searchable crates exist on the island", game.world._doors.size() >= 6 and game.world._loot_crates.size() >= 6 and game.world._doors[0].has_method("is_open"), "doors=%d crates=%d" % [game.world._doors.size(), game.world._loot_crates.size()])
	var profile = root.get_node("Profile")
	check("local profile has level, XP and daily contracts", profile.get_daily_challenges().size() == 3 and profile.get_level() >= 1 and profile.get_menu_summary().contains("DAILY CONTRACTS"))
	check("unlockable banners, hats and palettes are wired", profile.get_banners().size() == 4 and settings.HAT_OPTIONS.size() >= 3 and settings.is_palette_unlocked("default") and settings.has_method("is_hat_unlocked"))
	var lobby = root.get_node("Lobby")
	check("classroom lobby autoload is wired", lobby != null and lobby.has_method("create_room") and lobby.has_method("connect_room") and lobby.has_method("start_lobby_match") and lobby.has_method("report_result") and lobby.players_text().length() > 0)
	check("weapon mastery and unlockable skins are wired", Weapons.SKINS.size() == 5 and Weapons.skin_required_points("gilded") == 300 and profile.has_method("get_weapon_points") and settings.has_method("get_weapon_visuals") and settings.get_weapon_visuals("pistol").has("accent"))
	check("more loot for the bigger island", game.loot_manager.total_spawned >= 150, "loot=%d" % game.loot_manager.total_spawned)
	check("30 AI spawned", game.enemies.size() == 30, "enemies=%d" % game.enemies.size())
	check("character select applies to HUD and arms", game.hud._character_label.text == "BLAZE" and game.player._vm_arms.get_child_count() >= 4, "tag=%s" % game.hud._character_label.text)
	check("crosshair style and colour settings load", settings.crosshair_style == "chevron" and settings.get_crosshair_color() == Settings.CROSSHAIR_COLORS["cyan"])
	settings.reticle_palette = "red_green_safe"
	settings.crosshair_color_name = "green"
	check("colour-blind reticle palette maps green", settings.get_crosshair_color() == Settings.RETICLE_MAPS["red_green_safe"]["green"])
	settings.reticle_palette = "default"
	settings.crosshair_color_name = "cyan"
	check("touch controls and input tuning settings exist", game.hud.touch_controls != null and game.player.has_method("apply_touch_look") and game.player.has_method("_poll_gamepad") and game.player.has_method("_apply_aim_assist") and settings.has_method("is_character_unlocked"))
	check("accessibility settings exist", Settings.RETICLE_PALETTES.size() == 4 and settings.touch_sensitivity > 0.0 and settings.stick_deadzone > 0.0 and settings.crosshair_size > 0.0)
	check("rivals have a character and hat", not game.enemies[0].character.is_empty() and game.enemies[0].character.has("hat"))
	var rival_shapes := 0
	for child in game.enemies[0].get_children():
		if child is CollisionShape3D:
			rival_shapes += 1
	check("rival hitboxes include body and head", rival_shapes >= 2, "shapes=%d" % rival_shapes)
	check("rivals have animated limbs and weapon", game.enemies[0]._leg_l != null and game.enemies[0]._arm_r != null and game.enemies[0]._weapon_root != null)
	var balanced_weapons := true
	for wid in Weapons.WEAPON_IDS:
		var wdef := Weapons.get_def(wid)
		if not wdef.has("falloff") or not wdef.has("bloom") or float(wdef["falloff"]) <= 0.0:
			balanced_weapons = false
	check("weapons define falloff and bloom balance", balanced_weapons)
	settings.character_index = 0
	check("6 weapons defined", Weapons.DEFS.size() == 6)
	check("Crestfall DMR is a scoped heavy ammo weapon", Weapons.get_def("dmr")["ammo"] == "heavy" and float(Weapons.get_def("dmr")["damage"]) > 40.0 and Weapons.WEAPON_IDS.has("dmr"))
	check("5 rarities defined", Weapons.RARITIES.size() == 5)
	check("briefing state", game.state == "briefing")
	check("player starts with pistol", game.player.slots.size() == 1 and game.player.slots[0]["id"] == "pistol")
	game.start_match()
	await _wait_physics(30)
	check("match starts", game.state == "playing")
	check("map overlay and compass are wired", game.hud.map_overlay != null and game.hud.compass != null)
	check("weapon identity icon and small backpack limits are wired", game.hud._weapon_icon != null and game.player.MAX_SLOTS == 3 and game.hud._coach_label != null)
	check("vault ability and improved AI methods exist", game.player.has_method("try_vault") and game.player.has_method("try_slide") and game.has_method("alert_enemies_to_gunshot"))
	var alert_probe = game.enemies[1]
	alert_probe.state = "explore"
	alert_probe.on_gunshot(alert_probe.global_position + Vector3(8, 0, 0))
	check("AI investigates gunshots and supports burst fire", alert_probe.state == "investigate" and alert_probe.investigate_timer > 0.0 and alert_probe.get("_burst_pause") != null and alert_probe.has_method("_update_investigate_state"), "state=%s" % alert_probe.state)
	var crate = game.world._loot_crates[0]
	var loot_before_crate: int = game.loot_manager.loot_nodes.size()
	var crate_opened: bool = crate.open(game)
	check("searchable crate opens and reveals loot", crate_opened and crate.opened and game.loot_manager.loot_nodes.size() > loot_before_crate, "loot=%d" % game.loot_manager.loot_nodes.size())
	game.hud.toggle_map()
	check("map opens while playing", game.hud.map_overlay.open)
	game.hud.toggle_map()
	check("map closes again", not game.hud.map_overlay.open)
	game._spawn_supply_drop()
	check("supply drop spawns a glowing crate and loot", game._supply_dropped and game._supply_visual != null and game.supply_pos != Vector3.ZERO)
	check("weapon magazine model exists for reload animation", game.player._vm_mag != null)
	var ammo_before_auto: int = int(game.player.ammo_pool["light"])
	var auto_drop = game.loot_manager.spawn_loot(game.player.global_position + Vector3(1.0, 0.2, 0.0), {"kind": "ammo", "weapon_id": "light", "rarity": 0, "amount": 12, "display_name": "Light Ammo"})
	await _wait_physics(4)
	check("ammo auto-picks up near the player", int(game.player.ammo_pool["light"]) >= ammo_before_auto + 12 and (not is_instance_valid(auto_drop) or auto_drop.collected), "ammo=%d" % int(game.player.ammo_pool["light"]))
	# Touch controls drive the same player actions.
	var tc = game.hud.touch_controls
	var touch_fire := InputEventScreenTouch.new()
	touch_fire.index = 1
	touch_fire.position = tc._build_buttons()[0]["pos"]
	touch_fire.pressed = true
	tc._input(touch_fire)
	check("touch button turns on touch mode and fires", game.player.touch_mode and game.player.touch_fire)
	var touch_fire_up := InputEventScreenTouch.new()
	touch_fire_up.index = 1
	touch_fire_up.position = touch_fire.position
	touch_fire_up.pressed = false
	tc._input(touch_fire_up)
	check("touch fire release stops firing", not game.player.touch_fire)
	var stick_pos: Vector2 = tc._stick_origin()
	if stick_pos == Vector2.ZERO:
		stick_pos = Vector2(110, tc.size.y - 108)
	var stick_on := InputEventScreenTouch.new()
	stick_on.index = 2
	stick_on.position = stick_pos
	stick_on.pressed = true
	tc._input(stick_on)
	var stick_drag := InputEventScreenDrag.new()
	stick_drag.index = 2
	stick_drag.position = stick_pos + Vector2(0, -40)
	stick_drag.relative = Vector2(0, -40)
	tc._input(stick_drag)
	check("touch stick sets movement", game.player.touch_move.y < -0.1, "move=%s" % str(game.player.touch_move))
	var stick_off := InputEventScreenTouch.new()
	stick_off.index = 2
	stick_off.position = stick_drag.position
	stick_off.pressed = false
	tc._input(stick_off)
	var look_on := InputEventScreenTouch.new()
	look_on.index = 3
	look_on.position = Vector2(maxf(tc.size.x * 0.8, 900.0), tc.size.y * 0.5)
	look_on.pressed = true
	tc._input(look_on)
	var look_drag := InputEventScreenDrag.new()
	look_drag.index = 3
	look_drag.position = look_on.position + Vector2(18, 0)
	look_drag.relative = Vector2(18, 0)
	var yaw_before_drag: float = game.player.yaw
	tc._input(look_drag)
	check("touch look drag turns the player", not is_equal_approx(game.player.yaw, yaw_before_drag))
	var look_off := InputEventScreenTouch.new()
	look_off.index = 3
	look_off.position = look_drag.position
	look_off.pressed = false
	tc._input(look_off)
	game.player.touch_mode = false
	game.player.touch_move = Vector2.ZERO
	game.player.touch_aim = false
	game.player.touch_crouch = false
	game.player.touch_fire = false
	check("player on ground", game.player.is_on_floor(), "y=%.2f" % game.player.global_position.y)
	# Real key input movement
	var start_pos: Vector3 = game.player.global_position
	game.player.yaw = 0.0
	game.player.rotation.y = 0.0
	var press := InputEventKey.new()
	press.physical_keycode = KEY_W
	press.keycode = KEY_W
	press.pressed = true
	Input.parse_input_event(press)
	await _wait_physics(28)
	var release := InputEventKey.new()
	release.physical_keycode = KEY_W
	release.keycode = KEY_W
	release.pressed = false
	Input.parse_input_event(release)
	check("player moves with input", game.player.global_position.distance_to(start_pos) > 1.2, "moved %.2f" % game.player.global_position.distance_to(start_pos))
	# Slide from sprint speed lowers the capsule, shakes the camera and moves forward.
	game.player.velocity = Vector3(0, 0, -8.0)
	var slide_started: bool = game.player.try_slide()
	await _wait_physics(8)
	check("slide starts from sprint speed", slide_started and game.player.sliding and game.player._capsule.height < 1.5, "sliding=%s h=%.2f" % [str(game.player.sliding), game.player._capsule.height])
	check("slide moves forward and tilts the camera", game.player.velocity.length() > 4.0 and absf(game.player._camera_roll) > 0.01, "speed=%.2f roll=%.3f" % [game.player.velocity.length(), game.player._camera_roll])
	game.player.slide_timer = 0.0
	game.player.sliding = false
	game.player.slide_cooldown = 0.0
	game.player.velocity = Vector3.ZERO
	await _wait_physics(6)
	# New control and AI features
	var sens_before: float = settings.aim_sensitivity
	settings.aim_sensitivity = 0.6
	settings.render_scale = 0.7
	settings.apply()
	check("settings expose aim sensitivity and render scale", is_equal_approx(settings.aim_sensitivity, 0.6) and absf(root.scaling_3d_scale - 0.7) < 0.02, "aim=%.2f scale=%.2f" % [settings.aim_sensitivity, root.scaling_3d_scale])
	var fov_before: float = settings.fov
	settings.fov = 95.0
	settings.invert_y = true
	settings.toggle_aim = true
	await _wait_physics(30)
	check("FOV, invert Y and toggle aim settings apply", game.player.camera.fov > 88.0 and settings.invert_y and settings.toggle_aim, "fov=%.1f" % game.player.camera.fov)
	settings.fov = fov_before
	settings.invert_y = false
	settings.toggle_aim = false
	var yaw_before_touch: float = game.player.yaw
	game.player.apply_touch_look(Vector2(24.0, 0.0))
	check("touch look turns the player", not is_equal_approx(game.player.yaw, yaw_before_touch), "yaw=%.3f" % game.player.yaw)
	game.player.yaw = yaw_before_touch
	var sound = root.get_node("Sound")
	check("reload and wind hooks exist", sound.has_method("play_reload_stage") and sound.has_method("stop_wind_ambience"))
	check("polish sounds and storm ambience are registered", sound.SFX.has("footstep") and sound.SFX.has("impact") and sound.SFX.has("ricochet") and sound.SFX.has("shield_break") and sound.SFX.has("heartbeat") and sound.SFX.has("storm_ambience"), "sfx=%d" % sound.SFX.size())
	settings.render_scale = 1.0
	settings.apply()
	# Crouch shrinks the collision capsule, not just the camera.
	var ctrl_press := InputEventKey.new()
	ctrl_press.physical_keycode = KEY_CTRL
	ctrl_press.keycode = KEY_CTRL
	ctrl_press.pressed = true
	Input.parse_input_event(ctrl_press)
	await _wait_physics(8)
	var crouch_h: float = game.player._capsule.height
	var crouch_y: float = game.player._collision_shape.position.y
	var ctrl_release := InputEventKey.new()
	ctrl_release.physical_keycode = KEY_CTRL
	ctrl_release.keycode = KEY_CTRL
	ctrl_release.pressed = false
	Input.parse_input_event(ctrl_release)
	await _wait_physics(30)
	check("crouch changes the collision capsule", crouch_h < 1.5 and absf(crouch_y - crouch_h * 0.5) < 0.01 and is_equal_approx(game.player._capsule.height, 1.8), "crouch=%.2f y=%.2f stand=%.2f" % [crouch_h, crouch_y, game.player._capsule.height])
	# Aim zoom, ADS viewmodel alignment and sniper scope overlay.
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	var wheel := InputEventMouseButton.new()
	wheel.button_index = MOUSE_BUTTON_WHEEL_DOWN
	wheel.pressed = true
	game.player._input(wheel)
	game.player.change_zoom(1)
	game.player.change_zoom(5)
	check("mouse wheel changes zoom level", game.player.zoom_level == 2, "zoom=%d" % game.player.zoom_level)
	game.player.change_zoom(-9)
	game.player.slots.append({"id": "sniper", "rarity": 2, "mag": 5})
	game.player.switch_weapon(1)
	await _wait_physics(2)
	game.player.aiming = true
	game.player._process(0.016)
	check("sniper aim triggers scope overlay", game.player.is_using_scope() and game.player.viewmodel.visible == false, "scope=%s viewmodel=%s" % [str(game.player.is_using_scope()), str(game.player.viewmodel.visible)])
	game.player.aiming = false
	game.player._process(0.016)
	check("non-scope aim shows aligned viewmodel", game.player.viewmodel.visible, "visible=%s" % str(game.player.viewmodel.visible))
	game.player.slots.pop_back()
	game.player.current_slot = 0
	game.player.switch_timer = 0.0
	game.player.reloading = false
	game.player._rebuild_viewmodel()
	game.player.zoom_level = 0
	settings.aim_sensitivity = sens_before
	# Smarter AI features
	var ai_probe = game.enemies[0]
	var diff_before: float = settings.get_difficulty_scale()["damage"]
	settings.ai_difficulty = "hard"
	var diff_hard: float = settings.get_difficulty_scale()["damage"]
	settings.ai_difficulty = "normal"
	check("per-difficulty AI scales exist", diff_hard > diff_before and diff_hard > 1.2, "normal=%.2f hard=%.2f" % [diff_before, diff_hard])
	check("AI uses avoidance and cover search", ai_probe.nav_agent.avoidance_enabled and game.world.has_method("find_cover_point"), "avoidance=%s" % str(ai_probe.nav_agent.avoidance_enabled))
	# Pause settings panel and FPS overlay
	var pause_ok: bool = game.hud._pause != null and game.hud._pause_labels.has("sens") and game.hud._pause_labels.has("aim") and game.hud._pause_labels.has("volume") and game.hud._pause_labels.has("scale")
	var f3 := InputEventKey.new()
	f3.physical_keycode = KEY_F3
	f3.keycode = KEY_F3
	f3.pressed = true
	game.hud._unhandled_input(f3)
	check("pause settings panel and FPS overlay exist", pause_ok and game.hud._fps_visible, "pause=%s fps=%s" % [str(pause_ok), str(game.hud._fps_visible)])
	game.hud._on_pause_difficulty(2)
	var live_hard: bool = is_equal_approx(game.enemies[0].accuracy_scale, 1.25) and game.enemies[0].damage_scale > 0.4
	game.hud._on_pause_difficulty(1)
	check("pause difficulty applies live to rivals", live_hard, "accuracy=%.2f damage=%.2f" % [game.enemies[0].accuracy_scale, game.enemies[0].damage_scale])
	game.hud._unhandled_input(f3)
	# Park every rival for deterministic tests, then wake only the one under test.
	for i in game.enemies.size():
		var parked = game.enemies[i]
		parked.set_physics_process(false)
		parked.perception_timer = 999.0
		parked.loot_seek_cooldown = 999.0
		parked.global_position = Vector3(-90.0 + i * 2.0, -40.0, 0.0)
	# Shooting a rival
	var pair: Array = _find_clear_pair(game)
	var target_enemy = game.enemies[0]
	game.player.global_position = pair[0] + Vector3(0, 0.1, 0)
	var aim_dir: Vector3 = (pair[1] - pair[0])
	aim_dir.y = 0.0
	aim_dir = aim_dir.normalized()
	game.player.yaw = atan2(-aim_dir.x, -aim_dir.z)
	game.player.rotation.y = game.player.yaw
	game.player.pitch = 0.0
	game.player.velocity = Vector3.ZERO
	target_enemy.global_position = pair[1] + Vector3(0, 0.05, 0)
	await _wait_physics(3)
	target_enemy.global_position = Vector3(pair[1].x, game.player.global_position.y - 0.15, pair[1].z)
	await _wait_physics(1)
	var hp_before: float = target_enemy.hp + target_enemy.shield_val
	game.player._fire()
	await _wait_physics(1)
	var hp_after: float = target_enemy.hp + target_enemy.shield_val if is_instance_valid(target_enemy) else 0.0
	check("weapon damages rival", hp_after < hp_before, "before=%.1f after=%.1f" % [hp_before, hp_after])
	check("shots counted", game.player.shots_fired >= 1, "fired=%d hit=%d" % [game.player.shots_fired, game.player.shots_hit])
	check("hit flash and headshot marker trigger", target_enemy._hit_flash > 0.0 and game.player.last_hit_headshot, "flash=%.2f headshot=%s camy=%.2f eny=%.2f" % [target_enemy._hit_flash, str(game.player.last_hit_headshot), game.player.camera.global_position.y, target_enemy.global_position.y])
	# Every weapon's circular cone should hit a target straight ahead.
	game.player.velocity = Vector3.ZERO
	game.player.pitch = 0.0
	game.player.recoil_pitch = 0.0
	game.player.recoil_yaw = 0.0
	game.player.aiming = false
	game.player.spread_bloom = 0.0
	game.player.camera.rotation.x = 0.0
	game.player.camera.rotation.y = 0.0
	game.player.camera.rotation.z = 0.0
	target_enemy.hp = 500.0
	target_enemy.shield_val = 0.0
	target_enemy.global_position = Vector3(pair[1].x, game.player.global_position.y, pair[1].z)
	var aim_to: Vector3 = target_enemy.global_position - game.player.global_position
	aim_to.y = 0.0
	game.player.yaw = atan2(-aim_to.x, -aim_to.z)
	game.player.rotation.y = game.player.yaw
	await _wait_physics(1)
	var all_hit := true
	var hit_report: Array[String] = []
	for wid in Weapons.WEAPON_IDS:
		var wdef := Weapons.get_def(wid)
		game.player.slots.clear()
		game.player.slots.append({"id": wid, "rarity": 0, "mag": int(wdef["mag"])})
		game.player.current_slot = 0
		game.player.reloading = false
		game.player.switch_timer = 0.0
		game.player.fire_cooldown = 0.0
		game.player.spread_bloom = 0.0
		game.player.pitch = 0.0
		game.player.recoil_pitch = 0.0
		game.player.recoil_yaw = 0.0
		game.player.camera.rotation.x = 0.0
		game.player.camera.rotation.y = 0.0
		game.player.camera.rotation.z = 0.0
		var before_w: float = target_enemy.hp
		game.player._fire()
		await _wait_physics(1)
		var dealt: float = before_w - target_enemy.hp
		if dealt <= 0.0:
			all_hit = false
		hit_report.append("%s=%.1f" % [wid, dealt])
	check("every weapon hits straight ahead", all_hit, " ".join(hit_report))
	game.player.slots.clear()
	game.player.slots.append({"id": "pistol", "rarity": 0, "mag": 12})
	game.player.current_slot = 0
	game.player.reloading = false
	game.player.switch_timer = 0.0
	target_enemy.hp = 100.0
	target_enemy.shield_val = 0.0
	target_enemy.global_position = Vector3(-90.0, -40.0, 0.0)
	# Reload
	game.player.ammo_pool["light"] = 24
	game.player.slots[game.player.current_slot]["mag"] = 0
	game.player.start_reload()
	await _wait_physics(95)
	check("weapon reloads", int(game.player.slots[game.player.current_slot]["mag"]) > 0, "mag=%d" % int(game.player.slots[game.player.current_slot]["mag"]))
	# Pickup
	var loot_before: int = game.player.slots.size()
	var drop = game.loot_manager.spawn_loot(game.player.global_position + Vector3(1, 0, 0), {"kind": "weapon", "weapon_id": "smg", "rarity": 2, "display_name": "Rare Zippy SMG"})
	game.player.pickup_loot(drop)
	check("weapon pickup adds slot", game.player.slots.size() == loot_before + 1 and game.player.slots[game.player.current_slot]["id"] == "smg", "slots=%d" % game.player.slots.size())
	var ammo_drop = game.loot_manager.spawn_loot(game.player.global_position + Vector3(1, 0, 1), {"kind": "ammo", "weapon_id": "medium", "rarity": 0, "amount": 30, "display_name": "Medium Ammo"})
	game.player.pickup_loot(ammo_drop)
	check("ammo pickup adds reserve", int(game.player.ammo_pool["medium"]) >= 30, "medium=%d" % int(game.player.ammo_pool["medium"]))
	# Healing, shield and shield absorption
	game.player.health = 40.0
	game.player.bandages = 2
	game.player.medkits = 0
	game.player.use_heal()
	check("healing item restores health", game.player.health > 40.0 and game.player.bandages == 1, "hp=%.1f bandages=%d" % [game.player.health, game.player.bandages])
	game.player.shield = 0.0
	game.player.shield_items = 1
	game.player.use_shield()
	check("shield potion raises shield", game.player.shield == 50.0 and game.player.shield_items == 0, "shield=%.1f" % game.player.shield)
	var hp_before_shield: float = game.player.health
	game.player.take_damage(20.0, null, false)
	check("shield absorbs damage first", is_equal_approx(game.player.shield, 30.0) and is_equal_approx(game.player.health, hp_before_shield), "shield=%.1f hp=%.1f" % [game.player.shield, game.player.health])
	# AI navigation
	var nav_enemy = game.enemies[1]
	var nav_points: Array[Vector3] = game.world.get_spawn_points()
	var nav_start: Vector3 = nav_points[0]
	var nav_dest: Vector3 = nav_points[1]
	for sp in nav_points:
		var dd: float = sp.distance_to(nav_start)
		if dd > 14.0 and dd < 26.0:
			nav_dest = sp
			break
	nav_enemy.global_position = nav_start + Vector3(0, 0.1, 0)
	nav_enemy.set_physics_process(true)
	nav_enemy.state = "explore"
	nav_enemy.target = null
	nav_enemy.target_visible = false
	nav_enemy.move_target = nav_dest
	nav_enemy.move_retarget_timer = 999.0
	nav_enemy.loot_seek_cooldown = 999.0
	nav_enemy.perception_timer = 999.0
	await _wait_physics(12)
	var reachable: bool = nav_enemy.nav_agent.is_target_reachable()
	var next_pt: Vector3 = nav_enemy.nav_agent.get_next_path_position()
	await _wait_physics(140)
	var nav_moved: float = nav_enemy.global_position.distance_to(nav_start + Vector3(0, 0.1, 0))
	check("AI navigates with NavigationAgent3D", nav_moved > 2.5 and reachable and next_pt.distance_to(nav_start) > 0.2, "moved=%.2f reachable=%s next=%s" % [nav_moved, str(reachable), str(next_pt)])
	# AI can fight the player
	var pair2: Array = _find_clear_pair(game)
	var fighter = game.enemies[2]
	fighter.set_physics_process(true)
	fighter.weapon = {"id": "ar", "rarity": 0}
	var ar_def := Weapons.get_def("ar")
	fighter.ammo_in_mag = int(ar_def["mag"])
	fighter.stats = (fighter.stats as Dictionary).duplicate()
	fighter.stats["accuracy"] = 1.0
	fighter.stats["engage"] = 60.0
	fighter.stats["view"] = 70.0
	game.player.global_position = pair2[0] + Vector3(0, 0.1, 0)
	game.player.velocity = Vector3.ZERO
	game.player.health = 100.0
	game.player.shield = 0.0
	fighter.global_position = pair2[1] + Vector3(0, 0.05, 0)
	fighter.target = game.player
	fighter.target_visible = true
	fighter.state = "combat"
	fighter.reaction_timer = 0.0
	fighter.fire_cooldown = 0.0
	fighter.reload_timer = 0.0
	fighter.perception_timer = 999.0
	fighter.last_seen_pos = game.player.global_position
	await _wait_physics(70)
	check("AI shoots player", game.player.health < 100.0, "player hp=%.1f" % game.player.health)
	check("damage records attacker for direction marker", game.player.last_hit_from == fighter and game.player.last_hit_time > 0.0, "hit_time=%.2f" % game.player.last_hit_time)
	fighter.set_physics_process(false)
	fighter.global_position = Vector3(-90.0, -40.0, 0.0)
	# AI fights other AI
	var pair3: Array = _find_clear_pair(game)
	var attacker = game.enemies[3]
	var victim = game.enemies[4]
	attacker.set_physics_process(true)
	attacker.weapon = {"id": "ar", "rarity": 0}
	attacker.ammo_in_mag = int(ar_def["mag"])
	attacker.stats = (attacker.stats as Dictionary).duplicate()
	attacker.stats["accuracy"] = 1.0
	attacker.stats["engage"] = 60.0
	attacker.stats["view"] = 70.0
	attacker.global_position = pair3[0] + Vector3(0, 0.05, 0)
	victim.global_position = pair3[1] + Vector3(0, 0.05, 0)
	victim.hp = 100.0
	victim.shield_val = 0.0
	victim.set_physics_process(false)
	attacker.target = victim
	attacker.target_visible = true
	attacker.state = "combat"
	attacker.reaction_timer = 0.0
	attacker.fire_cooldown = 0.0
	attacker.reload_timer = 0.0
	attacker.perception_timer = 999.0
	attacker.last_seen_pos = victim.global_position
	var victim_hp: float = victim.hp
	await _wait_physics(70)
	check("AI fights other AI", (not is_instance_valid(victim)) or victim.hp < victim_hp, "victim hp %.1f" % (victim.hp if is_instance_valid(victim) else 0.0))
	attacker.set_physics_process(false)
	attacker.global_position = Vector3(-90.0, -40.0, 0.0)
	# Storm damage
	game.player.health = 100.0
	game.player.shield = 0.0
	game.player.global_position = Vector3(40, 0.1, 40)
	game.player.velocity = Vector3.ZERO
	game.storm.active = true
	game.storm.phase = "waiting"
	game.storm.timer = 999.0
	game.storm.dps = 20.0
	game.storm.current_radius = 2.0
	game.storm.current_center = Vector2.ZERO
	game.storm.safe_center = Vector2.ZERO
	game.storm.safe_radius = 2.0
	await _wait_physics(30)
	check("storm hurts player outside zone", game.player.health < 100.0, "hp=%.1f" % game.player.health)
	check("storm warning label shows outside the circle", game.hud._storm_warning.visible, "visible=%s" % str(game.hud._storm_warning.visible))
	var storm_victim = game.enemies[5]
	storm_victim.set_physics_process(false)
	storm_victim.hp = 100.0
	storm_victim.shield_val = 0.0
	storm_victim.global_position = Vector3(45, 0.05, 45)
	var sv_hp: float = storm_victim.hp
	await _wait_physics(30)
	check("storm hurts AI outside zone", (not is_instance_valid(storm_victim)) or storm_victim.hp < sv_hp, "hp=%.1f" % (storm_victim.hp if is_instance_valid(storm_victim) else 0.0))
	# Victory: eliminate every rival
	var pistol_points_before: int = profile.get_weapon_points("pistol")
	var weapon_damage_seen: bool = not game.player.weapon_damage.is_empty()
	game.storm.active = false
	for e in game.enemies.duplicate():
		if is_instance_valid(e):
			e.take_damage(9999.0, game.player, true)
	await _wait_physics(3)
	check("victory triggers", game.state == "won", "state=%s alive=%d" % [game.state, game.get_alive_count()])
	check("victory unlocks the champion character", settings.champion_unlocked)
	var stats: Dictionary = game.get_player_stats()
	check("victory stats", stats["placement"] == 1 and stats["total_players"] == 31)
	check("match stats include practice mode flag", game.get_player_stats().has("practice"))
	check("victory updates profile and result shows medals and XP", game.hud._result_stats.text.contains("Medals:") and game.hud._result_stats.text.contains("XP") and profile.total_matches >= 1, game.hud._result_stats.text.replace("\n", " | "))
	check("weapon use earns mastery points", weapon_damage_seen and profile.get_weapon_points("pistol") > pistol_points_before, "pistol=%d" % profile.get_weapon_points("pistol"))
	# Reload scene and test defeat
	game.queue_free()
	await _wait_physics(4)
	var game2 = game_scene.instantiate()
	root.add_child(game2)
	await _wait_physics(6)
	game2.start_match()
	await _wait_physics(4)
	game2.player.take_damage(9999.0, null)
	await _wait_physics(2)
	check("defeat triggers", game2.state == "lost", "state=%s placement=%d" % [game2.state, game2.enemies.size() + 1])
	game2.queue_free()
	await _wait_physics(4)
	# Warm-up range: five nearby rivals, no storm, and practice matches do not change the profile.
	profile.practice_next = true
	var game3 = game_scene.instantiate()
	root.add_child(game3)
	await _wait_physics(6)
	game3.start_match()
	await _wait_physics(3)
	check("warm-up range starts five rivals with no storm", game3.practice_mode and game3.enemies.size() == 5 and game3.total_players == 6 and not game3.storm.active and game3.state == "playing", "enemies=%d players=%d storm=%s" % [game3.enemies.size(), game3.total_players, str(game3.storm.active)])
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)
