extends Node3D
## Lightweight remote ranger shown during a live classroom co-op lobby match.
## It only mirrors the synced position, yaw, health and name; damage stays local
## to each device's seeded match.

var display_name := "Ranger"
var health := 100.0
var target_pos := Vector3.ZERO
var target_yaw := 0.0
var _name_label: Label3D
var _accent: Color = Color(1.0, 0.84, 0.32)


func setup(name_text: String, color: Color) -> void:
	display_name = name_text
	_accent = color
	_build_body()


func _build_body() -> void:
	var body := Color(_accent.r, _accent.g, _accent.b).darkened(0.08)
	var dark := Color(0.16, 0.2, 0.3)
	var skin := Color(1.0, 0.82, 0.68)
	_part(Vector3(0.7, 0.72, 0.44), body, Vector3(0, 1.06, 0))
	_part(Vector3(0.5, 0.46, 0.46), skin, Vector3(0, 1.72, 0))
	_part(Vector3(0.56, 0.16, 0.5), _accent, Vector3(0, 1.98, 0))
	_part(Vector3(0.42, 0.12, 0.1), dark, Vector3(0, 1.76, -0.25))
	_part(Vector3(0.24, 0.56, 0.28), dark, Vector3(-0.2, 0.42, 0))
	_part(Vector3(0.24, 0.56, 0.28), dark, Vector3(0.2, 0.42, 0))
	_part(Vector3(0.18, 0.58, 0.22), body.darkened(0.12), Vector3(-0.46, 1.1, 0))
	_part(Vector3(0.18, 0.58, 0.22), body.darkened(0.12), Vector3(0.46, 1.1, 0))
	_part(Vector3(0.14, 0.14, 0.72), _accent.lightened(0.25), Vector3(0.46, 1.16, -0.34))
	_name_label = Label3D.new()
	_name_label.text = display_name
	_name_label.font_size = 56
	_name_label.pixel_size = 0.012
	_name_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_name_label.modulate = Color(1.0, 0.96, 0.82)
	_name_label.outline_size = 12
	_name_label.outline_modulate = Color(0.05, 0.07, 0.12)
	_name_label.position = Vector3(0, 2.45, 0)
	add_child(_name_label)


func _part(size: Vector3, color: Color, pos: Vector3) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.75
	mi.material_override = mat
	mi.position = pos
	add_child(mi)
	return mi


func apply_state(pos: Vector3, yaw: float, hp: float) -> void:
	target_pos = pos
	target_yaw = yaw
	health = hp
	if _name_label:
		_name_label.text = "%s  %d%%" % [display_name, int(round(hp))]


func _process(delta: float) -> void:
	position = position.lerp(target_pos, 1.0 - exp(-12.0 * delta))
	rotation.y = lerp_angle(rotation.y, target_yaw, 1.0 - exp(-12.0 * delta))
