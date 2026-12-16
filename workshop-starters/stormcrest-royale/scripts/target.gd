extends StaticBody3D
## Practice target for the Training Range. It has body and head hitboxes,
## flashes on hit, respawns after a short delay and can slide sideways on a rail.

var max_hp := 100.0
var hp := 100.0
var alive := true
var moving := false
var base_x := 0.0
var move_range := 5.0
var move_speed := 1.2
var phase := 0.0
var total_damage := 0.0
var hits := 0
var _flash := 0.0
var _respawn := 0.0
var _time := 0.0
var _visual: Node3D
var _mats: Array[StandardMaterial3D] = []
var _label: Label3D


func configure(label_text: String, is_moving: bool, amplitude: float, speed: float, start_phase: float) -> void:
	moving = is_moving
	move_range = amplitude
	move_speed = speed
	phase = start_phase
	_label = Label3D.new()
	_label.text = label_text
	_label.font_size = 64
	_label.pixel_size = 0.012
	_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_label.modulate = Color(1.0, 0.94, 0.72)
	_label.outline_size = 12
	_label.outline_modulate = Color(0.05, 0.07, 0.12)
	_label.position = Vector3(0, 2.75, 0)
	add_child(_label)


func _ready() -> void:
	add_to_group("enemy")
	collision_layer = 2
	collision_mask = 3
	base_x = position.x
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.44
	capsule.height = 1.8
	shape.shape = capsule
	shape.position = Vector3(0, 0.9, 0)
	add_child(shape)
	_visual = Node3D.new()
	add_child(_visual)
	_part(Vector3(1.3, 0.16, 0.9), Color(0.16, 0.2, 0.3), Vector3(0, 0.08, 0))
	_part(Vector3(0.16, 0.9, 0.16), Color(0.22, 0.28, 0.4), Vector3(0, 0.55, 0))
	_part(Vector3(0.82, 0.95, 0.34), Color(0.92, 0.94, 1.0), Vector3(0, 1.02, 0))
	_part(Vector3(0.74, 0.16, 0.38), Color(0.95, 0.36, 0.32), Vector3(0, 1.25, 0))
	_part(Vector3(0.42, 0.42, 0.42), Color(1.0, 0.82, 0.36), Vector3(0, 1.73, 0))
	_part(Vector3(0.28, 0.06, 0.44), Color(0.14, 0.16, 0.22), Vector3(0, 1.76, 0))


func _part(size: Vector3, color: Color, pos: Vector3) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.7
	mi.material_override = mat
	mi.position = pos
	_visual.add_child(mi)
	_mats.append(mat)
	return mi


func _process(delta: float) -> void:
	_time += delta
	if _respawn > 0.0:
		_respawn -= delta
		if _respawn <= 0.0:
			hp = max_hp
			alive = true
			collision_layer = 2
			_visual.visible = true
			apply_emission(0.0)
	elif moving:
		position.x = base_x + sin(_time * move_speed + phase) * move_range
	if _flash > 0.0:
		_flash = maxf(0.0, _flash - delta)
		apply_emission(clampf(_flash / 0.18, 0.0, 1.0))


func apply_emission(glow: float) -> void:
	for mat in _mats:
		mat.emission_enabled = glow > 0.0
		mat.emission = Color(1.0, 0.94, 0.8)
		mat.emission_energy_multiplier = glow * 2.4


func take_damage(amount: float, _source = null, _from_weapon: bool = true) -> void:
	if _respawn > 0.0:
		return
	total_damage += amount
	hits += 1
	hp -= amount
	_flash = 0.18
	apply_emission(1.0)
	if hp <= 0.0:
		hp = 0.0
		alive = false
		_respawn = 0.8
		collision_layer = 0
		_visual.visible = false


func reset_target() -> void:
	hp = max_hp
	alive = true
	total_damage = 0.0
	hits = 0
	_respawn = 0.0
	_flash = 0.0
	collision_layer = 2
	_visual.visible = true
	apply_emission(0.0)
