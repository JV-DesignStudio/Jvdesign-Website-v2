extends SceneTree
## Headless checks for the Stormcrest performance pass: shared loot and rival
## meshes/materials, distance culling, quality switching, lighter world weather
## and the reduced loot budget.
## Run: godot --headless --fixed-fps 60 --path . -s tests/performance.gd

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


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var settings = root.get_node("Settings")
	var original_quality := int(settings.quality)
	var original_scale := float(settings.render_scale)
	var original_shadows := bool(settings.shadows)
	var original_bots := int(settings.match_bot_count)
	settings.match_bot_count = 6
	settings.match_seed = 4242
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(6)

	check("full match loot budget is lighter", game.loot_manager.total_spawned >= 150 and game.loot_manager.total_spawned <= 240, "loot=%d" % game.loot_manager.total_spawned)

	var data := {"kind": "weapon", "weapon_id": "ar", "rarity": 1, "display_name": "Uncommon Ranger AR"}
	var loot_a = game.loot_manager.spawn_loot(game.player.global_position + Vector3(2.0, 0.0, 0.0), data)
	var loot_b = game.loot_manager.spawn_loot(game.player.global_position + Vector3(4.0, 0.0, 0.0), data)
	await _wait_physics(2)
	var mesh_a = loot_a._pivot.get_child(0) as MeshInstance3D
	var mesh_b = loot_b._pivot.get_child(0) as MeshInstance3D
	check("loot pickups merge their model into one mesh", mesh_a != null and mesh_b != null and loot_a._pivot.get_child_count() == 1 and loot_b._pivot.get_child_count() == 1 and mesh_a.mesh != null and mesh_b.mesh != null)
	check("loot models cull with distance and skip shadows", mesh_a.visibility_range_end > 0.0 and mesh_a.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_OFF, "range=%.1f" % mesh_a.visibility_range_end)

	var crates: Array = game.get_tree().get_nodes_in_group("loot_crate")
	if not crates.is_empty():
		var crate = crates[0]
		var idle_off: bool = not crate.is_processing()
		crate.open(game)
		await _wait_physics(3)
		check("unopened loot crates idle without per-frame processing", idle_off and crate.opened and crate._lid.rotation.x < -0.01, "lid=%.2f" % crate._lid.rotation.x)
	else:
		check("unopened loot crates idle without per-frame processing", false, "no crates")

	var e1 = game.enemies[0]
	var e2 = game.enemies[1]
	check("rivals merge body and limbs into a few meshes", e1._mesh_parts.size() >= 4 and e1._mesh_parts.size() <= 8, "meshes=%d" % e1._mesh_parts.size())
	check("each rival keeps a small material set for hit flash", e1._visual_mats.size() <= 8 and e1._part_mats.size() <= 16, "mats=%d" % e1._visual_mats.size())
	var all_cull := true
	for part in e1._mesh_parts:
		if part.visibility_range_end <= 0.0:
			all_cull = false
	check("rival body parts have distance ranges", all_cull)
	check("world batches static meshes into fewer draws", game.world.static_batch_source_meshes > 500 and game.world.static_batch_count < 220, "%d meshes -> %d batches" % [game.world.static_batch_source_meshes, game.world.static_batch_count])

	settings.quality = 0
	game.apply_quality()
	check("low quality turns off rival avoidance and shortens ranges", not e1.nav_agent.avoidance_enabled and e1._mesh_parts[0].visibility_range_end <= 74.0, "range=%.0f" % e1._mesh_parts[0].visibility_range_end)
	settings.quality = 2
	game.apply_quality()
	check("high quality restores rival avoidance and longer ranges", e1.nav_agent.avoidance_enabled and e1._mesh_parts[0].visibility_range_end >= 100.0, "range=%.0f" % e1._mesh_parts[0].visibility_range_end)

	settings.shadows = true
	settings.quality = 0
	game.apply_quality()
	var world = game.world
	check("low quality uses one short shadow split", world._sun.shadow_enabled and world._sun.directional_shadow_mode == DirectionalLight3D.SHADOW_ORTHOGONAL and absf(world._sun.directional_shadow_max_distance - 52.0) < 0.1, "distance=%.0f" % world._sun.directional_shadow_max_distance)
	settings.quality = 2
	game.apply_quality()
	check("high quality uses two longer shadow splits", world._sun.directional_shadow_mode == DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS and absf(world._sun.directional_shadow_max_distance - 96.0) < 0.1, "distance=%.0f" % world._sun.directional_shadow_max_distance)

	world.weather_id = "stormy"
	world._apply_weather()
	settings.quality = 0
	world.refresh_quality()
	var low_weather := int(world._weather_mmi.multimesh.visible_instance_count)
	check("low quality trims weather particles", low_weather > 0 and low_weather < world.get_weather_particle_count(), "%d of %d" % [low_weather, world.get_weather_particle_count()])
	settings.quality = 2
	world.refresh_quality()
	check("high quality draws the full weather particle set", int(world._weather_mmi.multimesh.visible_instance_count) == -1)

	settings.quality = original_quality
	settings.render_scale = original_scale
	settings.shadows = original_shadows
	settings.match_bot_count = original_bots
	game.queue_free()
	await _wait_physics(2)
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)
