extends SceneTree
## Headless checks for island depth (weather, lake bridge, POI themes) and
## gun feel (DMR scope/model, muzzle flash, tracers, attachment pickups).
## Run: godot --headless --path . -s tests/world_depth.gd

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


func _run() -> void:
	var settings = root.get_node("Settings")
	var original_seed := int(settings.match_seed)
	var original_bots := int(settings.match_bot_count)
	settings.match_seed = 4242
	settings.match_bot_count = 6
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(6)
	var world = game.world
	check("weather presets exist and one is applied", world.WEATHER_PRESETS.size() == 4 and world.WEATHER_ORDER.has(world.get_weather()) and world.weather_title() != "", world.weather_title())
	var clear_energy := 1.0
	world.weather_id = "stormy"
	world._apply_weather()
	check("weather changes sun, sky and fog", absf(float(world._sun.light_energy) - 0.7) < 0.01 and absf(float(world._env.environment.fog_density) - 0.009) < 0.001 and world._sky_mat.sky_top_color.is_equal_approx(Color(0.22, 0.25, 0.34)), "energy=%.2f fog=%.3f" % [float(world._sun.light_energy), float(world._env.environment.fog_density)])
	world.weather_id = "golden"
	world._apply_weather()
	check("golden hour weather applies warm fog and sun", world._sun.light_color.r > world._sun.light_color.b and absf(float(world._sun.light_energy) - 1.15) < 0.01)
	world.weather_id = "stormy"
	world._apply_weather()
	check("stormy weather uses rain particles", world.get_weather_particle_kind() == "rain" and world.get_weather_particle_count() >= 60, "%s %d" % [world.get_weather_particle_kind(), world.get_weather_particle_count()])
	world.weather_id = "golden"
	world._apply_weather()
	check("golden weather uses drifting leaves", world.get_weather_particle_kind() == "leaves" and world.get_weather_particle_count() >= 30)
	world.weather_id = "misty"
	world._apply_weather()
	check("misty weather uses slow motes", world.get_weather_particle_kind() == "motes")
	world.weather_id = "stormy"
	world._apply_weather()
	var base_energy := float(world._sun.light_energy)
	world._lightning_timer = 0.0
	world._process(0.016)
	check("stormy weather fires lightning flashes", world._lightning_flash > 0.0 and float(world._sun.light_energy) > base_energy, "flash=%.2f energy=%.2f" % [world._lightning_flash, float(world._sun.light_energy)])
	var sound = root.get_node("Sound")
	sound.set_weather_ambience("stormy")
	check("weather ambience loops exist and set volume", sound._rain.stream != null and sound._weather_wind.stream != null and absf(float(sound._rain.volume_db) + 9.0) < 0.1, "rain_db=%.1f" % float(sound._rain.volume_db))
	sound.set_weather_ambience("clear")
	world.weather_id = "clear"
	world._apply_weather()
	clear_energy = float(world._sun.light_energy)
	check("themed landmark props and lake bridge were built", world.get_theme_prop_count() >= 40, "props=%d" % world.get_theme_prop_count())
	check("landmark count is eighteen with themed POIs", world.get_pois().size() == 18)

	game.start_match()
	await _wait_physics(3)
	var player = game.player
	player.health = 100.0
	check("attachment state starts empty", not player.has_extended_mag and not player.has_grip and not player.has_laser)
	check("base pistol magazine is 12", player._mag_size(Weapons.get_def("pistol")) == 12)
	var mag_loot = game.loot_manager.spawn_loot(player.global_position + Vector3(1.0, 0, 0), {"kind": "attachment", "weapon_id": "extended_mag", "rarity": 0, "display_name": "Extended Mag"})
	player.pickup_loot(mag_loot)
	check("extended mag attachment grows every magazine", player.has_extended_mag and player._mag_size(Weapons.get_def("pistol")) == 18 and player._mag_size(Weapons.get_def("dmr")) == 12, "pistol=%d dmr=%d" % [player._mag_size(Weapons.get_def("pistol")), player._mag_size(Weapons.get_def("dmr"))])
	var grip_loot = game.loot_manager.spawn_loot(player.global_position + Vector3(1.2, 0, 0), {"kind": "attachment", "weapon_id": "grip", "rarity": 0, "display_name": "Tactical Grip"})
	player.pickup_loot(grip_loot)
	var laser_loot = game.loot_manager.spawn_loot(player.global_position + Vector3(1.4, 0, 0), {"kind": "attachment", "weapon_id": "laser", "rarity": 0, "display_name": "Laser Sight"})
	player.pickup_loot(laser_loot)
	check("grip and laser attachments apply", player.has_grip and player.has_laser)
	player.aiming = false
	player.has_laser = false
	var spread_no_laser: float = float(player._current_spread_radians())
	player.has_laser = true
	var spread_with_laser: float = float(player._current_spread_radians())
	check("laser sight tightens bullet spread", spread_with_laser < spread_no_laser and absf(spread_with_laser / maxf(spread_no_laser, 0.0001) - 0.65) < 0.08, "%.4f -> %.4f" % [spread_no_laser, spread_with_laser])

	var attach_seen := false
	for i in 240:
		var item: Dictionary = game.loot_manager._roll_item(game.rng, 0)
		if str(item.get("kind", "")) == "attachment":
			attach_seen = true
			break
	check("loot table can roll attachment pickups", attach_seen)
	check("attachment names are readable", Weapons.attachment_name("extended_mag") == "Extended Mag" and Weapons.attachment_name("laser") == "Laser Sight")

	var dmr_loot = load("res://scenes/loot.tscn").instantiate()
	dmr_loot.configure({"kind": "weapon", "weapon_id": "dmr", "rarity": 3, "display_name": "Epic Crestfall DMR"})
	root.add_child(dmr_loot)
	await _wait_physics(1)
	check("DMR has its own merged ground loot model", dmr_loot._pivot.get_child_count() == 1 and dmr_loot._pivot.get_child(0).mesh != null and dmr_loot._pivot.get_child(0).mesh.get_surface_count() >= 1 and dmr_loot.get_pickup_text().contains("Crestfall DMR"), str(dmr_loot._pivot.get_child_count()))
	dmr_loot.queue_free()
	await _wait_physics(1)

	player.slots.clear()
	player.slots.append({"id": "dmr", "rarity": 1, "mag": 8})
	player.current_slot = 0
	player.alive = true
	player.aiming = true
	check("DMR uses the scope overlay", player.is_using_scope())
	player.aiming = false
	player._rebuild_viewmodel()
	check("attachments add visible viewmodel parts", player._vm_model.get_child_count() >= 8, str(player._vm_model.get_child_count()))
	player.slots.clear()
	player.slots.append({"id": "shotgun", "rarity": 0, "mag": 5})
	player.current_slot = 0
	player._rebuild_viewmodel()
	player.fire_cooldown = 0.0
	player._fire()
	check("shotgun muzzle flash is larger", player._muzzle_flash.scale.x > 1.3, "%.2f" % player._muzzle_flash.scale.x)
	player.slots.clear()
	player.slots.append({"id": "pistol", "rarity": 0, "mag": 18})
	player.current_slot = 0
	player._rebuild_viewmodel()
	player.fire_cooldown = 0.0
	player._fire()
	check("pistol muzzle flash is compact", player._muzzle_flash.scale.x < 1.0, "%.2f" % player._muzzle_flash.scale.x)

	game.queue_free()
	await _wait_physics(3)
	settings.match_seed = original_seed
	settings.match_bot_count = original_bots
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
