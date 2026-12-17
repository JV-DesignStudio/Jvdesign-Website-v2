extends SceneTree
## Full-match pacing, door pathing and victory simulation for Stormcrest Royale.
## Run: godot --headless --fixed-fps 60 --path . -s tests/full_match.gd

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


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var settings = root.get_node("Settings")
	settings.match_bot_count = 10
	settings.storm_speed = 1.0
	settings.match_seed = 4242
	root.get_node("Lobby").in_match = false
	root.get_node("Profile").practice_next = false
	var game_scene = load("res://scenes/game.tscn")
	var game = game_scene.instantiate()
	root.add_child(game)
	await _wait_physics(6)
	game.start_match()
	await _wait_physics(4)
	for i in game.enemies.size():
		var e = game.enemies[i]
		e.set_physics_process(false)
		e.global_position = Vector3(-88.0 + i * 1.6, -30.0, -80.0)

	# Door pathing: walk one rival from outside a town house through the door to a point inside.
	var walker = game.enemies[0]
	var exterior := Vector3(-47.0, 0.1, -29.5)
	var interior := Vector3(-47.0, 0.1, -36.0)
	walker.global_position = exterior
	walker.set_physics_process(true)
	walker.state = "explore"
	walker.target = null
	walker.target_visible = false
	walker.move_target = interior
	walker.move_retarget_timer = 999.0
	walker.loot_seek_cooldown = 999.0
	walker.perception_timer = 999.0
	walker.nav_agent.target_position = interior
	await _wait_physics(6)
	var path_ok: bool = walker.nav_agent.is_target_reachable()
	var inside := false
	for frame in 360:
		await physics_frame
		walker.global_position.y = 0.1
		if absf(walker.global_position.x + 47.0) < 3.0 and absf(walker.global_position.z + 36.0) < 3.0:
			inside = true
			break
	check("AI path reaches interior target", path_ok, "reachable=%s" % str(path_ok))
	check("AI walks through a real house door", inside, "pos=%s" % str(walker.global_position))

	game.queue_free()
	await _wait_physics(4)

	# Full match: auto-aim the player and keep them alive while 20 rivals fight normally.
	var sim = game_scene.instantiate()
	root.add_child(sim)
	await _wait_physics(6)
	sim.start_match()
	await _wait_physics(2)
	Engine.time_scale = 3.0
	var frames := 0
	var no_target_frames := 0
	var chase_count := 0
	while sim.state == "playing" and sim.match_time < 660.0 and frames < 140000:
		frames += 1
		sim.player.health = 100.0
		sim.player.shield = 100.0
		sim.player.ammo_pool["light"] = 999
		sim.player.ammo_pool["medium"] = 999
		var best = null
		var best_dist := INF
		for e in sim.enemies:
			if not is_instance_valid(e) or not e.alive:
				continue
			var d: float = sim.player.global_position.distance_to(e.global_position)
			if d < best_dist:
				var eye: Vector3 = sim.player.camera.global_position
				var chest: Vector3 = e.global_position + Vector3(0, 1.1, 0)
				var q := PhysicsRayQueryParameters3D.create(eye, chest, 3, [sim.player.get_rid()])
				var hit: Dictionary = sim.world.get_world_3d().direct_space_state.intersect_ray(q)
				if hit.is_empty() or hit["collider"] == e:
					best_dist = d
					best = e
		if best == null:
			no_target_frames += 1
			if no_target_frames > 120 and not sim.enemies.is_empty():
				chase_count += 1
				var chase = sim.enemies[chase_count % sim.enemies.size()]
				for attempt in 18:
					var ang := float(chase_count) * 1.3 + float(attempt) * 0.37
					var radius := 2.6 if attempt < 9 else 4.0
					var candidate: Vector3 = chase.global_position + Vector3(cos(ang), 0.2, sin(ang)) * radius
					var eye_c := candidate + Vector3(0, 1.55, 0)
					var chest_c: Vector3 = chase.global_position + Vector3(0, 1.15, 0)
					var qc := PhysicsRayQueryParameters3D.create(eye_c, chest_c, 3, [sim.player.get_rid()])
					var hc: Dictionary = sim.world.get_world_3d().direct_space_state.intersect_ray(qc)
					if hc.is_empty() or hc["collider"] == chase:
						sim.player.global_position = candidate
						break
				no_target_frames = 0
		else:
			no_target_frames = 0
			var to: Vector3 = (best.global_position + Vector3(0, 1.1, 0)) - sim.player.camera.global_position
			sim.player.yaw = atan2(-to.x, -to.z)
			sim.player.pitch = atan2(to.y, Vector2(to.x, to.z).length())
			sim.player.rotation.y = sim.player.yaw
			sim.player.camera.rotation.x = sim.player.pitch
			if sim.player.fire_cooldown <= 0.0 and not sim.player.reloading and sim.player.switch_timer <= 0.0:
				if int(sim.player.slots[sim.player.current_slot]["mag"]) <= 0:
					sim.player._finish_reload()
				else:
					sim.player._fire()
		await physics_frame
	await physics_frame
	Engine.time_scale = 1.0
	var duration: float = sim.match_time
	var dbg := ""
	if sim.state != "won":
		for e in sim.enemies:
			if is_instance_valid(e) and e.alive:
				dbg += " [state=%s hp=%.0f shield=%.0f items=%d/%d pos=%s target=%s visible=%s storm_c=%s r=%.1f]" % [e.state, e.hp, e.shield_val, e.heal_items, e.shield_items, str(e.global_position), str(e.target != null), str(e.target_visible), str(sim.storm.current_center), sim.storm.current_radius]
		dbg += " [player pos=%s weapon=%s]" % [str(sim.player.global_position), str(sim.player.get_current_weapon_id())]
	check("full match ends in a win", sim.state == "won", "state=%s time=%.1fs frames=%d alive=%d%s" % [sim.state, duration, frames, sim.get_alive_count(), dbg])
	check("match finishes inside the storm window", duration >= 30.0 and duration <= 650.0, "time=%.1fs" % duration)
	check("full match leaves one ranger", sim.get_alive_count() == 1, "alive=%d" % sim.get_alive_count())
	var stats: Dictionary = sim.get_player_stats()
	check("end-to-end victory stats are populated", stats["placement"] == 1 and stats["total_players"] == 11, str(stats))
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)
