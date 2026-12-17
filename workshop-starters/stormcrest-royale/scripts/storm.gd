extends Node3D
## The shrinking storm. The purple wall closes in over six stages and hurts
## anyone caught outside it. The next safe zone is always inside the current one.

const STAGES := [
	{"wait": 120.0, "shrink": 40.0, "radius": 100.0, "dps": 1.0},
	{"wait": 80.0, "shrink": 38.0, "radius": 72.0, "dps": 2.0},
	{"wait": 65.0, "shrink": 32.0, "radius": 48.0, "dps": 4.0},
	{"wait": 52.0, "shrink": 28.0, "radius": 30.0, "dps": 7.0},
	{"wait": 40.0, "shrink": 24.0, "radius": 14.0, "dps": 12.0},
	{"wait": 30.0, "shrink": 18.0, "radius": 4.0, "dps": 22.0},
]

var game
var rng := RandomNumberGenerator.new()
var active := false
var phase := "waiting"
var stage_index := 0
var timer := 0.0
var dps := 0.0
var current_center := Vector2.ZERO
var current_radius := 100.0
var safe_center := Vector2.ZERO
var safe_radius := 72.0
var shrink_from_center := Vector2.ZERO
var shrink_from_radius := 100.0
var shrink_duration := 1.0
var _wall: MeshInstance3D
var _wall_mat: StandardMaterial3D
var _pulse := 0.0
var _warned := false
var _time := 0.0


func _speed() -> float:
	return clampf(Settings.storm_speed, 0.25, 4.0)


func _wait(i: int) -> float:
	return float(STAGES[i]["wait"]) * _speed()


func _shrink(i: int) -> float:
	return float(STAGES[i]["shrink"]) * _speed()


func configure(game_ref, seed_rng: RandomNumberGenerator) -> void:
	game = game_ref
	rng = seed_rng
	current_center = Vector2.ZERO
	current_radius = 145.0
	stage_index = 0
	phase = "waiting"
	dps = 0.0
	safe_center = Vector2.ZERO
	safe_radius = STAGES[0]["radius"]
	_choose_next_safe_zone()
	timer = _wait(0)


func _ready() -> void:
	_build_wall()


func _build_wall() -> void:
	var mesh := CylinderMesh.new()
	mesh.top_radius = 1.0
	mesh.bottom_radius = 1.0
	mesh.height = 40.0
	mesh.radial_segments = 56
	mesh.rings = 1
	mesh.cap_top = false
	mesh.cap_bottom = false
	_wall_mat = StandardMaterial3D.new()
	_wall_mat.albedo_color = Color(0.62, 0.3, 1.0, 0.16)
	_wall_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_wall_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_wall_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	_wall_mat.emission_enabled = true
	_wall_mat.emission = Color(0.68, 0.32, 1.0)
	_wall_mat.emission_energy_multiplier = 1.2
	_wall = MeshInstance3D.new()
	_wall.mesh = mesh
	_wall.material_override = _wall_mat
	_wall.position = Vector3(0, 20.0, 0)
	_wall.scale = Vector3(current_radius, 1.0, current_radius)
	add_child(_wall)


func start() -> void:
	active = true
	phase = "waiting"
	timer = _wait(0)
	_warned = false
	_choose_next_safe_zone()


func _choose_next_safe_zone() -> void:
	var target_radius: float = STAGES[stage_index]["radius"]
	safe_radius = target_radius
	var max_offset := maxf(current_radius - target_radius - 4.0, 0.0)
	var angle := rng.randf_range(0.0, TAU)
	var dist := rng.randf_range(0.0, max_offset) * 0.85
	safe_center = current_center + Vector2(cos(angle), sin(angle)) * dist
	if safe_center.length() + target_radius > 130.0:
		safe_center = safe_center.normalized() * maxf(130.0 - target_radius, 0.0)


func _physics_process(delta: float) -> void:
	_time += delta
	if active:
		_tick(delta)
	_update_wall(delta)


func _tick(delta: float) -> void:
	match phase:
		"waiting":
			timer -= delta
			if timer <= 10.0 and not _warned:
				_warned = true
				Sound.play("storm")
			if timer <= 0.0:
				phase = "shrinking"
				shrink_duration = _shrink(stage_index)
				timer = shrink_duration
				shrink_from_center = current_center
				shrink_from_radius = current_radius
				dps = STAGES[stage_index]["dps"]
				Sound.play("storm")
			_apply_storm_damage(delta)
		"shrinking":
			timer -= delta
			var t := clampf(1.0 - timer / maxf(shrink_duration, 0.01), 0.0, 1.0)
			current_center = shrink_from_center.lerp(safe_center, t)
			current_radius = lerpf(shrink_from_radius, safe_radius, t)
			if timer <= 0.0:
				current_center = safe_center
				current_radius = safe_radius
				stage_index += 1
				_warned = false
				if stage_index >= STAGES.size():
					phase = "final"
					dps = STAGES[STAGES.size() - 1]["dps"]
				else:
					phase = "waiting"
					timer = _wait(stage_index)
					_choose_next_safe_zone()
			_apply_storm_damage(delta)
		"final":
			_apply_storm_damage(delta)


func _apply_storm_damage(delta: float) -> void:
	if game == null or game.state != "playing":
		return
	if dps <= 0.0:
		return
	var amount := dps * delta
	for node in get_tree().get_nodes_in_group("player"):
		if node.has_method("take_storm_damage") and is_outside(node.global_position):
			node.take_storm_damage(amount)
	for node in get_tree().get_nodes_in_group("enemy"):
		if node.has_method("take_storm_damage") and is_outside(node.global_position):
			node.take_storm_damage(amount)


func _update_wall(delta: float) -> void:
	if _wall == null:
		return
	_pulse += delta
	_wall.position = Vector3(current_center.x, 20.0, current_center.y)
	_wall.scale = Vector3(current_radius, 1.0, current_radius)
	var fade := 0.85 + sin(_pulse * 3.0) * 0.15
	_wall_mat.emission_energy_multiplier = 1.0 + fade * 0.4


func is_outside(pos: Vector3) -> bool:
	return Vector2(pos.x, pos.z).distance_to(current_center) > current_radius


func is_in_safe_zone(pos: Vector3) -> bool:
	return Vector2(pos.x, pos.z).distance_to(safe_center) <= safe_radius


func distance_outside(pos: Vector3) -> float:
	return Vector2(pos.x, pos.z).distance_to(current_center) - current_radius


func get_safe_center() -> Vector2:
	return safe_center


func get_safe_radius() -> float:
	return safe_radius


func get_status_text() -> String:
	var secs := int(ceil(maxf(timer, 0.0)))
	var mins := secs / 60
	var rem := secs % 60
	var clock := "%d:%02d" % [mins, rem]
	if phase == "waiting":
		return "Storm shrinks in " + clock
	if phase == "shrinking":
		return "Storm closing! " + clock
	return "Final storm"


func get_stage_label() -> String:
	return "Zone %d / %d" % [mini(stage_index + 1, STAGES.size()), STAGES.size()]
