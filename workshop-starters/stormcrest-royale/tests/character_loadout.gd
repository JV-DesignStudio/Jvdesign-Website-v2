extends SceneTree
## Headless checks for the Character / Loadout menu: name, look palette,
## loadout weapons, richer player UI and online-aware character data.
## Run: godot --headless --fixed-px 60 --path . -s tests/character_loadout.gd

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
	var profile = root.get_node("Profile")
	var original_xp := int(profile.xp)
	var original_wins := int(profile.wins)
	var original_daily := int(profile.daily_completed_total)
	var original_matches := int(profile.total_matches)
	profile.xp = maxi(profile.xp, 1500)
	profile.wins = maxi(profile.wins, 1)
	profile.daily_completed_total = maxi(profile.daily_completed_total, 4)
	profile.total_matches = maxi(profile.total_matches, 3)
	var original_name := str(settings.player_name)
	var original_look := str(settings.look_palette)
	var original_loadout: Array = settings.loadout.duplicate()
	var original_character := int(settings.character_index)
	var original_bots := int(settings.match_bot_count)
	var original_seed := int(settings.match_seed)
	settings.match_bot_count = 2
	settings.match_seed = 909
	lobby.in_match = false
	root.get_node("Profile").practice_next = false

	# Main menu Character / Loadout layer
	var main = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await _wait_frames(4)
	check("character menu exists with name, palette, hat, banner and weapon skin controls",
		main._character_layer != null and main.has_method("_on_character_menu") and main._char_name_input != null and
		main._char_palette_buttons.size() == settings.LOOK_PALETTES.size() and main._char_hat_option != null and
		main._char_banner_option != null and main._char_skin_weapon_opt != null)
	main._on_character_menu()
	await _wait_frames(2)
	check("character menu opens from the main menu", main._character_layer.visible)
	main._char_name_input.text = "Testy"
	main._on_char_name_changed("Testy")
	check("name is saved and shown on the menu", settings.get_player_name() == "Testy" and lobby.default_name() == "Testy" and main._menu_profile_label.text.contains("Testy"))
	main._on_look_palette_selected("ocean")
	var ocean_look: Dictionary = settings.get_look_palette()
	check("outfit palette recolours the selected character", settings.look_palette == "ocean" and settings.get_character()["color"].is_equal_approx(ocean_look["color"]), str(settings.get_character()["color"]))
	check("weapons menu explains the always-pistol start", main._char_loadout_summary.text.contains("Pepper Pistol") and main._char_loadout_options.is_empty(), main._char_loadout_summary.text)
	settings.set_loadout(["ar", "shotgun"])
	main._on_character_back()
	await _wait_frames(2)
	check("character menu closes with Back", not main._character_layer.visible)
	main.queue_free()
	await _wait_frames(2)

	# Battle Royale starts with the chosen loadout and richer HUD.
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(6)
	check("every match starts with only the Pepper Pistol", game.player.slots.size() == 1 and str(game.player.slots[0]["id"]) == "pistol" and int(game.player.slots[0]["mag"]) == 12, str(game.player.slots))
	check("pistol starts with light ammo only", int(game.player.ammo_pool.get("light", 0)) == 24 and int(game.player.ammo_pool.get("medium", 0)) == 0 and int(game.player.ammo_pool.get("shells", 0)) == 0, str(game.player.ammo_pool))
	await _wait_frames(3)
	check("HUD shows the player name, stance and weapon chips", game.hud._player_name_label != null and game.hud._player_name_label.text.contains("TESTY") and game.hud._slot_panels.size() == 3 and game.hud._slot_labels[0].text.contains("Pepper Pistol") and game.hud._slot_panels[1].visible == false and game.hud._slot_panels[2].visible == false, game.hud._player_name_label.text)
	check("HUD has a reload progress bar and health colour feedback", game.hud._reload_bar != null and game.hud._health_value_label != null)
	var enemy = game.enemies[0]
	var rival_detail_ok: bool = enemy._visual != null and enemy._mesh_parts.size() >= 4
	var rival_verts_now := 0
	if rival_detail_ok:
		for rival_part in enemy._mesh_parts:
			if rival_part.mesh != null:
				var rival_arrays: Array = rival_part.mesh.surface_get_arrays(0)
				var rival_verts: PackedVector3Array = rival_arrays[Mesh.ARRAY_VERTEX]
				rival_verts_now += rival_verts.size()
		rival_detail_ok = rival_verts_now >= 400
	check("rival models gained armour and gear detail", rival_detail_ok, "verts=%d" % rival_verts_now)
	lobby.remote_players[99] = {"name": "Ocean Friend", "character": "blaze", "look": "ocean", "hat": "tophat", "weapon": "sniper", "kills": 2, "x": 4.0, "y": 0.1, "z": -3.0, "yaw": 0.2, "health": 90, "last": Time.get_ticks_msec()}
	game._update_remote_avatars(0.016)
	await _wait_frames(2)
	var avatar = game.remote_avatars.get(99)
	check("online remote avatar uses synced outfit palette, hat and weapon", avatar != null and avatar.get_marker_color().is_equal_approx(ocean_look["color"].lightened(0.2)) and avatar._hat_kind == "tophat" and avatar._weapon_id == "sniper", (str(avatar._hat_kind) + " " + str(avatar._weapon_id)) if avatar else "none")
	lobby.remote_players.erase(99)
	game._update_remote_avatars(0.016)
	game.queue_free()
	await _wait_physics(4)

	# Restore settings
	settings.player_name = original_name
	settings.look_palette = original_look
	settings.loadout = settings.sanitize_loadout(original_loadout)
	settings.character_index = original_character
	settings.match_bot_count = original_bots
	settings.match_seed = original_seed
	settings.save_settings()
	profile.xp = original_xp
	profile.wins = original_wins
	profile.daily_completed_total = original_daily
	profile.total_matches = original_matches
	profile.save_profile()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
