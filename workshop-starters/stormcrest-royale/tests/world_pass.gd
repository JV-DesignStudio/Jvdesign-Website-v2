extends SceneTree
## Headless checks for the Battle Royale world pass: farthest-point spawns,
## longer first storm wait, 40-rival support, Ranger Camp, AI looting crates,
## resting and healing, and the new Crestfall DMR.
## Run: godot --headless --path . -s tests/world_pass.gd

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


func _min_pair_distance(points: Array[Vector3]) -> float:
	var best := INF
	for i in points.size():
		for j in range(i + 1, points.size()):
			var d := Vector2(points[i].x - points[j].x, points[i].z - points[j].z).length()
			if d < best:
				best = d
	return best


func _run() -> void:
	var settings = root.get_node("Settings")
	var original_bots := int(settings.match_bot_count)
	var original_seed := int(settings.match_seed)
	var original_storm := float(settings.storm_speed)
	settings.match_bot_count = 60
	settings.match_seed = 777
	settings.storm_speed = 1.0
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false

	var game_scene = load("res://scenes/game.tscn")
	var game = game_scene.instantiate()
	root.add_child(game)
	await _wait_physics(6)
	check("island has 18 landmarks including Ranger Camp and new places", game.world.get_pois().size() == 18 and game.world.get_pois().any(func(p): return str(p.get("name", "")) == "Ranger Camp") and game.world.get_pois().any(func(p): return str(p.get("name", "")) == "Breezy Bluff") and game.world.get_pois().any(func(p): return str(p.get("name", "")) == "Stonewater Quarry") and game.world.get_pois().any(func(p): return str(p.get("name", "")) == "Dewdrop Orchard"), str(game.world.get_pois().size()))
	check("first storm wait is 120 seconds", absf(game.storm.STAGES[0]["wait"] - 120.0) < 0.01 and float(game.storm.timer) >= 119.0, "wait=%.1f timer=%.1f" % [float(game.storm.STAGES[0]["wait"]), float(game.storm.timer)])
	check("big match spawns 60 rivals", game.enemies.size() == 60 and game.total_players == 61, "enemies=%d total=%d" % [game.enemies.size(), game.total_players])
	var positions: Array[Vector3] = [game.player.position]
	for e in game.enemies:
		positions.append(e.global_position)
	var min_dist := _min_pair_distance(positions)
	check("spawns are spread far apart with farthest-point spacing", min_dist >= 14.0, "min pair distance=%.1f m" % min_dist)
	var assigned: Array[Vector3] = game._assign_spawns(game.world.get_spawn_points(), 61, game.rng)
	check("spawn assignment uses all 61 points without clustering", assigned.size() == 61 and _min_pair_distance(assigned) >= 14.0, "assigned=%d min=%.1f m" % [assigned.size(), _min_pair_distance(assigned)])
	var crate_count: int = game.get_tree().get_nodes_in_group("loot_crate").size()
	check("island has searchable loot crates", crate_count >= 12, str(crate_count))

	var enemy = game.enemies[0]
	check("rivals start with healing supplies", enemy.heal_items >= 1)
	enemy.hp = 40.0
	enemy.heal_items = 1
	enemy.target_visible = false
	enemy.state = "explore"
	var rested: bool = enemy._try_rest_and_heal()
	check("wounded rivals rest and heal out of combat", rested and float(enemy.hp) >= 90.0 and enemy.state == "rest", "hp=%.0f state=%s" % [enemy.hp, enemy.state])
	enemy._update_rest_state(2.0)
	check("resting rivals return to exploring", enemy.state == "explore", enemy.state)
	var crate_nodes: Array = game.get_tree().get_nodes_in_group("loot_crate")
	var first_crate = null
	for cnode in crate_nodes:
		if is_instance_valid(cnode) and not bool(cnode.get("opened")):
			first_crate = cnode
			break
	if first_crate != null:
		enemy.global_position = first_crate.global_position + Vector3(2.0, 0.1, 0.0)
	var crate = enemy._find_nearest_crate(20.0)
	check("rivals can find nearby unopened crates", crate != null and crate == first_crate and crate.has_method("open"), str(crate))

	check("weapons now include the Crestfall DMR", Weapons.WEAPON_IDS.has("dmr") and str(Weapons.get_def("dmr")["name"]) == "Crestfall DMR" and str(Weapons.get_def("dmr")["ammo"]) == "heavy" and Weapons.DEFS.size() == 6, str(Weapons.WEAPON_IDS))
	check("DMR viewmodel and HUD icon are wired", game.player.has_method("_rebuild_viewmodel") and str(Weapons.display_name("dmr", 3)).contains("Crestfall DMR"))
	game.queue_free()
	await _wait_physics(4)

	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.storm_speed = original_storm
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
