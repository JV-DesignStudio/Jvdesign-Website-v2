extends Node3D
## Runs one Battle Royale match: builds the island, spawns the player, 30 AI
## rivals, loot and the storm, then watches for victory or defeat.

const WORLD_SCRIPT = preload("res://scripts/world.gd")
const LOOT_MANAGER_SCRIPT = preload("res://scripts/loot_manager.gd")
const STORM_SCRIPT = preload("res://scripts/storm.gd")
const HUD_SCRIPT = preload("res://scripts/hud.gd")
const PLAYER_SCENE = preload("res://scenes/player.tscn")
const REMOTE_RANGER_SCRIPT = preload("res://scripts/remote_ranger.gd")
const ENEMY_SCENE = preload("res://scenes/enemy.tscn")
const MAIN_SCENE := "res://scenes/main.tscn"
const GAME_SCENE := "res://scenes/game.tscn"

const AI_COUNT := 30
const ENEMY_NAMES := [
	"Blaze", "Moss", "Tango", "Nova", "Pebble", "Ziggy", "Fizz", "Mango",
	"Cobalt", "Sprout", "Bolt", "Juno", "Pickle", "Dash", "Clover", "Rivet",
	"Pepper", "Sunny", "Bramble", "Wobble", "Pipkin", "Tofu", "Comet", "Noodle",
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
var _lobby_sync_timer := 0.0


func _ready() -> void:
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
	loot_manager.spawn_all(world, rng, 96 if practice_mode else 160)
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
	var spawn_count := 5 if practice_mode else clampi(Settings.match_bot_count, 1, AI_COUNT)
	var assignments: Array[Vector3] = _assign_spawns(spawn_list, spawn_count + 1, rng)
	var player_spawn: Vector3 = Vector3(0, 0.1, 22)
	if not assignments.is_empty():
		player_spawn = assignments[0]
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
	for i in spawn_count:
		var personality: String = PERSONALITY_CYCLE[i % PERSONALITY_CYCLE.size()]
		var spawn_pos := _pick_enemy_spawn(spawn_list, used_spawns, player_spawn)
		if i + 1 < assignments.size():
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
	state = "briefing"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	player.set_input_enabled(false)


func _assign_spawns(spawn_list: Array[Vector3], count: int, random: RandomNumberGenerator) -> Array[Vector3]:
	var points: Array[Vector3] = spawn_list.duplicate()
	_shuffle(points, random)
	for min_dist in [26.0, 20.0, 14.0, 9.0, 0.0]:
		var chosen: Array[Vector3] = []
		for p in points:
			var ok := true
			for c in chosen:
				if Vector2(p.x - c.x, p.z - c.z).length() < min_dist:
					ok = false
					break
			if ok:
				chosen.append(p)
				if chosen.size() >= count:
					return chosen
		if chosen.size() >= count:
			return chosen
	return points.slice(0, mini(count, points.size()))


func _pick_enemy_spawn(spawn_list: Array[Vector3], used: Array[Vector3], player_pos: Vector3) -> Vector3:
	if spawn_list.is_empty():
		return Vector3(rng.randf_range(-100, 100), 0.1, rng.randf_range(-100, 100))
	for attempt in 40:
		var candidate: Vector3 = spawn_list[rng.randi_range(0, spawn_list.size() - 1)]
		if candidate.distance_to(player_pos) < 18.0:
			continue
		var too_close := false
		for other in used:
			if candidate.distance_to(other) < 5.0:
				too_close = true
				break
		if too_close:
			continue
		used.append(candidate)
		return candidate + Vector3(0, 0.1, 0)
	var fallback: Vector3 = spawn_list[rng.randi_range(0, spawn_list.size() - 1)]
	used.append(fallback)
	return fallback + Vector3(0, 0.1, 0)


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


func _process(delta: float) -> void:
	_update_effects(delta)
	if state == "playing" and storm != null and player != null and is_instance_valid(player):
		var gap := absf(storm.distance_outside(player.global_position))
		var intensity := 1.0 if storm.is_outside(player.global_position) else clampf(1.0 - gap / 40.0, 0.15, 1.0)
		Sound.set_storm_ambience(true, intensity)
	else:
		Sound.set_storm_ambience(false, 0.0)
	if state == "playing":
		match_time += delta
		if Lobby != null and Lobby.connected and Lobby.in_match:
			_lobby_sync_timer -= delta
			if _lobby_sync_timer <= 0.0:
				_lobby_sync_timer = 0.1
				_send_lobby_sync()
			_update_remote_avatars(delta)
		if match_time >= 45.0 and not _supply_dropped and not practice_mode:
			_spawn_supply_drop()
		if player and is_instance_valid(player) and player.alive and loot_manager:
			for loot in loot_manager.loot_nodes.duplicate():
				if is_instance_valid(loot) and not loot.collected and loot.kind == "ammo":
					if loot.global_position.distance_to(player.global_position) < 2.5:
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
	})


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
			var entry: Dictionary = characters[absi(hash(str(data.get("name", "Ranger")))) % characters.size()]
			avatar.setup(str(data.get("name", "Ranger")), entry["color"])
			avatar.position = Vector3(float(data.get("x", 0.0)), float(data.get("y", 0.1)), float(data.get("z", 0.0)))
			add_child(avatar)
			remote_avatars[numeric_id] = avatar
		var node = remote_avatars[numeric_id]
		if is_instance_valid(node):
			node.apply_state(Vector3(float(data.get("x", 0.0)), float(data.get("y", 0.1)), float(data.get("z", 0.0))), float(data.get("yaw", 0.0)), float(data.get("health", 100.0)))
	for id in remote_avatars.keys():
		if not seen.has(id):
			var node = remote_avatars[id]
			if is_instance_valid(node):
				node.queue_free()
			remote_avatars.erase(id)


func alert_enemies_to_gunshot(origin: Vector3) -> void:
	for e in enemies:
		if is_instance_valid(e) and e.alive and e.has_method("on_gunshot"):
			e.on_gunshot(origin)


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


func spawn_tracer(from: Vector3, to: Vector3, enemy_shot: bool = false) -> void:
	var diff := to - from
	var length := diff.length()
	if length < 0.3:
		return
	if _tracers.size() > 24:
		var old: Dictionary = _tracers.pop_front()
		if is_instance_valid(old["node"]):
			old["node"].queue_free()
	var dir := diff / length
	var mesh := BoxMesh.new()
	mesh.size = Vector3(0.04, 0.04, length)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _tracer_mat_enemy if enemy_shot else _tracer_mat_player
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
		hud.add_kill_feed("You eliminated %s" % ename)
		Sound.play_elimination()
	else:
		hud.add_kill_feed("%s eliminated %s" % [killer_text, ename])
	if state == "playing" and enemies.is_empty():
		_end_match(true, "You")


func on_player_died(source) -> void:
	if state != "playing":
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
		Lobby.report_result(stats)
	hud.show_result(false, stats)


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
