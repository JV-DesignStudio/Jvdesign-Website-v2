extends Node3D
## Runs one Battle Royale match: builds the island, spawns the player, up to
## 60 AI rivals, loot and the storm, then watches for victory or defeat.

const WORLD_SCRIPT = preload("res://scripts/world.gd")
const LOOT_MANAGER_SCRIPT = preload("res://scripts/loot_manager.gd")
const STORM_SCRIPT = preload("res://scripts/storm.gd")
const HUD_SCRIPT = preload("res://scripts/hud.gd")
const PLAYER_SCENE = preload("res://scenes/player.tscn")
const REMOTE_RANGER_SCRIPT = preload("res://scripts/remote_ranger.gd")
const ENEMY_SCENE = preload("res://scenes/enemy.tscn")
const MAIN_SCENE := "res://scenes/main.tscn"
const GAME_SCENE := "res://scenes/game.tscn"

const AI_COUNT := 60
const ENEMY_NAMES := [
	"Blaze", "Moss", "Tango", "Nova", "Pebble", "Ziggy", "Fizz", "Mango",
	"Cobalt", "Sprout", "Bolt", "Juno", "Pickle", "Dash", "Clover", "Rivet",
	"Pepper", "Sunny", "Bramble", "Wobble", "Pipkin", "Tofu", "Comet", "Noodle",
	"Emberly", "Gizmo", "Hazel", "Ink", "Jelly", "Kiko", "Lark", "Mochi",
	"Nimbus", "Otter", "Puff", "Quill", "Rolo", "Sorbet", "Tansy", "Wren",
	"Aster", "Brynn", "Cinder", "Dune", "Echo", "Flint", "Gale", "Honey",
	"Ivy", "Jasper", "Kestrel", "Lumen", "Maple", "Nori", "Opal", "Pip",
	"Quartz", "Rowan", "Sage", "Thistle",
]
const PERSONALITY_CYCLE := ["aggressive", "defensive", "explorer", "scavenger"]

var world
var player
var loot_manager
var storm
var hud
var enemy_parent: Node3D
var enemies: Array = []
var rng := RandomNumberGenerator.new()
var state := "loading"
var match_time := 0.0
var total_players := AI_COUNT + 1
var current_loot_prompt := ""
var _interact_loot = null
var _interact_crate = null
var _tracers: Array[Dictionary] = []
var _bursts: Array[Dictionary] = []
var _burst_mesh: BoxMesh
var _burst_mats: Dictionary = {}
var _tracer_mat_player: StandardMaterial3D
var _tracer_mat_enemy: StandardMaterial3D
var _tracer_weapon_mats: Dictionary = {}
var _impact_sparks: Array[Dictionary] = []
var _impact_mesh: BoxMesh
var _impact_mat: StandardMaterial3D
var _smoke_puffs: Array[Dictionary] = []
var _smoke_mesh: SphereMesh
var _smoke_mat: StandardMaterial3D
var _lock_grace := 0.6
var _visual_root: Node3D
var practice_mode := false
var _world_seed := 0
var _supply_dropped := false
var supply_pos := Vector3.ZERO
var _supply_visual: MeshInstance3D
var remote_avatars: Dictionary = {}
var gunshot_blips: Array[Dictionary] = []
var online_respawns_left := 0
var respawn_timer := 0.0
var _lobby_sync_timer := 0.0


func _ready() -> void:
	if Sound:
		Sound.stop_menu_music()
	if Lobby != null and Lobby.in_match:
		_world_seed = int(Lobby.match_seed)
	elif Settings.match_seed > 0:
		_world_seed = int(Settings.match_seed)
	if _world_seed != 0:
		rng.seed = _world_seed
	else:
		rng.randomize()
		_world_seed = int(rng.seed)
	practice_mode = Profile.practice_next
	Profile.practice_next = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_burst_mesh = BoxMesh.new()
	_burst_mesh.size = Vector3(0.2, 0.2, 0.2)
	_tracer_mat_player = _make_tracer_material(Color(1.0, 0.9, 0.45))
	_tracer_mat_enemy = _make_tracer_material(Color(1.0, 0.55, 0.28))
	_impact_mesh = BoxMesh.new()
	_impact_mesh.size = Vector3(0.08, 0.08, 0.08)
	_impact_mat = StandardMaterial3D.new()
	_impact_mat.albedo_color = Color(1.0, 0.85, 0.5)
	_impact_mat.emission_enabled = true
	_impact_mat.emission = Color(1.0, 0.7, 0.3)
	_impact_mat.emission_energy_multiplier = 2.5
	_impact_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_smoke_mesh = SphereMesh.new()
	_smoke_mesh.radius = 0.15
	_smoke_mesh.height = 0.3
	_smoke_mesh.radial_segments = 6
	_smoke_mesh.rings = 3
	_smoke_mat = StandardMaterial3D.new()
	_smoke_mat.albedo_color = Color(0.7, 0.7, 0.7, 0.6)
	_smoke_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_smoke_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_build_match()


func _make_tracer_material(color: Color) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = 2.0
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return mat


func _build_match() -> void:
	state = "loading"
	_visual_root = Node3D.new()
	_visual_root.name = "World"
	add_child(_visual_root)
	world = WORLD_SCRIPT.new()
	world.name = "Island"
	_visual_root.add_child(world)
	world.build(_world_seed)
	if world.has_method("refresh_quality"):
		world.refresh_quality()
	loot_manager = LOOT_MANAGER_SCRIPT.new()
	loot_manager.name = "Loot"
	add_child(loot_manager)
	var bot_target := 5 if practice_mode else clampi(Settings.match_bot_count, 1, AI_COUNT)
	loot_manager.spawn_all(world, rng, 96 if practice_mode else 160 + maxi(0, bot_target - 30))
	storm = STORM_SCRIPT.new()
	storm.name = "Storm"
	storm.configure(self, rng)
	add_child(storm)
	# Player
	player = PLAYER_SCENE.instantiate()
	player.name = "Player"
	player.game = self
	add_child(player)
	player.died.connect(on_player_died)
	var spawn_list: Array[Vector3] = world.get_spawn_points()
	var spawn_count := bot_target
	var assignments: Array[Vector3] = _assign_spawns(spawn_list, spawn_count + 1, rng)
	var online_lobby: bool = Lobby != null and Lobby.connected and Lobby.in_match and Lobby.client_id > 0
	var online_seat := 0
	if online_lobby:
		online_seat = posmod(int(Lobby.client_id) - 1, maxi(1, assignments.size()))
	var player_spawn: Vector3 = Vector3(0, 0.1, 22)
	if not assignments.is_empty():
		player_spawn = assignments[online_seat]
	player.position = player_spawn + Vector3(0, 0.15, 0)
	var to_center := (Vector3(0, 0, 0) - player_spawn)
	if to_center.length() > 0.1:
		to_center.y = 0.0
		to_center = to_center.normalized()
		player.yaw = atan2(-to_center.x, -to_center.z)
		player.rotation.y = player.yaw
	# AI rivals
	enemy_parent = Node3D.new()
	enemy_parent.name = "Rivals"
	add_child(enemy_parent)
	var names := ENEMY_NAMES.duplicate()
	_shuffle(names, rng)
	var used_spawns: Array[Vector3] = []
	if online_lobby:
		var reserved_seats := mini(4 if Lobby.p2p_role != "" else 8, assignments.size())
		for seat in reserved_seats:
			used_spawns.append(assignments[seat])
	for i in spawn_count:
		var personality: String = PERSONALITY_CYCLE[i % PERSONALITY_CYCLE.size()]
		var spawn_pos := _pick_enemy_spawn(spawn_list, used_spawns, player_spawn)
		if not online_lobby and i + 1 < assignments.size():
			spawn_pos = assignments[i + 1] + Vector3(0, 0.1, 0)
		if practice_mode:
			var ang := TAU * float(i) / float(maxi(spawn_count, 1)) + 0.4
			var warm_pos: Vector3 = player_spawn + Vector3(cos(ang), 0.0, sin(ang)) * 14.0
			warm_pos = world.clamp_to_island(warm_pos)
			spawn_pos = Vector3(warm_pos.x, 0.1, warm_pos.z)
		var enemy = ENEMY_SCENE.instantiate()
		var enemy_name: String = names[i % names.size()]
		enemy.configure(self, personality, spawn_pos, enemy_name, rng.randi())
		enemy_parent.add_child(enemy)
		enemies.append(enemy)
		total_players = spawn_count + 1
	# HUD
	hud = HUD_SCRIPT.new()
	hud.name = "HUD"
	add_child(hud)
	hud.configure(self)
	hud.show_briefing()
	online_respawns_left = 1 if (Lobby != null and Lobby.connected and Lobby.in_match and not practice_mode) else 0
	apply_quality()
	state = "briefing"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	player.set_input_enabled(false)


func _assign_spawns(spawn_list: Array[Vector3], count: int, random: RandomNumberGenerator) -> Array[Vector3]:
	var points: Array[Vector3] = spawn_list.duplicate()
	if points.is_empty() or count <= 0:
		return []
	var chosen: Array[Vector3] = []
	var start_pool: Array[Vector3] = []
	for p in points:
		var r := Vector2(p.x, p.z).length()
		if r >= 18.0 and r <= 92.0:
			start_pool.append(p)
	if start_pool.is_empty():
		start_pool = points
	var first: Vector3 = start_pool[random.randi_range(0, start_pool.size() - 1)]
	chosen.append(first)
	points.erase(first)
	while chosen.size() < count and not points.is_empty():
		var best_idx := 0
		var best_score := -1.0
		for i in points.size():
			var p: Vector3 = points[i]
			var nearest := INF
			for c in chosen:
				var d := Vector2(p.x - c.x, p.z - c.z).length()
				if d < nearest:
					nearest = d
			if nearest > best_score:
				best_score = nearest
				best_idx = i
		chosen.append(points.pop_at(best_idx))
	return chosen


func _pick_enemy_spawn(spawn_list: Array[Vector3], used: Array[Vector3], player_pos: Vector3) -> Vector3:
	if spawn_list.is_empty():
		return Vector3(rng.randf_range(-100, 100), 0.1, rng.randf_range(-100, 100))
	var best_candidate: Vector3 = spawn_list[0]
	var best_nearest := -1.0
	for attempt in 60:
		var candidate: Vector3 = spawn_list[rng.randi_range(0, spawn_list.size() - 1)]
		var nearest := candidate.distance_to(player_pos)
		for other in used:
			nearest = minf(nearest, candidate.distance_to(other))
		if nearest > best_nearest:
			best_nearest = nearest
			best_candidate = candidate
		if nearest >= 24.0:
			break
	used.append(best_candidate)
	return best_candidate + Vector3(0, 0.1, 0)


func _shuffle(arr: Array, random: RandomNumberGenerator) -> void:
	for i in range(arr.size() - 1, 0, -1):
		var j := random.randi_range(0, i)
		var tmp = arr[i]
		arr[i] = arr[j]
		arr[j] = tmp


func start_match() -> void:
	if state != "briefing":
		return
	state = "playing"
	_lock_grace = 0.6
	match_time = 0.0
	Sound.start_wind_ambience()
	hud.hide_briefing()
	if not player.touch_mode:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	player.set_input_enabled(true)
	if practice_mode:
		storm.active = false
		hud.add_kill_feed("Warm-up range: 5 rivals, no storm")
	else:
		storm.start()
	Sound.play("click")


func toggle_pause() -> void:
	if state == "playing":
		state = "paused"
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		player.set_input_enabled(false)
		hud.show_pause()
		get_tree().paused = true
	elif state == "paused":
		resume_game()


func resume_game() -> void:
	if state != "paused":
		return
	get_tree().paused = false
	state = "playing"
	_lock_grace = 0.6
	if not player.touch_mode:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	player.set_input_enabled(true)
	hud.hide_pause()


func restart_match() -> void:
	get_tree().paused = false
	Sound.stop_wind_ambience()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(GAME_SCENE)


func go_to_menu() -> void:
	get_tree().paused = false
	Sound.stop_wind_ambience()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(MAIN_SCENE)


func return_to_lobby() -> void:
	if Lobby != null and Lobby.connected:
		if Lobby.in_match and Lobby.is_host:
			Lobby.reset_lobby()
		go_to_menu()
		return
	go_to_menu()


func apply_quality() -> void:
	if world and world.has_method("refresh_quality"):
		world.refresh_quality()
	for e in enemies:
		if is_instance_valid(e) and e.has_method("refresh_quality"):
			e.refresh_quality()


func _process(delta: float) -> void:
	_update_effects(delta)
	if state == "playing" and storm != null and player != null and is_instance_valid(player):
		var gap := absf(storm.distance_outside(player.global_position))
		var intensity := 1.0 if storm.is_outside(player.global_position) else clampf(1.0 - gap / 40.0, 0.15, 1.0)
		Sound.set_storm_ambience(true, intensity)
	else:
		Sound.set_storm_ambience(false, 0.0)
	if state == "respawn":
		respawn_timer = maxf(0.0, respawn_timer - delta)
		if respawn_timer <= 0.0:
			_respawn_online_player()
		return
	if state == "playing":
		match_time += delta
		var now_ms := Time.get_ticks_msec()
		while not gunshot_blips.is_empty() and now_ms - int(gunshot_blips[0].get("time", 0)) > 2400:
			gunshot_blips.pop_front()
		if Lobby != null and Lobby.connected and Lobby.in_match:
			_lobby_sync_timer -= delta
			if _lobby_sync_timer <= 0.0:
				_lobby_sync_timer = 0.1
				_send_lobby_sync()
			_update_lobby_events()
			_update_remote_avatars(delta)
		if match_time >= 45.0 and not _supply_dropped and not practice_mode:
			_spawn_supply_drop()
		if player and is_instance_valid(player) and player.alive and loot_manager:
			var loot_nodes: Array = loot_manager.loot_nodes
			for i in range(loot_nodes.size() - 1, -1, -1):
				var loot = loot_nodes[i]
				if is_instance_valid(loot) and not loot.collected and loot.kind == "ammo":
					if loot.global_position.distance_squared_to(player.global_position) < 6.25:
						player.pickup_loot(loot)
		if _lock_grace > 0.0:
			_lock_grace -= delta
		elif OS.has_feature("web") and Input.mouse_mode != Input.MOUSE_MODE_CAPTURED and not player.touch_mode:
			toggle_pause()
			return
		_update_interaction_prompt()
	else:
		current_loot_prompt = ""
		_interact_loot = null
		_interact_crate = null


func _send_lobby_sync() -> void:
	if Lobby == null or not Lobby.connected or not Lobby.in_match or player == null or not is_instance_valid(player):
		return
	Lobby.send_sync({
		"x": player.global_position.x,
		"y": player.global_position.y,
		"z": player.global_position.z,
		"yaw": player.yaw,
		"health": int(round(player.health)),
		"weapon": player.get_current_weapon_id(),
		"character": str(Settings.get_character()["id"]),
		"look": Settings.active_look_palette(),
		"hat": str(Settings.get_character()["hat"]),
		"kills": player.kills,
	})


func send_lobby_shot(origin: Vector3, dir: Vector3, weapon_id: String) -> void:
	if Lobby == null or not Lobby.connected or not Lobby.in_match:
		return
	Lobby.send_game_event("shot", {
		"x": origin.x, "y": origin.y, "z": origin.z,
		"dx": dir.x, "dy": dir.y, "dz": dir.z,
		"weapon": weapon_id,
	})


func send_lobby_hit(target_id: int, damage: float, headshot: bool) -> void:
	if Lobby == null or not Lobby.connected or not Lobby.in_match:
		return
	Lobby.send_game_event("hit", {"target": target_id, "damage": damage, "headshot": headshot})


func _ray_sphere_distance(origin: Vector3, dir: Vector3, center: Vector3, radius: float) -> float:
	var oc := center - origin
	var t := oc.dot(dir)
	if t < 0.0:
		return -1.0
	var d2 := oc.length_squared() - t * t
	var r2 := radius * radius
	if d2 > r2:
		return -1.0
	return maxf(0.0, t - sqrt(maxf(0.0, r2 - d2)))


func find_remote_hit(origin: Vector3, dir: Vector3, max_dist: float) -> Dictionary:
	if Lobby == null or remote_avatars.is_empty():
		return {}
	var best: Dictionary = {}
	var best_dist := max_dist
	var d := dir.normalized()
	for id in remote_avatars.keys():
		var node = remote_avatars[id]
		if not is_instance_valid(node):
			continue
		var base: Vector3 = node.global_position
		var head_d := _ray_sphere_distance(origin, d, base + Vector3(0, 1.78, 0), 0.34)
		var body_d := _ray_sphere_distance(origin, d, base + Vector3(0, 1.12, 0), 0.64)
		var hit_d := -1.0
		var headshot := false
		if body_d >= 0.0:
			hit_d = body_d
		if head_d >= 0.0 and (hit_d < 0.0 or head_d < hit_d):
			hit_d = head_d
			headshot = true
		if hit_d >= 0.0 and hit_d < best_dist:
			best_dist = hit_d
			best = {
				"id": int(id),
				"distance": hit_d,
				"headshot": headshot,
				"point": origin + d * hit_d,
			}
	return best


func _update_lobby_events() -> void:
	if Lobby == null:
		return
	for ev in Lobby.take_game_events():
		var kind := str(ev.get("event", ""))
		if kind == "hit":
			if int(ev.get("target", -1)) == int(Lobby.client_id) and player != null and is_instance_valid(player) and player.alive:
				var attacker_id := int(ev.get("id", -1))
				var attacker = remote_avatars.get(attacker_id, null)
				player.take_damage(maxf(0.0, float(ev.get("damage", 0.0))), attacker, true)
			continue
		if kind == "downed" or kind == "died":
			if int(ev.get("killer", -1)) == int(Lobby.client_id) and player != null and is_instance_valid(player):
				var victim_name := str(ev.get("name", "Ranger"))
				if kind == "downed":
					if hud:
						hud.add_kill_feed("You downed %s" % victim_name)
				else:
					player.kills += 1
					if hud:
						hud.add_kill_feed("You eliminated %s" % victim_name)
					Sound.play_elimination()
			continue
		if kind != "shot":
			continue
		var origin := Vector3(float(ev.get("x", 0.0)), float(ev.get("y", 0.0)), float(ev.get("z", 0.0)))
		var dir := Vector3(float(ev.get("dx", 0.0)), float(ev.get("dy", 0.0)), float(ev.get("dz", -1.0)))
		if dir.length() < 0.01:
			continue
		dir = dir.normalized()
		var wid := str(ev.get("weapon", "pistol"))
		var end := origin + dir * 90.0
		spawn_tracer(origin, end, true, wid)
		var volume := -10.0
		if player != null and is_instance_valid(player):
			volume = clampf(-4.0 - player.global_position.distance_to(origin) * 0.25, -26.0, -4.0)
		Sound.play_weapon(wid, volume)
		add_gunshot_blip(origin, false)
		var rid := int(ev.get("id", -1))
		if remote_avatars.has(rid):
			var avatar = remote_avatars[rid]
			if is_instance_valid(avatar) and avatar.has_method("play_fire"):
				avatar.play_fire()


func _update_remote_avatars(_delta: float) -> void:
	if Lobby == null:
		return
	var seen: Dictionary = {}
	for id in Lobby.remote_players.keys():
		var numeric_id := int(id)
		if numeric_id <= 0 or numeric_id == Lobby.client_id:
			continue
		seen[numeric_id] = true
		var data: Dictionary = Lobby.remote_players[id]
		if not remote_avatars.has(numeric_id):
			var avatar = REMOTE_RANGER_SCRIPT.new()
			var characters: Array = Settings.CHARACTERS
			var char_id := str(data.get("character", ""))
			var entry: Dictionary = {}
			for candidate in characters:
				if str(candidate.get("id", "")) == char_id:
					entry = candidate
					break
			if entry.is_empty():
				entry = characters[absi(hash(str(data.get("name", "Ranger")))) % characters.size()]
			var body_col: Color = entry["color"]
			var accent_col: Color = entry["accent"]
			var look_id := str(data.get("look", "classic"))
			if look_id != "classic":
				for palette in Settings.LOOK_PALETTES:
					if str(palette["id"]) == look_id:
						body_col = palette["color"]
						accent_col = palette["accent"]
						break
			var hat_id := str(data.get("hat", entry.get("hat", "cap")))
			avatar.setup(str(data.get("name", "Ranger")), body_col, accent_col, hat_id)
			avatar.position = Vector3(float(data.get("x", 0.0)), float(data.get("y", 0.1)), float(data.get("z", 0.0)))
			add_child(avatar)
			remote_avatars[numeric_id] = avatar
		var node = remote_avatars[numeric_id]
		if is_instance_valid(node):
			node.apply_state(Vector3(float(data.get("x", 0.0)), float(data.get("y", 0.1)), float(data.get("z", 0.0))), float(data.get("yaw", 0.0)), float(data.get("health", 100.0)), str(data.get("weapon", "")))
	for id in remote_avatars.keys():
		if not seen.has(id):
			var node = remote_avatars[id]
			if is_instance_valid(node):
				node.queue_free()
			remote_avatars.erase(id)


func add_gunshot_blip(pos: Vector3, own: bool = false) -> void:
	gunshot_blips.append({"pos": pos, "time": Time.get_ticks_msec(), "own": own})
	while gunshot_blips.size() > 28:
		gunshot_blips.pop_front()


func alert_enemies_to_gunshot(origin: Vector3) -> void:
	add_gunshot_blip(origin, true)
	for e in enemies:
		if is_instance_valid(e) and e.alive and e.has_method("on_gunshot"):
			e.on_gunshot(origin)


func count_allies_near(source, radius: float) -> int:
	var count := 0
	for e in enemies:
		if e == source or not is_instance_valid(e) or not e.alive:
			continue
		if e.global_position.distance_to(source.global_position) <= radius:
			count += 1
	return count


func share_target_with_squad(source, target, pos: Vector3) -> void:
	if state != "playing" or target == null or not is_instance_valid(target):
		return
	for e in enemies:
		if e == source or not is_instance_valid(e) or not e.alive:
			continue
		if e.get("state") == "storm" or e.get("state") == "retreat":
			continue
		if e.has_method("on_squad_call") and e.global_position.distance_to(source.global_position) <= 22.0 * float(e.get("squad_scale")) + 2.0:
			e.on_squad_call(source, target, pos)


func get_nearest_hunt_point(from_pos: Vector3, seeker, random: RandomNumberGenerator) -> Vector3:
	var best = null
	var best_dist := INF
	for node in enemies:
		if node == seeker or not is_instance_valid(node) or not node.get("alive"):
			continue
		var d: float = from_pos.distance_to(node.global_position)
		if d < best_dist:
			best_dist = d
			best = node
	if player != null and is_instance_valid(player) and player.get("alive"):
		var pd: float = from_pos.distance_to(player.global_position)
		if pd < best_dist:
			best_dist = pd
			best = player
	else:
		for node in get_tree().get_nodes_in_group("player"):
			if not is_instance_valid(node) or not node.get("alive"):
				continue
			var d: float = from_pos.distance_to(node.global_position)
			if d < best_dist:
				best_dist = d
				best = node
	if best == null:
		return Vector3.ZERO
	var point: Vector3 = best.global_position
	if world:
		point = world.clamp_to_island(point)
	if storm and storm.active and not storm.is_in_safe_zone(point):
		var center: Vector2 = storm.get_safe_center()
		var radius: float = maxf(storm.get_safe_radius() * 0.6, 2.0)
		var ang := random.randf() * TAU
		var dist := random.randf_range(0.0, 0.5) * radius
		point = Vector3(center.x + cos(ang) * dist, 0.1, center.y + sin(ang) * dist)
	else:
		point += Vector3(random.randf_range(-3.0, 3.0), 0.1, random.randf_range(-3.0, 3.0))
		if world:
			point = world.clamp_to_island(point)
	return point


func _update_interaction_prompt() -> void:
	_interact_loot = null
	_interact_crate = null
	current_loot_prompt = ""
	if player == null or not is_instance_valid(player) or not player.alive:
		return
	var loot = loot_manager.find_interactable(player.camera.global_position, -player.camera.global_transform.basis.z, 3.6)
	if loot != null:
		_interact_loot = loot
		current_loot_prompt = loot.get_pickup_text()
		if loot.kind == "weapon" and not player.slots.is_empty():
			var current: Dictionary = player.slots[player.current_slot]
			var old_score: float = Weapons.power_score(str(current["id"]), int(current["rarity"]))
			var new_score: float = Weapons.power_score(str(loot.weapon_id), int(loot.rarity))
			current_loot_prompt += "   [BETTER]" if new_score > old_score else "   [LOWER]"
	if loot == null:
		var best_crate = null
		var best_crate_dist := 3.4
		for crate in get_tree().get_nodes_in_group("loot_crate"):
			if crate.opened:
				continue
			var cd: float = crate.global_position.distance_to(player.global_position)
			if cd < best_crate_dist:
				best_crate_dist = cd
				best_crate = crate
		if best_crate != null:
			_interact_crate = best_crate
			current_loot_prompt = "Search crate"


func get_interaction_prompt() -> String:
	return current_loot_prompt


func interact() -> void:
	if state != "playing" or player == null or not player.alive:
		return
	if _interact_crate != null and is_instance_valid(_interact_crate) and not _interact_crate.opened:
		if _interact_crate.global_position.distance_to(player.global_position) <= 4.2:
			_interact_crate.open(self)
		_interact_crate = null
		current_loot_prompt = ""
		return
	if _interact_loot != null and is_instance_valid(_interact_loot) and not _interact_loot.collected:
		if _interact_loot.global_position.distance_to(player.global_position) <= 4.2:
			player.pickup_loot(_interact_loot)
	_interact_loot = null
	current_loot_prompt = ""


func toggle_inventory() -> void:
	if state == "playing" and hud:
		hud.toggle_inventory()


func get_alive_count() -> int:
	var count := enemies.size()
	if player != null and is_instance_valid(player) and player.alive:
		count += 1
	return count


func spawn_tracer(from: Vector3, to: Vector3, enemy_shot: bool = false, weapon_id: String = "") -> void:
	var diff := to - from
	var length := diff.length()
	if length < 0.3:
		return
	if _tracers.size() > 24:
		var old: Dictionary = _tracers.pop_front()
		if is_instance_valid(old["node"]):
			old["node"].queue_free()
	var dir := diff / length
	var thickness := 0.04
	var mat: StandardMaterial3D
	if enemy_shot:
		mat = _tracer_mat_enemy
	elif weapon_id == "":
		mat = _tracer_mat_player
	else:
		var key := weapon_id
		if not _tracer_weapon_mats.has(key):
			var def := Weapons.get_def(weapon_id)
			var col: Color = def["color"].lerp(Color(1.0, 0.95, 0.75), 0.35)
			_tracer_weapon_mats[key] = _make_tracer_material(col)
		mat = _tracer_weapon_mats[key]
		match weapon_id:
			"sniper", "dmr":
				thickness = 0.026
			"shotgun":
				thickness = 0.062
			"ar":
				thickness = 0.048
			"smg":
				thickness = 0.034
	var mesh := BoxMesh.new()
	mesh.size = Vector3(thickness, thickness, length)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	var basis := Basis.looking_at(dir, Vector3.UP)
	var midpoint := (from + to) * 0.5
	mi.transform = Transform3D(basis, midpoint)
	add_child(mi)
	_tracers.append({"node": mi, "life": 0.055})


func spawn_elimination_burst(pos: Vector3, color: Color) -> void:
	var mat: StandardMaterial3D
	if _burst_mats.has(color):
		mat = _burst_mats[color]
	else:
		mat = StandardMaterial3D.new()
		mat.albedo_color = color
		mat.emission_enabled = true
		mat.emission = color
		mat.emission_energy_multiplier = 1.2
		_burst_mats[color] = mat
	for i in 16:
		var mi := MeshInstance3D.new()
		mi.mesh = _burst_mesh
		mi.material_override = mat
		mi.position = pos
		add_child(mi)
		var angle := TAU * float(i) / 16.0 + rng.randf_range(-0.2, 0.2)
		var vel := Vector3(cos(angle) * rng.randf_range(3.0, 7.0), rng.randf_range(4.0, 9.0), sin(angle) * rng.randf_range(3.0, 7.0))
		_bursts.append({"node": mi, "vel": vel, "life": 1.0})
	Sound.play("ricochet", -6.0, rng.randf_range(0.7, 1.0))


func spawn_impact_sparks(pos: Vector3, normal: Vector3) -> void:
	for i in 5:
		var mi := MeshInstance3D.new()
		mi.mesh = _impact_mesh
		mi.material_override = _impact_mat
		mi.position = pos
		add_child(mi)
		var scatter := Vector3(rng.randf_range(-1, 1), rng.randf_range(0.5, 2.0), rng.randf_range(-1, 1)).normalized()
		var vel := (normal + scatter).normalized() * rng.randf_range(3.0, 7.0)
		_impact_sparks.append({"node": mi, "vel": vel, "life": 0.35})
	Sound.play("impact", -10.0, rng.randf_range(0.85, 1.15))


func spawn_muzzle_smoke(pos: Vector3) -> void:
	var mi := MeshInstance3D.new()
	mi.mesh = _smoke_mesh
	mi.material_override = _smoke_mat.duplicate()
	mi.position = pos
	add_child(mi)
	var vel := Vector3(rng.randf_range(-0.3, 0.3), rng.randf_range(0.4, 1.0), rng.randf_range(-0.3, 0.3))
	_smoke_puffs.append({"node": mi, "vel": vel, "life": 0.5, "max_life": 0.5})


func _update_effects(delta: float) -> void:
	for i in range(_tracers.size() - 1, -1, -1):
		var entry: Dictionary = _tracers[i]
		entry["life"] = float(entry["life"]) - delta
		if float(entry["life"]) <= 0.0:
			var node = entry["node"]
			if is_instance_valid(node):
				node.queue_free()
			_tracers.remove_at(i)
	for i in range(_bursts.size() - 1, -1, -1):
		var entry: Dictionary = _bursts[i]
		var node = entry["node"]
		if not is_instance_valid(node):
			_bursts.remove_at(i)
			continue
		var life: float = float(entry["life"]) - delta
		entry["life"] = life
		var vel: Vector3 = entry["vel"]
		vel.y -= 16.0 * delta
		entry["vel"] = vel
		node.position += vel * delta
		node.rotation.x += delta * 4.0
		node.rotation.z += delta * 3.0
		node.scale = Vector3.ONE * maxf(life / 1.0, 0.05)
		if life <= 0.0:
			node.queue_free()
			_bursts.remove_at(i)
	# Impact sparks
	for i in range(_impact_sparks.size() - 1, -1, -1):
		var entry: Dictionary = _impact_sparks[i]
		var node = entry["node"]
		if not is_instance_valid(node):
			_impact_sparks.remove_at(i)
			continue
		var life: float = float(entry["life"]) - delta
		entry["life"] = life
		var vel: Vector3 = entry["vel"]
		vel.y -= 14.0 * delta
		entry["vel"] = vel
		node.position += vel * delta
		node.scale = Vector3.ONE * maxf(life / 0.35, 0.02)
		if life <= 0.0:
			node.queue_free()
			_impact_sparks.remove_at(i)
	# Smoke puffs
	for i in range(_smoke_puffs.size() - 1, -1, -1):
		var entry: Dictionary = _smoke_puffs[i]
		var node = entry["node"]
		if not is_instance_valid(node):
			_smoke_puffs.remove_at(i)
			continue
		var life: float = float(entry["life"]) - delta
		entry["life"] = life
		var vel: Vector3 = entry["vel"]
		node.position += vel * delta
		var t := 1.0 - life / float(entry["max_life"])
		node.scale = Vector3.ONE * (1.0 + t * 2.0)
		var mat = node.material_override
		if mat:
			mat.albedo_color.a = clampf(life / float(entry["max_life"]) * 0.6, 0.0, 0.6)
		if life <= 0.0:
			node.queue_free()
			_smoke_puffs.remove_at(i)


func on_enemy_died(enemy, source) -> void:
	if enemy == null or not is_instance_valid(enemy):
		return
	var ename := str(enemy.display_name)
	var col: Color = enemy.stats["color"]
	if enemy.get("character") != null and not enemy.character.is_empty():
		col = enemy.character["color"]
	var pos: Vector3 = enemy.global_position + Vector3(0, 1.0, 0)
	if loot_manager != null and enemy.get("weapon") != null:
		var drop_wid := str(enemy.weapon.get("id", "pistol"))
		var drop_rarity := int(enemy.weapon.get("rarity", 0))
		if drop_wid != "pistol" or drop_rarity > 0:
			loot_manager.spawn_loot(enemy.global_position, {
				"kind": "weapon", "weapon_id": drop_wid, "rarity": drop_rarity,
				"display_name": Weapons.display_name(drop_wid, drop_rarity),
			})
	enemies.erase(enemy)
	spawn_elimination_burst(pos, col)
	var killer_text := "Storm"
	if source != null and is_instance_valid(source):
		if source == player:
			killer_text = "You"
			player.kills += 1
		elif source.get("display_name") != null:
			killer_text = str(source.display_name)
	if killer_text == "You":
		if player != null and player.last_hit_headshot:
			hud.add_kill_feed("HEADSHOT! You eliminated %s" % ename)
		else:
			hud.add_kill_feed("You eliminated %s" % ename)
		Sound.play_elimination()
	else:
		hud.add_kill_feed("%s eliminated %s" % [killer_text, ename])
	if state == "playing" and enemies.is_empty():
		_end_match(true, "You")


func _remote_id_for(source) -> int:
	if source == null or not is_instance_valid(source):
		return -1
	for id in remote_avatars.keys():
		if remote_avatars[id] == source:
			return int(id)
	return -1


func on_player_died(source) -> void:
	if state != "playing":
		return
	var killer_id := _remote_id_for(source)
	if Lobby != null and Lobby.connected and Lobby.in_match and online_respawns_left > 0 and not practice_mode:
		online_respawns_left -= 1
		state = "respawn"
		respawn_timer = 2.5
		player.set_input_enabled(false)
		if killer_id > 0:
			Lobby.send_game_event("downed", {"killer": killer_id})
		if hud:
			hud.show_message("Downed! Respawning in 3...", Color(1.0, 0.72, 0.4))
		Sound.play("lose", -8.0)
		return
	state = "lost"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	player.set_input_enabled(false)
	Sound.stop_wind_ambience()
	Sound.play("lose")
	var placement := enemies.size() + 1
	var stats := _match_stats(false, placement)
	if not practice_mode:
		stats["profile"] = Profile.finish_match(stats)
	if Lobby != null and Lobby.in_match:
		if killer_id > 0:
			Lobby.send_game_event("died", {"killer": killer_id})
		Lobby.report_result(stats)
	hud.show_result(false, stats)


func _respawn_online_player() -> void:
	if player == null or not is_instance_valid(player):
		return
	var spawn_list: Array[Vector3] = world.get_spawn_points()
	var spawn_pos := Vector3(0.0, 0.1, 22.0)
	if not spawn_list.is_empty():
		var best_dist := -1.0
		for attempt in 10:
			var cand: Vector3 = spawn_list[rng.randi_range(0, spawn_list.size() - 1)]
			var nearest := 9999.0
			for avatar in remote_avatars.values():
				if is_instance_valid(avatar):
					nearest = minf(nearest, cand.distance_to(avatar.global_position))
			if nearest > best_dist:
				best_dist = nearest
				spawn_pos = cand
	player.revive(spawn_pos + Vector3(0.0, 0.15, 0.0))
	state = "playing"
	_lock_grace = 0.5
	if not player.touch_mode:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	if Lobby != null and Lobby.connected and Lobby.in_match:
		_send_lobby_sync()
	if hud:
		hud.show_message("Back in the fight!", Color(0.55, 1.0, 0.75))


func _end_match(victory: bool, source_text: String) -> void:
	if state != "playing":
		return
	state = "won" if victory else "lost"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	player.set_input_enabled(false)
	Sound.stop_wind_ambience()
	Sound.play("win" if victory else "lose")
	var stats := _match_stats(victory, 1)
	if victory:
		stats["champion_unlocked"] = Settings.unlock_champion()
	if not practice_mode:
		stats["profile"] = Profile.finish_match(stats)
	if Lobby != null and Lobby.in_match:
		Lobby.report_result(stats)
	hud.show_result(victory, stats)


func _spawn_supply_drop() -> void:
	_supply_dropped = true
	if storm == null or world == null or loot_manager == null:
		return
	var center: Vector2 = storm.get_safe_center()
	var radius: float = maxf(float(storm.get_safe_radius()) * 0.55, 6.0)
	supply_pos = world.get_random_safe_point(center, radius)
	_supply_visual = MeshInstance3D.new()
	var crate := BoxMesh.new()
	crate.size = Vector3(1.7, 1.5, 1.7)
	_supply_visual.mesh = crate
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.95, 0.62, 0.2)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.55, 0.15)
	mat.emission_energy_multiplier = 1.4
	_supply_visual.material_override = mat
	_supply_visual.position = supply_pos + Vector3(0, 0.8, 0)
	add_child(_supply_visual)
	var beam := MeshInstance3D.new()
	var beam_mesh := CylinderMesh.new()
	beam_mesh.top_radius = 0.3
	beam_mesh.bottom_radius = 1.4
	beam_mesh.height = 22.0
	beam_mesh.radial_segments = 10
	beam.mesh = beam_mesh
	var beam_mat := StandardMaterial3D.new()
	beam_mat.albedo_color = Color(1.0, 0.72, 0.2, 0.22)
	beam_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	beam_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	beam_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	beam_mat.emission_enabled = true
	beam_mat.emission = Color(1.0, 0.62, 0.18)
	beam_mat.emission_energy_multiplier = 1.2
	beam.material_override = beam_mat
	beam.position = supply_pos + Vector3(0, 11.0, 0)
	add_child(beam)
	loot_manager.spawn_loot(supply_pos + Vector3(1.8, 0.1, 0.2), {"kind": "weapon", "weapon_id": "ar", "rarity": 4, "display_name": "Legendary Ranger AR"})
	loot_manager.spawn_loot(supply_pos + Vector3(-1.8, 0.1, -0.4), {"kind": "weapon", "weapon_id": "sniper", "rarity": 4, "display_name": "Legendary Starlight Sniper"})
	loot_manager.spawn_loot(supply_pos + Vector3(0.0, 0.1, 1.9), {"kind": "shield", "weapon_id": "", "rarity": 4, "amount": 50, "display_name": "Shield Potion"})
	loot_manager.spawn_loot(supply_pos + Vector3(0.4, 0.1, -1.9), {"kind": "health", "weapon_id": "", "rarity": 4, "amount": 60, "display_name": "Medkit"})
	if hud:
		hud.add_kill_feed("Supply drop landed - check the map")
	Sound.play("storm_alert", -8.0, 1.2)


func _match_stats(victory: bool, placement: int) -> Dictionary:
	var accuracy := 0.0
	if player and player.shots_fired > 0:
		accuracy = float(player.shots_hit) / float(player.shots_fired) * 100.0
	return {
		"practice": practice_mode,
		"seed": _world_seed,
		"victory": victory,
		"placement": placement,
		"total_players": total_players,
		"kills": player.kills if player else 0,
		"damage": player.damage_dealt if player else 0.0,
		"headshots": player.headshots if player else 0,
		"slides": player.slides_used if player else 0,
		"shields_used": player.shields_used if player else 0,
		"shots_fired": player.shots_fired if player else 0,
		"min_health": player.min_health if player else 100.0,
		"weapon_use": player.weapon_damage.duplicate() if player else {},
		"time": match_time,
		"accuracy": accuracy,
		"loot": player.loot_collected if player else 0,
	}


func get_player_stats() -> Dictionary:
	return _match_stats(state == "won", 1)
