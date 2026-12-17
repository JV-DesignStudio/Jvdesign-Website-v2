extends Control
## On-screen touch controls for phones and tablets. The left stick moves, the
## right side drags to look, and buttons cover fire, aim, jump, reload, swap,
## heal, shield and crouch. Desktop keyboard and mouse stay unchanged.

const FIRE := "fire"
const AIM := "aim"
const JUMP := "jump"
const RELOAD := "reload"
const SWAP := "swap"
const HEAL := "heal"
const SHIELD := "shield"
const MELEE := "melee"
const CROUCH := "crouch"
const PAUSE := "pause"
const MAP := "map"

var game
var player
var active := false
var _stick_index := -1
var _stick_vec := Vector2.ZERO
var _stick_center := Vector2.ZERO
var _look_index := -1
var _button_touches: Dictionary = {}
var _buttons: Array[Dictionary] = []
var _hint_timer := 0.0


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false


func configure(game_ref) -> void:
	game = game_ref
	player = game.player


func _process(_delta: float) -> void:
	if active and game and game.state == "playing":
		visible = true
		if not Settings.touch_tutorial_seen and _hint_timer <= 0.0:
			_hint_timer = 6.0
			Settings.touch_tutorial_seen = true
			Settings.save_settings()
		if _hint_timer > 0.0:
			_hint_timer = maxf(0.0, _hint_timer - _delta)
		queue_redraw()
	else:
		visible = false
		if _stick_index != -1 or _look_index != -1 or not _button_touches.is_empty():
			_reset_touches()


func _reset_touches() -> void:
	_stick_index = -1
	_stick_vec = Vector2.ZERO
	_look_index = -1
	_button_touches.clear()
	if player:
		player.touch_move = Vector2.ZERO
		player.touch_fire = false
		player.touch_aim = false
		player.touch_crouch = false


func _scale() -> float:
	var base := clampf(minf(size.x, size.y) / 450.0, 0.72, 1.15)
	return clampf(base * Settings.touch_layout_scale(), 0.55, 1.3)


func _stick_radius() -> float:
	return 66.0 * _scale()


func _stick_origin() -> Vector2:
	var s := _scale()
	if Settings.left_handed:
		return Vector2(size.x - 110.0 * s, size.y - 108.0 * s)
	return Vector2(110.0 * s, size.y - 108.0 * s)


func _look_region(pos: Vector2) -> bool:
	if Settings.left_handed:
		return pos.x < size.x * 0.64
	return pos.x > size.x * 0.36


func _build_buttons() -> Array[Dictionary]:
	var s := _scale()
	var w := size.x
	var h := size.y
	var normal: Array[Dictionary] = [
		{"action": FIRE, "pos": Vector2(w - 82.0 * s, h - 88.0 * s), "r": 43.0 * s, "label": "FIRE", "color": Color(1.0, 0.45, 0.34, 0.72)},
		{"action": AIM, "pos": Vector2(w - 178.0 * s, h - 78.0 * s), "r": 33.0 * s, "label": "AIM", "color": Color(0.32, 0.72, 1.0, 0.62)},
		{"action": JUMP, "pos": Vector2(w - 78.0 * s, h - 188.0 * s), "r": 31.0 * s, "label": "JUMP", "color": Color(0.42, 0.86, 0.52, 0.62)},
		{"action": RELOAD, "pos": Vector2(w - 152.0 * s, h - 164.0 * s), "r": 27.0 * s, "label": "R", "color": Color(0.95, 0.78, 0.32, 0.62)},
		{"action": SWAP, "pos": Vector2(w - 218.0 * s, h - 128.0 * s), "r": 25.0 * s, "label": "SWAP", "color": Color(0.7, 0.58, 0.98, 0.62)},
		{"action": HEAL, "pos": Vector2(w - 78.0 * s, h - 270.0 * s), "r": 27.0 * s, "label": "H", "color": Color(0.36, 0.9, 0.62, 0.62)},
		{"action": SHIELD, "pos": Vector2(w - 140.0 * s, h - 230.0 * s), "r": 27.0 * s, "label": "G", "color": Color(0.38, 0.66, 1.0, 0.62)},
		{"action": CROUCH, "pos": Vector2(w - 234.0 * s, h - 190.0 * s), "r": 24.0 * s, "label": "CROUCH", "color": Color(0.72, 0.78, 0.88, 0.55)},
		{"action": MELEE, "pos": Vector2(w - 228.0 * s, h - 272.0 * s), "r": 27.0 * s, "label": "MELEE", "color": Color(1.0, 0.7, 0.36, 0.68)},
		{"action": PAUSE, "pos": Vector2(w * 0.5, h - 40.0 * s), "r": 23.0 * s, "label": "II", "color": Color(0.26, 0.3, 0.42, 0.66)},
		{"action": MAP, "pos": Vector2(w * 0.5 - 58.0 * s, h - 40.0 * s), "r": 21.0 * s, "label": "MAP", "color": Color(0.3, 0.52, 0.62, 0.62)},
	]
	if Settings.left_handed:
		for entry in normal:
			var p: Vector2 = entry["pos"]
			entry["pos"] = Vector2(w - p.x, p.y)
	return normal


func _button_at(pos: Vector2) -> String:
	for entry in _build_buttons():
		var p: Vector2 = entry["pos"]
		var rr: float = float(entry["r"]) + 6.0
		if pos.distance_to(p) <= rr:
			return str(entry["action"])
	return ""


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var touch := event as InputEventScreenTouch
		if not active:
			active = true
			if player:
				player.touch_mode = true
			visible = true
		if game == null or player == null or game.state != "playing" or not player.alive:
			return
		if touch.pressed:
			var action := _button_at(touch.position)
			if action != "":
				_button_touches[touch.index] = action
				_press_button(action)
				get_viewport().set_input_as_handled()
				return
			var origin := _stick_origin()
			if touch.position.distance_to(origin) <= _stick_radius() * 1.45:
				_stick_index = touch.index
				_stick_center = origin
				_update_stick(touch.position)
				get_viewport().set_input_as_handled()
				return
			if _look_region(touch.position):
				_look_index = touch.index
				get_viewport().set_input_as_handled()
		else:
			if touch.index == _stick_index:
				_stick_index = -1
				_stick_vec = Vector2.ZERO
				player.touch_move = Vector2.ZERO
			if touch.index == _look_index:
				_look_index = -1
			if _button_touches.has(touch.index):
				var released: String = _button_touches[touch.index]
				_button_touches.erase(touch.index)
				_release_button(released)
	elif event is InputEventScreenDrag:
		var drag := event as InputEventScreenDrag
		if game == null or player == null or game.state != "playing":
			return
		if drag.index == _stick_index:
			_update_stick(drag.position)
			get_viewport().set_input_as_handled()
		elif drag.index == _look_index:
			if drag.relative.length() > 0.0:
				player.apply_touch_look(drag.relative)
			get_viewport().set_input_as_handled()


func _update_stick(pos: Vector2) -> void:
	var offset := pos - _stick_center
	var radius := _stick_radius()
	_stick_vec = offset / radius
	if _stick_vec.length() > 1.0:
		_stick_vec = _stick_vec.normalized()
	if _stick_vec.length() < Settings.stick_deadzone:
		_stick_vec = Vector2.ZERO
	player.touch_move = _stick_vec


func _press_button(action: String) -> void:
	if player == null:
		return
	match action:
		FIRE:
			player.touch_fire = true
			player.touch_fire_just = true
		AIM:
			player.touch_aim = not player.touch_aim
			Sound.play("click", -16.0, 1.3)
		JUMP:
			player.jump_requested = true
		RELOAD:
			player.start_reload()
		SWAP:
			if not player.slots.is_empty():
				player.switch_weapon((player.current_slot + 1) % player.slots.size())
		HEAL:
			player.use_heal()
		SHIELD:
			player.use_shield()
		MELEE:
			player.try_melee()
		CROUCH:
			if not player.try_slide():
				player.touch_crouch = not player.touch_crouch
		PAUSE:
			if game:
				game.toggle_pause()
		MAP:
			if game and game.hud:
				game.hud.toggle_map()


func _release_button(action: String) -> void:
	if player == null:
		return
	if action == FIRE:
		player.touch_fire = false


func _draw() -> void:
	if not visible or size.x <= 0.0 or size.y <= 0.0:
		return
	var font := ThemeDB.fallback_font
	var origin := _stick_origin()
	var radius := _stick_radius()
	draw_circle(origin, radius, Color(0.06, 0.09, 0.17, 0.42))
	draw_arc(origin, radius, 0.0, TAU, 40, Color(0.86, 0.92, 1.0, 0.5), 3.0, true)
	var knob := origin + _stick_vec * radius * 0.75
	draw_circle(knob, radius * 0.42, Color(0.86, 0.92, 1.0, 0.72))
	draw_arc(knob, radius * 0.42, 0.0, TAU, 28, Color(0.1, 0.14, 0.24, 0.8), 2.0, true)
	_buttons = _build_buttons()
	for entry in _buttons:
		var action: String = entry["action"]
		var pos: Vector2 = entry["pos"]
		var rr: float = entry["r"]
		var col: Color = entry["color"]
		var is_on := false
		if action == FIRE:
			is_on = player != null and player.touch_fire
		elif action == AIM:
			is_on = player != null and player.touch_aim
		elif action == CROUCH:
			is_on = player != null and player.touch_crouch
		if is_on:
			col = col.lightened(0.22)
			col.a = 0.9
		draw_circle(pos, rr, col)
		draw_arc(pos, rr, 0.0, TAU, 32, Color(1, 1, 1, 0.55 if is_on else 0.28), 2.5, true)
		var label: String = entry["label"]
		var font_size := 13 if label.length() <= 4 else 10
		var text_size := font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size)
		draw_string(font, pos + Vector2(-text_size.x * 0.5, font_size * 0.35), label, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, Color(1, 1, 1, 0.95))
	if player != null and player.touch_aim:
		draw_string(font, Vector2(size.x * 0.5 - 42.0, 28.0), "AIM ON", HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(0.5, 0.85, 1.0, 0.9))
	if _hint_timer > 0.0:
		var alpha := clampf(_hint_timer / 0.6, 0.0, 1.0)
		var hw := 480.0
		var hx := size.x * 0.5 - hw * 0.5
		draw_rect(Rect2(hx, 56.0, hw, 74.0), Color(0.05, 0.08, 0.16, 0.78 * alpha))
		draw_rect(Rect2(hx, 56.0, hw, 74.0), Color(0.86, 0.92, 1.0, 0.45 * alpha), false, 2.0)
		if Settings.left_handed:
			draw_string(font, Vector2(hx + 18.0, 80.0), "Right stick: move    Left side: drag to look", HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(1, 1, 1, alpha))
		else:
			draw_string(font, Vector2(hx + 18.0, 80.0), "Left stick: move    Right side: drag to look", HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(1, 1, 1, alpha))
		draw_string(font, Vector2(hx + 18.0, 102.0), "Buttons: fire, aim, jump, reload, swap, melee, heal, shield, crouch/slide, map", HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(0.88, 0.94, 1.0, alpha))
		draw_string(font, Vector2(hx + 18.0, 121.0), "II opens pause and settings", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1.0, 0.88, 0.5, alpha))
