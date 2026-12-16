extends SceneTree
## Headless checks for the Training Range, Bot Lobby settings and fair spawns.
## Run: godot --headless --path . -s tests/modes.gd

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
	var lobby = root.get_node("Lobby")
	var profile = root.get_node("Profile")
	profile.practice_next = false
	lobby.in_match = false
	var original := {
		"bots": settings.match_bot_count, "storm": settings.storm_speed, "seed": settings.match_seed,
		"preset": settings.lobby_preset, "best": settings.training_best_score, "difficulty": settings.ai_difficulty
	}
	settings.match_bot_count = 4
	settings.storm_speed = 2.0
	settings.match_seed = 4242
	settings.ai_difficulty = "normal"

	var main = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await _wait_physics(4)
	check("main menu exposes Target Range and Bot Lobby", main.has_method("_on_target_range") and main.has_method("_on_bot_lobby_button") and main._bot_lobby_layer != null, "lobby_layer=%s" % str(main._bot_lobby_layer != null))
	main.apply_bot_preset("quick")
	check("Bot Lobby presets apply", settings.match_bot_count == 10 and is_equal_approx(settings.storm_speed, 1.0) and settings.lobby_preset == "quick", "bots=%d preset=%s" % [settings.match_bot_count, settings.lobby_preset])
	settings.match_bot_count = 4
	settings.storm_speed = 2.0
	main.queue_free()
	await _wait_physics(3)

	var training = load("res://scenes/training.tscn").instantiate()
	root.add_child(training)
	await _wait_physics(4)
	check("training range loads with 4 targets and 5 weapons", training.targets.size() == 4 and training.player.slots.size() == 5 and training.state == "ready", "targets=%d slots=%d state=%s" % [training.targets.size(), training.player.slots.size(), training.state])
	training.start_training()
	await _wait_physics(2)
	check("training starts with input enabled", training.state == "playing" and training.player.input_enabled)
	var target = training.targets[0]
	target.take_damage(30.0, training.player, true)
	check("training target records damage and flashes", target.total_damage >= 30.0 and target._flash > 0.0, "damage=%.1f flash=%.2f" % [target.total_damage, target._flash])
	training.player.shots_fired = 7
	training.player.shots_hit = 5
	training.reset_stats()
	check("training reset clears player and target stats", training.player.shots_fired == 0 and training.player.shots_hit == 0 and is_equal_approx(target.total_damage, 0.0) and target.hp == target.max_hp)
	training.start_drill()
	training.player.damage_dealt = 140.0
	training.player.headshots = 2
	training.finish_drill()
	check("training drill scores and saves best", settings.training_best_score >= 190 and not training._drill_active, "best=%d" % settings.training_best_score)
	training.queue_free()
	await _wait_physics(3)

	var game1 = load("res://scenes/game.tscn").instantiate()
	root.add_child(game1)
	await _wait_physics(5)
	var spawn_a: Vector3 = game1.player.global_position
	check("bot lobby count and seed apply to a match", game1.enemies.size() == 4 and game1.total_players == 5 and game1._world_seed == 4242, "enemies=%d players=%d seed=%d" % [game1.enemies.size(), game1.total_players, game1._world_seed])
	var spawns: Array[Vector3] = [spawn_a]
	for enemy in game1.enemies:
		spawns.append(enemy.global_position)
	var min_dist := 999.0
	for i in spawns.size():
		for j in range(i + 1, spawns.size()):
			var d := Vector2(spawns[i].x - spawns[j].x, spawns[i].z - spawns[j].z).length()
			min_dist = minf(min_dist, d)
	check("fair spawns are spread across the island", min_dist >= 18.0, "min=%.1f m" % min_dist)
	var expected_wait := float(game1.storm.STAGES[0]["wait"]) * 2.0
	check("storm speed scales the first wait", absf(game1.storm.timer - expected_wait) < 1.0, "timer=%.1f expected=%.1f" % [game1.storm.timer, expected_wait])
	game1.queue_free()
	await _wait_physics(3)

	var game2 = load("res://scenes/game.tscn").instantiate()
	root.add_child(game2)
	await _wait_physics(5)
	var spawn_b: Vector3 = game2.player.global_position
	check("same seed repeats player spawn", Vector2(spawn_a.x - spawn_b.x, spawn_a.z - spawn_b.z).length() < 0.5, "a=%s b=%s" % [str(spawn_a), str(spawn_b)])
	lobby.remote_players[99] = {"name": "Friend", "x": 1.0, "y": 0.1, "z": 2.0, "yaw": 0.3, "health": 75, "last": Time.get_ticks_msec()}
	game2._update_remote_avatars(0.016)
	check("live co-op remote avatar appears", game2.remote_avatars.has(99) and game2.remote_avatars[99].display_name == "Friend", "avatars=%d" % game2.remote_avatars.size())
	lobby.remote_players.erase(99)
	game2._update_remote_avatars(0.016)
	check("live co-op remote avatar clears after leave", not game2.remote_avatars.has(99))
	game2.queue_free()
	settings.match_bot_count = int(original["bots"])
	settings.storm_speed = float(original["storm"])
	settings.match_seed = int(original["seed"])
	settings.lobby_preset = str(original["preset"])
	settings.training_best_score = int(original["best"])
	settings.ai_difficulty = str(original["difficulty"])
	settings.save_settings()
	await _wait_physics(2)
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)
