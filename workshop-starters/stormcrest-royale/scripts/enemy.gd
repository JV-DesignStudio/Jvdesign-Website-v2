extends CharacterBody3D
## AI rival ranger. Uses a small state machine (explore, loot, combat, retreat,
## storm) with a NavigationAgent3D so it walks around buildings and across the island.

signal died(enemy, killer)

const PERSONALITIES := {
	"aggressive": {
		"color": Color(0.95, 0.34, 0.26), "accent": Color(1.0, 0.78, 0.25),
		"accuracy": 0.34, "view": 58.0, "engage": 44.0, "preferred": 12.0,
		"speed": 5.3, "loot_radius": 18.0, "heal_at": 0.46, "label": "Aggressive",
	},
	"defensive": {
		"color": Color(0.26, 0.62, 0.88), "accent": Color(0.86, 0.95, 1.0),
		"accuracy": 0.42, "view": 54.0, "engage": 34.0, "preferred": 24.0,
		"speed": 4.5, "loot_radius": 20.0, "heal_at": 0.68, "label": "Defensive",
	},
	"explorer": {
		"color": Color(0.35, 0.8, 0.45), "accent": Color(1.0, 0.9, 0.4),
		"accuracy": 0.3, "view": 56.0, "engage": 30.0, "preferred": 17.0,
		"speed": 5.7, "loot_radius": 26.0, "heal_at": 0.55, "label": "Explorer",
	},
	"scavenger": {
		"color": Color(0.78, 0.45, 0.95), "accent": Color(0.95, 0.8, 0.3),
		"accuracy": 0.29, "view": 50.0, "engage": 27.0, "preferred": 14.0,
		"speed": 5.0, "loot_radius": 38.0, "heal_at": 0.6, "label": "Scavenger",
	},
}

const ENEMY_DAMAGE_SCALE := 0.32
const ENEMY_FIRE_RATE_SCALE := 0.55
const DIFFICULTY_SCALES := {
	"easy": {"accuracy": 0.72, "damage": 0.75, "fire_rate": 0.8, "speed": 0.9, "reaction": 1.15, "engage": 0.85, "squad": 0.45, "pressure": 0.75},
	"normal": {"accuracy": 1.0, "damage": 1.0, "fire_rate": 1.0, "speed": 1.0, "reaction": 1.0, "engage": 1.0, "squad": 0.75, "pressure": 1.0},
	"hard": {"accuracy": 1.25, "damage": 1.35, "fire_rate": 1.15, "speed": 1.08, "reaction": 0.8, "engage": 1.15, "squad": 1.0, "pressure": 1.25},
}
const GRAVITY_FALL := 24.0
const JUMP_VELOCITY := 8.4
const SPRINT_MULT := 1.38
const CROUCH_MULT := 0.68
const SLIDE_TIME := 0.55
const SLIDE_COOLDOWN := 2.8
const SLIDE_SPEED_MULT := 1.55

var game
var rng := RandomNumberGenerator.new()
var personality_id := "explorer"
var stats: Dictionary = {}
var character: Dictionary = {}
var display_name := "Rival"
var alive := true
var hp := 100.0
var shield_val := 0.0
var weapon := {"id": "pistol", "rarity": 0}
var ammo_in_mag := 12
var fire_cooldown := 0.0
var reload_timer := 0.0
var reaction_timer := 0.6
var state := "explore"
var target = null
var target_visible := false
var last_seen_pos := Vector3.ZERO
var last_seen_time := 0.0
var last_attacker = null
var move_target := Vector3.ZERO
var loot_target = null
var loot_seek_cooldown := 0.0
var loot_scan_timer := 0.0
var rest_timer := 0.0
var loot_state_timer := 0.0
var heal_items := 0
var shield_items := 0
var strafe_dir := 1.0
var strafe_timer := 0.0
var perception_timer := 0.0
var repath_timer := 0.0
var move_retarget_timer := 0.0
var retreat_timer := 0.0
var nav_agent: NavigationAgent3D
var _visual: Node3D
var _weapon_mesh: MeshInstance3D
var _leg_l: Node3D
var _leg_r: Node3D
var _arm_l: Node3D
var _arm_r: Node3D
var _weapon_root: Node3D
var _weapon_base_pos := Vector3(0.46, 1.2, -0.36)
var _walk_phase := 0.0
var _walk_blend := 0.0
var _aim_blend := 0.0
var _fire_kick := 0.0
var _flinch := 0.0
var _burst_remaining := 0
var _burst_pause := 0.0
var _stuck_timer := 0.0
var _last_pos := Vector3.ZERO
var _last_poi := ""
var investigate_pos := Vector3.ZERO
var investigate_timer := 0.0
var _kills := 0
var _idle_time := 0.0
var _hit_flash := 0.0
var _visual_mats: Array[StandardMaterial3D] = []
var cover_target := Vector3.ZERO
var cover_timer := 0.0
var damage_scale := ENEMY_DAMAGE_SCALE
var fire_rate_scale := ENEMY_FIRE_RATE_SCALE
var accuracy_scale := 1.0
var speed_scale := 1.0
var reaction_scale := 1.0
var engage_scale := 1.0
var squad_scale := 0.75
var pressure_scale := 1.0
var squad_timer := 0.0
var squad_near := false
var flank_sign := 1.0
var _safe_velocity := Vector3.ZERO
var crouching := false
var sprinting := false
var sliding := false
var slide_timer := 0.0
var slide_cooldown := 0.0
var slide_dir := Vector3.FORWARD
var jump_cooldown := 0.0
var _vault_active := false
var _vault_elapsed := 0.0
var _vault_duration := 0.32
var _vault_start := Vector3.ZERO
var _vault_target := Vector3.ZERO
var _crouch_blend := 0.0
var _slide_roll := 0.0
var has_extended_mag := false
var has_grip := false
var has_laser := false
var has_muzzle_brake := false
var has_speed_loader := false
var attachments: Array[String] = []
var _part_mats: Dictionary = {}
var _mesh_parts: Array[MeshInstance3D] = []
var _lod_accum := 0.0

static var _part_meshes: Dictionary = {}
static var _weapon_mats: Dictionary = {}


func configure(game_ref, personality: String, spawn_pos: Vector3, name_text: String, seed_value: int) -> void:
	game = game_ref
	personality_id = personality if PERSONALITIES.has(personality) else "explorer"
	stats = PERSONALITIES[personality_id]
	display_name = name_text
	position = spawn_pos
	rng.seed = seed_value
	var diff: Dictionary = Settings.get_difficulty_scale()
	damage_scale = ENEMY_DAMAGE_SCALE * float(diff["damage"])
	fire_rate_scale = ENEMY_FIRE_RATE_SCALE * float(diff["fire_rate"])
	accuracy_scale = float(diff["accuracy"])
	speed_scale = float(diff["speed"])
	reaction_scale = float(diff.get("reaction", 1.0))
	engage_scale = float(diff.get("engage", 1.0))
	squad_scale = float(diff.get("squad", 0.75))
	pressure_scale = float(diff.get("pressure", 1.0))
	squad_timer = rng.randf_range(0.4, 1.2)
	squad_near = false
	flank_sign = -1.0 if rng.randf() < 0.5 else 1.0


func _ready() -> void:
	add_to_group("enemy")
	collision_layer = 2
	collision_mask = 3
	floor_max_angle = deg_to_rad(52.0)
	floor_snap_length = 0.35
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.5
	capsule.height = 1.8
	var shape := CollisionShape3D.new()
	shape.shape = capsule
	shape.position = Vector3(0, 0.9, 0)
	add_child(shape)
	var head_shape := SphereShape3D.new()
	head_shape.radius = 0.32
	var head_collider := CollisionShape3D.new()
	head_collider.shape = head_shape
	head_collider.position = Vector3(0, 1.72, 0)
	add_child(head_collider)
	character = Settings.CHARACTERS[rng.randi_range(0, Settings.CHARACTERS.size() - 1)]
	_build_visual()
	nav_agent = NavigationAgent3D.new()
	nav_agent.radius = 0.5
	nav_agent.height = 1.8
	nav_agent.path_desired_distance = 1.0
	nav_agent.target_desired_distance = 1.2
	nav_agent.path_max_distance = 3.0
	nav_agent.max_speed = float(stats["speed"]) * speed_scale
	nav_agent.avoidance_enabled = Settings.quality > 0
	nav_agent.max_neighbors = 4
	nav_agent.neighbor_distance = 4.5
	nav_agent.time_horizon_agents = 0.8
	nav_agent.velocity_computed.connect(_on_velocity_computed)
	add_child(nav_agent)
	# Starting kit: every rival starts with just a sidearm and upgrades by looting.
	weapon = {"id": "pistol", "rarity": rng.randi_range(0, 1)}
	ammo_in_mag = _mag_size()
	has_extended_mag = false
	has_grip = false
	has_laser = false
	has_muzzle_brake = false
	has_speed_loader = false
	attachments.clear()
	heal_items = rng.randi_range(1, 2)
	shield_items = rng.randi_range(0, 2)
	reaction_timer = rng.randf_range(0.5, 1.1) * reaction_scale
	state = "explore"
	_pick_explore_target()
	_update_weapon_visual()


func _build_visual() -> void:
	_visual_mats.clear()
	_part_mats.clear()
	_mesh_parts.clear()
	_visual = Node3D.new()
	add_child(_visual)
	var body_col: Color = stats["color"]
	var accent: Color = stats["accent"]
	if not character.is_empty():
		body_col = character["color"]
		accent = character["accent"]
	var dark := body_col.darkened(0.35)
	var skin := Color(1.0, 0.82, 0.68)
	_part(Vector3(0.72, 0.68, 0.44), body_col, Vector3(0, 1.12, 0))
	var hat := str(character.get("hat", "cap"))
	match hat:
		"beret":
			_part(Vector3(0.64, 0.16, 0.56), accent, Vector3(-0.06, 2.0, 0))
			_part(Vector3(0.1, 0.12, 0.1), accent.darkened(0.2), Vector3(0, 2.1, 0))
		"cap":
			_part(Vector3(0.58, 0.18, 0.54), accent, Vector3(0, 2.0, -0.02))
			_part(Vector3(0.46, 0.06, 0.28), accent.darkened(0.15), Vector3(0, 1.94, -0.34))
		"helmet":
			_part(Vector3(0.66, 0.34, 0.58), body_col.lightened(0.18), Vector3(0, 2.0, 0))
		"hood":
			_part(Vector3(0.68, 0.46, 0.5), body_col.darkened(0.2), Vector3(0, 1.96, 0.06))
		"beanie":
			_part(Vector3(0.58, 0.24, 0.54), accent, Vector3(0, 2.04, 0))
			_part(Vector3(0.16, 0.12, 0.16), accent.lightened(0.2), Vector3(0, 2.2, 0))
		"bandana":
			_part(Vector3(0.58, 0.14, 0.54), accent, Vector3(0, 1.97, 0))
			_part(Vector3(0.12, 0.3, 0.08), accent.darkened(0.1), Vector3(0.28, 1.78, 0.24))
		"crown":
			_part(Vector3(0.58, 0.14, 0.5), accent, Vector3(0, 2.04, 0))
			for ci in 3:
				_part(Vector3(0.1, 0.16, 0.1), accent.lightened(0.15), Vector3(-0.2 + ci * 0.2, 2.16, 0))
		_:
			_part(Vector3(0.56, 0.16, 0.5), accent, Vector3(0, 1.98, 0))
	_part(Vector3(0.4, 0.1, 0.08), dark, Vector3(0, 1.76, -0.25))
	_part(Vector3(0.5, 0.48, 0.24), accent.darkened(0.15), Vector3(0, 1.12, 0.33))
	# Head and face
	_part(Vector3(0.5, 0.46, 0.46), skin, Vector3(0, 1.72, 0))
	_leg_l = Node3D.new()
	_leg_l.position = Vector3(-0.2, 0.78, 0)
	_visual.add_child(_leg_l)
	_part(Vector3(0.22, 0.58, 0.26), dark, Vector3(0, -0.29, 0), _leg_l)
	_part(Vector3(0.25, 0.16, 0.34), dark.darkened(0.2), Vector3(0, -0.68, -0.05), _leg_l)
	_leg_r = Node3D.new()
	_leg_r.position = Vector3(0.2, 0.78, 0)
	_visual.add_child(_leg_r)
	_part(Vector3(0.22, 0.58, 0.26), dark, Vector3(0, -0.29, 0), _leg_r)
	_part(Vector3(0.25, 0.16, 0.34), dark.darkened(0.2), Vector3(0, -0.68, -0.05), _leg_r)
	_arm_l = Node3D.new()
	_arm_l.position = Vector3(-0.46, 1.42, 0)
	_visual.add_child(_arm_l)
	_part(Vector3(0.18, 0.5, 0.22), body_col.darkened(0.12), Vector3(0, -0.24, 0), _arm_l)
	_part(Vector3(0.17, 0.16, 0.18), skin, Vector3(0, -0.52, -0.02), _arm_l)
	_arm_r = Node3D.new()
	_arm_r.position = Vector3(0.46, 1.42, 0)
	_visual.add_child(_arm_r)
	_part(Vector3(0.18, 0.5, 0.22), body_col.darkened(0.12), Vector3(0, -0.24, 0), _arm_r)
	_part(Vector3(0.17, 0.16, 0.18), skin, Vector3(0, -0.52, -0.02), _arm_r)
	_weapon_root = Node3D.new()
	_weapon_root.position = _weapon_base_pos
	_visual.add_child(_weapon_root)
	_weapon_mesh = _part(Vector3(0.14, 0.14, 0.62), accent, Vector3.ZERO, _weapon_root)
	_part(Vector3(0.08, 0.1, 0.18), accent.lightened(0.2), Vector3(0, 0, -0.36), _weapon_root)
	# Armour, visor and gear detail
	_part(Vector3(0.24, 0.16, 0.32), accent.darkened(0.12), Vector3(-0.44, 1.52, 0))
	_part(Vector3(0.24, 0.16, 0.32), accent.darkened(0.12), Vector3(0.44, 1.52, 0))
	_part(Vector3(0.34, 0.2, 0.08), accent, Vector3(0, 1.2, -0.24))
	_part(Vector3(0.16, 0.12, 0.06), dark, Vector3(0, 1.2, -0.29))
	_part(Vector3(0.74, 0.1, 0.46), dark, Vector3(0, 0.82, 0))
	_part(Vector3(0.18, 0.12, 0.08), accent, Vector3(0, 0.82, -0.25))
	_part(Vector3(0.4, 0.14, 0.06), Color(0.12, 0.16, 0.26), Vector3(0, 1.76, -0.235))
	_part(Vector3(0.18, 0.18, 0.06), accent.lightened(0.15), Vector3(0, -0.42, -0.09), _leg_r)
	_part(Vector3(0.18, 0.18, 0.06), accent.lightened(0.15), Vector3(0, -0.42, -0.09), _leg_l)
	_part(Vector3(0.2, 0.1, 0.22), accent.darkened(0.2), Vector3(0, -0.15, 0), _arm_l)
	_part(Vector3(0.2, 0.1, 0.22), accent.darkened(0.2), Vector3(0, -0.15, 0), _arm_r)
	_part(Vector3(0.34, 0.26, 0.12), accent.darkened(0.25), Vector3(0, 1.28, 0.41))
	_part(Vector3(0.26, 0.08, 0.14), accent.lightened(0.2), Vector3(0, 1.18, 0.43))
	_merge_visual_parts()


func _merge_group(root: Node3D) -> MeshInstance3D:
	if root == null:
		return null
	var parts: Array[MeshInstance3D] = []
	for child in root.get_children():
		if child is MeshInstance3D:
			parts.append(child)
	if parts.size() < 2:
		return null
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var added := 0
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
		added += 1
	if added == 0:
		return null
	var merged_mesh: Mesh = st.commit()
	if merged_mesh == null:
		return null
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.75
	mat.metallic = 0.05
	var merged := MeshInstance3D.new()
	merged.name = "Merged_" + str(root.name)
	merged.mesh = merged_mesh
	merged.material_override = mat
	root.add_child(merged)
	for part in parts:
		if part == merged:
			continue
		root.remove_child(part)
		part.queue_free()
	return merged


func _merge_visual_parts() -> void:
	var new_mats: Array[StandardMaterial3D] = []
	var body := _merge_group(_visual)
	if body != null:
		new_mats.append(body.material_override as StandardMaterial3D)
	for limb in [_leg_l, _leg_r, _arm_l, _arm_r]:
		var merged := _merge_group(limb)
		if merged != null:
			new_mats.append(merged.material_override as StandardMaterial3D)
	_visual_mats.clear()
	for mat in new_mats:
		_visual_mats.append(mat)
	_mesh_parts.clear()
	for node in _visual.find_children("*", "MeshInstance3D", true, false):
		if node is MeshInstance3D:
			var part := node as MeshInstance3D
			part.visibility_range_end = _far_range()
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			_mesh_parts.append(part)


func _detail_range() -> float:
	var q := clampi(Settings.quality, 0, 2)
	if q == 0:
		return 38.0
	if q == 1:
		return 50.0
	return 62.0


func _far_range() -> float:
	var q := clampi(Settings.quality, 0, 2)
	if q == 0:
		return 60.0
	if q == 1:
		return 80.0
	return 105.0


func refresh_quality() -> void:
	if nav_agent:
		nav_agent.avoidance_enabled = Settings.quality > 0
	var detail_end := _detail_range()
	var far_end := _far_range()
	for part in _mesh_parts:
		if is_instance_valid(part):
			part.visibility_range_end = detail_end if part.has_meta("detail") else far_end


func _part(size: Vector3, color: Color, pos: Vector3, parent: Node3D = null) -> MeshInstance3D:
	var mesh_key := str(size)
	var mesh: BoxMesh = _part_meshes.get(mesh_key)
	if mesh == null:
		mesh = BoxMesh.new()
		mesh.size = size
		_part_meshes[mesh_key] = mesh
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat_key := color.to_html(true)
	var mat: StandardMaterial3D = _part_mats.get(mat_key)
	if mat == null:
		mat = StandardMaterial3D.new()
		mat.albedo_color = color
		mat.roughness = 0.75
		_part_mats[mat_key] = mat
		_visual_mats.append(mat)
	mi.material_override = mat
	mi.position = pos
	if maxf(size.x, maxf(size.y, size.z)) <= 0.36:
		mi.set_meta("detail", true)
		mi.visibility_range_end = _detail_range()
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	else:
		mi.visibility_range_end = _far_range()
	_mesh_parts.append(mi)
	var target: Node3D = parent if parent != null else _visual
	target.add_child(mi)
	return mi


func _update_weapon_visual() -> void:
	if _weapon_mesh == null:
		return
	var wid := str(weapon["id"])
	var def := Weapons.get_def(wid)
	var mat: StandardMaterial3D = _weapon_mats.get(wid)
	if mat == null:
		mat = StandardMaterial3D.new()
		mat.albedo_color = def["color"]
		mat.roughness = 0.5
		mat.metallic = 0.2
		_weapon_mats[wid] = mat
	_weapon_mesh.material_override = mat
	var length := 0.62
	if str(weapon["id"]) == "sniper":
		length = 1.0
	elif str(weapon["id"]) == "dmr":
		length = 0.86
	elif str(weapon["id"]) == "pistol":
		length = 0.34
	_weapon_mesh.scale = Vector3(1.0, 1.0, length / 0.62)


func _mag_size() -> int:
	var base := int(Weapons.get_def(str(weapon["id"]))["mag"])
	return Weapons.mag_size(base, int(weapon.get("rarity", 0)), has_extended_mag)


func try_jump() -> bool:
	if not alive or jump_cooldown > 0.0 or not is_on_floor():
		return false
	velocity.y = JUMP_VELOCITY
	jump_cooldown = 1.5
	return true


func try_slide(dir: Vector3 = Vector3.ZERO) -> bool:
	if not alive or sliding or slide_cooldown > 0.0 or not is_on_floor():
		return false
	var move_dir := dir
	if move_dir.length() < 0.1:
		move_dir = Vector3(-sin(rotation.y), 0.0, -cos(rotation.y))
	if move_dir.length() < 0.1:
		move_dir = Vector3.FORWARD
	slide_dir = move_dir.normalized()
	sliding = true
	slide_timer = SLIDE_TIME
	slide_cooldown = SLIDE_COOLDOWN
	return true


func try_vault() -> bool:
	if _vault_active or not alive or not is_on_floor():
		return false
	var forward := Vector3(-sin(rotation.y), 0.0, -cos(rotation.y))
	var hv := Vector3(velocity.x, 0.0, velocity.z)
	if hv.length() > 0.5:
		forward = hv.normalized()
	var origin := global_position + Vector3(0, 0.55, 0)
	var space := get_world_3d().direct_space_state
	var probe := PhysicsRayQueryParameters3D.create(origin, origin + forward * 1.35, 1, [get_rid()])
	var hit := space.intersect_ray(probe)
	if hit.is_empty() or float(hit["normal"].y) > 0.35:
		return false
	var top_height: float = float(hit["position"].y) - global_position.y
	if top_height > 1.4 or top_height < 0.15:
		return false
	var top_origin := origin + forward * 1.15 + Vector3(0, 1.5, 0)
	var top_probe := PhysicsRayQueryParameters3D.create(top_origin, top_origin + forward * 1.4, 1, [get_rid()])
	if not space.intersect_ray(top_probe).is_empty():
		return false
	var land_probe := PhysicsRayQueryParameters3D.create(hit["position"] + forward * 1.5 + Vector3(0, 1.4, 0), hit["position"] + forward * 1.5 + Vector3(0, -2.4, 0), 1, [get_rid()])
	var land := space.intersect_ray(land_probe)
	if land.is_empty():
		return false
	_vault_start = global_position
	_vault_target = Vector3(land["position"].x, land["position"].y + 0.05, land["position"].z)
	_vault_active = true
	_vault_elapsed = 0.0
	sliding = false
	velocity = Vector3.ZERO
	return true


func _on_velocity_computed(safe_velocity: Vector3) -> void:
	_safe_velocity = Vector3(safe_velocity.x, 0.0, safe_velocity.z)


func _physics_process(delta: float) -> void:
	if not alive:
		return
	if _hit_flash > 0.0:
		_hit_flash = maxf(0.0, _hit_flash - delta)
		var glow := clampf(_hit_flash / 0.18, 0.0, 1.0)
		for mat in _visual_mats:
			mat.emission_enabled = glow > 0.0
			mat.emission = Color(1.0, 0.94, 0.8)
			mat.emission_energy_multiplier = glow * 2.4
	if game == null or game.state != "playing":
		return
	# Distant rivals run their expensive AI/raycast state at 20-30 Hz while
	# continuing to move with their last velocity every physics tick.
	var lod_interval := 0.0
	if game.get("player") != null and is_instance_valid(game.player):
		var player_dist_sq: float = global_position.distance_squared_to(game.player.global_position)
		if player_dist_sq > 4900.0:
			lod_interval = 0.05
		elif player_dist_sq > 1600.0:
			lod_interval = 0.033
	if lod_interval > 0.0:
		_lod_accum += delta
		if _lod_accum < lod_interval:
			if not is_on_floor():
				velocity.y -= GRAVITY_FALL * delta
			move_and_slide()
			if game.world:
				global_position = game.world.clamp_to_island(global_position)
			_animate(delta)
			return
		delta = _lod_accum
		_lod_accum = 0.0
	else:
		_lod_accum = 0.0
	fire_cooldown = maxf(0.0, fire_cooldown - delta)
	_burst_pause = maxf(0.0, _burst_pause - delta)
	investigate_timer = maxf(0.0, investigate_timer - delta)
	loot_seek_cooldown = maxf(0.0, loot_seek_cooldown - delta)
	loot_scan_timer = maxf(0.0, loot_scan_timer - delta)
	reaction_timer = maxf(0.0, reaction_timer - delta)
	strafe_timer -= delta
	squad_timer = maxf(0.0, squad_timer - delta)
	cover_timer = maxf(0.0, cover_timer - delta)
	repath_timer -= delta
	move_retarget_timer -= delta
	perception_timer -= delta
	last_seen_time += delta
	jump_cooldown = maxf(0.0, jump_cooldown - delta)
	slide_cooldown = maxf(0.0, slide_cooldown - delta)
	if slide_timer > 0.0:
		slide_timer = maxf(0.0, slide_timer - delta)
		if slide_timer <= 0.0:
			sliding = false
	if _vault_active:
		_vault_elapsed += delta
		var vt := clampf(_vault_elapsed / _vault_duration, 0.0, 1.0)
		global_position = _vault_start.lerp(_vault_target, vt) + Vector3(0, sin(vt * PI) * 0.75, 0)
		velocity = Vector3.ZERO
		sprinting = false
		sliding = false
		if vt >= 1.0:
			_vault_active = false
			global_position = _vault_target
		_animate(delta)
		return
	if perception_timer <= 0.0:
		perception_timer = 0.35 + rng.randf() * 0.2
		_perceive()
	if squad_timer <= 0.0 and state != "storm" and target_visible and _is_alive(target) and squad_scale > 0.0:
		squad_timer = rng.randf_range(1.8, 3.0) / maxf(squad_scale, 0.35)
		if game and game.has_method("share_target_with_squad"):
			game.share_target_with_squad(self, target, last_seen_pos)
	if reload_timer > 0.0:
		reload_timer -= delta
		if reload_timer <= 0.0:
			_finish_reload()
	# Storm awareness overrides exploring and looting.
	var storm = game.storm
	if storm and storm.active and game.state == "playing":
		var outside: bool = storm.is_outside(global_position)
		var time_short: bool = storm.phase != "final" and storm.timer < 12.0
		if outside or (time_short and not storm.is_in_safe_zone(global_position)):
			if state != "storm":
				state = "storm"
				_pick_storm_target()
		elif state == "storm" and storm.is_in_safe_zone(global_position):
			state = "explore"
			_pick_explore_target()
	if state == "explore" or state == "loot" or state == "investigate":
		_idle_time += delta
	else:
		_idle_time = 0.0
	match state:
		"storm":
			if storm and storm.is_in_safe_zone(global_position):
				state = "explore"
				_pick_explore_target()
			else:
				if move_target == Vector3.ZERO:
					_pick_storm_target()
				_move_toward_target(delta, float(stats["speed"]))
		"loot":
			_update_loot_state(delta)
		"combat":
			_update_combat_state(delta)
		"retreat":
			_update_retreat_state(delta)
		"investigate":
			_update_investigate_state(delta)
		"rest":
			_update_rest_state(delta)
		_:
			_update_explore_state(delta)
	crouching = state == "rest" or (state == "combat" and cover_timer > 0.0 and reload_timer > 0.0)
	# Gravity and movement
	if not is_on_floor():
		velocity.y -= GRAVITY_FALL * delta
	else:
		if velocity.y < 0.0:
			velocity.y = 0.0
	move_and_slide()
	if game and game.world:
		global_position = game.world.clamp_to_island(global_position)
	if state == "explore" or state == "investigate" or state == "loot" or state == "storm":
		if is_on_floor() and global_position.distance_to(_last_pos) < 0.05:
			_stuck_timer += delta
			if _stuck_timer > 0.22 and jump_cooldown <= 0.0:
				try_jump()
			if _stuck_timer > 0.45 and not _vault_active:
				try_vault()
			if _stuck_timer > 1.2:
				_stuck_timer = 0.0
				if state == "loot":
					loot_seek_cooldown = 4.0
					loot_target = null
				if state == "investigate":
					investigate_timer = 0.0
				state = "explore"
				_pick_explore_target()
		else:
			_stuck_timer = 0.0
	_last_pos = global_position
	_animate(delta)


func _animate(delta: float) -> void:
	var horizontal := Vector2(velocity.x, velocity.z).length()
	var moving := horizontal > 0.35 and is_on_floor()
	var target_blend := clampf(horizontal / 4.5, 0.0, 1.0) if moving else 0.0
	_walk_blend = lerpf(_walk_blend, target_blend, 1.0 - exp(-10.0 * delta))
	if moving:
		_walk_phase += delta * (4.5 + horizontal * 1.5)
	_aim_blend = move_toward(_aim_blend, 1.0 if state == "combat" or state == "retreat" else 0.0, delta * 5.0)
	_fire_kick = maxf(0.0, _fire_kick - delta * 4.5)
	var swing := sin(_walk_phase) * 0.58 * _walk_blend
	if _leg_l and _leg_r:
		_leg_l.rotation.x = swing
		_leg_r.rotation.x = -swing
	if _arm_l and _arm_r:
		var arm_walk := sin(_walk_phase + PI) * 0.42 * _walk_blend * (1.0 - _aim_blend * 0.7)
		_arm_l.rotation.x = arm_walk + _aim_blend * 1.12
		_arm_l.rotation.z = -0.06 - _aim_blend * 0.28
		_arm_r.rotation.x = -arm_walk + _aim_blend * 1.28 + _fire_kick * 0.22
		_arm_r.rotation.z = 0.06 + _aim_blend * 0.2
	if _weapon_root:
		var bob := sin(_walk_phase * 2.0) * 0.025 * _walk_blend
		var target_pos := _weapon_base_pos + Vector3(-0.16 * _aim_blend, 0.12 * _aim_blend + bob, 0.05 * _aim_blend + _fire_kick * 0.16)
		_weapon_root.position = _weapon_root.position.lerp(target_pos, 1.0 - exp(-18.0 * delta))
		var target_rx := -0.08 * _aim_blend + _fire_kick * 0.28
		var target_rz := -0.1 * _aim_blend
		_weapon_root.rotation.x = lerp_angle(_weapon_root.rotation.x, target_rx, 1.0 - exp(-18.0 * delta))
		_weapon_root.rotation.z = lerp_angle(_weapon_root.rotation.z, target_rz, 1.0 - exp(-18.0 * delta))
	_flinch = maxf(0.0, _flinch - delta * 2.6)
	_crouch_blend = lerpf(_crouch_blend, 1.0 if crouching else 0.0, 1.0 - exp(-10.0 * delta))
	_slide_roll = lerpf(_slide_roll, -0.34 if sliding else 0.0, 1.0 - exp(-12.0 * delta))
	if _visual:
		_visual.position.y = sin(_walk_phase * 2.0) * 0.028 * _walk_blend - 0.02 * _crouch_blend
		var flinch_t := _flinch / 0.25
		_visual.rotation.x = -0.22 * flinch_t + (0.16 if sliding else 0.0)
		_visual.rotation.z = sin(_flinch * 42.0) * 0.06 * flinch_t + _slide_roll
		_visual.scale = Vector3(1.0, 1.0 - 0.22 * _crouch_blend, 1.0)


func _move_toward_target(delta: float, speed: float) -> void:
	var direction := Vector3.ZERO
	if nav_agent:
		if nav_agent.target_position.distance_to(move_target) > 0.7:
			nav_agent.target_position = move_target
		var next := nav_agent.get_next_path_position()
		direction = next - global_position
		direction.y = 0.0
		if direction.length() < 0.08:
			direction = move_target - global_position
			direction.y = 0.0
	if direction.length() < 0.2:
		direction = Vector3.ZERO
	else:
		direction = direction.normalized()
	var travel := global_position.distance_to(move_target)
	sprinting = not crouching and not sliding and (state == "storm" or state == "retreat" or travel > 10.0)
	var move_speed := speed * speed_scale
	if sprinting:
		move_speed *= SPRINT_MULT
	if crouching:
		move_speed *= CROUCH_MULT
	if sliding:
		move_speed = speed * speed_scale * SLIDE_SPEED_MULT
		direction = slide_dir
	if game and game.world and game.world.is_in_water(global_position):
		move_speed *= 0.65
	if not sliding and sprinting and direction != Vector3.ZERO:
		if slide_cooldown <= 0.0 and rng.randf() < delta * 0.45:
			try_slide(direction)
		elif jump_cooldown <= 0.0 and rng.randf() < delta * 0.18:
			try_jump()
	var target_velocity := direction * move_speed
	if nav_agent and nav_agent.avoidance_enabled:
		nav_agent.set_velocity(target_velocity)
		if _safe_velocity.length() > 0.05 or target_velocity.length() <= 0.05:
			target_velocity = _safe_velocity
	velocity.x = move_toward(velocity.x, target_velocity.x, 32.0 * delta)
	velocity.z = move_toward(velocity.z, target_velocity.z, 32.0 * delta)
	if direction != Vector3.ZERO and (state == "explore" or state == "loot" or state == "storm"):
		_face_direction(direction, delta)
	elif direction != Vector3.ZERO and state == "retreat":
		_face_direction(direction, delta)


func _face_direction(dir: Vector3, delta: float) -> void:
	var yaw := atan2(-dir.x, -dir.z)
	rotation.y = lerp_angle(rotation.y, yaw, 1.0 - exp(-12.0 * delta))


func _perceive() -> void:
	var space := get_world_3d().direct_space_state
	var eye := global_position + Vector3(0, 1.55, 0)
	var candidates: Array = []
	if game != null and game.get("enemies") != null:
		for node in game.enemies:
			if node != self and is_instance_valid(node) and node.alive:
				candidates.append(node)
	else:
		for node in get_tree().get_nodes_in_group("enemy"):
			if node != self and node.alive:
				candidates.append(node)
	if game != null and game.get("player") != null and is_instance_valid(game.player) and game.player.alive:
		candidates.append(game.player)
	else:
		for node in get_tree().get_nodes_in_group("player"):
			if node.alive:
				candidates.append(node)
	var best = null
	var best_score := -INF
	var view_range: float = stats["view"]
	for node in candidates:
		if not is_instance_valid(node):
			continue
		var dist := global_position.distance_to(node.global_position)
		if dist > view_range:
			continue
		var chest: Vector3 = node.global_position + Vector3(0, 1.15, 0)
		var query := PhysicsRayQueryParameters3D.create(eye, chest, 3, [get_rid()])
		query.collide_with_areas = false
		var hit := space.intersect_ray(query)
		if hit.is_empty() or hit["collider"] != node:
			continue
		var score := -dist
		if node == target:
			score += 10.0
		if node == last_attacker:
			score += 16.0
		if personality_id == "aggressive" and node.is_in_group("player"):
			score += view_range * 0.3
		if personality_id == "explorer" and node.is_in_group("enemy"):
			score += 4.0
		if score > best_score:
			best_score = score
			best = node
	if best != null:
		var dist := global_position.distance_to(best.global_position)
		var engage_range: float = float(stats["engage"]) * engage_scale
		if game != null and game.match_time < 20.0:
			engage_range *= 0.65
		var should_engage: bool = dist <= engage_range or best == last_attacker or (state == "combat" and best == target)
		if should_engage and not _is_storm_escaping():
			if best != target:
				target = best
				reaction_timer = rng.randf_range(0.45, 0.95) * reaction_scale
				strafe_timer = rng.randf_range(0.8, 2.0)
				strafe_dir = flank_sign
			target_visible = true
			last_seen_pos = best.global_position
			last_seen_time = 0.0
			if state != "combat" and state != "retreat":
				state = "combat"
				repath_timer = 0.0
		elif target == best:
			target_visible = true
			last_seen_pos = best.global_position
			last_seen_time = 0.0
	else:
		target_visible = false
	squad_near = game != null and game.has_method("count_allies_near") and game.count_allies_near(self, 22.0) > 0


func _is_storm_escaping() -> bool:
	var storm = game.storm
	if storm == null or not storm.active:
		return false
	return storm.is_outside(global_position)


func _update_explore_state(delta: float) -> void:
	if target_visible and target != null and not _is_storm_escaping():
		state = "combat"
		return
	if _try_rest_and_heal():
		return
	if _idle_time > 9.0 / maxf(pressure_scale, 0.25) and game != null and game.has_method("get_nearest_hunt_point"):
		var hunt: Vector3 = game.get_nearest_hunt_point(global_position, self, rng)
		if hunt != Vector3.ZERO:
			move_target = hunt
			move_retarget_timer = rng.randf_range(3.0, 5.5)
			_idle_time = 0.0
			return
	var search_radius: float = float(stats["loot_radius"])
	if game != null and game.match_time < 30.0:
		search_radius *= 1.25
	if loot_seek_cooldown <= 0.0 and loot_scan_timer <= 0.0 and game.loot_manager:
		loot_scan_timer = 0.25
		var loot = _find_best_loot(search_radius)
		if loot != null and loot.global_position.distance_to(global_position) > 1.4:
			loot_target = loot
			move_target = loot.global_position
			loot_state_timer = clampf(global_position.distance_to(loot.global_position) / maxf(float(stats["speed"]), 1.0) + 2.4, 2.4, 9.0)
			state = "loot"
			return
		elif loot != null:
			_consume_loot(loot)
			return
		var crate = _find_nearest_crate(maxf(search_radius * 1.15, 18.0))
		if crate != null:
			var crate_dist: float = global_position.distance_to(crate.global_position)
			if crate_dist > 2.6:
				move_target = crate.global_position
				move_retarget_timer = 3.0
				_move_toward_target(delta, float(stats["speed"]) * 1.02)
				return
			crate.open(game)
			loot_seek_cooldown = 0.0
			loot_scan_timer = 0.0
			return
	if move_target == Vector3.ZERO or global_position.distance_to(move_target) < 1.6 or move_retarget_timer <= 0.0:
		_pick_explore_target()
	_move_toward_target(delta, float(stats["speed"]))


func _weapon_value(wid: String, rarity_idx: int) -> float:
	var def := Weapons.get_def(wid)
	return Weapons.power_score(wid, rarity_idx) + float(def["range"]) * 0.16 + float(rarity_idx) * 0.8


func _find_best_loot(max_dist: float) -> Node3D:
	if game == null or game.loot_manager == null:
		return null
	var best: Node3D = null
	var best_score := -INF
	var cur_score := _weapon_value(str(weapon["id"]), int(weapon["rarity"]))
	var need_heal: bool = hp < 68.0 or heal_items <= 0
	var need_shield: bool = shield_val < 45.0 or shield_items <= 0
	var max_dist_sq := max_dist * max_dist
	for loot in game.loot_manager.loot_nodes:
		if not is_instance_valid(loot) or loot.collected:
			continue
		var dist_sq := global_position.distance_squared_to(loot.global_position)
		if dist_sq > max_dist_sq:
			continue
		var dist := sqrt(dist_sq)
		var score := -dist * 0.12
		match str(loot.kind):
			"weapon":
				var new_score := _weapon_value(str(loot.weapon_id), int(loot.rarity))
				if new_score <= cur_score + 0.5:
					continue
				score += 8.0 + minf((new_score - cur_score) * 0.04, 6.0)
			"attachment":
				var aid := str(loot.weapon_id)
				if aid == "extended_mag" and has_extended_mag:
					continue
				if aid == "grip" and has_grip:
					continue
				if aid == "laser" and has_laser:
					continue
				if aid == "muzzle_brake" and has_muzzle_brake:
					continue
				if aid == "speed_loader" and has_speed_loader:
					continue
				score += 7.0
			"health", "bandage":
				if not need_heal:
					continue
				score += 5.0
			"shield":
				if not need_shield:
					continue
				score += 5.0
			"ammo":
				score += 1.0
			_:
				continue
		if score > best_score:
			best_score = score
			best = loot
	return best


func _pick_explore_target() -> void:
	move_retarget_timer = rng.randf_range(6.0, 12.0)
	if game == null or game.world == null:
		return
	var storm = game.storm
	var center := Vector2(global_position.x, global_position.z)
	var radius := 34.0
	if storm and storm.active:
		center = storm.get_safe_center()
		radius = maxf(storm.get_safe_radius() * 0.8, 6.0)
	var late_game: bool = game.has_method("get_alive_count") and game.get_alive_count() <= 9
	if late_game and game.has_method("get_nearest_hunt_point"):
		var hunt: Vector3 = game.get_nearest_hunt_point(global_position, self, rng)
		if hunt != Vector3.ZERO:
			move_target = hunt
			move_retarget_timer = rng.randf_range(3.0, 5.5)
			return
	# Most of the time head for a landmark, so rivals use the whole island.
	var pois: Array = game.world.get_pois()
	if not pois.is_empty() and rng.randf() < 0.6:
		var options: Array = []
		for poi in pois:
			var p2: Vector2 = poi["pos2"]
			if p2.length() > game.world.get_play_radius() - 4.0:
				continue
			if storm and storm.active and p2.distance_to(center) > radius + 2.0:
				continue
			options.append(poi)
		if options.size() > 1 and _last_poi != "":
			var fresh: Array = []
			for opt in options:
				if str(opt.get("name", "")) != _last_poi:
					fresh.append(opt)
			if not fresh.is_empty():
				options = fresh
		if not options.is_empty():
			var poi: Dictionary = options[rng.randi_range(0, options.size() - 1)]
			var p2: Vector2 = poi["pos2"]
			_last_poi = str(poi.get("name", ""))
			var spread := minf(float(poi.get("r", 10.0)) * 0.55, 8.0)
			var target2 := p2 + Vector2(rng.randf_range(-spread, spread), rng.randf_range(-spread, spread))
			target2 = target2.limit_length(game.world.get_play_radius() - 3.0)
			move_target = Vector3(target2.x, 0.1, target2.y)
			return
	move_target = game.world.get_random_safe_point(center, radius)


func on_gunshot(origin: Vector3) -> void:
	if not alive or state == "combat" or state == "retreat" or state == "storm":
		return
	if global_position.distance_to(origin) > 58.0:
		return
	investigate_pos = origin
	investigate_timer = 8.0
	state = "investigate"
	move_target = origin
	move_retarget_timer = 2.0


func on_squad_call(source, new_target, pos: Vector3) -> void:
	if not alive or state == "storm" or state == "retreat" or source == self or not _is_alive(new_target):
		return
	last_seen_pos = pos
	if target == null:
		target = new_target
	if state == "explore" or state == "loot" or state == "investigate":
		var to_pos: Vector3 = pos - global_position
		to_pos.y = 0.0
		var dir: Vector3 = to_pos.normalized() if to_pos.length() > 0.1 else Vector3.FORWARD
		var side := Vector3(-dir.z, 0.0, dir.x) * flank_sign
		var flank: Vector3 = pos + side * rng.randf_range(4.0, 8.0) - dir * rng.randf_range(1.0, 4.0)
		if game and game.world:
			flank = game.world.clamp_to_island(flank)
		investigate_pos = flank
		investigate_timer = 6.0
		state = "investigate"
		move_target = investigate_pos
		move_retarget_timer = 2.0
		_idle_time = 0.0


func _update_investigate_state(delta: float) -> void:
	if target_visible and target != null and not _is_storm_escaping():
		state = "combat"
		return
	if _try_rest_and_heal():
		return
	if investigate_timer <= 0.0:
		state = "explore"
		_pick_explore_target()
		return
	move_target = investigate_pos
	if global_position.distance_to(investigate_pos) < 2.6:
		investigate_timer = minf(investigate_timer, 1.4)
	_move_toward_target(delta, float(stats["speed"]) * 1.08)


func _pick_storm_target() -> void:
	var storm = game.storm
	if storm == null or game.world == null:
		move_target = Vector3.ZERO
		return
	var radius: float = maxf(storm.get_safe_radius() * 0.7, 2.0)
	move_target = game.world.get_random_safe_point(storm.get_safe_center(), radius)


func _try_rest_and_heal() -> bool:
	if target_visible or hp <= 0.0:
		return false
	if hp < 62.0 and heal_items > 0:
		heal_items -= 1
		hp = minf(100.0, hp + 50.0)
		rest_timer = 1.1
		state = "rest"
		crouching = true
		sliding = false
		loot_target = null
		move_target = global_position
		return true
	if shield_val < 45.0 and shield_items > 0 and hp < 92.0:
		shield_items -= 1
		shield_val = minf(100.0, shield_val + 50.0)
		rest_timer = 1.1
		state = "rest"
		crouching = true
		sliding = false
		loot_target = null
		move_target = global_position
		return true
	return false


func _find_nearest_crate(max_dist: float) -> Node3D:
	var best: Node3D = null
	var best_dist := max_dist
	for node in get_tree().get_nodes_in_group("loot_crate"):
		if not is_instance_valid(node) or bool(node.get("opened")):
			continue
		var d: float = global_position.distance_to(node.global_position)
		if d < best_dist:
			best_dist = d
			best = node
	return best


func _update_rest_state(delta: float) -> void:
	rest_timer -= delta
	crouching = true
	velocity.x = move_toward(velocity.x, 0.0, 26.0 * delta)
	velocity.z = move_toward(velocity.z, 0.0, 26.0 * delta)
	if target_visible and target != null and not _is_storm_escaping():
		state = "combat"
		crouching = false
		repath_timer = 0.0
		return
	if rest_timer <= 0.0:
		state = "explore"
		crouching = false
		_pick_explore_target()


func _update_loot_state(delta: float) -> void:
	loot_state_timer -= delta
	if _try_rest_and_heal():
		return
	if loot_state_timer <= 0.0:
		loot_seek_cooldown = 4.0
		loot_target = null
		state = "explore"
		_pick_explore_target()
		return
	if target_visible and target != null and not _is_storm_escaping():
		state = "combat"
		return
	if not is_instance_valid(loot_target) or loot_target.collected:
		state = "explore"
		return
	move_target = loot_target.global_position
	if global_position.distance_to(move_target) < 1.6:
		_consume_loot(loot_target)
		loot_target = null
		state = "explore"
		_pick_explore_target()
		return
	_move_toward_target(delta, float(stats["speed"]))


func _consume_loot(loot) -> void:
	if not is_instance_valid(loot) or loot.collected:
		return
	loot_seek_cooldown = 1.0
	match loot.kind:
		"weapon":
			var new_score := _weapon_value(str(loot.weapon_id), int(loot.rarity))
			var old_score := _weapon_value(str(weapon["id"]), int(weapon["rarity"]))
			if new_score > old_score + 0.3:
				weapon = {"id": loot.weapon_id, "rarity": loot.rarity}
				ammo_in_mag = _mag_size()
				reload_timer = 0.0
				_burst_remaining = 0
				_burst_pause = 0.0
				_update_weapon_visual()
		"attachment":
			var aid := str(loot.weapon_id)
			if aid == "extended_mag" and not has_extended_mag:
				has_extended_mag = true
				attachments.append(aid)
				ammo_in_mag = _mag_size()
			elif aid == "grip" and not has_grip:
				has_grip = true
				attachments.append(aid)
			elif aid == "laser" and not has_laser:
				has_laser = true
				attachments.append(aid)
			elif aid == "muzzle_brake" and not has_muzzle_brake:
				has_muzzle_brake = true
				attachments.append(aid)
			elif aid == "speed_loader" and not has_speed_loader:
				has_speed_loader = true
				attachments.append(aid)
		"ammo":
			pass
		"health", "bandage":
			if hp < 55.0:
				hp = minf(100.0, hp + float(loot.amount))
			else:
				heal_items = mini(4, heal_items + 1)
		"shield":
			if shield_val < 40.0:
				shield_val = minf(100.0, shield_val + float(loot.amount))
			else:
				shield_items = mini(2, shield_items + 1)
	loot.collected = true
	game.loot_manager.remove_loot(loot)


func _update_combat_state(delta: float) -> void:
	if not _is_alive(target):
		target = null
		target_visible = false
		state = "explore"
		_pick_explore_target()
		return
	var to_target: Vector3 = target.global_position - global_position
	to_target.y = 0.0
	var dist: float = to_target.length()
	var dir: Vector3 = to_target.normalized() if dist > 0.01 else Vector3.FORWARD
	var hp_ratio := hp / 100.0
	if hp_ratio <= float(stats["heal_at"]) and (heal_items > 0 or shield_items > 0) and not _is_storm_escaping():
		if is_on_floor() and slide_cooldown <= 0.0:
			try_slide(dir)
		state = "retreat"
		retreat_timer = 2.4
		repath_timer = 0.0
		cover_timer = 0.0
		return
	# Look at the target when it is visible
	if target_visible:
		_face_direction(dir, delta)
		var yaw := atan2(-dir.x, -dir.z)
		rotation.y = lerp_angle(rotation.y, yaw, 1.0 - exp(-14.0 * delta))
	# Look for real cover when reloading or hurt; otherwise keep a good shooting spot.
	if cover_timer <= 0.0 and target_visible and target != null and (reload_timer > 0.0 or hp_ratio <= maxf(float(stats["heal_at"]) + 0.18, 0.5)):
		cover_timer = 2.4
		if game.world and game.world.has_method("find_cover_point"):
			cover_target = game.world.find_cover_point(global_position, target.global_position, 8.0)
	if cover_timer > 0.0 and cover_target != Vector3.ZERO:
		move_target = cover_target
	elif repath_timer <= 0.0:
		repath_timer = 0.4
		var preferred: float = stats["preferred"]
		if target_visible:
			if dist > preferred + 4.0:
				move_target = target.global_position
			elif dist < preferred * 0.5:
				var away: Vector3 = global_position - dir * (preferred * 0.8 + 4.0)
				move_target = game.world.clamp_to_island(away)
			else:
				if strafe_timer <= 0.0:
					strafe_timer = rng.randf_range(1.2, 2.6)
					if squad_near:
						strafe_dir = flank_sign
					elif rng.randf() < 0.55:
						strafe_dir = -strafe_dir
				var side: Vector3 = Vector3(-dir.z, 0.0, dir.x) * strafe_dir
				var spot: Vector3 = global_position + side * 7.0 + dir * (dist - preferred) * 0.6
				move_target = game.world.clamp_to_island(spot)
		else:
			move_target = last_seen_pos
	_move_toward_target(delta, float(stats["speed"]) * 0.88)
	# Shooting
	if reload_timer > 0.0:
		return
	if ammo_in_mag <= 0:
		_start_reload()
		return
	if not target_visible:
		if last_seen_time > 4.5:
			target = null
			state = "explore"
			_pick_explore_target()
		return
	if reaction_timer > 0.0 or fire_cooldown > 0.0:
		return
	var def := Weapons.get_def(str(weapon["id"]))
	if bool(def["auto"]):
		if _burst_pause > 0.0:
			return
		if _burst_remaining <= 0:
			_burst_remaining = rng.randi_range(3, 6)
	if dist > float(def["range"]) * 0.95:
		return
	_shoot_at(target)


func _update_retreat_state(delta: float) -> void:
	retreat_timer -= delta
	if _is_alive(target):
		var to_target: Vector3 = target.global_position - global_position
		to_target.y = 0.0
		var dir: Vector3 = to_target.normalized() if to_target.length() > 0.01 else Vector3.FORWARD
		var away: Vector3 = global_position - dir * 9.0
		move_target = game.world.clamp_to_island(away)
		if cover_timer <= 0.0 and game.world and game.world.has_method("find_cover_point"):
			cover_timer = 2.4
			cover_target = game.world.find_cover_point(global_position, target.global_position, 9.0)
		if cover_target != Vector3.ZERO:
			move_target = cover_target
		_face_direction(-dir, delta)
	else:
		repath_timer = 0.0
	_move_toward_target(delta, float(stats["speed"]) * 1.05)
	cover_target = Vector3.ZERO
	if retreat_timer <= 0.0:
		if heal_items > 0:
			heal_items -= 1
			hp = minf(100.0, hp + 50.0)
		elif shield_items > 0:
			shield_items -= 1
			shield_val = minf(100.0, shield_val + 50.0)
		if target_visible and _is_alive(target) and not _is_storm_escaping():
			state = "combat"
			reaction_timer = rng.randf_range(0.3, 0.6) * reaction_scale
		else:
			state = "explore"
			_pick_explore_target()


func _start_reload() -> void:
	var def := Weapons.get_def(str(weapon["id"]))
	var rar := Weapons.rarity(int(weapon.get("rarity", 0)))
	var reload_time := float(def["reload"]) * 1.15 * float(rar.get("reload_mult", 1.0))
	if has_speed_loader:
		reload_time *= 0.68
	reload_timer = reload_time
	ammo_in_mag = 0


func _finish_reload() -> void:
	ammo_in_mag = _mag_size()


func _shoot_at(tgt) -> void:
	var def := Weapons.get_def(str(weapon["id"]))
	var rar := Weapons.rarity(int(weapon["rarity"]))
	ammo_in_mag = maxi(0, ammo_in_mag - 1)
	fire_cooldown = 1.0 / (float(def["fire_rate"]) * fire_rate_scale)
	var eye := global_position + Vector3(0, 1.5, 0)
	var target_pos: Vector3 = tgt.global_position + Vector3(0, 1.1, 0)
	var target_vel: Vector3 = Vector3.ZERO
	if tgt.get("velocity") != null:
		target_vel = tgt.velocity
	var first_dist := eye.distance_to(target_pos)
	target_pos += target_vel * clampf(first_dist / 90.0, 0.0, 0.4) * 0.5
	var dist := eye.distance_to(target_pos)
	var base_dir := (target_pos - eye).normalized()
	_fire_kick = 1.0
	if game and game.has_method("spawn_muzzle_smoke"):
		game.spawn_muzzle_smoke(eye + base_dir * 0.9)
	var chance: float = float(stats["accuracy"]) * accuracy_scale * clampf(1.0 - dist / (float(stats["view"]) * 1.8), 0.25, 1.0)
	chance = minf(1.0, chance * (1.0 + (1.0 - float(rar.get("spread_mult", 1.0))) * 0.5))
	if has_laser:
		chance = minf(1.0, chance + 0.05)
	if has_grip:
		chance = minf(1.0, chance * 1.08)
	if has_muzzle_brake:
		chance = minf(1.0, chance * 1.04)
	var space := get_world_3d().direct_space_state
	for p in int(def["pellets"]):
		var dir := base_dir
		if rng.randf() > chance:
			var miss_yaw := rng.randf_range(-1.0, 1.0) * 0.16
			var miss_pitch := rng.randf_range(-1.0, 1.0) * 0.1
			dir = dir.rotated(Vector3.UP, miss_yaw).rotated(Vector3.RIGHT, miss_pitch).normalized()
		elif int(def["pellets"]) > 1:
			dir = dir.rotated(Vector3.UP, rng.randf_range(-1.0, 1.0) * 0.05).rotated(Vector3.RIGHT, rng.randf_range(-1.0, 1.0) * 0.05).normalized()
		var end_point := eye + dir * float(def["range"])
		var query := PhysicsRayQueryParameters3D.create(eye, end_point, 3, [get_rid()])
		query.collide_with_areas = false
		var hit := space.intersect_ray(query)
		if not hit.is_empty():
			end_point = hit["position"]
			var collider = hit["collider"]
			if collider and collider != self and collider.has_method("take_damage") and (collider.is_in_group("enemy") or collider.is_in_group("player")):
				var falloff := clampf(1.0 - (dist / maxf(float(def["range"]), 1.0)) * 0.5, 0.5, 1.0)
				var dmg := float(def["damage"]) * float(rar["mult"]) * damage_scale * falloff * rng.randf_range(0.85, 1.15)
				collider.take_damage(dmg, self, false)
		game.spawn_tracer(eye + dir * 0.6, end_point, true)
	if game.has_method("add_gunshot_blip"):
		game.add_gunshot_blip(global_position, false)
	var listener = game.player
	var volume := -12.0
	if listener and is_instance_valid(listener):
		var listener_dist: float = global_position.distance_to(listener.global_position)
		volume = clampf(-4.0 - listener_dist * 0.3, -28.0, -4.0)
	Sound.play_weapon(str(weapon["id"]), volume)
	if bool(def["auto"]):
		_burst_remaining -= 1
		if _burst_remaining <= 0:
			_burst_pause = rng.randf_range(0.35, 0.7)
	if ammo_in_mag <= 0:
		_start_reload()


func _is_alive(node) -> bool:
	return node != null and is_instance_valid(node) and node.get("alive") == true


func take_damage(amount: float, source = null, from_player: bool = false, was_headshot: bool = false) -> void:
	if not alive:
		return
	var remaining := amount
	if shield_val > 0.0:
		var absorbed := minf(shield_val, remaining)
		shield_val -= absorbed
		remaining -= absorbed
		if shield_val <= 0.0:
			Sound.play("shield_break", -9.0)
	hp -= remaining
	_hit_flash = 0.24 if was_headshot else 0.18
	_flinch = 0.48 if was_headshot else 0.25
	if was_headshot:
		_burst_pause = maxf(_burst_pause, 0.2)
	if source != null and is_instance_valid(source) and source != self:
		last_attacker = source
		if _is_alive(source) and not _is_storm_escaping():
			if target != source:
				target = source
				reaction_timer = minf(reaction_timer, 0.18)
				strafe_timer = rng.randf_range(0.6, 1.6)
			target_visible = true
			last_seen_pos = source.global_position
			last_seen_time = 0.0
			if state == "explore" or state == "loot" or state == "retreat" or state == "rest" or state == "investigate":
				state = "combat"
				crouching = false
				repath_timer = 0.0
	if hp <= 0.0:
		hp = 0.0
		_die(source)
		return
	# A quick reaction to being shot from an unseen direction.
	if source != null and from_player and not target_visible and state != "storm":
		_perceive()


func take_storm_damage(amount: float) -> void:
	if not alive:
		return
	hp -= amount
	if hp <= 0.0:
		hp = 0.0
		_die(null)


func _die(source) -> void:
	if not alive:
		return
	alive = false
	remove_from_group("enemy")
	if game:
		if game.loot_manager:
			game.loot_manager.spawn_drop(global_position, str(weapon["id"]), int(weapon["rarity"]), game.rng)
		game.on_enemy_died(self, source)
	died.emit(self, source)
	for child in get_children():
		if child is CollisionShape3D:
			child.set_deferred("disabled", true)
	if _visual:
		var fall := create_tween()
		fall.set_parallel(true)
		fall.tween_property(_visual, "rotation:x", (PI * 0.5) * (1.0 if rng.randf() < 0.5 else -1.0), 0.45)
		fall.tween_property(_visual, "position:y", -0.35, 0.45)
		fall.chain().tween_callback(queue_free)
	else:
		queue_free()


func get_health_ratio() -> float:
	return clampf(hp / 100.0, 0.0, 1.0)


func get_state_label() -> String:
	return state
