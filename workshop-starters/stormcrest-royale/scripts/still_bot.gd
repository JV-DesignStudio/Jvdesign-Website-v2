extends StaticBody3D
## Stationary humanoid training bot for the Firing Range. It never moves,
## shoots or chases the player. Body and head hit zones work with the normal
## player weapons, damage is shown on the nameplate, and it respawns when
## knocked down.

var max_hp := 100.0
var hp := 100.0
var alive := true
var moving := false
var total_damage := 0.0
var hits := 0
var _flash := 0.0
var _respawn := 0.0
var _visual: Node3D
var _mats: Array[StandardMaterial3D] = []
var _label: Label3D
var _ring_mat: StandardMaterial3D


func _ready() -> void:
	add_to_group("enemy")
	collision_layer = 2
	collision_mask = 0
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.44
	capsule.height = 1.8
	shape.shape = capsule
	shape.position = Vector3(0, 0.9, 0)
	add_child(shape)
	_build_body()
	_build_label()
	update_label()


func _build_body() -> void:
	_visual = Node3D.new()
	add_child(_visual)
	var body := Color(0.93, 0.56, 0.28)
	var dark := Color(0.16, 0.2, 0.3)
	var trim := Color(1.0, 0.88, 0.42)
	# Ground ring and shadow disc
	_part(Vector3(1.25, 0.04, 1.25), Color(0.04, 0.06, 0.12, 0.35), Vector3(0, 0.03, 0), false)
	_ring_mat = _glow_mat(Color(1.0, 0.78, 0.32, 0.72), 0.8)
	var ring := MeshInstance3D.new()
	var ring_mesh := CylinderMesh.new()
	ring_mesh.top_radius = 0.6
	ring_mesh.bottom_radius = 0.6
	ring_mesh.height = 0.025
	ring_mesh.radial_segments = 22
	ring.mesh = ring_mesh
	ring.material_override = _ring_mat
	ring.position = Vector3(0, 0.07, 0)
	_visual.add_child(ring)
	# Legs and boots
	_part(Vector3(0.24, 0.6, 0.28), dark, Vector3(-0.2, 0.42, 0))
	_part(Vector3(0.24, 0.6, 0.28), dark, Vector3(0.2, 0.42, 0))
	_part(Vector3(0.26, 0.14, 0.36), Color(0.12, 0.14, 0.2), Vector3(-0.2, 0.1, -0.04))
	_part(Vector3(0.26, 0.14, 0.36), Color(0.12, 0.14, 0.2), Vector3(0.2, 0.1, -0.04))
	# Torso, target plate and backpack
	_part(Vector3(0.7, 0.72, 0.44), body, Vector3(0, 1.22, 0))
	_part(Vector3(0.38, 0.38, 0.08), Color(0.96, 0.96, 0.94), Vector3(0, 1.24, 0.24))
	_part(Vector3(0.22, 0.22, 0.09), Color(0.9, 0.26, 0.24), Vector3(0, 1.24, 0.25))
	_part(Vector3(0.12, 0.12, 0.1), Color(0.96, 0.96, 0.94), Vector3(0, 1.24, 0.255))
	_part(Vector3(0.5, 0.44, 0.22), Color(0.2, 0.25, 0.36), Vector3(0, 1.2, -0.31))
	# Arms resting down
	_part(Vector3(0.18, 0.58, 0.22), body.darkened(0.12), Vector3(-0.46, 1.12, 0))
	_part(Vector3(0.18, 0.58, 0.22), body.darkened(0.12), Vector3(0.46, 1.12, 0))
	_part(Vector3(0.2, 0.18, 0.24), trim, Vector3(-0.46, 0.82, 0))
	_part(Vector3(0.2, 0.18, 0.24), trim, Vector3(0.46, 0.82, 0))
	# Head, visor, helmet and antenna
	_part(Vector3(0.5, 0.46, 0.46), Color(0.84, 0.9, 0.96), Vector3(0, 1.78, 0))
	_part(Vector3(0.44, 0.13, 0.1), Color(0.12, 0.17, 0.28), Vector3(0, 1.82, -0.24))
	_part(Vector3(0.58, 0.16, 0.54), trim, Vector3(0, 2.05, 0))
	_part(Vector3(0.06, 0.32, 0.06), trim, Vector3(0.0, 2.28, 0))
	_part(Vector3(0.16, 0.12, 0.16), Color(1.0, 0.45, 0.3), Vector3(0.0, 2.47, 0))


func _part(size: Vector3, color: Color, pos: Vector3, solid: bool = true) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	if color.a < 0.99:
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.roughness = 0.72
	mi.material_override = mat
	mi.position = pos
	_visual.add_child(mi)
	if solid:
		_mats.append(mat)
	return mi


func _glow_mat(color: Color, energy: float) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	if color.a < 0.99:
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.emission_enabled = true
	mat.emission = Color(color.r, color.g, color.b)
	mat.emission_energy_multiplier = energy
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return mat


func _build_label() -> void:
	_label = Label3D.new()
	_label.font_size = 64
	_label.pixel_size = 0.012
	_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_label.outline_size = 14
	_label.outline_modulate = Color(0.05, 0.07, 0.12)
	_label.position = Vector3(0, 2.85, 0)
	add_child(_label)


func update_label() -> void:
	if _label == null:
		return
	if not alive:
		_label.text = "STILL BOT  DOWN"
		_label.modulate = Color(1.0, 0.52, 0.46)
		return
	_label.text = "STILL BOT  %d HP" % int(ceil(hp))
	var ratio := clampf(hp / maxf(max_hp, 1.0), 0.0, 1.0)
	if ratio > 0.55:
		_label.modulate = Color(0.86, 1.0, 0.72)
	elif ratio > 0.25:
		_label.modulate = Color(1.0, 0.9, 0.45)
	else:
		_label.modulate = Color(1.0, 0.62, 0.5)


func _process(delta: float) -> void:
	if _respawn > 0.0:
		_respawn -= delta
		if _respawn <= 0.0:
			hp = max_hp
			alive = true
			collision_layer = 2
			_visual.visible = true
			apply_emission(0.0)
			update_label()
	if _flash > 0.0:
		_flash = maxf(0.0, _flash - delta)
		apply_emission(clampf(_flash / 0.18, 0.0, 1.0))


func apply_emission(glow: float) -> void:
	for mat in _mats:
		mat.emission_enabled = glow > 0.0
		mat.emission = Color(1.0, 0.94, 0.8)
		mat.emission_energy_multiplier = glow * 2.4
	if _ring_mat:
		_ring_mat.emission_energy_multiplier = 0.8 + glow * 1.6


func take_damage(amount: float, _source = null, _from_weapon: bool = true, _was_headshot: bool = false) -> void:
	if _respawn > 0.0:
		return
	total_damage += amount
	hits += 1
	hp -= amount
	_flash = 0.18
	apply_emission(1.0)
	update_label()
	if hp <= 0.0:
		hp = 0.0
		alive = false
		_respawn = 1.4
		collision_layer = 0
		_visual.visible = false
		apply_emission(0.0)
		update_label()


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
	update_label()
