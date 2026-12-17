extends Control
## Touch overlay for the compact Duel Arena: on-screen stick to move, drag the
## other side to look and a FIRE button that repeats while held. Respects the
## left-handed, compact HUD and HUD size settings.

var active := false
var move_vec := Vector2.ZERO
var fire_held := false
var fire_just := false
var _stick_index := -1
var _stick_center := Vector2.ZERO
var _look_index := -1
var _fire_index := -1
var _look_delta := Vector2.ZERO


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	process_mode = Node.PROCESS_MODE_ALWAYS
	active = DisplayServer.is_touchscreen_available() or OS.has_feature("mobile")
	visible = active


func _scale() -> float:
	var base := clampf(minf(size.x, size.y) / 450.0, 0.72, 1.15)
	return clampf(base * Settings.touch_layout_scale(), 0.55, 1.3)


func stick_origin() -> Vector2:
	var s := _scale()
	var x := 110.0 * s
	if Settings.left_handed:
		x = size.x - x
	return Vector2(x, size.y - 108.0 * s)


func stick_radius() -> float:
	return 66.0 * _scale()


func fire_center() -> Vector2:
	var s := _scale()
	var x := size.x - 82.0 * s
	if Settings.left_handed:
		x = size.x - x
	return Vector2(x, size.y - 88.0 * s)


func fire_radius() -> float:
	return 43.0 * _scale()


func _look_region(pos: Vector2) -> bool:
	if Settings.left_handed:
		return pos.x < size.x * 0.64
	return pos.x > size.x * 0.36


func _update_stick(pos: Vector2) -> void:
	var offset := pos - _stick_center
	var radius := stick_radius()
	move_vec = offset / radius
	if move_vec.length() > 1.0:
		move_vec = move_vec.normalized()
	if move_vec.length() < Settings.stick_deadzone:
		move_vec = Vector2.ZERO


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var touch := event as InputEventScreenTouch
		if not active:
			active = true
			visible = true
		if touch.pressed:
			if touch.position.distance_to(fire_center()) <= fire_radius() * 1.25:
				_fire_index = touch.index
				fire_held = true
				fire_just = true
				get_viewport().set_input_as_handled()
				return
			if touch.position.distance_to(stick_origin()) <= stick_radius() * 1.45:
				_stick_index = touch.index
				_stick_center = stick_origin()
				_update_stick(touch.position)
				get_viewport().set_input_as_handled()
				return
			if _look_region(touch.position):
				_look_index = touch.index
				get_viewport().set_input_as_handled()
		else:
			if touch.index == _fire_index:
				_fire_index = -1
				fire_held = false
			if touch.index == _stick_index:
				_stick_index = -1
				move_vec = Vector2.ZERO
			if touch.index == _look_index:
				_look_index = -1
	elif event is InputEventScreenDrag:
		var drag := event as InputEventScreenDrag
		if drag.index == _stick_index:
			_update_stick(drag.position)
			get_viewport().set_input_as_handled()
		elif drag.index == _look_index:
			_look_delta += drag.relative
			get_viewport().set_input_as_handled()


func take_look_delta() -> Vector2:
	var out := _look_delta
	_look_delta = Vector2.ZERO
	return out


func _draw() -> void:
	if not visible or size.x <= 0.0 or size.y <= 0.0:
		return
	var font := ThemeDB.fallback_font
	var s := _scale()
	var origin := stick_origin()
	var radius := stick_radius()
	draw_circle(origin, radius, Color(0.06, 0.09, 0.17, 0.42))
	draw_arc(origin, radius, 0.0, TAU, 40, Color(0.86, 0.92, 1.0, 0.55), 3.0, true)
	var knob := origin + move_vec * radius * 0.75
	draw_circle(knob, radius * 0.42, Color(0.86, 0.92, 1.0, 0.75))
	draw_arc(knob, radius * 0.42, 0.0, TAU, 28, Color(0.1, 0.14, 0.24, 0.8), 2.0, true)
	var fc := fire_center()
	var fr := fire_radius()
	var fire_col := Color(1.0, 0.45, 0.34, 0.88 if fire_held else 0.7)
	draw_circle(fc, fr, fire_col)
	draw_arc(fc, fr, 0.0, TAU, 32, Color(1, 1, 1, 0.55), 2.5, true)
	var label := "FIRE"
	var font_size := int(14 * s)
	var text_size := font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size)
	draw_string(font, fc + Vector2(-text_size.x * 0.5, font_size * 0.35), label, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, Color(1, 1, 1, 0.96))
