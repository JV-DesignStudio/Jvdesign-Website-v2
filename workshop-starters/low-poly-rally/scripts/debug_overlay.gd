extends CanvasLayer
## debug_overlay.gd - developer shortcuts, available in every run.
##
## F3  toggle this overlay
## F1  respawn at the last checkpoint
## F2  repair the car in place
## F4  wreck the car
## F7  rebuild the generated track
## F9  stage browser
##
## This is an autoload named DebugOverlay, so it keeps working when the scene
## changes and is easy to strip out for a release build.

const STAGES := [
	["Sprint", "res://scenes/rally_stage.tscn"],
	["Hill Loop", "res://scenes/rally_stage_2.tscn"],
	["Switchback", "res://scenes/rally_stage_3.tscn"],
	["Coastal", "res://scenes/rally_stage_coastal.tscn"],
	["Alpine", "res://scenes/rally_stage_alpine.tscn"],
	["Desert", "res://scenes/rally_stage_desert.tscn"],
	["Custom", "res://scenes/rally_stage_custom.tscn"],
	["Sandbox", "res://scenes/sandbox.tscn"],
	["Main Menu", "res://scenes/main_menu.tscn"],
]

var _label: Label
var _overlay_panel: PanelContainer
var _browser: PanelContainer
var _overlay_visible := false

func _ready() -> void:
	layer = 90
	process_mode = Node.PROCESS_MODE_ALWAYS
	# Keep developer hotkeys (F1/F3/F4/F7/F9) out of the public web build.
	if OS.has_feature("web"):
		set_process(false)
		set_process_input(false)
		visible = false
		return
	_build_overlay()
	_build_browser()
	visible = true
	_overlay_panel.visible = false
	_browser.visible = false

func _input(event: InputEvent) -> void:
	if not (event is InputEventKey):
		return
	var key := event as InputEventKey
	if not key.pressed or key.echo:
		return

	match key.physical_keycode:
		KEY_F3:
			_overlay_visible = not _overlay_visible
			_overlay_panel.visible = _overlay_visible
		KEY_F1:
			var timer := get_tree().get_first_node_in_group("stage_timer")
			if timer != null and timer.has_method("debug_respawn"):
				timer.debug_respawn()
		KEY_F2:
			var car := get_tree().get_first_node_in_group("player_car")
			if car != null and car.has_method("debug_repair"):
				car.debug_repair()
		KEY_F4:
			var wreck_car := get_tree().get_first_node_in_group("player_car")
			if wreck_car != null and wreck_car.has_method("debug_wreck"):
				wreck_car.debug_wreck()
		KEY_F7:
			var builder := get_tree().get_first_node_in_group("track_builder")
			if builder != null and builder.has_method("rebuild"):
				builder.rebuild()
		KEY_F9:
			_browser.visible = not _browser.visible

func _process(_delta: float) -> void:
	if not _overlay_visible or _label == null:
		return

	var car := get_tree().get_first_node_in_group("player_car")
	var timer := get_tree().get_first_node_in_group("stage_timer")
	var camera := get_tree().get_first_node_in_group("camera_rig")
	var lines: Array[String] = []
	lines.append("FPS %d" % Engine.get_frames_per_second())
	if car != null:
		lines.append("SPEED %.0f km/h   GEAR %s" % [car.get_speed_kmh(), car.get_gear_text()])
		lines.append("HEALTH %.0f   WRECKED %s" % [car.health, str(car.is_wrecked())])
		lines.append("POS %.1f %.1f %.1f" % [car.global_position.x, car.global_position.y, car.global_position.z])
	if timer != null:
		lines.append("STATE %s   CHECKPOINT %.1f m" % [str(timer.get("state")), float(timer.get("last_checkpoint_offset"))])
	if camera != null:
		lines.append("CAMERA %s" % str(camera.get("view")))
	lines.append("F1 respawn  F2 repair  F4 wreck  F7 rebuild  F9 stages")
	_label.text = "\n".join(lines)

func _build_overlay() -> void:
	_overlay_panel = PanelContainer.new()
	_overlay_panel.position = Vector2(16, 16)
	add_child(_overlay_panel)
	_label = Label.new()
	_label.add_theme_font_size_override("font_size", 16)
	_label.add_theme_color_override("font_color", Color(0.8, 1.0, 0.8))
	_overlay_panel.add_child(_label)

func _build_browser() -> void:
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)

	_browser = PanelContainer.new()
	_browser.custom_minimum_size = Vector2(320, 0)
	center.add_child(_browser)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	_browser.add_child(box)

	var title := Label.new()
	title.text = "STAGE BROWSER"
	title.add_theme_font_size_override("font_size", 22)
	box.add_child(title)

	for entry in STAGES:
		var button := Button.new()
		button.text = entry[0]
		button.pressed.connect(_load_stage.bind(entry[1]))
		box.add_child(button)

	var close := Button.new()
	close.text = "Close (F9)"
	close.pressed.connect(func() -> void: _browser.visible = false)
	box.add_child(close)

func _load_stage(path: String) -> void:
	_browser.visible = false
	get_tree().paused = false
	get_tree().change_scene_to_file(path)
