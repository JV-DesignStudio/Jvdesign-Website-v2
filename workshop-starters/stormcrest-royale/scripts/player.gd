extends CharacterBody3D
## First-person ranger controller: movement, keyboard/mouse, touch and gamepad
## input, weapons, health, shields, healing and loot pickup.

signal message(text: String, color: Color)
signal hit_marker
signal damaged
signal died(source)
signal weapon_changed

const WALK_SPEED := 6.0
const SPRINT_SPEED := 9.2
const CROUCH_SPEED := 3.2
const AIM_SPEED := 4.2
const JUMP_VELOCITY := 8.4
const GRAVITY_FALL := 24.0
const EYE_HEIGHT := 1.62
const CROUCH_EYE := 1.02
const CROUCH_HEIGHT := 1.25
const BASE_FOV := 76.0
const AIM_FOVS := [58.0, 50.0, 42.0]
const SCOPE_FOVS := [34.0, 22.0, 14.0]
const MOUSE_SENS := 0.0022
const MAX_SLOTS := 5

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
var input_enabled := true
var jump_requested := false
var _fire_just_pressed := false
var _bob_time := 0.0
var _recoil_kick := 0.0
var _sway := Vector2.ZERO
var _vm_model: Node3D
var _vm_arms: Node3D
var _muzzle_flash: MeshInstance3D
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


func _ready() -> void:
	add_to_group("player")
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
			var sens := Settings.sensitivity * MOUSE_SENS
			if aiming:
				sens *= Settings.aim_sensitivity
			yaw -= motion.relative.x * sens
			pitch -= motion.relative.y * sens * (-1.0 if Settings.invert_y else 1.0)
			pitch = clampf(pitch, -1.45, 1.45)
			_sway += motion.relative * 0.0006
			_sway = _sway.limit_length(0.06)
	elif event is InputEventMouseButton:
		var button := event as InputEventMouseButton
		if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			if button.button_index == MOUSE_BUTTON_LEFT and button.pressed:
				_fire_just_pressed = true
			elif button.button_index == MOUSE_BUTTON_RIGHT and button.pressed and Settings.toggle_aim:
				aim_toggled = not aim_toggled
				Sound.play("click", -16.0, 1.3)
			elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_UP:
				change_zoom(-1)
			elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_DOWN:
				change_zoom(1)
	elif event is InputEventKey:
		var key := event as InputEventKey
		if not key.pressed or key.echo:
			return
		match key.physical_keycode:
			KEY_1:
				switch_weapon(0)
			KEY_2:
				switch_weapon(1)
			KEY_3:
				switch_weapon(2)
			KEY_4:
				switch_weapon(3)
			KEY_5:
				switch_weapon(4)
			KEY_R:
				start_reload()
			KEY_E:
				if game:
					game.interact()
			KEY_H:
				use_heal()
			KEY_G:
				use_shield()
			KEY_TAB:
				if game:
					game.toggle_inventory()
			KEY_SPACE:
				jump_requested = true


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


func _physics_process(delta: float) -> void:
	if not alive:
		velocity.x = move_toward(velocity.x, 0.0, 30.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 30.0 * delta)
		if not is_on_floor():
			velocity.y -= GRAVITY_FALL * delta
		move_and_slide()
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
	_flash_timer = maxf(0.0, _flash_timer - delta)
	if _muzzle_flash:
		_muzzle_flash.visible = _flash_timer > 0.0
	spread_bloom = maxf(0.0, spread_bloom - delta * 0.06)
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
		if Input.is_physical_key_pressed(KEY_W):
			input_vec.y -= 1.0
		if Input.is_physical_key_pressed(KEY_S):
			input_vec.y += 1.0
		if Input.is_physical_key_pressed(KEY_A):
			input_vec.x -= 1.0
		if Input.is_physical_key_pressed(KEY_D):
			input_vec.x += 1.0
		if input_vec == Vector2.ZERO and _joy_move.length() > 0.08:
			input_vec = _joy_move.limit_length(1.0)
		if input_vec == Vector2.ZERO and touch_move.length() > 0.08:
			input_vec = touch_move.limit_length(1.0)
		crouching = Input.is_physical_key_pressed(KEY_CTRL) or touch_crouch
		var right_held: bool = Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT)
		var look_held: bool = Input.mouse_mode == Input.MOUSE_MODE_CAPTURED or touch_mode
		aiming = ((aim_toggled if Settings.toggle_aim else right_held) or _joy_aim or touch_aim) and look_held
		var sprint_key: bool = Input.is_physical_key_pressed(KEY_SHIFT) and input_vec.y < -0.1
		var sprint_alt: bool = (touch_mode and touch_move.length() > 0.92 and touch_move.y < -0.35) or (_joy_move.length() > 0.92 and _joy_move.y < -0.35)
		sprinting = (sprint_key or sprint_alt) and not crouching and not aiming and not reloading
	else:
		crouching = false
		aiming = false
		aim_toggled = false
		sprinting = false
	var dir2 := input_vec.normalized()
	var direction := (transform.basis * Vector3(dir2.x, 0.0, dir2.y))
	if direction.length() > 1.0:
		direction = direction.normalized()
	var speed := WALK_SPEED
	if crouching:
		speed = CROUCH_SPEED
	elif aiming:
		speed = AIM_SPEED
	elif sprinting:
		speed = SPRINT_SPEED
	if game and game.world and game.world.is_in_water(global_position):
		speed *= 0.62
	var target_velocity := direction * speed
	var accel := 44.0 if is_on_floor() else 12.0
	velocity.x = move_toward(velocity.x, target_velocity.x, accel * delta)
	velocity.z = move_toward(velocity.z, target_velocity.z, accel * delta)
	if not is_on_floor():
		velocity.y -= GRAVITY_FALL * delta
	else:
		if velocity.y < 0.0:
			velocity.y = 0.0
		if jump_requested:
			velocity.y = JUMP_VELOCITY
			Sound.play("click", -12.0, 1.5)
	jump_requested = false
	move_and_slide()
	if game and game.world:
		global_position = game.world.clamp_to_island(global_position)
	# Crouch changes the collision capsule, not just the camera height.
	_set_crouch_collision(crouching)
	if _crouch_active:
		crouching = true
	# Camera feel
	var target_eye := CROUCH_EYE if crouching else EYE_HEIGHT
	head.position.y = lerpf(head.position.y, target_eye, 1.0 - exp(-12.0 * delta))
	var horizontal_speed := Vector2(velocity.x, velocity.z).length()
	var moving := horizontal_speed > 0.5 and is_on_floor()
	if moving:
		_step_timer -= delta
		if _step_timer <= 0.0:
			_step_timer = 0.34 if sprinting else (0.58 if crouching else 0.45)
			Sound.play("footstep", -18.0 if crouching else -14.0, _rng.randf_range(0.85, 1.1))
	else:
		_step_timer = 0.0
	if moving:
		_bob_time += delta * (12.0 if sprinting else 8.5)
	var bob_amount := 0.032 if moving else 0.0
	camera.position.y = lerpf(camera.position.y, sin(_bob_time) * bob_amount, 0.3)
	camera.position.x = lerpf(camera.position.x, cos(_bob_time * 0.5) * bob_amount * 0.6, 0.3)
	recoil_pitch = lerpf(recoil_pitch, 0.0, 1.0 - exp(-7.0 * delta))
	recoil_yaw = lerpf(recoil_yaw, 0.0, 1.0 - exp(-7.0 * delta))
	_screen_shake = maxf(0.0, _screen_shake - delta * 2.0)
	_heal_flash = maxf(0.0, _heal_flash - delta * 2.5)
	_shield_flash = maxf(0.0, _shield_flash - delta * 2.5)
	var shake_offset := Vector2.ZERO
	if _screen_shake > 0.0 and Settings.screen_shake and not Settings.reduced_motion:
		shake_offset = Vector2(_rng.randf_range(-1.0, 1.0), _rng.randf_range(-1.0, 1.0)) * _screen_shake * 0.03
	if Settings.aim_assist and (touch_mode or _joy_move.length() > 0.1 or _joy_aim or _joy_fire) and (aiming or touch_fire or _joy_fire):
		_apply_aim_assist(delta)
	rotation.y = yaw
	camera.rotation.x = clampf(pitch + recoil_pitch + shake_offset.y, -1.5, 1.5)
	camera.rotation.y = recoil_yaw + shake_offset.x
	var base_fov := Settings.fov
	var target_fov := base_fov
	if aiming:
		var zoom_scale: float = float(AIM_FOVS[clampi(zoom_level, 0, 2)]) / BASE_FOV
		if is_using_scope():
			zoom_scale = float(SCOPE_FOVS[clampi(zoom_level, 0, 2)]) / BASE_FOV
		target_fov = base_fov * zoom_scale
	else:
		target_fov = base_fov - float(zoom_level) * 5.0
	camera.fov = lerpf(camera.fov, target_fov, 1.0 - exp(-10.0 * delta))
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


func _process(delta: float) -> void:
	if viewmodel == null:
		return
	_sway = _sway.lerp(Vector2.ZERO, 1.0 - exp(-8.0 * delta))
	var moving := Vector2(velocity.x, velocity.z).length() > 0.5 and is_on_floor()
	var bob_y := sin(_bob_time) * 0.012 if moving else 0.0
	var bob_x := cos(_bob_time * 0.5) * 0.008 if moving else 0.0
	var reload_dip := 0.0
	if reloading and reload_total > 0.0:
		var t := clampf(1.0 - reload_timer / reload_total, 0.0, 1.0)
		reload_dip = sin(t * PI) * 0.22
	var switch_dip := (switch_timer / 0.32) * 0.22 if switch_timer > 0.0 else 0.0
	var ads_t := 1.0 if aiming and not is_using_scope() else 0.0
	var base_pos := Vector3(0.3, -0.27, -0.55).lerp(Vector3(0.0, -0.16, -0.42), ads_t)
	var target_pos := base_pos + Vector3(bob_x - _sway.x * (1.0 - ads_t * 0.5), bob_y - _sway.y - reload_dip - switch_dip, _recoil_kick)
	viewmodel.visible = not is_using_scope()
	viewmodel.position = viewmodel.position.lerp(target_pos, 1.0 - exp(-18.0 * delta))
	viewmodel.rotation.x = lerp_angle(viewmodel.rotation.x, _recoil_kick * 1.8 - reload_dip * 1.4, 1.0 - exp(-16.0 * delta))
	viewmodel.rotation.z = lerp_angle(viewmodel.rotation.z, -_sway.x * 2.5, 1.0 - exp(-12.0 * delta))


func change_zoom(step: int) -> void:
	zoom_level = clampi(zoom_level + step, 0, 2)


func is_using_scope() -> bool:
	return aiming and alive and not slots.is_empty() and str(slots[current_slot]["id"]) == "sniper"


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


func _rebuild_viewmodel() -> void:
	if _vm_model and is_instance_valid(_vm_model):
		_vm_model.queue_free()
	_vm_model = Node3D.new()
	viewmodel.add_child(_vm_model)
	if slots.is_empty():
		return
	var weapon := slots[current_slot]
	var def := Weapons.get_def(str(weapon["id"]))
	var accent: Color = def["color"]
	var dark: Color = def["body"]
	var rcol: Color = Weapons.rarity(int(weapon["rarity"]))["color"]
	var weapon_id := str(weapon["id"])
	match weapon_id:
		"pistol":
			_vm_box(Vector3(0.1, 0.11, 0.36), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.08, 0.06, 0.2), accent, Vector3(0, 0.07, -0.08))
			_vm_box(Vector3(0.08, 0.17, 0.09), dark.darkened(0.2), Vector3(0, -0.12, 0.09))
		"smg":
			_vm_box(Vector3(0.11, 0.13, 0.5), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.07, 0.07, 0.28), accent, Vector3(0, 0.02, -0.3))
			_vm_box(Vector3(0.07, 0.22, 0.09), dark.darkened(0.2), Vector3(0, -0.14, 0.06))
			_vm_box(Vector3(0.09, 0.08, 0.16), accent.darkened(0.2), Vector3(0, 0.11, 0.04))
		"ar":
			_vm_box(Vector3(0.12, 0.14, 0.68), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.07, 0.07, 0.4), accent, Vector3(0, 0.02, -0.46))
			_vm_box(Vector3(0.08, 0.24, 0.1), dark.darkened(0.2), Vector3(0, -0.15, 0.02))
			_vm_box(Vector3(0.11, 0.12, 0.22), dark.lightened(0.08), Vector3(0, 0.0, 0.4))
			_vm_box(Vector3(0.08, 0.04, 0.16), accent, Vector3(0, 0.1, -0.08))
		"shotgun":
			_vm_box(Vector3(0.13, 0.13, 0.72), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.08, 0.08, 0.5), accent, Vector3(0, 0.03, -0.5))
			_vm_box(Vector3(0.11, 0.2, 0.26), dark.lightened(0.05), Vector3(0, -0.03, 0.45))
			_vm_box(Vector3(0.09, 0.15, 0.09), accent.darkened(0.2), Vector3(0, -0.13, 0.02))
		"sniper":
			_vm_box(Vector3(0.1, 0.12, 0.86), dark, Vector3(0, 0, 0))
			_vm_box(Vector3(0.05, 0.05, 0.62), accent, Vector3(0, 0.02, -0.62))
			_vm_box(Vector3(0.09, 0.16, 0.3), dark.lightened(0.06), Vector3(0, -0.01, 0.5))
			_vm_box(Vector3(0.07, 0.07, 0.3), accent, Vector3(0, 0.13, -0.06))
			_vm_box(Vector3(0.08, 0.16, 0.08), dark.darkened(0.2), Vector3(0, -0.12, 0.08))
		_:
			_vm_box(Vector3(0.1, 0.12, 0.5), dark, Vector3(0, 0, 0))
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


func _current_def() -> Dictionary:
	if slots.is_empty():
		return Weapons.get_def("pistol")
	return Weapons.get_def(str(slots[current_slot]["id"]))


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
	var spread: float = float(def["spread"]) + spread_bloom
	if aiming:
		spread *= 0.45
	var did_hit := false
	var hit_world := false
	last_hit_headshot = false
	var camera_basis := camera.global_transform.basis
	var origin := camera.global_position
	for i in int(def["pellets"]):
		var dir := (-camera_basis.z).rotated(camera_basis.y, _rng.randf_range(-1.0, 1.0) * spread)
		dir = dir.rotated(camera_basis.x, _rng.randf_range(-1.0, 1.0) * spread).normalized()
		var end_point := origin + dir * float(def["range"])
		var query := PhysicsRayQueryParameters3D.create(origin, end_point, 3, [get_rid()])
		query.collide_with_areas = false
		var hit := get_world_3d().direct_space_state.intersect_ray(query)
		if not hit.is_empty():
			end_point = hit["position"]
			var collider = hit["collider"]
			var hit_character := false
			if collider and collider != self and collider.has_method("take_damage") and (collider.is_in_group("enemy") or collider.is_in_group("player")):
				hit_character = true
				var dist := origin.distance_to(end_point)
				var falloff := clampf(1.0 - (dist / maxf(float(def["range"]), 1.0)) * 0.5, 0.5, 1.0)
				var headshot: bool = collider.is_in_group("enemy") and hit["position"].y >= collider.global_position.y + 1.45
				var dmg := float(def["damage"]) * float(rar["mult"]) * falloff
				if headshot:
					dmg *= 1.5
					last_hit_headshot = true
				collider.take_damage(dmg, self, true)
				did_hit = true
				if collider.is_in_group("enemy"):
					damage_dealt += dmg
			if not hit_character:
				hit_world = true
				game.spawn_impact_sparks(hit["position"], hit["normal"])
		game.spawn_tracer(_muzzle_world_pos(), end_point)
	if hit_world:
		Sound.play("impact", -10.0, _rng.randf_range(0.9, 1.1))
		if _rng.randf() < 0.3:
			Sound.play("ricochet", -13.0, _rng.randf_range(0.9, 1.2))
	if did_hit:
		shots_hit += 1
		hit_marker.emit()
		Sound.play("hit", -2.0)
	# Recoil and feedback
	var recoil: float = def["recoil"]
	pitch = clampf(pitch + recoil * 0.35, -1.45, 1.45)
	recoil_pitch += recoil * 0.65 * _rng.randf_range(0.8, 1.2)
	recoil_yaw += _rng.randf_range(-1.0, 1.0) * recoil * 0.45
	_recoil_kick = minf(_recoil_kick + (0.06 if aiming else 0.1), 0.16)
	spread_bloom = minf(spread_bloom + spread * 1.2, spread * 3.0)
	_flash_timer = 0.05
	if _muzzle_flash:
		_muzzle_flash.visible = true
		_muzzle_flash.rotation.z = _rng.randf_range(0, TAU)
	Sound.play_weapon(str(weapon["id"]), -2.0)
	game.spawn_muzzle_smoke(_muzzle_world_pos())
	if int(weapon["mag"]) <= 0:
		start_reload()


func start_reload() -> void:
	if not alive or reloading or switch_timer > 0.0 or slots.is_empty():
		return
	var weapon := slots[current_slot]
	var def := _current_def()
	var ammo_type := str(def["ammo"])
	if int(weapon["mag"]) >= int(def["mag"]):
		return
	if int(ammo_pool.get(ammo_type, 0)) <= 0:
		message.emit("No %s left" % Weapons.AMMO_NAMES.get(ammo_type, "ammo"), Color(1.0, 0.7, 0.4))
		return
	reloading = true
	reload_timer = float(def["reload"])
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
	var need := int(def["mag"]) - int(weapon["mag"])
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
	Sound.play("pickup", -3.0)
	match kind:
		"weapon":
			var wid: String = loot.weapon_id
			var rarity: int = loot.rarity
			var def := Weapons.get_def(wid)
			var entry := {"id": wid, "rarity": rarity, "mag": int(def["mag"])}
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
			medkits = mini(3, medkits + 1)
			message.emit("Picked up a Medkit (press H)", Color(0.55, 0.95, 0.65))
		"bandage":
			bandages = mini(5, bandages + 1)
			message.emit("Picked up a Bandage (press H)", Color(0.95, 0.9, 0.75))
		"shield":
			shield_items = mini(3, shield_items + 1)
			message.emit("Picked up a Shield Potion (press G)", Color(0.55, 0.8, 1.0))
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
	died.emit(source)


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


func get_spread_for_hud() -> float:
	if slots.is_empty():
		return 0.0
	var def := _current_def()
	var base: float = float(def["spread"]) + spread_bloom
	if aiming:
		base *= 0.45
	return clampf(base * 42.0, 0.0, 2.4)
