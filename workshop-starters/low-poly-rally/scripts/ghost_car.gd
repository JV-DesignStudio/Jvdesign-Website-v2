extends Node3D
class_name GhostCar
## Replays a recorded ghost run as a translucent blue car outline.

var _frames: Array = []
var _time := 0.0
var _frame_idx := 0
var _mesh: MeshInstance3D
var _active := false

func setup(frames: Array) -> void:
	if frames.is_empty():
		return
	_frames = frames.duplicate()
	_frame_idx = 0
	_time = 0.0
	_active = true
	visible = true
	if _mesh == null:
		_build_mesh()

func _build_mesh() -> void:
	var box := BoxMesh.new()
	box.size = Vector3(1.8, 0.75, 4.0)
	var mat := StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = Color(0.35, 0.75, 1.0, 0.28)
	mat.emission_enabled = true
	mat.emission = Color(0.2, 0.55, 1.0)
	mat.emission_energy_multiplier = 0.6
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	box.material = mat
	_mesh = MeshInstance3D.new()
	_mesh.mesh = box
	add_child(_mesh)

func advance(delta: float) -> void:
	if not _active or _frames.is_empty():
		return
	_time += delta
	var last_t := float(_frames[_frames.size() - 1]["t"])
	if _time >= last_t:
		global_transform = _frames[_frames.size() - 1]["xform"] as Transform3D
		_active = false
		visible = false
		return
	while _frame_idx + 1 < _frames.size() and float(_frames[_frame_idx + 1]["t"]) <= _time:
		_frame_idx += 1
	var fa = _frames[_frame_idx]
	var fb = _frames[mini(_frame_idx + 1, _frames.size() - 1)]
	if fa == fb:
		global_transform = fa["xform"] as Transform3D
	else:
		var ta := float(fa["t"])
		var tb := float(fb["t"])
		var alpha := clampf((_time - ta) / maxf(tb - ta, 0.001), 0.0, 1.0)
		global_transform = (fa["xform"] as Transform3D).interpolate_with(
			fb["xform"] as Transform3D, alpha
		)

func is_active() -> bool:
	return _active
