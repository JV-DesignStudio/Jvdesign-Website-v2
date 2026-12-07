extends Node3D
class_name AICar
## ai_car.gd - a ghost car that follows a Path3D at a configurable target time.
##
## This is NOT a physics car. It is a simple visual ghost that slides along the
## baked Path3D curve at a constant pace. Place it in a stage scene alongside
## the player's RallyCar to give the player something to race against.
##
## HOW TO USE
## ----------
## 1. Add an AICar node to your rally_stage scene.
## 2. Set track_path to the same Path3D the TrackBuilder uses.
## 3. Set target_time to the number of seconds the AI should finish in.
## 4. The AI starts moving when the stage timer says GO (frozen = false signal).
##    If no StageTimer is found it starts immediately.

@export var track_path: Path3D
## How many seconds this opponent takes to complete the stage.
@export_range(10.0, 600.0, 1.0) var target_time := 90.0
## Colour of the ghost car body.
@export var ghost_color := Color(0.3, 0.6, 1.0, 0.65)

var _distance := 0.0
var _length := 0.0
var _running := false
var _body: MeshInstance3D

func _ready() -> void:
	add_to_group("ai_car")
	_build_ghost_mesh()

	if track_path == null:
		track_path = get_tree().get_first_node_in_group("track_path") as Path3D

	if track_path != null and track_path.curve != null:
		_length = track_path.curve.get_baked_length()
		if _length > 0.0:
			global_position = track_path.global_transform * track_path.curve.sample_baked(0.0, true) + Vector3.UP * 0.35

	# The StageTimer may not have registered in the group yet when this node is
	# readied, so look it up after the whole scene has finished starting.
	_connect_timer.call_deferred()

func _connect_timer() -> void:
	var stage_timer := get_tree().get_first_node_in_group("stage_timer") as Node
	if stage_timer != null and stage_timer.has_signal("race_started"):
		stage_timer.race_started.connect(_on_race_started)
	else:
		_running = true

func _process(delta: float) -> void:
	if not _running or track_path == null or _length <= 0.0:
		return

	var speed := _length / maxf(target_time, 1.0)
	_distance = minf(_distance + speed * delta, _length)

	var t := _distance / _length
	var path_xf := track_path.global_transform
	var pos := path_xf * track_path.curve.sample_baked(t * _length, true)
	var pos_ahead := path_xf * track_path.curve.sample_baked(minf((t + 0.02) * _length, _length - 0.01), true)

	global_position = pos + Vector3.UP * 0.35
	var fwd := (pos_ahead - pos)
	if fwd.length_squared() > 0.001:
		global_transform.basis = Basis.looking_at(fwd.normalized(), Vector3.UP)

	if _distance >= _length:
		_running = false

func _on_race_started() -> void:
	_distance = 0.0
	_running = true

## 0..1 progress along the stage, used by the HUD rival marker.
func get_progress() -> float:
	if _length <= 0.0:
		return 0.0
	return clampf(_distance / _length, 0.0, 1.0)

func has_finished() -> bool:
	return _length > 0.0 and _distance >= _length

func _build_ghost_mesh() -> void:
	# Simple low-poly car shape from a few coloured boxes.
	_body = MeshInstance3D.new()
	_body.name = "GhostBody"
	var body_mesh := BoxMesh.new()
	body_mesh.size = Vector3(1.4, 0.55, 2.4)
	var body_mat := StandardMaterial3D.new()
	body_mat.albedo_color = ghost_color
	body_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	body_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	body_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	body_mesh.material = body_mat
	_body.mesh = body_mesh
	add_child(_body)

	var cabin := MeshInstance3D.new()
	var cab_mesh := BoxMesh.new()
	cab_mesh.size = Vector3(1.1, 0.4, 1.2)
	var cab_mat := body_mat.duplicate() as StandardMaterial3D
	cab_mat.albedo_color = ghost_color.lightened(0.2)
	cab_mesh.material = cab_mat
	cabin.mesh = cab_mesh
	cabin.position = Vector3(0, 0.46, -0.2)
	add_child(cabin)
