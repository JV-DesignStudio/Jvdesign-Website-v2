extends Control
## main_menu.gd - the student-facing start screen.
##
## Builds the menu in code so there is no complicated .tscn to maintain. Each
## stage button opens the car setup screen for that stage. Add another entry
## to StageCatalog.STAGE_PATHS to add a new map to the menu.

var _setup_overlay: Control

func _ready() -> void:
	var editor_hint := get_node_or_null("EditorHint")
	if editor_hint != null:
		editor_hint.queue_free()

	var progression := get_node_or_null("/root/Progression")
	if progression != null:
		progression.set("active_event_id", "")
	# Leaving to the menu stops a championship from counting a normal stage
	# pick as its next stage. Continue Championship still works from its screen.
	Campaign.abandon()

	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var background := ColorRect.new()
	background.color = Color(0.055, 0.075, 0.1, 1)
	background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(background)

	# The menu scrolls, so it still works on short windows and with many stages.
	var screen_margin := MarginContainer.new()
	screen_margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	screen_margin.add_theme_constant_override("margin_left", 16)
	screen_margin.add_theme_constant_override("margin_right", 16)
	screen_margin.add_theme_constant_override("margin_top", 16)
	screen_margin.add_theme_constant_override("margin_bottom", 16)
	add_child(screen_margin)

	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	screen_margin.add_child(scroll)

	var center := CenterContainer.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	center.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.add_child(center)

	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(520, 0)
	center.add_child(panel)

	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 26)
	margin.add_theme_constant_override("margin_right", 26)
	margin.add_theme_constant_override("margin_top", 22)
	margin.add_theme_constant_override("margin_bottom", 22)
	panel.add_child(margin)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	margin.add_child(box)

	var logo := TextureRect.new()
	logo.texture = load("res://icon.svg")
	logo.custom_minimum_size = Vector2(96, 96)
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	logo.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	box.add_child(logo)

	var title := Label.new()
	title.text = "LOW POLY RALLY"
	title.add_theme_font_size_override("font_size", 42)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)

	var subtitle := Label.new()
	subtitle.text = "Pick a stage, start a championship, or build your career."
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	subtitle.modulate = Color(0.78, 0.84, 0.9)
	box.add_child(subtitle)

	box.add_child(HSeparator.new())

	for entry in StageCatalog.get_entries():
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 6)
		box.add_child(row)

		# Show a thumbnail if one has been captured from a previous run.
		var thumb_path: String = "user://thumbnails/" + str(entry["stage_id"]) + ".png"
		if FileAccess.file_exists(thumb_path):
			var img := Image.load_from_file(thumb_path)
			if img != null:
				var tex := ImageTexture.create_from_image(img)
				var thumb := TextureRect.new()
				thumb.texture = tex
				thumb.custom_minimum_size = Vector2(64, 48)
				thumb.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
				thumb.expand_mode = TextureRect.EXPAND_FIT_WIDTH_PROPORTIONAL
				row.add_child(thumb)

		var button := Button.new()
		var best := StageCatalog.get_best(entry["stage_id"])
		button.text = "%s   %s   BEST %s" % [
			entry["name"],
			StageCatalog.format_length(entry["length"]),
			StageCatalog.format_best(best),
		]
		button.custom_minimum_size = Vector2(0, 38)
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.pressed.connect(_start_stage.bind(entry["path"]))
		row.add_child(button)

	box.add_child(HSeparator.new())

	var map_button := Button.new()
	map_button.text = "Map Maker   -   build your own track"
	map_button.custom_minimum_size = Vector2(0, 40)
	map_button.pressed.connect(_open_map_maker)
	box.add_child(map_button)

	var mode_row := HBoxContainer.new()
	box.add_child(mode_row)

	var career_button := Button.new()
	career_button.text = "Career"
	career_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	career_button.pressed.connect(_open_career)
	mode_row.add_child(career_button)

	var campaign_button := Button.new()
	campaign_button.text = "Championship"
	campaign_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	campaign_button.pressed.connect(_open_campaign)
	mode_row.add_child(campaign_button)

	var random_button := Button.new()
	random_button.text = "Random Stage"
	random_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	random_button.pressed.connect(_start_random_stage)
	mode_row.add_child(random_button)

	var system_row := HBoxContainer.new()
	box.add_child(system_row)

	var options_button := Button.new()
	options_button.text = "Options (Esc)"
	options_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	options_button.pressed.connect(_open_options)
	system_row.add_child(options_button)

	var setup_button := Button.new()
	setup_button.text = "Car Setup"
	setup_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	setup_button.pressed.connect(_open_car_setup)
	system_row.add_child(setup_button)

	# A browser tab cannot quit itself, so hide Quit in the web build.
	if not OS.has_feature("web"):
		var quit_button := Button.new()
		quit_button.text = "Quit"
		quit_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		quit_button.pressed.connect(func() -> void: get_tree().quit())
		system_row.add_child(quit_button)

	var help := Label.new()
	help.text = "WASD / arrows drive   Space handbrake   Shift nitro   C/V cameras   R restart   T respawn\nGamepad: left stick / D-pad, A or RT, B or LT, X or RB, LB nitro"
	help.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	help.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	help.modulate = Color(0.65, 0.72, 0.78)
	box.add_child(help)

	await get_tree().process_frame
	UIFocus.focus_first_button(self)

func _start_stage(path: String) -> void:
	GameSettings.last_stage_path = path
	_open_setup(path)

## Show the car setup screen on top of the menu. The Race button in that screen
## then loads the stage.
func _open_setup(path: String) -> void:
	if _setup_overlay != null and is_instance_valid(_setup_overlay):
		_setup_overlay.queue_free()
	var packed := load("res://scenes/car_setup.tscn") as PackedScene
	if packed == null:
		return
	var setup := packed.instantiate() as Control
	if setup == null:
		return
	_setup_overlay = setup
	add_child(setup)
	if setup.has_method("open"):
		setup.call("open", path)

func _open_options() -> void:
	if OptionsMenu != null:
		OptionsMenu.open()

func _open_campaign() -> void:
	SceneRouter.goto("res://scenes/campaign.tscn")

func _open_career() -> void:
	SceneRouter.goto("res://scenes/career.tscn")

func _open_map_maker() -> void:
	SceneRouter.goto("res://scenes/map_maker.tscn")

func _open_car_setup() -> void:
	var path := GameSettings.last_stage_path
	# ResourceLoader.exists() works in exported builds; FileAccess does not
	# because .tscn scenes are remapped to .scn inside the game archive.
	if path == "" or not ResourceLoader.exists(path):
		var entries := StageCatalog.get_entries()
		if entries.is_empty():
			return
		path = str(entries[0]["path"])
	_open_setup(path)

func _start_random_stage() -> void:
	var entries := StageCatalog.get_entries()
	if entries.is_empty():
		return
	GameSettings.random_stage_seed = randi_range(1, 999999)
	var entry: Dictionary = entries[randi() % entries.size()]
	GameSettings.last_stage_path = str(entry["path"])
	GameSettings.commit()
	SceneRouter.goto(str(entry["path"]))
