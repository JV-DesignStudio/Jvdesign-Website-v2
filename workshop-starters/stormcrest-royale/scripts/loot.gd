extends Node3D
## One loot pickup on the island: a weapon, ammo, health, bandage or shield.
## Rarity changes the colour, the glow beam and the item's stats.

var kind := "weapon"
var weapon_id := "pistol"
var rarity := 0
var amount := 0
var display_name := "Loot"
var collected := false
var _pivot: Node3D
var _phase := 0.0
var _base_y := 0.0
var _time := 0.0

static var _box_meshes: Dictionary = {}
static var _cyl_meshes: Dictionary = {}
static var _materials: Dictionary = {}
static var _fx_materials: Dictionary = {}


func configure(data: Dictionary) -> void:
	kind = data.get("kind", "weapon")
	weapon_id = data.get("weapon_id", "pistol")
	rarity = int(data.get("rarity", 0))
	amount = int(data.get("amount", 0))
	display_name = data.get("display_name", "Loot")


func _ready() -> void:
	_phase = randf() * TAU
	_base_y = 0.0
	var rarity_info := Weapons.rarity(rarity)
	var rcol: Color = rarity_info["color"]
	_pivot = Node3D.new()
	add_child(_pivot)
	# Glow ring on the ground
	var tier_scale := 1.0 + float(rarity) * 0.1
	var ring := CylinderMesh.new()
	ring.top_radius = 0.52 * tier_scale
	ring.bottom_radius = 0.52 * tier_scale
	ring.height = 0.04
	ring.radial_segments = 12
	var ring_mat := _shared_fx_material("ring", rcol)
	var ring_mi := MeshInstance3D.new()
	ring_mi.mesh = ring
	ring_mi.material_override = ring_mat
	ring_mi.position = Vector3(0, 0.06, 0)
	ring_mi.visibility_range_end = 52.0 if Settings.quality > 0 else 24.0
	ring_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if Settings.quality == 0 and kind in ["ammo", "health", "bandage", "shield"]:
		ring_mi.visible = false
	add_child(ring_mi)
	# Tall rarity beam so loot is easy to spot across a town
	var beam := CylinderMesh.new()
	beam.top_radius = 0.16 + float(rarity) * 0.02
	beam.bottom_radius = 0.34 + float(rarity) * 0.04
	beam.height = 5.0 + float(rarity) * 1.15
	beam.radial_segments = 8
	var beam_mat := _shared_fx_material("beam", rcol)
	var beam_mi := MeshInstance3D.new()
	beam_mi.mesh = beam
	beam_mi.material_override = beam_mat
	beam_mi.position = Vector3(0, beam.height * 0.5 + 0.05, 0)
	beam_mi.visibility_range_end = _beam_range()
	beam_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if Settings.quality == 0 and kind in ["ammo", "health", "bandage", "shield"]:
		beam_mi.visible = false
	add_child(beam_mi)
	match kind:
		"weapon":
			_build_weapon_model()
		"ammo":
			_build_box(Vector3(0.42, 0.32, 0.32), Color(0.95, 0.78, 0.36), Vector3(0, 0.72, 0))
			_build_box(Vector3(0.46, 0.08, 0.36), Color(0.32, 0.28, 0.24), Vector3(0, 0.9, 0))
		"health":
			_build_box(Vector3(0.46, 0.36, 0.3), Color(0.96, 0.96, 0.96), Vector3(0, 0.75, 0))
			_build_box(Vector3(0.24, 0.09, 0.32), Color(0.9, 0.24, 0.24), Vector3(0, 0.75, 0))
			_build_box(Vector3(0.09, 0.24, 0.32), Color(0.9, 0.24, 0.24), Vector3(0, 0.75, 0))
		"bandage":
			_build_cylinder(0.22, 0.3, Color(0.95, 0.86, 0.72), Vector3(0, 0.7, 0))
			var stripe := _build_box(Vector3(0.46, 0.1, 0.24), Color(0.9, 0.3, 0.3), Vector3(0, 0.7, 0))
			stripe.rotation_degrees.z = 45.0
		"shield":
			_build_cylinder(0.2, 0.52, Color(0.25, 0.62, 0.98), Vector3(0, 0.78, 0))
			_build_cylinder(0.24, 0.12, Color(0.85, 0.94, 1.0), Vector3(0, 1.02, 0))
		"attachment":
			var acol: Color = Weapons.ATTACHMENTS.get(weapon_id, {}).get("color", Color(0.9, 0.8, 0.4))
			_build_box(Vector3(0.46, 0.2, 0.3), Color(0.2, 0.22, 0.28), Vector3(0, 0.72, 0))
			_build_box(Vector3(0.34, 0.08, 0.22), acol, Vector3(0, 0.86, 0))
			_build_cylinder(0.12, 0.12, acol, Vector3(0, 0.95, 0))
		_:
			_build_box(Vector3(0.4, 0.4, 0.4), rcol, Vector3(0, 0.75, 0))
	_merge_pivot_meshes()


func _merge_pivot_meshes() -> void:
	if _pivot == null:
		return
	var parts: Array[MeshInstance3D] = []
	for child in _pivot.get_children():
		if child is MeshInstance3D:
			parts.append(child)
	if parts.size() < 2:
		return
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for part in parts:
		if part.mesh == null or not (part.material_override is StandardMaterial3D):
			continue
		var src_mat: StandardMaterial3D = part.material_override
		var col: Color = src_mat.albedo_color
		var arrays: Array = part.mesh.get_mesh_arrays()
		var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var normals := PackedVector3Array()
		if arrays[Mesh.ARRAY_NORMAL] != null:
			normals = arrays[Mesh.ARRAY_NORMAL]
		var indices := PackedInt32Array()
		if arrays[Mesh.ARRAY_INDEX] != null:
			indices = arrays[Mesh.ARRAY_INDEX]
		var xform: Transform3D = part.transform
		if indices.size() > 0:
			for idx in indices:
				if idx >= verts.size():
					continue
				st.set_color(col)
				if idx < normals.size():
					st.set_normal((xform.basis * normals[idx]).normalized())
				st.add_vertex(xform * verts[idx])
		else:
			for i in verts.size():
				st.set_color(col)
				if i < normals.size():
					st.set_normal((xform.basis * normals[i]).normalized())
				st.add_vertex(xform * verts[i])
	var merged_mesh: Mesh = st.commit()
	if merged_mesh == null:
		return
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.55
	mat.metallic = 0.15
	var merged := MeshInstance3D.new()
	merged.name = "Model"
	merged.mesh = merged_mesh
	merged.material_override = mat
	merged.visibility_range_end = _detail_range()
	merged.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_pivot.add_child(merged)
	for part in parts:
		_pivot.remove_child(part)
		part.queue_free()


func _build_weapon_model() -> void:
	var def := Weapons.get_def(weapon_id)
	var rcol: Color = Weapons.rarity(rarity)["color"]
	var accent: Color = def["color"]
	var body: Color = def["body"]
	match weapon_id:
		"pistol":
			_build_box(Vector3(0.5, 0.14, 0.16), body, Vector3(0, 0.78, 0))
			_build_box(Vector3(0.2, 0.26, 0.13), body.darkened(0.1), Vector3(-0.17, 0.64, 0))
			_build_box(Vector3(0.24, 0.07, 0.12), accent, Vector3(0.14, 0.88, 0))
			_build_box(Vector3(0.09, 0.09, 0.09), rcol, Vector3(0.14, 0.94, 0))
		"smg":
			_build_box(Vector3(0.68, 0.16, 0.17), body, Vector3(0.04, 0.78, 0))
			_build_box(Vector3(0.2, 0.14, 0.15), body.lightened(0.08), Vector3(-0.36, 0.78, 0))
			_build_box(Vector3(0.13, 0.32, 0.13), body.darkened(0.14), Vector3(0.1, 0.55, 0))
			_build_box(Vector3(0.33, 0.08, 0.14), accent, Vector3(0.32, 0.81, 0))
			_build_box(Vector3(0.12, 0.04, 0.07), body.lightened(0.15), Vector3(0.08, 0.9, 0))
			_build_box(Vector3(0.1, 0.1, 0.1), rcol, Vector3(-0.12, 0.9, 0))
		"ar":
			_build_box(Vector3(0.86, 0.16, 0.17), body, Vector3(0.06, 0.78, 0))
			_build_box(Vector3(0.26, 0.14, 0.15), body.lightened(0.08), Vector3(-0.46, 0.78, 0))
			_build_box(Vector3(0.36, 0.1, 0.14), accent, Vector3(0.45, 0.82, 0))
			_build_box(Vector3(0.13, 0.34, 0.13), body.darkened(0.14), Vector3(0.12, 0.55, 0))
			_build_box(Vector3(0.28, 0.04, 0.09), body.lightened(0.18), Vector3(0.14, 0.9, 0))
			_build_box(Vector3(0.11, 0.11, 0.11), rcol, Vector3(-0.08, 0.92, 0))
		"shotgun":
			_build_box(Vector3(0.94, 0.09, 0.09), body, Vector3(0.16, 0.83, -0.055))
			_build_box(Vector3(0.94, 0.09, 0.09), body.lightened(0.06), Vector3(0.16, 0.73, 0.055))
			_build_box(Vector3(0.22, 0.2, 0.22), body.darkened(0.12), Vector3(0.05, 0.77, 0))
			_build_box(Vector3(0.34, 0.16, 0.17), accent, Vector3(0.46, 0.72, 0))
			_build_box(Vector3(0.24, 0.14, 0.17), body.darkened(0.2), Vector3(-0.45, 0.74, 0))
			_build_box(Vector3(0.11, 0.11, 0.11), rcol, Vector3(0.07, 0.92, 0))
		"dmr":
			_build_box(Vector3(1.0, 0.12, 0.12), body, Vector3(0.08, 0.76, 0))
			_build_box(Vector3(0.5, 0.07, 0.08), accent, Vector3(0.48, 0.77, 0))
			_build_box(Vector3(0.34, 0.1, 0.14), body.lightened(0.08), Vector3(-0.44, 0.75, 0))
			_build_box(Vector3(0.32, 0.08, 0.12), accent.darkened(0.18), Vector3(0.06, 0.88, 0))
			_build_box(Vector3(0.08, 0.14, 0.08), body.darkened(0.2), Vector3(0.1, 0.66, 0))
			_build_box(Vector3(0.16, 0.18, 0.1), body.darkened(0.22), Vector3(-0.05, 0.65, 0))
			_build_box(Vector3(0.11, 0.11, 0.11), rcol, Vector3(0.18, 0.94, 0))
		"sniper":
			_build_box(Vector3(1.08, 0.1, 0.11), body, Vector3(0.08, 0.76, 0))
			_build_box(Vector3(0.52, 0.06, 0.07), accent, Vector3(0.6, 0.76, 0))
			_build_box(Vector3(0.28, 0.13, 0.15), body.lightened(0.08), Vector3(-0.5, 0.75, 0))
			_build_box(Vector3(0.38, 0.09, 0.14), body.darkened(0.15), Vector3(0.08, 0.86, 0))
			_build_box(Vector3(0.1, 0.18, 0.1), body.darkened(0.2), Vector3(0.28, 0.67, 0))
			_build_box(Vector3(0.1, 0.18, 0.1), body.darkened(0.2), Vector3(0.52, 0.67, 0))
			_build_box(Vector3(0.12, 0.12, 0.12), rcol, Vector3(-0.1, 0.9, 0))
		_:
			_build_box(Vector3(0.7, 0.14, 0.16), body, Vector3(0, 0.78, 0))
			_build_box(Vector3(0.12, 0.12, 0.2), rcol, Vector3(0.18, 0.8, 0))
	var glow := _build_box(Vector3(0.1, 0.06, 0.1), rcol, Vector3(0.18, 0.9, 0))
	glow.material_override = _glow_material(rcol)


func _detail_range() -> float:
	var q := clampi(Settings.quality, 0, 2)
	if q == 0:
		return 18.0
	if q == 1:
		return 26.0
	return 34.0


func _beam_range() -> float:
	var q := clampi(Settings.quality, 0, 2)
	if q == 0:
		return 36.0
	if q == 1:
		return 54.0
	return 70.0


func _shared_material(color: Color, roughness: float, metallic: float) -> StandardMaterial3D:
	var key := "%s|%.2f|%.2f" % [color.to_html(true), roughness, metallic]
	if _materials.has(key):
		return _materials[key]
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	mat.metallic = metallic
	_materials[key] = mat
	return mat


func _shared_fx_material(kind: String, color: Color) -> StandardMaterial3D:
	var key := kind + "|" + color.to_html(true)
	if _fx_materials.has(key):
		return _fx_materials[key]
	var mat := StandardMaterial3D.new()
	if kind == "ring":
		mat.albedo_color = color
		mat.emission_enabled = true
		mat.emission = color
		mat.emission_energy_multiplier = 1.6
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	else:
		mat.albedo_color = Color(color.r, color.g, color.b, 0.28)
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		mat.emission_enabled = true
		mat.emission = color
		mat.emission_energy_multiplier = 1.2
		mat.no_depth_test = false
	_fx_materials[key] = mat
	return mat


func _glow_material(color: Color) -> StandardMaterial3D:
	var key := "glow|" + color.to_html(true)
	if _materials.has(key):
		return _materials[key]
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = 1.5
	_materials[key] = mat
	return mat


func _build_box(size: Vector3, color: Color, pos: Vector3) -> MeshInstance3D:
	var mesh_key := str(size)
	var mesh: BoxMesh = _box_meshes.get(mesh_key)
	if mesh == null:
		mesh = BoxMesh.new()
		mesh.size = size
		_box_meshes[mesh_key] = mesh
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _shared_material(color, 0.6, 0.15)
	mi.position = pos
	mi.visibility_range_end = _detail_range()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_pivot.add_child(mi)
	return mi


func _build_cylinder(radius: float, height: float, color: Color, pos: Vector3) -> MeshInstance3D:
	var mesh_key := "%.3f|%.3f" % [radius, height]
	var mesh: CylinderMesh = _cyl_meshes.get(mesh_key)
	if mesh == null:
		mesh = CylinderMesh.new()
		mesh.top_radius = radius
		mesh.bottom_radius = radius
		mesh.height = height
		mesh.radial_segments = 10
		_cyl_meshes[mesh_key] = mesh
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _shared_material(color, 0.5, 0.2)
	mi.position = pos
	mi.visibility_range_end = _detail_range()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_pivot.add_child(mi)
	return mi


func _process(delta: float) -> void:
	_time += delta
	if collected:
		return
	var cam := get_viewport().get_camera_3d()
	if cam != null and cam.global_position.distance_squared_to(global_position) > 4900.0:
		return
	if _pivot:
		_pivot.rotation.y += delta * 1.7
		_pivot.position.y = sin(_time * 2.2 + _phase) * 0.1


func get_pickup_text() -> String:
	if kind == "weapon":
		return "Pick up %s" % Weapons.display_name(weapon_id, rarity)
	if kind == "ammo":
		return "Pick up %d %s" % [amount, Weapons.AMMO_NAMES.get(weapon_id, "Ammo")]
	if kind == "health":
		return "Pick up Medkit (+%d health)" % amount
	if kind == "bandage":
		return "Pick up Bandage (+%d health)" % amount
	if kind == "shield":
		return "Pick up Shield Potion (+%d shield)" % amount
	if kind == "attachment":
		return "Pick up %s (all guns)" % Weapons.attachment_name(weapon_id)
	return "Pick up %s" % display_name
