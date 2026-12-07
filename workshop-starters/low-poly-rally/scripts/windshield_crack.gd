extends Control
class_name WindshieldCrack
## Draws procedural crack lines over the HUD when the car is heavily damaged.
## Severity: 0 = none, 1 = hairline, 2 = severe.

var severity := 0
var _lines: Array = []  # Array of [from: Vector2, to: Vector2, color: Color]
var _crack_seed := 42

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	z_index = 10

func set_severity(s: int) -> void:
	if s == severity:
		return
	severity = s
	_rebuild_lines()
	queue_redraw()

func _rebuild_lines() -> void:
	_lines.clear()
	if severity == 0:
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = _crack_seed
	var w := 1280.0
	var h := 720.0
	var count := 5 if severity == 1 else 12
	for _i in count:
		var origin := Vector2(rng.randf_range(w * 0.25, w * 0.75), rng.randf_range(h * 0.2, h * 0.8))
		var branch_count := rng.randi_range(2, 4)
		for _b in branch_count:
			var angle := rng.randf_range(0.0, TAU)
			var length := rng.randf_range(40.0, 130.0) if severity == 2 else rng.randf_range(20.0, 70.0)
			var end := origin + Vector2(cos(angle), sin(angle)) * length
			var alpha := rng.randf_range(0.35, 0.65)
			_lines.append([origin, end, Color(1.0, 1.0, 1.0, alpha)])
			# Sub-branch
			if severity == 2 and rng.randf() > 0.5:
				var mid := origin.lerp(end, rng.randf_range(0.3, 0.7))
				var sub_angle := angle + rng.randf_range(-0.8, 0.8)
				var sub_end := mid + Vector2(cos(sub_angle), sin(sub_angle)) * length * 0.45
				_lines.append([mid, sub_end, Color(1.0, 1.0, 1.0, alpha * 0.7)])

func _draw() -> void:
	for line in _lines:
		draw_line(line[0], line[1], line[2], 1.0)
