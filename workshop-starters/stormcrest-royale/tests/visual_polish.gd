extends SceneTree
## Headless checks for the visual polish pass: taller grounded trees, grounded
## landmark signs, visible laser beam, non-scope ADS framing, richer compass,
## minimap, full map and HUD widgets.
## Run: godot --headless --fixed-fps 60 --path . -s tests/visual_polish.gd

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
	var original_bots := int(settings.match_bot_count)
	var original_seed := int(settings.match_seed)
	settings.match_bot_count = 2
	settings.match_seed = 8080
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(8)
	var world = game.world

	# Taller pine trees and grounded branches.
	var tallest_trunk := 0.0
	var tallest_tier := 0.0
	var veg = world.get("_veg")
	if veg != null:
		for child in veg.get_children():
			if child is MultiMeshInstance3D and child.multimesh != null and child.multimesh.mesh is CylinderMesh:
				var h: float = float((child.multimesh.mesh as CylinderMesh).height)
				if h >= 5.0:
					tallest_trunk = maxf(tallest_trunk, h)
				else:
					tallest_tier = maxf(tallest_tier, h)
	check("trees have tall trunks and canopy tiers", tallest_trunk >= 5.0 and tallest_tier >= 4.8, "trunk=%.1f tier=%.1f" % [tallest_trunk, tallest_tier])

	# Landmark labels are attached to grounded signposts, not floating high in the sky.
	var labels: Array = []
	for child in world.get_children():
		if child is Label3D:
			labels.append(child)
	var max_label_y := 0.0
	for label in labels:
		max_label_y = maxf(max_label_y, float(label.position.y))
	check("landmark labels sit on grounded signs", labels.size() >= 16 and max_label_y < 10.0, "labels=%d max_y=%.1f" % [labels.size(), max_label_y])

	# Compass, minimap, map overlay and HUD widgets exist.
	check("compass has heading pill and decluttered markers", game.hud.compass.get("_pill") != null and game.hud.compass.has_method("_compass_label"), "")
	check("minimap has diamond markers and forest dots", game.hud.minimap.has_method("_diamond") and game.hud.minimap.has_method("_biome_tint"), "")
	check("full map has shell flag and safe-route helper hooks", game.hud.map_overlay.has_method("_set_shell_map_flag") and game.hud.map_overlay.has_method("_draw_label"), "")
	check("HUD has weapon stats and map title labels", game.hud.get("_weapon_stats_label") != null and game.hud.get("_map_title_label") != null, "")

	# Map and minimap draw without errors.
	game.hud.minimap.queue_redraw()
	game.hud.map_overlay.set_open(true)
	game.hud.map_overlay.queue_redraw()
	await _wait_physics(2)
	game.hud.map_overlay.set_open(false)
	check("map overlay opens and closes cleanly", not game.hud.map_overlay.open)

	# Laser beam renders when Laser Sight is collected.
	game.start_match()
	await _wait_physics(20)
	var player = game.player
	for e in game.enemies:
		e.set_physics_process(false)
		e.set_process(false)
	player.alive = true
	player.input_enabled = true
	player.has_laser = true
	if player.slots.is_empty():
		player.slots = [{"id": "pistol", "rarity": 0, "mag": 12}]
	player._update_laser_beam()
	await _wait_physics(2)
	var beam = player.get("_laser_beam")
	var dot = player.get("_laser_dot")
	var beam_ok: bool = beam != null and dot != null and beam.visible and dot.visible and beam.global_position.distance_to(player.camera.global_position) > 0.5
	var emissive: bool = beam != null and beam.material_override is StandardMaterial3D and (beam.material_override as StandardMaterial3D).emission_enabled
	check("Laser Sight draws a visible emissive beam and dot", beam_ok and emissive, "visible=%s" % str(beam_ok))

	# Non-scope ADS keeps the world zoomed while moving the gun to the lower right.
	player.slots[0] = {"id": "ar", "rarity": 0, "mag": 30}
	player.current_slot = 0
	player._rebuild_viewmodel()
	settings.fov = 76.0
	player.aiming = true
	player._process(0.5)
	var ads_offset: Vector3 = player._ads_view_offset()
	check("non-scope ADS zooms the world and offsets the gun", player.camera.fov < 58.0 and ads_offset.x > 0.1 and ads_offset.y < -0.2 and player.viewmodel.visible, "fov=%.1f offset=%s" % [player.camera.fov, str(ads_offset)])
	player.aiming = false

	game.queue_free()
	await _wait_physics(2)
	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
