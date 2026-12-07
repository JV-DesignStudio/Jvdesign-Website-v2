extends Control
class_name MinimapControl
## Draws a live minimap showing the route and the car's current position.

const SIZE := 150.0
const PADDING := 8.0
const ROUTE_COLOR := Color(0.5, 0.6, 0.7, 0.9)
const CAR_COLOR := Color(0.9, 0.3, 0.2, 1.0)
const GHOST_COLOR := Color(0.3, 0.7, 1.0, 0.8)
const BG_COLOR := Color(0.04, 0.05, 0.06, 0.78)

var car: RallyCar = null
var ghost_car: GhostCar = null
var _baked_points: PackedVector2Array
var _min_pt := Vector2.ZERO
var _max_pt := Vector2.ONE

func _ready() -> void:
	custom_minimum_size = Vector2(SIZE, SIZE)
	mouse_filter = MOUSE_FILTER_IGNORE

func init_route(track_path: Path3D) -> void:
	if track_path == null or track_path.curve == null:
		return
	var curve := track_path.curve
	var step := maxf(curve.get_baked_length() / 150.0, 1.0)
	var pts: PackedVector2Array = []
	var offset := 0.0
	var length := curve.get_baked_length()
	var path_xform := track_path.global_transform
	while offset <= length:
		var p3d := path_xform * curve.sample_baked(offset)
		pts.append(Vector2(p3d.x, p3d.z))
		offset += step
	_baked_points = pts
	if pts.size() > 1:
		_min_pt = pts[0]
		_max_pt = pts[0]
		for p in pts:
			_min_pt.x = minf(_min_pt.x, p.x)
			_min_pt.y = minf(_min_pt.y, p.y)
			_max_pt.x = maxf(_max_pt.x, p.x)
			_max_pt.y = maxf(_max_pt.y, p.y)

func _world_to_map(world_pos: Vector3) -> Vector2:
	var span := _max_pt - _min_pt
	var w := maxf(span.x, 1.0)
	var h := maxf(span.y, 1.0)
	var area := SIZE - PADDING * 2.0
	var scale := minf(area / w, area / h)
	var xz := Vector2(world_pos.x, world_pos.z)
	var normalized := (xz - _min_pt) * scale
	var offset_x := (SIZE - (w * scale)) * 0.5
	var offset_y := (SIZE - (h * scale)) * 0.5
	return Vector2(normalized.x + offset_x, normalized.y + offset_y)

func _draw() -> void:
	# Background
	draw_rect(Rect2(Vector2.ZERO, Vector2(SIZE, SIZE)), BG_COLOR, true)

	# Route line
	if _baked_points.size() > 1:
		var pts_map: PackedVector2Array = []
		var span := _max_pt - _min_pt
		var w := maxf(span.x, 1.0)
		var h := maxf(span.y, 1.0)
		var area := SIZE - PADDING * 2.0
		var scale := minf(area / w, area / h)
		var offset_x := (SIZE - (w * scale)) * 0.5
		var offset_y := (SIZE - (h * scale)) * 0.5
		for p in _baked_points:
			var mp := (p - _min_pt) * scale
			pts_map.append(Vector2(mp.x + offset_x, mp.y + offset_y))
		for i in range(pts_map.size() - 1):
			draw_line(pts_map[i], pts_map[i + 1], ROUTE_COLOR, 1.5)

	# Ghost car dot
	if ghost_car != null and ghost_car.is_active() and ghost_car.visible:
		var gpos := _world_to_map(ghost_car.global_position)
		draw_circle(gpos, 4.0, GHOST_COLOR)

	# Car dot
	if car != null:
		var cpos := _world_to_map(car.global_position)
		draw_circle(cpos, 5.0, CAR_COLOR)
		# Direction indicator
		var fwd := car.global_transform.basis.z
		var fwd2d := Vector2(fwd.x, fwd.z).normalized() * 8.0
		draw_line(cpos, cpos + fwd2d, CAR_COLOR, 2.0)
