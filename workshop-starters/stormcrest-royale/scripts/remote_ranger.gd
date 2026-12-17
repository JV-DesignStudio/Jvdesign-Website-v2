extends Node3D
## Lightweight remote ranger shown during a live classroom co-op lobby match.
## It mirrors the synced position, yaw, health and name with a small animated
## walking model and an online nameplate. Damage stays local to each device's
## seeded match.

var display_name := "Ranger"
var health := 100.0
var target_health := 100.0
var _shown_health := 100.0
var target_pos := Vector3.ZERO
var target_yaw := 0.0
var _name_label: Label3D
var _accent: Color = Color(1.0, 0.84, 0.32)
var _body_color: Color = Color(1.0, 0.84, 0.32)
var _hat_kind := "cap"
var _root: Node3D
var _leg_l: Node3D
var _leg_r: Node3D
var _arm_l: Node3D
var _arm_r: Node3D
var _weapon_body: MeshInstance3D
var _weapon_barrel: MeshInstance3D
var _weapon_id := "pistol"
var _walk_time := 0.0
var _muzzle_flash: MeshInstance3D
var _fire_flash := 0.0


func setup(name_text: String, color: Color, accent: Color = Color(0, 0, 0, 0), hat: String = "auto") -> void:
	display_name = name_text
	_body_color = color
	_accent = accent if accent.a > 0.0 else color
	_hat_kind = hat if hat != "" and hat != "auto" else "cap"
	_build_body()


func get_display_name() -> String:
	return display_name


func get_marker_color() -> Color:
	return _body_color.lightened(0.2)


func _build_body() -> void:
	_root = Node3D.new()
	add_child(_root)
	var body := _body_color.darkened(0.08)
	var dark := Color(0.16, 0.2, 0.3)
	var skin := Color(1.0, 0.82, 0.68)
	# Soft foot shadow and glowing team ring.
	_disc(self, 0.58, 0.03, Vector3(0, 0.035, 0), Color(0.02, 0.04, 0.08, 0.32), false)
	_disc(_root, 0.5, 0.025, Vector3(0, 0.075, 0), Color(_accent.r, _accent.g, _accent.b, 0.65), true)
	# Animated legs
	_leg_l = _pivot(_root, Vector3(-0.2, 0.72, 0.0))
	_leg_r = _pivot(_root, Vector3(0.2, 0.72, 0.0))
	_part(_leg_l, Vector3(0.24, 0.6, 0.28), dark, Vector3(0, -0.3, 0))
	_part(_leg_r, Vector3(0.24, 0.6, 0.28), dark, Vector3(0, -0.3, 0))
	_part(_leg_l, Vector3(0.26, 0.14, 0.36), Color(0.12, 0.14, 0.2), Vector3(0, -0.62, -0.04))
	_part(_leg_r, Vector3(0.26, 0.14, 0.36), Color(0.12, 0.14, 0.2), Vector3(0, -0.62, -0.04))
	# Torso, chest stripe and backpack
	_part(_root, Vector3(0.7, 0.72, 0.44), body, Vector3(0, 1.22, 0))
	_part(_root, Vector3(0.56, 0.16, 0.46), _accent, Vector3(0, 1.38, 0))
	_part(_root, Vector3(0.5, 0.44, 0.22), Color(0.2, 0.25, 0.36), Vector3(0, 1.2, 0.31))
	# Animated arms
	_arm_l = _pivot(_root, Vector3(-0.46, 1.4, 0.0))
	_arm_r = _pivot(_root, Vector3(0.46, 1.4, 0.0))
	_part(_arm_l, Vector3(0.18, 0.56, 0.22), body.darkened(0.12), Vector3(0, -0.28, 0))
	_part(_arm_r, Vector3(0.18, 0.56, 0.22), body.darkened(0.12), Vector3(0, -0.28, 0))
	_part(_arm_l, Vector3(0.2, 0.18, 0.24), _accent.lightened(0.12), Vector3(0, -0.58, 0))
	_part(_arm_r, Vector3(0.2, 0.18, 0.24), _accent.lightened(0.12), Vector3(0, -0.58, 0))
	# Head, visor and hat
	_part(_root, Vector3(0.5, 0.46, 0.46), skin, Vector3(0, 1.78, 0))
	_part(_root, Vector3(0.44, 0.13, 0.1), Color(0.12, 0.17, 0.28), Vector3(0, 1.82, -0.24))
	match _hat_kind:
		"beret":
			_part(_root, Vector3(0.64, 0.16, 0.56), _accent, Vector3(-0.06, 2.04, 0))
			_part(_root, Vector3(0.1, 0.12, 0.1), _accent.darkened(0.2), Vector3(0, 2.14, 0))
		"helmet":
			_part(_root, Vector3(0.62, 0.34, 0.56), _body_color.lightened(0.2), Vector3(0, 2.02, 0))
			_part(_root, Vector3(0.66, 0.08, 0.6), _accent.lightened(0.15), Vector3(0, 1.9, 0))
		"hood":
			_part(_root, Vector3(0.66, 0.44, 0.54), _body_color.darkened(0.25), Vector3(0, 1.98, 0.04))
		"beanie":
			_part(_root, Vector3(0.58, 0.24, 0.54), _accent, Vector3(0, 2.06, 0))
			_part(_root, Vector3(0.16, 0.12, 0.16), _accent.lightened(0.2), Vector3(0, 2.22, 0))
		"bandana":
			_part(_root, Vector3(0.58, 0.14, 0.54), _accent, Vector3(0, 2.0, 0))
			_part(_root, Vector3(0.12, 0.3, 0.08), _accent.darkened(0.1), Vector3(0.28, 1.8, 0.24))
		"crown":
			_part(_root, Vector3(0.58, 0.14, 0.5), _accent, Vector3(0, 2.06, 0))
			for ci in 3:
				_part(_root, Vector3(0.1, 0.16, 0.1), _accent.lightened(0.15), Vector3(-0.2 + ci * 0.2, 2.18, 0))
		"tophat":
			_part(_root, Vector3(0.54, 0.36, 0.5), Color(0.16, 0.17, 0.22), Vector3(0, 2.16, 0))
			_part(_root, Vector3(0.7, 0.08, 0.62), Color(0.16, 0.17, 0.22), Vector3(0, 2.0, 0))
			_part(_root, Vector3(0.56, 0.08, 0.52), _accent, Vector3(0, 2.03, 0))
		"explorer":
			_part(_root, Vector3(0.62, 0.16, 0.56), Color(0.74, 0.62, 0.4), Vector3(0, 2.04, 0))
			_part(_root, Vector3(0.78, 0.07, 0.68), Color(0.62, 0.5, 0.3), Vector3(0, 1.96, 0))
		_:
			_part(_root, Vector3(0.58, 0.16, 0.54), _accent, Vector3(0, 2.05, 0))
			_part(_root, Vector3(0.46, 0.06, 0.28), _accent.darkened(0.15), Vector3(0, 1.99, -0.34))
	# Shoulder pads and belt detail
	_part(_root, Vector3(0.22, 0.16, 0.3), _accent.darkened(0.1), Vector3(-0.4, 1.52, 0))
	_part(_root, Vector3(0.22, 0.16, 0.3), _accent.darkened(0.1), Vector3(0.4, 1.52, 0))
	_part(_root, Vector3(0.7, 0.1, 0.46), Color(0.14, 0.17, 0.24), Vector3(0, 0.86, 0))
	_part(_root, Vector3(0.16, 0.1, 0.08), _accent, Vector3(0, 0.86, -0.24))
	# Shoulder weapon pointing forward
	_weapon_body = _part(_root, Vector3(0.14, 0.16, 0.78), _accent.lightened(0.25), Vector3(0.46, 1.18, -0.38))
	_weapon_barrel = _part(_root, Vector3(0.08, 0.1, 0.32), dark, Vector3(0.46, 1.12, -0.76))
	_muzzle_flash = MeshInstance3D.new()
	var flash_mesh := BoxMesh.new()
	flash_mesh.size = Vector3(0.24, 0.24, 0.24)
	_muzzle_flash.mesh = flash_mesh
	var flash_mat := StandardMaterial3D.new()
	flash_mat.albedo_color = Color(1.0, 0.86, 0.4)
	flash_mat.emission_enabled = true
	flash_mat.emission = Color(1.0, 0.75, 0.25)
	flash_mat.emission_energy_multiplier = 3.0
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_muzzle_flash.material_override = flash_mat
	_muzzle_flash.position = Vector3(0.46, 1.12, -1.12)
	_muzzle_flash.visible = false
	_root.add_child(_muzzle_flash)
	_name_label = Label3D.new()
	_name_label.text = display_name
	_name_label.font_size = 56
	_name_label.pixel_size = 0.012
	_name_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_name_label.modulate = Color(1.0, 0.96, 0.82)
	_name_label.outline_size = 12
	_name_label.outline_modulate = Color(0.05, 0.07, 0.12)
	_name_label.position = Vector3(0, 2.58, 0)
	add_child(_name_label)


func _pivot(parent: Node3D, pos: Vector3) -> Node3D:
	var node := Node3D.new()
	node.position = pos
	parent.add_child(node)
	return node


func _part(parent: Node3D, size: Vector3, color: Color, pos: Vector3) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.72
	mi.material_override = mat
	mi.position = pos
	parent.add_child(mi)
	return mi


func _disc(parent: Node3D, radius: float, height: float, pos: Vector3, color: Color, emissive: bool) -> MeshInstance3D:
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 20
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	if color.a < 0.99:
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if emissive:
		mat.emission_enabled = true
		mat.emission = Color(color.r, color.g, color.b)
		mat.emission_energy_multiplier = 0.8
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.position = pos
	parent.add_child(mi)
	return mi


func apply_state(pos: Vector3, yaw: float, hp: float, weapon_id: String = "") -> void:
	target_pos = pos
	target_yaw = yaw
	health = hp
	target_health = hp
	if weapon_id != "" and weapon_id != _weapon_id:
		_update_weapon_visual(weapon_id)
	if _name_label:
		_name_label.text = "%s  %d%%" % [display_name, int(round(_shown_health))]
		_name_label.modulate = Color(1.0, 0.56, 0.5) if _shown_health < 35.0 else Color(1.0, 0.96, 0.82)


func _update_weapon_visual(weapon_id: String) -> void:
	_weapon_id = weapon_id
	var def := Weapons.get_def(weapon_id)
	var length := 0.78
	if weapon_id == "pistol":
		length = 0.42
	elif weapon_id == "smg":
		length = 0.62
	elif weapon_id == "shotgun":
		length = 0.86
	elif weapon_id == "sniper":
		length = 1.18
	elif weapon_id == "dmr":
		length = 1.02
	if _weapon_body:
		var mesh := _weapon_body.mesh as BoxMesh
		if mesh:
			mesh.size = Vector3(0.14, 0.16, length)
		_weapon_body.position = Vector3(0.46, 1.18, -0.38 - (length - 0.78) * 0.5)
		var mat := _weapon_body.material_override as StandardMaterial3D
		if mat:
			var col: Color = def["color"]
			mat.albedo_color = col.lightened(0.2)
	if _weapon_barrel:
		_weapon_barrel.position = Vector3(0.46, 1.12, -0.76 - (length - 0.78) * 0.35)
	if _muzzle_flash:
		_muzzle_flash.position = Vector3(0.46, 1.12, -1.12 - (length - 0.78) * 0.35)


func play_fire() -> void:
	_fire_flash = 0.08
	if _muzzle_flash:
		_muzzle_flash.visible = true
		_muzzle_flash.rotation.z = randf_range(0.0, TAU)
		_muzzle_flash.scale = Vector3.ONE * randf_range(0.8, 1.25)


func _process(delta: float) -> void:
	if _fire_flash > 0.0:
		_fire_flash = maxf(0.0, _fire_flash - delta)
		if _muzzle_flash:
			_muzzle_flash.visible = _fire_flash > 0.0
	_shown_health = lerpf(_shown_health, target_health, 1.0 - exp(-10.0 * delta))
	if absf(_shown_health - target_health) < 0.15:
		_shown_health = target_health
	if _name_label:
		_name_label.text = "%s  %d%%" % [display_name, int(round(_shown_health))]
		_name_label.modulate = Color(1.0, 0.56, 0.5) if _shown_health < 35.0 else Color(1.0, 0.96, 0.82)
	var before := position
	position = position.lerp(target_pos, 1.0 - exp(-18.0 * delta))
	rotation.y = lerp_angle(rotation.y, target_yaw, 1.0 - exp(-18.0 * delta))
	var speed := before.distance_to(position) / maxf(delta, 0.001)
	var moving := speed > 0.35
	if moving:
		_walk_time += delta * clampf(speed * 2.4, 5.0, 14.0)
		var swing := sin(_walk_time) * 0.58
		var blend := 1.0 - exp(-16.0 * delta)
		if _leg_l:
			_leg_l.rotation.x = lerpf(_leg_l.rotation.x, swing, blend)
		if _leg_r:
			_leg_r.rotation.x = lerpf(_leg_r.rotation.x, -swing, blend)
		if _arm_l:
			_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -swing * 0.7, blend)
		if _arm_r:
			_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -0.45 + swing * 0.12, blend)
		if _root:
			_root.position.y = sin(_walk_time * 2.0) * 0.03
	else:
		var rest := 1.0 - exp(-9.0 * delta)
		for limb in [_leg_l, _leg_r, _arm_l]:
			if limb:
				limb.rotation.x = lerpf(limb.rotation.x, 0.0, rest)
		if _arm_r:
			_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -0.45, rest)
		if _root:
			_root.position.y = lerpf(_root.position.y, 0.0, rest)
