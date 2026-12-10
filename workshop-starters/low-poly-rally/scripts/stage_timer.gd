extends Node
## stage_timer.gd - the A-to-B rally sprint.
##
## HOW A RUN WORKS
## ---------------
## 1. The car starts at A and a short countdown runs.
## 2. On GO the clock starts and the car is unfrozen.
## 3. Crossing the yellow sector gates records split times.
## 4. Crossing the white FINISH B gate stops the clock and saves the best time.
## 5. R restarts the sprint from A at any time.
##
## TWO KINDS OF TRACK
## ------------------
## The straight stage measures progress along the Z axis.
## The curved stage has a Path3D called TrackPath. When track_path is found,
## progress is measured along the curve instead, so corners work correctly.
##
## The HUD listens to the signals below instead of reading these variables,
## which keeps the timer and the display separate and easy to teach.

signal countdown_updated(value: float)
signal race_started
signal split_taken(number: int, seconds: float)
signal split_delta(number: int, delta: float)
signal stage_finished(total: float, splits: Array, best: float, is_new_best: bool)
signal stage_failed(total: float, splits: Array, best: float)
signal time_updated(seconds: float)
signal progress_updated(distance_done: float, distance_left: float, fraction: float)
signal recovered
signal weather_changed(factor: float)

enum State { COUNTDOWN, RUNNING, RECOVERING, FINISHED }

@export var countdown_seconds := 3.0
@export var car: RallyCar
@export var finish_gate: Area3D
@export var sectors: Array[Area3D] = []

## After a wreck the car is put back on the last sector gate automatically.
## Turn this off if you want every wreck to end the run.
@export var checkpoint_respawn := true
## How long the wreck animation is allowed to play before recovery.
@export var wreck_recover_delay := 2.5

@export_group("Weather")
## Enable mid-stage weather transition from dry to wet.
@export var weather_enabled := false
## Seconds after GO when weather starts changing.
@export var weather_start_time := 35.0
## Seconds for the full dry → wet transition.
@export var weather_transition_time := 12.0

@export_group("Ghost Car")
## Show a translucent ghost replay of the best lap.
@export var ghost_enabled := true

## Optional. If this is set (or a node in the "track_path" group exists),
## progress follows the curve instead of a straight Z line.
@export var track_path: Path3D

## Best times are saved per stage, so the two tracks do not overwrite each other.
@export var stage_id := "sprint"

const BEST_PATH := "user://low_poly_rally_best.cfg"

var state := State.COUNTDOWN
var countdown_left := 3.0
var start_time := 0.0
var splits: Array[float] = []
var next_sector := 0
var best_time := 0.0
var best_splits: Array[float] = []
var last_checkpoint_offset := 0.0
var recover_left := 0.0
var checkpoint_offsets: PackedFloat32Array = []
var next_checkpoint := 0

## Weather state.
var _weather_factor := 0.0
var _world_env: WorldEnvironment
var _base_fog_density := 0.0
var _base_fog_enabled := false
var _base_ambient: Color = Color.WHITE

## Rain particles (spawned when weather is enabled).
var _rain: CPUParticles3D

## Path for the stage thumbnail image.
var _thumb_path: String

## Ghost car state.
var _ghost_recorder: GhostRecorder
var _ghost_car: GhostCar
var _best_ghost_frames: Array = []

# Straight-track bounds.
var stage_start_z := 0.0
var stage_finish_z := 0.0

# Curved-track bounds, measured in metres along the Path3D.
var stage_start_offset := 0.0
var stage_finish_offset := 0.0

var stage_length := 1.0

func _ready() -> void:
	add_to_group("stage_timer")

	# These fall-backs let the scene work even if nothing is wired by hand.
	if car == null:
		car = get_node_or_null("../Car") as RallyCar
	if track_path == null:
		track_path = get_tree().get_first_node_in_group("track_path") as Path3D
	if finish_gate == null:
		finish_gate = get_tree().get_first_node_in_group("finish_gate") as Area3D
	if finish_gate == null:
		finish_gate = get_node_or_null("../FinishGate") as Area3D

	if sectors.is_empty():
		if track_path != null:
			# Curved track: the builder puts each sector in the "sector" group.
			var found := get_tree().get_nodes_in_group("sector")
			found.sort_custom(_sort_by_track_progress)
			for gate in found:
				if gate is Area3D:
					sectors.append(gate)
		else:
			# Straight track: keep the original name-based lookup.
			for gate_name in ["Sector1", "Sector2", "Sector3"]:
				var gate := get_node_or_null("../" + gate_name) as Area3D
				if gate != null:
					sectors.append(gate)

	# The builder creates small blue checkpoint flags in a group. Hand-placed
	# TrackCheckpoint nodes are in the same group, so both work here.
	if track_path != null and track_path.curve != null:
		for checkpoint in get_tree().get_nodes_in_group("checkpoint"):
			if checkpoint is Node3D:
				var local := track_path.to_local((checkpoint as Node3D).global_position)
				checkpoint_offsets.append(track_path.curve.get_closest_offset(local))
			else:
				var fraction := float(checkpoint.get_meta("track_progress", 0.0))
				checkpoint_offsets.append(fraction * track_path.curve.get_baked_length())
		checkpoint_offsets.sort()

	if car != null:
		car.wrecked.connect(_on_car_wrecked)
	if finish_gate != null:
		finish_gate.body_entered.connect(_on_finish)
	for i in sectors.size():
		sectors[i].body_entered.connect(_on_sector.bind(i))

	# A debug/editor rebuild replaces the generated gates, so re-bind them.
	var builder := get_tree().get_first_node_in_group("track_builder")
	if builder != null and builder.has_signal("rebuilt"):
		builder.connect("rebuilt", _rebind_gates)

	_place_car_at_track_start()
	_cache_stage_bounds()
	load_best()

	# On-screen co-driver calls.
	if not Engine.is_editor_hint() and car != null and track_path != null:
		var pacenotes := PacenoteSystem.new()
		pacenotes.car = car
		pacenotes.track_path = track_path
		# The stage root is still adding its own children during our _ready, so
		# defer this or Godot rejects the add.
		get_parent().add_child.call_deferred(pacenotes)

	# Ghost recorder.
	_ghost_recorder = GhostRecorder.new()
	if ghost_enabled:
		_best_ghost_frames = GhostRecorder.load_frames(stage_id)
		if not _best_ghost_frames.is_empty():
			_ghost_car = GhostCar.new()
			_ghost_car.name = "GhostCar"
			get_parent().add_child.call_deferred(_ghost_car)
			_ghost_car.visible = false

	# World environment for weather.
	if weather_enabled:
		_world_env = get_parent().get_node_or_null("WorldEnvironment") as WorldEnvironment
		if _world_env == null:
			_world_env = get_tree().root.get_children()[-1].find_child(
				"WorldEnvironment", true, false
			) as WorldEnvironment
		if _world_env != null and _world_env.environment != null:
			_base_fog_density = _world_env.environment.fog_density
			_base_fog_enabled = _world_env.environment.fog_enabled
			_base_ambient = _world_env.environment.ambient_light_color

	restart_race()

	if not Engine.is_editor_hint():
		_thumb_path = "user://thumbnails/" + stage_id + ".png"
		_capture_thumbnail.call_deferred()
		if weather_enabled:
			_setup_rain()

func _process(delta: float) -> void:
	# R restarts the sprint at any moment.
	if Input.is_action_just_pressed("reset"):
		restart_race()
		return

	# T (respawn) jumps back to the last sector gate without restarting.
	if Input.is_action_just_pressed("respawn"):
		if state == State.RUNNING or state == State.RECOVERING:
			_respawn_at_checkpoint()
			return

	if state == State.COUNTDOWN:
		countdown_left -= delta
		countdown_updated.emit(countdown_left)
		if countdown_left <= 0.0:
			state = State.RUNNING
			start_time = _now()
			if car != null:
				car.frozen = false
			race_started.emit()
	elif state == State.RUNNING or state == State.RECOVERING:
		# The clock keeps running while the wreck animation plays, so a
		# crash always costs time even when the car recovers.
		var elapsed := _now() - start_time
		time_updated.emit(elapsed)
		if state == State.RECOVERING:
			recover_left -= delta
			if recover_left <= 0.0:
				_respawn_at_checkpoint()

		# Ghost car recording.
		if _ghost_recorder != null and car != null and state == State.RUNNING:
			_ghost_recorder.record(car, elapsed)

		# Ghost car playback.
		if _ghost_car != null and _ghost_car.is_active():
			_ghost_car.advance(delta)

		# Weather transition.
		if weather_enabled and state == State.RUNNING:
			_update_weather(elapsed)

	# Keep rain centred on the car.
	if _rain != null and _rain.emitting and car != null:
		_rain.global_position = car.global_position + Vector3(0, 15, 0)

	_emit_progress()

## Sort helper for the curved track's sectors.
func _sort_by_track_progress(a: Node, b: Node) -> bool:
	return float(a.get_meta("track_progress", 0.0)) < float(b.get_meta("track_progress", 0.0))

## On a Path3D stage the car starts on the road itself, a few metres in from
## the first point. Move the Path3D start point and the car follows.
func _place_car_at_track_start() -> void:
	if track_path == null or track_path.curve == null or car == null:
		return

	var length := track_path.curve.get_baked_length()
	if length <= 0.1:
		return

	var offset := minf(5.0, length * 0.5)
	car.set_start_transform(_track_transform_at(offset))

## Build a car transform on the road at any distance along the Path3D.
func _track_transform_at(offset: float) -> Transform3D:
	var curve := track_path.curve
	var length := curve.get_baked_length()
	var path_xform := track_path.global_transform
	var pos := path_xform * curve.sample_baked(offset)
	var ahead := path_xform * curve.sample_baked(minf(offset + 0.5, length))
	var tangent := (ahead - pos).normalized()
	if tangent.length_squared() < 0.01:
		tangent = Vector3.FORWARD

	var yaw := atan2(tangent.x, tangent.z)
	return Transform3D(Basis(Vector3.UP, yaw), pos + Vector3.UP * 1.2)

## Cache where A and B are so progress can be calculated.
func _cache_stage_bounds() -> void:
	if track_path != null and track_path.curve != null:
		var curve := track_path.curve
		if car != null:
			stage_start_offset = curve.get_closest_offset(track_path.to_local(car.global_position))
		if finish_gate != null:
			stage_finish_offset = curve.get_closest_offset(track_path.to_local(finish_gate.global_position))
		else:
			stage_finish_offset = curve.get_baked_length()
		stage_length = maxf(stage_finish_offset - stage_start_offset, 0.001)
		return

	# Straight track: the car starts at A and the finish gate marks B.
	if car != null:
		stage_start_z = car.global_position.z
	if finish_gate != null:
		stage_finish_z = finish_gate.global_position.z
	stage_length = maxf(stage_start_z - stage_finish_z, 0.001)

## Tell the HUD how far along the stage the car is.
func _emit_progress() -> void:
	if car == null:
		return

	var done := 0.0
	var left := stage_length
	var fraction := 0.0

	if track_path != null and track_path.curve != null:
		# Curved track: find the closest point on the road curve.
		var offset := track_path.curve.get_closest_offset(track_path.to_local(car.global_position))
		done = clampf(offset - stage_start_offset, 0.0, stage_length)
		left = maxf(stage_length - done, 0.0)
		fraction = done / stage_length
		_advance_checkpoints(offset)
	else:
		# Straight track: use the car's Z position.
		done = clampf(stage_start_z - car.global_position.z, 0.0, stage_length)
		left = maxf(stage_length - done, 0.0)
		fraction = done / stage_length

	progress_updated.emit(done, left, fraction)

## Move the recovery point forward every time the car passes a blue flag.
## Respawn a few metres before the flag so the car appears on clean road.
func _advance_checkpoints(offset: float) -> void:
	while next_checkpoint < checkpoint_offsets.size() and offset >= checkpoint_offsets[next_checkpoint]:
		last_checkpoint_offset = maxf(checkpoint_offsets[next_checkpoint] - 8.0, 0.0)
		next_checkpoint += 1

## Put the car and the ragdolls back at the start and begin a new countdown.
func restart_race() -> void:
	state = State.COUNTDOWN
	countdown_left = countdown_seconds
	splits.clear()
	next_sector = 0
	last_checkpoint_offset = stage_start_offset
	recover_left = 0.0
	next_checkpoint = 0

	# Reset ghost recorder and start ghost playback if frames exist.
	if _ghost_recorder != null:
		_ghost_recorder.reset()
	if _ghost_car != null and not _best_ghost_frames.is_empty():
		_ghost_car.setup(_best_ghost_frames)

	# Reset weather.
	_weather_factor = 0.0
	_apply_weather(0.0)

	if car != null:
		car.reset_to_start()
		car.frozen = true

	reset_ragdolls()

	countdown_updated.emit(countdown_left)
	time_updated.emit(0.0)
	_emit_progress()

## Spectators are in the "ragdoll" group, so one call wakes or resets them all.
func reset_ragdolls() -> void:
	for ragdoll in get_tree().get_nodes_in_group("ragdoll"):
		if ragdoll.has_method("reset_pose"):
			ragdoll.reset_pose()

## A sector only counts if the car passes the gates in order.
func _on_sector(body: Node3D, index: int) -> void:
	if body != car or state != State.RUNNING or index != next_sector:
		return
	splits.append(_now() - start_time)
	next_sector += 1

	# Each sector gate is also a checkpoint. Respawn a few metres before it
	# so the car never appears inside the gate it just crossed.
	if track_path != null and track_path.curve != null:
		var fraction := float(sectors[index].get_meta("track_progress", 0.0))
		var gate_offset := fraction * track_path.curve.get_baked_length()
		last_checkpoint_offset = maxf(gate_offset - 8.0, 0.0)

	split_taken.emit(index + 1, splits[-1])
	# Emit +/- vs best split for the HUD to show.
	if best_splits.size() > index:
		split_delta.emit(index + 1, splits[-1] - best_splits[index])
	else:
		split_delta.emit(index + 1, 0.0)

## Cross the finish line: stop the clock and save a new best time if needed.
func _on_finish(body: Node3D) -> void:
	if body != car or state != State.RUNNING:
		return
	state = State.FINISHED
	if car != null:
		car.frozen = true

	var total := _now() - start_time
	var is_new_best := best_time <= 0.0 or total < best_time
	if is_new_best:
		best_time = total
		best_splits = splits.duplicate()
		save_best(total)
		# Save ghost frames only on a new best.
		if ghost_enabled and _ghost_recorder != null and _ghost_recorder.frame_count() > 0:
			_ghost_recorder.save(stage_id)
			_best_ghost_frames = _ghost_recorder.get_frames()
			if _ghost_car == null:
				_ghost_car = GhostCar.new()
				_ghost_car.name = "GhostCar"
				get_parent().add_child.call_deferred(_ghost_car)
				_ghost_car.visible = false
	stage_finished.emit(total, splits, best_time, is_new_best)

## A wreck either starts checkpoint recovery or ends the run, depending on
## the checkpoint_respawn setting.
func _on_car_wrecked() -> void:
	if state != State.RUNNING:
		return

	if checkpoint_respawn:
		state = State.RECOVERING
		recover_left = wreck_recover_delay
		if car != null:
			car.frozen = true
	else:
		# Wrecks end the run when checkpoint recovery is off. Freeze the car and
		# report a DNF so the HUD can offer Retry instead of hanging silently.
		state = State.FINISHED
		if car != null:
			car.frozen = true
		var total := _now() - start_time
		stage_failed.emit(total, splits.duplicate(), best_time)

func reload_track() -> void:
	_rebind_gates()
	_place_car_at_track_start()
	_cache_stage_bounds()
	restart_race()

## Re-find the generated gates after a rebuild so the finish and sectors still
## fire. The old nodes are freed by TrackBuilder before this runs.
func _rebind_gates() -> void:
	finish_gate = get_tree().get_first_node_in_group("finish_gate") as Area3D
	if finish_gate != null and not finish_gate.body_entered.is_connected(_on_finish):
		finish_gate.body_entered.connect(_on_finish)

	sectors.clear()
	var found := get_tree().get_nodes_in_group("sector")
	found.sort_custom(_sort_by_track_progress)
	for gate in found:
		if gate is Area3D:
			sectors.append(gate)
	for i in sectors.size():
		sectors[i].body_entered.connect(_on_sector.bind(i))

	checkpoint_offsets.clear()
	if track_path != null and track_path.curve != null:
		for checkpoint in get_tree().get_nodes_in_group("checkpoint"):
			if checkpoint is Node3D:
				var local := track_path.to_local((checkpoint as Node3D).global_position)
				checkpoint_offsets.append(track_path.curve.get_closest_offset(local))
			else:
				var fraction := float(checkpoint.get_meta("track_progress", 0.0))
				checkpoint_offsets.append(fraction * track_path.curve.get_baked_length())
		checkpoint_offsets.sort()

## Put the car back on the road at the last sector gate and repair it.
## The stage clock is not reset, so the recovery time is part of your run.
func _respawn_at_checkpoint() -> void:
	if state == State.FINISHED:
		return

	if car != null:
		if track_path != null and track_path.curve != null:
			car.respawn_at(_track_transform_at(last_checkpoint_offset))
		else:
			car.reset_to_start()
		car.frozen = false

	recover_left = 0.0
	if state != State.COUNTDOWN:
		state = State.RUNNING
	recovered.emit()

## Debug shortcut (F1): jump to the last checkpoint without a wreck.
func debug_respawn() -> void:
	if state == State.FINISHED:
		state = State.RUNNING
	_respawn_at_checkpoint()

func load_best() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(BEST_PATH) == OK:
		best_time = float(cfg.get_value(stage_id, "best_time", 0.0))
		var loaded: Array = cfg.get_value(stage_id, "best_splits", [])
		best_splits.clear()
		for v in loaded:
			best_splits.append(float(v))

func save_best(total: float) -> void:
	var cfg := ConfigFile.new()
	cfg.load(BEST_PATH)
	cfg.set_value(stage_id, "best_time", total)
	if not best_splits.is_empty():
		cfg.set_value(stage_id, "best_splits", best_splits)
	cfg.save(BEST_PATH)

## Milliseconds are precise enough for a short rally sprint.
func _now() -> float:
	return Time.get_ticks_msec() / 1000.0

func _update_weather(elapsed: float) -> void:
	if elapsed < weather_start_time:
		return
	var t := clampf((elapsed - weather_start_time) / maxf(weather_transition_time, 0.1), 0.0, 1.0)
	if absf(t - _weather_factor) < 0.001:
		return
	_weather_factor = t
	_apply_weather(t)
	weather_changed.emit(t)

func _apply_weather(factor: float) -> void:
	if car != null:
		car.apply_wet_factor(factor)
	if _rain != null:
		_rain.emitting = factor > 0.1
		_rain.speed_scale = maxf(factor, 0.1)
	if _world_env == null or _world_env.environment == null:
		return
	var env := _world_env.environment
	if factor > 0.001:
		env.fog_enabled = true
		env.fog_density = lerpf(_base_fog_density, _base_fog_density + 0.02, factor)
		env.ambient_light_color = _base_ambient.lerp(Color(0.52, 0.56, 0.62), factor * 0.6)
	else:
		env.fog_enabled = _base_fog_enabled
		env.fog_density = _base_fog_density
		env.ambient_light_color = _base_ambient

## ── Feature: rain particles ──────────────────────────────────────────────────

func _setup_rain() -> void:
	_rain = CPUParticles3D.new()
	_rain.name = "RainParticles"
	_rain.amount = 500
	_rain.lifetime = 1.0
	_rain.fixed_fps = 0
	_rain.spread = 0.0
	_rain.direction = Vector3(0.08, -1.0, 0.0)
	_rain.initial_velocity_min = 18.0
	_rain.initial_velocity_max = 22.0
	_rain.gravity = Vector3.ZERO
	_rain.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	_rain.emission_box_extents = Vector3(28.0, 0.5, 28.0)
	_rain.local_coords = false
	_rain.emitting = false
	_rain.speed_scale = 0.1
	var mesh := QuadMesh.new()
	mesh.size = Vector2(0.025, 0.35)
	var mat := StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.albedo_color = Color(0.72, 0.82, 1.0, 0.45)
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
	mesh.material = mat
	_rain.mesh = mesh
	get_parent().add_child.call_deferred(_rain)

## ── Feature: stage thumbnail ─────────────────────────────────────────────────

func _capture_thumbnail() -> void:
	# Headless runs have no rendering device, so there is nothing to capture.
	if DisplayServer.get_name() == "headless":
		return
	if FileAccess.file_exists(_thumb_path):
		return
	DirAccess.make_dir_recursive_absolute("user://thumbnails")

	var vp := SubViewport.new()
	vp.size = Vector2i(256, 192)
	vp.transparent_bg = false
	vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	get_parent().add_child(vp)

	var cam := Camera3D.new()
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	cam.size = 300.0
	cam.far = 2000.0
	# Add the camera first so it is inside the tree before we aim it.
	vp.add_child(cam)

	if track_path != null and track_path.curve != null:
		var center := Vector3.ZERO
		var n := track_path.curve.get_point_count()
		for i in n:
			center += track_path.global_transform * track_path.curve.get_point_position(i)
		if n > 0:
			center /= float(n)
		cam.look_at_from_position(center + Vector3(0, 400, 0), center, Vector3.FORWARD)

	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw

	var tex := vp.get_texture()
	if tex == null:
		vp.queue_free()
		return
	var img := tex.get_image()
	if img != null:
		img.save_png(_thumb_path)
	vp.queue_free()
