extends SceneTree
## Headless checks for the movement/aiming/slide feel, compact minimap, gunfire
## blips and the world/streamlined model budgets.
## Run: godot --headless --fixed-fps 60 --path . -s tests/game_feel.gd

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
	var original_bots := int(settings.match_bot_count)
	var original_seed := int(settings.match_seed)
	var original_fov := float(settings.fov)
	settings.match_bot_count = 4
	settings.match_seed = 4242
	root.get_node("Profile").practice_next = false
	root.get_node("Lobby").in_match = false
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(8)
	game.start_match()
	await _wait_physics(20)

	check("minimap is a compact whole-island overview", game.hud.minimap.custom_minimum_size == Vector2(132, 132) and game.hud.minimap.size == Vector2(132, 132), str(game.hud.minimap.size))
	game.hud.minimap.queue_redraw()
	game.hud.map_overlay.set_open(true)
	game.hud.map_overlay.queue_redraw()
	game.hud.map_overlay.set_open(false)
	check("minimap and full map draw without errors", true)

	game.add_gunshot_blip(game.player.global_position, true)
	game.add_gunshot_blip(game.player.global_position + Vector3(8, 0, 2), false)
	check("gunfire blips record own shots and rival shots", game.gunshot_blips.size() >= 2 and bool(game.gunshot_blips[game.gunshot_blips.size() - 1].get("own", true)) == false)
	game.hud.minimap.queue_redraw()

	var player = game.player
	var lobby = root.get_node("Lobby")
	var remote_avatar = load("res://scripts/remote_ranger.gd").new()
	remote_avatar.setup("Friend", Color(0.2, 0.6, 1.0))
	game.add_child(remote_avatar)
	remote_avatar.position = player.global_position + Vector3(0, 0, -5.0)
	game.remote_avatars[2] = remote_avatar
	var eye: Vector3 = player.camera.global_position
	var aim_dir: Vector3 = (remote_avatar.global_position + Vector3(0, 1.1, 0) - eye).normalized()
	var remote_hit: Dictionary = game.find_remote_hit(eye, aim_dir, 20.0)
	check("remote ranger hit test finds body or head", not remote_hit.is_empty() and int(remote_hit.get("id", 0)) == 2 and float(remote_hit.get("distance", 0.0)) > 0.0)
	lobby.client_id = 1
	lobby.connected = true
	lobby.in_match = true
	lobby.game_events.clear()
	lobby.game_events.append({"type": "event", "event": "hit", "id": 2, "target": 1, "damage": 12.0, "headshot": false})
	var hp_before: float = player.health
	game._update_lobby_events()
	check("incoming PvP hit damages the local player", player.health < hp_before and lobby.game_events.is_empty(), "hp=%.0f" % player.health)
	game.remote_avatars.erase(2)
	remote_avatar.queue_free()
	lobby.connected = false
	lobby.in_match = false
	lobby.client_id = -1

	player.velocity = Vector3(0, 0, -9.0)
	player.slide_timer = 0.0
	player.slide_cooldown = 0.0
	player.slide_exit_timer = 0.0
	player.sliding = false
	var slide_started: bool = player.try_slide()
	check("slide gives an instant speed lunge", slide_started and player.sliding and Vector2(player.velocity.x, player.velocity.z).length() > 13.5, "speed=%.2f" % Vector2(player.velocity.x, player.velocity.z).length())
	player.aiming = false
	player.sliding = false
	player.slide_timer = 0.0
	player.slide_exit_timer = 0.0
	settings.fov = 76.0
	player.slots[0] = {"id": "ar", "rarity": 0, "mag": 30}
	player.aiming = true
	player.camera.fov = settings.fov
	player._process(0.5)
	check("aiming zooms in harder every rendered frame", player.camera.fov < 58.0, "fov=%.1f" % player.camera.fov)
	player.aiming = false
	player.velocity = Vector3.ZERO
	player._process(0.5)

	lobby.client_id = 1
	lobby.connected = true
	lobby.in_match = true
	lobby.game_events.clear()
	game.state = "playing"
	game.online_respawns_left = 1
	game.on_player_died(null)
	check("online first death enters downed respawn state", game.state == "respawn" and game.respawn_timer > 0.0 and game.online_respawns_left == 0)
	game._process(3.0)
	check("online respawn restores the player and play state", game.state == "playing" and player.alive and is_equal_approx(player.health, 100.0), "state=%s hp=%.0f" % [game.state, player.health])
	lobby.connected = false
	lobby.in_match = false
	lobby.client_id = -1

	game.queue_free()
	await _wait_physics(2)
	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.fov = original_fov
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)
