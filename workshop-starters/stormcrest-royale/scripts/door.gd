extends Node3D
## Simple automatic door: swings open when a character approaches.

var width := 2.2
var height := 2.4
var color := Color(0.55, 0.36, 0.22)
var _hinge: Node3D
var _open := false
var _target_angle := 0.0
var _close_delay := 0.0
var _area: Area3D
var _inside := 0


func configure(w: float, h: float, col: Color, yaw: float = 0.0) -> void:
	width = w
	height = h
	color = col
	rotation.y = yaw


func _ready() -> void:
	_hinge = Node3D.new()
	add_child(_hinge)
	var body := StaticBody3D.new()
	body.collision_layer = 2
	body.collision_mask = 0
	_hinge.add_child(body)
	var shape := BoxShape3D.new()
	shape.size = Vector3(width, height, 0.12)
	var col := CollisionShape3D.new()
	col.shape = shape
	col.position = Vector3(width * 0.5, height * 0.5, 0.0)
	body.add_child(col)
	var mesh := BoxMesh.new()
	mesh.size = Vector3(width, height, 0.12)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.8
	mat.metallic = 0.1
	mi.material_override = mat
	mi.position = Vector3(width * 0.5, height * 0.5, 0.0)
	_hinge.add_child(mi)
	# Vertical plank strips
	for i in 3:
		var strip := MeshInstance3D.new()
		var sm := BoxMesh.new()
		sm.size = Vector3(0.06, height * 0.92, 0.15)
		strip.mesh = sm
		var smat := StandardMaterial3D.new()
		smat.albedo_color = color.darkened(0.18)
		strip.material_override = smat
		strip.position = Vector3(width * (0.2 + float(i) * 0.3), height * 0.5, 0.0)
		_hinge.add_child(strip)
	# Handle
	var handle := MeshInstance3D.new()
	var hm := BoxMesh.new()
	hm.size = Vector3(0.08, 0.2, 0.2)
	handle.mesh = hm
	var hmat := StandardMaterial3D.new()
	hmat.albedo_color = Color(0.95, 0.78, 0.32)
	hmat.metallic = 0.6
	handle.material_override = hmat
	handle.position = Vector3(width - 0.2, height * 0.48, 0.0)
	_hinge.add_child(handle)
	# Proximity trigger
	_area = Area3D.new()
	_area.collision_layer = 0
	_area.collision_mask = 2
	var ashape := BoxShape3D.new()
	ashape.size = Vector3(width + 2.0, height + 1.0, 3.2)
	var acol := CollisionShape3D.new()
	acol.shape = ashape
	acol.position = Vector3(width * 0.5, height * 0.5, 0.0)
	_area.add_child(acol)
	add_child(_area)
	_area.body_entered.connect(_on_body_entered)
	_area.body_exited.connect(_on_body_exited)


func _on_body_entered(body) -> void:
	if body.is_in_group("player") or body.is_in_group("enemy"):
		_inside += 1
		_set_open(true)


func _on_body_exited(body) -> void:
	if body.is_in_group("player") or body.is_in_group("enemy"):
		_inside = maxi(0, _inside - 1)
		if _inside == 0:
			_close_delay = 0.45


func _set_open(value: bool) -> void:
	_open = value
	_target_angle = 1.25 if value else 0.0
	_close_delay = 0.0


func is_open() -> bool:
	return _open


func _process(delta: float) -> void:
	if not _hinge:
		return
	if not _open and _inside == 0 and _close_delay > 0.0:
		_close_delay -= delta
		if _close_delay <= 0.0:
			_target_angle = 0.0
	_hinge.rotation.y = lerp_angle(_hinge.rotation.y, _target_angle, 1.0 - exp(-9.0 * delta))
