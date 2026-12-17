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
	check("firing range loads with a still bot, four targets and 6 weapons", training.targets.size() == 5 and training.still_bot != null and training.player.slots.size() == 6 and training.state == "ready", "targets=%d slots=%d state=%s" % [training.targets.size(), training.player.slots.size(), training.state])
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
	check("relay URL converts hosted https base", lobby._lobby_url_from_base("https://share.jvdesignstudio.co.uk") == "wss://share.jvdesignstudio.co.uk/stormcrest-lobby", lobby._lobby_url_from_base("https://share.jvdesignstudio.co.uk"))
	check("relay URL converts LAN http base", lobby._lobby_url_from_base("http://192.168.1.20:8789") == "ws://192.168.1.20:8789/stormcrest-lobby", lobby._lobby_url_from_base("http://192.168.1.20:8789"))
	check("relay URL keeps explicit lobby path", lobby._lobby_url_from_base("wss://relay.example.org/stormcrest-lobby/") == "wss://relay.example.org/stormcrest-lobby", lobby._lobby_url_from_base("wss://relay.example.org/stormcrest-lobby/"))
	lobby.remote_players[99] = {"name": "Friend", "x": 1.0, "y": 0.1, "z": 2.0, "yaw": 0.3, "health": 75, "last": Time.get_ticks_msec()}
	game2._update_remote_avatars(0.016)
	check("live co-op remote avatar appears", game2.remote_avatars.has(99) and game2.remote_avatars[99].display_name == "Friend", "avatars=%d" % game2.remote_avatars.size())
	lobby.remote_players.erase(99)
	game2._update_remote_avatars(0.016)
	check("live co-op remote avatar clears after leave", not game2.remote_avatars.has(99))
	game2.queue_free()

	lobby.leave_room(false)
	lobby._p2p_begin_host("Teacher")
	check("P2P host setup starts a direct room", lobby.p2p_role == "host" and lobby.is_host and lobby.room_code == "P2P" and lobby.players.size() == 1)
	lobby._p2p_on_state("offer-ready", "")
	check("P2P host gets an offer status", lobby.status_text.begins_with("Share the invite code"))
	lobby._p2p_on_state("open", "")
	lobby._p2p_peer_opened(1)
	check("P2P host connects when the channel opens", lobby.connected and lobby.players.size() == 2)
	lobby._p2p_on_message({"type": "join", "name": "Student", "character": "Ranger"})
	check("P2P host records the guest name", str(lobby.players[1]["name"]) == "Student")
	check("P2P host starts a shared-seed match", lobby.start_lobby_match() and lobby.in_match and lobby.match_seed != 0, "seed=%d" % lobby.match_seed)
	lobby._p2p_on_message({"type": "sync", "id": 2, "name": "Student", "x": 1.0, "y": 0.1, "z": 2.0, "yaw": 0.5, "health": 80, "weapon": "ar"})
	check("P2P host sees the guest ranger", lobby.remote_players.has(2) and str(lobby.remote_players[2]["name"]) == "Student")
	lobby.report_result({"placement": 1, "kills": 5, "damage": 700.0, "time": 120.0, "accuracy": 50.0, "victory": true})
	lobby._p2p_on_message({"type": "result", "placement": 2, "kills": 3, "damage": 400.0, "time": 130.0, "accuracy": 40.0, "victory": false})
	check("P2P host standings combine both players sorted by placement", lobby.standings.size() == 2 and str(lobby.standings[0]["name"]) == "Teacher" and str(lobby.standings[1]["name"]) == "Student", str(lobby.standings))
	var duel_fired := [0]
	var on_duel := func(): duel_fired[0] += 1
	lobby.duel_started.connect(on_duel)
	check("P2P host starts the compact duel arena", lobby.start_p2p_duel() and lobby.duel_active and lobby.duel_seed != 0 and duel_fired[0] == 1 and lobby.duel_mode == "duel" and lobby.duel_player_count == 2, "seed=%d" % lobby.duel_seed)
	lobby._p2p_peer_opened(2)
	lobby._p2p_on_message({"type": "join", "name": "Third", "character": "Ranger", "__peer": 2})
	var third_name := ""
	for entry in lobby.players:
		if int(entry.get("id", -1)) == 3:
			third_name = str(entry.get("name", ""))
	check("P2P host can hold a third player and update their name", lobby.players.size() == 3 and third_name == "Third", third_name)
	check("P2P host starts co-op bot waves for the lobby size", lobby.start_p2p_coop() and lobby.duel_mode == "coop" and lobby.duel_player_count == 3 and duel_fired[0] == 2, "players=%d" % lobby.duel_player_count)
	check("P2P host starts Co-op Island Survival on Island Cove", lobby.start_p2p_survival() and lobby.duel_mode == "survival" and lobby.duel_map == "island_cove" and lobby.duel_player_count == 3 and duel_fired[0] == 3, "%s %s" % [lobby.duel_mode, lobby.duel_map])
	check("host invite returns false when no browser bridge is available", not lobby.invite_p2p_guest())
	lobby.duel_started.disconnect(on_duel)
	lobby._p2p_on_state("closed", "")
	check("P2P host handles a dropped friend", not lobby.connected and lobby.remote_players.is_empty())

	lobby.leave_room(false)
	lobby._p2p_begin_guest("Student")
	lobby._p2p_on_state("answer-ready", "")
	lobby.p2p_reply_code = "REPLY-TEST"
	check("P2P guest builds a reply code", lobby.p2p_reply_code == "REPLY-TEST")
	lobby._p2p_on_state("open", "")
	check("P2P guest connects when the channel opens", lobby.connected and not lobby.is_host)
	lobby._handle_message(JSON.stringify({"type": "welcome", "id": 2, "room": "P2P", "hostId": 1}))
	lobby._handle_message(JSON.stringify({"type": "state", "hostId": 1, "status": "lobby", "players": [{"id": 1, "name": "Teacher"}, {"id": 2, "name": "Student"}], "standings": []}))
	check("P2P guest receives the room state", lobby.players.size() == 2 and lobby.client_id == 2 and not lobby.is_host)
	lobby._handle_message(JSON.stringify({"type": "start", "seed": 4242}))
	check("P2P guest starts the same seeded match", lobby.in_match and lobby.match_seed == 4242)
	lobby._handle_message(JSON.stringify({"type": "sync", "id": 1, "name": "Teacher", "x": -2.0, "y": 0.1, "z": 4.0, "yaw": 0.1, "health": 90, "weapon": "rifle"}))
	check("P2P guest sees the host ranger", lobby.remote_players.has(1) and str(lobby.remote_players[1]["name"]) == "Teacher")
	lobby.report_result({"placement": 2, "kills": 3, "damage": 400.0, "time": 130.0, "accuracy": 40.0, "victory": false})
	lobby._handle_message(JSON.stringify({"type": "standings", "standings": [{"name": "Teacher", "placement": 1, "kills": 5, "damage": 700}, {"name": "Student", "placement": 2, "kills": 3, "damage": 400}]}))
	check("P2P guest sees both standings rows", lobby.standings.size() == 2)
	lobby._handle_message(JSON.stringify({"type": "reset"}))
	check("P2P guest reset clears the match", not lobby.in_match and lobby.standings.is_empty() and lobby.remote_players.is_empty())
	var guest_duel := [0]
	var on_guest_duel := func(): guest_duel[0] += 1
	lobby.duel_started.connect(on_guest_duel)
	lobby._p2p_on_message({"type": "duel_start", "seed": 4242, "mode": "coop", "map": "depot", "players": 4})
	check("P2P guest receives a duel start with mode, map and player count", lobby.duel_active and lobby.duel_seed == 4242 and guest_duel[0] == 1 and lobby.duel_mode == "coop" and lobby.duel_map == "depot" and lobby.duel_player_count == 4)
	lobby._p2p_on_message({"type": "duel_start", "seed": 4343, "mode": "survival", "map": "island_cove", "players": 3})
	check("P2P guest receives Co-op Island Survival start", lobby.duel_mode == "survival" and lobby.duel_map == "island_cove" and lobby.duel_player_count == 3 and guest_duel[0] == 2)
	lobby._p2p_on_message({"type": "duel_move", "x": 1.0, "z": 2.0, "yaw": 0.5})
	lobby._p2p_on_message({"type": "duel_fire", "dx": 0.0, "dy": 0.0, "dz": -1.0})
	var queued: Array = lobby.take_duel_messages()
	check("duel messages queue for the arena and drain", queued.size() == 2 and str(queued[0]["type"]) == "duel_move" and lobby.take_duel_messages().is_empty())
	lobby.duel_started.disconnect(on_guest_duel)
	lobby.leave_room(false)
	check("P2P leave clears all direct state", lobby.p2p_role == "" and not lobby.connected and lobby.players.is_empty() and not lobby.duel_active)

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
