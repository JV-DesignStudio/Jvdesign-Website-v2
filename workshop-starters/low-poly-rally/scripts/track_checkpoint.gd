@tool
extends Node3D
class_name TrackCheckpoint
## track_checkpoint.gd - a hand-placed recovery flag.
##
## Drag one of these from scenes/props/checkpoint_flag.tscn into a stage and
## move it anywhere along the road. It finds the nearest point on TrackPath,
## stores that as track_progress, and StageTimer treats it as a respawn point.
## The blue flag preview is generated in the editor, so the node stays light.

@export var track_path: Path3D
@export var flag_color := Color(0.16, 0.55, 0.95, 1)

var _visual: Node3D
var _last_position := Vector3(INF, INF, INF)

func _ready() -> void:
	add_to_group("checkpoint")
	_find_track_path()
	_build_visual()
	_update_progress()
	_last_position = global_position

func _process(_delta: float) -> void:
	if global_position != _last_position:
		_find_track_path()
		_update_progress()
		_last_position = global_position

func _find_track_path() -> void:
	if track_path != null:
		return
	for node in get_tree().get_nodes_in_group("track_path"):
		if node is Path3D:
			track_path = node
			return

func _update_progress() -> void:
	if track_path == null or track_path.curve == null:
		set_meta("track_progress", 0.0)
		return
	var local := track_path.to_local(global_position)
	var offset := track_path.curve.get_closest_offset(local)
	var length := maxf(track_path.curve.get_baked_length(), 0.001)
	set_meta("track_progress", clampf(offset / length, 0.0, 1.0))

func _build_visual() -> void:
	if _visual != null and is_instance_valid(_visual):
		_visual.free()
	_visual = Node3D.new()
	_visual.name = "Visual"
	add_child(_visual)

	var post_mesh := BoxMesh.new()
	post_mesh.size = Vector3(0.16, 2.2, 0.16)
	var post_mat := StandardMaterial3D.new()
	post_mat.albedo_color = Color(0.16, 0.17, 0.19)
	post_mat.roughness = 0.9

	var flag_mesh := BoxMesh.new()
	flag_mesh.size = Vector3(0.65, 0.32, 0.06)
	var flag_mat := StandardMaterial3D.new()
	flag_mat.albedo_color = flag_color
	flag_mat.emission_enabled = true
	flag_mat.emission = flag_color
	flag_mat.emission_energy_multiplier = 1.4
	flag_mat.roughness = 0.5

	for side in [-1.0, 1.0]:
		var post := MeshInstance3D.new()
		post.mesh = post_mesh
		post.material_override = post_mat
		post.position = Vector3(side * 0.75, 1.1, 0)
		_visual.add_child(post)

		var flag := MeshInstance3D.new()
		flag.mesh = flag_mesh
		flag.material_override = flag_mat
		flag.position = Vector3(side * 0.75 - side * 0.32, 2.0, 0)
		_visual.add_child(flag)
