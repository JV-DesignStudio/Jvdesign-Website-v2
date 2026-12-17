extends CharacterBody3D
## First-person ranger controller: movement, keyboard/mouse, touch and gamepad
## input, weapons, health, shields, healing and loot pickup.

signal message(text: String, color: Color)
signal hit_marker
signal damaged
signal died(source)
signal weapon_changed

const WALK_SPEED := 6.2
const SPRINT_SPEED := 9.6
const CROUCH_SPEED := 3.3
const AIM_SPEED := 4.1
const JUMP_VELOCITY := 8.6
const GRAVITY_FALL := 25.0
const EYE_HEIGHT := 1.62
const CROUCH_EYE := 1.02
const CROUCH_HEIGHT := 1.25
const BASE_FOV := 76.0
const AIM_FOVS := [54.0, 44.0, 34.0]
const SCOPE_FOVS := [30.0, 18.0, 10.0]
const DMR_SCOPE_FOVS := [38.0, 26.0, 16.0]
const MOUSE_SENS := 0.0017
const MAX_SLOTS := 3
const SLIDE_TIME := 0.85
const SLIDE_SPEED := 14.2
const SLIDE_COOLDOWN := 0.45
const SLIDE_MIN_SPEED := 4.4
const SLIDE_EXIT_TIME := 0.30

var game
var camera: Camera3D
var head: Node3D
var viewmodel: Node3D
var alive := true
var health := 100.0
var shield := 0.0
var yaw := 0.0
var pitch := 0.0
var recoil_pitch := 0.0
var recoil_yaw := 0.0
var aiming := false
var crouching := false
var zoom_level := 0
var sprinting := false
var slots: Array[Dictionary] = []
var current_slot := 0
var ammo_pool := {"light": 24, "medium": 0, "shells": 0, "heavy": 0}
var bandages := 1
var medkits := 0
var shield_items := 1
var fire_cooldown := 0.0
var reloading := false
var reload_timer := 0.0
var reload_total := 0.0
var switch_timer := 0.0
var spread_bloom := 0.0
var kills := 0
var damage_dealt := 0.0
var shots_fired := 0
var shots_hit := 0
var loot_collected := 0
var headshots := 0
var weapon_damage: Dictionary = {}
var slides_used := 0
var shields_used := 0
var min_health := 100.0
var input_enabled := true
var jump_requested := false
var _fire_just_pressed := false
var _bob_time := 0.0
var _recoil_kick := 0.0
var _sway := Vector2.ZERO
var _vm_model: Node3D
var _vm_arms: Node3D
var _vm_mag: MeshInstance3D
var _vm_mag_base := Vector3.ZERO
var _muzzle_flash: MeshInstance3D
var _laser_beam: MeshInstance3D
var _laser_dot: MeshInstance3D
var _flash_timer := 0.0
var _reload_sound_timer := 0.0
var _rng := RandomNumberGenerator.new()
var _capsule: CapsuleShape3D
var _collision_shape: CollisionShape3D
var _crouch_active := false
var last_hit_from = null
var last_hit_time := 0.0
var last_hit_headshot := false
var aim_toggled := false
var _step_timer := 0.0
var _heartbeat_timer := 0.0
var _screen_shake := 0.0
var _heal_flash := 0.0
var _shield_flash := 0.0
var touch_mode := false
var touch_move := Vector2.ZERO
var has_extended_mag := false
var has_grip := false
var has_laser := false
var has_muzzle_brake := false
var has_speed_loader := false
var _melee_cooldown := 0.0
var _melee_swing := 0.0
var touch_aim := false
var touch_fire := false
var touch_fire_just := false
var touch_crouch := false
var _joy_move := Vector2.ZERO
var _joy_fire := false
var _joy_aim := false
var _joy_fire_was_down := false
var _joy_jump_was_down := false
var _joy_reload_was_down := false
var _joy_interact_was_down := false
var _joy_swap_was_down := false
var _joy_heal_was_down := false
var _joy_shield_was_down := false
var _joy_slide_was_down := false
var _joy_melee_was_down := false
var sliding := false
var slide_timer := 0.0
var slide_cooldown := 0.0
var slide_exit_timer := 0.0
var slide_dir := Vector3.FORWARD
var _crouch_key_was_down := false
var _slide_sound_timer := 0.0
var _slide_dust_timer := 0.0
var _camera_roll := 0.0
var _land_dip := 0.0
var _was_on_floor := true
var _fall_speed := 0.0
var _idle_time := 0.0
var _vault_active := false
var _vault_elapsed := 0.0
var _vault_duration := 0.34
var _vault_start := Vector3.ZERO
var _vault_target := Vector3.ZERO
var _vault_apex := 0.75


func _ready() -> void:
	add_to_group("player")
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	collision_layer = 2
	collision_mask = 3
	floor_max_angle = deg_to_rad(52.0)
	floor_snap_length = 0.35
	_capsule = CapsuleShape3D.new()
	_capsule.radius = 0.4
	_capsule.height = 1.8
	_collision_shape = CollisionShape3D.new()
	_collision_shape.shape = _capsule
	_collision_shape.position = Vector3(0, 0.9, 0)
	add_child(_collision_shape)
	head = Node3D.new()
	head.position = Vector3(0, EYE_HEIGHT, 0)
	add_child(head)
	camera = Camera3D.new()
	camera.fov = Settings.fov
	camera.near = 0.05
	camera.far = 450.0
	camera.current = true
	head.add_child(camera)
	viewmodel = Node3D.new()
	viewmodel.position = Vector3(0.3, -0.27, -0.55)
	camera.add_child(viewmodel)
	_build_character_arms()
	_muzzle_flash = MeshInstance3D.new()
	var flash_mesh := BoxMesh.new()
	flash_mesh.size = Vector3(0.16, 0.16, 0.16)
	_muzzle_flash.mesh = flash_mesh
	var flash_mat := StandardMaterial3D.new()
	flash_mat.albedo_color = Color(1, 0.9, 0.4)
	flash_mat.emission_enabled = true
	flash_mat.emission = Color(1, 0.8, 0.2)
	flash_mat.emission_energy_multiplier = 3.0
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_muzzle_flash.material_override = flash_mat
	_muzzle_flash.position = Vector3(0.26, -0.2, -0.96)
	_muzzle_flash.visible = false
	_build_laser_fx()
	camera.add_child(_muzzle_flash)
	slots = [{"id": "pistol", "rarity": 0, "mag": 12}]
	current_slot = 0
	ammo_pool = {"light": 24, "medium": 0, "shells": 0, "heavy": 0}
	_rebuild_viewmodel()
	_rng.randomize()
	rotation.y = 0.0


func set_input_enabled(enabled: bool) -> void:
	input_enabled = enabled
	if not enabled:
		aiming = false
		aim_toggled = false
		sprinting = false


func _input(event: InputEvent) -> void:
	if not alive or not input_enabled:
		return
	if event is InputEventMouseMotion:
		var motion := event as InputEventMouseMotion
		if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			var rel := motion.relative
			if rel.length() > 240.0:
				rel = rel.normalized() * 240.0
			var sens := Settings.sensitivity * MOUSE_SENS
			if aiming:
				sens *= Settings.aim_sensitivity
			yaw -= rel.x * sens
			pitch -= rel.y * sens * (-1.0 if Settings.invert_y else 1.0)
			pitch = clampf(pitch, -1.45, 1.45)
			_sway += rel * 0.0005
			_sway = _sway.limit_length(0.055)
	elif event is InputEventMouseButton:
		var button := event as InputEventMouseButton
		if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			if button.button_index == MOUSE_BUTTON_LEFT and button.pressed:
				_fire_just_pressed = true
			elif button.button_index == MOUSE_BUTTON_RIGHT and button.pressed and Settings.toggle_aim:
				aim_toggled = not aim_toggled
				Sound.play("click", -16.0, 1.3)
			elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_UP and aiming:
				change_zoom(-1)
			elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_DOWN and aiming:
				change_zoom(1)
	elif event is InputEventKey:
		var key := event as InputEventKey
		if not key.pressed or key.echo:
			return
		if key.physical_keycode == KEY_1:
			switch_weapon(0)
		elif key.physical_keycode == KEY_2:
			switch_weapon(1)
		elif key.physical_keycode == KEY_3:
			switch_weapon(2)
		elif key.physical_keycode == KEY_4:
			switch_weapon(3)
		elif key.physical_keycode == KEY_5:
			switch_weapon(4)
		elif key.physical_keycode == KEY_6:
			switch_weapon(5)
		else:
			var action := Settings.action_for_key(key.physical_keycode)
			match action:
				"swap":
					if not slots.is_empty():
						switch_weapon((current_slot + 1) % slots.size())
				"reload":
					start_reload()
				"interact":
					if game:
						game.interact()
				"heal":
					use_heal()
				"shield":
					use_shield()
				"inventory":
					if game:
						game.toggle_inventory()
				"jump":
					jump_requested = true
				"melee":
					try_melee()


func _apply_aim_assist(delta: float) -> void:
	if game == null or not is_instance_valid(game):
		return
	var eye: Vector3 = global_position + Vector3(0, head.position.y, 0)
	var forward := Vector3(-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch))
	var best = null
	var best_angle := 0.16
	for e in game.enemies:
		if e == null or not is_instance_valid(e) or not e.alive:
			continue
		var to: Vector3 = e.global_position + Vector3(0, 1.15, 0) - eye
		var dist := to.length()
		if dist < 1.0 or dist > 65.0:
			continue
		var ang := forward.angle_to(to.normalized())
		if ang < best_angle:
			best_angle = ang
			best = e
	if best == null:
		return
	var to2: Vector3 = best.global_position + Vector3(0, 1.15, 0) - eye
	var want_yaw := atan2(-to2.x, -to2.z)
	var want_pitch := atan2(to2.y, Vector2(to2.x, to2.z).length())
	var t := clampf(delta * 4.5, 0.0, 1.0)
	yaw = lerp_angle(yaw, want_yaw, t)
	pitch = lerpf(pitch, want_pitch, t)


func apply_look_input(relative: Vector2, scale_factor: float = 1.0) -> void:
	if not alive or not input_enabled:
		return
	var sens := Settings.sensitivity * MOUSE_SENS * scale_factor
	if aiming:
		sens *= Settings.aim_sensitivity
	yaw -= relative.x * sens
	pitch -= relative.y * sens * (-1.0 if Settings.invert_y else 1.0)
	pitch = clampf(pitch, -1.45, 1.45)


func apply_touch_look(relative: Vector2) -> void:
	apply_look_input(relative * 1.6 * Settings.touch_sensitivity, 1.0)
	_sway = (_sway + relative * 0.0006).limit_length(0.06)


func _poll_gamepad(delta: float) -> void:
	var pads := Input.get_connected_joypads()
	if pads.is_empty():
		_joy_move = Vector2.ZERO
		_joy_fire = false
		_joy_aim = false
		_joy_fire_was_down = false
		return
	var pad: int = pads[0]
	var deadzone: float = Settings.stick_deadzone
	var move := Vector2(Input.get_joy_axis(pad, JOY_AXIS_LEFT_X), Input.get_joy_axis(pad, JOY_AXIS_LEFT_Y))
	_joy_move = move if move.length() > deadzone else Vector2.ZERO
	var look := Vector2(Input.get_joy_axis(pad, JOY_AXIS_RIGHT_X), Input.get_joy_axis(pad, JOY_AXIS_RIGHT_Y))
	if look.length() > deadzone * 0.8:
		apply_look_input(look * delta * 850.0 * Settings.joy_sensitivity, 1.0)
	var fire_down: bool = Input.get_joy_axis(pad, JOY_AXIS_TRIGGER_RIGHT) > 0.35 or Input.is_joy_button_pressed(pad, JOY_BUTTON_RIGHT_SHOULDER)
	_joy_aim = Input.get_joy_axis(pad, JOY_AXIS_TRIGGER_LEFT) > 0.25 or Input.is_joy_button_pressed(pad, JOY_BUTTON_LEFT_SHOULDER)
	if fire_down and not _joy_fire_was_down:
		_fire_just_pressed = true
	_joy_fire = fire_down
	_joy_fire_was_down = fire_down
	var jump_down := Input.is_joy_button_pressed(pad, JOY_BUTTON_A)
	if jump_down and not _joy_jump_was_down:
		jump_requested = true
	_joy_jump_was_down = jump_down
	var reload_down := Input.is_joy_button_pressed(pad, JOY_BUTTON_X)
	if reload_down and not _joy_reload_was_down:
		start_reload()
	_joy_reload_was_down = reload_down
	var interact_down := Input.is_joy_button_pressed(pad, JOY_BUTTON_Y)
	if interact_down and not _joy_interact_was_down and game:
		game.interact()
	_joy_interact_was_down = interact_down
	var swap_down := Input.is_joy_button_pressed(pad, JOY_BUTTON_B)
	if swap_down and not _joy_swap_was_down and not slots.is_empty():
		switch_weapon((current_slot + 1) % slots.size())
	_joy_swap_was_down = swap_down
	var heal_down := Input.is_joy_button_pressed(pad, JOY_BUTTON_DPAD_UP)
	if heal_down and not _joy_heal_was_down:
		use_heal()
	_joy_heal_was_down = heal_down
	var shield_down := Input.is_joy_button_pressed(pad, JOY_BUTTON_DPAD_DOWN)
	if shield_down and not _joy_shield_was_down:
		use_shield()
	_joy_shield_was_down = shield_down
	var slide_down := Input.is_joy_button_pressed(pad, JOY_BUTTON_DPAD_LEFT)
	if slide_down and not _joy_slide_was_down:
		try_slide()
	_joy_slide_was_down = slide_down
	var melee_down := Input.is_joy_button_pressed(pad, JOY_BUTTON_LEFT_STICK)
	if melee_down and not _joy_melee_was_down:
		try_melee()
	_joy_melee_was_down = melee_down


func try_vault() -> bool:
	if _vault_active or not alive or not input_enabled or game == null or game.state != "playing" or not is_on_floor():
		return false
	var forward := Vector3(-sin(yaw), 0.0, -cos(yaw))
	var origin: Vector3 = global_position + Vector3(0, 0.55, 0)
	var space := get_world_3d().direct_space_state
	var probe := PhysicsRayQueryParameters3D.create(origin, origin + forward * 1.35, 1, [get_rid()])
	var hit := space.intersect_ray(probe)
	if hit.is_empty() or float(hit["normal"].y) > 0.35:
		return false
	var dir: Vector3 = hit["position"] - origin
	dir.y = 0.0
	if dir.length() < 0.05:
		return false
	dir = dir.normalized()
	var top_probe := PhysicsRayQueryParameters3D.create(hit["position"] + dir * 0.45 + Vector3(0, 1.8, 0), hit["position"] + dir * 0.45 + Vector3(0, -1.2, 0), 1, [get_rid()])
	var top_hit := space.intersect_ray(top_probe)
	if top_hit.is_empty():
		return false
	var rise: float = float(top_hit["position"].y) - global_position.y
	if rise < 0.25 or rise > 1.35:
		return false
	var land_probe := PhysicsRayQueryParameters3D.create(top_hit["position"] + dir * 1.15 + Vector3(0, 1.4, 0), top_hit["position"] + dir * 1.15 + Vector3(0, -2.4, 0), 1, [get_rid()])
	var land_hit := space.intersect_ray(land_probe)
	if land_hit.is_empty():
		return false
	var target: Vector3 = land_hit["position"] + Vector3(0, 0.06, 0)
	if target.y - global_position.y > 1.4:
		return false
	_vault_start = global_position
	_vault_target = target
	_vault_apex = clampf(rise * 0.6 + 0.35, 0.5, 1.1)
	_vault_elapsed = 0.0
	_vault_duration = clampf(global_position.distance_to(target) / 7.5, 0.28, 0.5)
	_vault_active = true
	Sound.play("footstep", -12.0, 1.1)
	return true


func try_slide() -> bool:
	if not alive or not input_enabled or game == null or game.state != "playing":
		return false
	if slide_timer > 0.0 or slide_cooldown > 0.0 or not is_on_floor():
		return false
	var horizontal := Vector2(velocity.x, velocity.z)
	if horizontal.length() < SLIDE_MIN_SPEED and not sprinting:
		return false
	if horizontal.length() > 0.25:
		slide_dir = Vector3(horizontal.x, 0.0, horizontal.y).normalized()
	else:
		slide_dir = Vector3(-sin(yaw), 0.0, -cos(yaw))
	velocity.x = slide_dir.x * SLIDE_SPEED
	velocity.z = slide_dir.z * SLIDE_SPEED
	slide_timer = SLIDE_TIME
	slide_cooldown = SLIDE_TIME + SLIDE_COOLDOWN
	slide_exit_timer = 0.0
	sliding = true
	_slide_sound_timer = 0.0
	_slide_dust_timer = 0.0
	slides_used += 1
	Profile.record_event("slides", 1.0)
	Sound.play("footstep", -7.0, 0.62)
	if game and game.has_method("spawn_muzzle_smoke"):
		game.spawn_muzzle_smoke(global_position + Vector3(0, 0.15, 0))
	return true


func _physics_process(delta: float) -> void:
	if not alive:
		velocity.x = move_toward(velocity.x, 0.0, 30.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 30.0 * delta)
		if not is_on_floor():
			velocity.y -= GRAVITY_FALL * delta
		move_and_slide()
		return
	if _vault_active:
		_vault_elapsed += delta
		var vt := clampf(_vault_elapsed / _vault_duration, 0.0, 1.0)
		global_position = _vault_start.lerp(_vault_target, vt) + Vector3(0, sin(vt * PI) * _vault_apex, 0)
		velocity = Vector3.ZERO
		if vt >= 1.0:
			_vault_active = false
			global_position = _vault_target
		return
	if health < 35.0:
		_heartbeat_timer -= delta
		if _heartbeat_timer <= 0.0:
			_heartbeat_timer = 0.85
			Sound.play("heartbeat", -8.0)
	else:
		_heartbeat_timer = 0.0
	fire_cooldown = maxf(0.0, fire_cooldown - delta)
	last_hit_time = maxf(0.0, last_hit_time - delta)
	if last_hit_time <= 0.0:
		last_hit_from = null
	switch_timer = maxf(0.0, switch_timer - delta)
	_recoil_kick = maxf(0.0, _recoil_kick - delta * 0.9)
	_melee_cooldown = maxf(0.0, _melee_cooldown - delta)
	_flash_timer = maxf(0.0, _flash_timer - delta)
	if _muzzle_flash:
		_muzzle_flash.visible = _flash_timer > 0.0
	var bloom_decay: float = maxf(0.12, float(_current_def()["spread"]) * 6.0)
	spread_bloom = maxf(0.0, spread_bloom - delta * bloom_decay)
	slide_cooldown = maxf(0.0, slide_cooldown - delta)
	slide_exit_timer = maxf(0.0, slide_exit_timer - delta)
	if slide_timer > 0.0:
		slide_timer = maxf(0.0, slide_timer - delta)
		if slide_timer <= 0.0:
			sliding = false
			slide_exit_timer = SLIDE_EXIT_TIME
	if reloading:
		reload_timer -= delta
		_reload_sound_timer -= delta
		if _reload_sound_timer <= 0.0 and reload_timer > 0.0:
			_reload_sound_timer = 0.28
			Sound.play_reload_stage(get_reload_progress())
		if reload_timer <= 0.0:
			_finish_reload()
	var can_control: bool = game != null and game.state == "playing" and input_enabled
	if can_control:
		_poll_gamepad(delta)
	else:
		_joy_move = Vector2.ZERO
		_joy_fire = false
		_joy_aim = false
	var input_vec := Vector2.ZERO
	if can_control:
		if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP):
			input_vec.y -= 1.0
		if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN):
			input_vec.y += 1.0
		if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT):
			input_vec.x -= 1.0
		if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT):
			input_vec.x += 1.0
		if input_vec == Vector2.ZERO and _joy_move.length() > 0.08:
			input_vec = _joy_move.limit_length(1.0)
		if input_vec == Vector2.ZERO and touch_move.length() > 0.08:
			input_vec = touch_move.limit_length(1.0)
		var crouch_down: bool = Input.is_physical_key_pressed(Settings.get_key("crouch")) or Input.is_physical_key_pressed(KEY_C) or touch_crouch
		if crouch_down and not _crouch_key_was_down and slide_timer <= 0.0:
			try_slide()
		_crouch_key_was_down = crouch_down
		if slide_timer > 0.0:
			sliding = true
		crouching = crouch_down or sliding
		var right_held: bool = Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT)
		var look_held: bool = Input.mouse_mode == Input.MOUSE_MODE_CAPTURED or touch_mode
		aiming = ((aim_toggled if Settings.toggle_aim else right_held) or _joy_aim or touch_aim) and look_held and not sliding
		var sprint_key: bool = Input.is_physical_key_pressed(Settings.get_key("sprint")) and input_vec.y < -0.1
		var sprint_alt: bool = (touch_mode and touch_move.length() > 0.92 and touch_move.y < -0.35) or (_joy_move.length() > 0.92 and _joy_move.y < -0.35)
		sprinting = (sprint_key or sprint_alt) and not crouching and not aiming and not reloading and not sliding
	else:
		crouching = false
		aiming = false
		aim_toggled = false
		sprinting = false
	rotation.y = yaw
	var dir2 := input_vec.normalized()
	var direction := (transform.basis * Vector3(dir2.x, 0.0, dir2.y))
	if direction.length() > 1.0:
		direction = direction.normalized()
	var speed := WALK_SPEED
	if sliding:
		var slide_progress := clampf(1.0 - slide_timer / SLIDE_TIME, 0.0, 1.0)
		speed = lerpf(SLIDE_SPEED, SPRINT_SPEED * 0.88, slide_progress * slide_progress)
		direction = slide_dir
	elif slide_exit_timer > 0.0:
		var exit_t := clampf(1.0 - slide_exit_timer / SLIDE_EXIT_TIME, 0.0, 1.0)
		var exit_speed := lerpf(SLIDE_SPEED * 0.88, SPRINT_SPEED * 0.92, exit_t)
		if direction.length() > 0.1:
			direction = (slide_dir * 0.72 + direction * 0.28).normalized()
		else:
			direction = slide_dir
		if crouching:
			speed = maxf(CROUCH_SPEED, exit_speed)
		elif sprinting:
			speed = maxf(SPRINT_SPEED, exit_speed)
		else:
			speed = maxf(WALK_SPEED, exit_speed)
	elif crouching:
		speed = CROUCH_SPEED
	elif aiming:
		speed = AIM_SPEED
	elif sprinting:
		speed = SPRINT_SPEED
	if game and game.world and game.world.is_in_water(global_position):
		speed *= 0.62
	var target_velocity := direction * speed
	var accel := 52.0 if is_on_floor() else 14.0
	if input_vec == Vector2.ZERO and is_on_floor():
		accel = 58.0
	if sliding:
		accel = 18.0
	elif slide_exit_timer > 0.0:
		accel = 12.0
	velocity.x = move_toward(velocity.x, target_velocity.x, accel * delta)
	velocity.z = move_toward(velocity.z, target_velocity.z, accel * delta)
	if not is_on_floor():
		velocity.y -= GRAVITY_FALL * delta
	else:
		if velocity.y < 0.0:
			velocity.y = 0.0
		if jump_requested:
			if not sliding and input_vec.y < -0.25 and try_vault():
				jump_requested = false
				return
			if sliding:
				var slide_jump_speed := maxf(SLIDE_SPEED * 0.88, SPRINT_SPEED * 1.08)
				slide_timer = 0.0
				sliding = false
				slide_exit_timer = 0.0
				slide_cooldown = 0.35
				velocity.x = slide_dir.x * slide_jump_speed
				velocity.z = slide_dir.z * slide_jump_speed
			velocity.y = JUMP_VELOCITY
			Sound.play("click", -12.0, 1.5)
	jump_requested = false
	var falling_speed := -velocity.y if velocity.y < 0.0 else 0.0
	move_and_slide()
	var grounded_now := is_on_floor()
	if not _was_on_floor and grounded_now:
		_land_dip = clampf(maxf(_fall_speed, falling_speed) * 0.014, 0.04, 0.16)
		if maxf(_fall_speed, falling_speed) > 4.5:
			Sound.play("footstep", -10.0, 0.72)
	_fall_speed = falling_speed if not grounded_now else 0.0
	_was_on_floor = grounded_now
	if game and game.world:
		global_position = game.world.clamp_to_island(global_position)
	# Crouch changes the collision capsule, not just the camera height.
	_set_crouch_collision(crouching)
	if _crouch_active:
		crouching = true
	# Camera feel
	var target_eye := CROUCH_EYE if crouching else EYE_HEIGHT
	if sliding:
		target_eye = CROUCH_EYE - 0.08
	head.position.y = lerpf(head.position.y, target_eye, 1.0 - exp(-14.0 * delta))
	var horizontal_speed := Vector2(velocity.x, velocity.z).length()
	var moving := horizontal_speed > 0.5 and is_on_floor()
	if sliding:
		_slide_sound_timer -= delta
		if _slide_sound_timer <= 0.0:
			_slide_sound_timer = 0.16
			Sound.play("footstep", -15.0, 0.55)
		_slide_dust_timer -= delta
		if _slide_dust_timer <= 0.0:
			_slide_dust_timer = 0.13
			if game and game.has_method("spawn_muzzle_smoke"):
				game.spawn_muzzle_smoke(global_position + Vector3(0, 0.12, 0))
	if moving and not sliding:
		_step_timer -= delta
		if _step_timer <= 0.0:
			_step_timer = 0.34 if sprinting else (0.58 if crouching else 0.45)
			Sound.play("footstep", -18.0 if crouching else -14.0, _rng.randf_range(0.85, 1.1))
	else:
		_step_timer = 0.0
	if moving and not sliding:
		_bob_time += delta * (11.0 if sprinting else 8.0)
	var bob_amount := 0.0 if Settings.reduced_motion else (0.022 if moving and not sliding else 0.0)
	_land_dip = maxf(0.0, _land_dip - delta * 0.6)
	camera.position.y = lerpf(camera.position.y, sin(_bob_time) * bob_amount - _land_dip * 0.45, 1.0 - exp(-18.0 * delta))
	camera.position.x = lerpf(camera.position.x, cos(_bob_time * 0.5) * bob_amount * 0.55, 1.0 - exp(-16.0 * delta))
	var target_roll := 0.0
	if sliding and not Settings.reduced_motion:
		target_roll = -0.14 * clampf(slide_timer / SLIDE_TIME, 0.0, 1.0)
	_camera_roll = lerpf(_camera_roll, target_roll, 1.0 - exp(-12.0 * delta))
	recoil_pitch = lerpf(recoil_pitch, 0.0, 1.0 - exp(-8.0 * delta))
	recoil_yaw = lerpf(recoil_yaw, 0.0, 1.0 - exp(-8.0 * delta))
	_screen_shake = maxf(0.0, _screen_shake - delta * 2.0)
	_heal_flash = maxf(0.0, _heal_flash - delta * 2.5)
	_shield_flash = maxf(0.0, _shield_flash - delta * 2.5)
	if Settings.aim_assist and (touch_mode or _joy_move.length() > 0.1 or _joy_aim or _joy_fire) and (aiming or touch_fire or _joy_fire):
		_apply_aim_assist(delta)
	# Shooting
	if can_control and not reloading and switch_timer <= 0.0 and fire_cooldown <= 0.0:
		var weapon := slots[current_slot]
		var def := Weapons.get_def(str(weapon["id"]))
		var wants_fire: bool
		if def["auto"]:
			wants_fire = Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) or touch_fire or _joy_fire
		else:
			wants_fire = _fire_just_pressed or touch_fire_just
		if wants_fire and (Input.mouse_mode == Input.MOUSE_MODE_CAPTURED or touch_mode or _joy_fire):
			_fire()
	_fire_just_pressed = false
	touch_fire_just = false


func _update_camera_view(delta: float) -> void:
	rotation.y = yaw
	var shake_offset := Vector2.ZERO
	if _screen_shake > 0.0 and Settings.screen_shake and not Settings.reduced_motion:
		shake_offset = Vector2(_rng.randf_range(-1.0, 1.0), _rng.randf_range(-1.0, 1.0)) * _screen_shake * 0.028
	camera.rotation.x = clampf(pitch + recoil_pitch + shake_offset.y - _land_dip * 0.35, -1.5, 1.5)
	camera.rotation.y = recoil_yaw + shake_offset.x
	camera.rotation.z = _camera_roll
	var base_fov := Settings.fov
	var target_fov := base_fov
	var moving_now := Vector2(velocity.x, velocity.z).length() > 0.5 and is_on_floor()
	if sliding:
		target_fov = base_fov + 8.0 * clampf(slide_timer / SLIDE_TIME, 0.0, 1.0)
	elif aiming and not slots.is_empty():
		var zoom_scale: float = float(AIM_FOVS[clampi(zoom_level, 0, 2)]) / BASE_FOV
		if is_using_scope():
			if str(slots[current_slot]["id"]) == "dmr":
				zoom_scale = float(DMR_SCOPE_FOVS[clampi(zoom_level, 0, 2)]) / BASE_FOV
			else:
				zoom_scale = float(SCOPE_FOVS[clampi(zoom_level, 0, 2)]) / BASE_FOV
		target_fov = base_fov * zoom_scale
	elif sprinting and moving_now:
		target_fov = base_fov + 3.0
	camera.fov = lerpf(camera.fov, target_fov, 1.0 - exp(-14.0 * delta))


func _build_laser_fx() -> void:
	var beam_mesh := BoxMesh.new()
	beam_mesh.size = Vector3(0.02, 0.02, 1.0)
	_laser_beam = MeshInstance3D.new()
	_laser_beam.mesh = beam_mesh
	var beam_mat := StandardMaterial3D.new()
	beam_mat.albedo_color = Color(0.35, 0.9, 1.0)
	beam_mat.emission_enabled = true
	beam_mat.emission = Color(0.35, 0.9, 1.0)
	beam_mat.emission_energy_multiplier = 3.2
	beam_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_laser_beam.material_override = beam_mat
	_laser_beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_laser_beam.visible = false
	add_child(_laser_beam)
	_laser_beam.top_level = true
	var dot_mesh := SphereMesh.new()
	dot_mesh.radius = 0.06
	dot_mesh.height = 0.12
	dot_mesh.radial_segments = 8
	dot_mesh.rings = 4
	_laser_dot = MeshInstance3D.new()
	_laser_dot.mesh = dot_mesh
	_laser_dot.material_override = beam_mat
	_laser_dot.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_laser_dot.visible = false
	add_child(_laser_dot)
	_laser_dot.top_level = true


func _update_laser_beam() -> void:
	if _laser_beam == null or _laser_dot == null:
		return
	var show_beam: bool = has_laser and alive and input_enabled and not slots.is_empty() and not is_using_scope()
	if game != null and game.get("state") != null:
		var state_text := str(game.state)
		if state_text != "playing" and state_text != "paused" and state_text != "briefing":
			show_beam = false
	if not show_beam:
		_laser_beam.visible = false
		_laser_dot.visible = false
		return
	var cam_xf: Transform3D = camera.global_transform
	var origin: Vector3 = cam_xf.origin + cam_xf.basis * Vector3(-0.1, -0.12, -0.55)
	var dir: Vector3 = -cam_xf.basis.z
	var endpoint: Vector3 = origin + dir * 80.0
	var space := get_world_3d().direct_space_state
	var query := PhysicsRayQueryParameters3D.create(origin, endpoint, 3, [get_rid()])
	query.collide_with_areas = false
	var hit := space.intersect_ray(query)
	if not hit.is_empty():
		var normal: Vector3 = hit.get("normal", Vector3.UP)
		endpoint = (hit["position"] as Vector3) + normal * 0.03
	var length: float = maxf(0.2, origin.distance_to(endpoint))
	var mid: Vector3 = origin + dir * (length * 0.5)
	var up := Vector3.UP if absf(dir.dot(Vector3.UP)) < 0.98 else Vector3.FORWARD
	var pulse: float = 0.88 + 0.12 * sin(float(Time.get_ticks_msec()) * 0.02)
	var basis := Basis.looking_at(dir, up).scaled(Vector3(pulse, pulse, length))
	_laser_beam.global_transform = Transform3D(basis, mid)
	_laser_dot.global_position = endpoint
	_laser_dot.scale = Vector3.ONE * (0.8 + 0.4 * pulse)
	_laser_beam.visible = true
	_laser_dot.visible = true


func _ads_view_offset() -> Vector3:
	match get_current_weapon_id():
		"pistol":
			return Vector3(0.2, -0.26, -0.72)
		"smg":
			return Vector3(0.19, -0.25, -0.68)
		"ar":
			return Vector3(0.18, -0.25, -0.66)
		"shotgun":
			return Vector3(0.21, -0.28, -0.7)
		_:
			return Vector3(0.2, -0.26, -0.7)


func _process(delta: float) -> void:
	_update_camera_view(delta)
	_update_laser_beam()
	if viewmodel == null:
		return
	_idle_time += delta
	_melee_swing = maxf(0.0, _melee_swing - delta * 3.6)
	_sway = _sway.lerp(Vector2.ZERO, 1.0 - exp(-8.0 * delta))
	var moving := Vector2(velocity.x, velocity.z).length() > 0.5 and is_on_floor()
	var bob_y := sin(_bob_time) * 0.012 if moving else sin(_idle_time * 1.6) * 0.004
	var bob_x := cos(_bob_time * 0.5) * 0.008 if moving else 0.0
	var reload_dip := 0.0
	var reload_tilt := 0.0
	if reloading and reload_total > 0.0:
		var t := clampf(1.0 - reload_timer / reload_total, 0.0, 1.0)
		reload_dip = sin(t * PI) * 0.22
		reload_tilt = sin(t * PI) * 0.42
	var switch_dip := (switch_timer / 0.32) * 0.22 if switch_timer > 0.0 else 0.0
	var ads_t := 1.0 if aiming and not is_using_scope() else 0.0
	var sprint_t := 1.0 if sprinting and moving and not aiming else 0.0
	var slide_t := clampf(slide_timer / SLIDE_TIME, 0.0, 1.0)
	var base_pos := Vector3(0.3, -0.27, -0.55).lerp(_ads_view_offset(), ads_t)
	var sway_scale := (1.0 - ads_t * 0.7) * (0.35 if Settings.reduced_motion else 1.0)
	var target_pos := base_pos + Vector3(bob_x - _sway.x * sway_scale, bob_y - _sway.y * sway_scale - reload_dip - switch_dip - _land_dip * 0.4, _recoil_kick)
	target_pos += Vector3(0.06, -0.08, 0.06) * sprint_t
	target_pos += Vector3(-0.05, 0.02, 0.03) * slide_t
	target_pos += Vector3(-0.16, -0.04, -0.08) * _melee_swing
	var base_fov_now := maxf(1.0, Settings.fov)
	var fov_now := clampf(camera.fov, 1.0, 179.0)
	var fov_scale: float = tan(deg_to_rad(fov_now * 0.5)) / tan(deg_to_rad(base_fov_now * 0.5))
	fov_scale = clampf(fov_scale, 0.16, 1.35)
	target_pos.x *= fov_scale
	target_pos.y *= fov_scale
	viewmodel.scale = Vector3.ONE * fov_scale
	viewmodel.visible = not is_using_scope()
	viewmodel.position = viewmodel.position.lerp(target_pos, 1.0 - exp(-18.0 * delta))
	var target_rx := _recoil_kick * 1.8 - reload_dip * 1.4 + sin(_bob_time) * 0.014 + sprint_t * 0.24 + slide_t * 0.12 + _melee_swing * 0.35
	var target_rz := -_sway.x * 2.5 + reload_tilt + slide_t * 0.42 - sprint_t * 0.16 + sin(_idle_time * 1.4) * 0.006 + _melee_swing * 0.85
	var target_ry := _sway.x * 1.2 - slide_t * 0.16 - _melee_swing * 0.45
	viewmodel.rotation.x = lerp_angle(viewmodel.rotation.x, target_rx, 1.0 - exp(-16.0 * delta))
	viewmodel.rotation.z = lerp_angle(viewmodel.rotation.z, target_rz, 1.0 - exp(-12.0 * delta))
	viewmodel.rotation.y = lerp_angle(viewmodel.rotation.y, target_ry, 1.0 - exp(-12.0 * delta))
	if _vm_mag and is_instance_valid(_vm_mag):
		var drop := 0.0
		if reloading and reload_total > 0.0:
			var mag_t := clampf(1.0 - reload_timer / reload_total, 0.0, 1.0)
			if mag_t < 0.32:
				drop = mag_t / 0.32
			elif mag_t > 0.72:
				drop = (1.0 - mag_t) / 0.28
			else:
				drop = 1.0
		_vm_mag.position = _vm_mag_base + Vector3(0.0, -0.26 * drop, 0.04 * drop)
		_vm_mag.rotation.x = -0.45 * drop


func change_zoom(step: int) -> void:
	zoom_level = clampi(zoom_level + step, 0, 2)


func is_using_scope() -> bool:
	return aiming and alive and not slots.is_empty() and str(slots[current_slot]["id"]) in ["sniper", "dmr"]


func _set_crouch_collision(active: bool) -> void:
	if active == _crouch_active or _capsule == null:
		return
	if not active and _crouch_active and is_inside_tree():
		var stand := CapsuleShape3D.new()
		stand.radius = 0.4
		stand.height = 1.8
		var probe := PhysicsShapeQueryParameters3D.new()
		probe.shape = stand
		probe.transform = Transform3D(Basis(), global_position + Vector3(0, 0.95, 0))
		probe.collision_mask = 1
		probe.exclude = [get_rid()]
		if not get_world_3d().direct_space_state.intersect_shape(probe, 1).is_empty():
			return
	_crouch_active = active
	_capsule.height = CROUCH_HEIGHT if active else 1.8
	_collision_shape.position.y = _capsule.height * 0.5


func _build_character_arms() -> void:
	if _vm_arms and is_instance_valid(_vm_arms):
		_vm_arms.queue_free()
	_vm_arms = Node3D.new()
	viewmodel.add_child(_vm_arms)
	var ch: Dictionary = Settings.get_character()
	var sleeve: Color = ch["color"]
	var accent: Color = ch["accent"]
	# Right arm and glove gripping the weapon
	_vm_box(Vector3(0.09, 0.09, 0.34), sleeve, Vector3(0.22, -0.24, 0.18), _vm_arms)
	_vm_box(Vector3(0.075, 0.075, 0.12), accent, Vector3(0.2, -0.2, -0.01), _vm_arms)
	# Left arm reaching across to the foregrip
	_vm_box(Vector3(0.085, 0.085, 0.34), sleeve, Vector3(-0.16, -0.27, 0.12), _vm_arms)
	_vm_box(Vector3(0.07, 0.07, 0.11), accent, Vector3(-0.09, -0.18, -0.22), _vm_arms)
	# Extra sleeve, shoulder pad and glove detail
	var cuff := sleeve.darkened(0.22)
	var glove := Color(0.16, 0.18, 0.24)
	_vm_box(Vector3(0.135, 0.13, 0.16), sleeve.lightened(0.08), Vector3(0.235, -0.26, 0.26), _vm_arms)
	_vm_box(Vector3(0.125, 0.05, 0.06), accent, Vector3(0.235, -0.2, 0.2), _vm_arms)
	_vm_box(Vector3(0.11, 0.11, 0.09), cuff, Vector3(0.215, -0.23, 0.08), _vm_arms)
	_vm_box(Vector3(0.085, 0.1, 0.09), glove, Vector3(0.19, -0.185, -0.06), _vm_arms)
	_vm_box(Vector3(0.06, 0.055, 0.055), accent.lightened(0.15), Vector3(0.16, -0.17, -0.08), _vm_arms)
	_vm_box(Vector3(0.13, 0.13, 0.15), sleeve.lightened(0.06), Vector3(-0.18, -0.29, 0.2), _vm_arms)
	_vm_box(Vector3(0.12, 0.05, 0.06), accent, Vector3(-0.18, -0.23, 0.15), _vm_arms)
	_vm_box(Vector3(0.1, 0.1, 0.08), cuff, Vector3(-0.17, -0.26, 0.04), _vm_arms)
	_vm_box(Vector3(0.08, 0.09, 0.09), glove, Vector3(-0.115, -0.2, -0.15), _vm_arms)
	_vm_box(Vector3(0.055, 0.05, 0.055), accent.lightened(0.15), Vector3(-0.08, -0.185, -0.25), _vm_arms)


func _rebuild_viewmodel() -> void:
	if _vm_model and is_instance_valid(_vm_model):
		_vm_model.queue_free()
	_vm_model = Node3D.new()
	viewmodel.add_child(_vm_model)
	if slots.is_empty():
		return
	var weapon := slots[current_slot]
	var def := Weapons.get_def(str(weapon["id"]))
	var visuals: Dictionary = Settings.get_weapon_visuals(str(weapon["id"]))
	var accent: Color = visuals["accent"]
	var dark: Color = visuals["body"]
	var rcol: Color = Weapons.rarity(int(weapon["rarity"]))["color"]
	var weapon_id := str(weapon["id"])
	_vm_mag = null
	match weapon_id:
		"dmr":
			_vm_box(Vector3(0.11, 0.12, 0.78), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.06, 0.06, 1.08), accent, Vector3(0, 0.02, -0.52))
			_vm_box(Vector3(0.05, 0.05, 0.9), dark.darkened(0.25), Vector3(0, 0.01, -0.36))
			_vm_box(Vector3(0.085, 0.085, 0.46), accent.darkened(0.15), Vector3(0, 0.145, -0.24))
			_vm_box(Vector3(0.065, 0.065, 0.5), dark.lightened(0.08), Vector3(0, 0.145, -0.44))
			_vm_box(Vector3(0.095, 0.095, 0.06), Color(0.45, 0.9, 1.0), Vector3(0, 0.145, -0.7))
			_vm_box(Vector3(0.11, 0.14, 0.46), dark.lightened(0.04), Vector3(0, 0.0, 0.54))
			_vm_box(Vector3(0.12, 0.1, 0.08), dark.darkened(0.15), Vector3(0, -0.06, 0.76))
			_vm_box(Vector3(0.04, 0.2, 0.06), dark.darkened(0.2), Vector3(0.06, -0.17, -0.1))
			_vm_mag = _vm_box(Vector3(0.08, 0.22, 0.1), dark.darkened(0.25), Vector3(0, -0.16, 0.12))
			_vm_box(Vector3(0.12, 0.08, 0.12), accent.darkened(0.25), Vector3(0, 0.13, -0.36))
			_vm_box(Vector3(0.07, 0.22, 0.08), dark.darkened(0.3), Vector3(0, -0.16, 0.36))
			_vm_box(Vector3(0.13, 0.05, 0.3), dark.lightened(0.12), Vector3(0, 0.08, 0.2))
		"pistol":
			_vm_box(Vector3(0.1, 0.09, 0.38), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.08, 0.055, 0.34), accent, Vector3(0, 0.065, -0.02))
			_vm_box(Vector3(0.03, 0.05, 0.04), dark.lightened(0.25), Vector3(0, 0.11, -0.17))
			_vm_box(Vector3(0.06, 0.07, 0.12), dark.lightened(0.1), Vector3(0, 0.02, -0.22))
			_vm_mag = _vm_box(Vector3(0.08, 0.19, 0.09), dark.darkened(0.25), Vector3(0, -0.13, 0.09))
			_vm_box(Vector3(0.07, 0.05, 0.07), Color(0.12, 0.14, 0.18), Vector3(0, -0.07, -0.08))
			_vm_box(Vector3(0.035, 0.04, 0.08), accent.lightened(0.2), Vector3(0, 0.13, -0.28))
			_vm_box(Vector3(0.09, 0.08, 0.06), dark.darkened(0.2), Vector3(0, -0.04, 0.28))
		"smg":
			_vm_box(Vector3(0.11, 0.13, 0.5), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.07, 0.07, 0.28), accent, Vector3(0, 0.02, -0.3))
			_vm_box(Vector3(0.045, 0.045, 0.34), dark.darkened(0.15), Vector3(0, 0.085, -0.28))
			_vm_box(Vector3(0.035, 0.12, 0.05), dark.lightened(0.25), Vector3(0, 0.14, -0.12))
			_vm_box(Vector3(0.06, 0.09, 0.2), dark.lightened(0.05), Vector3(0, -0.01, 0.36))
			_vm_box(Vector3(0.04, 0.12, 0.06), dark.darkened(0.2), Vector3(0.05, -0.08, 0.3))
			_vm_mag = _vm_box(Vector3(0.07, 0.26, 0.09), dark.darkened(0.25), Vector3(0, -0.16, 0.06))
			_vm_box(Vector3(0.09, 0.08, 0.16), accent.darkened(0.2), Vector3(0, 0.11, 0.04))
			_vm_box(Vector3(0.055, 0.055, 0.22), Color(0.12, 0.14, 0.18), Vector3(0, 0.14, -0.12))
			_vm_box(Vector3(0.04, 0.1, 0.06), dark.darkened(0.25), Vector3(0, 0.17, -0.02))
			_vm_box(Vector3(0.11, 0.04, 0.14), dark.lightened(0.1), Vector3(0, 0.16, -0.3))
			_vm_box(Vector3(0.09, 0.09, 0.12), accent.lightened(0.2), Vector3(0, 0.02, 0.24))
		"ar":
			_vm_box(Vector3(0.12, 0.14, 0.68), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.07, 0.07, 0.4), accent, Vector3(0, 0.02, -0.46))
			_vm_box(Vector3(0.05, 0.05, 0.96), dark.darkened(0.2), Vector3(0, 0.01, -0.28))
			_vm_box(Vector3(0.035, 0.09, 0.05), dark.lightened(0.25), Vector3(0, 0.12, -0.58))
			_vm_box(Vector3(0.09, 0.045, 0.46), dark.lightened(0.15), Vector3(0, 0.1, 0.02))
			_vm_box(Vector3(0.075, 0.1, 0.1), accent.lightened(0.1), Vector3(0, 0.15, -0.12))
			_vm_box(Vector3(0.1, 0.16, 0.34), dark.lightened(0.06), Vector3(0, -0.01, 0.46))
			_vm_box(Vector3(0.12, 0.1, 0.06), dark.darkened(0.2), Vector3(0, -0.05, 0.64))
			_vm_mag = _vm_box(Vector3(0.08, 0.27, 0.11), dark.darkened(0.25), Vector3(0, -0.17, 0.03))
			_vm_box(Vector3(0.105, 0.045, 0.12), accent.lightened(0.15), Vector3(0, 0.145, 0.0))
			_vm_box(Vector3(0.08, 0.045, 0.05), Color(0.14, 0.16, 0.2), Vector3(0, 0.155, -0.5))
			_vm_box(Vector3(0.105, 0.09, 0.18), dark.lightened(0.08), Vector3(0, -0.02, 0.32))
			_vm_box(Vector3(0.115, 0.11, 0.06), accent.darkened(0.25), Vector3(0, -0.06, -0.2))
		"shotgun":
			_vm_box(Vector3(0.075, 0.075, 0.88), dark, Vector3(-0.035, 0.03, -0.26))
			_vm_box(Vector3(0.075, 0.075, 0.88), dark.lightened(0.1), Vector3(0.035, -0.03, -0.26))
			_vm_box(Vector3(0.11, 0.15, 0.42), accent, Vector3(0, -0.055, -0.34))
			_vm_box(Vector3(0.12, 0.14, 0.34), dark.lightened(0.06), Vector3(0, 0.0, 0.46))
			_vm_box(Vector3(0.13, 0.04, 0.16), accent.lightened(0.12), Vector3(0, 0.1, 0.62))
			_vm_box(Vector3(0.11, 0.06, 0.34), dark.darkened(0.15), Vector3(0, -0.03, 0.2))
			_vm_box(Vector3(0.1, 0.2, 0.09), dark.lightened(0.05), Vector3(0, -0.04, 0.58))
			_vm_box(Vector3(0.09, 0.15, 0.09), accent.darkened(0.2), Vector3(0, -0.13, 0.02))
			_vm_box(Vector3(0.13, 0.06, 0.12), dark.darkened(0.15), Vector3(0, 0.1, 0.56))
			_vm_box(Vector3(0.055, 0.05, 0.07), Color(1.0, 0.86, 0.4), Vector3(0.0, 0.06, -0.85))
			_vm_box(Vector3(0.12, 0.1, 0.28), accent.darkened(0.1), Vector3(0, -0.02, -0.5))
			_vm_box(Vector3(0.04, 0.12, 0.05), dark.darkened(0.3), Vector3(0, 0.11, 0.18))
		"sniper":
			_vm_box(Vector3(0.105, 0.12, 0.9), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.045, 0.045, 1.02), accent, Vector3(0, 0.02, -0.62))
			_vm_box(Vector3(0.04, 0.04, 1.2), dark.darkened(0.25), Vector3(0, 0.005, -0.45))
			_vm_box(Vector3(0.095, 0.1, 0.48), accent, Vector3(0, 0.145, -0.12))
			_vm_box(Vector3(0.07, 0.07, 0.7), dark.lightened(0.05), Vector3(0, 0.145, -0.32))
			_vm_box(Vector3(0.085, 0.085, 0.06), Color(0.35, 0.62, 0.95), Vector3(0, 0.145, -0.67))
			_vm_box(Vector3(0.1, 0.11, 0.44), dark.lightened(0.04), Vector3(0, -0.01, 0.68))
			_vm_box(Vector3(0.12, 0.1, 0.1), dark.darkened(0.15), Vector3(0, -0.07, 0.9))
			_vm_box(Vector3(0.04, 0.24, 0.06), dark.darkened(0.15), Vector3(0.08, 0.19, -0.5))
			_vm_mag = _vm_box(Vector3(0.08, 0.18, 0.09), dark.darkened(0.25), Vector3(0, -0.13, 0.1))
			_vm_box(Vector3(0.12, 0.06, 0.34), accent.darkened(0.1), Vector3(0, 0.08, 0.3))
			_vm_box(Vector3(0.06, 0.06, 0.08), Color(0.35, 0.9, 1.0), Vector3(0, 0.035, -0.88))
			_vm_box(Vector3(0.04, 0.014, 0.1), accent.lightened(0.2), Vector3(0, 0.17, -0.44))
			_vm_box(Vector3(0.14, 0.12, 0.1), dark.darkened(0.2), Vector3(0, -0.02, 0.78))
		_:
			_vm_box(Vector3(0.1, 0.12, 0.5), dark, Vector3(0, 0, 0))
	if weapon_id != "sniper" and weapon_id != "dmr":
		_vm_box(Vector3(0.052, 0.026, 0.30), Color(0.09, 0.11, 0.15), Vector3(0, 0.16, -0.1))
		_vm_box(Vector3(0.032, 0.05, 0.04), Color(0.09, 0.11, 0.15), Vector3(0, 0.198, -0.26))
		var sight_dot := _vm_box(Vector3(0.02, 0.02, 0.02), Color(1.0, 0.34, 0.26), Vector3(0, 0.198, -0.284))
		var dot_mat := StandardMaterial3D.new()
		dot_mat.albedo_color = Color(1.0, 0.34, 0.26)
		dot_mat.emission_enabled = true
		dot_mat.emission = Color(1.0, 0.24, 0.18)
		dot_mat.emission_energy_multiplier = 2.0
		sight_dot.material_override = dot_mat
		_vm_box(Vector3(0.036, 0.085, 0.09), dark.darkened(0.2), Vector3(0, -0.095, 0.11))
	if has_extended_mag and _vm_mag:
		_vm_mag.scale.y *= 1.35
	if has_grip:
		_vm_box(Vector3(0.07, 0.16, 0.08), dark.darkened(0.25), Vector3(0, -0.14, -0.14))
	if has_laser:
		_vm_box(Vector3(0.035, 0.035, 0.16), Color(0.35, 0.9, 1.0), Vector3(-0.09, -0.03, -0.22))
	if has_muzzle_brake:
		_vm_box(Vector3(0.075, 0.075, 0.14), Color(1.0, 0.55, 0.35), Vector3(0.0, 0.02, -0.72))
	if has_speed_loader:
		_vm_box(Vector3(0.1, 0.08, 0.1), Color(0.85, 0.55, 1.0), Vector3(0.06, -0.13, 0.09))
	if _vm_mag:
		_vm_mag_base = _vm_mag.position
	# Rarity gem on top of the weapon
	var gem := _vm_box(Vector3(0.06, 0.06, 0.06), rcol, Vector3(0.08, 0.08, 0.06))
	var gem_mat := StandardMaterial3D.new()
	gem_mat.albedo_color = rcol
	gem_mat.emission_enabled = true
	gem_mat.emission = rcol
	gem_mat.emission_energy_multiplier = 1.6
	gem.material_override = gem_mat


func _vm_box(size: Vector3, color: Color, pos: Vector3, parent: Node3D = null) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.55
	mat.metallic = 0.25
	mi.material_override = mat
	mi.position = pos
	var target: Node3D = parent if parent != null else _vm_model
	target.add_child(mi)
	return mi


func _mag_size(def: Dictionary, rarity_idx: int = -1) -> int:
	var idx := rarity_idx
	if idx < 0 and not slots.is_empty():
		idx = int(slots[current_slot].get("rarity", 0))
	return Weapons.mag_size(int(def["mag"]), maxi(0, idx), has_extended_mag)


func _current_def() -> Dictionary:
	if slots.is_empty():
		return Weapons.get_def("pistol")
	return Weapons.get_def(str(slots[current_slot]["id"]))


func try_melee() -> bool:
	if not alive or not input_enabled or _melee_cooldown > 0.0:
		return false
	if game == null or game.state != "playing":
		return false
	_melee_cooldown = 0.55
	_melee_swing = 1.0
	Sound.play("click", -10.0, 0.8)
	var space := get_world_3d().direct_space_state
	var origin := camera.global_position
	var forward := -camera.global_transform.basis.z
	var best = null
	var best_dist := 2.6
	for offset in [Vector3.ZERO, Vector3(0, 0.25, 0), Vector3(0, -0.3, 0), Vector3(0.25, 0, 0), Vector3(-0.25, 0, 0)]:
		var probe := PhysicsRayQueryParameters3D.create(origin + offset, origin + offset + forward * 2.6, 3, [get_rid()])
		probe.collide_with_areas = false
		var hit := space.intersect_ray(probe)
		if not hit.is_empty():
			var collider = hit["collider"]
			if collider and collider != self and collider.has_method("take_damage") and (collider.is_in_group("enemy") or collider.is_in_group("player")):
				var dist := origin.distance_to(hit["position"])
				if dist < best_dist:
					best_dist = dist
					best = collider
	if best != null:
		best.take_damage(55.0, self, true)
		hit_marker.emit()
		Sound.play("hit", -1.0, 0.8)
		return true
	var wall_query := PhysicsRayQueryParameters3D.create(origin, origin + forward * 2.1, 1, [get_rid()])
	var wall_hit := space.intersect_ray(wall_query)
	if not wall_hit.is_empty() and game.has_method("spawn_impact_sparks"):
		game.spawn_impact_sparks(wall_hit["position"], wall_hit["normal"])
		Sound.play("impact", -13.0, 0.9)
	return false


func _fire() -> void:
	if slots.is_empty():
		return
	var weapon := slots[current_slot]
	var def := _current_def()
	if int(weapon["mag"]) <= 0:
		Sound.play("click")
		start_reload()
		return
	var fire_rate: float = def["fire_rate"]
	fire_cooldown = 1.0 / fire_rate
	weapon["mag"] = int(weapon["mag"]) - 1
	shots_fired += 1
	var rar := Weapons.rarity(int(weapon["rarity"]))
	var spread: float = _current_spread_radians()
	var did_hit := false
	var hit_world := false
	var shot_damage := 0.0
	var current_wid := str(weapon["id"])
	last_hit_headshot = false
	var aim_basis := camera.global_transform.basis.orthonormalized()
	var origin := camera.global_position
	var tracer_end := origin
	for i in int(def["pellets"]):
		var scatter_angle := _rng.randf() * TAU
		var scatter_radius := sqrt(_rng.randf()) * spread
		var dir := (-aim_basis.z + aim_basis.x * cos(scatter_angle) * scatter_radius + aim_basis.y * sin(scatter_angle) * scatter_radius).normalized()
		var end_point := origin + dir * float(def["range"])
		var query := PhysicsRayQueryParameters3D.create(origin, end_point, 3, [get_rid()])
		query.collide_with_areas = false
		var hit := get_world_3d().direct_space_state.intersect_ray(query)
		var world_dist := float(def["range"])
		if not hit.is_empty():
			end_point = hit["position"]
			world_dist = origin.distance_to(end_point)
		var remote_hit: Dictionary = {}
		if game != null and game.has_method("find_remote_hit"):
			remote_hit = game.find_remote_hit(origin, dir, world_dist)
		if not remote_hit.is_empty():
			end_point = remote_hit["point"]
			var rdist := float(remote_hit.get("distance", world_dist))
			var falloff: float = clampf(1.0 - (rdist / maxf(float(def["range"]), 1.0)) * float(def.get("falloff", 0.45)), 0.35, 1.0)
			var remote_headshot: bool = bool(remote_hit.get("headshot", false))
			var zone_mult := Weapons.headshot_multiplier(int(weapon["rarity"])) if remote_headshot else 1.0
			var dmg := float(def["damage"]) * float(rar["mult"]) * falloff * zone_mult
			did_hit = true
			if remote_headshot:
				last_hit_headshot = true
			damage_dealt += dmg
			shot_damage += dmg
			if game.has_method("send_lobby_hit"):
				game.send_lobby_hit(int(remote_hit.get("id", -1)), dmg, remote_headshot)
		elif not hit.is_empty():
			var collider = hit["collider"]
			var hit_character := false
			if collider and collider != self and collider.has_method("take_damage") and (collider.is_in_group("enemy") or collider.is_in_group("player")):
				hit_character = true
				var dist := world_dist
				var falloff: float = clampf(1.0 - (dist / maxf(float(def["range"]), 1.0)) * float(def.get("falloff", 0.45)), 0.35, 1.0)
				var hit_offset: Vector3 = hit["position"] - collider.global_position
				var headshot: bool = collider.is_in_group("enemy") and hit_offset.y >= 1.5
				var legshot: bool = collider.is_in_group("enemy") and hit_offset.y < 0.72
				var zone_mult := 1.0
				if headshot:
					zone_mult = Weapons.headshot_multiplier(int(weapon["rarity"]))
					last_hit_headshot = true
				elif legshot:
					zone_mult = 0.8
				var dmg := float(def["damage"]) * float(rar["mult"]) * falloff * zone_mult
				if collider.is_in_group("enemy"):
					collider.take_damage(dmg, self, true, headshot)
				else:
					collider.take_damage(dmg, self, true)
				did_hit = true
				if collider.is_in_group("enemy"):
					damage_dealt += dmg
					shot_damage += dmg
					Profile.record_event("damage", dmg)
			if not hit_character:
				hit_world = true
				game.spawn_impact_sparks(hit["position"], hit["normal"])
		tracer_end = end_point
	if hit_world:
		Sound.play("impact", -10.0, _rng.randf_range(0.9, 1.1))
		if _rng.randf() < 0.3:
			Sound.play("ricochet", -13.0, _rng.randf_range(0.9, 1.2))
	if did_hit:
		shots_hit += 1
		hit_marker.emit()
		Sound.play("hit", -2.0)
	if shot_damage > 0.0:
		weapon_damage[current_wid] = float(weapon_damage.get(current_wid, 0.0)) + shot_damage
	if last_hit_headshot:
		headshots += 1
		Profile.record_event("headshots", 1.0)
	# Recoil and feedback: rarity reduces kick, ADS steadies it, hipfire climbs.
	var recoil: float = float(def["recoil"]) * float(rar.get("recoil_mult", 1.0))
	if not aiming:
		recoil *= 1.35
	else:
		recoil *= 0.8
	if has_grip:
		recoil *= 0.72
	if has_muzzle_brake:
		recoil *= 0.6
	pitch = clampf(pitch + recoil * 0.38, -1.45, 1.45)
	recoil_pitch += recoil * 0.72 * _rng.randf_range(0.85, 1.15)
	var pattern_yaw: float = sin(float(shots_fired) * 1.7) * 0.55 + _rng.randf_range(-0.3, 0.3)
	recoil_yaw += pattern_yaw * recoil
	_recoil_kick = minf(_recoil_kick + ((0.06 if aiming else 0.12) * (0.7 if has_muzzle_brake else 1.0)), 0.2)
	var base_spread: float = float(def["spread"])
	var bloom_mult: float = float(def.get("bloom", 1.0))
	var bloom_gain: float = base_spread * (0.4 if aiming else 1.15) * bloom_mult
	if has_grip:
		bloom_gain *= 0.65
	spread_bloom = minf(spread_bloom + bloom_gain, base_spread * 1.5 * bloom_mult)
	_flash_timer = 0.05
	if _muzzle_flash:
		_muzzle_flash.visible = true
		_muzzle_flash.rotation.z = _rng.randf_range(0, TAU)
		var fsize := 1.0
		match current_wid:
			"pistol": fsize = 0.75
			"smg": fsize = 0.9
			"ar": fsize = 1.05
			"shotgun": fsize = 1.7
			"sniper": fsize = 1.35
			"dmr": fsize = 1.2
		_muzzle_flash.scale = Vector3.ONE * fsize
		var fm := _muzzle_flash.material_override as StandardMaterial3D
		if fm:
			var fcol: Color = (def["color"] as Color).lerp(Color(1.0, 0.86, 0.45), 0.55)
			fm.albedo_color = fcol
			fm.emission = fcol
	Sound.play_weapon(str(weapon["id"]), -2.0)
	game.spawn_tracer(_muzzle_world_pos(), tracer_end, false, current_wid)
	game.spawn_muzzle_smoke(_muzzle_world_pos())
	game.alert_enemies_to_gunshot(global_position)
	if game.has_method("send_lobby_shot"):
		game.send_lobby_shot(camera.global_position, -camera.global_transform.basis.z, current_wid)
	if int(weapon["mag"]) <= 0:
		start_reload()


func start_reload() -> void:
	if not alive or reloading or switch_timer > 0.0 or slots.is_empty():
		return
	var weapon := slots[current_slot]
	var def := _current_def()
	var ammo_type := str(def["ammo"])
	if int(weapon["mag"]) >= _mag_size(def):
		return
	if int(ammo_pool.get(ammo_type, 0)) <= 0:
		message.emit("No %s left" % Weapons.AMMO_NAMES.get(ammo_type, "ammo"), Color(1.0, 0.7, 0.4))
		return
	reloading = true
	var rar := Weapons.rarity(int(weapon.get("rarity", 0)))
	var reload_time: float = float(def["reload"]) * float(rar.get("reload_mult", 1.0))
	if has_speed_loader:
		reload_time *= 0.68
	reload_timer = reload_time
	reload_total = reload_timer
	_reload_sound_timer = 0.26
	Sound.play("reload", -5.0)


func _finish_reload() -> void:
	reloading = false
	if slots.is_empty():
		return
	var weapon := slots[current_slot]
	var def := _current_def()
	var ammo_type := str(def["ammo"])
	var need := _mag_size(def) - int(weapon["mag"])
	var available := int(ammo_pool.get(ammo_type, 0))
	var take := mini(need, available)
	weapon["mag"] = int(weapon["mag"]) + take
	ammo_pool[ammo_type] = available - take


func switch_weapon(index: int) -> void:
	if index < 0 or index >= slots.size() or index == current_slot or switch_timer > 0.0:
		return
	current_slot = index
	reloading = false
	switch_timer = 0.32
	_fire_just_pressed = false
	_rebuild_viewmodel()
	weapon_changed.emit()


func _muzzle_world_pos() -> Vector3:
	return camera.global_position + camera.global_transform.basis * Vector3(0.24, -0.18, -0.9)


func pickup_loot(loot) -> void:
	var kind: String = loot.kind
	loot_collected += 1
	Profile.record_event("loot", 1.0)
	Sound.play("pickup", -3.0)
	match kind:
		"weapon":
			var wid: String = loot.weapon_id
			var rarity: int = loot.rarity
			var def := Weapons.get_def(wid)
			var entry := {"id": wid, "rarity": rarity, "mag": _mag_size(def, rarity)}
			if slots.size() < MAX_SLOTS:
				slots.append(entry)
				current_slot = slots.size() - 1
				message.emit("Picked up %s" % Weapons.display_name(wid, rarity), Weapons.rarity(rarity)["color"])
			else:
				var replaced := slots[current_slot]
				slots[current_slot] = entry
				message.emit("Swapped %s for %s" % [Weapons.get_def(str(replaced["id"]))["name"], Weapons.display_name(wid, rarity)], Weapons.rarity(rarity)["color"])
			reloading = false
			switch_timer = 0.32
			_rebuild_viewmodel()
			weapon_changed.emit()
		"ammo":
			var ammo_type: String = loot.weapon_id
			ammo_pool[ammo_type] = mini(999, int(ammo_pool.get(ammo_type, 0)) + int(loot.amount))
			message.emit("+%d %s" % [int(loot.amount), Weapons.AMMO_NAMES.get(ammo_type, "Ammo")], Color(0.95, 0.86, 0.5))
		"health":
			medkits = mini(2, medkits + 1)
			message.emit("Picked up a Medkit (press H)", Color(0.55, 0.95, 0.65))
		"bandage":
			bandages = mini(3, bandages + 1)
			message.emit("Picked up a Bandage (press H)", Color(0.95, 0.9, 0.75))
		"shield":
			shield_items = mini(2, shield_items + 1)
			message.emit("Picked up a Shield Potion (press G)", Color(0.55, 0.8, 1.0))
		"attachment":
			var aid: String = loot.weapon_id
			match aid:
				"extended_mag":
					if not has_extended_mag:
						has_extended_mag = true
						if not slots.is_empty():
							var cdef := _current_def()
							slots[current_slot]["mag"] = int(slots[current_slot]["mag"]) + maxi(0, _mag_size(cdef) - int(cdef["mag"]))
				"grip":
					has_grip = true
				"laser":
					has_laser = true
				"muzzle_brake":
					has_muzzle_brake = true
				"speed_loader":
					has_speed_loader = true
			var amsg := "Attached %s to all guns: %s" % [Weapons.attachment_name(aid), Weapons.attachment_desc(aid)]
			var acol: Color = Weapons.ATTACHMENTS.get(aid, {}).get("color", Color(0.9, 0.85, 0.5))
			message.emit(amsg, acol)
			_rebuild_viewmodel()
	game.loot_manager.remove_loot(loot)


func use_heal() -> void:
	if not alive or not input_enabled:
		return
	if health >= 100.0:
		message.emit("Health is already full", Color(0.8, 0.9, 0.85))
		return
	if medkits > 0 and health <= 65.0:
		medkits -= 1
		health = minf(100.0, health + 60.0)
		message.emit("+60 health", Color(0.5, 0.95, 0.6))
		Sound.play("pickup", -3.0)
	elif bandages > 0:
		bandages -= 1
		health = minf(100.0, health + 25.0)
		message.emit("+25 health", Color(0.5, 0.95, 0.6))
		Sound.play("pickup", -3.0)
	elif medkits > 0:
		medkits -= 1
		health = minf(100.0, health + 60.0)
		message.emit("+60 health", Color(0.5, 0.95, 0.6))
		Sound.play("pickup", -3.0)
	else:
		message.emit("No healing items left", Color(1.0, 0.7, 0.5))
		return
	_heal_flash = 0.6


func use_shield() -> void:
	if not alive or not input_enabled:
		return
	if shield >= 100.0:
		message.emit("Shield is already full", Color(0.75, 0.85, 1.0))
		return
	if shield_items > 0:
		shield_items -= 1
		shield = minf(100.0, shield + 50.0)
		shields_used += 1
		Profile.record_event("shields", 1.0)
		message.emit("+50 shield", Color(0.5, 0.8, 1.0))
		Sound.play("pickup", -3.0)
		_shield_flash = 0.6
	else:
		message.emit("No shield potions left", Color(0.8, 0.8, 0.9))


func take_damage(amount: float, source = null, _from_weapon: bool = true) -> void:
	if not alive:
		return
	var remaining := amount
	if shield > 0.0:
		var absorbed := minf(shield, remaining)
		shield -= absorbed
		remaining -= absorbed
		if shield <= 0.0:
			Sound.play("shield_break", -5.0)
	health -= remaining
	min_health = minf(min_health, maxf(health, 0.0))
	if source != null and is_instance_valid(source):
		last_hit_from = source
		last_hit_time = 1.1
	damaged.emit()
	if Settings.screen_shake and not Settings.reduced_motion:
		_screen_shake = clampf(amount * 0.02, 0.1, 0.5)
	Sound.play("hurt", -5.0)
	if health <= 0.0:
		health = 0.0
		_die(source)


func take_storm_damage(amount: float) -> void:
	if not alive:
		return
	last_hit_from = null
	last_hit_time = 0.0
	health -= amount
	damaged.emit()
	if health <= 0.0:
		health = 0.0
		_die(null)


func _die(source) -> void:
	if not alive:
		return
	alive = false
	input_enabled = false
	velocity = Vector3.ZERO
	if viewmodel:
		viewmodel.visible = false
	if _muzzle_flash:
		_muzzle_flash.visible = false
	if _laser_beam:
		_laser_beam.visible = false
	if _laser_dot:
		_laser_dot.visible = false
	died.emit(source)


func revive(spawn_pos: Vector3) -> void:
	alive = true
	health = 100.0
	shield = 0.0
	velocity = Vector3.ZERO
	global_position = spawn_pos
	input_enabled = true
	aiming = false
	aim_toggled = false
	sprinting = false
	sliding = false
	crouching = false
	slide_timer = 0.0
	slide_cooldown = 0.0
	slide_exit_timer = 0.0
	reloading = false
	reload_timer = 0.0
	fire_cooldown = 0.0
	switch_timer = 0.0
	spread_bloom = 0.0
	jump_requested = false
	_vault_active = false
	last_hit_from = null
	last_hit_time = 0.0
	_screen_shake = 0.0
	_flash_timer = 0.0
	_melee_swing = 0.0
	_melee_cooldown = 0.0
	pitch = 0.0
	recoil_pitch = 0.0
	recoil_yaw = 0.0
	_camera_roll = 0.0
	_set_crouch_collision(false)
	if viewmodel:
		viewmodel.visible = true
	if _muzzle_flash:
		_muzzle_flash.visible = false


func get_display_name() -> String:
	if slots.is_empty():
		return "Unarmed"
	var w := slots[current_slot]
	return Weapons.display_name(str(w["id"]), int(w["rarity"]))


func get_weapon_color() -> Color:
	if slots.is_empty():
		return Color.WHITE
	return Weapons.rarity(int(slots[current_slot]["rarity"]))["color"]


func get_mag_text() -> String:
	if slots.is_empty():
		return "- / -"
	var w := slots[current_slot]
	var def := _current_def()
	var reserve := int(ammo_pool.get(str(def["ammo"]), 0))
	return "%d / %d" % [int(w["mag"]), reserve]


func get_reload_progress() -> float:
	if not reloading or reload_total <= 0.0:
		return 0.0
	return clampf(1.0 - reload_timer / reload_total, 0.0, 1.0)


func get_current_weapon_id() -> String:
	if slots.is_empty():
		return "pistol"
	return str(slots[current_slot]["id"])


func _current_spread_radians() -> float:
	if slots.is_empty():
		return 0.0
	var def := _current_def()
	var rar := Weapons.rarity(int(slots[current_slot].get("rarity", 0)))
	var spread: float = float(def["spread"]) + spread_bloom
	spread *= float(rar.get("spread_mult", 1.0))
	if has_laser:
		spread *= 0.65
	if aiming:
		spread *= 0.28
	elif sliding:
		spread *= 0.7
	elif crouching:
		spread *= 0.8
	elif sprinting:
		spread *= 1.65
	elif Vector2(velocity.x, velocity.z).length() > 0.8:
		spread *= 1.28
	if not is_on_floor():
		spread *= 1.8
	return spread


func get_spread_for_hud() -> float:
	return clampf(_current_spread_radians() * 42.0, 0.0, 2.4)
