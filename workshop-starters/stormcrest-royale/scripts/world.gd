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
]

const LAKE_CENTER := Vector2(0, 58)
const LAKE_RADIUS := 12.5

var rng := RandomNumberGenerator.new()
var pois: Array[Dictionary] = []
var loot_points: Array[Dictionary] = []
var spawn_points: Array[Vector3] = []
var obstacle_rects: Array[Rect2] = []
var nav_region: NavigationRegion3D
var nav_mesh: NavigationMesh
var nav_polygon_count := 0
var _mats: Dictionary = {}
var _obstacles: StaticBody3D
var _veg: Node3D
var _tree_positions: Array[Vector3] = []
var _sun: DirectionalLight3D
var _env: WorldEnvironment
var lake_position := Vector3.ZERO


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
	_tree_positions.clear()
	_tree_scales.clear()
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
	_build_mountain()
	_build_ruins()
	_build_settlement()
	_build_sky_dock()
	_build_hidden_grove()
	_build_driftwood_bay()
	_build_signal_station()
	_build_crystal_cavern()
	_build_storm_spire()
	_build_hills()
	_build_scatter()
	_build_ground_cover()
	_build_details()
	_build_tree_multimeshes()
	_build_labels()
	_build_spawn_points()
	_build_navigation()


func _build_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.2, 0.48, 0.92)
	sky_mat.sky_horizon_color = Color(0.75, 0.9, 1.0)
	sky_mat.ground_bottom_color = Color(0.2, 0.42, 0.6)
	sky_mat.ground_horizon_color = Color(0.75, 0.9, 1.0)
	sky_mat.sun_angle_max = 18.0
	sky.sky_material = sky_mat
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
	_sun.directional_shadow_max_distance = 130.0
	add_child(_sun)


func refresh_quality() -> void:
	if _sun:
		_sun.shadow_enabled = Settings.shadows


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
		Color(0.38, 0.74, 0.36),
		Color(0.42, 0.78, 0.38),
		Color(0.45, 0.8, 0.4),
		Color(0.5, 0.82, 0.42),
		Color(0.76, 0.86, 0.48),
		Color(0.92, 0.86, 0.6),
		Color(0.88, 0.8, 0.56),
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
	mat.albedo_color = Color(0.16, 0.58, 0.82, 0.82)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.roughness = 0.12
	mat.metallic = 0.25
	var water := MeshInstance3D.new()
	water.name = "Ocean"
	water.mesh = plane
	water.material_override = mat
	water.position = Vector3(0, WATER_Y, 0)
	add_child(water)
	_ocean = water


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


func _build_hills() -> void:
	var hills := [
		[Vector3(-58, 0, 52), 10.0, 5.0],
		[Vector3(62, 0, 44), 9.0, 4.2],
		[Vector3(-72, 0, -38), 11.0, 5.4],
		[Vector3(58, 0, -44), 8.0, 3.6],
	]
	for h in hills:
		var p: Vector3 = h[0]
		var radius: float = h[1]
		var height: float = h[2]
		_cylinder(p + Vector3(0, height * 0.5, 0), radius, height, Color(0.42, 0.72, 0.42), false, radius * 0.35, 0.0, 8)
		_cylinder(p + Vector3(0, height * 0.5 + 0.4, 0), radius * 0.55, height * 0.7, Color(0.5, 0.78, 0.46), false, radius * 0.18, 0.0, 8)
		_add_collider(p + Vector3(0, height * 0.5, 0), Vector3(radius * 1.3, height, radius * 1.3), 0.0)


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
	# Low-poly clouds.
	var cloud_mm := MultiMesh.new()
	cloud_mm.transform_format = MultiMesh.TRANSFORM_3D
	var cloud_mesh := SphereMesh.new()
	cloud_mesh.radius = 5.0
	cloud_mesh.height = 3.0
	cloud_mesh.radial_segments = 8
	cloud_mesh.rings = 4
	cloud_mm.mesh = cloud_mesh
	cloud_mm.instance_count = 42
	var cloud_mmi := MultiMeshInstance3D.new()
	cloud_mmi.multimesh = cloud_mm
	cloud_mmi.material_override = _material(Color(0.97, 0.98, 1.0), false)
	for i in 42:
		var angle := rng.randf_range(0, TAU)
		var dist := rng.randf_range(25.0, 170.0)
		var pos := Vector3(cos(angle) * dist, rng.randf_range(38.0, 58.0), sin(angle) * dist)
		var scale := Vector3(rng.randf_range(1.2, 2.8), rng.randf_range(0.45, 0.8), rng.randf_range(0.9, 2.2))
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
			var base := Vector3(lp.x, 0.0, lp.y)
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
	var stone := Color(0.82, 0.8, 0.74)
	var water_col := Color(0.28, 0.68, 0.95)
	_cylinder(pos + Vector3(0, 0.25, 0), 2.4, 0.5, stone, true, 2.1, 0.0, 12)
	_cylinder(pos + Vector3(0, 0.42, 0), 2.0, 0.16, water_col, false, 2.0, 0.0, 12)
	_cylinder(pos + Vector3(0, 1.0, 0), 0.45, 1.6, stone.lightened(0.12), true, 0.3, 0.0, 8)
	_cylinder(pos + Vector3(0, 1.86, 0), 0.85, 0.24, stone.lightened(0.2), false, 0.7, 0.0, 10)
	_cylinder(pos + Vector3(0, 1.93, 0), 0.62, 0.08, water_col, false, 0.62, 0.0, 10)


func _add_lighthouse(pos: Vector3) -> void:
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
	var wood := Color(0.56, 0.38, 0.24)
	var metal := Color(0.24, 0.27, 0.33)
	var basis := Basis(Vector3.UP, yaw)
	_box(pos + Vector3(0, 0.62, 0), Vector3(1.9, 0.12, 0.55), wood, true, yaw)
	_box(pos + basis * Vector3(0, 1.0, 0.24), Vector3(1.9, 0.52, 0.12), wood.lightened(0.08), false, yaw)
	for sx in [-0.78, 0.78]:
		_box(pos + basis * Vector3(sx, 0.31, 0), Vector3(0.12, 0.62, 0.5), metal, false, yaw)


func _barrel(pos: Vector3) -> void:
	var col := Color(0.55, 0.36, 0.22)
	_cylinder(pos + Vector3(0, 0.48, 0), 0.38, 0.96, col, true, 0.38, 0.0, 10)
	_cylinder(pos + Vector3(0, 0.12, 0), 0.41, 0.12, Color(0.3, 0.32, 0.36), false, 0.41, 0.0, 10)
	_cylinder(pos + Vector3(0, 0.82, 0), 0.41, 0.12, Color(0.3, 0.32, 0.36), false, 0.41, 0.0, 10)


func _build_windmill(pos: Vector3) -> void:
	var tower_col := Color(0.9, 0.86, 0.76)
	var roof_col := Color(0.84, 0.36, 0.3)
	_cylinder(pos + Vector3(0, 4.0, 0), 1.6, 8.0, tower_col, true, 1.0, 0.0, 8)
	_prism(pos + Vector3(0, 8.7, 0), Vector3(2.5, 1.4, 2.5), roof_col)
	_windmill_rotor = Node3D.new()
	_windmill_rotor.position = pos + Vector3(0, 7.0, -2.05)
	add_child(_windmill_rotor)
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


func _build_loot_crates() -> void:
	var offsets := [Vector3(4.2, 0, 3.6), Vector3(-4.2, 0, 3.6), Vector3(4.2, 0, -3.6), Vector3(-4.2, 0, -3.6)]
	for e in POI_DEFS:
		var base := Vector2(e["pos"].x, e["pos"].y)
		for off in offsets:
			var p2: Vector2 = base + Vector2(off.x, off.z)
			if _near_any_poi_building(p2, 1.8) or p2.distance_to(LAKE_CENTER) < LAKE_RADIUS + 2.0 or p2.distance_to(Vector2(0, -70)) < 22.0:
				continue
			var crate = CRATE_SCRIPT.new()
			crate.position = Vector3(p2.x, 0.0, p2.y)
			add_child(crate)
			_loot_crates.append(crate)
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
			crate.position = spot
			add_child(crate)
			_loot_crates.append(crate)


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


func _process(delta: float) -> void:
	_anim_time += delta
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
	_tree_positions.append(Vector3(p.x, 0.0, p.z))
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


func _build_tree_multimeshes() -> void:
	if _trees_built:
		return
	_trees_built = true
	var count := _tree_positions.size()
	if count == 0:
		return
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.24
	trunk_mesh.bottom_radius = 0.36
	trunk_mesh.height = 2.4
	trunk_mesh.radial_segments = 6
	var trunk_mat := _material(Color(0.48, 0.34, 0.22), false)
	var cone_mat_a := _material(Color(0.18, 0.58, 0.34), false)
	var cone_mat_b := _material(Color(0.24, 0.68, 0.38), false)
	var tiers := [
		{"mesh": _cone_mesh(2.9, 3.8, 0.0, cone_mat_a), "y": 3.2},
		{"mesh": _cone_mesh(2.2, 3.2, 0.0, cone_mat_b), "y": 5.2},
		{"mesh": _cone_mesh(1.5, 2.6, 0.0, cone_mat_a), "y": 7.0},
	]
	var trunk_mm := _make_multimesh(trunk_mesh, trunk_mat, count)
	_veg.add_child(trunk_mm)
	for tier in tiers:
		var mm := _make_multimesh(tier["mesh"], null, count)
		_veg.add_child(mm)
		_fill_tree_transforms(mm, float(tier["y"]))
	var trunk_y := 1.2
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
		var pos := Vector3(p.x, y_offset * s, p.z)
		mmi.multimesh.set_instance_transform(i, Transform3D(basis, pos))


func _fill_trunk_transforms(mmi: MultiMeshInstance3D, y_offset: float) -> void:
	for i in _tree_positions.size():
		var p := _tree_positions[i]
		var s: float = _tree_scales[i] if i < _tree_scales.size() else 1.0
		var basis := Basis(Vector3.UP, fposmod(float(i) * 2.71, TAU)).scaled(Vector3(s, s, s))
		var pos := Vector3(p.x, y_offset * s, p.z)
		mmi.multimesh.set_instance_transform(i, Transform3D(basis, pos))


func _build_labels() -> void:
	for poi in pois:
		var label := Label3D.new()
		label.text = poi["name"]
		var p: Vector3 = poi["pos"]
		label.position = p + Vector3(0, 8.0 if poi["type"] != "mountain" else 26.0, 0)
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.font_size = 96
		label.outline_size = 20
		label.pixel_size = 0.022
		label.modulate = Color(1, 1, 1)
		label.outline_modulate = Color(0.12, 0.14, 0.22)
		label.no_depth_test = false
		add_child(label)


func _build_spawn_points() -> void:
	spawn_points.clear()
	for i in 260:
		var angle := rng.randf_range(0, TAU)
		var dist := sqrt(rng.randf_range(0.02, 1.0)) * 128.0
		var p2 := Vector2(cos(angle) * dist, sin(angle) * dist)
		if p2.distance_to(LAKE_CENTER) < LAKE_RADIUS + 3.0:
			continue
		if p2.distance_to(Vector2(0, -70)) < 26.0:
			continue
		if _is_inside_building(p2, 1.5):
			continue
		spawn_points.append(Vector3(p2.x, 0.05, p2.y))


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
	var mesh := BoxMesh.new()
	mesh.size = size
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
	var mesh := CylinderMesh.new()
	mesh.bottom_radius = radius
	mesh.top_radius = radius if top_radius < 0.0 else top_radius
	mesh.height = height
	mesh.radial_segments = segments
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
	_box(Vector3(pos.x, size * 0.5, pos.z), Vector3(size, size, size), col, true, rng.randf_range(-0.4, 0.4))
	_box(Vector3(pos.x, size * 0.86, pos.z), Vector3(size * 1.02, size * 0.12, size * 1.02), col.darkened(0.18), false, 0.0)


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
	loot_points.append({"pos": pos, "hidden": hidden, "tier": tier})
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
			return Vector3(p2.x, 0.1, p2.y)
	var fallback := center
	if fallback.length() > PLAY_RADIUS - 4.0:
		fallback = fallback.normalized() * (PLAY_RADIUS - 4.0)
	return Vector3(fallback.x, 0.1, fallback.y)
