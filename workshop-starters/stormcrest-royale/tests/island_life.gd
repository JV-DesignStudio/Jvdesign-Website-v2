extends SceneTree
## Headless checks for the island life update: walkable hills, three new places,
## better spawns, map data and the 60-rival island.
## Run: godot --headless --path . -s tests/island_life.gd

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
	settings.match_seed = 1234
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(6)
	var world = game.world
	var pois: Array = world.get_pois()
	check("island has 18 landmarks", pois.size() == 18, str(pois.size()))
	check("new places exist", ["Breezy Bluff", "Stonewater Quarry", "Dewdrop Orchard"].all(func(n): return pois.any(func(p): return str(p.get("name", "")) == n)))
	var hills: Array = world.get_hills()
	check("island has four hills", hills.size() == 4, str(hills.size()))
	var slope_ok := true
	for hill in hills:
		var hp: Vector2 = hill["pos"]
		var rad: float = float(hill["radius"])
		var peak: float = float(hill["height"])
		if absf(world.terrain_height_at(hp.x, hp.y) - peak) > 0.05:
			slope_ok = false
		var edge_h: float = world.terrain_height_at(hp.x + rad * 0.9, hp.y)
		if edge_h <= 0.0:
			slope_ok = false
	check("hill height field matches peaks and slopes", slope_ok)
	var max_slope_deg := 0.0
	for hill in hills:
		var hp: Vector2 = hill["pos"]
		var rad: float = float(hill["radius"])
		var peak_h: float = float(hill["height"])
		var max_slope: float = peak_h * 0.5 * PI / rad
		max_slope_deg = maxf(max_slope_deg, rad_to_deg(atan(max_slope)))
	check("hill slopes are walkable (under 45 degrees)", max_slope_deg < 43.0, "%.1f deg" % max_slope_deg)
	var concave_count := 0
	for child in world._obstacles.get_children():
		if child is CollisionShape3D and child.shape is ConcavePolygonShape3D:
			concave_count += 1
	check("hills use sloped mesh colliders instead of block walls", concave_count >= 4, str(concave_count))
	var points: Array[Vector3] = world.get_spawn_points()
	var on_hill_spawn := false
	for sp in points:
		if sp.y > 0.5:
			on_hill_spawn = true
			break
	check("spawn field is large and follows the terrain height", points.size() >= 600 and on_hill_spawn, "%d points" % points.size())
	check("lake helpers are available to the map", world.get_lake_center() == Vector2(0, 58) and absf(float(world.get_lake_radius()) - 12.5) < 0.01)
	var summit_loot := false
	for lp in world.get_loot_points():
		if float(lp["pos"].y) > 3.0:
			summit_loot = true
			break
	check("hill summits hold a loot reward", summit_loot)
	check("map overlay draws terrain terrain, hills and icons", game.hud.map_overlay.has_method("_poi_sides") and game.hud.map_overlay.has_method("_poi_points") and game.hud.minimap != null)

	# Walk up the first hill as the player.
	game.start_match()
	await _wait_physics(3)
	for e in game.enemies:
		e.set_physics_process(false)
		e.set_process(false)
	var player = game.player
	player.health = 100.0
	var hill0: Dictionary = hills[0]
	var hp0: Vector2 = hill0["pos"]
	var rad0: float = float(hill0["radius"])
	var start_p := hp0 + Vector2(rad0 * 0.85, 0.0)
	player.global_position = Vector3(start_p.x, world.terrain_height_at(start_p.x, start_p.y) + 0.35, start_p.y)
	player.velocity = Vector3.ZERO
	player.touch_mode = true
	player.touch_move = Vector2(0.0, -1.0)
	var dir2 := (hp0 - start_p).normalized()
	player.yaw = atan2(-dir2.x, -dir2.y)
	player.rotation.y = player.yaw
	var start_y: float = player.global_position.y
	for i in 150:
		await physics_frame
		if player.global_position.y > start_y + 2.2:
			break
	check("player can walk up the hill", player.global_position.y > start_y + 2.0, "y %.1f -> %.1f" % [start_y, player.global_position.y])

	game.queue_free()
	await _wait_physics(4)
	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
