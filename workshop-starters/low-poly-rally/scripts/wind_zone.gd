@tool
extends Area3D
class_name WindZone
## Area3D that pushes cars while they are inside it.
## Add to a stage under Decorations, then resize the collision shape.

@export var wind_direction := Vector3(1, 0, 0):
	set(v):
		wind_direction = v
		if Engine.is_editor_hint():
			_update_preview_label()
@export var wind_strength := 2000.0
@export var preview_color := Color(0.4, 0.75, 1.0, 0.18)

var _preview_mesh: MeshInstance3D

func _ready() -> void:
	add_to_group("wind_zone")
	if Engine.is_editor_hint():
		_build_preview()
		return
	body_entered.connect(_on_body_entered)
	body_exited.connect(_on_body_exited)
	if get_child_count() == 0:
		var box := BoxShape3D.new()
		box.size = Vector3(20, 4, 20)
		var col := CollisionShape3D.new()
		col.shape = box
		add_child(col)

func _build_preview() -> void:
	_preview_mesh = MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(20, 4, 20)
	var mat := StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = preview_color
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	_preview_mesh.material_override = mat
	_preview_mesh.mesh = box
	add_child(_preview_mesh)

func _update_preview_label() -> void:
	pass  # label update could go here

func _on_body_entered(body: Node) -> void:
	if body is RallyCar:
		var dir := (global_transform.basis * wind_direction).normalized()
		(body as RallyCar).enter_wind_zone(dir, wind_strength)

func _on_body_exited(body: Node) -> void:
	if body is RallyCar:
		(body as RallyCar).exit_wind_zone()
