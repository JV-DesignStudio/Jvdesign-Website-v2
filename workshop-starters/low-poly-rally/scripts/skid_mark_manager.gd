extends Node3D
class_name SkidMarkManager
## Spawns and ages skid mark boxes under sliding wheels.

const MAX_MARKS := 180
const MARK_WIDTH := 0.21
const MIN_STEP := 0.28
const LIFETIME := 28.0

var _marks: Array = []
var _last_pos: Array = [null, null, null, null]
var _base_mat: StandardMaterial3D

func _ready() -> void:
	_base_mat = StandardMaterial3D.new()
	_base_mat.albedo_color = Color(0.07, 0.07, 0.08, 0.7)
	_base_mat.roughness = 1.0
	_base_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA

func add_mark(pos: Vector3, wheel_idx: int, yaw_deg: float) -> void:
	var last = _last_pos[wheel_idx]
	if last != null and (pos as Vector3).distance_to(last) < MIN_STEP:
		return
	_last_pos[wheel_idx] = pos

	var mat := _base_mat.duplicate() as StandardMaterial3D
	var box := BoxMesh.new()
	box.size = Vector3(MARK_WIDTH, 0.004, 0.3)
	var mi := MeshInstance3D.new()
	mi.mesh = box
	mi.material_override = mat
	mi.position = pos + Vector3.UP * 0.012
	mi.rotation_degrees.y = yaw_deg
	add_child(mi)
	_marks.append({"node": mi, "mat": mat, "age": 0.0})

	if _marks.size() > MAX_MARKS:
		var oldest = _marks.pop_front()
		if is_instance_valid(oldest["node"]):
			oldest["node"].queue_free()

func _process(delta: float) -> void:
	var i := 0
	while i < _marks.size():
		var m = _marks[i]
		m["age"] += delta
		if m["age"] >= LIFETIME:
			if is_instance_valid(m["node"]):
				m["node"].queue_free()
			_marks.remove_at(i)
			continue
		var fade_start := LIFETIME * 0.65
		if m["age"] > fade_start and is_instance_valid(m["mat"]):
			var alpha: float = 1.0 - (float(m["age"]) - fade_start) / (LIFETIME - fade_start)
			m["mat"].albedo_color.a = 0.7 * clampf(alpha, 0.0, 1.0)
		i += 1

func reset_last_positions() -> void:
	for j in _last_pos.size():
		_last_pos[j] = null

func clear_all() -> void:
	for m in _marks:
		if is_instance_valid(m["node"]):
			m["node"].queue_free()
	_marks.clear()
	reset_last_positions()
