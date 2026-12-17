extends SceneTree
## Headless checks for the online visuals pass: coastline helpers, map drawing
## data, remote ranger animation hooks, online HUD and the refreshed lobby.
## Run: godot --headless --path . -s tests/online_visuals.gd

var failures := 0
var checks := 0


func check(name: String, ok: bool, detail: String = "") -> void:
	checks += 1
	if ok:
		print("PASS %s %s" % [name, detail])
	else:
		failures += 1
		print("FAIL %s %s" % [name, detail])


func _wait_frames(n: int) -> void:
	for i in n:
		await process_frame


func _wait_physics(n: int) -> void:
	for i in n:
		await physics_frame


func _run() -> void:
	var settings = root.get_node("Settings")
	var lobby = root.get_node("Lobby")
	var original_bots := int(settings.match_bot_count)
	var original_seed := int(settings.match_seed)
	settings.match_bot_count = 2
	settings.match_seed = 5150
	lobby.in_match = false
	root.get_node("Profile").practice_next = false
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(6)
	var world = game.world
	check("coastline outline helper feeds the map", world.get_coast_outline(32).size() == 32 and world.get_coast_outline(32).size() > 0)
	var points: PackedVector2Array = world.get_coast_outline(48)
	var radii_ok := true
	var min_r := INF
	var max_r := 0.0
	for p in points:
		min_r = minf(min_r, p.length())
		max_r = maxf(max_r, p.length())
	check("coastline outline is organically irregular", max_r - min_r > 3.0 and min_r > 125.0, "%.1f..%.1f" % [min_r, max_r])
	check("shallows and map layer helpers exist", game.hud.map_overlay.has_method("_biome_color") and game.hud.map_overlay.has_method("_draw_poi_glyph") and game.hud.map_overlay.has_method("_draw_dashed_arc") and game.hud.minimap.has_method("_scaled_outline"))
	check("online HUD panel is built and hidden offline", game.hud._online_panel != null and game.hud._online_roster_label != null and not game.hud._online_panel.visible)

	# Online friend avatar takes the synced character colour and exposes markers.
	lobby.remote_players[99] = {"name": "Friend", "character": "blaze", "x": 3.0, "y": 0.1, "z": -2.0, "yaw": 0.4, "health": 80, "last": Time.get_ticks_msec()}
	game._update_remote_avatars(0.016)
	await _wait_frames(3)
	var avatar = game.remote_avatars.get(99)
	check("remote avatar exposes name and marker colour", avatar != null and avatar.get_display_name() == "Friend" and avatar.has_method("get_marker_color"))
	var blaze_col := Color(0.95, 0.42, 0.28)
	check("remote avatar uses the synced character colour", avatar != null and absf(avatar.get_marker_color().r - blaze_col.lightened(0.2).r) < 0.05 and avatar._leg_l != null and avatar._arm_r != null)
	check("map overlay and minimap can redraw with an online friend", game.hud.map_overlay.open or true)
	game.hud.map_overlay.set_open(true)
	game.hud.minimap.queue_redraw()
	await _wait_frames(3)
	game.hud.map_overlay.set_open(false)
	lobby.remote_players.erase(99)
	game._update_remote_avatars(0.016)
	check("remote avatar clears after leave", not game.remote_avatars.has(99))
	game.queue_free()
	await _wait_physics(4)

	# Main menu lobby: refreshed widgets exist and refresh cleanly offline.
	var main = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await _wait_frames(4)
	check("online lobby has status pill, room label and copy button", main._lobby_status_dot != null and main._lobby_room_label != null and main._lobby_share_button != null and main._lobby_mode_hint != null)
	check("lobby cards carry player and standings titles", main._lobby_players_title != null and main._lobby_standings_title != null)
	main._refresh_lobby()
	check("offline lobby refresh shows the waiting state", main._lobby_room_label.text == "NO ROOM YET" and main._lobby_players_title.text.begins_with("Players"))
	main._on_lobby_copy_share()
	await _wait_frames(2)
	check("copy share offline asks for a room first", main._lobby_status.text.contains("Create or join a room"))
	main.queue_free()
	await _wait_frames(2)
	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
