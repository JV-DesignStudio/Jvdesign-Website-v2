extends CanvasLayer
## hud.gd - the rally HUD.
##
## The HUD does not run the race itself. StageTimer owns the clock and emits
## signals; the car owns speed, gear and health. This script simply reads those
## values and updates labels and bars.
##
## A bar is just a coloured rectangle. We change its width from 0 to 100% by
## setting size.x, which is a nice simple first HUD exercise.

@onready var time_label: Label = $TimeLabel
@onready var split_label: Label = $SplitLabel
@onready var result_label: Label = $ResultLabel
@onready var countdown_label: Label = $CountdownLabel

@onready var health_label: Label = $HealthLabel
@onready var health_fill: ColorRect = $HealthFill
@onready var speed_label: Label = $SpeedLabel
@onready var gear_label: Label = $GearLabel
@onready var progress_fill: ColorRect = $ProgressFill
@onready var distance_label: Label = get_node_or_null("DistanceLabel")
@onready var damage_flash: ColorRect = $DamageFlash

var stage_timer: Node = null
var car: RallyCar = null

## Used to cancel the delayed "hide GO!" timer if a new run starts first.
var _hide_token := 0
var _last_countdown := -1

# Full width of each bar, measured once when the scene starts.
var _health_bar_width := 1.0
var _progress_bar_width := 1.0
var _flash_alpha := 0.0
var _low_health_tint := 0.0

var _results_root: CenterContainer
var _results_title: Label
var _results_detail: Label
var _next_button: Button
var _retry_button: Button
var _next_path := ""
var _hud_nodes: Array[CanvasItem] = []

## Rival (AI car) marker and gap readout.
var _rival: Node = null
var _rival_marker: ColorRect
var _rival_label: Label
var _player_fraction := 0.0

## Nitro bar.
var _nitro_fill: ColorRect
var _nitro_bar_width := 292.0
var _nitro_label: Label

## Tire wear bar.
var _tire_fill: ColorRect
var _tire_bar_width := 292.0
var _tire_label: Label

## Speed vignette.
var _speed_vignette: ColorRect

## Drift score bar.
var _drift_fill: ColorRect
var _drift_label: Label
var _drift_score_bar_width := 292.0

## Weather overlay.
var _weather_overlay: ColorRect
var _weather_factor := 0.0

## Windshield crack overlay.
var _windshield_crack: WindshieldCrack

## Split delta (+/- vs best) label.
var _split_delta_label: Label
var _split_delta_timer := 0.0

## Wrong-way warning.
var _wrong_way_label: Label
var _wrong_way_time := 0.0

## Pre-race stage notes panel.
var _stage_notes_panel: PanelContainer

## Minimap.
var _minimap: MinimapControl

## Suspension bars.
var _susp_fills: Array[ColorRect] = []

func _ready() -> void:
	car = get_tree().get_first_node_in_group("player_car") as RallyCar
	stage_timer = get_node_or_null("../StageTimer")

	_build_results_panel()
	_build_nitro_bar()
	_build_tire_wear_bar()
	_build_weather_overlay()
	_build_speed_vignette()
	_build_drift_score()
	_build_windshield_crack()
	_build_minimap()
	_build_suspension_bars()
	_build_split_delta()
	_build_wrong_way()
	# Collect the HUD nodes after every builder runs, so the "Show race HUD"
	# toggle also hides the dynamically created bars, minimap and overlays.
	_hud_nodes.clear()
	for child in get_children():
		if child is CanvasItem and child != _results_root:
			_hud_nodes.append(child)
	_apply_hud_visibility()
	_find_rival.call_deferred()
	GameSettings.changed.connect(_on_settings_changed)

	# Remember the starting width of the health and progress fills.
	_health_bar_width = maxf(health_fill.size.x, 1.0)
	_progress_bar_width = maxf(progress_fill.size.x, 1.0)

	if car != null:
		car.damaged.connect(_on_car_damaged)
		car.wrecked.connect(_on_car_wrecked)
		car.nitro_changed.connect(_on_nitro_changed)
		car.tire_wear_changed.connect(_on_tire_wear_changed)
		if car.has_signal("drift_score_changed"):
			car.drift_score_changed.connect(_on_drift_changed)
		_update_health(car.health, car.max_health)
		if _minimap != null:
			_minimap.car = car

	if stage_timer == null:
		countdown_label.visible = false
		if distance_label != null:
			distance_label.text = "DIST --"
		return

	# Connect every signal the timer offers.
	stage_timer.connect("countdown_updated", _on_countdown)
	stage_timer.connect("race_started", _on_race_started)
	stage_timer.connect("split_taken", _on_split)
	stage_timer.connect("stage_finished", _on_finish)
	if stage_timer.has_signal("stage_failed"):
		stage_timer.connect("stage_failed", _on_stage_failed)
	stage_timer.connect("time_updated", _on_time)
	stage_timer.connect("progress_updated", _on_progress)
	stage_timer.connect("recovered", _on_recovered)
	if stage_timer.has_signal("weather_changed"):
		stage_timer.connect("weather_changed", _on_weather_changed)
	if stage_timer.has_signal("split_delta"):
		stage_timer.connect("split_delta", _on_split_delta)
	_show_best(float(stage_timer.get("best_time")))
	_build_stage_notes()

	# Initialise minimap route once stage_timer is known.
	if _minimap != null:
		var track_path := stage_timer.get("track_path") as Path3D
		if track_path != null:
			_minimap.init_route(track_path)

func _process(delta: float) -> void:
	# Speed, gear and health change every frame, so read them every frame.
	if car != null:
		var kmh := car.get_speed_kmh()
		speed_label.text = str(roundi(kmh))
		speed_label.modulate = Color(1, 1, 1) if kmh < 120.0 else Color(1, 0.76, 0.3)
		gear_label.text = car.get_gear_text()
		gear_label.modulate = Color(1, 0.42, 0.3) if car.gear < 0 else Color.WHITE
		_update_health(car.health, car.max_health)
		_update_suspension_bars()
		_update_windshield_crack(car.health, car.max_health)
		_update_speed_vignette(kmh)
		_update_wrong_way(delta)
		_update_rival()

	# Fade the split delta label out after a few seconds.
	if _split_delta_timer > 0.0:
		_split_delta_timer -= delta
		if _split_delta_label != null:
			_split_delta_label.modulate.a = clampf(_split_delta_timer, 0.0, 1.0)

	# Fade the red damage flash, but keep a faint red edge when health is low.
	if _flash_alpha > 0.0:
		_flash_alpha = maxf(_flash_alpha - delta * 1.8, 0.0)
	damage_flash.color.a = maxf(_flash_alpha, _low_health_tint)

	# Redraw minimap every frame.
	if _minimap != null:
		_minimap.queue_redraw()

func _on_settings_changed() -> void:
	_apply_hud_visibility()

## Hide the normal HUD elements without hiding the finish results panel.
func _apply_hud_visibility() -> void:
	for node in _hud_nodes:
		if is_instance_valid(node):
			node.visible = GameSettings.hud_visible

## Update the health bar, its colour and the health text.
func _update_health(health: float, max_health: float) -> void:
	var ratio := 0.0
	if max_health > 0.0:
		ratio = clampf(health / max_health, 0.0, 1.0)

	health_fill.size.x = _health_bar_width * ratio

	if ratio > 0.6:
		health_fill.color = Color(0.24, 0.85, 0.35, 1)
	elif ratio > 0.3:
		health_fill.color = Color(0.95, 0.75, 0.15, 1)
	else:
		health_fill.color = Color(0.92, 0.2, 0.16, 1)

	_low_health_tint = 0.0
	if ratio < 0.35:
		_low_health_tint = (0.35 - ratio) / 0.35 * 0.12

	if ratio <= 0.0:
		health_label.text = "WRECKED"
	else:
		health_label.text = "HEALTH %d%%" % roundi(ratio * 100.0)

## The car took a hit: flash the screen red.
func _on_car_damaged(amount: float, _health: float) -> void:
	_flash_alpha = clampf(_flash_alpha + amount / 45.0, 0.12, 0.45)

## The car broke apart. Either it is about to respawn at a checkpoint, or the
## run is over and the player needs to press R.
func _on_car_wrecked() -> void:
	var recoverable := stage_timer != null and bool(stage_timer.get("checkpoint_respawn"))
	_flash_alpha = 0.55
	countdown_label.visible = false
	result_label.visible = true
	if recoverable:
		result_label.text = "WRECKED - recovering at checkpoint..."
	else:
		result_label.text = "WRECKED"

## The car is back on the road after checkpoint recovery.
func _on_recovered() -> void:
	_flash_alpha = 0.0
	result_label.visible = false
	countdown_label.visible = false

## Update the stage progress bar and the distance readout.
func _on_progress(done: float, left: float, fraction: float) -> void:
	if distance_label != null:
		distance_label.text = "%d m / %d m" % [roundi(done), roundi(done + left)]
	progress_fill.size.x = _progress_bar_width * clampf(fraction, 0.0, 1.0)
	_player_fraction = clampf(fraction, 0.0, 1.0)

## 3, 2, 1, GO! The value is time left, so ceil() turns 2.4 into "3".
func _on_countdown(value: float) -> void:
	_hide_token += 1
	_hide_results()
	countdown_label.visible = true
	if value > 0.0:
		var shown := ceili(value)
		if shown != _last_countdown:
			_last_countdown = shown
			AudioManager.countdown_beep()
		countdown_label.text = str(shown)
		result_label.visible = false
	else:
		countdown_label.text = "GO!"

## Show GO! briefly, then hide it and clear the old run's result.
func _on_race_started() -> void:
	_hide_token += 1
	var token := _hide_token
	_hide_results()
	if _stage_notes_panel != null:
		_stage_notes_panel.visible = false
	countdown_label.text = "GO!"
	_flash_alpha = 0.0
	damage_flash.color.a = 0.0
	AudioManager.go_beep()

	await get_tree().create_timer(0.8).timeout
	if token != _hide_token:
		return
	countdown_label.visible = false
	result_label.visible = false
	split_label.text = "SPLIT  --"

func _on_time(seconds: float) -> void:
	time_label.text = "TIME  %0.2f" % seconds

func _on_split(number: int, seconds: float) -> void:
	split_label.text = "SPLIT %d  %0.2f" % [number, seconds]

## The run is over: show the total, the best time and every split.
func _on_finish(total: float, splits: Array, best: float, is_new_best: bool) -> void:
	AudioManager.finish_sting()
	time_label.text = "FINISH  %0.2f" % total
	result_label.visible = true
	result_label.text = "NEW BEST!" if is_new_best else "BEST  %0.2f" % best

	var parts := PackedStringArray()
	for s in splits:
		parts.append("%0.2f" % s)
	split_label.text = "Splits: " + ", ".join(parts)
	_show_results(total, splits, best, is_new_best)

## The car was wrecked and checkpoint recovery is disabled, so the run ends.
func _on_stage_failed(total: float, splits: Array, best: float) -> void:
	AudioManager.finish_sting()
	time_label.text = "WRECKED  %0.2f" % total
	result_label.visible = true
	result_label.text = "BEST  %0.2f" % best if best > 0.0 else "RUN ENDED"
	_show_failed_results(total, splits, best)

func _show_failed_results(total: float, splits: Array, best: float) -> void:
	if _results_root == null:
		return
	_results_title.text = "WRECKED"
	_results_title.modulate = Color(1.0, 0.5, 0.4)
	_results_detail.text = "TIME %s\nBEST %s%s" % [
		StageCatalog.format_best(total),
		StageCatalog.format_best(best),
		_format_splits(splits),
	]
	_next_path = ""
	_next_button.visible = false
	_retry_button.visible = true
	_results_root.visible = true
	_focus_results.call_deferred()

func _build_results_panel() -> void:
	_results_root = CenterContainer.new()
	_results_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_results_root.mouse_filter = Control.MOUSE_FILTER_STOP
	_results_root.visible = false
	add_child(_results_root)

	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(520, 0)
	_results_root.add_child(panel)

	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 22)
	margin.add_theme_constant_override("margin_right", 22)
	margin.add_theme_constant_override("margin_top", 18)
	margin.add_theme_constant_override("margin_bottom", 18)
	panel.add_child(margin)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	margin.add_child(box)

	_results_title = Label.new()
	_results_title.add_theme_font_size_override("font_size", 32)
	_results_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(_results_title)

	_results_detail = Label.new()
	_results_detail.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_results_detail.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(_results_detail)

	var buttons := HBoxContainer.new()
	buttons.add_theme_constant_override("separation", 8)
	box.add_child(buttons)

	_retry_button = Button.new()
	_retry_button.text = "Retry"
	_retry_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_retry_button.pressed.connect(_on_retry_results)
	buttons.add_child(_retry_button)

	_next_button = Button.new()
	_next_button.text = "Next Stage"
	_next_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_next_button.pressed.connect(_on_next_results)
	buttons.add_child(_next_button)

	var menu := Button.new()
	menu.text = "Main Menu"
	menu.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	menu.pressed.connect(_on_menu_results)
	buttons.add_child(menu)

func _show_results(total: float, splits: Array, best: float, is_new_best: bool) -> void:
	if _results_root == null:
		return
	_results_title.modulate = Color.WHITE

	var progression := get_node_or_null("/root/Progression")
	if progression != null and str(progression.get("active_event_id")) != "":
		var event_id := str(progression.get("active_event_id"))
		var result: Dictionary = progression.call("record_result", event_id, total)
		var medal := int(result.get("medal", 0))
		var earned := int(result.get("credits", 0))
		var targets: Dictionary = result.get("targets", {})
		var new_best := bool(result.get("new_best", false))

		_results_title.text = "EVENT COMPLETE"
		if medal > 0:
			_results_title.text = CareerCatalog.medal_name(medal) + " MEDAL"
			_results_title.modulate = CareerCatalog.medal_color(medal)
		result_label.text = _results_title.text

		var summary := "TIME %s%s\n+%d CREDITS" % [
			StageCatalog.format_best(total),
			"   NEW BEST" if new_best else "",
			earned,
		]
		if not targets.is_empty():
			summary += "\nGold %s   Silver %s   Bronze %s" % [
				StageCatalog.format_best(float(targets.get("gold", 0.0))),
				StageCatalog.format_best(float(targets.get("silver", 0.0))),
				StageCatalog.format_best(float(targets.get("bronze", 0.0))),
			]
		_results_detail.text = summary
		_next_button.text = "Career"
		_next_path = "res://scenes/career.tscn"
		_next_button.visible = true
		_retry_button.visible = true
		_results_root.visible = true
		_focus_results.call_deferred()
		return

	var campaign_stage := false
	var campaign_next := ""
	if Campaign.is_active():
		var expected := Campaign.current_stage_path()
		if expected != "" and expected == _current_scene_path():
			campaign_stage = true
			campaign_next = Campaign.record_stage_finish(total)

	var split_text := _format_splits(splits)

	if campaign_stage:
		var complete := campaign_next == ""
		_results_title.text = "CHAMPIONSHIP COMPLETE!" if complete else "STAGE CLEARED"
		result_label.text = _results_title.text
		_results_detail.text = "STAGE %s\nTOTAL %s%s" % [
			StageCatalog.format_best(total),
			StageCatalog.format_best(Campaign.total_time()),
			split_text,
		]
		_next_button.text = "Final Standings" if complete else "Next Stage"
		_next_path = "res://scenes/campaign.tscn" if complete else campaign_next
		_next_button.visible = true
		_retry_button.visible = false
		_results_root.visible = true
		_focus_results.call_deferred()
		return

	_results_title.text = "NEW BEST!" if is_new_best else "FINISH"
	_results_detail.text = "TIME %s\nBEST %s%s" % [
		StageCatalog.format_best(total),
		StageCatalog.format_best(best),
		split_text,
	]
	_next_button.text = "Next Stage"
	_next_path = StageCatalog.next_path(_current_scene_path())
	_next_button.visible = _next_path != ""
	_retry_button.visible = true
	_results_root.visible = true
	_focus_results.call_deferred()

func _focus_results() -> void:
	UIFocus.focus_first_button(_results_root)

func _format_splits(splits: Array) -> String:
	var parts := PackedStringArray()
	for s in splits:
		parts.append(StageCatalog.format_best(float(s)))
	if parts.is_empty():
		return ""
	return "\nSplits: " + ", ".join(parts)

func _current_scene_path() -> String:
	if stage_timer != null:
		var stage_root := stage_timer.get_parent()
		if stage_root != null and stage_root.scene_file_path != "":
			return stage_root.scene_file_path
	if get_tree().current_scene != null:
		return get_tree().current_scene.scene_file_path
	return ""

func _hide_results() -> void:
	if _results_root != null:
		_results_root.visible = false

func _on_retry_results() -> void:
	_hide_results()
	if stage_timer != null and stage_timer.has_method("restart_race"):
		stage_timer.call("restart_race")

func _on_next_results() -> void:
	if _next_path != "":
		_clear_active_event()
		SceneRouter.goto(_next_path)

func _on_menu_results() -> void:
	_clear_active_event()
	SceneRouter.goto("res://scenes/main_menu.tscn")

func _clear_active_event() -> void:
	var progression := get_node_or_null("/root/Progression")
	if progression != null:
		progression.set("active_event_id", "")

func _show_best(best: float) -> void:
	result_label.visible = true
	if best > 0.0:
		result_label.text = "BEST  %0.2f" % best
	else:
		result_label.text = "BEST  --"

## ── New feature HUD builders ───────────────────────────────────────────────────

func _build_nitro_bar() -> void:
	var bg := ColorRect.new()
	bg.offset_left = 960.0
	bg.offset_top = 72.0
	bg.offset_right = 1256.0
	bg.offset_bottom = 88.0
	bg.color = Color(0.04, 0.05, 0.06, 0.8)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)

	_nitro_fill = ColorRect.new()
	_nitro_fill.offset_left = 962.0
	_nitro_fill.offset_top = 74.0
	_nitro_fill.offset_right = 1254.0
	_nitro_fill.offset_bottom = 86.0
	_nitro_fill.color = Color(0.1, 0.9, 0.3, 1)
	_nitro_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_nitro_fill)
	_nitro_bar_width = 292.0

	_nitro_label = Label.new()
	_nitro_label.offset_left = 960.0
	_nitro_label.offset_top = 72.0
	_nitro_label.offset_right = 1256.0
	_nitro_label.offset_bottom = 88.0
	_nitro_label.text = "NITRO"
	_nitro_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_nitro_label.add_theme_font_size_override("font_size", 10)
	_nitro_label.modulate = Color(0.5, 1.0, 0.6)
	_nitro_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_nitro_label)

func _build_tire_wear_bar() -> void:
	var bg := ColorRect.new()
	bg.offset_left = 960.0
	bg.offset_top = 93.0
	bg.offset_right = 1256.0
	bg.offset_bottom = 107.0
	bg.color = Color(0.04, 0.05, 0.06, 0.8)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)

	_tire_fill = ColorRect.new()
	_tire_fill.offset_left = 962.0
	_tire_fill.offset_top = 95.0
	_tire_fill.offset_right = 1254.0
	_tire_fill.offset_bottom = 105.0
	_tire_fill.color = Color(0.9, 0.75, 0.2, 1)
	_tire_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_tire_fill)
	_tire_bar_width = 292.0

	var lbl := Label.new()
	lbl.offset_left = 960.0
	lbl.offset_top = 93.0
	lbl.offset_right = 1256.0
	lbl.offset_bottom = 107.0
	lbl.text = "TIRES"
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	lbl.add_theme_font_size_override("font_size", 10)
	lbl.modulate = Color(1.0, 0.9, 0.5)
	lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(lbl)

func _build_weather_overlay() -> void:
	_weather_overlay = ColorRect.new()
	_weather_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_weather_overlay.color = Color(0.3, 0.4, 0.55, 0.0)
	_weather_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_weather_overlay.z_index = 1
	add_child(_weather_overlay)

func _build_windshield_crack() -> void:
	_windshield_crack = WindshieldCrack.new()
	add_child(_windshield_crack)

func _build_minimap() -> void:
	_minimap = MinimapControl.new()
	_minimap.offset_left = 1280.0 - 150.0 - 8.0
	_minimap.offset_top = 720.0 - 150.0 - 8.0
	_minimap.offset_right = 1280.0 - 8.0
	_minimap.offset_bottom = 720.0 - 8.0
	_minimap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_minimap)

func _build_suspension_bars() -> void:
	# Four small vertical bars in the bottom-left corner representing
	# FL, FR, RL, RR suspension compression.
	var labels := ["FL", "FR", "RL", "RR"]
	var colors := [Color(0.4, 0.75, 1.0), Color(0.4, 0.75, 1.0), Color(0.3, 0.6, 1.0), Color(0.3, 0.6, 1.0)]
	var base_x := 12.0
	var base_y := 720.0 - 70.0
	var bar_w := 14.0
	var bar_h := 55.0
	var gap := 18.0
	for i in 4:
		var x := base_x + i * gap
		var bg := ColorRect.new()
		bg.offset_left = x
		bg.offset_top = base_y
		bg.offset_right = x + bar_w
		bg.offset_bottom = base_y + bar_h
		bg.color = Color(0.08, 0.1, 0.12, 0.7)
		bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(bg)

		var fill := ColorRect.new()
		fill.offset_left = x + 1
		fill.offset_top = base_y + 1
		fill.offset_right = x + bar_w - 1
		fill.offset_bottom = base_y + bar_h - 1
		fill.color = colors[i]
		fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(fill)
		_susp_fills.append(fill)

		var lbl := Label.new()
		lbl.offset_left = x - 2
		lbl.offset_top = base_y + bar_h + 1
		lbl.offset_right = x + bar_w + 2
		lbl.offset_bottom = base_y + bar_h + 14
		lbl.text = labels[i]
		lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl.add_theme_font_size_override("font_size", 9)
		lbl.modulate = Color(0.6, 0.7, 0.9)
		lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(lbl)

func _update_suspension_bars() -> void:
	if car == null or _susp_fills.is_empty():
		return
	var base_y := 720.0 - 70.0
	var bar_h := 55.0
	var base_x := 12.0
	var gap := 18.0
	var bar_w := 14.0
	for i in _susp_fills.size():
		var comp := car.get_wheel_compression(i)
		var fill := _susp_fills[i]
		var fill_h := maxf(comp * (bar_h - 2.0), 2.0)
		var x := base_x + i * gap + 1
		fill.offset_top = base_y + (bar_h - 2.0 - fill_h)
		fill.offset_bottom = base_y + bar_h - 1

func _update_windshield_crack(health: float, max_health: float) -> void:
	if _windshield_crack == null:
		return
	var ratio := clampf(health / maxf(max_health, 1.0), 0.0, 1.0)
	var sev := 0
	if ratio < 0.25:
		sev = 2
	elif ratio < 0.5:
		sev = 1
	_windshield_crack.set_severity(sev)

func _on_nitro_changed(charge: float, active: bool) -> void:
	if _nitro_fill == null:
		return
	_nitro_fill.size.x = _nitro_bar_width * clampf(charge, 0.0, 1.0)
	if active:
		_nitro_fill.color = Color(0.3, 1.0, 0.5, 1)
	elif charge < 0.2:
		_nitro_fill.color = Color(0.9, 0.5, 0.1, 1)
	else:
		_nitro_fill.color = Color(0.1, 0.9, 0.3, 1)

func _on_tire_wear_changed(wear: float) -> void:
	if _tire_fill == null:
		return
	# Bar shows remaining grip (inverted from wear).
	_tire_fill.size.x = _tire_bar_width * clampf(1.0 - wear, 0.0, 1.0)
	if wear > 0.75:
		_tire_fill.color = Color(0.9, 0.3, 0.2, 1)
	elif wear > 0.45:
		_tire_fill.color = Color(0.95, 0.65, 0.1, 1)
	else:
		_tire_fill.color = Color(0.9, 0.75, 0.2, 1)

func _on_weather_changed(factor: float) -> void:
	_weather_factor = clampf(factor, 0.0, 1.0)
	if _weather_overlay != null:
		_weather_overlay.color.a = _weather_factor * 0.22

## Speed vignette: a dark-edge overlay that grows with speed.
func _build_speed_vignette() -> void:
	_speed_vignette = ColorRect.new()
	_speed_vignette.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_speed_vignette.color = Color(0.0, 0.0, 0.0, 0.0)
	_speed_vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_speed_vignette.z_index = 2
	add_child(_speed_vignette)

func _update_speed_vignette(kmh: float) -> void:
	if _speed_vignette == null:
		return
	var t := clampf((kmh - 60.0) / 90.0, 0.0, 1.0)
	_speed_vignette.color.a = t * 0.28

## Drift score bar: fills during drifts and shows the multiplier.
func _build_drift_score() -> void:
	var bg := ColorRect.new()
	bg.offset_left = 490.0
	bg.offset_top = 72.0
	bg.offset_right = 790.0
	bg.offset_bottom = 88.0
	bg.color = Color(0.04, 0.05, 0.06, 0.8)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)

	_drift_fill = ColorRect.new()
	_drift_fill.offset_left = 492.0
	_drift_fill.offset_top = 74.0
	_drift_fill.offset_right = 492.0  # starts at zero width
	_drift_fill.offset_bottom = 86.0
	_drift_fill.color = Color(0.9, 0.5, 0.1, 1)
	_drift_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_drift_fill)
	_drift_score_bar_width = 296.0

	_drift_label = Label.new()
	_drift_label.offset_left = 490.0
	_drift_label.offset_top = 72.0
	_drift_label.offset_right = 790.0
	_drift_label.offset_bottom = 88.0
	_drift_label.text = "DRIFT"
	_drift_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_drift_label.add_theme_font_size_override("font_size", 10)
	_drift_label.modulate = Color(1.0, 0.65, 0.2)
	_drift_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_drift_label)

func _on_drift_changed(score: float, multiplier: float) -> void:
	if _drift_fill == null:
		return
	var capped := fmod(score, 100.0)
	_drift_fill.offset_right = _drift_fill.offset_left + _drift_score_bar_width * (capped / 100.0)
	if multiplier > 1.0:
		_drift_label.text = "DRIFT  x%.1f" % multiplier
		_drift_fill.color = Color(1.0, 0.3, 0.1, 1)
	elif multiplier <= 0.0:
		_drift_label.text = "DRIFT"
		_drift_fill.color = Color(0.9, 0.5, 0.1, 1)

## ── Split delta (vs best) ────────────────────────────────────────────────────

func _build_split_delta() -> void:
	_split_delta_label = Label.new()
	_split_delta_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_split_delta_label.offset_top = 110.0
	_split_delta_label.offset_left = -100.0
	_split_delta_label.offset_right = 100.0
	_split_delta_label.offset_bottom = 136.0
	_split_delta_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_split_delta_label.add_theme_font_size_override("font_size", 22)
	_split_delta_label.modulate = Color(1, 1, 1, 0)
	_split_delta_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_split_delta_label)

func _on_split_delta(number: int, delta: float) -> void:
	if _split_delta_label == null:
		return
	if delta == 0.0:
		_split_delta_label.text = "S%d" % number
		_split_delta_label.modulate = Color(1.0, 1.0, 1.0, 1.0)
	elif delta < 0.0:
		_split_delta_label.text = "S%d  %+.2f" % [number, delta]
		_split_delta_label.modulate = Color(0.3, 1.0, 0.4, 1.0)
	else:
		_split_delta_label.text = "S%d  +%.2f" % [number, delta]
		_split_delta_label.modulate = Color(1.0, 0.35, 0.25, 1.0)
	_split_delta_timer = 3.0

## ── Wrong-way detector ───────────────────────────────────────────────────────

func _build_wrong_way() -> void:
	_wrong_way_label = Label.new()
	_wrong_way_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_wrong_way_label.offset_top = 155.0
	_wrong_way_label.offset_left = -130.0
	_wrong_way_label.offset_right = 130.0
	_wrong_way_label.offset_bottom = 185.0
	_wrong_way_label.text = "WRONG WAY!"
	_wrong_way_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_wrong_way_label.add_theme_font_size_override("font_size", 26)
	_wrong_way_label.modulate = Color(1.0, 0.2, 0.1, 0.0)
	_wrong_way_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_wrong_way_label)

func _update_wrong_way(delta: float) -> void:
	if _wrong_way_label == null or stage_timer == null:
		return
	if car == null or car.frozen:
		_wrong_way_label.modulate.a = 0.0
		return
	var track_path := stage_timer.get("track_path") as Path3D
	if track_path == null or track_path.curve == null:
		_wrong_way_label.modulate.a = 0.0
		return
	var local_pos := track_path.to_local(car.global_position)
	var offset := track_path.curve.get_closest_offset(local_pos)
	var len := track_path.curve.get_baked_length()
	var ahead_world := track_path.global_transform * track_path.curve.sample_baked(minf(offset + 1.5, len))
	var tangent := (ahead_world - car.global_position).normalized()
	var dot := car.global_transform.basis.z.dot(tangent)
	if dot < -0.6:
		_wrong_way_time = minf(_wrong_way_time + delta, 2.0)
	else:
		_wrong_way_time = maxf(_wrong_way_time - delta * 2.0, 0.0)
	var alpha := clampf(_wrong_way_time, 0.0, 1.0)
	var flash := 0.5 + 0.5 * sin(Time.get_ticks_msec() * 0.006)
	_wrong_way_label.modulate.a = alpha * flash

## ── Pre-race stage notes ─────────────────────────────────────────────────────

func _build_stage_notes() -> void:
	if stage_timer == null:
		return
	if _stage_notes_panel != null and is_instance_valid(_stage_notes_panel):
		_stage_notes_panel.queue_free()
		_stage_notes_panel = null
	_stage_notes_panel = PanelContainer.new()
	_stage_notes_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_stage_notes_panel.offset_top = 90.0
	_stage_notes_panel.offset_left = -210.0
	_stage_notes_panel.offset_right = 210.0
	_stage_notes_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE

	var margin := MarginContainer.new()
	for side in ["margin_left", "margin_right", "margin_top", "margin_bottom"]:
		margin.add_theme_constant_override(side, 12)
	_stage_notes_panel.add_child(margin)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 4)
	margin.add_child(vbox)

	var title_lbl := Label.new()
	title_lbl.add_theme_font_size_override("font_size", 18)
	title_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var sid := str(stage_timer.get("stage_id"))
	title_lbl.text = sid.replace("_", " ").to_upper()
	vbox.add_child(title_lbl)

	var info_lbl := Label.new()
	info_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	info_lbl.add_theme_font_size_override("font_size", 11)
	info_lbl.modulate = Color(0.78, 0.84, 0.9)
	var info_parts := PackedStringArray()
	var track_path := stage_timer.get("track_path") as Path3D
	if track_path != null and track_path.curve != null:
		info_parts.append("%d m" % roundi(track_path.curve.get_baked_length()))
	if bool(stage_timer.get("weather_enabled")):
		info_parts.append("Rain expected")
	info_lbl.text = "   ·   ".join(info_parts)
	vbox.add_child(info_lbl)

	add_child(_stage_notes_panel)

func refresh_track_ui() -> void:
	_build_stage_notes()
	if _minimap != null and stage_timer != null:
		var refreshed_path := stage_timer.get("track_path") as Path3D
		if refreshed_path != null:
			_minimap.init_route(refreshed_path)

## ── Rival (AI car) ──────────────────────────────────────────────────────────

func _find_rival() -> void:
	_rival = get_tree().get_first_node_in_group("ai_car")
	if _rival == null:
		return
	_build_rival_ui()

func _build_rival_ui() -> void:
	if _rival_marker != null:
		return
	var bg := get_node_or_null("ProgressBG") as ColorRect
	if bg == null:
		return

	_rival_marker = ColorRect.new()
	_rival_marker.color = Color(1.0, 0.55, 0.15, 1)
	_rival_marker.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_rival_marker.offset_left = bg.offset_left
	_rival_marker.offset_top = bg.offset_top - 4.0
	_rival_marker.offset_right = bg.offset_left + 4.0
	_rival_marker.offset_bottom = bg.offset_bottom + 4.0
	add_child(_rival_marker)
	_hud_nodes.append(_rival_marker)

	_rival_label = Label.new()
	_rival_label.offset_left = bg.offset_left
	_rival_label.offset_top = bg.offset_top - 26.0
	_rival_label.offset_right = bg.offset_right
	_rival_label.offset_bottom = bg.offset_top - 4.0
	_rival_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_rival_label.add_theme_font_size_override("font_size", 14)
	_rival_label.modulate = Color(1.0, 0.65, 0.25)
	_rival_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_rival_label)
	_hud_nodes.append(_rival_label)

	_rival_marker.visible = GameSettings.hud_visible
	_rival_label.visible = GameSettings.hud_visible

func _update_rival() -> void:
	if _rival == null or _rival_marker == null:
		return
	var bg := get_node_or_null("ProgressBG") as ColorRect
	if bg == null:
		return

	var rival_fraction := clampf(float(_rival.call("get_progress")), 0.0, 1.0)
	var bar_left := bg.offset_left
	var bar_width := maxf(bg.offset_right - bg.offset_left, 1.0)
	_rival_marker.offset_left = bar_left + bar_width * rival_fraction - 2.0
	_rival_marker.offset_right = _rival_marker.offset_left + 4.0

	var stage_length := 0.0
	if stage_timer != null:
		var track_path := stage_timer.get("track_path") as Path3D
		if track_path != null and track_path.curve != null:
			stage_length = track_path.curve.get_baked_length()

	if bool(_rival.call("has_finished")) and _player_fraction < 0.999:
		_rival_label.text = "RIVAL FINISHED"
		return

	var gap := (_player_fraction - rival_fraction) * stage_length
	_rival_label.text = "RIVAL  %s%d m" % ["+" if gap >= 0.0 else "-", roundi(absf(gap))]
