extends SceneTree
## Headless checks for AI difficulty presets, squad pressure, late-game hunting
## and full-match pacing across Easy, Normal and Hard.
## Run: godot --headless --fixed-fps 60 --path . -s tests/ai_difficulty.gd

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


func _run() -> void:
	var settings = root.get_node("Settings")
	var profile = root.get_node("Profile")
	profile.practice_next = false
	root.get_node("Lobby").in_match = false
	var original_difficulty: String = str(settings.ai_difficulty)
	var original_bots: int = int(settings.match_bot_count)
	var original_seed: int = int(settings.match_seed)
	var original_storm: float = float(settings.storm_speed)

	settings.ai_difficulty = "easy"
	var easy: Dictionary = settings.get_difficulty_scale()
	settings.ai_difficulty = "normal"
	var normal: Dictionary = settings.get_difficulty_scale()
	settings.ai_difficulty = "hard"
	var hard: Dictionary = settings.get_difficulty_scale()
	var all_keys := true
	for k in ["accuracy", "damage", "fire_rate", "speed", "reaction", "engage", "squad", "pressure"]:
		if not (easy.has(k) and normal.has(k) and hard.has(k)):
			all_keys = false
	check("difficulty presets carry all eight scales", all_keys, str(hard))
	check("easy, normal and hard scale firepower in order", easy["accuracy"] < normal["accuracy"] and normal["accuracy"] < hard["accuracy"] and easy["damage"] < normal["damage"] and normal["damage"] < hard["damage"] and easy["fire_rate"] < normal["fire_rate"] and normal["fire_rate"] < hard["fire_rate"])
	check("reaction speed gets faster from easy to hard", easy["reaction"] > normal["reaction"] and normal["reaction"] > hard["reaction"])
	check("squad pressure and late-game pressure rise with difficulty", easy["squad"] < normal["squad"] and normal["squad"] < hard["squad"] and easy["pressure"] < normal["pressure"] and normal["pressure"] < hard["pressure"])
	check("difficulty labels explain each preset", ease_labels(settings))

	var game_scene = load("res://scenes/game.tscn")
	settings.match_bot_count = 6
	settings.match_seed = 4242
	settings.storm_speed = 1.0
	settings.ai_difficulty = "hard"
	var game = game_scene.instantiate()
	root.add_child(game)
	await _wait_physics(5)
	game.start_match()
	await _wait_physics(3)
	check("rivals apply the hard preset scales", _approx(game.enemies[0].accuracy_scale, 1.25) and _approx(game.enemies[0].reaction_scale, 0.8) and _approx(game.enemies[0].squad_scale, 1.0) and _approx(game.enemies[0].pressure_scale, 1.25), "acc=%.2f react=%.2f squad=%.2f pressure=%.2f" % [game.enemies[0].accuracy_scale, game.enemies[0].reaction_scale, game.enemies[0].squad_scale, game.enemies[0].pressure_scale])
	for e in game.enemies:
		e.set_physics_process(false)
	var scout = game.enemies[0]
	var ally = game.enemies[1]
	var storm_ally = game.enemies[2]
	scout.global_position = Vector3(-20.0, 0.1, 20.0)
	ally.global_position = Vector3(-16.0, 0.1, 20.0)
	storm_ally.global_position = Vector3(-18.0, 0.1, 20.0)
	game.player.global_position = Vector3(-20.0, 0.1, 10.0)
	scout.target = game.player
	scout.target_visible = true
	scout.state = "combat"
	scout.last_seen_pos = game.player.global_position
	ally.state = "explore"
	ally.target = null
	ally.flank_sign = -1.0
	storm_ally.state = "storm"
	check("count_allies_near finds nearby rivals", game.count_allies_near(scout, 22.0) >= 2, str(game.count_allies_near(scout, 22.0)))
	game.share_target_with_squad(scout, game.player, game.player.global_position)
	check("squad call sends an ally to investigate and flank", ally.state == "investigate" and ally.target == game.player and ally.investigate_timer > 0.0 and ally.investigate_pos.distance_to(game.player.global_position) < 14.0, "state=%s pos=%s" % [ally.state, str(ally.investigate_pos)])
	check("squad call never pulls a storm runner out of the storm", storm_ally.state == "storm")
	ally.state = "explore"
	ally.target = null
	scout.target = null
	scout.target_visible = false
	game.share_target_with_squad(scout, null, game.player.global_position)
	check("squad call is ignored when the scout has no live target", ally.state == "explore")

	var hunt: Vector3 = game.get_nearest_hunt_point(scout.global_position, scout, game.rng)
	check("late-game hunt point targets the nearest opponent inside the island", hunt != Vector3.ZERO and hunt.distance_to(game.player.global_position) < 20.0, str(hunt))
	var saved_idle: float = float(scout._idle_time)
	scout.state = "explore"
	scout.target = null
	scout.target_visible = false
	scout._idle_time = 40.0
	var before_target: Vector3 = scout.move_target
	scout._update_explore_state(0.016)
	check("long quiet stretches trigger a hunt instead of idle wandering", scout._idle_time == 0.0 and scout.move_target != before_target, "target=%s" % str(scout.move_target))
	scout._idle_time = saved_idle
	game.queue_free()
	await _wait_physics(4)

	# Full match across each difficulty: auto-aim player, 8 rivals, target pacing.
	for diff in ["easy", "normal", "hard"]:
		settings.ai_difficulty = diff
		settings.match_bot_count = 8
		settings.match_seed = 5150
		settings.storm_speed = 1.0
		var sim = game_scene.instantiate()
		root.add_child(sim)
		await _wait_physics(6)
		sim.start_match()
		await _wait_physics(2)
		Engine.time_scale = 3.0
		var frames := 0
		var no_target_frames := 0
		var chase_count := 0
		var saw_combat := false
		while sim.state == "playing" and sim.match_time < 660.0 and frames < 140000:
			frames += 1
			sim.player.health = 100.0
			sim.player.shield = 100.0
			sim.player.ammo_pool["light"] = 999
			sim.player.ammo_pool["medium"] = 999
			for e in sim.enemies:
				if is_instance_valid(e) and e.alive and (e.state == "combat" or e.state == "retreat"):
					saw_combat = true
					break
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
		var alive: int = sim.get_alive_count()
		var remain := ""
		if sim.state != "won":
			for e in sim.enemies:
				if is_instance_valid(e) and e.alive:
					remain += " [state=%s hp=%.0f pos=%s target=%s]" % [e.state, e.hp, str(e.global_position), str(e.target != null)]
		check("full match finishes on %s" % diff, sim.state == "won", "state=%s time=%.1fs frames=%d alive=%d%s" % [sim.state, duration, frames, alive, remain])
		check("match pacing on %s stays inside the target window" % diff, duration >= 30.0 and duration <= 650.0, "time=%.1fs" % duration)
		check("rival pack pressure appears on %s" % diff, saw_combat and alive == 1, "combat=%s alive=%d" % [str(saw_combat), alive])
		sim.queue_free()
		await _wait_physics(4)

	settings.ai_difficulty = original_difficulty
	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.storm_speed = original_storm
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _approx(a: float, b: float, eps: float = 0.02) -> bool:
	return absf(a - b) <= eps


func ease_labels(settings) -> bool:
	var ok := true
	for diff in ["easy", "normal", "hard"]:
		settings.ai_difficulty = diff
		var text: String = settings.difficulty_label()
		if not text.begins_with(diff.capitalize() + ":") or text.length() < 20:
			ok = false
	return ok


func _initialize() -> void:
	call_deferred("_run")
