extends Node3D
## Compact school-safe P2P arena. Supports 2-4 player free-for-all duels and
## co-op bot waves over the Direct P2P channel. The host is authoritative for
## positions, shots, damage, loot, waves, the winner and the rematch series;
## guests mirror snapshots so every browser agrees.

const DuelNetScript := preload("res://scripts/duel_net.gd")
const RemoteRangerScript := preload("res://scripts/remote_ranger.gd")
const DuelTouchScript := preload("res://scripts/duel_touch.gd")
const MAIN_SCENE := "res://scenes/main.tscn"

var net
var local_id := 1
var _is_host := true
var _duel_mode := "duel"
var local_pos := Vector2.ZERO
var local_yaw := 0.0
var local_pitch := 0.0
var local_health := DuelNetScript.START_HEALTH
var local_score := 0
var _local_weapon := "pistol"
var _prev_local_health := DuelNetScript.START_HEALTH
var status := "playing"
var winner := 0
var coop_won := false
var input_enabled := true
var fire_cooldown := 0.0
var send_timer := 0.0
var snapshot_timer := 0.0
var tick_timer := 0.0
var _recoil := 0.0
var _cam_recoil_pitch := 0.0
var _cam_recoil_yaw := 0.0
var _hit_marker_timer := 0.0
var _damage_flash_timer := 0.0
var _rendered_map := ""

var camera: Camera3D
var remote: Node3D
var remote_nodes: Dictionary = {}
var bot_nodes: Dictionary = {}
var loot_nodes: Array = []
var _arena_nodes: Array = []
var _duel_mats: Dictionary = {}
var _duel_meshes: Dictionary = {}
var weapon_view: MeshInstance3D
var _tracers: Array = []

var hud_root: Control
var health_label: Label
var weapon_label: Label
var score_label: Label
var status_label: Label
var help_label: Label
var crosshair_label: Label
var hit_marker: Label
var damage_flash: ColorRect
var leave_button: Button
var overlay: Control
var overlay_title: Label
var overlay_sub: Label
var rematch_button: Button
var menu_button: Button
var touch_layer: Control


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if Sound:
		Sound.stop_menu_music()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_is_host = Lobby.p2p_role != "guest"
	if _is_host:
		local_id = 1
	else:
		local_id = int(Lobby.client_id)
		if local_id < 2 or local_id > 4:
			local_id = 2
	_duel_mode = str(Lobby.duel_mode)
	if not (_duel_mode in ["duel", "coop", "survival"]):
		_duel_mode = "duel"
	net = DuelNetScript.new()
	if _is_host:
		var count := maxi(2 if _duel_mode == "duel" else 1, int(Lobby.duel_player_count))
		net.setup_host(Lobby.duel_seed, false, Lobby.duel_map, _duel_mode, count)
	else:
		var count := maxi(1, int(Lobby.duel_player_count))
		net.reset_guest(Lobby.duel_map, _duel_mode, count)
	_build_environment()
	_build_camera()
	_build_hud()
	_rebuild_arena()
	_sync_local_from_net(true)
	_prev_local_health = local_health
	_update_remote_players()
	_update_bots()
	_update_loot_visuals()
	_refresh_hud()
	_sync_overlay()
	if _is_host:
		_send_snapshot()


func _now() -> float:
	return Time.get_ticks_msec() / 1000.0


func _send(obj: Dictionary) -> void:
	if Lobby != null:
		Lobby.send_p2p_message(obj)


func _send_snapshot() -> void:
	_send(net.snapshot())


func _player_name(player_id: int) -> String:
	if player_id == local_id:
		if Lobby != null and Lobby.player_name != "":
			return Lobby.player_name
		return "You"
	if Lobby != null:
		for entry in Lobby.players:
			if int(entry.get("id", -1)) == player_id:
				return str(entry.get("name", "Friend %d" % player_id))
	return "Friend %d" % player_id


func _player_color(player_id: int) -> Color:
	var characters: Array = Settings.CHARACTERS
	var entry: Dictionary = characters[absi(hash(_player_name(player_id)) + player_id) % characters.size()]
	return entry["color"]


func _build_environment() -> void:
	var env_node := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.16, 0.37, 0.74)
	sky_mat.sky_horizon_color = Color(0.96, 0.76, 0.55)
	sky_mat.ground_bottom_color = Color(0.18, 0.28, 0.36)
	sky_mat.ground_horizon_color = Color(0.72, 0.62, 0.52)
	sky_mat.sun_angle_max = 22.0
	sky_mat.sun_curve = 0.12
	sky.sky_material = sky_mat
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.78
	env.fog_enabled = true
	env.fog_light_color = Color(0.86, 0.8, 0.74)
	env.fog_density = 0.0025
	env.fog_sky_affect = 0.25
	env_node.environment = env
	add_child(env_node)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50.0, -35.0, 0.0)
	sun.light_color = Color(1.0, 0.93, 0.8)
	sun.light_energy = 1.2
	sun.shadow_enabled = Settings.shadows
	sun.directional_shadow_max_distance = 55.0
	add_child(sun)
	var fill := DirectionalLight3D.new()
	fill.rotation_degrees = Vector3(-28.0, 140.0, 0.0)
	fill.light_color = Color(0.64, 0.78, 1.0)
	fill.light_energy = 0.32
	fill.shadow_enabled = false
	add_child(fill)


func _material_for_color(color: Color, emissive: bool = false) -> StandardMaterial3D:
	var key := color.to_html() + ("|e" if emissive else "")
	if _duel_mats.has(key):
		return _duel_mats[key]
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.82
	if emissive:
		mat.emission_enabled = true
		mat.emission = color
		mat.emission_energy_multiplier = 1.2
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED if color.a > 0.99 else BaseMaterial3D.SHADING_MODE_UNSHADED
	_duel_mats[key] = mat
	return mat


func _add_box(pos: Vector3, size: Vector3, color: Color) -> MeshInstance3D:
	var mesh: BoxMesh = _duel_meshes.get(str(size))
	if mesh == null:
		mesh = BoxMesh.new()
		mesh.size = size
		_duel_meshes[str(size)] = mesh
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _material_for_color(color)
	mi.position = pos
	add_child(mi)
	_arena_nodes.append(mi)
	return mi


func _add_round(pos: Vector3, radius: float, height: float, color: Color, emissive: bool = false, segments: int = 14) -> MeshInstance3D:
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = segments
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _material_for_color(color, emissive)
	mi.position = pos
	add_child(mi)
	_arena_nodes.append(mi)
	return mi


func _add_tree(pos: Vector3, scale_factor: float, leaf: Color, trunk: Color) -> void:
	var trunk_node := _add_round(pos + Vector3(0, 1.2 * scale_factor, 0), 0.32 * scale_factor, 2.4 * scale_factor, trunk, false, 6)
	var mids := _add_round(pos + Vector3(0, 3.4 * scale_factor, 0), 1.8 * scale_factor, 2.8 * scale_factor, leaf, false, 7)
	var top := _add_round(pos + Vector3(0, 5.2 * scale_factor, 0), 1.2 * scale_factor, 2.2 * scale_factor, leaf.lightened(0.08), false, 6)
	for node in [trunk_node, mids, top]:
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _rebuild_arena() -> void:
	for node in _arena_nodes:
		if is_instance_valid(node):
			node.queue_free()
	_arena_nodes.clear()
	for node in loot_nodes:
		if is_instance_valid(node):
			node.queue_free()
	loot_nodes.clear()
	_rendered_map = net.map_id
	var floor_col := Color(0.32, 0.55, 0.4)
	var path_col := Color(0.8, 0.73, 0.58)
	var accent := Color(0.95, 0.76, 0.34)
	var leaf_col := Color(0.2, 0.56, 0.34)
	if net.map_id == "depot":
		floor_col = Color(0.42, 0.44, 0.5)
		path_col = Color(0.62, 0.6, 0.52)
		accent = Color(0.95, 0.56, 0.24)
		leaf_col = Color(0.3, 0.46, 0.34)
	elif net.map_id == "towers":
		floor_col = Color(0.4, 0.5, 0.38)
		path_col = Color(0.68, 0.64, 0.56)
		accent = Color(0.72, 0.5, 0.95)
		leaf_col = Color(0.24, 0.5, 0.36)
	elif net.map_id == "island_cove":
		floor_col = Color(0.78, 0.68, 0.46)
		path_col = Color(0.88, 0.8, 0.62)
		accent = Color(0.24, 0.78, 0.84)
		leaf_col = Color(0.22, 0.62, 0.4)
	var arena_size := DuelNetScript.ARENA_HALF * 2.0 + 1.2
	# Exterior backdrop: ground, water cove and trees around the walls.
	if net.map_id == "island_cove":
		_add_box(Vector3(0.0, -0.32, 0.0), Vector3(140.0, 0.1, 140.0), Color(0.16, 0.52, 0.72))
		for i in 8:
			var ang := TAU * float(i) / 8.0 + 0.3
			var dist := 16.0 + float(i % 2) * 4.5
			var tp := Vector3(cos(ang) * dist, 0.0, sin(ang) * dist)
			_add_round(tp + Vector3(0, -0.08, 0), 2.2, 0.35, Color(0.92, 0.84, 0.62), false, 8)
			_add_tree(tp, 1.15 + float(i % 3) * 0.15, leaf_col, Color(0.5, 0.36, 0.22))
	else:
		_add_box(Vector3(0.0, -0.42, 0.0), Vector3(90.0, 0.4, 90.0), floor_col.darkened(0.22))
		for i in 10:
			var ang := TAU * float(i) / 10.0 + 0.25
			var dist := 15.5 + float(i % 3) * 2.4
			_add_tree(Vector3(cos(ang) * dist, -0.2, sin(ang) * dist), 1.1 + float(i % 4) * 0.18, leaf_col, Color(0.48, 0.34, 0.22))
		for i in 4:
			var ang2 := TAU * float(i) / 4.0 + 0.7
			_add_box(Vector3(cos(ang2) * 26.0, 2.2, sin(ang2) * 26.0), Vector3(7.0, 4.4, 6.0), floor_col.darkened(0.12))
	# Arena floor with paths, corner tiles and a centre ring.
	_add_box(Vector3(0.0, -0.2, 0.0), Vector3(arena_size, 0.4, arena_size), floor_col)
	_add_box(Vector3(0.0, 0.02, 0.0), Vector3(arena_size - 1.6, 0.03, 2.3), path_col)
	_add_box(Vector3(0.0, 0.02, 0.0), Vector3(2.3, 0.03, arena_size - 1.6), path_col)
	_add_round(Vector3(0.0, 0.025, 0.0), 2.6, 0.03, floor_col.lightened(0.12), false, 24)
	_add_round(Vector3(0.0, 0.04, 0.0), 1.85, 0.03, accent.lightened(0.25), false, 24)
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_add_box(Vector3(sx * (DuelNetScript.ARENA_HALF - 1.5), 0.02, sz * (DuelNetScript.ARENA_HALF - 1.5)), Vector3(2.4, 0.03, 2.4), floor_col.darkened(0.12))
	var wall_color := Color(0.72, 0.66, 0.55)
	var wall_h := 2.8
	var t := 0.5
	_add_box(Vector3(0.0, wall_h * 0.5, -DuelNetScript.ARENA_HALF - t * 0.5), Vector3(arena_size, wall_h, t), wall_color)
	_add_box(Vector3(0.0, wall_h * 0.5, DuelNetScript.ARENA_HALF + t * 0.5), Vector3(arena_size, wall_h, t), wall_color)
	_add_box(Vector3(-DuelNetScript.ARENA_HALF - t * 0.5, wall_h * 0.5, 0.0), Vector3(t, wall_h, arena_size), wall_color)
	_add_box(Vector3(DuelNetScript.ARENA_HALF + t * 0.5, wall_h * 0.5, 0.0), Vector3(t, wall_h, arena_size), wall_color)
	# Wall top trim, corner towers with glowing lanterns and flags.
	for edge in [[Vector3(0.0, wall_h + 0.06, -DuelNetScript.ARENA_HALF - t * 0.5), Vector3(arena_size, 0.14, t + 0.08)],
			[Vector3(0.0, wall_h + 0.06, DuelNetScript.ARENA_HALF + t * 0.5), Vector3(arena_size, 0.14, t + 0.08)],
			[Vector3(-DuelNetScript.ARENA_HALF - t * 0.5, wall_h + 0.06, 0.0), Vector3(t + 0.08, 0.14, arena_size)],
			[Vector3(DuelNetScript.ARENA_HALF + t * 0.5, wall_h + 0.06, 0.0), Vector3(t + 0.08, 0.14, arena_size)]]:
		var edge_pos: Vector3 = edge[0]
		var edge_size: Vector3 = edge[1]
		_add_box(edge_pos, edge_size, accent.darkened(0.08))
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			var cp := Vector3(sx * (DuelNetScript.ARENA_HALF + 0.15), 1.9, sz * (DuelNetScript.ARENA_HALF + 0.15))
			_add_box(cp, Vector3(1.0, 3.8, 1.0), wall_color.darkened(0.16))
			_add_box(cp + Vector3(0, 1.98, 0), Vector3(1.24, 0.16, 1.24), accent.darkened(0.1))
			_add_round(cp + Vector3(0, 2.35, 0), 0.34, 0.36, accent.lightened(0.25), true, 10)
			_add_box(cp + Vector3(-sx * 0.0, 2.95, 0.0), Vector3(0.1, 1.4, 0.1), Color(0.78, 0.74, 0.66))
			_add_box(cp + Vector3(0.0, 3.42, 0.0), Vector3(0.08, 0.62, 0.95), accent)
	var cover_col := Color(0.56, 0.44, 0.32)
	if net.map_id == "depot":
		cover_col = Color(0.4, 0.48, 0.55)
	elif net.map_id == "towers":
		cover_col = Color(0.5, 0.44, 0.58)
	elif net.map_id == "island_cove":
		cover_col = Color(0.6, 0.45, 0.28)
	for box in net.cover:
		var pos := Vector3(float(box["x"]), float(box["h"]) * 0.5, float(box["z"]))
		var size := Vector3(float(box["w"]), float(box["h"]), float(box["d"]))
		_add_box(pos, size, cover_col)
		_add_box(pos + Vector3(0, size.y * 0.5 + 0.05, 0), Vector3(size.x + 0.12, 0.12, size.z + 0.12), accent.darkened(0.18))
	_build_loot_visuals()
	_update_loot_visuals()


func _build_loot_visuals() -> void:
	for node in loot_nodes:
		if is_instance_valid(node):
			node.queue_free()
	loot_nodes.clear()
	for item in net.loot:
		var node := Node3D.new()
		node.position = Vector3(float(item["x"]), 0.0, float(item["z"]))
		var is_health := str(item.get("kind", "health")) == "health"
		var pad := MeshInstance3D.new()
		var mesh := CylinderMesh.new()
		mesh.top_radius = 0.42
		mesh.bottom_radius = 0.42
		mesh.height = 0.14
		pad.mesh = mesh
		var mat := StandardMaterial3D.new()
		if is_health:
			mat.albedo_color = Color(0.22, 0.86, 0.52)
			mat.emission_enabled = true
			mat.emission = Color(0.18, 0.75, 0.42)
			mat.emission_energy_multiplier = 0.7
		else:
			mat.albedo_color = Color(0.95, 0.72, 0.22)
			mat.emission_enabled = true
			mat.emission = Color(0.85, 0.55, 0.12)
			mat.emission_energy_multiplier = 0.7
		pad.material_override = mat
		pad.position = Vector3(0.0, 0.07, 0.0)
		node.add_child(pad)
		var mark := Label3D.new()
		if is_health:
			mark.text = "+35"
			mark.modulate = Color(0.9, 1.0, 0.92)
		else:
			mark.text = str(net.weapon_def(str(item.get("weapon", "")))["name"]).to_upper()
			mark.modulate = Color(1.0, 0.94, 0.78)
		mark.font_size = 48 if is_health else 34
		mark.pixel_size = 0.012
		mark.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		mark.outline_size = 8
		mark.outline_modulate = Color(0.05, 0.07, 0.1)
		mark.position = Vector3(0.0, 0.65, 0.0)
		node.add_child(mark)
		add_child(node)
		loot_nodes.append(node)


func _update_loot_visuals() -> void:
	for i in loot_nodes.size():
		if i < net.loot.size() and is_instance_valid(loot_nodes[i]):
			loot_nodes[i].visible = bool(net.loot[i]["active"])


func _build_camera() -> void:
	camera = Camera3D.new()
	camera.fov = clampf(Settings.fov, 60.0, 100.0)
	camera.current = true
	add_child(camera)
	weapon_view = MeshInstance3D.new()
	var gun_mesh := BoxMesh.new()
	gun_mesh.size = Vector3(0.12, 0.12, 0.52)
	weapon_view.mesh = gun_mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.18, 0.2, 0.26)
	mat.roughness = 0.45
	weapon_view.material_override = mat
	weapon_view.position = Vector3(0.3, -0.24, -0.52)
	camera.add_child(weapon_view)
	_update_camera()


func _update_camera() -> void:
	if camera == null:
		return
	camera.position = Vector3(local_pos.x, DuelNetScript.EYE_HEIGHT, local_pos.y)
	camera.rotation = Vector3(local_pitch + _cam_recoil_pitch, local_yaw + _cam_recoil_yaw, 0.0)
	if weapon_view:
		weapon_view.position = Vector3(0.3, -0.24, -0.52 + _recoil * 0.12)


func _update_remote_players() -> void:
	for pid in net.players:
		if pid == local_id:
			continue
		var node = remote_nodes.get(pid)
		if node == null or not is_instance_valid(node):
			node = RemoteRangerScript.new()
			add_child(node)
			node.setup(_player_name(pid), _player_color(pid))
			remote_nodes[pid] = node
		var p: Dictionary = net.players[pid]
		var pos: Vector2 = p["pos"]
		node.apply_state(Vector3(pos.x, 0.0, pos.y), float(p["yaw"]), float(p["health"]), str(p.get("weapon", "pistol")))
		if not node.visible:
			node.visible = true
	for pid in remote_nodes.keys():
		if not net.players.has(pid) or pid == local_id:
			var old = remote_nodes[pid]
			if is_instance_valid(old):
				old.queue_free()
			remote_nodes.erase(pid)
	if not remote_nodes.is_empty():
		remote = remote_nodes.values()[0]
	elif remote == null:
		remote = RemoteRangerScript.new()
		add_child(remote)
		remote.setup("Friend", Color(0.95, 0.55, 0.4))
		remote.visible = false


func _update_bots() -> void:
	var live_ids: Dictionary = {}
	for bot in net.bots:
		var bid := int(bot["id"])
		live_ids[bid] = true
		if not bool(bot["alive"]):
			continue
		var node = bot_nodes.get(bid)
		if node == null or not is_instance_valid(node):
			node = RemoteRangerScript.new()
			add_child(node)
			node.setup("Rift Bot %d" % bid, Color(0.82, 0.36, 0.88))
			bot_nodes[bid] = node
		var pos: Vector2 = bot["pos"]
		node.apply_state(Vector3(pos.x, 0.0, pos.y), float(bot["yaw"]), float(bot["health"]))
	for bid in bot_nodes.keys():
		if not live_ids.has(bid):
			var old = bot_nodes[bid]
			if is_instance_valid(old):
				old.queue_free()
			bot_nodes.erase(bid)


func _hud_card_style(accent: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.05, 0.08, 0.16, 0.82)
	sb.border_color = accent
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(14)
	sb.content_margin_left = 16.0
	sb.content_margin_right = 16.0
	sb.content_margin_top = 10.0
	sb.content_margin_bottom = 10.0
	sb.anti_aliasing = true
	sb.shadow_color = Color(0.0, 0.02, 0.06, 0.32)
	sb.shadow_size = 7
	sb.shadow_offset = Vector2(0.0, 3.0)
	return sb


func _build_hud() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 10
	add_child(layer)
	hud_root = Control.new()
	hud_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(hud_root)

	damage_flash = ColorRect.new()
	damage_flash.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	damage_flash.color = Color(0.95, 0.2, 0.2, 0.0)
	damage_flash.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_root.add_child(damage_flash)

	var left_panel := PanelContainer.new()
	left_panel.add_theme_stylebox_override("panel", _hud_card_style(Color(0.5, 0.85, 1.0, 0.55)))
	left_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	left_panel.set_anchors_preset(Control.PRESET_TOP_LEFT)
	left_panel.offset_left = 16.0
	left_panel.offset_top = 14.0
	hud_root.add_child(left_panel)
	var left_box := VBoxContainer.new()
	left_box.add_theme_constant_override("separation", 2)
	left_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	left_panel.add_child(left_box)
	health_label = _make_label("Health 100", 22, Color(0.86, 1.0, 0.9))
	left_box.add_child(health_label)
	weapon_label = _make_label("Ranger Pistol", 16, Color(1.0, 0.9, 0.65))
	left_box.add_child(weapon_label)

	var top_panel := PanelContainer.new()
	top_panel.add_theme_stylebox_override("panel", _hud_card_style(Color(1.0, 0.82, 0.35, 0.55)))
	top_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_panel.set_anchors_preset(Control.PRESET_CENTER_TOP)
	top_panel.offset_left = -430.0
	top_panel.offset_right = 430.0
	top_panel.offset_top = 10.0
	hud_root.add_child(top_panel)
	var top_box := VBoxContainer.new()
	top_box.add_theme_constant_override("separation", 2)
	top_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_panel.add_child(top_box)
	score_label = _make_label("", 22, Color(1.0, 0.93, 0.66))
	score_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	top_box.add_child(score_label)
	status_label = _make_label("", 17, Color(1.0, 0.86, 0.6))
	status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	top_box.add_child(status_label)

	crosshair_label = _make_label("+", 30, Settings.get_crosshair_color())
	crosshair_label.set_anchors_preset(Control.PRESET_CENTER)
	crosshair_label.offset_left = -24.0
	crosshair_label.offset_right = 24.0
	crosshair_label.offset_top = -24.0
	crosshair_label.offset_bottom = 24.0
	crosshair_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	crosshair_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	hud_root.add_child(crosshair_label)

	hit_marker = _make_label("X", 30, Color(1.0, 0.42, 0.38))
	hit_marker.set_anchors_preset(Control.PRESET_CENTER)
	hit_marker.offset_left = -26.0
	hit_marker.offset_right = 26.0
	hit_marker.offset_top = -26.0
	hit_marker.offset_bottom = 26.0
	hit_marker.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hit_marker.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	hit_marker.visible = false
	hud_root.add_child(hit_marker)

	help_label = _make_label(Settings.CONTROL_HELP_DUEL, 13, Color(0.9, 0.95, 1.0))
	help_label.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	help_label.offset_left = -560.0
	help_label.offset_right = 560.0
	help_label.offset_top = -46.0
	help_label.offset_bottom = -16.0
	help_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud_root.add_child(help_label)

	leave_button = _make_button("Leave", Color(0.55, 0.75, 1.0))
	leave_button.custom_minimum_size = Vector2(90, 34)
	leave_button.add_theme_font_size_override("font_size", 14)
	leave_button.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	leave_button.offset_left = -112.0
	leave_button.offset_right = -20.0
	leave_button.offset_top = 16.0
	leave_button.offset_bottom = 50.0
	leave_button.pressed.connect(_on_menu_pressed)
	hud_root.add_child(leave_button)

	touch_layer = DuelTouchScript.new()
	hud_root.add_child(touch_layer)

	overlay = Control.new()
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	overlay.visible = false
	hud_root.add_child(overlay)
	var dim := ColorRect.new()
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.03, 0.05, 0.11, 0.72)
	overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(center)
	var panel := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.06, 0.09, 0.17, 0.97)
	style.border_color = Color(1.0, 0.82, 0.35, 0.55)
	style.set_border_width_all(2)
	style.set_corner_radius_all(20)
	style.content_margin_left = 28.0
	style.content_margin_right = 28.0
	style.content_margin_top = 24.0
	style.content_margin_bottom = 24.0
	style.anti_aliasing = true
	style.shadow_color = Color(0.0, 0.02, 0.06, 0.4)
	style.shadow_size = 12
	style.shadow_offset = Vector2(0.0, 5.0)
	panel.add_theme_stylebox_override("panel", style)
	center.add_child(panel)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 12)
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	panel.add_child(box)
	overlay_title = _make_label("", 32, Color(1.0, 0.93, 0.66))
	overlay_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(overlay_title)
	overlay_sub = _make_label("", 16, Color(0.88, 0.94, 1.0))
	overlay_sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	overlay_sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	overlay_sub.custom_minimum_size = Vector2(460, 0)
	box.add_child(overlay_sub)
	rematch_button = _make_button("Rematch", Color(1.0, 0.82, 0.32))
	rematch_button.pressed.connect(_on_rematch_pressed)
	box.add_child(rematch_button)
	menu_button = _make_button("Main Menu", Color(0.55, 0.75, 1.0))
	menu_button.pressed.connect(_on_menu_pressed)
	box.add_child(menu_button)


func _make_label(text: String, font_size: int, color: Color) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", color)
	label.add_theme_color_override("font_outline_color", Color(0.05, 0.07, 0.12))
	label.add_theme_constant_override("outline_size", 6)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label


func _make_button(text: String, color: Color) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(240, 46)
	button.add_theme_font_size_override("font_size", 18)
	button.add_theme_color_override("font_color", Color(0.08, 0.1, 0.16))
	button.add_theme_color_override("font_hover_color", Color(0.08, 0.1, 0.16))
	button.add_theme_color_override("font_focus_color", Color(0.08, 0.1, 0.16))
	var normal := StyleBoxFlat.new()
	normal.bg_color = color
	normal.set_corner_radius_all(12)
	normal.content_margin_left = 12.0
	normal.content_margin_right = 12.0
	normal.content_margin_top = 8.0
	normal.content_margin_bottom = 8.0
	normal.border_color = color.lightened(0.3)
	normal.set_border_width_all(1)
	normal.shadow_color = Color(0.0, 0.02, 0.06, 0.28)
	normal.shadow_size = 5
	normal.shadow_offset = Vector2(0.0, 2.0)
	button.add_theme_stylebox_override("normal", normal)
	var hover := normal.duplicate()
	hover.bg_color = color.lightened(0.18)
	button.add_theme_stylebox_override("hover", hover)
	button.add_theme_stylebox_override("pressed", hover)
	var focus := normal.duplicate()
	focus.border_color = Color(1, 1, 1, 0.92)
	focus.set_border_width_all(2)
	button.add_theme_stylebox_override("focus", focus)
	button.focus_mode = Control.FOCUS_ALL
	return button


func _join_parts(items: Array) -> String:
	return "   ".join(PackedStringArray(items))


func _alive_bot_count() -> int:
	var count := 0
	for bot in net.bots:
		if bool(bot["alive"]):
			count += 1
	return count


func _refresh_hud() -> void:
	if health_label:
		health_label.text = "Health %d" % maxi(0, local_health)
	if weapon_label:
		weapon_label.text = str(net.weapon_def(_local_weapon)["name"])
	_update_weapon_view()
	if crosshair_label:
		crosshair_label.add_theme_color_override("font_color", Settings.get_crosshair_color())
	if score_label:
		if net.mode == "survival":
			score_label.text = "Survival Wave %d   Bots %d" % [net.wave, _alive_bot_count()]
		elif net.mode == "coop":
			score_label.text = "Wave %d/%d   Bots %d" % [net.wave, net.max_waves, _alive_bot_count()]
		else:
			var parts: Array = []
			for pid in net.players:
				var label := "You" if int(pid) == local_id else _player_name(int(pid))
				parts.append("%s %d" % [label, int(net.players[pid]["score"])])
			score_label.text = _join_parts(parts)
	if status_label:
		if net.mode == "survival":
			var down_extra := "  |  You are down" if (local_health <= 0 and net.status == "playing") else ""
			status_label.text = "%s  |  Co-op Island Survival  |  Match %d%s" % [net.map_title(), net.match_number, down_extra]
		elif net.mode == "coop":
			var status_extra := ""
			if local_health <= 0 and net.status == "playing":
				status_extra = "  |  You are down"
			status_label.text = "%s  |  Co-op bot waves  |  Match %d%s" % [net.map_title(), net.match_number, status_extra]
		else:
			var series_parts: Array = []
			for pid in net.players:
				var label := "You" if int(pid) == local_id else _player_name(int(pid))
				series_parts.append("%s %d" % [label, int(net.series_wins.get(int(pid), 0))])
			status_label.text = "%s  |  Match %d  |  Series: %s" % [net.map_title(), net.match_number, ", ".join(PackedStringArray(series_parts))]
	if rematch_button:
		rematch_button.visible = _is_host and status == "over"
	if touch_layer:
		touch_layer.queue_redraw()


func _update_weapon_view() -> void:
	if weapon_view == null:
		return
	var mesh := weapon_view.mesh as BoxMesh
	if mesh == null:
		return
	var size := Vector3(0.12, 0.12, 0.52)
	var col := Color(0.18, 0.2, 0.26)
	match _local_weapon:
		"rifle":
			size = Vector3(0.11, 0.12, 0.68)
			col = Color(0.2, 0.3, 0.38)
		"shotgun":
			size = Vector3(0.15, 0.13, 0.62)
			col = Color(0.36, 0.25, 0.18)
		"sniper":
			size = Vector3(0.1, 0.11, 0.96)
			col = Color(0.18, 0.24, 0.42)
	mesh.size = size
	var mat := weapon_view.material_override as StandardMaterial3D
	if mat != null:
		mat.albedo_color = col


func _sync_local_from_net(snap_local: bool) -> void:
	if not net.players.has(local_id):
		return
	var me: Dictionary = net.players[local_id]
	if snap_local:
		local_pos = me["pos"]
		local_yaw = float(me["yaw"])
		local_pitch = 0.0
	local_health = int(me["health"])
	local_score = int(me["score"])
	_local_weapon = str(me.get("weapon", "pistol"))
	if local_health < _prev_local_health - 4:
		_damage_flash_timer = 0.35
		Sound.play("hurt")
	_prev_local_health = local_health
	status = net.status
	winner = net.winner
	coop_won = net.coop_won
	if _rendered_map != net.map_id:
		_rebuild_arena()
	_update_remote_players()
	_update_bots()
	_update_loot_visuals()
	_refresh_hud()
	_sync_overlay()


func _sync_state_from_net(snap_local: bool) -> void:
	if snap_local and net.players.has(local_id):
		local_pos = net.players[local_id]["pos"]
		local_yaw = float(net.players[local_id]["yaw"])
	_sync_local_from_net(snap_local)


func _update_from_snapshot(data: Dictionary) -> void:
	if not net.apply_snapshot(data):
		return
	if _rendered_map != net.map_id:
		_rebuild_arena()
	if net.players.has(local_id):
		var me: Dictionary = net.players[local_id]
		local_health = int(me["health"])
		local_score = int(me["score"])
		_local_weapon = str(me.get("weapon", "pistol"))
		var authoritative: Vector2 = me["pos"]
		var diff := authoritative - local_pos
		if diff.length() > 3.0:
			local_pos = authoritative
		elif diff.length() > 0.35:
			local_pos = local_pos.lerp(authoritative, 0.25)
		if local_health < _prev_local_health - 4:
			_damage_flash_timer = 0.35
			Sound.play("hurt")
		_prev_local_health = local_health
	status = net.status
	winner = net.winner
	coop_won = net.coop_won
	_update_remote_players()
	_update_bots()
	_update_loot_visuals()
	_refresh_hud()
	_sync_overlay()


func _sync_overlay() -> void:
	if overlay == null:
		return
	if status == "over":
		overlay.visible = true
		if net.mode == "survival":
			overlay_title.text = "Overrun!"
			overlay_sub.text = "You survived to wave %d. " % net.wave + ("Press Rematch to try again." if _is_host else "Waiting for the host to start a rematch.")
		elif net.mode == "coop":
			overlay_title.text = "Waves cleared!" if coop_won else "Overrun!"
			if coop_won:
				overlay_sub.text = "All %d waves cleared. " % net.max_waves + ("Press Rematch for a new map." if _is_host else "Waiting for the host to start a rematch.")
			else:
				overlay_sub.text = "The rift bots took the arena. " + ("Press Rematch to try again." if _is_host else "Waiting for the host to start a rematch.")
		else:
			var won := winner == local_id
			var winner_name := "You" if won else _player_name(winner)
			overlay_title.text = "You win!" if won else "%s wins" % winner_name
			var series_parts: Array = []
			for pid in net.players:
				var label := "You" if int(pid) == local_id else _player_name(int(pid))
				series_parts.append("%s %d" % [label, int(net.series_wins.get(int(pid), 0))])
			var series_text := ", ".join(PackedStringArray(series_parts))
			var tail := "Press Rematch for the next map." if _is_host else "Waiting for the host to start a rematch."
			overlay_sub.text = "First to %d eliminations. Series: %s. %s" % [DuelNetScript.WIN_SCORE, series_text, tail]
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif status == "disconnected":
		overlay.visible = true
		overlay_title.text = "Friend disconnected"
		overlay_sub.text = "Return to the main menu to start a new Direct P2P session."
		if rematch_button:
			rematch_button.visible = false
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	else:
		overlay.visible = false
	_refresh_hud()


func _on_message(msg: Dictionary) -> void:
	var kind := str(msg.get("type", ""))
	if _is_host:
		if kind == "duel_move":
			var pid := int(msg.get("__player", 2))
			if pid != 1:
				if net.host_apply_move(pid, float(msg.get("x", 0.0)), float(msg.get("z", 0.0)), float(msg.get("yaw", 0.0)), _now()):
					_sync_local_from_net(false)
			return
		if kind == "duel_fire":
			var pid := int(msg.get("__player", 2))
			var dir := Vector3(float(msg.get("dx", 0.0)), float(msg.get("dy", 0.0)), float(msg.get("dz", 0.0)))
			var result: Dictionary = net.host_fire(pid, dir, _now())
			if str(result.get("kind", "")) != "cooldown":
				_handle_event(result)
				_sync_local_from_net(false)
				_send_snapshot()
				_send({"type": "duel_event", "event": result})
			return
		if kind == "duel_ping":
			_send({"type": "duel_pong"})
			return
	else:
		if kind == "duel_state":
			_update_from_snapshot(msg)
			return
		if kind == "duel_event":
			if typeof(msg.get("event")) == TYPE_DICTIONARY:
				_handle_event(msg["event"])
			return
		if kind == "duel_restart":
			_reset_guest_state(msg)
			return


func _spawn_tracer(event: Dictionary) -> void:
	if not event.has("sx"):
		return
	var start := Vector3(float(event.get("sx", 0.0)), float(event.get("sy", 0.0)), float(event.get("sz", 0.0)))
	var end := Vector3(float(event.get("ex", 0.0)), float(event.get("ey", 0.0)), float(event.get("ez", 0.0)))
	var diff := end - start
	var length := diff.length()
	if length < 0.35:
		return
	var dir := diff / length
	var mesh := BoxMesh.new()
	mesh.size = Vector3(0.045, 0.045, length)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(1.0, 0.9, 0.45)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.82, 0.32)
	mat.emission_energy_multiplier = 2.4
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mi.material_override = mat
	var up := Vector3.UP if absf(dir.y) < 0.95 else Vector3.RIGHT
	mi.transform = Transform3D(Basis.looking_at(dir, up), (start + end) * 0.5)
	add_child(mi)
	_tracers.append({"node": mi, "ttl": 0.12, "max": 0.12})
	if bool(event.get("hit", false)):
		var sphere := SphereMesh.new()
		sphere.radius = 0.1
		sphere.height = 0.2
		var spark := MeshInstance3D.new()
		spark.mesh = sphere
		var hitmat := StandardMaterial3D.new()
		hitmat.albedo_color = Color(1.0, 0.55, 0.35)
		hitmat.emission_enabled = true
		hitmat.emission = Color(1.0, 0.5, 0.25)
		hitmat.emission_energy_multiplier = 2.5
		hitmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		spark.material_override = hitmat
		spark.position = end
		add_child(spark)
		_tracers.append({"node": spark, "ttl": 0.2, "max": 0.2})


func _update_tracers(delta: float) -> void:
	for i in range(_tracers.size() - 1, -1, -1):
		var entry: Dictionary = _tracers[i]
		entry["ttl"] = float(entry["ttl"]) - delta
		var node = entry["node"]
		if is_instance_valid(node):
			var ratio: float = clampf(float(entry["ttl"]) / float(entry["max"]), 0.0, 1.0)
			node.scale = Vector3.ONE * maxf(0.15, ratio)
			if float(entry["ttl"]) <= 0.0:
				node.queue_free()
		if float(entry["ttl"]) <= 0.0:
			_tracers.remove_at(i)


func _handle_event(event: Dictionary) -> void:
	_spawn_tracer(event)
	var kind := str(event.get("kind", ""))
	if kind == "hit" or kind == "kill":
		var shooter := int(event.get("shooter", 0))
		if shooter == local_id:
			_hit_marker_timer = 0.22
			if hit_marker:
				hit_marker.visible = true
			Sound.play("hit")
		if int(event.get("target", 0)) == local_id:
			_damage_flash_timer = 0.35
			Sound.play("hurt")


func _fire_sound(weapon_id: String) -> void:
	match weapon_id:
		"shotgun":
			Sound.play("shoot_shotgun")
		"sniper":
			Sound.play("shoot_sniper")
		"rifle":
			Sound.play("shoot_smg")
		_:
			Sound.play("shoot_pistol")


func _fire_local() -> void:
	if not input_enabled or status != "playing" or fire_cooldown > 0.0:
		return
	if net.mode == "coop" and local_health <= 0:
		return
	var wdef: Dictionary = net.weapon_def(_local_weapon)
	fire_cooldown = float(wdef["cooldown"])
	_recoil = 1.0
	var recoil_kick := 0.02 + float(wdef["spread"]) * 0.35
	_cam_recoil_pitch += recoil_kick
	_cam_recoil_yaw += randf_range(-1.0, 1.0) * recoil_kick * 0.55
	_fire_sound(_local_weapon)
	var dir := (-camera.global_transform.basis.z).normalized()
	if _is_host:
		var result: Dictionary = net.host_fire(local_id, dir, _now())
		if str(result.get("kind", "")) != "cooldown":
			_handle_event(result)
			_sync_local_from_net(false)
			_send_snapshot()
			_send({"type": "duel_event", "event": result})
	else:
		_send({"type": "duel_fire", "dx": dir.x, "dy": dir.y, "dz": dir.z})


func _reset_host_state() -> void:
	var mode_name: String = net.mode
	var next_map: String = "island_cove" if mode_name == "survival" else net.next_map_id()
	var player_count: int = net.players.size()
	var keep_series: bool = mode_name == "duel"
	net.setup_host(randi(), keep_series, next_map, mode_name, player_count)
	local_pos = net.players[1]["pos"]
	local_yaw = float(net.players[1]["yaw"])
	local_pitch = 0.0
	local_health = DuelNetScript.START_HEALTH
	local_score = 0
	_local_weapon = "pistol"
	_prev_local_health = DuelNetScript.START_HEALTH
	status = "playing"
	winner = 0
	input_enabled = true
	_damage_flash_timer = 0.0
	_hit_marker_timer = 0.0
	_rebuild_arena()
	_sync_local_from_net(true)
	_update_camera()
	_sync_overlay()
	_send({"type": "duel_restart", "seed": Lobby.duel_seed, "map": net.map_id, "mode": net.mode, "players": player_count})
	_send_snapshot()


func _reset_guest_state(msg: Dictionary) -> void:
	var map_choice := str(msg.get("map", net.map_id))
	var mode_choice := str(msg.get("mode", net.mode))
	var count := int(msg.get("players", net.players.size()))
	net.reset_guest(map_choice, mode_choice, count)
	if net.players.has(local_id):
		local_pos = net.players[local_id]["pos"]
		local_yaw = float(net.players[local_id]["yaw"])
	else:
		local_pos = Vector2.ZERO
		local_yaw = 0.0
	local_pitch = 0.0
	local_health = DuelNetScript.START_HEALTH
	local_score = 0
	_local_weapon = "pistol"
	_prev_local_health = DuelNetScript.START_HEALTH
	status = "playing"
	winner = 0
	input_enabled = true
	_damage_flash_timer = 0.0
	_hit_marker_timer = 0.0
	_rebuild_arena()
	_update_remote_players()
	_update_bots()
	_update_loot_visuals()
	_update_camera()
	_sync_overlay()


func _on_rematch_pressed() -> void:
	Sound.play("click")
	if not _is_host:
		return
	_reset_host_state()


func _on_menu_pressed() -> void:
	Sound.play("click")
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if Lobby != null:
		Lobby.leave_room()
	get_tree().change_scene_to_file(MAIN_SCENE)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED and status == "playing":
		var sens := 0.0022 * Settings.sensitivity
		local_yaw -= event.relative.x * sens
		local_pitch = clampf(local_pitch - event.relative.y * sens, -1.35, 1.35)
		_update_camera()
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if status == "playing" and input_enabled:
			if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
				Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
			else:
				_fire_local()
			get_viewport().set_input_as_handled()
	elif event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _process(delta: float) -> void:
	fire_cooldown = maxf(0.0, fire_cooldown - delta)
	_recoil = maxf(0.0, _recoil - delta * 7.0)
	_cam_recoil_pitch = lerpf(_cam_recoil_pitch, 0.0, 1.0 - exp(-7.0 * delta))
	_cam_recoil_yaw = lerpf(_cam_recoil_yaw, 0.0, 1.0 - exp(-7.0 * delta))
	if _hit_marker_timer > 0.0:
		_hit_marker_timer = maxf(0.0, _hit_marker_timer - delta)
		if _hit_marker_timer <= 0.0 and hit_marker:
			hit_marker.visible = false
	if _damage_flash_timer > 0.0:
		_damage_flash_timer = maxf(0.0, _damage_flash_timer - delta)
		if damage_flash:
			damage_flash.color = Color(0.95, 0.2, 0.2, _damage_flash_timer * 0.9)
	elif damage_flash and damage_flash.color.a > 0.0:
		damage_flash.color = Color(0.95, 0.2, 0.2, 0.0)
	_update_tracers(delta)

	if Lobby != null:
		for msg in Lobby.take_duel_messages():
			_on_message(msg)
	if status != "over" and status != "disconnected" and Lobby != null and Lobby.p2p_role != "" and not Lobby.connected:
		status = "disconnected"
		input_enabled = false
		_sync_overlay()
	if touch_layer != null:
		var look_delta: Vector2 = touch_layer.take_look_delta()
		if look_delta.length() > 0.0 and status == "playing":
			var tsens := 0.0045 * Settings.touch_sensitivity
			local_yaw -= look_delta.x * tsens
			local_pitch = clampf(local_pitch - look_delta.y * tsens, -1.35, 1.35)
		if status == "playing" and touch_layer.fire_held:
			_fire_local()
	if status == "playing" and input_enabled:
		var pads := Input.get_connected_joypads()
		if not pads.is_empty():
			var pad: int = pads[0]
			var joy_look := Vector2(Input.get_joy_axis(pad, JOY_AXIS_RIGHT_X), Input.get_joy_axis(pad, JOY_AXIS_RIGHT_Y))
			if joy_look.length() > Settings.stick_deadzone:
				var jsens := delta * 2.8 * Settings.joy_sensitivity
				local_yaw -= joy_look.x * jsens
				local_pitch = clampf(local_pitch - joy_look.y * jsens, -1.35, 1.35)
			if Input.get_joy_axis(pad, JOY_AXIS_TRIGGER_RIGHT) > 0.35:
				_fire_local()
	if status == "playing":
		_update_local_movement(delta)
		if _is_host:
			tick_timer -= delta
			if tick_timer <= 0.0:
				tick_timer = 0.05
				if net.host_tick(_now()):
					_sync_local_from_net(false)
					_send_snapshot()
			snapshot_timer -= delta
			if snapshot_timer <= 0.0:
				snapshot_timer = 0.05
				_send_snapshot()
		else:
			send_timer -= delta
			if send_timer <= 0.0:
				send_timer = 0.05
				_send({"type": "duel_move", "x": local_pos.x, "z": local_pos.y, "yaw": local_yaw})
	_update_camera()


func _update_local_movement(delta: float) -> void:
	if not input_enabled:
		return
	if net.mode == "coop" and local_health <= 0:
		return
	var forward_amount := 0.0
	var strafe := 0.0
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		forward_amount += 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		forward_amount -= 1.0
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		strafe += 1.0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		strafe -= 1.0
	if touch_layer != null and touch_layer.move_vec.length() > 0.05:
		forward_amount += -touch_layer.move_vec.y
		strafe += touch_layer.move_vec.x
	var pads := Input.get_connected_joypads()
	if not pads.is_empty():
		var pad: int = pads[0]
		var jm := Vector2(Input.get_joy_axis(pad, JOY_AXIS_LEFT_X), Input.get_joy_axis(pad, JOY_AXIS_LEFT_Y))
		if jm.length() > Settings.stick_deadzone:
			forward_amount += -jm.y
			strafe += jm.x
	if forward_amount == 0.0 and strafe == 0.0:
		return
	var forward := Vector3(-sin(local_yaw), 0.0, -cos(local_yaw))
	var right := Vector3(cos(local_yaw), 0.0, -sin(local_yaw))
	var move_dir := forward * forward_amount + right * strafe
	if move_dir.length() > 1.0:
		move_dir = move_dir.normalized()
	else:
		move_dir = move_dir.normalized() if move_dir.length() > 0.05 else Vector3.ZERO
	if move_dir == Vector3.ZERO:
		return
	var candidate := local_pos + Vector2(move_dir.x, move_dir.z) * DuelNetScript.MAX_SPEED * delta
	if _is_host:
		net.host_apply_move(local_id, candidate.x, candidate.y, local_yaw, _now())
		local_pos = net.players[local_id]["pos"]
		_sync_local_from_net(false)
	else:
		local_pos = net.resolve_position(candidate)
