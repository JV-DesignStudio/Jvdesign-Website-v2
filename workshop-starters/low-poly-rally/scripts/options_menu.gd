extends CanvasLayer
## options_menu.gd - Esc menu for assists, camera, HUD and key rebinding.
##
## This is an autoload named OptionsMenu. It pauses the game while it is open,
## writes every change to GameSettings, and GameSettings saves to user://.

const ACTION_LABELS := {
	"accelerate": "Accelerate",
	"brake": "Brake / Reverse",
	"reverse": "Reverse",
	"steer_left": "Steer Left",
	"steer_right": "Steer Right",
	"handbrake": "Handbrake",
	"nitro": "Nitro Boost",
	"reset": "Restart Stage",
	"respawn": "Respawn",
	"camera_next": "Next Camera",
	"camera_prev": "Previous Camera",
}

var _root: Control
var _volume_slider: HSlider
var _music_slider: HSlider
var _damage_slider: HSlider
var _steer_slider: HSlider
var _traction_slider: HSlider
var _abs_slider: HSlider
var _fullscreen_toggle: CheckButton
var _resolution_option: OptionButton
var _hud_toggle: CheckButton
var _pacenotes_toggle: CheckButton
var _camera_option: OptionButton
var _pause_restart: Button
var _resume_button: Button
var _key_buttons: Dictionary = {}
var _rebinding_action := ""
var _livery_swatches: Array[Button] = []
const _LIVERY_COLORS: Array[Color] = [
	Color(1, 1, 1, 0),    # default (clear)
	Color(0.9, 0.15, 0.1), # red
	Color(0.1, 0.4, 0.9),  # blue
	Color(0.1, 0.75, 0.2), # green
	Color(0.95, 0.75, 0.1),# yellow
	Color(0.65, 0.1, 0.9), # purple
	Color(0.95, 0.5, 0.1), # orange
	Color(0.1, 0.1, 0.1),  # black
]

func _ready() -> void:
	layer = 100
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build_ui()
	_refresh_values()
	visible = false

func _input(event: InputEvent) -> void:
	if not (event is InputEventKey):
		return
	var key := event as InputEventKey
	if not key.pressed or key.echo:
		return

	if _rebinding_action != "" and visible:
		if key.physical_keycode == KEY_ESCAPE:
			_cancel_rebind()
		else:
			GameSettings.set_keybind(_rebinding_action, key.physical_keycode)
			_rebinding_action = ""
			_refresh_key_buttons()
		get_viewport().set_input_as_handled()
		return

	if key.physical_keycode == KEY_ESCAPE:
		_toggle()
		get_viewport().set_input_as_handled()

func _toggle() -> void:
	visible = not visible
	get_tree().paused = visible
	if visible:
		_refresh_values()
		if _resume_button != null:
			_resume_button.grab_focus()
	else:
		_rebinding_action = ""
		_refresh_key_buttons()
		_restore_focus.call_deferred()

func _restore_focus() -> void:
	UIFocus.focus_first_button(get_tree().current_scene)

func open() -> void:
	if not visible:
		_toggle()

func close() -> void:
	if visible:
		_toggle()

func _build_ui() -> void:
	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_root)

	var dim := ColorRect.new()
	dim.color = Color(0.02, 0.02, 0.03, 0.72)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.add_child(dim)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.add_child(center)

	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(620, 0)
	center.add_child(panel)

	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(620, 600)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	panel.add_child(scroll)

	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 18)
	margin.add_theme_constant_override("margin_right", 18)
	margin.add_theme_constant_override("margin_top", 14)
	margin.add_theme_constant_override("margin_bottom", 14)
	scroll.add_child(margin)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	margin.add_child(box)

	var title := Label.new()
	title.text = "PAUSED"
	title.add_theme_font_size_override("font_size", 34)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)

	var pause_row := HBoxContainer.new()
	pause_row.add_theme_constant_override("separation", 8)
	box.add_child(pause_row)

	_resume_button = Button.new()
	_resume_button.text = "Resume"
	_resume_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_resume_button.pressed.connect(_toggle)
	pause_row.add_child(_resume_button)

	_pause_restart = Button.new()
	_pause_restart.text = "Restart Stage"
	_pause_restart.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_pause_restart.pressed.connect(_on_pause_restart)
	pause_row.add_child(_pause_restart)

	# A browser tab cannot close itself, so the web build uses the
	# "Return to Main Menu" button below instead of a Quit button.
	if not OS.has_feature("web"):
		var pause_quit := Button.new()
		pause_quit.text = "Quit"
		pause_quit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		pause_quit.pressed.connect(_on_quit)
		pause_row.add_child(pause_quit)

	box.add_child(HSeparator.new())

	var options_title := Label.new()
	options_title.text = "OPTIONS"
	options_title.add_theme_font_size_override("font_size", 22)
	box.add_child(options_title)

	_volume_slider = _add_slider(box, "Master volume", 0.0, 1.0, 0.05)
	_music_slider = _add_slider(box, "Music volume", 0.0, 1.0, 0.05)
	_damage_slider = _add_slider(box, "Damage multiplier", 0.0, 2.0, 0.1)
	_steer_slider = _add_slider(box, "Steering sensitivity", 0.5, 1.5, 0.05)
	_traction_slider = _add_slider(box, "Traction assist", 0.0, 1.0, 0.05)
	_abs_slider = _add_slider(box, "ABS assist", 0.0, 1.0, 0.05)

	_volume_slider.value_changed.connect(_on_volume_changed)
	_music_slider.value_changed.connect(_on_music_changed)
	_damage_slider.value_changed.connect(_on_damage_changed)
	_steer_slider.value_changed.connect(_on_steer_changed)
	_traction_slider.value_changed.connect(_on_traction_changed)
	_abs_slider.value_changed.connect(_on_abs_changed)

	var display_row := HBoxContainer.new()
	var display_label := Label.new()
	display_label.text = "Window"
	display_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	display_row.add_child(display_label)
	_resolution_option = OptionButton.new()
	_resolution_option.add_item("1280x720", 0)
	_resolution_option.add_item("1600x900", 1)
	_resolution_option.add_item("1920x1080", 2)
	_resolution_option.item_selected.connect(_on_resolution_selected)
	display_row.add_child(_resolution_option)

	_fullscreen_toggle = CheckButton.new()
	_fullscreen_toggle.text = "Fullscreen"
	_fullscreen_toggle.toggled.connect(_on_fullscreen_toggled)

	# Window size and fullscreen are controlled by the browser, not the game.
	if not OS.has_feature("web"):
		box.add_child(display_row)
		box.add_child(_fullscreen_toggle)

	_hud_toggle = CheckButton.new()
	_hud_toggle.text = "Show race HUD"
	_hud_toggle.toggled.connect(_on_hud_toggled)
	box.add_child(_hud_toggle)

	_pacenotes_toggle = CheckButton.new()
	_pacenotes_toggle.text = "Show pacenotes"
	_pacenotes_toggle.toggled.connect(_on_pacenotes_toggled)
	box.add_child(_pacenotes_toggle)

	var camera_row := HBoxContainer.new()
	box.add_child(camera_row)
	var camera_label := Label.new()
	camera_label.text = "Default camera"
	camera_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	camera_row.add_child(camera_label)
	_camera_option = OptionButton.new()
	_camera_option.add_item("Chase")
	_camera_option.add_item("Bonnet")
	_camera_option.add_item("Cockpit")
	_camera_option.item_selected.connect(_on_camera_selected)
	camera_row.add_child(_camera_option)

	var livery_label := Label.new()
	livery_label.text = "Car colour"
	box.add_child(livery_label)
	var livery_row := HBoxContainer.new()
	livery_row.add_theme_constant_override("separation", 4)
	box.add_child(livery_row)
	var swatch_names := ["Default", "Red", "Blue", "Green", "Yellow", "Purple", "Orange", "Black"]
	for i in _LIVERY_COLORS.size():
		var sw := Button.new()
		sw.custom_minimum_size = Vector2(32, 24)
		sw.tooltip_text = swatch_names[i]
		if _LIVERY_COLORS[i].a > 0.1:
			var style := StyleBoxFlat.new()
			style.bg_color = _LIVERY_COLORS[i]
			style.border_width_bottom = 2
			style.border_width_top = 2
			style.border_width_left = 2
			style.border_width_right = 2
			style.border_color = Color(0, 0, 0, 0.5)
			sw.add_theme_stylebox_override("normal", style)
		else:
			sw.text = "Def"
		sw.pressed.connect(_on_livery_color.bind(i))
		livery_row.add_child(sw)
		_livery_swatches.append(sw)

	var separator := HSeparator.new()
	box.add_child(separator)

	var controls_title := Label.new()
	controls_title.text = "CONTROLS"
	controls_title.add_theme_font_size_override("font_size", 22)
	box.add_child(controls_title)

	for action in ACTION_LABELS.keys():
		var row := HBoxContainer.new()
		box.add_child(row)
		var label := Label.new()
		label.text = ACTION_LABELS[action]
		label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(label)
		var button := Button.new()
		button.custom_minimum_size = Vector2(150, 0)
		button.pressed.connect(_start_rebind.bind(action))
		row.add_child(button)
		_key_buttons[action] = button

	var reset_button := Button.new()
	reset_button.text = "Reset Controls"
	reset_button.pressed.connect(_on_reset_keys)
	box.add_child(reset_button)

	var reset_all_button := Button.new()
	reset_all_button.text = "Reset All Options"
	reset_all_button.pressed.connect(_on_reset_all)
	box.add_child(reset_all_button)

	var close_button := Button.new()
	close_button.text = "Close (Esc)"
	close_button.pressed.connect(_toggle)
	box.add_child(close_button)

	var menu_button := Button.new()
	menu_button.text = "Return to Main Menu"
	menu_button.pressed.connect(_return_to_menu)
	box.add_child(menu_button)

	var hint := Label.new()
	hint.text = "Changes are saved automatically to user://rally_settings.cfg"
	hint.modulate = Color(0.8, 0.8, 0.85)
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(hint)

func _add_slider(parent: VBoxContainer, text: String, min_value: float, max_value: float, step: float) -> HSlider:
	var row := VBoxContainer.new()
	parent.add_child(row)
	var label := Label.new()
	label.text = text
	row.add_child(label)
	var slider := HSlider.new()
	slider.min_value = min_value
	slider.max_value = max_value
	slider.step = step
	slider.custom_minimum_size = Vector2(0, 24)
	row.add_child(slider)
	return slider

func _refresh_values() -> void:
	if _damage_slider == null:
		return
	_volume_slider.set_value_no_signal(GameSettings.master_volume)
	_music_slider.set_value_no_signal(GameSettings.music_volume)
	_damage_slider.set_value_no_signal(GameSettings.damage_multiplier)
	_steer_slider.set_value_no_signal(GameSettings.steering_sensitivity)
	_traction_slider.set_value_no_signal(GameSettings.traction_assist)
	_abs_slider.set_value_no_signal(GameSettings.abs_assist)
	_fullscreen_toggle.set_pressed_no_signal(GameSettings.fullscreen)
	_hud_toggle.set_pressed_no_signal(GameSettings.hud_visible)
	_pacenotes_toggle.set_pressed_no_signal(GameSettings.pacenotes_enabled)
	var resolution_index := 0
	if GameSettings.window_width >= 1900:
		resolution_index = 2
	elif GameSettings.window_width >= 1500:
		resolution_index = 1
	_resolution_option.select(resolution_index)
	_camera_option.select(clampi(GameSettings.default_camera, 0, 2))
	if _pause_restart != null:
		_pause_restart.disabled = get_tree().get_first_node_in_group("stage_timer") == null
	_refresh_key_buttons()

func _refresh_key_buttons() -> void:
	for action in _key_buttons.keys():
		var button: Button = _key_buttons[action]
		button.text = GameSettings.key_name(action) if action != _rebinding_action else "Press a key..."

func _start_rebind(action: String) -> void:
	_rebinding_action = action
	_refresh_key_buttons()

func _cancel_rebind() -> void:
	_rebinding_action = ""
	_refresh_key_buttons()

func _on_reset_keys() -> void:
	GameSettings.reset_keybinds()
	_rebinding_action = ""
	_refresh_key_buttons()

func _on_pause_restart() -> void:
	var timer := get_tree().get_first_node_in_group("stage_timer")
	if timer != null and timer.has_method("restart_race"):
		timer.call("restart_race")
	_toggle()

func _on_quit() -> void:
	get_tree().quit()

func _return_to_menu() -> void:
	var progression := get_node_or_null("/root/Progression")
	if progression != null:
		progression.set("active_event_id", "")
	visible = false
	SceneRouter.goto("res://scenes/main_menu.tscn")

func _on_reset_all() -> void:
	GameSettings.damage_multiplier = 1.0
	GameSettings.steering_sensitivity = 1.0
	GameSettings.traction_assist = 0.0
	GameSettings.abs_assist = 0.0
	GameSettings.hud_visible = true
	GameSettings.pacenotes_enabled = true
	GameSettings.default_camera = 0
	GameSettings.master_volume = 0.8
	GameSettings.music_volume = 0.5
	GameSettings.fullscreen = false
	GameSettings.window_width = 1280
	GameSettings.window_height = 720
	GameSettings.car_livery_color = Color(0, 0, 0, 0)
	GameSettings.suspension_stiffness = 1.0
	GameSettings.brake_bias = 1.0
	GameSettings.turbo_multiplier = 1.0
	GameSettings.reset_keybinds()
	GameSettings.apply_audio()
	GameSettings.apply_display()
	GameSettings.commit()
	_rebinding_action = ""
	_refresh_values()

func _on_volume_changed(value: float) -> void:
	GameSettings.master_volume = value
	GameSettings.apply_audio()
	GameSettings.commit()

func _on_music_changed(value: float) -> void:
	GameSettings.music_volume = value
	GameSettings.commit()

func _on_fullscreen_toggled(pressed: bool) -> void:
	GameSettings.fullscreen = pressed
	GameSettings.apply_display()
	GameSettings.commit()

func _on_resolution_selected(index: int) -> void:
	match index:
		1:
			GameSettings.window_width = 1600
			GameSettings.window_height = 900
		2:
			GameSettings.window_width = 1920
			GameSettings.window_height = 1080
		_:
			GameSettings.window_width = 1280
			GameSettings.window_height = 720
	GameSettings.apply_display()
	GameSettings.commit()

func _on_damage_changed(value: float) -> void:
	GameSettings.damage_multiplier = value
	GameSettings.commit()

func _on_steer_changed(value: float) -> void:
	GameSettings.steering_sensitivity = value
	GameSettings.commit()

func _on_traction_changed(value: float) -> void:
	GameSettings.traction_assist = value
	GameSettings.commit()

func _on_abs_changed(value: float) -> void:
	GameSettings.abs_assist = value
	GameSettings.commit()

func _on_hud_toggled(pressed: bool) -> void:
	GameSettings.hud_visible = pressed
	GameSettings.commit()

func _on_pacenotes_toggled(pressed: bool) -> void:
	GameSettings.pacenotes_enabled = pressed
	GameSettings.commit()

func _on_camera_selected(index: int) -> void:
	GameSettings.default_camera = index
	for rig in get_tree().get_nodes_in_group("camera_rig"):
		if rig.has_method("set_view_index"):
			rig.set_view_index(index)
	GameSettings.commit()

func _on_livery_color(index: int) -> void:
	GameSettings.car_livery_color = _LIVERY_COLORS[index]
	GameSettings.commit()
	# Apply to any car already in the scene.
	for car in get_tree().get_nodes_in_group("player_car"):
		if car.has_method("_on_livery_settings_changed"):
			car.call("_on_livery_settings_changed")
