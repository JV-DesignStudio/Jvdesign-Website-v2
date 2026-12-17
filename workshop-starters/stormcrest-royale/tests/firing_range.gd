extends SceneTree
## Headless checks for the Firing Range still bot: it stands still, is the only
## thing in front of the player, takes weapon fire, goes down and respawns.
## Run: godot --headless --fixed-fps 60 --path . -s tests/firing_range.gd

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
	var original_best := int(settings.training_best_score)
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false
	var training = load("res://scenes/training.tscn").instantiate()
	root.add_child(training)
	await _wait_physics(6)
	check("firing range builds a still bot", training.still_bot != null and training.targets.size() == 5, "targets=%d" % training.targets.size())
	var bot = training.still_bot
	check("still bot is straight ahead of the player", bot != null and absf(bot.global_position.x - training.player.global_position.x) < 0.1 and bot.global_position.z < training.player.global_position.z - 5.0, "bot=%s player=%s" % [str(bot.position), str(training.player.position)])
	check("still bot is a simple target, not fighting AI", bot != null and bot.get("nav_agent") == null and bot.is_in_group("enemy") and not bot.has_method("_shoot_at"))
	var group_nodes: Array = training.get_tree().get_nodes_in_group("enemy")
	var has_fighter := false
	for node in group_nodes:
		if node.get("nav_agent") != null or node.has_method("_shoot_at"):
			has_fighter = true
	check("nothing else in the range fights back", not has_fighter and group_nodes.size() == 5, "enemies=%d" % group_nodes.size())
	var start_pos: Vector3 = bot.global_position
	await _wait_physics(45)
	check("still bot stays still", bot.global_position.distance_to(start_pos) < 0.01, "moved %.2f m" % bot.global_position.distance_to(start_pos))

	training.start_training()
	await _wait_physics(3)
	var hp_before: float = bot.hp
	training.player._fire()
	await _wait_physics(2)
	check("shooting the still bot damages it", bot.hp < hp_before and bot.total_damage > 0.0 and training.player.damage_dealt > 0.0, "hp %.0f -> %.0f damage=%.0f" % [hp_before, bot.hp, bot.total_damage])
	check("still bot nameplate shows remaining health", bot._label != null and bot._label.text.contains("STILL BOT") and bot._label.text.contains("HP"), bot._label.text if bot._label else "")
	training.reset_stats()
	await _wait_physics(2)
	check("reset restores the still bot", bot.alive and is_equal_approx(bot.hp, bot.max_hp) and is_equal_approx(bot.total_damage, 0.0))
	bot.take_damage(1000.0, training.player, true)
	check("still bot goes down at zero health", not bot.alive and bot.collision_layer == 0 and bot._label.text.contains("DOWN"), bot._label.text)
	await _wait_physics(90)
	check("still bot respawns for another go", bot.alive and is_equal_approx(bot.hp, bot.max_hp) and bot.collision_layer == 2, "hp=%.0f" % bot.hp)
	training.queue_free()
	await _wait_physics(3)
	settings.training_best_score = original_best
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
