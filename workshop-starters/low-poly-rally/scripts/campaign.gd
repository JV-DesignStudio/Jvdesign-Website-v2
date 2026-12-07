extends Control
class_name Campaign
## campaign.gd - Multi-stage championship mode.
## Tracks stage order, cumulative time and campaign progress.

const SAVE_PATH := "user://rally_campaign.cfg"

var _current_stage := 0
var _cumulative_time := 0.0
var _stage_times: Array[float] = []
var _box: VBoxContainer
var _status_label: Label
var _time_label: Label

func _ready() -> void:
	_load_progress()
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var bg := ColorRect.new()
	bg.color = Color(0.055, 0.075, 0.1, 1)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)

	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)

	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(540, 0)
	center.add_child(panel)

	var margin := MarginContainer.new()
	for s in ["margin_left", "margin_right", "margin_top", "margin_bottom"]:
		margin.add_theme_constant_override(s, 24)
	panel.add_child(margin)

	_box = VBoxContainer.new()
	_box.add_theme_constant_override("separation", 10)
	margin.add_child(_box)

	var title := Label.new()
	title.text = "CHAMPIONSHIP MODE"
	title.add_theme_font_size_override("font_size", 36)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_box.add_child(title)

	_status_label = Label.new()
	_status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_box.add_child(_status_label)

	_time_label = Label.new()
	_time_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_box.add_child(_time_label)

	_box.add_child(HSeparator.new())
	_build_stage_list()
	_box.add_child(HSeparator.new())

	var btn_row := HBoxContainer.new()
	btn_row.add_theme_constant_override("separation", 8)
	_box.add_child(btn_row)

	var total_stages := StageCatalog.get_entries().size()
	var start_btn := Button.new()
	if _current_stage >= total_stages and total_stages > 0:
		start_btn.text = "Championship Complete"
	elif _current_stage > 0:
		start_btn.text = "Continue Championship"
	else:
		start_btn.text = "Start Championship"
	start_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	start_btn.pressed.connect(_on_start)
	btn_row.add_child(start_btn)

	var reset_btn := Button.new()
	reset_btn.text = "Reset Progress"
	reset_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	reset_btn.pressed.connect(_on_reset)
	btn_row.add_child(reset_btn)

	var back_btn := Button.new()
	back_btn.text = "Main Menu"
	back_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	back_btn.pressed.connect(_on_back)
	btn_row.add_child(back_btn)

	_refresh_ui()
	await get_tree().process_frame
	UIFocus.focus_first_button(self)

func _build_stage_list() -> void:
	var entries := StageCatalog.get_entries()
	for i in entries.size():
		var entry = entries[i]
		var row := HBoxContainer.new()
		_box.add_child(row)
		var num := Label.new()
		num.text = "%d." % (i + 1)
		num.custom_minimum_size = Vector2(28, 0)
		row.add_child(num)
		var name_lbl := Label.new()
		name_lbl.text = entry["name"]
		name_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(name_lbl)
		var time_lbl := Label.new()
		if i < _stage_times.size():
			time_lbl.text = StageCatalog.format_best(_stage_times[i])
		elif i == _current_stage:
			time_lbl.text = "→ NEXT"
			time_lbl.modulate = Color(0.3, 1.0, 0.4)
		else:
			time_lbl.text = "--"
		time_lbl.custom_minimum_size = Vector2(80, 0)
		time_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		row.add_child(time_lbl)

func _refresh_ui() -> void:
	var entries := StageCatalog.get_entries()
	var total := entries.size()
	if _current_stage >= total:
		_status_label.text = "CHAMPIONSHIP COMPLETE!"
		_status_label.modulate = Color(0.3, 1.0, 0.4)
	else:
		_status_label.text = "Stage %d / %d — %s" % [
			_current_stage + 1, total, entries[_current_stage]["name"]
		]
		_status_label.modulate = Color.WHITE
	if _cumulative_time > 0.0:
		_time_label.text = "Total time: %s" % StageCatalog.format_best(_cumulative_time)
	else:
		_time_label.text = ""

func _on_start() -> void:
	var entries := StageCatalog.get_entries()
	if _current_stage >= entries.size():
		return
	# Mark campaign as active so the HUD knows to show campaign buttons.
	_save_progress(true)
	SceneRouter.goto(str(entries[_current_stage]["path"]))

func _on_reset() -> void:
	_current_stage = 0
	_cumulative_time = 0.0
	_stage_times.clear()
	_save_progress()
	get_tree().reload_current_scene()

func _on_back() -> void:
	SceneRouter.goto("res://scenes/main_menu.tscn")

func _load_progress() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return
	_current_stage = int(cfg.get_value("campaign", "current_stage", 0))
	_cumulative_time = float(cfg.get_value("campaign", "cumulative_time", 0.0))
	var times = cfg.get_value("campaign", "stage_times", [])
	_stage_times.clear()
	for t in times:
		_stage_times.append(float(t))

func _save_progress(active := false) -> void:
	var cfg := ConfigFile.new()
	cfg.load(SAVE_PATH)  # keep existing keys
	cfg.set_value("campaign", "current_stage", _current_stage)
	cfg.set_value("campaign", "cumulative_time", _cumulative_time)
	cfg.set_value("campaign", "stage_times", Array(_stage_times))
	cfg.set_value("campaign", "active", active)
	cfg.save(SAVE_PATH)

## Called by HUD when a campaign stage finishes. Returns the next stage path.
static func record_stage_finish(stage_time: float) -> String:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return ""
	if not bool(cfg.get_value("campaign", "active", false)):
		return ""
	var current := int(cfg.get_value("campaign", "current_stage", 0))
	var cumulative := float(cfg.get_value("campaign", "cumulative_time", 0.0))
	var times = cfg.get_value("campaign", "stage_times", [])
	times.append(stage_time)
	cumulative += stage_time
	current += 1
	cfg.set_value("campaign", "current_stage", current)
	cfg.set_value("campaign", "cumulative_time", cumulative)
	cfg.set_value("campaign", "stage_times", times)
	var entries := StageCatalog.get_entries()
	if current < entries.size():
		cfg.set_value("campaign", "active", true)
		cfg.save(SAVE_PATH)
		return entries[current]["path"]
	else:
		cfg.set_value("campaign", "active", false)
		cfg.save(SAVE_PATH)
		return ""

## Stop counting stage finishes toward the championship without resetting the
## saved progress, so "Continue Championship" still works from its screen.
static func abandon() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return
	if not bool(cfg.get_value("campaign", "active", false)):
		return
	cfg.set_value("campaign", "active", false)
	cfg.save(SAVE_PATH)

static func is_active() -> bool:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return false
	return bool(cfg.get_value("campaign", "active", false))

## Path of the stage the player is expected to race next, or "" if the
## championship is not running or is complete. The HUD compares this with the
## current scene before recording a finish, so a normal stage race cannot
## accidentally advance the championship.
static func current_stage_path() -> String:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return ""
	if not bool(cfg.get_value("campaign", "active", false)):
		return ""
	var current := int(cfg.get_value("campaign", "current_stage", 0))
	var entries := StageCatalog.get_entries()
	if current < 0 or current >= entries.size():
		return ""
	return str(entries[current]["path"])

## Cumulative championship time recorded so far.
static func total_time() -> float:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return 0.0
	return float(cfg.get_value("campaign", "cumulative_time", 0.0))
