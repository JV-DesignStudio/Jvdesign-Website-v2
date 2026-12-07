extends CanvasLayer
class_name PacenoteSystem
## pacenote_system.gd - lightweight on-screen co-driver calls.
##
## StageTimer creates this node automatically when a stage has a Path3D. It
## samples the road ahead, finds the next corner and shows a rally-style call
## such as "LEFT 3   42 m". It is intentionally simple: no speech, no assets.

var car: RallyCar
var track_path: Path3D

var _label: Label
var _timer := 0.0

func _ready() -> void:
	layer = 5

	_label = Label.new()
	_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_label.offset_left = -220.0
	_label.offset_right = 220.0
	_label.offset_top = 12.0
	_label.offset_bottom = 52.0
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_label.add_theme_font_size_override("font_size", 26)
	_label.add_theme_color_override("font_color", Color.WHITE)
	_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	_label.add_theme_constant_override("shadow_offset_x", 2)
	_label.add_theme_constant_override("shadow_offset_y", 2)
	_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_label.visible = false
	add_child(_label)

func _process(delta: float) -> void:
	if not GameSettings.pacenotes_enabled or car == null or track_path == null:
		_label.visible = false
		return
	if track_path.curve == null or car.frozen:
		_label.visible = false
		return

	_timer -= delta
	if _timer > 0.0:
		return
	_timer = 0.18

	var note := _sample_note()
	_label.visible = not str(note.get("text", "")).is_empty()
	_label.text = str(note.get("text", ""))
	_label.modulate = note.get("color", Color.WHITE)

func _sample_note() -> Dictionary:
	var curve := track_path.curve
	var length := curve.get_baked_length()
	if length <= 5.0:
		return {}

	var local := track_path.to_local(car.global_position)
	var offset := curve.get_closest_offset(local)
	var base_heading := _heading_at(offset)

	var corner_offset := -1.0
	var step := 10.0
	while step <= 90.0:
		var change := wrapf(_heading_at(offset + step) - base_heading, -PI, PI)
		if absf(change) > 0.10:
			corner_offset = offset + step
			break
		step += 5.0

	if corner_offset < 0.0 or corner_offset >= length - 5.0:
		return {"text": "STRAIGHT", "color": Color(0.65, 0.72, 0.8, 0.75)}

	var entry_heading := _heading_at(corner_offset)
	var exit_heading := _heading_at(corner_offset + 30.0)
	var turn := wrapf(exit_heading - entry_heading, -PI, PI)
	var severity := _severity(absf(turn))
	if severity <= 0:
		return {"text": "STRAIGHT", "color": Color(0.65, 0.72, 0.8, 0.75)}

	var direction := "LEFT" if turn >= 0.0 else "RIGHT"
	var distance := maxf(corner_offset - offset, 0.0)
	return {
		"text": "%s %d   %d m" % [direction, severity, roundi(distance)],
		"color": _severity_color(severity),
	}

## Heading of the road a few metres after offset, in radians.
func _heading_at(offset: float) -> float:
	var curve := track_path.curve
	var length := curve.get_baked_length()
	var a := curve.sample_baked(clampf(offset - 1.0, 0.0, length), true)
	var b := curve.sample_baked(clampf(offset + 3.0, 0.0, length), true)
	var direction := b - a
	if direction.length_squared() < 0.0001:
		return 0.0
	return atan2(direction.x, direction.z)

func _severity(angle: float) -> int:
	if angle > 1.10:
		return 1
	if angle > 0.80:
		return 2
	if angle > 0.55:
		return 3
	if angle > 0.35:
		return 4
	if angle > 0.20:
		return 5
	if angle > 0.10:
		return 6
	return 0

func _severity_color(severity: int) -> Color:
	if severity <= 2:
		return Color(1.0, 0.3, 0.22)
	if severity <= 4:
		return Color(1.0, 0.62, 0.2)
	return Color(1.0, 0.9, 0.35)
