extends Node3D
## Target Range: static and moving targets at 10 m, 25 m and 50 m, all five
## weapons with unlimited ammo, and live damage, DPS, accuracy and headshot stats.

const PLAYER_SCENE = preload("res://scenes/player.tscn")
const OVERLAY_SCRIPT = preload("res://scripts/overlay.gd")
const TARGET_SCRIPT = preload("res://scripts/target.gd")
const STILL_BOT_SCRIPT = preload("res://scripts/still_bot.gd")
const TOUCH_SCRIPT = preload("res://scripts/touch_controls.gd")
const MAIN_SCENE := "res://scenes/main.tscn"

var state := "ready"
var player
var overlay
var touch_controls
var hud = null
var targets: Array = []
var enemies: Array = []
var still_bot
var world
var _active_time := 0.0
var _lock_grace := 0.5
var _stats_label: Label
var _weapon_label: Label
var _target_label: Label
var _drill_label: Label
var _drill_active := false
var _drill_time_left := 0.0
var _drill_duration := 30.0
var _drill_score := 0
var _start_layer: Control
var _pause_layer: Control
var _message_label: Label
var _message_timer := 0.0
var _tracer_mat: StandardMaterial3D
var _spark_mat: StandardMaterial3D


func _ready() -> void:
	world = self
	if Sound:
		Sound.stop_menu_music()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_tracer_mat = _glow_material(Color(1.0, 0.88, 0.42), 2.2)
	_spark_mat = _glow_material(Color(1.0, 0.78, 0.36), 2.6)
	_build_range()
	_spawn_targets()
	player = PLAYER_SCENE.instantiate()
	player.name = "Player"
	player.game = self
	add_child(player)
	player.position = Vector3(0, 0.1, 3)
	player.yaw = 0.0
	player.rotation.y = 0.0
	player.set_input_enabled(false)
	_configure_player_loadout()
	player.hit_marker.connect(_on_hit_marker)
	_build_hud()
	show_start_panel()


func _glow_material(color: Color, energy: float) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = energy
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return mat


func _mat(color: Color, rough: float = 0.85) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = rough
	return mat


func _box(size: Vector3, pos: Vector3, color: Color, collision: bool = true) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _mat(color)
	mi.position = pos
	add_child(mi)
	if collision:
		var body := StaticBody3D.new()
		body.collision_layer = 1
		body.collision_mask = 0
		var shape := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = size
		shape.shape = box
		body.add_child(shape)
		body.position = pos
		add_child(body)
	return mi


func _build_range() -> void:
	var env_node := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.18, 0.4, 0.82)
	sky_mat.sky_horizon_color = Color(0.78, 0.9, 1.0)
	sky_mat.ground_bottom_color = Color(0.2, 0.36, 0.5)
	sky_mat.ground_horizon_color = Color(0.78, 0.9, 1.0)
	sky.sky_material = sky_mat
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.9
	env_node.environment = env
	add_child(env_node)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-52.0, -36.0, 0.0)
	sun.light_color = Color(1.0, 0.96, 0.86)
	sun.light_energy = 1.25
	sun.shadow_enabled = Settings.shadows
	add_child(sun)
	_box(Vector3(56.0, 1.0, 100.0), Vector3(0, -0.5, -24.0), Color(0.34, 0.56, 0.42))
	_box(Vector3(56.0, 8.0, 1.2), Vector3(0, 4.0, -68.0), Color(0.78, 0.74, 0.64))
	_box(Vector3(1.2, 6.0, 100.0), Vector3(-27.0, 3.0, -24.0), Color(0.72, 0.68, 0.58))
	_box(Vector3(1.2, 6.0, 100.0), Vector3(27.0, 3.0, -24.0), Color(0.72, 0.68, 0.58))
	for lane in 3:
		var x := -6.0 + lane * 6.0
		_box(Vector3(0.12, 0.03, 72.0), Vector3(x, 0.02, -30.0), Color(0.86, 0.84, 0.7), false)
	for dist in [[-7.0, "10 m"], [-22.0, "25 m"], [-47.0, "50 m"]]:
		_box(Vector3(9.0, 0.04, 0.5), Vector3(0, 0.03, dist[0]), Color(0.96, 0.84, 0.4), false)
		var marker := Label3D.new()
		marker.text = dist[1]
		marker.font_size = 72
		marker.pixel_size = 0.014
		marker.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		marker.modulate = Color(1.0, 0.95, 0.72)
		marker.outline_size = 12
		marker.outline_modulate = Color(0.06, 0.08, 0.14)
		marker.position = Vector3(-8.8, 2.2, dist[0])
		add_child(marker)
	var goal := Label3D.new()
	goal.text = "FIRING RANGE"
	goal.font_size = 110
	goal.pixel_size = 0.022
	goal.modulate = Color(1.0, 0.88, 0.42)
	goal.outline_size = 16
	goal.outline_modulate = Color(0.06, 0.08, 0.14)
	goal.position = Vector3(0, 6.0, -67.2)
	add_child(goal)


func _spawn_targets() -> void:
	# The still bot stands straight ahead so you can start shooting at once.
	still_bot = STILL_BOT_SCRIPT.new()
	still_bot.name = "StillBot"
	still_bot.position = Vector3(0.0, 0.0, -14.0)
	add_child(still_bot)
	targets.append(still_bot)
	enemies.append(still_bot)
	var specs := [
		[-7.0, -4.6, "10 m target", false, 0.0, 1.0, 0.0],
		[-22.0, -5.5, "25 m target", false, 0.0, 1.0, 0.0],
		[-47.0, 5.0, "50 m target", false, 0.0, 1.0, 0.0],
		[-32.0, 4.5, "Moving target", true, 4.5, 1.35, 0.0],
	]
	for spec in specs:
		var target = TARGET_SCRIPT.new()
		target.position = Vector3(float(spec[1]), 0.0, float(spec[0]))
		target.configure(str(spec[2]), bool(spec[3]), float(spec[4]), float(spec[5]), float(spec[6]))
		add_child(target)
		targets.append(target)
		enemies.append(target)


func _configure_player_loadout() -> void:
	var ids := ["pistol", "smg", "ar", "shotgun", "sniper", "dmr"]
	var loadout: Array[Dictionary] = []
	for wid in ids:
		loadout.append({"id": wid, "rarity": 2, "mag": int(Weapons.get_def(wid)["mag"])})
	player.slots = loadout
	player.current_slot = 0
	player.ammo_pool = {"light": 999, "medium": 999, "shells": 999, "heavy": 999}
	player._rebuild_viewmodel()
	player.weapon_changed.emit()


func _build_hud() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 10
	layer.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(layer)
	var root := Control.new()
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(root)
	overlay = OVERLAY_SCRIPT.new()
	overlay.player = player
	root.add_child(overlay)
	touch_controls = TOUCH_SCRIPT.new()
	touch_controls.name = "TouchControls"
	root.add_child(touch_controls)
	touch_controls.configure(self)
	var title := _label("FIRING RANGE", 28, Color(1.0, 0.88, 0.42), true)
	root.add_child(title)
	title.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT, Control.PRESET_MODE_MINSIZE, 18)
	var tips := _label("Still bot | WASD move | Mouse look | L click fire | R click aim | 1-6 weapons | Q swap | R reload | H heal | G shield | B drill | T reset | Esc pause | Touch + gamepad ready", 12, Color(0.86, 0.92, 1.0), true)
	root.add_child(tips)
	tips.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT, Control.PRESET_MODE_MINSIZE, 52)
	_stats_label = _label("", 18, Color(1.0, 0.95, 0.8), true)
	root.add_child(_stats_label)
	_stats_label.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT, Control.PRESET_MODE_MINSIZE, 96)
	_drill_label = _label("", 18, Color(1.0, 0.9, 0.45), true)
	root.add_child(_drill_label)
	_drill_label.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT, Control.PRESET_MODE_MINSIZE, 128)
	_weapon_label = _label("", 20, Color(0.9, 0.95, 1.0), true)
	root.add_child(_weapon_label)
	_weapon_label.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT, Control.PRESET_MODE_MINSIZE, 22)
	_weapon_label.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_weapon_label.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_target_label = _label("", 14, Color(0.85, 0.92, 1.0), true)
	root.add_child(_target_label)
	_target_label.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT, Control.PRESET_MODE_MINSIZE, 22)
	_target_label.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_message_label = _label("", 18, Color(1.0, 0.94, 0.7), true)
	_message_label.modulate.a = 0.0
	root.add_child(_message_label)
	_message_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE, 120)
	_message_label.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_start_layer = _build_modal(root, "FIRING RANGE", "Just you, six weapons and unlimited ammo. Shoot the STILL BOT straight ahead (body shots and headshots both count), then try the 10 m, 25 m and 50 m targets or the moving target. Nothing shoots back. Your damage, DPS, accuracy and headshots update live. On a phone, tap the screen for touch controls; a gamepad works too.", "Start Training", start_training, "Back to Menu", go_to_menu)
	_pause_layer = _build_modal(root, "PAUSED", "The range is waiting.", "Resume Training", resume_training, "Back to Menu", go_to_menu)


func _label(text: String, size: int, color: Color, outline: bool = false) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	if outline:
		label.add_theme_color_override("font_outline_color", Color(0.05, 0.07, 0.12))
		label.add_theme_constant_override("outline_size", 6)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label


func _build_modal(root: Control, title_text: String, body_text: String, primary_text: String, primary_cb: Callable, secondary_text: String, secondary_cb: Callable) -> Control:
	var layer := Control.new()
	layer.mouse_filter = Control.MOUSE_FILTER_STOP
	layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.visible = false
	root.add_child(layer)
	var dim := ColorRect.new()
	dim.color = Color(0.03, 0.05, 0.11, 0.72)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(dim)
	var center := CenterContainer.new()
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(center)
	var panel := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.07, 0.1, 0.2, 0.97)
	sb.border_color = Color(1.0, 0.82, 0.35, 0.55)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(26)
	panel.add_theme_stylebox_override("panel", sb)
	center.add_child(panel)
	var box := VBoxContainer.new()
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 14)
	panel.add_child(box)
	var title := _label(title_text, 36, Color(1.0, 0.86, 0.35), true)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)
	var body := _label(body_text, 16, Color(0.9, 0.94, 1.0))
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.custom_minimum_size = Vector2(560, 0)
	body.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(body)
	var primary := _make_button(primary_text, Color(0.34, 0.9, 0.55))
	primary.pressed.connect(primary_cb)
	box.add_child(primary)
	var secondary := _make_button(secondary_text, Color(0.55, 0.72, 0.98))
	secondary.pressed.connect(secondary_cb)
	box.add_child(secondary)
	return layer


func _make_button(text: String, bg: Color) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(260, 48)
	button.add_theme_font_size_override("font_size", 19)
	button.add_theme_color_override("font_color", Color(0.08, 0.1, 0.18))
	button.add_theme_stylebox_override("normal", _button_style(bg, bg.lightened(0.25)))
	button.add_theme_stylebox_override("hover", _button_style(bg.lightened(0.18), Color(1, 1, 1, 0.9)))
	button.add_theme_stylebox_override("pressed", _button_style(bg.darkened(0.16), bg))
	button.focus_mode = Control.FOCUS_ALL
	return button


func _button_style(bg: Color, border: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(12)
	sb.set_content_margin_all(9)
	return sb


func show_start_panel() -> void:
	state = "ready"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if _start_layer:
		_start_layer.visible = true
	if _pause_layer:
		_pause_layer.visible = false
	if player:
		player.set_input_enabled(false)


func start_training() -> void:
	state = "playing"
	_lock_grace = 0.5
	if _start_layer:
		_start_layer.visible = false
	if _pause_layer:
		_pause_layer.visible = false
	if player:
		player.set_input_enabled(true)
		if not player.touch_mode:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	Sound.play("click")


func pause_training() -> void:
	if state != "playing":
		return
	state = "paused"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if player:
		player.set_input_enabled(false)
	if _pause_layer:
		_pause_layer.visible = true


func resume_training() -> void:
	if state != "paused":
		return
	state = "playing"
	_lock_grace = 0.5
	if _pause_layer:
		_pause_layer.visible = false
	if player:
		player.set_input_enabled(true)
		if not player.touch_mode:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	Sound.play("click")


func toggle_pause() -> void:
	if state == "playing":
		pause_training()
	elif state == "paused":
		resume_training()


func go_to_menu() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(MAIN_SCENE)


func reset_stats() -> void:
	if player == null:
		return
	_drill_active = false
	_drill_time_left = 0.0
	_drill_score = 0
	if _drill_label:
		_drill_label.text = ""
	player.shots_fired = 0
	player.shots_hit = 0
	player.damage_dealt = 0.0
	player.headshots = 0
	player.kills = 0
	player.min_health = player.health
	_active_time = 0.0
	for target in targets:
		target.reset_target()
	_show_message("Stats and targets reset", Color(0.75, 0.92, 1.0))


func _show_message(text: String, color: Color) -> void:
	_message_label.text = text
	_message_label.add_theme_color_override("font_color", color)
	_message_label.modulate.a = 1.0
	_message_timer = 2.0


func _on_hit_marker() -> void:
	overlay.hit_headshot = bool(player.last_hit_headshot)
	overlay.hit_timer = 0.24 if overlay.hit_headshot else 0.18


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventJoypadButton:
		var jb := event as InputEventJoypadButton
		if jb.pressed and jb.button_index == JOY_BUTTON_START:
			toggle_pause()
			get_viewport().set_input_as_handled()
		return
	if event is InputEventKey:
		var key := event as InputEventKey
		if key.pressed and not key.echo:
			if key.physical_keycode == KEY_ESCAPE:
				if state == "playing":
					pause_training()
				elif state == "paused":
					resume_training()
				elif state == "ready":
					go_to_menu()
			elif key.physical_keycode == KEY_T and state == "playing":
				reset_stats()
			elif key.physical_keycode == KEY_B and state == "playing":
				start_drill()


func start_drill() -> void:
	reset_stats()
	_drill_active = true
	_drill_time_left = _drill_duration
	_drill_score = 0
	_show_message("30 second drill started!", Color(1.0, 0.9, 0.5))


func finish_drill() -> void:
	_drill_active = false
	_drill_time_left = 0.0
	_drill_score = int(player.damage_dealt) + int(player.headshots) * 25
	var best := _drill_score > Settings.training_best_score
	if best:
		Settings.training_best_score = _drill_score
		Settings.save_settings()
		_show_message("New best drill score: %d" % _drill_score, Color(0.55, 1.0, 0.7))
	else:
		_show_message("Drill complete: %d" % _drill_score, Color(1.0, 0.9, 0.5))


func _process(delta: float) -> void:
	if _message_timer > 0.0:
		_message_timer -= delta
		_message_label.modulate.a = clampf(_message_timer / 0.4, 0.0, 1.0)
	if player == null or not is_instance_valid(player):
		return
	if state == "playing":
		_active_time += delta
		if _drill_active:
			_drill_time_left -= delta
			if _drill_time_left <= 0.0:
				finish_drill()
		if not player.touch_mode:
			if _lock_grace > 0.0:
				_lock_grace -= delta
			elif OS.has_feature("web") and Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
				pause_training()
		player.ammo_pool = {"light": 999, "medium": 999, "shells": 999, "heavy": 999}
	_update_stats()
	if _start_layer and state == "ready":
		_start_layer.visible = true


func _update_stats() -> void:
	var shots: int = player.shots_fired
	var hits: int = player.shots_hit
	var acc: float = (float(hits) / float(shots) * 100.0) if shots > 0 else 0.0
	var dps: float = player.damage_dealt / maxf(_active_time, 0.1) if shots > 0 else 0.0
	_stats_label.text = "Damage: %d     DPS: %d     Accuracy: %d%%     Headshots: %d     Shots: %d" % [int(player.damage_dealt), int(dps), int(round(acc)), int(player.headshots), shots]
	if _weapon_label:
		_weapon_label.text = "%s    %s" % [player.get_display_name(), player.get_mag_text()]
	if _drill_active:
		_drill_score = int(player.damage_dealt) + int(player.headshots) * 25
	if _drill_label:
		if _drill_active:
			_drill_label.text = "DRILL  %04.1fs   Score: %d   Best: %d" % [maxf(_drill_time_left, 0.0), _drill_score, Settings.training_best_score]
		else:
			_drill_label.text = "Best drill score: %d   (press B for a 30s drill)" % Settings.training_best_score
	if _target_label:
		var alive_targets := 0
		for target in targets:
			if target.alive:
				alive_targets += 1
		var bot_text := "Still bot: --"
		if still_bot != null and is_instance_valid(still_bot):
			if still_bot.alive:
				bot_text = "Still bot: %d HP" % int(ceil(still_bot.hp))
			else:
				bot_text = "Still bot: respawning"
		_target_label.text = "%s    |    Targets up: %d / %d    |    All weapons, unlimited ammo    |    Press T to reset" % [bot_text, alive_targets, targets.size()]


func alert_enemies_to_gunshot(_origin: Vector3) -> void:
	pass


func interact() -> void:
	pass


func toggle_inventory() -> void:
	pass


func get_interaction_prompt() -> String:
	return ""


func spawn_tracer(from: Vector3, to: Vector3, _enemy_shot: bool = false, _weapon_id: String = "") -> void:
	var diff := to - from
	var length := diff.length()
	if length < 0.2:
		return
	var mesh := BoxMesh.new()
	mesh.size = Vector3(0.035, 0.035, length)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _tracer_mat
	mi.transform = Transform3D(Basis.looking_at(diff / length, Vector3.UP), (from + to) * 0.5)
	add_child(mi)
	get_tree().create_timer(0.06).timeout.connect(mi.queue_free)


func spawn_impact_sparks(pos: Vector3, _normal: Vector3) -> void:
	var mesh := BoxMesh.new()
	mesh.size = Vector3(0.1, 0.1, 0.1)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _spark_mat
	mi.position = pos
	add_child(mi)
	get_tree().create_timer(0.14).timeout.connect(mi.queue_free)


func spawn_muzzle_smoke(pos: Vector3) -> void:
	var mesh := BoxMesh.new()
	mesh.size = Vector3(0.08, 0.08, 0.08)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _spark_mat
	mi.position = pos
	add_child(mi)
	get_tree().create_timer(0.1).timeout.connect(mi.queue_free)


func is_in_water(_pos: Vector3) -> bool:
	return false


func clamp_to_island(pos: Vector3) -> Vector3:
	return Vector3(clampf(pos.x, -24.0, 24.0), pos.y, clampf(pos.z, -64.0, 10.0))
