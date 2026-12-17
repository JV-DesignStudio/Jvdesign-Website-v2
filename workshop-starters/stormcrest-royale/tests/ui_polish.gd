extends SceneTree
## Headless checks for settings persistence, touch layout, left-handed and
## compact HUD options, reticle palettes and gamepad menu focus passing.
## Run: godot --headless --path . -s tests/ui_polish.gd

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


func _buttons_fit(buttons: Array, view_size: Vector2) -> bool:
	for entry in buttons:
		var p: Vector2 = entry["pos"]
		var r: float = float(entry["r"])
		if p.x - r < -1.0 or p.y - r < -1.0 or p.x + r > view_size.x + 1.0 or p.y + r > view_size.y + 1.0:
			return false
	return true


func _buttons_overlap(buttons: Array) -> bool:
	for i in buttons.size():
		for j in range(i + 1, buttons.size()):
			var a: Dictionary = buttons[i]
			var b: Dictionary = buttons[j]
			if a["action"] == "pause" or a["action"] == "map" or b["action"] == "pause" or b["action"] == "map":
				continue
			var pa: Vector2 = a["pos"]
			var pb: Vector2 = b["pos"]
			if pa.distance_to(pb) < float(a["r"]) + float(b["r"]) - 0.5:
				return true
	return false


func _run() -> void:
	var settings = root.get_node("Settings")
	var saved := {
		"left": settings.left_handed, "compact": settings.compact_hud, "hud": settings.hud_scale,
		"diff": settings.ai_difficulty, "palette": settings.reticle_palette,
	}
	settings.left_handed = true
	settings.compact_hud = true
	settings.hud_scale = 0.9
	settings.save_settings()
	settings.left_handed = false
	settings.compact_hud = false
	settings.hud_scale = 1.0
	settings.load_settings()
	check("left-handed, compact HUD and HUD size persist in settings", settings.left_handed and settings.compact_hud and absf(settings.hud_scale - 0.9) < 0.001, "left=%s compact=%s hud=%.2f" % [str(settings.left_handed), str(settings.compact_hud), settings.hud_scale])
	settings.left_handed = false
	settings.compact_hud = false
	settings.hud_scale = 1.0
	check("normal touch layout scale is 1", absf(settings.touch_layout_scale() - 1.0) < 0.001)
	settings.compact_hud = true
	check("compact HUD shrinks the touch layout scale", settings.touch_layout_scale() < 0.95, "%.2f" % settings.touch_layout_scale())
	settings.compact_hud = false

	var palette_ok := true
	var palette_details: Array = []
	var primary_colors: Array = []
	for palette_name in settings.RETICLE_PALETTES:
		var entry: Dictionary = settings.CROSSHAIR_COLORS if palette_name == "default" else settings.RETICLE_MAPS.get(palette_name, {})
		if entry.is_empty():
			palette_ok = false
			palette_details.append(palette_name + ":missing")
			continue
		for key in ["white", "green", "red", "cyan"]:
			if not entry.has(key):
				palette_ok = false
				palette_details.append(palette_name + ":" + key + " missing")
				continue
			var col: Color = entry[key]
			var lum := col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722
			if lum < 0.30:
				palette_ok = false
				palette_details.append(palette_name + ":" + key + " dark " + str(lum))
		var primary: Color = entry.get("green", Color.BLACK)
		for other in primary_colors:
			if (other as Color).is_equal_approx(primary):
				palette_ok = false
				palette_details.append(palette_name + ": duplicate green")
		primary_colors.append(primary)
	check("reticle palettes have readable distinct colours", palette_ok and primary_colors.size() == 4, str(palette_details) + " | " + str(primary_colors))

	var tc = load("res://scripts/touch_controls.gd").new()
	root.add_child(tc)
	for view_size in [Vector2(844, 390), Vector2(390, 844)]:
		tc.size = view_size
		for combo in ["normal", "compact", "left"]:
			settings.left_handed = combo == "left"
			settings.compact_hud = combo == "compact"
			settings.hud_scale = 0.85 if combo == "compact" else 1.0
			var buttons: Array = tc._build_buttons()
			var fit: bool = _buttons_fit(buttons, view_size) and not _buttons_overlap(buttons)
			check("touch buttons fit and do not overlap (%s at %dx%d)" % [combo, int(view_size.x), int(view_size.y)], fit, "stick=%s" % str(tc._stick_origin()))
	settings.left_handed = false
	settings.compact_hud = false
	settings.hud_scale = 1.0
	tc.size = Vector2(844, 390)
	var normal_stick: Vector2 = tc._stick_origin()
	var normal_fire: Vector2 = tc._build_buttons()[0]["pos"]
	settings.left_handed = true
	var left_stick: Vector2 = tc._stick_origin()
	var left_fire: Vector2 = tc._build_buttons()[0]["pos"]
	check("left-handed layout mirrors stick and fire button", normal_stick.x < 844.0 * 0.5 and left_stick.x > 844.0 * 0.5 and normal_fire.x > 844.0 * 0.5 and left_fire.x < 844.0 * 0.5, "%s -> %s" % [str(normal_stick), str(left_stick)])
	check("left-handed look region flips to the left side", tc._look_region(Vector2(60, 200)) and not tc._look_region(Vector2(780, 200)))
	settings.left_handed = false
	check("normal look region stays on the right", not tc._look_region(Vector2(60, 200)) and tc._look_region(Vector2(780, 200)))
	tc.queue_free()
	await _wait_frames(2)

	# Pause menu: new options, difficulty explanation and joypad focus passing.
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await _wait_physics(5)
	game.start_match()
	await _wait_physics(2)
	game.toggle_pause()
	await _wait_frames(3)
	var hud = game.hud
	check("pause menu opens and focuses Resume", hud._pause.visible and root.gui_get_focus_owner() == hud._resume_button)
	var pause_focusables: Array = []
	hud._collect_focusables(hud._pause, pause_focusables)
	check("pause menu has many focusable controls", pause_focusables.size() >= 12, str(pause_focusables.size()))
	var has_left := false
	var has_compact := false
	for c in pause_focusables:
		if c is CheckButton:
			if (c as CheckButton).text == "Left-handed touch":
				has_left = true
			if (c as CheckButton).text == "Compact HUD":
				has_compact = true
	check("pause menu offers left-handed and compact HUD toggles", has_left and has_compact)
	check("pause menu shows the difficulty explanation", hud._difficulty_desc != null and hud._difficulty_desc.text.contains("Normal:"), hud._difficulty_desc.text if hud._difficulty_desc else "")
	hud._on_pause_difficulty(2)
	check("changing difficulty updates the explanation and live rivals", hud._difficulty_desc.text.begins_with("Hard:") and absf(float(game.enemies[0].reaction_scale) - 0.8) < 0.01 and absf(float(game.enemies[0].squad_scale) - 1.0) < 0.01, hud._difficulty_desc.text)
	settings.left_handed = false
	for c in pause_focusables:
		if c is CheckButton and (c as CheckButton).text == "Left-handed touch":
			c.grab_focus()
			hud._joy_activate_focus()
			break
	check("gamepad A toggles the focused check button", settings.left_handed == true)
	settings.left_handed = false
	var before_focus = root.gui_get_focus_owner()
	hud._joy_focus_step(1)
	var after_focus = root.gui_get_focus_owner()
	check("D-pad focus moves through the pause menu", after_focus != null and after_focus != before_focus, "%s -> %s" % [str(before_focus), str(after_focus)])
	var back_event := InputEventJoypadButton.new()
	back_event.button_index = JOY_BUTTON_B
	back_event.pressed = true
	hud._unhandled_input(back_event)
	await _wait_frames(2)
	check("gamepad B resumes from the pause menu", game.state == "playing" and not hud._pause.visible)
	game.queue_free()
	await _wait_physics(3)

	# Main menu: settings options and gamepad focus passing.
	settings.ai_difficulty = "normal"
	settings.save_settings()
	var main = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await _wait_frames(4)
	check("main menu focuses Play at start", root.gui_get_focus_owner() == main._play_button)
	main._on_settings()
	await _wait_frames(3)
	var settings_focusables: Array = []
	main._collect_focusables(main._settings_layer, settings_focusables)
	var has_left_setting := false
	var has_compact_setting := false
	var has_hud_slider := false
	for c in settings_focusables:
		if c is CheckButton:
			if (c as CheckButton).text == "Left-handed touch":
				has_left_setting = true
			if (c as CheckButton).text == "Compact HUD":
				has_compact_setting = true
	check("main settings offers left-handed and compact HUD", has_left_setting and has_compact_setting)
	check("main settings explains the AI difficulty", main._difficulty_desc != null and main._difficulty_desc.text.contains("Normal:"))
	check("main settings includes a focusable Touch HUD size slider", settings_focusables.size() > 20 and settings_focusables.any(func(c): return c is HSlider))
	settings.left_handed = false
	var before_settings_focus = root.gui_get_focus_owner()
	main._menu_focus_step(1)
	var after_settings_focus = root.gui_get_focus_owner()
	check("gamepad focus cycling works in main settings", after_settings_focus != null and after_settings_focus != before_settings_focus)
	var settings_back := InputEventJoypadButton.new()
	settings_back.button_index = JOY_BUTTON_B
	settings_back.pressed = true
	main._unhandled_input(settings_back)
	await _wait_frames(2)
	check("gamepad B closes main settings", not main._settings_layer.visible and root.gui_get_focus_owner() == main._play_button)
	var dpad := InputEventJoypadButton.new()
	dpad.button_index = JOY_BUTTON_DPAD_DOWN
	dpad.pressed = true
	main._unhandled_input(dpad)
	await _wait_frames(2)
	check("D-pad moves focus on the main menu", root.gui_get_focus_owner() != null and root.gui_get_focus_owner() != main._play_button)
	main.queue_free()
	await _wait_frames(2)

	# Config fields exist in source and palette picker is in both menus (static checks in the Node test).
	settings.left_handed = bool(saved["left"])
	settings.compact_hud = bool(saved["compact"])
	settings.hud_scale = float(saved["hud"])
	settings.ai_difficulty = str(saved["diff"])
	settings.reticle_palette = str(saved["palette"])
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
