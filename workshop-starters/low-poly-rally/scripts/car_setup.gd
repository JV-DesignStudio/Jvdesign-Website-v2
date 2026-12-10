extends Control
## car_setup.gd - pre-race car setup screen.
##
## Shown before a stage starts (or from the main menu). The player adjusts
## three tuning knobs that change how the car handles during the stage.
##
## Suspension stiffness  - higher = stiffer ride, more responsive on tarmac
## Brake bias            - higher = more rear braking, easier to rotate
## Turbo multiplier      - higher = stronger nitro boost
##
## Values are stored in GameSettings and applied by RallyCar._ready().

signal setup_confirmed(stage_path: String)

var _stage_path := ""
var _stage_label: Label
var _race_button: Button
var _susp_slider: HSlider
var _brake_slider: HSlider
var _turbo_slider: HSlider
var _susp_val: Label
var _brake_val: Label
var _turbo_val: Label

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_build_ui()
	_refresh()
	await get_tree().process_frame
	if _race_button != null:
		_race_button.grab_focus()

func open(stage_path: String) -> void:
	_stage_path = stage_path
	if _stage_path != "":
		GameSettings.last_stage_path = _stage_path
		GameSettings.commit()
	_refresh()
	visible = true

func _build_ui() -> void:
	var bg := ColorRect.new()
	bg.color = Color(0.055, 0.075, 0.1, 0.95)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)

	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)

	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(500, 0)
	center.add_child(panel)

	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 24)
	margin.add_theme_constant_override("margin_right", 24)
	margin.add_theme_constant_override("margin_top", 20)
	margin.add_theme_constant_override("margin_bottom", 20)
	panel.add_child(margin)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 12)
	margin.add_child(box)

	var title := Label.new()
	title.text = "CAR SETUP"
	title.add_theme_font_size_override("font_size", 34)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)

	var hint := Label.new()
	hint.text = "Tune your car before you go. Changes apply until you reset all options."
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint.modulate = Color(0.78, 0.84, 0.9)
	box.add_child(hint)

	_stage_label = Label.new()
	_stage_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_stage_label.add_theme_font_size_override("font_size", 16)
	_stage_label.modulate = Color(0.55, 0.85, 1.0)
	box.add_child(_stage_label)

	box.add_child(HSeparator.new())

	_susp_slider = _add_row(box, "Suspension Stiffness", 0.5, 2.0, 0.05)
	_susp_val = _add_value_label(box)
	_brake_slider = _add_row(box, "Brake Bias (rear)", 0.5, 1.5, 0.05)
	_brake_val = _add_value_label(box)
	_turbo_slider = _add_row(box, "Turbo Multiplier", 0.5, 2.0, 0.1)
	_turbo_val = _add_value_label(box)

	_susp_slider.value_changed.connect(_on_susp_changed)
	_brake_slider.value_changed.connect(_on_brake_changed)
	_turbo_slider.value_changed.connect(_on_turbo_changed)

	box.add_child(HSeparator.new())

	var btn_row := HBoxContainer.new()
	btn_row.add_theme_constant_override("separation", 10)
	box.add_child(btn_row)

	var reset_btn := Button.new()
	reset_btn.text = "Reset Setup"
	reset_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	reset_btn.pressed.connect(_on_reset)
	btn_row.add_child(reset_btn)

	_race_button = Button.new()
	_race_button.text = "Race!"
	_race_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_race_button.pressed.connect(_on_race)
	btn_row.add_child(_race_button)

	var back_btn := Button.new()
	back_btn.text = "Back"
	back_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	back_btn.pressed.connect(_on_back)
	btn_row.add_child(back_btn)

func _add_row(parent: VBoxContainer, text: String, min_val: float, max_val: float, step: float) -> HSlider:
	var row := VBoxContainer.new()
	parent.add_child(row)
	var lbl := Label.new()
	lbl.text = text
	row.add_child(lbl)
	var slider := HSlider.new()
	slider.min_value = min_val
	slider.max_value = max_val
	slider.step = step
	slider.custom_minimum_size = Vector2(0, 24)
	row.add_child(slider)
	return slider

func _add_value_label(parent: VBoxContainer) -> Label:
	var lbl := Label.new()
	lbl.modulate = Color(0.78, 0.84, 0.9)
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	lbl.add_theme_font_size_override("font_size", 10)
	parent.add_child(lbl)
	return lbl

func _refresh() -> void:
	if _susp_slider == null:
		return
	_susp_slider.set_value_no_signal(GameSettings.suspension_stiffness)
	_brake_slider.set_value_no_signal(GameSettings.brake_bias)
	_turbo_slider.set_value_no_signal(GameSettings.turbo_multiplier)
	_update_labels()
	if _stage_label != null:
		if _stage_path == "":
			_stage_label.text = "No stage selected"
		else:
			_stage_label.text = "Next stage: " + _stage_display_name()

func _stage_display_name() -> String:
	for entry in StageCatalog.get_entries():
		if str(entry["path"]) == _stage_path:
			return str(entry["name"])
	return _stage_path.get_file().get_basename().replace("_", " ").capitalize()

func _update_labels() -> void:
	_susp_val.text = "%.2f  (1.0 = default)" % _susp_slider.value
	_brake_val.text = "%.2f  (1.0 = balanced)" % _brake_slider.value
	_turbo_val.text = "%.1fx  (1.0 = default)" % _turbo_slider.value

func _on_susp_changed(v: float) -> void:
	GameSettings.suspension_stiffness = v
	GameSettings.commit()
	_update_labels()

func _on_brake_changed(v: float) -> void:
	GameSettings.brake_bias = v
	GameSettings.commit()
	_update_labels()

func _on_turbo_changed(v: float) -> void:
	GameSettings.turbo_multiplier = v
	GameSettings.commit()
	_update_labels()

func _on_reset() -> void:
	GameSettings.suspension_stiffness = 1.0
	GameSettings.brake_bias = 1.0
	GameSettings.turbo_multiplier = 1.0
	GameSettings.commit()
	_refresh()

## Exported builds remap .tscn scenes to .scn inside the .pck, so
## FileAccess.file_exists() reports false even though the stage loads.
## ResourceLoader.exists() follows the remap table and is safe here.
func _stage_exists(stage_path: String) -> bool:
	if stage_path == "":
		return false
	if stage_path.begins_with("res://"):
		return ResourceLoader.exists(stage_path)
	return FileAccess.file_exists(stage_path)

func _on_race() -> void:
	if not _stage_exists(_stage_path):
		# Keep the overlay open and explain what is wrong instead of vanishing.
		if _stage_label != null:
			_stage_label.text = "Stage not found: " + _stage_path
			_stage_label.modulate = Color(1.0, 0.55, 0.45)
		return
	GameSettings.last_stage_path = _stage_path
	GameSettings.commit()
	visible = false
	SceneRouter.goto(_stage_path)

func _on_back() -> void:
	visible = false
	await get_tree().process_frame
	UIFocus.focus_first_button(get_parent())
