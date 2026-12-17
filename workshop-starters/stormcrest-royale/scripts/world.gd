extends Node3D
## Builds Crestfall Island from code: terrain, water, landmarks, buildings,
## props, loot points, spawn points and the navigation mesh for the AI.

const ISLAND_RADIUS := 140.0
const PLAY_RADIUS := 135.0
const WATER_Y := -0.42
const DOOR_SCRIPT = preload("res://scripts/door.gd")
const CRATE_SCRIPT = preload("res://scripts/loot_crate.gd")

const POI_DEFS := [
	{"name": "Sunny Side", "type": "town", "pos": Vector2(-38, -28), "r": 19.0, "color": Color(1.0, 0.62, 0.32)},
	{"name": "Bolt Works", "type": "industrial", "pos": Vector2(-42, 36), "r": 21.0, "color": Color(0.55, 0.68, 0.82)},
	{"name": "Cluck Farm", "type": "farm", "pos": Vector2(36, -32), "r": 18.0, "color": Color(0.95, 0.78, 0.3)},
	{"name": "Pinewood", "type": "forest", "pos": Vector2(36, 30), "r": 24.0, "color": Color(0.24, 0.68, 0.36)},
	{"name": "Lake Lumo", "type": "lake", "pos": Vector2(0, 58), "r": 14.0, "color": Color(0.25, 0.7, 0.95)},
	{"name": "Crest Mountain", "type": "mountain", "pos": Vector2(0, -70), "r": 16.0, "color": Color(0.78, 0.82, 0.9)},
	{"name": "Old Watch", "type": "ruins", "pos": Vector2(64, 0), "r": 13.0, "color": Color(0.72, 0.62, 0.5)},
	{"name": "Mossy Hollow", "type": "settlement", "pos": Vector2(-66, -2), "r": 12.0, "color": Color(0.72, 0.86, 0.45)},
	{"name": "Sky Dock", "type": "hidden", "pos": Vector2(48, -62), "r": 9.0, "color": Color(1.0, 0.76, 0.2)},
	{"name": "Hidden Grove", "type": "hidden", "pos": Vector2(-20, 74), "r": 8.0, "color": Color(1.0, 0.76, 0.2)},
	{"name": "Driftwood Bay", "type": "beach", "pos": Vector2(90, -40), "r": 16.0, "color": Color(0.92, 0.82, 0.58)},
	{"name": "Signal Station", "type": "outpost", "pos": Vector2(-88, 48), "r": 12.0, "color": Color(0.95, 0.56, 0.24)},
	{"name": "Crystal Cavern", "type": "cave", "pos": Vector2(78, 68), "r": 14.0, "color": Color(0.52, 0.82, 0.95)},
	{"name": "Storm Spire", "type": "tower", "pos": Vector2(-52, -82), "r": 10.0, "color": Color(0.68, 0.32, 1.0)},
	{"name": "Ranger Camp", "type": "camp", "pos": Vector2(-88, -60), "r": 12.0, "color": Color(0.96, 0.62, 0.28)},
	{"name": "Breezy Bluff", "type": "bluff", "pos": Vector2(30, -96), "r": 11.0, "color": Color(0.86, 0.78, 1.0)},
	{"name": "Stonewater Quarry", "type": "quarry", "pos": Vector2(108, 16), "r": 11.0, "color": Color(0.72, 0.74, 0.78)},
	{"name": "Dewdrop Orchard", "type": "orchard", "pos": Vector2(2, 100), "r": 11.0, "color": Color(0.92, 0.5, 0.42)},
]

const LAKE_CENTER := Vector2(0, 58)
const LAKE_RADIUS := 12.5

const HILL_DEFS := [
	{"pos": Vector2(-62, 58), "radius": 10.5, "height": 5.0},
	{"pos": Vector2(66, 36), "radius": 9.5, "height": 4.2},
	{"pos": Vector2(-72, -38), "radius": 11.0, "height": 5.4},
	{"pos": Vector2(58, -44), "radius": 8.5, "height": 3.8},
]

const WEATHER_ORDER := ["clear", "golden", "misty", "stormy"]
const WEATHER_PRESETS := {
	"clear": {
		"title": "Clear Skies", "top": Color(0.2, 0.48, 0.92), "horizon": Color(0.75, 0.9, 1.0),
		"ground_bottom": Color(0.2, 0.42, 0.6), "ground_horizon": Color(0.75, 0.9, 1.0),
		"sun": Color(1.0, 0.96, 0.86), "sun_energy": 1.25, "sun_rot": Vector3(-52.0, -38.0, 0.0),
		"fog": Color(0.72, 0.87, 1.0), "fog_density": 0.0018, "ambient": 0.85,
	},
	"golden": {
		"title": "Golden Hour", "top": Color(0.3, 0.35, 0.68), "horizon": Color(1.0, 0.68, 0.42),
		"ground_bottom": Color(0.28, 0.25, 0.38), "ground_horizon": Color(0.92, 0.68, 0.48),
		"sun": Color(1.0, 0.72, 0.42), "sun_energy": 1.15, "sun_rot": Vector3(-22.0, -70.0, 0.0),
		"fog": Color(0.95, 0.72, 0.55), "fog_density": 0.0032, "ambient": 0.7,
	},
	"misty": {
		"title": "Misty Dawn", "top": Color(0.5, 0.62, 0.78), "horizon": Color(0.86, 0.88, 0.86),
		"ground_bottom": Color(0.45, 0.5, 0.56), "ground_horizon": Color(0.84, 0.88, 0.88),
		"sun": Color(0.96, 0.95, 0.9), "sun_energy": 0.85, "sun_rot": Vector3(-34.0, -18.0, 0.0),
		"fog": Color(0.82, 0.88, 0.9), "fog_density": 0.0075, "ambient": 1.0,
	},
	"stormy": {
		"title": "Storm Front", "top": Color(0.22, 0.25, 0.34), "horizon": Color(0.45, 0.5, 0.6),
		"ground_bottom": Color(0.2, 0.24, 0.3), "ground_horizon": Color(0.42, 0.48, 0.58),
		"sun": Color(0.72, 0.78, 0.92), "sun_energy": 0.7, "sun_rot": Vector3(-60.0, -52.0, 0.0),
		"fog": Color(0.42, 0.48, 0.58), "fog_density": 0.009, "ambient": 0.75,
	},
}

var rng := RandomNumberGenerator.new()
var pois: Array[Dictionary] = []
var loot_points: Array[Dictionary] = []
var spawn_points: Array[Vector3] = []
var obstacle_rects: Array[Rect2] = []
var nav_region: NavigationRegion3D
var nav_mesh: NavigationMesh
var nav_polygon_count := 0
var _mats: Dictionary = {}
var _box_meshes: Dictionary = {}
var _cyl_meshes: Dictionary = {}
var _obstacles: StaticBody3D
var _veg: Node3D
var _tree_positions: Array[Vector3] = []
var _sun: DirectionalLight3D
var _env: WorldEnvironment
var lake_position := Vector3.ZERO
var weather_id := "clear"
var theme_prop_count := 0
var _sky_mat: ProceduralSkyMaterial
var _weather_mmi: MultiMeshInstance3D
var _weather_kind := ""
var _weather_particles: Array[Dictionary] = []
var _weather_base_energy := 1.25
var _lightning_timer := 6.0
var _lightning_flash := 0.0
var _dynamic_roots: Array[Node] = []
var static_batch_source_meshes := 0
var static_batch_count := 0


func build(seed_value: int = 0) -> void:
	if seed_value == 0:
		rng.randomize()
	else:
		rng.seed = seed_value
	pois.clear()
	loot_points.clear()
	spawn_points.clear()
	obstacle_rects.clear()
	_mats.clear()
	_box_meshes.clear()
	_cyl_meshes.clear()
	_tree_positions.clear()
	_tree_scales.clear()
	_dynamic_roots.clear()
	static_batch_source_meshes = 0
	static_batch_count = 0
	_trees_built = false
	_obstacles = StaticBody3D.new()
	_obstacles.name = "Obstacles"
	add_child(_obstacles)
	_veg = Node3D.new()
	_veg.name = "Vegetation"
	add_child(_veg)
	_build_environment()
	_build_ground()
	_build_water()
	for def in POI_DEFS:
		pois.append({
			"name": def["name"],
			"type": def["type"],
			"pos2": def["pos"],
			"pos": Vector3(def["pos"].x, 0.0, def["pos"].y),
			"r": def["r"],
			"color": def["color"],
		})
	_build_roads()
	_build_town()
	_build_industrial()
	_build_farm()
	_build_forest()
	_build_lake()
	_build_lake_bridge()
	_build_mountain()
	_build_ruins()
	_build_settlement()
	_build_sky_dock()
	_build_hidden_grove()
	_build_driftwood_bay()
	_build_signal_station()
	_build_crystal_cavern()
	_build_storm_spire()
	_build_ranger_camp()
	_build_bluff()
	_build_quarry()
	_build_orchard()
	_build_hills()
	_build_scatter()
	_build_ground_cover()
	_build_details()
	_build_world_props()
	_build_poi_themes()
	_build_tree_multimeshes()
	_build_labels()
	_build_spawn_points()
	_build_navigation()
	_batch_static_meshes()


func _material_batch_key(mat: StandardMaterial3D) -> String:
	return "%s|%s|%s|%.2f|%.2f|%.2f|%d|%d|%d|%s" % [
		mat.albedo_color.to_html(true), str(mat.emission_enabled), mat.emission.to_html(true),
		mat.emission_energy_multiplier, mat.roughness, mat.metallic, mat.shading_mode,
		mat.transparency, mat.cull_mode, str(mat.no_depth_test)
	]


func _relative_to_world(node: Node3D) -> Transform3D:
	var xform: Transform3D = node.transform
	var p := node.get_parent()
	while p != null and p != self:
		if p is Node3D:
			xform = (p as Node3D).transform * xform
		p = p.get_parent()
	return xform


func _collect_static_meshes(node: Node, out: Array[MeshInstance3D]) -> void:
	for child in node.get_children():
		if child is MeshInstance3D:
			if _dynamic_roots.has(child) or child.get_script() != null:
				continue
			out.append(child)
		elif child is Node3D:
			if child == _veg or _dynamic_roots.has(child) or child.get_script() != null:
				continue
			if child is MultiMeshInstance3D or child is Label3D:
				continue
			_collect_static_meshes(child, out)


func _append_arrays_vertex_colored(st: SurfaceTool, arrays: Array, xform: Transform3D, col: Color) -> void:
	if arrays.is_empty():
		return
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	if verts.is_empty():
		return
	var normals := PackedVector3Array()
	if arrays[Mesh.ARRAY_NORMAL] != null:
		normals = arrays[Mesh.ARRAY_NORMAL]
	var indices := PackedInt32Array()
	if arrays[Mesh.ARRAY_INDEX] != null:
		indices = arrays[Mesh.ARRAY_INDEX]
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


func _append_vertex_colored(st: SurfaceTool, mesh: Mesh, xform: Transform3D, col: Color) -> void:
	if mesh is ArrayMesh:
		for surface in mesh.get_surface_count():
			_append_arrays_vertex_colored(st, mesh.surface_get_arrays(surface), xform, col)
		return
	_append_arrays_vertex_colored(st, mesh.get_mesh_arrays(), xform, col)


func _batch_static_meshes() -> void:
	var items: Array[MeshInstance3D] = []
	_collect_static_meshes(self, items)
	if items.is_empty():
		return
	var groups: Dictionary = {}
	for mi in items:
		if mi.mesh == null:
			continue
		var mat = mi.material_override
		if not (mat is StandardMaterial3D):
			continue
		var smat: StandardMaterial3D = mat
		if smat.vertex_color_use_as_albedo or smat.albedo_texture != null:
			continue
		var vertex_mode: bool = smat.transparency == BaseMaterial3D.TRANSPARENCY_DISABLED
		var key := ""
		var rough := snappedf(smat.roughness, 0.25)
		var metal := snappedf(smat.metallic, 0.25)
		if vertex_mode:
			if smat.shading_mode == BaseMaterial3D.SHADING_MODE_UNSHADED or smat.emission_enabled:
				key = "vertex-unshaded"
			else:
				key = "vertex-lit|%.2f|%.2f" % [rough, metal]
		else:
			key = "exact|" + _material_batch_key(smat)
		if not groups.has(key):
			var st := SurfaceTool.new()
			st.begin(Mesh.PRIMITIVE_TRIANGLES)
			groups[key] = {"mat": smat, "st": st, "nodes": [], "exact": not vertex_mode, "rough": rough, "metal": metal}
		var group: Dictionary = groups[key]
		var st_existing: SurfaceTool = group["st"]
		var xform := _relative_to_world(mi)
		if bool(group["exact"]):
			for surface in mi.mesh.get_surface_count():
				st_existing.append_from(mi.mesh, surface, xform)
		else:
			_append_vertex_colored(st_existing, mi.mesh, xform, smat.albedo_color)
		var group_nodes: Array = group["nodes"]
		group_nodes.append(mi)
	var batch_root := Node3D.new()
	batch_root.name = "StaticBatches"
	add_child(batch_root)
	var order := 0
	for key in groups.keys():
		var group: Dictionary = groups[key]
		var group_nodes: Array = group["nodes"]
		if group_nodes.size() < 2:
			continue
		var st: SurfaceTool = group["st"]
		var merged: Mesh = st.commit()
		if merged == null:
			continue
		var batch_mesh := MeshInstance3D.new()
		batch_mesh.name = "Batch_%02d" % order
		order += 1
		batch_mesh.mesh = merged
		if bool(group["exact"]):
			batch_mesh.material_override = group["mat"]
		else:
			var vm := StandardMaterial3D.new()
			vm.vertex_color_use_as_albedo = true
			if str(key).begins_with("vertex-unshaded"):
				vm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
				vm.roughness = 1.0
			else:
				vm.roughness = float(group["rough"])
				vm.metallic = float(group["metal"])
			batch_mesh.material_override = vm
		batch_root.add_child(batch_mesh)
		static_batch_count += 1
		for entry in group_nodes:
			if entry is MeshInstance3D and is_instance_valid(entry):
				var part: MeshInstance3D = entry
				var parent: Node = part.get_parent()
				if parent:
					parent.remove_child(part)
				part.queue_free()
				static_batch_source_meshes += 1


func _build_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	_sky_mat = ProceduralSkyMaterial.new()
	_sky_mat.sky_top_color = Color(0.2, 0.48, 0.92)
	_sky_mat.sky_horizon_color = Color(0.75, 0.9, 1.0)
	_sky_mat.ground_bottom_color = Color(0.2, 0.42, 0.6)
	_sky_mat.ground_horizon_color = Color(0.75, 0.9, 1.0)
	_sky_mat.sun_angle_max = 18.0
	sky.sky_material = _sky_mat
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.85
	env.fog_enabled = true
	env.fog_light_color = Color(0.72, 0.87, 1.0)
	env.fog_density = 0.0018
	env.fog_sky_affect = 0.4
	_env = WorldEnvironment.new()
	_env.environment = env
	add_child(_env)
	_sun = DirectionalLight3D.new()
	_sun.rotation_degrees = Vector3(-52.0, -38.0, 0.0)
	_sun.light_color = Color(1.0, 0.96, 0.86)
	_sun.light_energy = 1.25
	_sun.shadow_enabled = Settings.shadows
	_sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	_sun.directional_shadow_max_distance = 92.0
	add_child(_sun)
	weather_id = WEATHER_ORDER[rng.randi_range(0, WEATHER_ORDER.size() - 1)]
	_apply_weather()


func _apply_weather() -> void:
	var preset: Dictionary = WEATHER_PRESETS.get(weather_id, WEATHER_PRESETS["clear"])
	if _sky_mat:
		_sky_mat.sky_top_color = preset["top"]
		_sky_mat.sky_horizon_color = preset["horizon"]
		_sky_mat.ground_bottom_color = preset["ground_bottom"]
		_sky_mat.ground_horizon_color = preset["ground_horizon"]
	if _env and _env.environment:
		var env: Environment = _env.environment
		env.ambient_light_energy = float(preset["ambient"])
		env.fog_light_color = preset["fog"]
		env.fog_density = float(preset["fog_density"])
	_weather_base_energy = float(preset["sun_energy"])
	if _sun:
		_sun.rotation_degrees = preset["sun_rot"]
		_sun.light_color = preset["sun"]
		_sun.light_energy = _weather_base_energy
	_lightning_timer = rng.randf_range(3.5, 8.0)
	_lightning_flash = 0.0
	_setup_weather_particles()
	var sound = get_node_or_null("/root/Sound")
	if sound and sound.has_method("set_weather_ambience"):
		sound.set_weather_ambience(weather_id)


func get_weather_particle_kind() -> String:
	return _weather_kind


func get_weather_particle_count() -> int:
	return _weather_particles.size()


func _setup_weather_particles() -> void:
	if _weather_mmi and is_instance_valid(_weather_mmi):
		_weather_mmi.queue_free()
	_weather_mmi = null
	_weather_particles.clear()
	var count := 42
	var mesh_size := Vector3(0.05, 0.05, 0.05)
	var pcolor := Color(1.0, 0.92, 0.55, 0.75)
	match weather_id:
		"stormy":
			_weather_kind = "rain"
			count = 90
			mesh_size = Vector3(0.026, 0.72, 0.026)
			pcolor = Color(0.72, 0.84, 1.0, 0.55)
		"golden":
			_weather_kind = "leaves"
			count = 46
			mesh_size = Vector3(0.22, 0.03, 0.12)
			pcolor = Color(1.0, 0.62, 0.26, 0.9)
		"misty":
			_weather_kind = "motes"
			count = 52
			mesh_size = Vector3(0.08, 0.08, 0.08)
			pcolor = Color(0.9, 0.95, 1.0, 0.35)
		_:
			_weather_kind = "pollen"
			count = 42
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	var box := BoxMesh.new()
	box.size = mesh_size
	mm.mesh = box
	mm.instance_count = count
	var mat := StandardMaterial3D.new()
	mat.albedo_color = pcolor
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.emission_enabled = true
	mat.emission = pcolor
	mat.emission_energy_multiplier = 0.2 if _weather_kind == "rain" else 0.6
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.material_override = mat
	add_child(mmi)
	_weather_mmi = mmi
	for i in count:
		_weather_particles.append({
			"base": Vector3(rng.randf_range(-22.0, 22.0), rng.randf_range(0.5, 16.0), rng.randf_range(-22.0, 22.0)),
			"phase": rng.randf_range(0.0, TAU),
			"speed": rng.randf_range(0.75, 1.3),
		})
	_apply_weather_quality()


func _update_weather_particles(delta: float) -> void:
	if _weather_mmi == null or not is_instance_valid(_weather_mmi) or _weather_particles.is_empty():
		return
	var mm: MultiMesh = _weather_mmi.multimesh
	if mm == null:
		return
	var cam = get_viewport().get_camera_3d()
	var center: Vector3 = cam.global_position if cam != null else Vector3.ZERO
	var limit := _weather_particles.size()
	if mm.visible_instance_count >= 0:
		limit = mini(limit, mm.visible_instance_count)
	for i in limit:
		var pdata: Dictionary = _weather_particles[i]
		var base: Vector3 = pdata["base"]
		var phase: float = pdata["phase"]
		var speed: float = pdata["speed"]
		var pos := Vector3.ZERO
		var basis := Basis.IDENTITY
		match _weather_kind:
			"rain":
				var fall := fposmod(float(base.y) - _anim_time * 18.0 * speed, 16.5) + 0.1
				pos = Vector3(base.x + sin(_anim_time + phase) * 0.3, fall, base.z)
				basis = Basis(Vector3.UP, 0.12)
			"leaves":
				var fall2 := fposmod(float(base.y) - _anim_time * 0.7 * speed, 15.0)
				pos = Vector3(base.x + sin(_anim_time * 0.8 + phase) * 2.2, fall2, base.z + cos(_anim_time * 0.6 + phase) * 1.6)
				basis = Basis(Vector3.UP, _anim_time * 1.4 * speed + phase) * Basis(Vector3.RIGHT, _anim_time * 0.9 + phase)
			"motes":
				pos = Vector3(base.x + sin(_anim_time * 0.35 + phase) * 1.8, base.y + sin(_anim_time * 0.2 + phase) * 0.6, base.z + cos(_anim_time * 0.3 + phase) * 1.8)
			_:
				pos = Vector3(base.x + sin(_anim_time * 0.5 + phase) * 1.5, base.y + sin(_anim_time * 0.4 + phase) * 0.4, base.z + cos(_anim_time * 0.45 + phase) * 1.5)
		mm.set_instance_transform(i, Transform3D(basis, center + pos))


func get_weather() -> String:
	return weather_id


func weather_title() -> String:
	return str(WEATHER_PRESETS.get(weather_id, WEATHER_PRESETS["clear"])["title"])


func get_theme_prop_count() -> int:
	return theme_prop_count


func _apply_weather_quality() -> void:
	if _weather_mmi == null or not is_instance_valid(_weather_mmi) or _weather_mmi.multimesh == null:
		return
	var total := _weather_particles.size()
	var q := clampi(Settings.quality, 0, 2)
	if q == 0:
		_weather_mmi.multimesh.visible_instance_count = maxi(12, int(total * 0.35))
	elif q == 1:
		_weather_mmi.multimesh.visible_instance_count = maxi(24, int(total * 0.65))
	else:
		_weather_mmi.multimesh.visible_instance_count = -1


func refresh_quality() -> void:
	if _sun:
		_sun.shadow_enabled = Settings.shadows
		var q := clampi(Settings.quality, 0, 2)
		if q == 0:
			_sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
			_sun.directional_shadow_max_distance = 52.0
		else:
			_sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
			_sun.directional_shadow_max_distance = 74.0 if q == 1 else 96.0
	_apply_weather_quality()


func _build_ground() -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rings := [0.0, 22.0, 46.0, 72.0, 98.0, 118.0, 132.0, 140.0]
	var segments := 56
	var outline: Array[float] = []
	for s in segments:
		var angle := TAU * float(s) / float(segments)
		outline.append(1.0 + sin(angle * 3.0 + 0.7) * 0.035 + sin(angle * 5.0 + 1.9) * 0.025)
	var colours := [
		Color(0.3, 0.72, 0.34),
		Color(0.35, 0.76, 0.37),
		Color(0.4, 0.79, 0.39),
		Color(0.47, 0.81, 0.41),
		Color(0.74, 0.86, 0.46),
		Color(0.94, 0.86, 0.58),
		Color(0.9, 0.79, 0.54),
	]
	for r in rings.size() - 1:
		for s in segments:
			var s2 := (s + 1) % segments
			var a0 := TAU * float(s) / float(segments)
			var a1 := TAU * float(s2) / float(segments)
			var r0 := float(rings[r]) * (float(outline[s]) if r == rings.size() - 2 else (outline[s] + outline[s2]) * 0.5)
			var r1 := float(rings[r + 1]) * (float(outline[s2]) if r + 1 == rings.size() - 1 else (outline[s] + outline[s2]) * 0.5)
			var p00 := Vector3(cos(a0) * r0, 0.0, sin(a0) * r0)
			var p01 := Vector3(cos(a1) * r0, 0.0, sin(a1) * r0)
			var p10 := Vector3(cos(a0) * r1, 0.0, sin(a0) * r1)
			var p11 := Vector3(cos(a1) * r1, 0.0, sin(a1) * r1)
			if r == 0:
				var c: Color = colours[0].lightened(rng.randf_range(-0.02, 0.04))
				_tri(st, c, p00, p11, p10)
			else:
				var c1: Color = colours[mini(r, colours.size() - 1)].lightened(rng.randf_range(-0.03, 0.03))
				var c2: Color = colours[mini(r + 1, colours.size() - 1)].lightened(rng.randf_range(-0.03, 0.03))
				_tri(st, c1, p00, p11, p10)
				_tri(st, c1.lerp(c2, 0.55), p00, p11, p01)
	var mesh := st.commit()
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.95
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var mi := MeshInstance3D.new()
	mi.name = "IslandGround"
	mi.mesh = mesh
	mi.material_override = mat
	add_child(mi)
	_add_collider(Vector3(0, -1.0, 0), Vector3(300, 2.0, 300), 0.0)


func _tri(st: SurfaceTool, c: Color, a: Vector3, b: Vector3, cpos: Vector3) -> void:
	for point in [a, b, cpos]:
		st.set_normal(Vector3.UP)
		st.set_color(c)
		st.add_vertex(point)


func _build_water() -> void:
	var plane := PlaneMesh.new()
	plane.size = Vector2(460, 460)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.1, 0.58, 0.86, 0.86)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.roughness = 0.08
	mat.metallic = 0.35
	var water := MeshInstance3D.new()
	water.name = "Ocean"
	water.mesh = plane
	water.material_override = mat
	water.position = Vector3(0, WATER_Y, 0)
	add_child(water)
	_ocean = water
	_dynamic_roots.append(water)
	# Bright turquoise shallows hugging the coastline.
	var shallows_mesh := CylinderMesh.new()
	shallows_mesh.top_radius = 153.0
	shallows_mesh.bottom_radius = 153.0
	shallows_mesh.height = 0.03
	shallows_mesh.radial_segments = 48
	var shallows_mat := StandardMaterial3D.new()
	shallows_mat.albedo_color = Color(0.32, 0.88, 0.9, 0.4)
	shallows_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	shallows_mat.roughness = 0.12
	shallows_mat.metallic = 0.1
	var shallows := MeshInstance3D.new()
	shallows.name = "Shallows"
	shallows.mesh = shallows_mesh
	shallows.material_override = shallows_mat
	shallows.position = Vector3(0, WATER_Y + 0.035, 0)
	add_child(shallows)


func _build_roads() -> void:
	var road_color := Color(0.82, 0.74, 0.56)
	var links := [
		[Vector2(-38, -28), Vector2(-10, -8)],
		[Vector2(-10, -8), Vector2(36, -32)],
		[Vector2(-10, -8), Vector2(-42, 36)],
		[Vector2(-10, -8), Vector2(36, 30)],
		[Vector2(-10, -8), Vector2(0, 40)],
		[Vector2(0, 40), Vector2(64, 0)],
		[Vector2(64, 0), Vector2(90, -40)],
		[Vector2(-42, 36), Vector2(-88, 48)],
		[Vector2(36, 30), Vector2(78, 68)],
		[Vector2(-38, -28), Vector2(-52, -82)],
		[Vector2(-52, -82), Vector2(-88, -60)],
		[Vector2(-88, 48), Vector2(-88, -60)],
		[Vector2(48, -62), Vector2(30, -96)],
		[Vector2(90, -40), Vector2(108, 16)],
		[Vector2(-20, 74), Vector2(2, 100)],
	]
	_road_links = links
	for link in links:
		var a: Vector2 = link[0]
		var b: Vector2 = link[1]
		var mid := (a + b) * 0.5
		var diff := b - a
		var length := diff.length()
		var yaw := atan2(diff.x, diff.y)
		var right := Vector3(cos(yaw), 0.0, -sin(yaw))
		_box(Vector3(mid.x, 0.022, mid.y), Vector3(4.7, 0.03, length + 0.4), Color(0.7, 0.63, 0.49), false, yaw)
		_box(Vector3(mid.x, 0.036, mid.y), Vector3(3.4, 0.05, length), road_color, false, yaw)
		var mid_v := Vector3(mid.x, 0.058, mid.y)
		_box(mid_v + right * 0.72, Vector3(0.32, 0.012, length), Color(0.74, 0.66, 0.5), false, yaw)
		_box(mid_v - right * 0.72, Vector3(0.32, 0.012, length), Color(0.74, 0.66, 0.5), false, yaw)
	for i in 5:
		var angle := TAU * float(i) / 5.0 + 0.3
		var p := Vector3(cos(angle) * 9.0, 0.035, sin(angle) * 9.0)
		_box(p, Vector3(5.2, 0.04, 5.2), Color(0.88, 0.8, 0.62), false, -angle)


func _build_town() -> void:
	var c := Vector3(-38, 0, -28)
	var wall_cols := [
		Color(1.0, 0.94, 0.82), Color(1.0, 0.86, 0.78), Color(0.88, 0.94, 1.0),
		Color(0.96, 0.98, 0.84), Color(1.0, 0.9, 0.72),
	]
	var roof_cols := [
		Color(0.95, 0.42, 0.32), Color(0.25, 0.68, 0.72), Color(0.98, 0.72, 0.22),
		Color(0.62, 0.42, 0.85), Color(0.32, 0.74, 0.5),
	]
	var spots := [
		[Vector3(-9, 0, -8), 0], [Vector3(8, 0, -9), 1], [Vector3(-9, 0, 7), 2],
		[Vector3(8, 0, 8), 3], [Vector3(20, 0, -1), 0], [Vector3(-21, 0, 0), 4],
	]
	for i in spots.size():
		var off: Vector3 = spots[i][0]
		var w := 8.0 if i % 2 == 0 else 7.0
		var d := 7.0 if i % 2 == 0 else 8.0
		_house(c + off, w, d, wall_cols[i % wall_cols.size()], roof_cols[i % roof_cols.size()], i % 4)
	# Town hall tower
	var hall := c + Vector3(0, 0, 0)
	_box(hall + Vector3(0, 1.6, 0), Vector3(5, 3.2, 5), Color(1.0, 0.96, 0.88), true)
	_box(hall + Vector3(0, 4.6, 0), Vector3(3.2, 2.8, 3.2), Color(0.95, 0.7, 0.3), true)
	_prism(hall + Vector3(0, 7.1, 0), Vector3(4.2, 2.0, 4.2), Color(0.95, 0.42, 0.32))
	_loot_point(hall + Vector3(0, 0.2, 3.5), false, 0)
	_add_crate(hall + Vector3(3.4, 0, 2.8), 1.1)
	_add_crate(hall + Vector3(-3.2, 0, -2.6), 1.2)


func _build_industrial() -> void:
	var c := Vector3(-42, 0, 36)
	_warehouse(c + Vector3(-10, 0, -7), 14.0, 10.0, Color(0.56, 0.66, 0.74), Color(0.96, 0.56, 0.24), 0)
	_warehouse(c + Vector3(8, 0, -6), 12.0, 9.0, Color(0.62, 0.72, 0.8), Color(0.3, 0.72, 0.76), 0)
	_warehouse(c + Vector3(-2, 0, 12), 16.0, 9.0, Color(0.7, 0.66, 0.6), Color(0.92, 0.76, 0.24), 1)
	# Containers
	var container_cols := [Color(0.95, 0.42, 0.3), Color(0.3, 0.68, 0.82), Color(0.95, 0.76, 0.25), Color(0.55, 0.78, 0.45)]
	for i in 7:
		var px := c.x + rng.randf_range(-16, 16)
		var pz := c.z + rng.randf_range(-15, 16)
		if _near_any_poi_building(Vector2(px, pz), 2.0):
			continue
		var stack_y := 0.0 if i < 5 else 1.5
		_box(Vector3(px, 0.75 + stack_y, pz), Vector3(4.2, 1.5, 2.0), container_cols[i % container_cols.size()], true, (i % 2) * PI * 0.5)
		if i % 2 == 0:
			_loot_point(Vector3(px, 0.2, pz + 1.8), false, 0)
	# Silos and pipes
	for i in 3:
		var sp := c + Vector3(19.0 + i * 4.0 - 6.0, 0, 14.0)
		_cylinder(sp + Vector3(0, 2.8, 0), 1.8, 5.6, Color(0.82, 0.86, 0.9), true, 1.8)
		_cylinder(sp + Vector3(0, 6.1, 0), 1.8, 1.2, Color(0.95, 0.56, 0.24), false, 0.1)
	_loot_point(c + Vector3(16, 0.2, 13), true, 1)
	_add_crate(c + Vector3(0, 0, -18), 1.3)


func _build_farm() -> void:
	var c := Vector3(36, 0, -32)
	_barn(c + Vector3(-3, 0, -2), 11.0, 8.0)
	# Silo
	_cylinder(c + Vector3(10, 3.0, -6), 2.2, 6.0, Color(0.9, 0.9, 0.88), true, 2.2)
	_cylinder(c + Vector3(10, 6.9, -6), 2.4, 2.2, Color(0.88, 0.32, 0.28), false, 0.2)
	_loot_point(c + Vector3(10, 0.2, -2.5), false, 0)
	# Fences with gaps
	var fence_col := Color(0.92, 0.86, 0.72)
	var fence_lines := [
		[Vector2(-15, -13), Vector2(15, -13)], [Vector2(-15, 12), Vector2(15, 12)],
		[Vector2(-15, -13), Vector2(-15, 12)], [Vector2(15, -13), Vector2(15, 12)],
	]
	for line in fence_lines:
		var a: Vector2 = line[0]
		var b: Vector2 = line[1]
		var length := a.distance_to(b)
		var steps := int(length / 5.0)
		for i in steps:
			if i == steps / 2:
				continue
			var t0 := float(i) / float(steps)
			var p2 := a.lerp(b, t0 + 0.5 / float(steps))
			var dir := (b - a).normalized()
			var yaw := atan2(dir.x, dir.y) + PI * 0.5
			_box(Vector3(c.x + p2.x, 0.62, c.z + p2.y), Vector3(4.4, 0.18, 0.22), fence_col, true, yaw)
			_box(Vector3(c.x + p2.x, 0.35, c.z + p2.y), Vector3(4.4, 0.18, 0.22), fence_col, false, yaw)
	# Hay bales
	for i in 8:
		var pos := c + Vector3(rng.randf_range(-12, 12), 0.5, rng.randf_range(-10, 10))
		if not _near_any_poi_building(Vector2(pos.x, pos.z), 1.5):
			_box(pos, Vector3(1.5, 1.0, 1.1), Color(0.96, 0.82, 0.36), true, rng.randf_range(0, PI))
	for i in 4:
		_loot_point(c + Vector3(rng.randf_range(-11, 11), 0.2, rng.randf_range(-10, 10)), false, 0)


func _build_forest() -> void:
	var c := Vector3(36, 0, 30)
	# Cabin in the forest
	_house(c + Vector3(-4, 0, -3), 7.5, 7.5, Color(0.62, 0.45, 0.3), Color(0.32, 0.7, 0.4), 2)
	_house(c + Vector3(12, 0, 10), 6.5, 6.5, Color(0.9, 0.86, 0.76), Color(0.9, 0.5, 0.3), 3)
	# Clearing with crate stash
	var clearing := c + Vector3(5, 0, -12)
	for i in 3:
		_add_crate(clearing + Vector3(i * 1.6 - 1.6, 0, rng.randf_range(-1, 1)), 1.1)
	_loot_point(clearing + Vector3(0, 0.2, 2.2), true, 1)
	_loot_point(clearing + Vector3(2.2, 0.2, -2.0), true, 1)
	# Dense pine cluster
	for i in 78:
		var angle := rng.randf_range(0, TAU)
		var dist := sqrt(rng.randf_range(0.05, 1.0)) * 25.0
		var p := c + Vector3(cos(angle) * dist, 0, sin(angle) * dist)
		_add_tree_pos(p, rng.randf_range(0.85, 1.5))
	for i in 10:
		var p := c + Vector3(rng.randf_range(-14, 14), 0, rng.randf_range(-14, 14))
		if not _near_any_poi_building(Vector2(p.x, p.z), 2.5):
			_loot_point(p, false, 0)


func _build_lake() -> void:
	lake_position = Vector3(LAKE_CENTER.x, 0, LAKE_CENTER.y)
	var plane := CylinderMesh.new()
	plane.top_radius = LAKE_RADIUS
	plane.bottom_radius = LAKE_RADIUS
	plane.height = 0.03
	plane.radial_segments = 28
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.22, 0.66, 0.92, 0.78)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.roughness = 0.08
	mat.metallic = 0.2
	var water := MeshInstance3D.new()
	water.mesh = plane
	water.material_override = mat
	water.position = lake_position + Vector3(0, 0.04, 0)
	add_child(water)
	_lake_water = water
	_dynamic_roots.append(water)
	# Little island in the middle
	_cylinder(lake_position + Vector3(0, 0.1, 0), 4.6, 0.3, Color(0.86, 0.82, 0.56), false, 4.4, 0.0, 10)
	_cylinder(lake_position + Vector3(0, 0.22, 0), 3.4, 0.25, Color(0.45, 0.76, 0.4), false, 3.2, 0.0, 10)
	# Dock planks from the south shore
	for i in 7:
		_box(lake_position + Vector3(0, 0.16, 14.0 - i * 1.4), Vector3(2.4, 0.14, 1.0), Color(0.66, 0.48, 0.3), false)
	for i in 3:
		_box(lake_position + Vector3(-2.8 + i * 2.8, 0.6, 13.4), Vector3(0.35, 1.2, 0.35), Color(0.5, 0.36, 0.22), false)
	# Ruined shrine on the island
	for i in 4:
		var angle := TAU * float(i) / 4.0 + 0.4
		_cylinder(lake_position + Vector3(cos(angle) * 2.4, 1.4, sin(angle) * 2.4), 0.32, 2.6, Color(0.86, 0.84, 0.76), true, 0.26, 0.0, 6)
	_box(lake_position + Vector3(0, 2.9, 0), Vector3(5.2, 0.35, 5.2), Color(0.92, 0.86, 0.68), false)
	_add_crate(lake_position + Vector3(0.8, 0.2, 0.4), 1.2)
	_loot_point(lake_position + Vector3(-1.2, 0.3, 1.0), true, 1)
	_loot_point(lake_position + Vector3(1.8, 0.3, -1.2), true, 1)
	_loot_point(lake_position + Vector3(-11.0, 0.2, -8.0), false, 0)
	# Trees around the lake
	for i in 14:
		var angle := rng.randf_range(0, TAU)
		var dist := rng.randf_range(15.0, 22.0)
		var p := lake_position + Vector3(cos(angle) * dist, 0, sin(angle) * dist)
		if absf(p.x) < 70 and absf(p.z) < 86:
			_add_tree_pos(p, rng.randf_range(0.8, 1.3))


func _build_mountain() -> void:
	var c := Vector3(0, 0, -70)
	_cylinder(c + Vector3(0, 10, 0), 18.0, 20.0, Color(0.56, 0.62, 0.5), false, 2.0, 0.0, 9)
	_cylinder(c + Vector3(0, 21.5, 0), 5.2, 4.0, Color(0.94, 0.97, 1.0), false, 0.1, 0.0, 8)
	_cylinder(c + Vector3(0, 8, 0), 14.5, 16.0, Color(0.55, 0.62, 0.52), true, 2.0, 0.0, 9)
	_add_collider(c + Vector3(0, 10, 0), Vector3(28, 20, 28), 0.0)
	# Ridge shoulders
	_cylinder(c + Vector3(-15, 4.5, 5), 8.0, 9.0, Color(0.5, 0.62, 0.48), false, 1.5, 0.0, 7)
	_cylinder(c + Vector3(14, 3.5, 7), 7.0, 7.0, Color(0.52, 0.64, 0.5), false, 1.2, 0.0, 7)
	# Cave crate stash at the base
	var base := c + Vector3(4, 0, 17)
	_add_crate(base + Vector3(-1.5, 0, 0), 1.3)
	_add_crate(base + Vector3(1.2, 1.3, -0.6), 1.1)
	_box(base + Vector3(9, 1.5, -2), Vector3(4.5, 3.0, 0.6), Color(0.48, 0.42, 0.4), true, 0.3)
	_loot_point(base + Vector3(0.2, 0.2, 2.2), true, 1)
	_loot_point(base + Vector3(2.6, 0.2, -2.0), false, 0)


func _build_ruins() -> void:
	var c := Vector3(64, 0, 0)
	var stone := Color(0.74, 0.68, 0.58)
	var stone_dark := Color(0.58, 0.54, 0.48)
	# Broken walls
	_box(c + Vector3(-5, 1.8, -5), Vector3(8, 3.6, 0.6), stone, true)
	_box(c + Vector3(2, 2.4, -5), Vector3(3.2, 4.8, 0.6), stone_dark, true, 0.15)
	_box(c + Vector3(5, 1.5, 0), Vector3(0.6, 3.0, 6.5), stone, true)
	_box(c + Vector3(-5, 2.2, 3), Vector3(0.6, 4.4, 5.0), stone_dark, true)
	_box(c + Vector3(0, 1.2, 5), Vector3(4.5, 2.4, 0.6), stone, true, -0.1)
	# Watch tower
	var t := c + Vector3(2, 0, 2)
	_box(t + Vector3(0, 2.5, 0), Vector3(4.5, 5.0, 4.5), Color(0.66, 0.6, 0.5), true)
	_box(t + Vector3(0, 5.3, 0), Vector3(5.4, 0.6, 5.4), Color(0.5, 0.46, 0.4), true)
	_box(t + Vector3(-1.6, 3.2, 2.32), Vector3(0.7, 1.4, 0.12), Color(0.2, 0.22, 0.3), false)
	_box(t + Vector3(-1.0, 6.6, -1.0), Vector3(0.35, 2.6, 0.35), Color(0.9, 0.5, 0.3), false)
	_box(t + Vector3(-1.0, 7.5, -1.0), Vector3(1.4, 0.8, 0.1), Color(0.98, 0.72, 0.22), false, 0.6)
	_add_crate(c + Vector3(3, 0, 4.5), 1.2)
	_add_crate(c + Vector3(4.4, 0, 4.2), 0.9)
	_loot_point(c + Vector3(2, 0.2, 0.5), true, 1)
	_loot_point(c + Vector3(-3, 0.2, 2.8), false, 0)
	_loot_point(c + Vector3(6.5, 0.2, -3.2), false, 0)


func _build_settlement() -> void:
	var c := Vector3(-66, 0, -2)
	var hut_cols := [Color(0.78, 0.62, 0.42), Color(0.86, 0.72, 0.5), Color(0.66, 0.7, 0.46)]
	var roof_cols := [Color(0.3, 0.66, 0.5), Color(0.92, 0.56, 0.28), Color(0.55, 0.45, 0.78)]
	for i in 3:
		_house(c + Vector3(-8 + i * 8, 0, -4 + (i % 2) * 8), 5.8, 5.6, hut_cols[i], roof_cols[i], i % 4, 1, 2.8)
	# Campfire
	var fire := c + Vector3(0, 0, 3)
	for i in 6:
		var angle := TAU * float(i) / 6.0
		_cylinder(fire + Vector3(cos(angle) * 0.9, 0.2, sin(angle) * 0.9), 0.22, 0.4, Color(0.5, 0.5, 0.52), false, 0.16, 0.0, 6)
	_cylinder(fire + Vector3(0, 0.55, 0), 0.32, 0.9, Color(1.0, 0.58, 0.2), false, 0.02, 0.0, 6, true)
	_loot_point(fire + Vector3(2.2, 0.2, 1.6), false, 0)
	_loot_point(c + Vector3(-2.5, 0.2, 9), false, 0)


func _build_sky_dock() -> void:
	var c := Vector3(48, 0, -62)
	var hull := Color(0.86, 0.6, 0.32)
	var trim := Color(0.95, 0.86, 0.62)
	# Crashed airship: tilted hull, fins, cargo crates
	var hull_node := _box(c + Vector3(0, 3.0, 0), Vector3(12.0, 3.0, 4.4), hull, true, 0.4)
	hull_node.rotation_degrees.z = 14.0
	_box(c + Vector3(-6.8, 3.9, 0.9), Vector3(3.4, 0.4, 5.4), trim, false, 0.4)
	_box(c + Vector3(7.2, 2.0, -1.0), Vector3(3.2, 0.4, 4.6), trim, false, 0.4)
	_box(c + Vector3(0, 1.4, 2.8), Vector3(7.0, 2.6, 0.6), Color(0.5, 0.32, 0.2), true, 0.4)
	for i in 4:
		_add_crate(c + Vector3(rng.randf_range(-7, 7), 0.0, rng.randf_range(4, 9)), rng.randf_range(0.9, 1.4))
	# Small shack
	_house(c + Vector3(-12, 0, 6), 6.0, 5.5, Color(0.92, 0.86, 0.74), Color(0.95, 0.72, 0.22), 1, 1, 2.8)
	_loot_point(c + Vector3(0, 0.2, 5.2), true, 1)
	_loot_point(c + Vector3(4.2, 0.2, 5.4), true, 1)
	_loot_point(c + Vector3(-3.8, 0.2, 5.0), true, 1)
	_loot_point(c + Vector3(8.5, 0.2, -3.5), false, 0)


func _build_hidden_grove() -> void:
	var c := Vector3(-20, 0, 74)
	for i in 8:
		var angle := TAU * float(i) / 8.0
		_cylinder(c + Vector3(cos(angle) * 5.2, 0.5, sin(angle) * 5.2), 0.55, 1.0, Color(0.6, 0.62, 0.64), true, 0.4, 0.0, 6)
	_add_tree_pos(c + Vector3(0, 0, 0), 1.9)
	_add_crate(c + Vector3(0, 0, 0.5), 1.5)
	_loot_point(c + Vector3(-2.4, 0.2, 1.8), true, 1)
	_loot_point(c + Vector3(2.4, 0.2, -1.6), true, 1)
	_loot_point(c + Vector3(0.4, 0.2, 3.0), true, 1)


func _build_driftwood_bay() -> void:
	var c := Vector3(90, 0, -40)
	var wood := Color(0.62, 0.45, 0.28)
	var sand := Color(0.94, 0.88, 0.68)
	# Shipwreck hull pieces
	_box(c + Vector3(-6, 1.6, 0), Vector3(14.0, 3.2, 4.8), wood, true, 0.25)
	_box(c + Vector3(-6, 3.4, -1.2), Vector3(10.0, 1.2, 3.6), wood.darkened(0.15), true, 0.25)
	_box(c + Vector3(5, 0.5, 2), Vector3(5.0, 1.0, 3.0), wood.lightened(0.1), true, -0.3)
	# Broken mast and torn sail
	_cylinder(c + Vector3(-10, 3.2, -2), 0.28, 4.8, wood.darkened(0.15), true, 0.18, 0.0, 6)
	_box(c + Vector3(-10, 4.6, -2.4), Vector3(0.1, 2.4, 2.2), Color(0.9, 0.86, 0.74), false, 0.2)
	# Scattered planks
	for i in 6:
		_box(c + Vector3(rng.randf_range(-12, 8), 0.12, rng.randf_range(-8, 10)), Vector3(rng.randf_range(2.5, 4.0), 0.14, 0.6), wood.lightened(rng.randf_range(-0.1, 0.1)), false, rng.randf_range(0, PI))
	# Treasure crates
	for i in 5:
		_add_crate(c + Vector3(rng.randf_range(-8, 8), 0, rng.randf_range(-6, 8)), rng.randf_range(1.0, 1.4))
	# Sand dunes
	for i in 3:
		var dp := c + Vector3(rng.randf_range(-14, 14), 0, rng.randf_range(8, 16))
		_cylinder(dp + Vector3(0, 0.6, 0), rng.randf_range(4.0, 7.0), 1.2, sand, false, 1.0, 0.0, 8)
	_loot_point(c + Vector3(0, 0.2, 4.0), true, 1)
	_loot_point(c + Vector3(-8, 0.2, 2.0), true, 1)
	_loot_point(c + Vector3(6, 0.2, -4.0), false, 0)
	_loot_point(c + Vector3(-3, 0.2, -6.0), false, 0)


func _build_signal_station() -> void:
	var c := Vector3(-88, 0, 48)
	var metal := Color(0.72, 0.68, 0.62)
	var orange := Color(0.95, 0.56, 0.24)
	# Main tower
	_box(c + Vector3(0, 5.0, 0), Vector3(4.0, 10.0, 4.0), metal, true)
	_box(c + Vector3(0, 10.4, 0), Vector3(5.6, 0.8, 5.6), metal.darkened(0.1), true)
	# Antenna
	_cylinder(c + Vector3(0, 13.5, 0), 0.2, 5.0, orange, false, 0.08, 0.0, 6)
	_box(c + Vector3(0, 12.0, 0), Vector3(3.0, 0.2, 0.2), orange, false)
	_box(c + Vector3(0, 13.0, 0), Vector3(2.0, 0.2, 0.2), orange, false)
	# Radar dish
	var dish := _cylinder(c + Vector3(2.6, 11.8, 0.0), 1.4, 0.35, orange, false, 0.2, 0.0, 12, true)
	dish.rotation.z = 0.7
	dish.rotation.y = 0.5
	# Equipment shed
	_house(c + Vector3(8, 0, 3), 6.0, 5.0, Color(0.88, 0.84, 0.76), orange, 0, 1, 2.6)
	# Generator boxes
	for i in 3:
		_box(c + Vector3(-6 + i * 3, 0.7, 6), Vector3(2.0, 1.4, 1.6), Color(0.4, 0.5, 0.42), true)
	_add_crate(c + Vector3(3, 0, -4), 1.2)
	_add_crate(c + Vector3(-4, 0, -3), 1.1)
	_loot_point(c + Vector3(0, 0.2, 4.0), true, 1)
	_loot_point(c + Vector3(7, 0.2, 0), false, 0)
	_loot_point(c + Vector3(-5, 0.2, 5), false, 0)


func _build_crystal_cavern() -> void:
	var c := Vector3(78, 0, 68)
	var rock := Color(0.46, 0.5, 0.56)
	var crystal := Color(0.52, 0.82, 0.95)
	# Rock formation — hollow ring of boulders
	for i in 8:
		var angle := TAU * float(i) / 8.0 + 0.2
		var dist := rng.randf_range(8.0, 12.0)
		var h := rng.randf_range(3.0, 6.0)
		_box(c + Vector3(cos(angle) * dist, h * 0.5, sin(angle) * dist), Vector3(rng.randf_range(3.0, 5.0), h, rng.randf_range(3.0, 5.0)), rock, true, rng.randf_range(0, PI * 0.3))
	# Crystal spires inside
	for i in 5:
		var angle := TAU * float(i) / 5.0
		var dist := rng.randf_range(2.0, 5.0)
		var h := rng.randf_range(2.5, 5.0)
		_cylinder(c + Vector3(cos(angle) * dist, h * 0.5, sin(angle) * dist), 0.5, h, crystal.lightened(rng.randf_range(-0.1, 0.1)), false, 0.05, 0.0, 5, true)
	# Central treasure
	_add_crate(c + Vector3(0, 0, 0), 1.5)
	_add_crate(c + Vector3(1.5, 0, 1.2), 1.1)
	_loot_point(c + Vector3(-1, 0.2, 1), true, 1)
	_loot_point(c + Vector3(2, 0.2, -1.5), true, 1)
	_loot_point(c + Vector3(-3, 0.2, -2), true, 1)
	_loot_point(c + Vector3(5, 0.2, 4), false, 0)
	# Trees around the outside
	for i in 12:
		var angle := rng.randf_range(0, TAU)
		var dist := rng.randf_range(14.0, 20.0)
		_add_tree_pos(c + Vector3(cos(angle) * dist, 0, sin(angle) * dist), rng.randf_range(0.9, 1.4))


func _build_storm_spire() -> void:
	var c := Vector3(-52, 0, -82)
	var dark_stone := Color(0.36, 0.32, 0.42)
	var purple := Color(0.68, 0.32, 1.0)
	# Ruined spire tower
	_cylinder(c + Vector3(0, 8.0, 0), 3.8, 16.0, dark_stone, true, 1.4, 0.0, 7)
	_cylinder(c + Vector3(0, 17.0, 0), 2.0, 3.0, purple, false, 0.1, 0.0, 6, true)
	# Spiral stone steps around the spire
	for i in 8:
		var ang := float(i) * 0.6
		_box(c + Vector3(cos(ang) * 5.0, 1.2 + i * 0.9, sin(ang) * 5.0), Vector3(2.0, 0.22, 0.8), dark_stone.lightened(0.12), false, -ang)
	# Broken ring wall
	for i in 5:
		var angle := TAU * float(i) / 5.0 + 0.5
		var dist := 8.0
		var h := rng.randf_range(2.0, 4.5)
		_box(c + Vector3(cos(angle) * dist, h * 0.5, sin(angle) * dist), Vector3(3.0, h, 1.2), dark_stone.lightened(0.08), true, angle)
	# Fallen columns
	_box(c + Vector3(5, 0.5, -3), Vector3(6.0, 0.9, 1.0), dark_stone, true, 0.6)
	_box(c + Vector3(-6, 0.5, 2), Vector3(5.0, 0.9, 1.0), dark_stone, true, -0.4)
	_add_crate(c + Vector3(1, 0, 3), 1.3)
	_loot_point(c + Vector3(0, 0.2, 5), true, 1)
	_loot_point(c + Vector3(-4, 0.2, -2), true, 1)
	_loot_point(c + Vector3(3, 0.2, -5), false, 0)


func _build_ranger_camp() -> void:
	var c := Vector3(-88, 0, -60)
	var canvas := Color(0.9, 0.82, 0.62)
	var wood := Color(0.48, 0.33, 0.2)
	var stone := Color(0.56, 0.58, 0.62)
	for i in 3:
		var ang := TAU * float(i) / 3.0 + 0.4
		var tp := c + Vector3(cos(ang) * 5.6, 0, sin(ang) * 5.6)
		_box(tp + Vector3(0, 0.2, 0), Vector3(4.4, 0.12, 4.8), canvas.darkened(0.05), false, ang + 0.5)
		_prism(tp + Vector3(0, 1.15, 0), Vector3(4.2, 2.3, 4.8), canvas.darkened(float(i) * 0.07), ang + 0.5)
		_box(tp + Vector3(0, 2.45, 0), Vector3(0.12, 0.4, 0.12), wood, false)
	for i in 12:
		var a := TAU * float(i) / 12.0 + 0.25
		if i % 4 == 0:
			continue
		var pp := c + Vector3(cos(a) * 9.2, 0, sin(a) * 9.2)
		_cylinder(pp + Vector3(0, 1.1, 0), 0.32, 2.2, wood, true, 0.24, 0.0, 6)
	var tw := c + Vector3(6.2, 0, -6.8)
	for sx in [-0.8, 0.8]:
		for sz in [-0.8, 0.8]:
			_box(tw + Vector3(sx, 1.5, sz), Vector3(0.16, 3.0, 0.16), wood, true)
	_box(tw + Vector3(0, 3.1, 0), Vector3(2.2, 0.18, 2.2), wood.lightened(0.1), true)
	_prism(tw + Vector3(0, 4.2, 0), Vector3(2.8, 1.8, 2.8), Color(0.86, 0.34, 0.26), 0.0)
	var fire := c + Vector3(-1.5, 0, 2.5)
	for i in 6:
		var fa := TAU * float(i) / 6.0
		_cylinder(fire + Vector3(cos(fa) * 0.9, 0.16, sin(fa) * 0.9), 0.2, 0.32, stone, false, 0.16, 0.0, 6)
	_cylinder(fire + Vector3(0, 0.5, 0), 0.34, 0.85, Color(1.0, 0.56, 0.2), false, 0.02, 0.0, 6, true)
	_add_crate(c + Vector3(2.6, 0, -2.2), 1.2)
	_add_crate(c + Vector3(3.7, 0, -1.6), 0.9)
	var camp_crate = CRATE_SCRIPT.new()
	camp_crate.position = c + Vector3(-0.4, 0.0, -3.4)
	add_child(camp_crate)
	_loot_crates.append(camp_crate)
	_dynamic_roots.append(camp_crate)
	_loot_point(c + Vector3(2.2, 0.2, -2.6), true, 1)
	_loot_point(c + Vector3(-3.6, 0.2, 4.2), true, 1)
	_loot_point(c + Vector3(4.8, 0.2, 4.0), false, 0)
	_bench(c + Vector3(-3.2, 0, 3.8), 0.8)
	_add_banner(tw + Vector3(0, 2.5, 1.1), 0.6, 1.2, Color(0.95, 0.72, 0.24), 0.4, true)


func _build_bluff() -> void:
	var c := Vector3(30, 0, -96)
	var wood := Color(0.52, 0.36, 0.22)
	var canvas := Color(0.94, 0.88, 0.72)
	_house(c + Vector3(-3, 0, 2), 6.6, 5.8, Color(0.92, 0.88, 0.78), Color(0.55, 0.68, 0.95), 0, 2, 2.9)
	var tower := c + Vector3(5.5, 0, -3.0)
	for sx in [-1.2, 1.2]:
		for sz in [-1.2, 1.2]:
			_box(tower + Vector3(sx, 2.0, sz), Vector3(0.22, 4.0, 0.22), wood, true)
	_box(tower + Vector3(0, 4.1, 0), Vector3(3.4, 0.22, 3.4), wood.lightened(0.1), true)
	_box(tower + Vector3(0, 4.75, 1.65), Vector3(3.2, 0.5, 0.12), canvas, false)
	_add_banner(tower + Vector3(0, 5.4, 0), 0.9, 0.6, Color(1.0, 0.76, 0.24), 0.3, true)
	var flag_cols: Array[Color] = [Color(0.9, 0.32, 0.28), Color(0.3, 0.7, 0.92), Color(0.96, 0.76, 0.24)]
	for i in 3:
		var a := TAU * float(i) / 3.0 + 0.5
		var fp := c + Vector3(cos(a) * 8.0, 0, sin(a) * 8.0)
		_box(fp + Vector3(0, 1.8, 0), Vector3(0.12, 3.6, 0.12), wood, false)
		_add_banner(fp + Vector3(0.42, 3.25, 0), 0.75, 0.45, flag_cols[i], float(i), false)
	for i in 2:
		_add_crate(c + Vector3(-6.0 + float(i) * 1.5, 0, -4.0), 1.1)
	_box(c + Vector3(0, 0.8, -7.2), Vector3(7.0, 1.6, 0.5), Color(0.68, 0.58, 0.44), true, 0.1)
	_loot_point(c + Vector3(1.4, 0.2, 1.2), true, 1)
	_loot_point(c + Vector3(-5.0, 0.2, 4.4), false, 0)
	_loot_point(c + Vector3(5.4, 0.2, -1.0), false, 0)
	theme_prop_count += 6


func _build_quarry() -> void:
	var c := Vector3(108, 0, 16)
	var stone := Color(0.66, 0.68, 0.72)
	var stone_dark := Color(0.5, 0.52, 0.56)
	var rust := Color(0.82, 0.5, 0.28)
	_box(c + Vector3(-7.0, 1.2, 0.0), Vector3(1.6, 2.4, 11.0), stone_dark, true, 0.08)
	_box(c + Vector3(4.0, 1.6, -6.8), Vector3(12.0, 3.2, 1.6), stone, true, -0.06)
	_box(c + Vector3(6.8, 0.8, 4.0), Vector3(1.4, 1.6, 8.0), stone_dark, true, 0.04)
	for row in 2:
		for col in 3:
			var bx := c + Vector3(-3.0 + float(col) * 1.5, 0.45 + float(row) * 0.9, 4.4 - float(col) * 0.8 - float(row) * 0.4)
			_box(bx, Vector3(1.3, 0.85, 1.0), stone.lightened(float((row + col) % 3) * 0.05), true, float(col) * 0.25)
	var crane := c + Vector3(-1.5, 0, -2.0)
	_box(crane + Vector3(0, 3.0, 0), Vector3(0.45, 6.0, 0.45), rust, true)
	_box(crane + Vector3(3.4, 5.8, 0), Vector3(7.0, 0.32, 0.32), rust, false, 0.0)
	_box(crane + Vector3(6.4, 4.3, 0), Vector3(0.08, 3.0, 0.08), Color(0.3, 0.3, 0.32), false)
	_box(crane + Vector3(6.4, 2.8, 0), Vector3(1.0, 0.8, 1.0), stone, true)
	_house(c + Vector3(0.0, 0, 8.0), 5.6, 5.2, Color(0.86, 0.82, 0.72), rust, 2, 1, 2.6)
	_add_crate(c + Vector3(-4.0, 0, 3.0), 1.2)
	_add_crate(c + Vector3(-5.2, 0, 2.2), 0.9)
	_loot_point(c + Vector3(2.0, 0.2, 6.0), true, 1)
	_loot_point(c + Vector3(-2.0, 0.2, 8.2), false, 0)
	_loot_point(c + Vector3(6.0, 0.2, 1.0), false, 0)
	theme_prop_count += 7


func _build_orchard() -> void:
	var c := Vector3(2, 0, 100)
	var trunk := Color(0.48, 0.34, 0.22)
	var leaf := Color(0.24, 0.62, 0.32)
	var apple := Color(0.86, 0.26, 0.24)
	for row in 3:
		for col in 5:
			var tp := c + Vector3(-8.0 + float(col) * 4.0, 0, -5.0 + float(row) * 4.2)
			if Vector2(tp.x - c.x, tp.z - c.z).length() < 5.5:
				continue
			_cylinder(tp + Vector3(0, 1.1, 0), 0.24, 2.2, trunk, false, 0.18, 0.0, 6)
			_cylinder(tp + Vector3(0, 2.6, 0), 1.35, 1.8, leaf, false, 0.75, 0.0, 8)
			for j in 3:
				var a := TAU * float(j) / 3.0 + float(row + col) * 0.7
				var ap := tp + Vector3(cos(a) * 1.0, 2.35 + float(j % 2) * 0.45, sin(a) * 1.0)
				_cylinder(ap, 0.16, 0.16, apple, false, 0.16, 0.0, 6)
			theme_prop_count += 3
	_house(c, 6.4, 5.4, Color(0.95, 0.9, 0.78), Color(0.9, 0.44, 0.34), 1, 2, 2.8)
	for i in 6:
		var fx := c.x - 10.0 + float(i) * 4.0
		_box(Vector3(fx, 0.62, c.z + 8.4), Vector3(0.16, 1.24, 0.16), trunk, false)
		if i < 5:
			_box(Vector3(fx + 2.0, 0.82, c.z + 8.4), Vector3(3.9, 0.14, 0.1), trunk.lightened(0.12), false)
	for i in 4:
		var bx := c + Vector3(-6.0 + float(i) * 2.2, 0.35, 6.2 - float(i % 2) * 1.2)
		_box(bx, Vector3(1.1, 0.7, 1.0), trunk.lightened(0.18), true, float(i) * 0.2)
		_box(bx + Vector3(0, 0.42, 0), Vector3(0.9, 0.18, 0.8), apple, false, 0.0)
	_add_crate(c + Vector3(-3.0, 0, 4.0), 1.1)
	_add_crate(c + Vector3(5.4, 0, 4.8), 0.9)
	_loot_point(c + Vector3(2.4, 0.2, 6.0), true, 1)
	_loot_point(c + Vector3(-2.4, 0.2, 5.0), false, 0)
	_loot_point(c + Vector3(6.0, 0.2, 1.4), false, 0)
	theme_prop_count += 5


func _build_world_props() -> void:
	# Barricade cover across open ground so rotations have waist-high cover.
	var placed := 0
	for attempt in 140:
		if placed >= 22:
			break
		var angle := rng.randf_range(0.0, TAU)
		var dist := rng.randf_range(22.0, 120.0)
		var p2 := Vector2(cos(angle) * dist, sin(angle) * dist)
		if p2.distance_to(LAKE_CENTER) < LAKE_RADIUS + 4.0:
			continue
		if p2.distance_to(Vector2(0, -70)) < 26.0:
			continue
		if is_on_hill(p2.x, p2.y, 1.5):
			continue
		if _dist_to_poi(p2) < 9.0 or _near_any_poi_building(p2, 2.5):
			continue
		var yaw := rng.randf_range(0.0, PI)
		var base := Vector3(p2.x, 0.0, p2.y)
		_box(base + Vector3(0, 0.55, 0), Vector3(3.1, 1.1, 0.55), Color(0.56, 0.48, 0.36), true, yaw)
		_box(base + Vector3(0, 1.18, 0), Vector3(2.3, 0.26, 0.5), Color(0.68, 0.58, 0.44), false, yaw)
		placed += 1
		if rng.randf() < 0.35:
			var loot_pos := base + Vector3(cos(yaw + PI * 0.5) * 1.6, 0.2, sin(yaw + PI * 0.5) * 1.6)
			if loot_pos.x * loot_pos.x + loot_pos.z * loot_pos.z < 128.0 * 128.0:
				_loot_point(loot_pos, false, 0)
	# Hay bales around the farm fields.
	for i in 8:
		var hp2 := Vector2(36 + rng.randf_range(-24, 24), -32 + rng.randf_range(-22, 22))
		if _near_any_poi_building(hp2, 2.0):
			continue
		if hp2.distance_to(LAKE_CENTER) < LAKE_RADIUS + 3.0:
			continue
		if hp2.length() > 128.0 or is_on_hill(hp2.x, hp2.y, 1.5):
			continue
		_cylinder(Vector3(hp2.x, 0.7, hp2.y), 0.75, 0.14, Color(0.92, 0.78, 0.42), true, 0.75, rng.randf_range(0, PI), 10)


func _build_lake_bridge() -> void:
	var wood := Color(0.58, 0.4, 0.24)
	var rail := Color(0.46, 0.3, 0.18)
	for i in 11:
		var z := 44.8 + float(i) * 0.84
		_box(Vector3(0.0, 0.075, z), Vector3(2.5, 0.1, 0.72), wood.lightened(float(i % 2) * 0.06), false)
	for side in [-1.0, 1.0]:
		_box(Vector3(side * 1.28, 0.55, 49.0), Vector3(0.12, 0.12, 8.8), rail, false)
		for i in 5:
			var pz := 44.9 + float(i) * 1.95
			_box(Vector3(side * 1.28, 0.52, pz), Vector3(0.16, 1.0, 0.16), rail, true)
		_box(Vector3(side * 0.66, 0.03, 47.0), Vector3(0.16, 0.1, 0.16), rail, false)
	_box(Vector3(0.0, 0.1, 43.8), Vector3(2.9, 0.12, 1.2), Color(0.72, 0.62, 0.5), false)
	theme_prop_count += 14


func _theme_spot(base: Vector2, offsets: Array, margin: float = 2.0) -> Vector2:
	for off in offsets:
		var p: Vector2 = base + off
		if p.length() > 130.0:
			continue
		if p.distance_to(LAKE_CENTER) < LAKE_RADIUS + 1.5:
			continue
		if p.distance_to(Vector2(0, -70)) < 20.0:
			continue
		if is_on_hill(p.x, p.y, 1.5):
			continue
		if _near_any_poi_building(p, margin):
			continue
		return p
	return base


func _poi_base(poi_name: String) -> Vector2:
	for def in POI_DEFS:
		if str(def["name"]) == poi_name:
			return def["pos"]
	return Vector2.ZERO


func _build_poi_themes() -> void:
	var offsets := [Vector2(6, 6), Vector2(-6, 6), Vector2(6, -6), Vector2(-6, -6), Vector2(9, 0), Vector2(-9, 0), Vector2(0, 9), Vector2(0, -9), Vector2(11, 11), Vector2(-11, 11), Vector2(11, -11), Vector2(-11, -11)]
	# Sunny Side: striped market stalls
	var town_base := _poi_base("Sunny Side")
	for i in 3:
		var p := _theme_spot(town_base, offsets.slice(i * 3, i * 3 + 3), 2.4)
		var pos := Vector3(p.x, 0.0, p.y)
		var cloth := Color(0.95, 0.45, 0.35) if i % 2 == 0 else Color(0.3, 0.7, 0.75)
		for sx in [-1.1, 1.1]:
			for sz in [-0.7, 0.7]:
				_box(pos + Vector3(sx, 1.1, sz), Vector3(0.12, 2.2, 0.12), Color(0.45, 0.32, 0.2), false)
		_box(pos + Vector3(0, 2.25, 0), Vector3(2.7, 0.14, 1.8), cloth, false)
		_box(pos + Vector3(0, 0.95, 0), Vector3(2.2, 0.1, 1.2), Color(0.62, 0.45, 0.28), false)
		_add_crate(pos + Vector3(1.4, 0, 0.6), 0.7)
		_loot_point(pos + Vector3(-0.4, 0.2, 0.3), false, 0)
		theme_prop_count += 4
	# Bolt Works: storage tanks and pipes
	var bolt_base := _poi_base("Bolt Works")
	for i in 2:
		var p := _theme_spot(bolt_base, offsets.slice((i + 3) * 3, (i + 3) * 3 + 3), 2.6)
		var pos := Vector3(p.x, 0.0, p.y)
		_cylinder(pos + Vector3(0, 2.4, 0), 1.6, 4.8, Color(0.62, 0.68, 0.74), true, 1.45, 0.0, 10)
		_cylinder(pos + Vector3(0, 4.95, 0), 1.55, 0.2, Color(0.9, 0.72, 0.25), false, 1.3, 0.0, 10)
		_cylinder(pos + Vector3(0, 2.4, 0), 1.65, 0.34, Color(0.3, 0.34, 0.4), false, 1.65, 0.0, 10)
		_box(pos + Vector3(2.2, 0.55, 0), Vector3(1.8, 0.34, 0.34), Color(0.36, 0.4, 0.48), false)
		theme_prop_count += 4
	# Cluck Farm: coops and fences
	var farm_base := _poi_base("Cluck Farm")
	for i in 2:
		var p := _theme_spot(farm_base, offsets.slice((i + 5) * 3, (i + 5) * 3 + 3), 2.2)
		var pos := Vector3(p.x, 0.0, p.y)
		_box(pos + Vector3(0, 1.15, 0), Vector3(2.4, 1.8, 2.0), Color(0.86, 0.72, 0.5), true)
		_prism(pos + Vector3(0, 2.35, 0), Vector3(2.8, 1.0, 2.4), Color(0.78, 0.3, 0.26), 0.0)
		_box(pos + Vector3(0.6, 1.1, 1.0), Vector3(0.6, 0.5, 0.08), Color(0.22, 0.2, 0.18), false)
		theme_prop_count += 3
	for i in 5:
		var fp := _theme_spot(farm_base, [Vector2(13 + i * 2.2, 7), Vector2(-13 - i * 2.2, -7), Vector2(7, -13 - i * 2.2), Vector2(-7, 13 + i * 2.2)], 1.4)
		_box(Vector3(fp.x, 0.65, fp.y), Vector3(0.14, 1.3, 0.14), Color(0.55, 0.4, 0.24), false)
		_box(Vector3(fp.x + 1.0, 0.82, fp.y), Vector3(2.1, 0.12, 0.1), Color(0.72, 0.58, 0.38), false)
		theme_prop_count += 2
	# Pinewood: log piles and trail signs
	var pine_base := _poi_base("Pinewood")
	for i in 3:
		var p := _theme_spot(pine_base, [Vector2(8 + i * 3, -10), Vector2(-10, 8 + i * 3), Vector2(10 + i * 3, 10)], 2.2)
		var pos := Vector3(p.x, 0.35, p.y)
		for j in 3:
			for k in 2 - (j % 2):
				_cylinder(pos + Vector3(j * 0.55, 0, k * 0.55), 0.28, 1.6, Color(0.48, 0.33, 0.2), false, 0.28, PI * 0.5, 8)
		_box(Vector3(p.x, 1.3, p.y + 1.1), Vector3(0.12, 2.2, 0.12), Color(0.45, 0.32, 0.2), false)
		_box(Vector3(p.x + 0.4, 2.1, p.y + 1.1), Vector3(0.9, 0.5, 0.1), Color(0.86, 0.72, 0.4), false)
		theme_prop_count += 4
	# Mossy Hollow: stone well and arch
	var moss_base := _poi_base("Mossy Hollow")
	var well_spot := _theme_spot(moss_base, [Vector2(6, 6), Vector2(-7, 7)], 2.2)
	var well_pos := Vector3(well_spot.x, 0.0, well_spot.y)
	_cylinder(well_pos + Vector3(0, 0.55, 0), 1.25, 1.1, Color(0.56, 0.58, 0.62), true, 1.1, 0.0, 10)
	_cylinder(well_pos + Vector3(0, 1.12, 0), 0.95, 0.08, Color(0.24, 0.5, 0.7), false, 0.95, 0.0, 10)
	_box(well_pos + Vector3(0, 2.1, 0), Vector3(2.4, 0.14, 0.14), Color(0.48, 0.33, 0.2), false)
	for sx in [-1.05, 1.05]:
		_box(well_pos + Vector3(sx, 1.3, 0), Vector3(0.14, 2.2, 0.14), Color(0.48, 0.33, 0.2), false)
	theme_prop_count += 5
	# Driftwood Bay: fishing pier and boats
	var bay_base := _poi_base("Driftwood Bay")
	var bay_dir := bay_base.normalized()
	var pier_base := bay_base + bay_dir * 8.0
	for i in 9:
		var pp: Vector2 = pier_base + bay_dir * float(i) * 1.15
		if pp.length() > 132.0:
			break
		_box(Vector3(pp.x, 0.16, pp.y), Vector3(2.8, 0.12, 1.05), Color(0.58, 0.42, 0.26), false)
		if i % 3 == 0:
			for side in [-1.35, 1.35]:
				var side_v: Vector2 = Vector2(-bay_dir.y, bay_dir.x) * float(side)
				var post: Vector2 = pp + side_v
				_box(Vector3(post.x, 0.65, post.y), Vector3(0.16, 1.3, 0.16), Color(0.42, 0.3, 0.18), true)
		theme_prop_count += 1
	for i in 2:
		var bp := pier_base + bay_dir * (float(i + 4) * 1.15) + Vector2(-bay_dir.y, bay_dir.x) * (3.2 if i == 0 else -3.2)
		if bp.length() < 133.0:
			var boat := _prism(Vector3(bp.x, 0.2, bp.y), Vector3(1.1, 0.5, 2.6), Color(0.78, 0.36, 0.26), bay_dir.angle())
			_box(Vector3(bp.x, 0.42, bp.y), Vector3(0.9, 0.3, 1.8), Color(0.64, 0.48, 0.3), false, bay_dir.angle())
			theme_prop_count += 2
	# Signal Station: radar dish and bunker
	var sig_base := _poi_base("Signal Station")
	var sig_spot := _theme_spot(sig_base, [Vector2(7, 6), Vector2(-7, -6)], 2.2)
	if sig_spot != Vector2.ZERO:
		var spos := Vector3(sig_spot.x, 0.0, sig_spot.y)
		_cylinder(spos + Vector3(0, 2.2, 0), 0.22, 4.4, Color(0.5, 0.54, 0.58), true, 0.18, 0.0, 8)
		var dish := _cylinder(spos + Vector3(0.25, 4.55, 0), 1.25, 0.2, Color(0.86, 0.88, 0.9), false, 0.85, PI * 0.32, 12, true)
		dish.rotation_degrees = Vector3(-35.0, 0.0, 22.0)
		_box(spos + Vector3(2.5, 0.8, 1.4), Vector3(3.0, 1.6, 2.4), Color(0.42, 0.46, 0.44), true)
		_loot_point(spos + Vector3(2.4, 0.2, 2.8), false, 0)
		theme_prop_count += 4
	# Crystal Cavern: glowing crystal clusters
	var cave_base := _poi_base("Crystal Cavern")
	var crystal_cols: Array[Color] = [Color(0.5, 0.82, 0.98), Color(0.74, 0.55, 0.98), Color(0.42, 0.9, 0.76), Color(0.95, 0.62, 0.88)]
	for i in 4:
		var p := _theme_spot(cave_base, [Vector2(8 + i, 4), Vector2(4, -8 - i), Vector2(-6 - i, 7), Vector2(-8, 3 + i)], 2.0)
		var pos := Vector3(p.x, 0.0, p.y)
		var ccol: Color = crystal_cols[i]
		for j in 3:
			var h := 0.8 + float(j) * 0.45
			_prism(pos + Vector3(float(j - 1) * 0.45, h * 0.5, float(j % 2) * 0.4), Vector3(0.32, h, 0.32), ccol, float(j) * 0.7)
		theme_prop_count += 3
	# Storm Spire: braziers and lightning rod
	var spire_base := _poi_base("Storm Spire")
	var spire_pos := Vector3(spire_base.x, 0.0, spire_base.y)
	for i in 4:
		var a := TAU * float(i) / 4.0 + 0.4
		var bp := spire_base + Vector2(cos(a), sin(a)) * 7.5
		if bp.length() > 130.0 or _near_any_poi_building(bp, 1.5):
			continue
		var pos := Vector3(bp.x, 0.0, bp.y)
		_cylinder(pos + Vector3(0, 0.55, 0), 0.55, 1.1, Color(0.4, 0.42, 0.46), true, 0.45, 0.0, 8)
		_cylinder(pos + Vector3(0, 1.2, 0), 0.32, 0.4, Color(0.8, 0.45, 1.0), false, 0.05, 0.0, 8, true)
		theme_prop_count += 2
	# Old Watch: broken standing stones
	var watch_base := _poi_base("Old Watch")
	for i in 4:
		var a := TAU * float(i) / 4.0 + 0.2
		var p := watch_base + Vector2(cos(a), sin(a)) * 7.2
		if p.distance_to(watch_base) < 4.0 or _near_any_poi_building(p, 1.2) or p.length() > 132.0:
			continue
		var h := 1.6 + float(i % 2) * 0.7
		_box(Vector3(p.x, h * 0.5, p.y), Vector3(0.8, h, 0.55), Color(0.6, 0.6, 0.62), true, a)
		theme_prop_count += 1
	# Hidden Grove: standing stone ring and shrine arch
	var grove_base := _poi_base("Hidden Grove")
	for i in 6:
		var a := TAU * float(i) / 6.0 + 0.3
		var p := grove_base + Vector2(cos(a), sin(a)) * 6.0
		if p.distance_to(LAKE_CENTER) < LAKE_RADIUS + 1.5 or p.length() > 132.0:
			continue
		_box(Vector3(p.x, 0.9, p.y), Vector3(0.65, 1.8, 0.5), Color(0.58, 0.62, 0.58), true, a)
		theme_prop_count += 1


func _hill_profile(t: float) -> float:
	return 0.5 * (1.0 + cos(PI * clampf(t, 0.0, 1.0)))


func terrain_height_at(x: float, z: float) -> float:
	var best := 0.0
	for hill in HILL_DEFS:
		var center: Vector2 = hill["pos"]
		var radius: float = float(hill["radius"])
		var d: float = Vector2(x, z).distance_to(center)
		if d < radius:
			best = maxf(best, float(hill["height"]) * _hill_profile(d / radius))
	return best


func is_on_hill(x: float, z: float, margin: float = 0.0) -> bool:
	for hill in HILL_DEFS:
		if Vector2(x, z).distance_to(hill["pos"]) < float(hill["radius"]) + margin:
			return true
	return false


func get_hills() -> Array:
	return HILL_DEFS


func get_lake_center() -> Vector2:
	return LAKE_CENTER


func get_lake_radius() -> float:
	return LAKE_RADIUS


func coast_radius_at(angle: float) -> float:
	return PLAY_RADIUS * (1.0 + sin(angle * 3.0 + 0.7) * 0.035 + sin(angle * 5.0 + 1.9) * 0.025)


func get_coast_outline(segments: int = 96) -> PackedVector2Array:
	var pts: PackedVector2Array = PackedVector2Array()
	for i in segments:
		var angle := TAU * float(i) / float(segments)
		pts.append(Vector2(cos(angle), sin(angle)) * coast_radius_at(angle))
	return pts


func _hill_normal(p: Vector3, radius: float, height: float) -> Vector3:
	var d := Vector2(p.x, p.z).length()
	if d < 0.001:
		return Vector3.UP
	var t := clampf(d / radius, 0.0, 1.0)
	var slope := height * 0.5 * PI / radius * sin(PI * t)
	var radial := Vector2(p.x, p.z) / d
	return Vector3(-radial.x * slope, 1.0, -radial.y * slope).normalized()


func _add_hill_tri(st: SurfaceTool, faces: Array, a: Vector3, b: Vector3, c: Vector3, radius: float, height: float, col: Color) -> void:
	for vertex in [a, b, c]:
		st.set_normal(_hill_normal(vertex, radius, height))
		st.set_color(col)
		st.add_vertex(vertex)
		faces.append(vertex)


func _build_hills() -> void:
	for hill in HILL_DEFS:
		var center: Vector2 = hill["pos"]
		var radius: float = float(hill["radius"])
		var height: float = float(hill["height"])
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var cols := 24
		var rings := [0.0, 0.22, 0.44, 0.64, 0.82, 1.0]
		var faces: Array = []
		var base_col := Color(0.4, 0.74, 0.4)
		var top_col := Color(0.58, 0.86, 0.48)
		for r in rings.size() - 1:
			var t0: float = float(rings[r])
			var t1: float = float(rings[r + 1])
			var y0: float = height * _hill_profile(t0)
			var y1: float = height * _hill_profile(t1)
			var col: Color = base_col.lerp(top_col, (t0 + t1) * 0.5).lightened(rng.randf_range(-0.02, 0.02))
			for s in cols:
				var s2 := (s + 1) % cols
				var a0 := TAU * float(s) / float(cols)
				var a1 := TAU * float(s2) / float(cols)
				var r0 := radius * t0
				var r1 := radius * t1
				var p00 := Vector3(cos(a0) * r0, y0, sin(a0) * r0)
				var p01 := Vector3(cos(a1) * r0, y0, sin(a1) * r0)
				var p10 := Vector3(cos(a0) * r1, y1, sin(a0) * r1)
				var p11 := Vector3(cos(a1) * r1, y1, sin(a1) * r1)
				if r == 0:
					_add_hill_tri(st, faces, p00, p10, p11, radius, height, col)
				else:
					_add_hill_tri(st, faces, p00, p10, p11, radius, height, col)
					_add_hill_tri(st, faces, p00, p11, p01, radius, height, col)
		var mesh := st.commit()
		var mat := StandardMaterial3D.new()
		mat.vertex_color_use_as_albedo = true
		mat.roughness = 0.95
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		var mi := MeshInstance3D.new()
		mi.name = "Hill"
		mi.mesh = mesh
		mi.material_override = mat
		var offset := Vector3(center.x, 0.0, center.y)
		mi.position = offset
		add_child(mi)
		var world_faces: PackedVector3Array = PackedVector3Array()
		var fi := 0
		while fi + 2 < faces.size():
			world_faces.append(faces[fi] + offset)
			world_faces.append(faces[fi + 1] + offset)
			world_faces.append(faces[fi + 2] + offset)
			fi += 3
		var shape := ConcavePolygonShape3D.new()
		shape.backface_collision = true
		shape.set_faces(world_faces)
		var cs := CollisionShape3D.new()
		cs.name = "HillCollider"
		cs.shape = shape
		_obstacles.add_child(cs)
		var summit := offset + Vector3(0, height, 0)
		_box(summit + Vector3(0, 1.6, 0), Vector3(0.14, 3.2, 0.14), Color(0.86, 0.82, 0.72), false)
		_add_banner(summit + Vector3(0.48, 2.95, 0.0), 0.85, 0.55, Color(1.0, 0.76, 0.24), float(center.x) * 0.1, true)
		_add_crate(summit + Vector3(-1.5, 0.0, 0.6), 1.0)
		_loot_point(summit + Vector3(1.3, 0.2, 1.2), true, 1)


func _build_scatter() -> void:
	# Scattered trees outside landmarks
	for i in 220:
		var angle := rng.randf_range(0, TAU)
		var dist := sqrt(rng.randf_range(0.05, 1.0)) * 128.0
		var p := Vector3(cos(angle) * dist, 0, sin(angle) * dist)
		if _dist_to_poi(Vector2(p.x, p.z)) < 6.0:
			continue
		if Vector2(p.x, p.z).distance_to(LAKE_CENTER) < LAKE_RADIUS + 2.0:
			continue
		if Vector2(p.x, p.z).distance_to(Vector2(0, -70)) < 20.0:
			continue
		if is_on_hill(p.x, p.z, 2.0):
			continue
		if _near_any_poi_building(Vector2(p.x, p.z), 2.0):
			continue
		_add_tree_pos(p, rng.randf_range(0.9, 1.5))
	# Open-world loot spots away from the landmarks
	var added := 0
	for i in 320:
		if added >= 110:
			break
		var la := rng.randf_range(0, TAU)
		var ld := sqrt(rng.randf_range(0.08, 1.0)) * 122.0
		var lp := Vector2(cos(la) * ld, sin(la) * ld)
		if lp.distance_to(LAKE_CENTER) < LAKE_RADIUS + 3.0 or _near_any_poi_building(lp, 2.0):
			continue
		if lp.distance_to(Vector2(0, -70)) < 24.0:
			continue
		var too_close := false
		for existing in loot_points:
			var ep: Vector3 = existing["pos"]
			if Vector2(ep.x, ep.z).distance_to(lp) < 4.0:
				too_close = true
				break
		if too_close:
			continue
		_loot_point(Vector3(lp.x, 0.2, lp.y), false, 0)
		added += 1
	# Rocks with collision
	for i in 42:
		var angle := rng.randf_range(0, TAU)
		var dist := rng.randf_range(12.0, 125.0)
		var p := Vector3(cos(angle) * dist, 0.45, sin(angle) * dist)
		if _dist_to_poi(Vector2(p.x, p.z)) < 7.0 or Vector2(p.x, p.z).distance_to(LAKE_CENTER) < LAKE_RADIUS + 2.0:
			continue
		if is_on_hill(p.x, p.z, 1.5):
			continue
		var s := rng.randf_range(0.9, 2.0)
		_box(p, Vector3(s * 1.4, s, s * 1.2), Color(0.6, 0.62, 0.64), true, rng.randf_range(0, PI))
	# Small crate clusters with loot
	var cluster_spots := [Vector3(-8, 0, -12), Vector3(14, 0, 46), Vector3(-20, 0, 20), Vector3(24, 0, -8)]
	for spot in cluster_spots:
		_add_crate(spot, 1.1)
		_add_crate(spot + Vector3(1.5, 0, 0.4), 0.9)
		_loot_point(spot + Vector3(0.4, 0.2, 1.8), false, 0)


func _build_ground_cover() -> void:
	# Bushes and flowers use two MultiMeshes so the extra detail stays cheap.
	var bushes: Array[Vector3] = []
	var bush_scales: Array[float] = []
	for i in 260:
		var angle := rng.randf_range(0, TAU)
		var dist := sqrt(rng.randf_range(0.03, 1.0)) * 126.0
		var p2 := Vector2(cos(angle) * dist, sin(angle) * dist)
		if p2.distance_to(LAKE_CENTER) < LAKE_RADIUS + 2.5 or p2.distance_to(Vector2(0, -70)) < 25.0:
			continue
		if is_on_hill(p2.x, p2.y, 1.0):
			continue
		if _near_any_poi_building(p2, 1.4):
			continue
		bushes.append(Vector3(p2.x, 0, p2.y))
		bush_scales.append(rng.randf_range(0.8, 1.65))
	if not bushes.is_empty():
		var bush_mesh := SphereMesh.new()
		bush_mesh.radius = 0.62
		bush_mesh.height = 0.8
		bush_mesh.radial_segments = 6
		bush_mesh.rings = 3
		var bush_mm := MultiMesh.new()
		bush_mm.transform_format = MultiMesh.TRANSFORM_3D
		bush_mm.mesh = bush_mesh
		bush_mm.instance_count = bushes.size()
		var bush_mmi := MultiMeshInstance3D.new()
		bush_mmi.multimesh = bush_mm
		bush_mmi.material_override = _material(Color(0.22, 0.58, 0.34), false)
		for i in bushes.size():
			var p := bushes[i]
			var sc: float = bush_scales[i]
			var basis := Basis(Vector3.UP, rng.randf_range(0, TAU)).scaled(Vector3(sc, sc * 0.8, sc))
			bush_mm.set_instance_transform(i, Transform3D(basis, Vector3(p.x, 0.25 * sc, p.z)))
		_veg.add_child(bush_mmi)
		# Flower clusters beside every other bush.
		var flower_count := mini(bushes.size() * 2, 360)
		if flower_count > 0:
			var flower_mesh := SphereMesh.new()
			flower_mesh.radius = 0.11
			flower_mesh.height = 0.22
			flower_mesh.radial_segments = 5
			flower_mesh.rings = 2
			var flower_mm := MultiMesh.new()
			flower_mm.transform_format = MultiMesh.TRANSFORM_3D
			flower_mm.use_colors = true
			flower_mm.mesh = flower_mesh
			flower_mm.instance_count = flower_count
			var flower_mmi := MultiMeshInstance3D.new()
			flower_mmi.multimesh = flower_mm
			var flower_mat := StandardMaterial3D.new()
			flower_mat.vertex_color_use_as_albedo = true
			flower_mat.roughness = 0.8
			flower_mmi.material_override = flower_mat
			var palette := [Color(0.98, 0.86, 0.28), Color(1.0, 0.55, 0.7), Color(0.96, 0.96, 1.0), Color(1.0, 0.68, 0.3), Color(0.78, 0.58, 0.98)]
			for i in flower_count:
				var base: Vector3 = bushes[i % bushes.size()]
				var off := Vector2(rng.randf_range(-0.9, 0.9), rng.randf_range(-0.9, 0.9))
				var col: Color = palette[(i + int(base.x * 3.0)) % palette.size()]
				flower_mm.set_instance_color(i, col)
				flower_mm.set_instance_transform(i, Transform3D(Basis().scaled(Vector3.ONE * rng.randf_range(0.75, 1.3)), Vector3(base.x + off.x, 0.17, base.z + off.y)))
			_veg.add_child(flower_mmi)


func _build_details() -> void:
	# Soft high clouds that read as sky layers, not props.
	var cloud_mm := MultiMesh.new()
	cloud_mm.transform_format = MultiMesh.TRANSFORM_3D
	var cloud_mesh := SphereMesh.new()
	cloud_mesh.radius = 6.0
	cloud_mesh.height = 2.6
	cloud_mesh.radial_segments = 8
	cloud_mesh.rings = 4
	cloud_mm.mesh = cloud_mesh
	cloud_mm.instance_count = 30
	var cloud_mmi := MultiMeshInstance3D.new()
	cloud_mmi.multimesh = cloud_mm
	var cloud_mat := StandardMaterial3D.new()
	cloud_mat.albedo_color = Color(0.98, 0.99, 1.0, 0.86)
	cloud_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	cloud_mat.roughness = 1.0
	cloud_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	cloud_mmi.material_override = cloud_mat
	for i in 30:
		var angle := rng.randf_range(0, TAU)
		var dist := rng.randf_range(45.0, 190.0)
		var pos := Vector3(cos(angle) * dist, rng.randf_range(58.0, 84.0), sin(angle) * dist)
		var scale := Vector3(rng.randf_range(1.5, 3.4), rng.randf_range(0.34, 0.58), rng.randf_range(1.0, 2.3))
		cloud_mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, rng.randf_range(0, TAU)).scaled(scale), pos))
	add_child(cloud_mmi)
	_cloud_mmi = cloud_mmi
	# Lamps along the roads.
	var lamp_index := 0
	for link in _road_links:
		var a: Vector2 = link[0]
		var b: Vector2 = link[1]
		var diff := b - a
		var dir := diff.normalized()
		var normal := Vector2(-dir.y, dir.x)
		for t in [0.32, 0.68]:
			var p2: Vector2 = a.lerp(b, t)
			var side := 2.9 if lamp_index % 2 == 0 else -2.9
			var lp := p2 + normal * side
			lamp_index += 1
			if lp.distance_to(LAKE_CENTER) < LAKE_RADIUS + 1.5 or _near_any_poi_building(lp, 1.3):
				continue
			var base := Vector3(lp.x, terrain_height_at(lp.x, lp.y), lp.y)
			_box(base + Vector3(0, 1.9, 0), Vector3(0.15, 3.8, 0.15), Color(0.22, 0.25, 0.32), false)
			_box(base + Vector3(0, 3.82, 0), Vector3(0.58, 0.1, 0.58), Color(0.22, 0.25, 0.32), false)
			_box(base + Vector3(0, 4.02, 0), Vector3(0.36, 0.38, 0.36), Color(1.0, 0.84, 0.46), false, 0.0, true)
	# Benches by the lake and town.
	_bench(lake_position + Vector3(-13.5, 0, 10.5), 0.45)
	_bench(lake_position + Vector3(13.5, 0, 10.5), -0.45)
	_bench(Vector3(-38 + 13.0, 0, -28 + 14.0), -0.4)
	_bench(Vector3(-38 - 13.0, 0, -28 + 14.0), 0.4)
	# Barrels around the industrial yard.
	for i in 9:
		var bp := Vector3(-42, 0, 36) + Vector3(rng.randf_range(-22, 22), 0, rng.randf_range(-20, 20))
		var bp2 := Vector2(bp.x, bp.z)
		if _near_any_poi_building(bp2, 1.5) or bp2.distance_to(Vector2(-42, 36)) > 25.0:
			continue
		_barrel(bp)
	# Animated windmill near the farm.
	_build_windmill(Vector3(44, 0, -16))
	# Waving banners on the town hall tower.
	_add_banner(Vector3(-38, 5.3, -25.32), 0.8, 2.0, Color(0.9, 0.3, 0.28), 0.0, false)
	_add_banner(Vector3(-38, 5.3, -25.38), 0.38, 1.2, Color(1.0, 0.86, 0.36), 1.4, true)
	_build_loot_crates()
	# Extra town and coast set pieces.
	if not _near_any_poi_building(Vector2(-54, -12), 2.0):
		_add_fountain(Vector3(-54, 0, -12))
	if not _near_any_poi_building(Vector2(104, -46), 2.0):
		_add_lighthouse(Vector3(104, 0, -46))
	if not _near_any_poi_building(Vector2(50, 50), 2.0):
		_add_camp(Vector3(50, 0, 50))


func _add_fountain(pos: Vector3) -> void:
	pos.y = terrain_height_at(pos.x, pos.z)
	var stone := Color(0.82, 0.8, 0.74)
	var water_col := Color(0.28, 0.68, 0.95)
	_cylinder(pos + Vector3(0, 0.25, 0), 2.4, 0.5, stone, true, 2.1, 0.0, 12)
	_cylinder(pos + Vector3(0, 0.42, 0), 2.0, 0.16, water_col, false, 2.0, 0.0, 12)
	_cylinder(pos + Vector3(0, 1.0, 0), 0.45, 1.6, stone.lightened(0.12), true, 0.3, 0.0, 8)
	_cylinder(pos + Vector3(0, 1.86, 0), 0.85, 0.24, stone.lightened(0.2), false, 0.7, 0.0, 10)
	_cylinder(pos + Vector3(0, 1.93, 0), 0.62, 0.08, water_col, false, 0.62, 0.0, 10)


func _add_lighthouse(pos: Vector3) -> void:
	pos.y = terrain_height_at(pos.x, pos.z)
	var white := Color(0.94, 0.94, 0.9)
	var red := Color(0.9, 0.3, 0.26)
	var base := Color(0.62, 0.62, 0.6)
	_cylinder(pos + Vector3(0, 0.35, 0), 3.4, 0.7, base, true, 3.1, 0.0, 10)
	_cylinder(pos + Vector3(0, 5.0, 0), 2.0, 9.0, white, true, 1.6, 0.0, 10)
	for band_y in [2.2, 5.2, 8.0]:
		_cylinder(pos + Vector3(0, float(band_y), 0), 2.03, 0.8, red, false, 1.9, 0.0, 10)
	_cylinder(pos + Vector3(0, 10.0, 0), 2.0, 0.35, base.darkened(0.15), true, 1.9, 0.0, 10)
	_cylinder(pos + Vector3(0, 11.0, 0), 1.05, 1.7, Color(1.0, 0.88, 0.46), false, 0.95, 0.0, 8, true)
	_cylinder(pos + Vector3(0, 12.05, 0), 1.35, 0.55, red.darkened(0.15), false, 0.1, 0.0, 8)


func _add_camp(pos: Vector3) -> void:
	pos.y = terrain_height_at(pos.x, pos.z)
	var canvas := Color(0.9, 0.84, 0.66)
	var wood := Color(0.52, 0.36, 0.22)
	for i in 2:
		var ang := float(i) * PI + 0.5
		var cp := pos + Vector3(cos(ang) * 2.6, 0, sin(ang) * 2.6)
		_prism(cp + Vector3(0, 1.1, 0), Vector3(3.2, 2.2, 3.8), canvas.darkened(float(i) * 0.08), ang + 0.4)
		_box(cp + Vector3(0, 0.25, 0), Vector3(3.4, 0.12, 3.8), canvas, false, ang + 0.4)
	for i in 7:
		var a := TAU * float(i) / 7.0
		_cylinder(pos + Vector3(cos(a) * 0.9, 0.12, sin(a) * 0.9), 0.25, 0.24, Color(0.54, 0.54, 0.55), false, 0.2, 0.0, 6)
	_cylinder(pos + Vector3(0, 0.35, 0), 0.55, 0.5, Color(1.0, 0.55, 0.22), false, 0.35, 0.0, 6, true)
	for i in 3:
		var a2 := float(i) * 2.1
		_box(pos + Vector3(cos(a2) * 2.8, 0.3, sin(a2) * 2.8), Vector3(1.8, 0.5, 0.5), wood, true, a2)


func _bench(pos: Vector3, yaw: float) -> void:
	pos.y = terrain_height_at(pos.x, pos.z)
	var wood := Color(0.56, 0.38, 0.24)
	var metal := Color(0.24, 0.27, 0.33)
	var basis := Basis(Vector3.UP, yaw)
	_box(pos + Vector3(0, 0.62, 0), Vector3(1.9, 0.12, 0.55), wood, true, yaw)
	_box(pos + basis * Vector3(0, 1.0, 0.24), Vector3(1.9, 0.52, 0.12), wood.lightened(0.08), false, yaw)
	for sx in [-0.78, 0.78]:
		_box(pos + basis * Vector3(sx, 0.31, 0), Vector3(0.12, 0.62, 0.5), metal, false, yaw)


func _barrel(pos: Vector3) -> void:
	pos.y = terrain_height_at(pos.x, pos.z)
	var col := Color(0.55, 0.36, 0.22)
	_cylinder(pos + Vector3(0, 0.48, 0), 0.38, 0.96, col, true, 0.38, 0.0, 10)
	_cylinder(pos + Vector3(0, 0.12, 0), 0.41, 0.12, Color(0.3, 0.32, 0.36), false, 0.41, 0.0, 10)
	_cylinder(pos + Vector3(0, 0.82, 0), 0.41, 0.12, Color(0.3, 0.32, 0.36), false, 0.41, 0.0, 10)


func _build_windmill(pos: Vector3) -> void:
	pos.y = terrain_height_at(pos.x, pos.z)
	var tower_col := Color(0.9, 0.86, 0.76)
	var roof_col := Color(0.84, 0.36, 0.3)
	_cylinder(pos + Vector3(0, 4.0, 0), 1.6, 8.0, tower_col, true, 1.0, 0.0, 8)
	_prism(pos + Vector3(0, 8.7, 0), Vector3(2.5, 1.4, 2.5), roof_col)
	_windmill_rotor = Node3D.new()
	_windmill_rotor.position = pos + Vector3(0, 7.0, -2.05)
	add_child(_windmill_rotor)
	_dynamic_roots.append(_windmill_rotor)
	for i in 4:
		var blade := Node3D.new()
		blade.rotation.z = float(i) * PI * 0.5
		_windmill_rotor.add_child(blade)
		var mesh := BoxMesh.new()
		mesh.size = Vector3(0.52, 3.6, 0.12)
		var mi := MeshInstance3D.new()
		mi.mesh = mesh
		mi.material_override = _material(Color(0.95, 0.9, 0.78), false)
		mi.position = Vector3(0, 1.9, 0)
		blade.add_child(mi)
	var hub := MeshInstance3D.new()
	var hub_mesh := CylinderMesh.new()
	hub_mesh.top_radius = 0.34
	hub_mesh.bottom_radius = 0.34
	hub_mesh.height = 0.5
	hub_mesh.radial_segments = 10
	hub.mesh = hub_mesh
	hub.material_override = _material(Color(0.28, 0.3, 0.36), false)
	hub.rotation.x = PI * 0.5
	_windmill_rotor.add_child(hub)


func _add_door(hinge_pos: Vector3, width: float, height: float, color: Color, yaw: float = 0.0) -> void:
	var door = DOOR_SCRIPT.new()
	door.configure(width, height, color, yaw)
	door.position = hinge_pos
	add_child(door)
	_doors.append(door)
	_dynamic_roots.append(door)


func _build_loot_crates() -> void:
	var offsets := [Vector3(4.2, 0, 3.6), Vector3(-4.2, 0, 3.6), Vector3(4.2, 0, -3.6), Vector3(-4.2, 0, -3.6)]
	for e in POI_DEFS:
		var base := Vector2(e["pos"].x, e["pos"].y)
		for off in offsets:
			var p2: Vector2 = base + Vector2(off.x, off.z)
			if _near_any_poi_building(p2, 1.8) or p2.distance_to(LAKE_CENTER) < LAKE_RADIUS + 2.0 or p2.distance_to(Vector2(0, -70)) < 22.0:
				continue
			if is_on_hill(p2.x, p2.y, 1.5):
				continue
			var crate = CRATE_SCRIPT.new()
			crate.position = Vector3(p2.x, terrain_height_at(p2.x, p2.y), p2.y)
			add_child(crate)
			_loot_crates.append(crate)
			_dynamic_roots.append(crate)
			break
	if _loot_crates.size() < 12:
		var extras := [Vector3(-10, 0, -8), Vector3(12, 0, 14), Vector3(-24, 0, 22), Vector3(22, 0, -12), Vector3(0, 0, 42), Vector3(44, 0, 20), Vector3(-46, 0, 22), Vector3(60, 0, -22)]
		for spot in extras:
			if _loot_crates.size() >= 12:
				break
			var sp2 := Vector2(spot.x, spot.z)
			if _near_any_poi_building(sp2, 1.8) or sp2.distance_to(LAKE_CENTER) < LAKE_RADIUS + 2.0 or sp2.distance_to(Vector2(0, -70)) < 22.0:
				continue
			var crate = CRATE_SCRIPT.new()
			crate.position = Vector3(spot.x, terrain_height_at(spot.x, spot.z), spot.z)
			add_child(crate)
			_loot_crates.append(crate)
			_dynamic_roots.append(crate)


func _add_banner(pos: Vector3, width: float, height: float, color: Color, phase: float, emissive: bool = false) -> void:
	var pivot := Node3D.new()
	pivot.position = pos
	add_child(pivot)
	var mesh := BoxMesh.new()
	mesh.size = Vector3(width, height, 0.08)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _material(color, emissive)
	mi.position = Vector3(0, -height * 0.5, 0)
	pivot.add_child(mi)
	_banners.append({"node": pivot, "phase": phase})
	_dynamic_roots.append(pivot)


func _process(delta: float) -> void:
	_anim_time += delta
	if Settings.quality > 0:
		_update_weather_particles(delta)
	else:
		_weather_skip += 1
		if _weather_skip >= 4:
			_weather_skip = 0
			_update_weather_particles(delta * 4.0)
	if weather_id == "stormy":
		_lightning_timer -= delta
		if _lightning_timer <= 0.0:
			_lightning_timer = rng.randf_range(4.0, 9.0)
			_lightning_flash = 1.0
		_lightning_flash = maxf(0.0, _lightning_flash - delta * 5.0)
		if _sun:
			_sun.light_energy = _weather_base_energy + _lightning_flash * 1.8
	if _windmill_rotor and is_instance_valid(_windmill_rotor):
		_windmill_rotor.rotation.z += delta * 0.9
	if _cloud_mmi and is_instance_valid(_cloud_mmi):
		_cloud_mmi.rotation.y += delta * 0.006
	if _ocean:
		_ocean.position.y = WATER_Y + sin(_anim_time * 0.9) * 0.025
	if _lake_water:
		_lake_water.position.y = lake_position.y + 0.04 + sin(_anim_time * 1.3) * 0.02
	for entry in _banners:
		var node = entry["node"]
		if is_instance_valid(node):
			node.rotation.z = sin(_anim_time * 1.8 + float(entry["phase"])) * 0.12


func _add_tree_pos(p: Vector3, scale_factor: float) -> void:
	_tree_positions.append(Vector3(p.x, terrain_height_at(p.x, p.z), p.z))
	_tree_scales.append(scale_factor)


var _tree_scales: Array[float] = []
var _trees_built := false
var _road_links: Array = []
var _windmill_rotor: Node3D
var _ocean: MeshInstance3D
var _lake_water: MeshInstance3D
var _cloud_mmi: MultiMeshInstance3D
var _banners: Array[Dictionary] = []
var _doors: Array[Node3D] = []
var _loot_crates: Array[Node3D] = []
var _anim_time := 0.0
var _weather_skip := 0


func _build_tree_multimeshes() -> void:
	if _trees_built:
		return
	_trees_built = true
	var count := _tree_positions.size()
	if count == 0:
		return
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.2
	trunk_mesh.bottom_radius = 0.4
	trunk_mesh.height = 5.2
	trunk_mesh.radial_segments = 6
	var trunk_mat := _material(Color(0.46, 0.31, 0.2), false)
	var cone_mat_a := _material(Color(0.14, 0.54, 0.32), false)
	var cone_mat_b := _material(Color(0.2, 0.66, 0.37), false)
	var cone_mat_c := _material(Color(0.3, 0.78, 0.42), false)
	var tiers := [
		{"mesh": _cone_mesh(3.4, 5.6, 0.0, cone_mat_a), "y": 5.6},
		{"mesh": _cone_mesh(2.8, 4.8, 0.0, cone_mat_b), "y": 8.8},
		{"mesh": _cone_mesh(2.2, 4.0, 0.0, cone_mat_a), "y": 11.4},
		{"mesh": _cone_mesh(1.5, 3.4, 0.0, cone_mat_c), "y": 13.4},
	]
	var trunk_mm := _make_multimesh(trunk_mesh, trunk_mat, count)
	_veg.add_child(trunk_mm)
	for tier in tiers:
		var mm := _make_multimesh(tier["mesh"], null, count)
		_veg.add_child(mm)
		_fill_tree_transforms(mm, float(tier["y"]))
	var trunk_y := 2.6
	_fill_trunk_transforms(trunk_mm, trunk_y)


func _cone_mesh(radius: float, height: float, _unused: float, mat: Material) -> CylinderMesh:
	var cone := CylinderMesh.new()
	cone.bottom_radius = radius
	cone.top_radius = 0.0
	cone.height = height
	cone.radial_segments = 6
	cone.material = mat
	return cone


func _make_multimesh(mesh: Mesh, mat: Material, count: int) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = count
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	if mat:
		mmi.material_override = mat
	return mmi


func _fill_tree_transforms(mmi: MultiMeshInstance3D, y_offset: float) -> void:
	for i in _tree_positions.size():
		var p := _tree_positions[i]
		var s: float = _tree_scales[i] if i < _tree_scales.size() else 1.0
		var basis := Basis(Vector3.UP, fposmod(float(i) * 1.618, TAU)).scaled(Vector3(s, s, s))
		var pos := Vector3(p.x, p.y + y_offset * s, p.z)
		mmi.multimesh.set_instance_transform(i, Transform3D(basis, pos))


func _fill_trunk_transforms(mmi: MultiMeshInstance3D, y_offset: float) -> void:
	for i in _tree_positions.size():
		var p := _tree_positions[i]
		var s: float = _tree_scales[i] if i < _tree_scales.size() else 1.0
		var basis := Basis(Vector3.UP, fposmod(float(i) * 2.71, TAU)).scaled(Vector3(s, s, s))
		var pos := Vector3(p.x, p.y + y_offset * s, p.z)
		mmi.multimesh.set_instance_transform(i, Transform3D(basis, pos))


func _build_labels() -> void:
	for poi in pois:
		var p: Vector3 = poi["pos"]
		if str(poi["type"]) == "mountain":
			p = Vector3(0.0, 0.0, -48.0)
		var gy: float = terrain_height_at(p.x, p.z)
		var pcol: Color = poi["color"]
		if str(poi["type"]) == "hidden":
			continue
		_box(Vector3(p.x, gy + 1.1, p.z), Vector3(0.18, 2.2, 0.18), Color(0.38, 0.26, 0.16), false)
		_box(Vector3(p.x, gy + 2.55, p.z), Vector3(3.8, 1.0, 0.16), pcol.darkened(0.55), false)
		_box(Vector3(p.x, gy + 3.08, p.z), Vector3(4.0, 0.1, 0.2), pcol.lightened(0.15), false)
		var label := Label3D.new()
		label.text = poi["name"]
		label.position = Vector3(p.x, gy + 2.55, p.z + 0.12)
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.font_size = 72
		label.outline_size = 16
		label.pixel_size = 0.009
		label.modulate = Color(1, 1, 1)
		label.outline_modulate = Color(0.1, 0.12, 0.18)
		label.no_depth_test = false
		add_child(label)


func _build_spawn_points() -> void:
	spawn_points.clear()
	for i in 900:
		var angle := rng.randf_range(0, TAU)
		var dist := sqrt(rng.randf_range(0.02, 1.0)) * 129.0
		var p2 := Vector2(cos(angle) * dist, sin(angle) * dist)
		if p2.distance_to(LAKE_CENTER) < LAKE_RADIUS + 3.0:
			continue
		if p2.distance_to(Vector2(0, -70)) < 26.0:
			continue
		if _is_inside_building(p2, 1.5):
			continue
		spawn_points.append(Vector3(p2.x, terrain_height_at(p2.x, p2.y) + 0.05, p2.y))


func _build_navigation() -> void:
	nav_region = NavigationRegion3D.new()
	nav_region.name = "Navigation"
	add_child(nav_region)
	nav_mesh = NavigationMesh.new()
	nav_mesh.agent_radius = 0.5
	nav_mesh.agent_height = 1.8
	nav_mesh.agent_max_climb = 0.6
	nav_mesh.agent_max_slope = 45.0
	nav_mesh.cell_size = 0.5
	nav_mesh.cell_height = 0.3
	nav_mesh.geometry_parsed_geometry_type = NavigationMesh.PARSED_GEOMETRY_STATIC_COLLIDERS
	nav_mesh.geometry_collision_mask = 1
	nav_mesh.geometry_source_geometry_mode = NavigationMesh.SOURCE_GEOMETRY_ROOT_NODE_CHILDREN
	var source := NavigationMeshSourceGeometryData3D.new()
	NavigationServer3D.parse_source_geometry_data(nav_mesh, source, self)
	NavigationServer3D.bake_from_source_geometry_data(nav_mesh, source)
	nav_polygon_count = nav_mesh.get_polygon_count()
	nav_region.navigation_mesh = nav_mesh
	if nav_polygon_count == 0:
		push_warning("Navigation bake produced no polygons; AI will steer directly.")


# ---------------------------------------------------------------------------
# Building and prop helpers
# ---------------------------------------------------------------------------

func _material(color: Color, emissive: bool) -> StandardMaterial3D:
	var key := "%s|%s" % [color.to_html(), str(emissive)]
	if _mats.has(key):
		return _mats[key]
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.88
	if emissive:
		mat.emission_enabled = true
		mat.emission = color
		mat.emission_energy_multiplier = 1.4
	_mats[key] = mat
	return mat


func _box(pos: Vector3, size: Vector3, color: Color, collision: bool = true, rot_y: float = 0.0, emissive: bool = false) -> MeshInstance3D:
	var key := str(size)
	var mesh: BoxMesh = _box_meshes.get(key)
	if mesh == null:
		mesh = BoxMesh.new()
		mesh.size = size
		_box_meshes[key] = mesh
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _material(color, emissive)
	mi.position = pos
	mi.rotation.y = rot_y
	add_child(mi)
	if collision:
		_add_collider(pos, size, rot_y)
	return mi


func _cylinder(pos: Vector3, radius: float, height: float, color: Color, collision: bool = true, top_radius: float = -1.0, rot_y: float = 0.0, segments: int = 8, emissive: bool = false) -> MeshInstance3D:
	var tr := radius if top_radius < 0.0 else top_radius
	var key := "%.2f|%.2f|%.2f|%d" % [radius, tr, height, segments]
	var mesh: CylinderMesh = _cyl_meshes.get(key)
	if mesh == null:
		mesh = CylinderMesh.new()
		mesh.bottom_radius = radius
		mesh.top_radius = tr
		mesh.height = height
		mesh.radial_segments = segments
		_cyl_meshes[key] = mesh
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _material(color, emissive)
	mi.position = pos
	mi.rotation.y = rot_y
	add_child(mi)
	if collision:
		var shape := CylinderShape3D.new()
		shape.radius = maxf(radius, mesh.top_radius)
		shape.height = height
		var cs := CollisionShape3D.new()
		cs.shape = shape
		cs.position = pos
		_obstacles.add_child(cs)
	return mi


func _prism(pos: Vector3, size: Vector3, color: Color, rot_y: float = 0.0) -> MeshInstance3D:
	var mesh := PrismMesh.new()
	mesh.size = size
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _material(color, false)
	mi.position = pos
	mi.rotation.y = rot_y
	add_child(mi)
	return mi


func _add_collider(pos: Vector3, size: Vector3, rot_y: float = 0.0) -> void:
	var shape := BoxShape3D.new()
	shape.size = size
	var cs := CollisionShape3D.new()
	cs.shape = shape
	cs.position = pos
	cs.rotation.y = rot_y
	_obstacles.add_child(cs)
	if maxf(size.x, size.z) < 60.0:
		var rect_size := Vector2(size.x, size.z)
		if absf(sin(rot_y)) > 0.7:
			rect_size = Vector2(size.z, size.x)
		obstacle_rects.append(Rect2(pos.x - rect_size.x * 0.5, pos.z - rect_size.y * 0.5, rect_size.x, rect_size.y))


func _add_crate(pos: Vector3, size: float = 1.1) -> void:
	var col := Color(0.74, 0.54, 0.3).lightened(rng.randf_range(-0.08, 0.08))
	var ground_y: float = maxf(pos.y, terrain_height_at(pos.x, pos.z))
	_box(Vector3(pos.x, ground_y + size * 0.5, pos.z), Vector3(size, size, size), col, true, rng.randf_range(-0.4, 0.4))
	_box(Vector3(pos.x, ground_y + size * 0.86, pos.z), Vector3(size * 1.02, size * 0.12, size * 1.02), col.darkened(0.18), false, 0.0)


func _house(center: Vector3, w: float, d: float, wall_col: Color, roof_col: Color, door_side: int = 0, loot_count: int = 2, wall_h: float = 3.2) -> void:
	var t := 0.35
	var door_w := 2.4
	var door_h := minf(2.5, wall_h - 0.6)
	var trim := wall_col.darkened(0.14)
	# Floor slab
	_box(center + Vector3(0, 0.0, 0), Vector3(w + 0.4, 0.06, d + 0.4), Color(0.78, 0.72, 0.6), false)
	# Walls
	for side in 4:
		var has_door := side == door_side
		var horizontal := side < 2
		var sign_z := 1.0 if side == 0 else -1.0
		var sign_x := 1.0 if side == 2 else -1.0
		if horizontal:
			var z := center.z + sign_z * d * 0.5
			if has_door:
				var seg := (w - door_w) * 0.5
				if seg > 0.1:
					_box(Vector3(center.x - w * 0.5 + seg * 0.5, wall_h * 0.5, z), Vector3(seg, wall_h, t), wall_col, true)
					_box(Vector3(center.x + w * 0.5 - seg * 0.5, wall_h * 0.5, z), Vector3(seg, wall_h, t), wall_col, true)
				_box(Vector3(center.x, wall_h - (wall_h - door_h) * 0.5, z), Vector3(door_w, wall_h - door_h, t), wall_col, true)
				_add_door(Vector3(center.x - door_w * 0.5, 0.02, z + sign_z * 0.04), door_w - 0.15, door_h - 0.12, wall_col.darkened(0.22), 0.0)
				_box(Vector3(center.x - door_w * 0.5 - 0.12, door_h * 0.5, z + sign_z * 0.02), Vector3(0.24, door_h, t + 0.14), roof_col, false)
				_box(Vector3(center.x + door_w * 0.5 + 0.12, door_h * 0.5, z + sign_z * 0.02), Vector3(0.24, door_h, t + 0.14), roof_col, false)
			else:
				_box(Vector3(center.x, wall_h * 0.5, z), Vector3(w, wall_h, t), wall_col, true)
				_box(Vector3(center.x, 1.9, z + sign_z * (t * 0.5 + 0.04)), Vector3(1.3, 1.0, 0.08), Color(1.0, 0.9, 0.55), false, 0.0, true)
		else:
			var x := center.x + sign_x * w * 0.5
			if has_door:
				var segz := (d - door_w) * 0.5
				if segz > 0.1:
					_box(Vector3(x, wall_h * 0.5, center.z - d * 0.5 + segz * 0.5), Vector3(t, wall_h, segz), wall_col, true)
					_box(Vector3(x, wall_h * 0.5, center.z + d * 0.5 - segz * 0.5), Vector3(t, wall_h, segz), wall_col, true)
				_box(Vector3(x, wall_h - (wall_h - door_h) * 0.5, center.z), Vector3(t, wall_h - door_h, door_w), wall_col, true)
				_add_door(Vector3(x + sign_x * 0.04, 0.02, center.z - door_w * 0.5), door_w - 0.15, door_h - 0.12, wall_col.darkened(0.22), -PI * 0.5)
			else:
				_box(Vector3(x, wall_h * 0.5, center.z), Vector3(t, wall_h, d), wall_col, true)
				_box(Vector3(x + sign_x * (t * 0.5 + 0.04), 1.9, center.z), Vector3(0.08, 1.0, 1.3), Color(1.0, 0.9, 0.55), false, 0.0, true)
	# Corner trims
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_box(center + Vector3(sx * w * 0.5, wall_h * 0.5, sz * d * 0.5), Vector3(0.46, wall_h + 0.1, 0.46), trim, false)
	# Roof
	_prism(center + Vector3(0, wall_h + 0.8, 0), Vector3(w + 0.9, 1.7, d + 0.9), roof_col)
	_add_collider(center + Vector3(0, wall_h + 0.55, 0), Vector3(w + 0.4, 0.5, d + 0.4), 0.0)
	# Loot points inside
	for i in loot_count:
		var lx := center.x + rng.randf_range(-w * 0.28, w * 0.28)
		var lz := center.z + rng.randf_range(-d * 0.28, d * 0.28)
		_loot_point(Vector3(lx, 0.2, lz), false, 0)
	# A crate inside
	if rng.randf() < 0.7:
		_add_crate(center + Vector3(rng.randf_range(-w * 0.25, w * 0.25), 0, rng.randf_range(-d * 0.25, d * 0.25)), 0.9)
	# A lived-in rug and table inside the house
	var wood := Color(0.58, 0.4, 0.26)
	_box(center + Vector3(0, 0.055, 0), Vector3(w * 0.38, 0.035, d * 0.32), Color(0.62, 0.28, 0.3), false)
	_box(center + Vector3(0, 0.74, 0), Vector3(1.8, 0.1, 0.9), wood, false)
	for tx in [-0.75, 0.75]:
		for tz in [-0.32, 0.32]:
			_box(center + Vector3(tx, 0.37, tz), Vector3(0.12, 0.72, 0.12), wood.darkened(0.15), false)
	_box(center + Vector3(0, 0.44, 0.98), Vector3(1.7, 0.1, 0.42), wood.lightened(0.08), false)
	_box(center + Vector3(w * 0.32, 1.25, -d * 0.28), Vector3(0.3, 1.8, 1.5), wood.darkened(0.18), false)
	_box(center + Vector3(-w * 0.3, 0.32, d * 0.25), Vector3(1.2, 0.26, 1.9), Color(0.56, 0.62, 0.72), false)
	_box(center + Vector3(-w * 0.3, 0.5, d * 0.25 - 0.55), Vector3(1.0, 0.18, 0.5), Color(0.9, 0.88, 0.8), false)


func _warehouse(center: Vector3, w: float, d: float, wall_col: Color, trim_col: Color, door_side: int = 0) -> void:
	var t := 0.4
	var wall_h := 4.6
	var door_w := 4.4
	var door_h := 3.6
	_box(center + Vector3(0, 0.0, 0), Vector3(w + 0.5, 0.06, d + 0.5), Color(0.62, 0.64, 0.68), false)
	for side in 4:
		var has_door := side == door_side
		var horizontal := side < 2
		var sign_z := 1.0 if side == 0 else -1.0
		var sign_x := 1.0 if side == 2 else -1.0
		if horizontal:
			var z := center.z + sign_z * d * 0.5
			if has_door:
				var seg := (w - door_w) * 0.5
				_box(Vector3(center.x - w * 0.5 + seg * 0.5, wall_h * 0.5, z), Vector3(seg, wall_h, t), wall_col, true)
				_box(Vector3(center.x + w * 0.5 - seg * 0.5, wall_h * 0.5, z), Vector3(seg, wall_h, t), wall_col, true)
				_box(Vector3(center.x, wall_h - (wall_h - door_h) * 0.5, z), Vector3(door_w, wall_h - door_h, t), wall_col, true)
				_add_door(Vector3(center.x - door_w * 0.5, 0.02, z + sign_z * 0.04), door_w - 0.15, door_h - 0.12, wall_col.darkened(0.22), 0.0)
				_box(Vector3(center.x, wall_h - 0.2, z + sign_z * 0.12), Vector3(door_w + 0.8, 0.5, 0.3), trim_col, false)
			else:
				_box(Vector3(center.x, wall_h * 0.5, z), Vector3(w, wall_h, t), wall_col, true)
		else:
			var x := center.x + sign_x * w * 0.5
			if has_door:
				var segz := (d - door_w) * 0.5
				if segz > 0.1:
					_box(Vector3(x, wall_h * 0.5, center.z - d * 0.5 + segz * 0.5), Vector3(t, wall_h, segz), wall_col, true)
					_box(Vector3(x, wall_h * 0.5, center.z + d * 0.5 - segz * 0.5), Vector3(t, wall_h, segz), wall_col, true)
				_box(Vector3(x, wall_h - (wall_h - door_h) * 0.5, center.z), Vector3(t, wall_h - door_h, door_w), wall_col, true)
				_add_door(Vector3(x + sign_x * 0.04, 0.02, center.z - door_w * 0.5), door_w - 0.15, door_h - 0.12, wall_col.darkened(0.22), -PI * 0.5)
			else:
				_box(Vector3(x, wall_h * 0.5, center.z), Vector3(t, wall_h, d), wall_col, true)
	# Corrugated ribs
	var ribs_x := int(w / 1.6)
	for i in ribs_x + 1:
		var rx := center.x - w * 0.5 + float(i) * (w / float(maxi(ribs_x, 1)))
		_box(Vector3(rx, wall_h * 0.5, center.z - d * 0.5 - t * 0.5), Vector3(0.16, wall_h, 0.12), trim_col, false)
		_box(Vector3(rx, wall_h * 0.5, center.z + d * 0.5 + t * 0.5), Vector3(0.16, wall_h, 0.12), trim_col, false)
	var ribs_z := int(d / 1.6)
	for i in ribs_z + 1:
		var rz := center.z - d * 0.5 + float(i) * (d / float(maxi(ribs_z, 1)))
		_box(Vector3(center.x - w * 0.5 - t * 0.5, wall_h * 0.5, rz), Vector3(0.12, wall_h, 0.16), trim_col, false)
		_box(Vector3(center.x + w * 0.5 + t * 0.5, wall_h * 0.5, rz), Vector3(0.12, wall_h, 0.16), trim_col, false)
	# Flat roof and glowing sign
	_box(center + Vector3(0, wall_h + 0.25, 0), Vector3(w + 1.0, 0.5, d + 1.0), trim_col, true)
	_box(center + Vector3(0, wall_h + 1.0, d * 0.5 + 0.1), Vector3(w * 0.35, 0.9, 0.18), Color(1.0, 0.86, 0.4), false, 0.0, true)
	# Interior shelves and crates
	for i in 4:
		var sx := center.x + rng.randf_range(-w * 0.32, w * 0.32)
		var sz := center.z + rng.randf_range(-d * 0.28, d * 0.28)
		_add_crate(Vector3(sx, 0, sz), rng.randf_range(0.9, 1.3))
	for i in 4:
		var lx := center.x + rng.randf_range(-w * 0.36, w * 0.36)
		var lz := center.z + rng.randf_range(-d * 0.32, d * 0.32)
		_loot_point(Vector3(lx, 0.2, lz), false, 0)
	# Overhead catwalk with yellow safety rails
	var walk_y := wall_h - 0.5
	_box(center + Vector3(0, walk_y, -d * 0.32), Vector3(w * 0.84, 0.14, 1.3), Color(0.5, 0.52, 0.56), false)
	for i in 5:
		var rail_x := center.x - w * 0.4 + i * (w * 0.2)
		_box(Vector3(rail_x, walk_y + 0.55, -d * 0.32 - 0.6), Vector3(0.08, 1.0, 0.08), Color(0.78, 0.56, 0.24), false)
	_box(center + Vector3(0, walk_y + 1.0, -d * 0.32 - 0.6), Vector3(w * 0.84, 0.08, 0.08), Color(0.78, 0.56, 0.24), false)


func _barn(center: Vector3, w: float, d: float) -> void:
	var red := Color(0.88, 0.3, 0.26)
	var cream := Color(0.98, 0.94, 0.84)
	var wall_h := 4.2
	var t := 0.4
	var door_w := 3.4
	_box(center + Vector3(0, 0.0, 0), Vector3(w + 0.4, 0.06, d + 0.4), Color(0.7, 0.62, 0.5), false)
	for side in 4:
		var has_door := side == 0
		if side < 2:
			var z := center.z + (1.0 if side == 0 else -1.0) * d * 0.5
			if has_door:
				var seg := (w - door_w) * 0.5
				_box(Vector3(center.x - w * 0.5 + seg * 0.5, wall_h * 0.5, z), Vector3(seg, wall_h, t), red, true)
				_box(Vector3(center.x + w * 0.5 - seg * 0.5, wall_h * 0.5, z), Vector3(seg, wall_h, t), red, true)
				_box(Vector3(center.x, wall_h - (wall_h - 3.0) * 0.5, z), Vector3(door_w, wall_h - 3.0, t), red, true)
				_box(Vector3(center.x - door_w * 0.5 - 0.15, 1.5, z + 0.05), Vector3(0.3, 3.0, t + 0.14), cream, false)
				_box(Vector3(center.x + door_w * 0.5 + 0.15, 1.5, z + 0.05), Vector3(0.3, 3.0, t + 0.14), cream, false)
				_add_door(Vector3(center.x - door_w * 0.5, 0.02, z + 0.04), door_w - 0.2, 2.85, red.darkened(0.22), 0.0)
			else:
				_box(Vector3(center.x, wall_h * 0.5, z), Vector3(w, wall_h, t), red, true)
		else:
			var x := center.x + (1.0 if side == 2 else -1.0) * w * 0.5
			_box(Vector3(x, wall_h * 0.5, center.z), Vector3(t, wall_h, d), red, true)
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_box(center + Vector3(sx * w * 0.5, wall_h * 0.5, sz * d * 0.5), Vector3(0.5, wall_h + 0.1, 0.5), cream, false)
	_prism(center + Vector3(0, wall_h + 1.1, 0), Vector3(w + 0.9, 2.2, d + 0.9), Color(0.82, 0.26, 0.22))
	_add_collider(center + Vector3(0, wall_h + 0.7, 0), Vector3(w + 0.4, 0.6, d + 0.4), 0.0)
	_add_crate(center + Vector3(-2.8, 0, -1.8), 1.2)
	_add_crate(center + Vector3(2.8, 0, -2.2), 1.0)
	for i in 4:
		_loot_point(center + Vector3(rng.randf_range(-w * 0.3, w * 0.3), 0.2, rng.randf_range(-d * 0.3, d * 0.3)), false, 0)
	# Loft platform with hay bales
	_box(center + Vector3(0, 3.3, d * 0.28), Vector3(w * 0.62, 0.16, d * 0.3), Color(0.62, 0.46, 0.28), false)
	_box(center + Vector3(0, 3.85, d * 0.38), Vector3(w * 0.52, 0.14, 0.14), Color(0.78, 0.62, 0.36), false)
	for i in 3:
		_box(center + Vector3(-w * 0.22 + i * w * 0.22, 3.75, d * 0.26), Vector3(1.3, 0.8, 1.0), Color(0.95, 0.8, 0.35), false, rng.randf_range(-0.2, 0.2))


func _loot_point(pos: Vector3, hidden: bool, tier: int) -> void:
	var snapped := pos
	var ground_y := terrain_height_at(pos.x, pos.z)
	if ground_y > 0.01 and pos.y < ground_y + 0.1:
		snapped.y = ground_y + 0.2
	loot_points.append({"pos": snapped, "hidden": hidden, "tier": tier})
	# Also add a couple of loot spots to open POIs in scatter pass
	if not hidden and rng.randf() < 0.05:
		pass


func _dist_to_poi(p2: Vector2) -> float:
	var best := 999.0
	for poi in pois:
		best = minf(best, p2.distance_to(poi["pos2"]))
	return best


func _near_any_poi_building(p2: Vector2, margin: float) -> bool:
	for rect in obstacle_rects:
		if rect.grow(margin).has_point(p2):
			return true
	return false


func _is_inside_building(p2: Vector2, margin: float) -> bool:
	return _near_any_poi_building(p2, margin)



func find_cover_point(from_pos: Vector3, threat_pos: Vector3, max_radius: float = 9.0) -> Vector3:
	var space := get_world_3d().direct_space_state
	var threat_chest := threat_pos + Vector3(0, 1.2, 0)
	var best := Vector3.ZERO
	var best_score := -INF
	for ring in [3.0, 5.5, 8.0]:
		if ring > max_radius:
			continue
		for i in 12:
			var angle := TAU * float(i) / 12.0 + float(i % 2) * 0.2
			var cand: Vector3 = from_pos + Vector3(cos(angle), 0.0, sin(angle)) * float(ring)
			cand = clamp_to_island(cand)
			if is_in_water(cand):
				continue
			var down := PhysicsRayQueryParameters3D.create(cand + Vector3(0, 3.0, 0), cand - Vector3(0, 3.0, 0), 1)
			var ground := space.intersect_ray(down)
			if ground.is_empty():
				continue
			var eye: Vector3 = ground["position"] + Vector3(0, 1.15, 0)
			var sight := PhysicsRayQueryParameters3D.create(eye, threat_chest, 1)
			var blocker := space.intersect_ray(sight)
			if blocker.is_empty():
				continue
			var score: float = -cand.distance_to(from_pos) * 1.2 - Vector2(cand.x, cand.z).distance_to(Vector2(threat_pos.x, threat_pos.z)) * 0.12
			if score > best_score:
				best_score = score
				best = Vector3(cand.x, ground["position"].y, cand.z)
	return best

func is_in_water(pos: Vector3) -> bool:
	return Vector2(pos.x, pos.z).distance_to(LAKE_CENTER) < LAKE_RADIUS and Vector2(pos.x, pos.z).distance_to(LAKE_CENTER) > 4.2


func clamp_to_island(pos: Vector3) -> Vector3:
	var p2 := Vector2(pos.x, pos.z)
	var limit := PLAY_RADIUS
	if p2.length() > limit:
		p2 = p2.normalized() * limit
		pos.x = p2.x
		pos.z = p2.y
	return pos


func get_island_radius() -> float:
	return ISLAND_RADIUS


func get_play_radius() -> float:
	return PLAY_RADIUS


func get_pois() -> Array[Dictionary]:
	return pois


func get_loot_points() -> Array[Dictionary]:
	return loot_points


func get_spawn_points() -> Array[Vector3]:
	return spawn_points


func get_random_safe_point(center: Vector2, radius: float) -> Vector3:
	for attempt in 20:
		var angle := rng.randf_range(0, TAU)
		var dist := sqrt(rng.randf_range(0.0, 1.0)) * maxf(radius - 2.0, 1.0)
		var p2 := center + Vector2(cos(angle), sin(angle)) * dist
		if p2.length() <= PLAY_RADIUS - 2.0 and not _near_any_poi_building(p2, 1.0) and p2.distance_to(LAKE_CENTER) > LAKE_RADIUS + 1.0 and p2.distance_to(Vector2(0, -70)) > 23.0:
			return Vector3(p2.x, terrain_height_at(p2.x, p2.y) + 0.1, p2.y)
	var fallback := center
	if fallback.length() > PLAY_RADIUS - 4.0:
		fallback = fallback.normalized() * (PLAY_RADIUS - 4.0)
	return Vector3(fallback.x, terrain_height_at(fallback.x, fallback.y) + 0.1, fallback.y)
