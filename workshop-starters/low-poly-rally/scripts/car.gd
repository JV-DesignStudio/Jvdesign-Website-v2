extends VehicleBody3D
class_name RallyCar
## car.gd - the drivable rally car.
##
## WHAT THIS SCRIPT DOES
## ---------------------
## 1. Reads the keyboard and turns it into engine, brake, gear and steering.
## 2. Reads the surface under the car and changes wheel grip.
## 3. Tracks health and damage, and tints the body as it gets damaged.
## 4. Switches into a short "ragdoll tumble" after a heavy crash.
## 5. At 0 health the car breaks into loose physics parts (its own ragdoll).
##
## IMPORTANT: Godot's VehicleBody3D treats local +Z as forward. The car in the
## stage is rotated 180 degrees because the road runs towards -Z.
##
## The sprint timer sets frozen = false on GO and true again at the finish.
## While frozen the car cannot drive, which keeps the start fair.

signal damaged(amount: float, health: float)
signal wrecked
signal drift_score_changed(score: float, multiplier: float)

const CAR_AUDIO := preload("res://scripts/car_audio.gd")

@export_group("Profile")
## Optional CarProfile resource. When assigned it overrides every tuning value
## below, plus the livery and audio profile. Leave empty to tune inline.
@export var profile: CarProfile

@export_group("Engine")
## Force values are tuned by feel for this 1200 kg greybox car.
## Raise engine_power for a faster car and lower it for a calmer one.
@export var engine_power := 4200.0
@export var brake_power := 600.0
@export var reverse_power := 2500.0
@export var reverse_top_speed_kmh := 35.0
@export var handbrake_power := 600.0
@export var max_steer := 0.55
@export var steer_speed := 4.0
@export var top_speed_kmh := 150.0
## Gentle engine braking when you lift off the throttle.
@export var engine_brake := 300.0

@export_group("Grip")
## How much grip the wheels have on good tarmac.
@export var base_grip := 3.0
## Lower grip on the rear wheels while the handbrake is pulled.
@export var handbrake_grip := 1.2
## Extra downward force that grows with speed. Keeps the car planted.
@export var downforce := 1.5
## Assists. A StageProfile can override these per stage.
@export var steering_sensitivity := 1.0
@export_range(0.0, 1.0, 0.05) var traction_assist := 0.0
@export_range(0.0, 1.0, 0.05) var abs_assist := 0.0

@export_group("Surfaces")
## Grip multiplier applied on top of base_grip for each surface group.
@export var grip_tarmac := 1.0
@export var grip_gravel := 0.75
@export var grip_mud := 0.55
@export var grip_grass := 0.85
@export var grip_air := 0.6

@export_group("Gearbox")
## Five forward gears plus reverse and neutral.
@export var gear_count := 5
## Speed (km/h) at which the automatic gearbox shifts up.
@export var gear_speeds_kmh: Array[float] = [20.0, 45.0, 75.0, 105.0, 140.0]
## A short power cut when the gearbox shifts, like a real gear change.
@export var shift_time := 0.12
@export var shift_power := 0.35

@export_group("Damage")
@export var max_health := 100.0
## Damage per metre per second of impact speed above the 4 m/s threshold.
@export var damage_per_mps := 1.5
## Stops one crash from dealing damage many times in a single frame.
@export var damage_cooldown := 0.35
## Below this much health a wheel can tear off and tumble away.
@export var wheel_loss_health := 45.0
## A single impact faster than this wrecks the car even if it has health left.
@export var wreck_impact_speed := 30.0

@export_group("Deep damage")
## Below this health the car starts pulling to one side.
@export var steering_pull_health := 55.0
## How hard a damaged car pulls. 0.12 is a noticeable but drivable tug.
@export var steering_pull_strength := 0.12
## Below this health the engine starts to misfire and lose power in bursts.
@export var misfire_health := 35.0
## Seconds between misfires at low health.
@export var misfire_interval_min := 0.6
@export var misfire_interval_max := 2.0
## Below this health dark oil droplets leak from under the car.
@export var oil_leak_health := 65.0
## Headlights start failing below this health, then go out completely.
@export var light_break_health := 50.0

@export_group("Car ragdoll")
## When the car is wrecked it breaks into loose physics parts. Set this to
## false if you only want the paint/smoke damage and no flying debris.
@export var break_into_debris := true
## Extra outward shove given to every broken-off part.
@export var debris_force := 5.0
## How long broken-off parts stay in the world before disappearing.
@export var debris_lifetime := 20.0

@export_group("Ragdoll tumble")
## A crash faster than this (in metres per second) starts a tumble.
@export var crash_tumble_speed := 16
## How long the car stays loose before grip returns.
@export var tumble_time := 5
## Grip multiplier while the car is tumbling. Lower means more sliding.
@export var tumble_grip := 0.35

@export var camera_rig: RallyCameraRig

@export_group("Nitro")
@export var nitro_enabled := true
## Extra forward force while nitro is active.
@export var nitro_force := 2800.0
## Nitro charge drained per second of use (0..1).
@export var nitro_drain := 0.33

@export_group("Tire Wear")
@export var tire_wear_enabled := true
## Grip loss per metre driven (0..1 scale, 1 = fully worn).
@export var tire_wear_rate := 0.00012
## Minimum grip multiplier at full tire wear.
@export var tire_wear_grip_min := 0.65

@export_group("Broken Parts")
## When true, wrecked parts stay in the scene as physical obstacles.
@export var debris_as_obstacles := true

# The car's pose at the start of the stage. R uses this to respawn.
@onready var start_transform := global_transform
@onready var ground_ray: RayCast3D = $GroundRay
@onready var rear_wheels: Array[VehicleWheel3D] = [$Wheel_RL, $Wheel_RR]
@onready var wheels: Array[VehicleWheel3D] = [$Wheel_FL, $Wheel_FR, $Wheel_RL, $Wheel_RR]
@onready var body_mesh: MeshInstance3D = $Body
@onready var cabin_mesh: MeshInstance3D = $Cabin
@onready var spoiler_mesh: MeshInstance3D = $Spoiler
@onready var hood_mesh: MeshInstance3D = $Hood
@onready var bumper_mesh: MeshInstance3D = $Bumper
@onready var dent_left: MeshInstance3D = $DentL
@onready var dent_right: MeshInstance3D = $DentR
@onready var dent_front: MeshInstance3D = $DentFront

var steer := 0.0
var surface_grip := 1.0
var frozen := true

## 0 = neutral, -1 = reverse, 1..5 = forward gears.
var gear := 0
var health := 100.0
## Current throttle (0..1). The audio script reads this for engine load.
var throttle_input := 0.0

var _shift_timer := 0.0
var _damage_timer := 0.0
var _tumbling := false
var _tumble_timer := 0.0
var _wrecked := false
## Velocity from before the physics step, used so a crash reports the speed
## the car had when it hit the obstacle rather than the speed afterwards.
var _last_velocity := Vector3.ZERO

var _body_material: StandardMaterial3D
var _base_body_color := Color.WHITE
## The profile/mesh colour before any livery tint, used by the "Default" swatch.
var _original_body_color := Color.WHITE
var _cabin_material: StandardMaterial3D
var _base_cabin_color := Color.WHITE
var _smoke: CPUParticles3D
var _sparks: CPUParticles3D
var _fire: CPUParticles3D
var _oil: CPUParticles3D
var _hit_flash := 0.0
var _pull_direction := 1.0
var _misfire_timer := 0.0
var _misfire_cut := 0.0
var _audio: Node

## Nitro state.
signal nitro_changed(charge: float, active: bool)
var nitro_charge := 1.0
var _nitro_active := false

## Tire wear state.
signal tire_wear_changed(wear: float)
var tire_wear := 0.0
var _driven_distance := 0.0

## Wind zone state.
var _in_wind_zone := false
var _wind_dir := Vector3.ZERO
var _wind_strength := 0.0

## Base grip values so apply_wet_factor can lerp from them.
var _base_grip_tarmac := 1.0
var _base_grip_gravel := 0.75
var _base_grip_mud := 0.55
var _base_grip_grass := 0.85

## Skid marks and dust.
var _skid_manager: SkidMarkManager
var _dust_particles: Array[CPUParticles3D] = []
var _damage_omni: OmniLight3D

## Drift scoring.
var _drift_active := false
var _drift_score := 0.0
var _drift_multiplier := 1.0
var _drift_time := 0.0

## Jump landing detection.
var _was_airborne := false
var _land_dust: CPUParticles3D

## Mud splatter overlay.
var _mud_splatter := 0.0
var _splatter_mat: StandardMaterial3D

## Exhaust puff particles.
var _exhaust: CPUParticles3D
var _nitro_active_prev := false

## Nitro glow light.
var _nitro_light: OmniLight3D

## Surface zone grip override.
var _in_surface_zone := false
var _surface_zone_grip := 1.0

## Procedural mesh deformation state.
var _original_meshes: Dictionary = {}   # panel_name -> original Mesh resource
var _contact_local_pos := Vector3.ZERO  # last contact in car-body local space
var _contact_local_normal := Vector3.ZERO
var _had_contact_this_frame := false

@onready var headlight_left: MeshInstance3D = get_node_or_null("HeadlightL")
@onready var headlight_right: MeshInstance3D = get_node_or_null("HeadlightR")

## Original wheel settings, remembered so R can put the wheels back on.
var _wheel_setup: Array[Dictionary] = []

func _ready() -> void:
	add_to_group("player_car")
	contact_monitor = true
	max_contacts_reported = 8
	body_entered.connect(_on_body_entered)

	_apply_profile()
	apply_car_setup()
	_apply_progression_upgrades()
	health = max_health
	_setup_body_material()
	_setup_damage_effects()
	_setup_audio()
	_capture_wheel_setup()
	_apply_grip()
	_base_grip_tarmac = grip_tarmac
	_base_grip_gravel = grip_gravel
	_base_grip_mud = grip_mud
	_base_grip_grass = grip_grass

	# Register nitro input if not already in the project input map.
	if not InputMap.has_action("nitro"):
		InputMap.add_action("nitro")
		var ev := InputEventKey.new()
		ev.physical_keycode = KEY_SHIFT
		InputMap.action_add_event("nitro", ev)

	_setup_wheel_effects()
	GameSettings.changed.connect(_on_livery_settings_changed)

func _physics_process(delta: float) -> void:
	# Remember the speed before Godot resolves collisions this frame.
	_last_velocity = linear_velocity

	_shift_timer = maxf(_shift_timer - delta, 0.0)
	_damage_timer = maxf(_damage_timer - delta, 0.0)
	_misfire_cut = maxf(_misfire_cut - delta, 0.0)
	_update_damage_effects(delta)

	# A wrecked car is just a loose hull now: the parts are the physics.
	if _wrecked:
		throttle_input = 0.0
		engine_force = 0.0
		brake = brake_power
		steering = 0.0
		return

	# The countdown and the finish line both freeze the car.
	if frozen:
		throttle_input = 0.0
		engine_force = 0.0
		brake = brake_power
		steering = 0.0
		gear = 0
		return

	# A tumble temporarily takes control away from the driver.
	if _tumbling:
		_tumble_timer -= delta
		throttle_input = 0.0
		engine_force = 0.0
		brake = 0.0
		steering = 0.0
		_apply_grip(tumble_grip)
		if _tumble_timer <= 0.0:
			_end_tumble()
		return

	_read_surface()

	# Landing dust: fire burst on hard landing from a jump.
	if _was_airborne and surface_grip != grip_air and _last_velocity.y < -4.0:
		_fire_landing_dust()
		_shake_camera(clampf(-_last_velocity.y / 10.0, 0.2, 0.7))
	_was_airborne = surface_grip == grip_air

	# ---------------------------------------------------------------
	# 1. Read the controls.
	# ---------------------------------------------------------------
	var throttle := Input.get_action_strength("accelerate")
	var brake_input := Input.get_action_strength("brake")
	var reverse_input := Input.get_action_strength("reverse")
	var handbrake := Input.is_action_pressed("handbrake")
	throttle_input = throttle

	# Positive steering turns left, so ask for left as the positive action.
	var steer_input := Input.get_axis("steer_right", "steer_left")

	# A damaged car pulls to one side. This is most obvious after a wheel
	# has been torn off, but it starts as soon as health drops.
	var pull_damage := clampf(
		(steering_pull_health - health) / maxf(steering_pull_health, 1.0),
		0.0,
		1.0
	)
	steer_input = clampf(steer_input + _pull_direction * steering_pull_strength * pull_damage, -1.0, 1.0)

	# Wake the physics body if the player touches a control. Without this a
	# stopped car can fall asleep and ignore the throttle on the next press.
	if throttle > 0.01 or brake_input > 0.01 or reverse_input > 0.01 or absf(steer_input) > 0.01 or handbrake:
		sleeping = false

	var speed := linear_velocity.length()
	var forward_speed := linear_velocity.dot(global_transform.basis.z)
	var speed_kmh := speed * 3.6

	# Steering gets gentler at high speed so the car is less twitchy.
	var speed_ratio := clampf(speed / 35.0, 0.0, 1.0)
	var steer_limit := max_steer * steering_sensitivity * GameSettings.steering_sensitivity
	steer_limit *= lerpf(1.0, 0.55, speed_ratio)
	steer = move_toward(steer, steer_input * steer_limit, steer_speed * delta)
	steering = steer

	# ---------------------------------------------------------------
	# 2. Work out the automatic gearbox.
	# ---------------------------------------------------------------
	var _prev_gear := gear
	_update_gear(speed_kmh, forward_speed, throttle, brake_input, reverse_input)
	if gear != _prev_gear and _exhaust != null:
		_exhaust.restart()
		_exhaust.emitting = true

	# A sick engine coughs and loses power for a fraction of a second.
	if health < misfire_health:
		_misfire_timer -= delta
		if _misfire_timer <= 0.0:
			_misfire_cut = randf_range(0.12, 0.28)
			_misfire_timer = randf_range(misfire_interval_min, misfire_interval_max)

	# ---------------------------------------------------------------
	# 3. Turn the controls into engine force and braking.
	# ---------------------------------------------------------------
	var health_ratio := clampf(health / max_health, 0.0, 1.0)
	var health_power := lerpf(0.35, 1.0, health_ratio)
	var misfire_factor := 0.35 if _misfire_cut > 0.0 else 1.0
	var effective_top_speed := top_speed_kmh * lerpf(0.65, 1.0, health_ratio)

	var assist_traction := maxf(traction_assist, GameSettings.traction_assist)
	var traction_factor := 1.0
	if assist_traction > 0.0 and surface_grip < 0.95:
		var low_speed := clampf(1.0 - speed_kmh / 40.0, 0.0, 1.0)
		traction_factor = lerpf(1.0, 0.6, assist_traction * low_speed)

	if reverse_input > 0.01 and forward_speed < -reverse_top_speed_kmh / 3.6:
		engine_force = 0.0
		brake = 0.0
	elif reverse_input > 0.01:
		# Q / gamepad Y is an explicit reverse. At speed it acts as a brake;
		# once the car is slow (or already rolling back) it drives backwards.
		gear = -1
		if forward_speed > 0.8:
			engine_force = 0.0
			brake = brake_power * reverse_input
		else:
			engine_force = -reverse_power * reverse_input
			brake = 0.0
	elif brake_input > 0.01:
		# Brake while rolling forward. Once nearly stopped (or already
		# rolling backwards) the same pedal becomes reverse. We must release
		# the brake at the same time or the brake would fight the engine.
		if forward_speed < 0.6:
			engine_force = -reverse_power * brake_input
			brake = 0.0
		else:
			engine_force = 0.0
			var assist_abs := maxf(abs_assist, GameSettings.abs_assist)
			brake = brake_input * brake_power * lerpf(1.0, 0.85, assist_abs)
	elif throttle < 0.01 and speed > 2.0:
		# Lift off the throttle and the engine gently slows the car.
		engine_force = -engine_brake * signf(forward_speed)
		brake = 0.0
	elif speed_kmh < effective_top_speed:
		# A little extra push at very low speed so the car gets moving.
		var boost := 1.0
		if speed < 5.0 and speed > 0.1:
			boost = clampf(5.0 / speed, 1.0, 2.0)

		# Lower gears pull harder; higher gears are calmer.
		var gear_power := 1.0
		if gear >= 1:
			gear_power = lerpf(1.15, 0.8, float(gear - 1) / float(maxi(gear_count - 1, 1)))

		# A gear change briefly cuts the power.
		var shift_factor := shift_power if _shift_timer > 0.0 else 1.0

		engine_force = throttle * engine_power * boost * surface_grip * health_power * gear_power * shift_factor * misfire_factor * traction_factor
		brake = 0.0
	else:
		# The car is already at top speed.
		engine_force = 0.0
		brake = 0.0

	# ---------------------------------------------------------------
	# 4. Apply grip and downforce.
	# ---------------------------------------------------------------
	_apply_grip()
	if handbrake:
		brake = handbrake_power
		for wheel in rear_wheels:
			wheel.wheel_friction_slip = handbrake_grip

	# Push the car down harder the faster it goes. This makes high-speed
	# cornering feel planted without removing the loose rally feel.
	# Only apply it while the car is the right way up.
	if global_transform.basis.y.dot(Vector3.UP) > 0.3:
		apply_central_force(-global_transform.basis.y * downforce * speed * speed)

	# ---------------------------------------------------------------
	# 5. Nitro boost.
	# ---------------------------------------------------------------
	if nitro_enabled:
		var using_nitro := Input.is_action_pressed("nitro") and nitro_charge > 0.001
		if using_nitro:
			nitro_charge = maxf(nitro_charge - nitro_drain * delta, 0.0)
			apply_central_force(global_transform.basis.z * nitro_force)
			_nitro_active = true
		else:
			_nitro_active = false
		nitro_changed.emit(nitro_charge, _nitro_active)

	# Nitro glow and camera shake on activation.
	if _nitro_light != null:
		_nitro_light.light_energy = 3.5 if _nitro_active else 0.0
	if _nitro_active and not _nitro_active_prev:
		_shake_camera(0.15)
		if _exhaust != null:
			_exhaust.restart()
			_exhaust.emitting = true
	_nitro_active_prev = _nitro_active

	# ---------------------------------------------------------------
	# 6. Wind zone force.
	# ---------------------------------------------------------------
	if _in_wind_zone:
		apply_central_force(_wind_dir * _wind_strength)

	# ---------------------------------------------------------------
	# 7. Tire wear accumulation.
	# ---------------------------------------------------------------
	if tire_wear_enabled and speed > 0.5:
		_driven_distance += speed * delta
		var new_wear := minf(_driven_distance * tire_wear_rate, 1.0)
		if new_wear != tire_wear:
			tire_wear = new_wear
			tire_wear_changed.emit(tire_wear)

	# ---------------------------------------------------------------
	# 8. Skid marks and dust kick-up.
	# ---------------------------------------------------------------
	_update_skid_marks()
	_update_dust_particles()
	_update_wheel_spin(delta)
	_update_drift_score(delta)
	_update_mud_splatter(delta)

## Capture the most recent physics contact so deformation knows where the hit was.
func _integrate_forces(state: PhysicsDirectBodyState3D) -> void:
	_had_contact_this_frame = false
	var count := state.get_contact_count()
	if count > 0:
		_contact_local_pos = state.get_contact_local_position(0)
		_contact_local_normal = state.get_contact_local_normal(0)
		_had_contact_this_frame = true

## Change gear based on speed. Reverse is -1, neutral is 0.
func _update_gear(speed_kmh: float, forward_speed: float, throttle: float, brake_input: float, reverse_input: float = 0.0) -> void:
	var new_gear := gear

	if forward_speed < -0.2 or (reverse_input > 0.01 and forward_speed < 1.0):
		new_gear = -1
	elif speed_kmh < 0.5 and throttle < 0.01 and brake_input < 0.01:
		new_gear = 0
	else:
		new_gear = 1
		for i in gear_speeds_kmh.size():
			if speed_kmh > gear_speeds_kmh[i]:
				new_gear = i + 2
		new_gear = clampi(new_gear, 1, gear_count)

	if new_gear != gear:
		# Launching from neutral should be instant; only real gear changes cut power.
		var pulling_away := gear == 0 and new_gear == 1
		gear = new_gear
		if not pulling_away:
			_shift_timer = shift_time

## Speed is shown in km/h on the HUD.
func get_speed_kmh() -> float:
	return linear_velocity.length() * 3.6

func get_health_ratio() -> float:
	return clampf(health / max_health, 0.0, 1.0)

func is_wrecked() -> bool:
	return _wrecked

func is_misfiring() -> bool:
	return _misfire_cut > 0.0

## Return the text the HUD should show for the current gear.
func get_gear_text() -> String:
	if gear < 0:
		return "R"
	if gear == 0:
		return "N"
	return str(gear)

## Look under the car and choose a grip value for the current surface.
## The groups are set in rally_stage.tscn (gravel, mud, grass).
func _read_surface() -> void:
	if not ground_ray.is_colliding():
		# In the air: a little grip so the car does not spin wildly.
		surface_grip = grip_air
		return

	var collider := ground_ray.get_collider() as Node
	if collider == null:
		surface_grip = grip_tarmac
	elif collider.is_in_group("gravel"):
		surface_grip = grip_gravel
	elif collider.is_in_group("mud"):
		surface_grip = grip_mud
	elif collider.is_in_group("grass"):
		surface_grip = grip_grass
	elif collider.is_in_group("ice"):
		surface_grip = 0.25
	elif collider.is_in_group("water"):
		surface_grip = 0.4
	else:
		surface_grip = grip_tarmac

	# Surface zone placed in the stage can override the physics-material grip.
	if _in_surface_zone:
		surface_grip = _surface_zone_grip

## Set the friction slip on every wheel.
## multiplier = 1.0 is normal, lower values make the car slide more.
func _apply_grip(multiplier: float = 1.0) -> void:
	var wear_factor := lerpf(1.0, tire_wear_grip_min, tire_wear) if tire_wear_enabled else 1.0
	var slip := base_grip * surface_grip * multiplier * wear_factor
	for wheel in wheels:
		wheel.wheel_friction_slip = slip

## Called by Godot when the car touches another physics body.
func _on_body_entered(body: Node) -> void:
	if _wrecked:
		return

	# Use the speed from before the collision so a tree does not look
	# innocent just because it already slowed the car down this frame.
	var impact := maxf(_last_velocity.length(), linear_velocity.length())

	# Our own flying debris must never damage the car again.
	if body.is_in_group("car_debris"):
		return

	# Spectators and ramps are soft targets: shake the camera, but never
	# damage the car or start a tumble.
	if body.is_in_group("ragdoll_part") or body.is_in_group("ramp"):
		if impact > 4.0:
			_shake_camera(clampf(impact / 18.0, 0.15, 1.0))
		return

	# Only things in the "hazard" group (trees, rocks and fences) can damage
	# the car. The road and grass just make noise through the tires.
	if not body.is_in_group("hazard"):
		return

	if impact > 2.5:
		_shake_camera(clampf(impact / 18.0, 0.15, 1.0))
		_take_damage((impact - 2.5) * damage_per_mps)

	if _wrecked:
		return

	# A single enormous hit tears the car apart, even with some health left.
	if impact > wreck_impact_speed:
		_wreck(impact)
	elif impact > crash_tumble_speed and not _tumbling:
		_start_tumble(impact)

## Remove health, tell the HUD and darken the car body a little.
func _take_damage(amount: float) -> void:
	if _damage_timer > 0.0 or amount <= 0.0:
		return

	_damage_timer = damage_cooldown
	amount *= maxf(GameSettings.damage_multiplier, 0.0)
	health = clampf(health - amount, 0.0, max_health)
	_hit_flash = 0.25
	if _sparks != null:
		_sparks.emitting = false
		_sparks.restart()
		_sparks.emitting = true
	damaged.emit(amount, health)
	_update_body_color()
	_pop_loose_wheels()

	# Procedural mesh deformation: bend the panel closest to the impact point.
	if _had_contact_this_frame and not _wrecked:
		var force_scale := clampf(amount / maxf(damage_per_mps, 0.1), 0.0, 8.0)
		if force_scale > 0.3:
			var impact_world := global_transform * _contact_local_pos
			var inward := -(global_transform.basis * _contact_local_normal).normalized()
			_deform_panels_at(impact_world, inward, force_scale)

	# No health left: the car becomes a real ragdoll made of car parts.
	if health <= 0.0:
		_wreck(amount)

## Copy a CarProfile onto this car. Called once before the car starts driving,
## so profile values behave exactly like inspector overrides.
func _apply_profile() -> void:
	if profile == null:
		return

	engine_power = profile.engine_power
	brake_power = profile.brake_power
	reverse_power = profile.reverse_power
	reverse_top_speed_kmh = profile.reverse_top_speed_kmh
	handbrake_power = profile.handbrake_power
	max_steer = profile.max_steer
	steer_speed = profile.steer_speed
	top_speed_kmh = profile.top_speed_kmh
	engine_brake = profile.engine_brake

	base_grip = profile.base_grip
	handbrake_grip = profile.handbrake_grip
	downforce = profile.downforce

	gear_count = profile.gear_count
	gear_speeds_kmh = profile.gear_speeds_kmh.duplicate()
	shift_time = profile.shift_time
	shift_power = profile.shift_power

	max_health = profile.max_health
	damage_per_mps = profile.damage_per_mps
	damage_cooldown = profile.damage_cooldown
	wheel_loss_health = profile.wheel_loss_health
	wreck_impact_speed = profile.wreck_impact_speed

	steering_pull_health = profile.steering_pull_health
	steering_pull_strength = profile.steering_pull_strength
	misfire_health = profile.misfire_health
	misfire_interval_min = profile.misfire_interval_min
	misfire_interval_max = profile.misfire_interval_max
	oil_leak_health = profile.oil_leak_health
	light_break_health = profile.light_break_health

	crash_tumble_speed = profile.crash_tumble_speed
	tumble_time = profile.tumble_time
	tumble_grip = profile.tumble_grip
	break_into_debris = profile.break_into_debris
	debris_force = profile.debris_force
	debris_lifetime = profile.debris_lifetime

	steering_sensitivity = profile.steering_sensitivity
	traction_assist = profile.traction_assist
	abs_assist = profile.abs_assist

	_apply_wheel_style()

func _apply_wheel_style() -> void:
	if profile == null:
		return
	for wheel in wheels:
		wheel.wheel_radius = profile.wheel_radius
		var mesh_node := wheel.get_node_or_null("WheelMesh") as MeshInstance3D
		if mesh_node == null or not (mesh_node.mesh is CylinderMesh):
			continue
		var cylinder := mesh_node.mesh.duplicate() as CylinderMesh
		cylinder.top_radius = profile.wheel_radius
		cylinder.bottom_radius = profile.wheel_radius
		cylinder.height = profile.wheel_width
		if cylinder.material != null:
			var mat := cylinder.material.duplicate()
			if mat is StandardMaterial3D:
				(mat as StandardMaterial3D).albedo_color = profile.wheel_color
			cylinder.material = mat
		mesh_node.mesh = cylinder

## Called by StageProfile so a stage can define its own surface grip.
func apply_surface_grips(tarmac: float, gravel: float, mud: float, grass: float, air: float) -> void:
	grip_tarmac = tarmac
	grip_gravel = gravel
	grip_mud = mud
	grip_grass = grass
	grip_air = air

## Duplicate the body material so changing the colour does not affect
## every car in the project.
func _setup_body_material() -> void:
	var material := body_mesh.get_active_material(0)
	if material is StandardMaterial3D:
		_body_material = material.duplicate() as StandardMaterial3D
		body_mesh.material_override = _body_material
		_base_body_color = _body_material.albedo_color

	var cabin := cabin_mesh.get_active_material(0)
	if cabin is StandardMaterial3D:
		_cabin_material = cabin.duplicate() as StandardMaterial3D
		cabin_mesh.material_override = _cabin_material
		_base_cabin_color = _cabin_material.albedo_color

	if profile != null and _body_material != null:
		_base_body_color = profile.body_color
		_body_material.albedo_color = _base_body_color
		if profile.body_texture != null:
			_body_material.albedo_texture = profile.body_texture
		if _cabin_material != null:
			_base_cabin_color = profile.cabin_color
			_cabin_material.albedo_color = _base_cabin_color

	if hood_mesh != null and _body_material != null:
		hood_mesh.material_override = _body_material

	# Remember the untouched paint before applying any saved livery choice.
	_original_body_color = _base_body_color

	if _body_material != null and GameSettings.car_livery_color.a > 0.1:
		_base_body_color = GameSettings.car_livery_color
		_body_material.albedo_color = _base_body_color

## Build the smoke and spark effects used to show crash damage.
func _setup_damage_effects() -> void:
	_smoke = CPUParticles3D.new()
	_smoke.name = "DamageSmoke"
	_smoke.emitting = false
	_smoke.amount = 26
	_smoke.lifetime = 1.6
	_smoke.direction = Vector3(0, 1, 0)
	_smoke.spread = 28.0
	_smoke.gravity = Vector3(0, 1.4, 0)
	_smoke.initial_velocity_min = 1.0
	_smoke.initial_velocity_max = 2.6
	_smoke.scale_amount_min = 0.35
	_smoke.scale_amount_max = 1.0
	_smoke.color = Color(0.16, 0.16, 0.18, 0.55)
	_smoke.local_coords = false

	var smoke_mesh := QuadMesh.new()
	smoke_mesh.size = Vector2(0.6, 0.6)
	var smoke_mat := StandardMaterial3D.new()
	smoke_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	smoke_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	smoke_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	smoke_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	smoke_mat.vertex_color_use_as_albedo = true
	smoke_mesh.material = smoke_mat
	_smoke.mesh = smoke_mesh
	_smoke.position = Vector3(0, 0.65, 1.05)
	add_child(_smoke)

	_sparks = CPUParticles3D.new()
	_sparks.name = "ImpactSparks"
	_sparks.emitting = false
	_sparks.one_shot = true
	_sparks.amount = 20
	_sparks.lifetime = 0.5
	_sparks.explosiveness = 0.95
	_sparks.direction = Vector3(0, 0.5, -1)
	_sparks.spread = 70.0
	_sparks.gravity = Vector3(0, -9.0, 0)
	_sparks.initial_velocity_min = 4.0
	_sparks.initial_velocity_max = 11.0
	_sparks.scale_amount_min = 0.04
	_sparks.scale_amount_max = 0.14
	_sparks.color = Color(1.0, 0.62, 0.12, 1.0)
	_sparks.local_coords = false

	var spark_mesh := BoxMesh.new()
	spark_mesh.size = Vector3(0.05, 0.05, 0.35)
	var spark_mat := StandardMaterial3D.new()
	spark_mat.albedo_color = Color(1.0, 0.62, 0.12, 1.0)
	spark_mat.emission_enabled = true
	spark_mat.emission = Color(1.0, 0.45, 0.05)
	spark_mat.emission_energy_multiplier = 3.0
	spark_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	spark_mat.vertex_color_use_as_albedo = true
	spark_mesh.material = spark_mat
	_sparks.mesh = spark_mesh
	_sparks.position = Vector3(0, 0.4, 1.8)
	add_child(_sparks)

	_setup_oil_leak()

## Dark droplets from a damaged sump. They only appear while the car moves.
func _setup_oil_leak() -> void:
	_oil = CPUParticles3D.new()
	_oil.name = "OilLeak"
	_oil.emitting = false
	_oil.amount = 14
	_oil.lifetime = 1.1
	_oil.direction = Vector3(0, -1, 0)
	_oil.spread = 18.0
	_oil.gravity = Vector3(0, -6.0, 0)
	_oil.initial_velocity_min = 0.4
	_oil.initial_velocity_max = 1.4
	_oil.scale_amount_min = 0.04
	_oil.scale_amount_max = 0.12
	_oil.color = Color(0.05, 0.04, 0.03, 0.9)
	_oil.local_coords = false

	var drop_mesh := SphereMesh.new()
	drop_mesh.radius = 0.07
	drop_mesh.height = 0.14
	var drop_mat := StandardMaterial3D.new()
	drop_mat.albedo_color = Color(0.05, 0.04, 0.03, 1)
	drop_mat.roughness = 0.4
	drop_mesh.material = drop_mat
	_oil.mesh = drop_mesh
	_oil.position = Vector3(0, -0.4, -0.6)
	add_child(_oil)

## Show damage: darken and squash the body, fog the glass, smoke when hurt,
## and flash the paint on each hit.
func _update_body_color() -> void:
	if _body_material == null:
		return

	var ratio := clampf(health / max_health, 0.0, 1.0)
	var damage := 1.0 - ratio

	_body_material.albedo_color = _base_body_color.lerp(Color(0.16, 0.16, 0.18), damage)
	body_mesh.scale = Vector3(1.0, lerpf(1.0, 0.88, damage), 1.0)

	if _cabin_material != null:
		_cabin_material.albedo_color = _base_cabin_color.lerp(Color(0.02, 0.02, 0.03), damage)
		_cabin_material.roughness = lerpf(0.15, 0.9, damage)

	if _smoke != null:
		# Three smoke stages: a light haze, a steady plume, then a thick
		# dark cloud just before the car is wrecked.
		_smoke.emitting = ratio < 0.75
		if ratio < 0.35:
			_smoke.amount = 34
			_smoke.color = Color(0.1, 0.1, 0.11, 0.7)
			_smoke.scale_amount_max = 1.5
		else:
			_smoke.amount = 16
			_smoke.color = Color(0.26, 0.26, 0.28, 0.45)
			_smoke.scale_amount_max = 1.0

	_update_damage_lights(ratio)
	_update_visible_damage(ratio)

	# Subtle warm underlight that grows with damage (Feature 8).
	if _damage_omni != null:
		_damage_omni.light_energy = maxf(0.0, 1.0 - ratio) * 2.5

## Dents, a lifted hood and a bent bumper make the damage obvious on the car.
func _update_visible_damage(ratio: float) -> void:
	if dent_left != null:
		dent_left.visible = ratio < 0.72
	if dent_right != null:
		dent_right.visible = ratio < 0.55
	if dent_front != null:
		dent_front.visible = ratio < 0.38

	if hood_mesh != null:
		var lift := clampf((0.75 - ratio) / 0.75, 0.0, 1.0)
		hood_mesh.position = Vector3(0.0, 0.36 + lift * 0.07, 0.9 + lift * 0.03)
		hood_mesh.rotation_degrees = Vector3(-lift * 16.0, 0.0, lift * 4.0)
	if bumper_mesh != null:
		var bend := clampf((0.6 - ratio) / 0.6, 0.0, 1.0)
		bumper_mesh.position = Vector3(bend * 0.06, -0.05 - bend * 0.03, 2.0 - bend * 0.02)
		bumper_mesh.rotation_degrees = Vector3(0.0, 0.0, bend * 7.0)

## Headlights fail one at a time as the car gets damaged.
func _update_damage_lights(ratio: float) -> void:
	if headlight_left != null:
		headlight_left.visible = ratio > 0.25
	if headlight_right != null:
		headlight_right.visible = ratio > 0.5

## The car builds its own audio node so every stage gets sound automatically.
func _setup_audio() -> void:
	if _audio != null:
		return
	_audio = CAR_AUDIO.new()
	_audio.name = "CarAudio"
	if profile != null and profile.audio_profile != null:
		_audio.profile = profile.audio_profile
	add_child(_audio)

func _update_damage_effects(delta: float) -> void:
	if _hit_flash > 0.0:
		_hit_flash = maxf(_hit_flash - delta, 0.0)

	if _oil != null:
		_oil.emitting = (
			not _wrecked
			and health < oil_leak_health
			and linear_velocity.length() > 1.5
		)

	if _body_material != null:
		_body_material.emission_enabled = _hit_flash > 0.0
		if _hit_flash > 0.0:
			_body_material.emission = Color(1.0, 0.22, 0.1)
			_body_material.emission_energy_multiplier = _hit_flash * 6.0

## Cut the grip and add a roll so the car flops over like a ragdoll.
## Real VehicleBody3D physics still does the tumbling; we only remove grip
## and give the body a nudge.
func _start_tumble(impact: float) -> void:
	if _wrecked:
		return

	_tumbling = true
	_tumble_timer = tumble_time
	engine_force = 0.0
	brake = 0.0

	# Work out which way the car was sliding, then roll away from the hit.
	var sideways := linear_velocity.dot(global_transform.basis.x)
	var roll_direction := signf(sideways) if absf(sideways) > 0.1 else 1.0
	var roll_impulse := global_transform.basis.z * -roll_direction * mass * impact * 0.15
	apply_torque_impulse(roll_impulse)

	# A small lift helps the body clear the wheels and start to roll.
	apply_central_impulse(Vector3.UP * mass * impact * 0.03)

	_shake_camera(1.0)

## Give the wheels their grip back after the tumble.
## If the car ended up on its roof, press R to restart the sprint.
func _end_tumble() -> void:
	_tumbling = false
	_apply_grip()

## Break the car apart into tumbling physics parts. This is the car's own
## ragdoll: the body, glass, spoiler and wheels become RigidBody3D debris
## while the invisible VehicleBody3D hull keeps falling under gravity.
func _wreck(impact: float) -> void:
	if _wrecked:
		return

	_wrecked = true
	_tumbling = false
	_tumble_timer = 0.0
	health = 0.0
	_hit_flash = 0.35
	engine_force = 0.0
	brake = brake_power
	steering = 0.0
	_update_body_color()

	if _sparks != null:
		_sparks.emitting = false
		_sparks.restart()
		_sparks.emitting = true

	_spawn_wreck_fire()
	_shake_camera(1.0)

	if break_into_debris:
		body_mesh.visible = false
		_spawn_debris_from_mesh(body_mesh, 260.0, impact)

		cabin_mesh.visible = false
		_spawn_debris_from_mesh(cabin_mesh, 90.0, impact)

		if spoiler_mesh != null:
			spoiler_mesh.visible = false
			_spawn_debris_from_mesh(spoiler_mesh, 20.0, impact)

		if hood_mesh != null:
			hood_mesh.visible = false
			_spawn_debris_from_mesh(hood_mesh, 38.0, impact)
		if bumper_mesh != null:
			bumper_mesh.visible = false
			_spawn_debris_from_mesh(bumper_mesh, 26.0, impact)
		if dent_left != null:
			dent_left.visible = false
		if dent_right != null:
			dent_right.visible = false
		if dent_front != null:
			dent_front.visible = false

		for wheel in wheels:
			_detach_wheel(wheel)

	wrecked.emit()

## Pull a wheel off and throw it away. It comes back when the stage resets.
func _detach_wheel(wheel: VehicleWheel3D) -> void:
	if wheel == null or bool(wheel.get_meta("detached", false)):
		return

	wheel.set_meta("detached", true)
	wheel.use_as_traction = false
	wheel.use_as_steering = false
	wheel.wheel_friction_slip = 0.05
	_pull_direction = signf(wheel.position.x) if absf(wheel.position.x) > 0.01 else 1.0

	var mesh_node := wheel.get_node_or_null("WheelMesh") as MeshInstance3D
	if mesh_node != null:
		_spawn_debris_from_mesh(mesh_node, 24.0)
		mesh_node.visible = false

## Damage below wheel_loss_health tears off a wheel, then a second one.
## This makes a battered car visibly lose parts before it is wrecked.
func _pop_loose_wheels() -> void:
	if _wrecked or health <= 0.0:
		return

	var ratio := health / max_health
	var target := 0
	if ratio <= 0.25:
		target = 2
	elif ratio <= clampf(wheel_loss_health / max_health, 0.0, 1.0):
		target = 1

	var detached := 0
	for wheel in wheels:
		if bool(wheel.get_meta("detached", false)):
			detached += 1

	for wheel in wheels:
		if detached >= target or _wrecked:
			return
		if not bool(wheel.get_meta("detached", false)):
			_detach_wheel(wheel)
			detached += 1

## Copy a visible mesh into a loose RigidBody3D with a matching box shape.
func _spawn_debris_from_mesh(source: MeshInstance3D, part_mass: float, wreck_impact: float = 0.0) -> void:
	if source == null or source.mesh == null:
		return

	var parent := get_parent()
	if parent == null:
		return

	var bounds := source.mesh.get_aabb()
	var xform := source.global_transform
	# Physics bodies do not like squashed scales, so keep the rotation
	# and position but make the basis clean.
	xform.basis = xform.basis.orthonormalized()

	var debris := RigidBody3D.new()
	debris.name = "%sDebris" % source.name
	debris.mass = maxf(part_mass, 1.0)
	debris.collision_layer = 1
	debris.collision_mask = 1
	debris.angular_damp = 0.2
	debris.add_to_group("car_debris")
	debris.set_meta("car", self)

	var mesh_instance := MeshInstance3D.new()
	mesh_instance.mesh = source.mesh
	if source.material_override != null:
		mesh_instance.material_override = source.material_override
	debris.add_child(mesh_instance)

	var box := BoxShape3D.new()
	box.size = Vector3(
		maxf(bounds.size.x, 0.1),
		maxf(bounds.size.y, 0.1),
		maxf(bounds.size.z, 0.1)
	)
	var collision := CollisionShape3D.new()
	collision.shape = box
	collision.position = bounds.get_center()
	debris.add_child(collision)

	parent.add_child(debris)
	debris.global_transform = xform
	# When debris_as_obstacles is true, parts stay as collidable obstacles.
	# The car_debris group prevents them from dealing damage on re-entry.
	if not debris_as_obstacles:
		debris.add_collision_exception_with(self)

	var speed := maxf(_last_velocity.length(), wreck_impact)
	var outward := xform.origin - global_position
	outward.y = 0.0
	if outward.length_squared() < 0.01:
		outward = global_transform.basis.x * randf_range(-1.0, 1.0)
	outward = outward.normalized()

	debris.linear_velocity = _last_velocity * 0.55
	debris.linear_velocity += outward * debris_force * (1.0 + speed * 0.08)
	debris.linear_velocity += Vector3.UP * (1.5 + speed * 0.06)
	debris.angular_velocity = Vector3(
		randf_range(-1.0, 1.0),
		randf_range(-1.0, 1.0),
		randf_range(-1.0, 1.0)
	) * (3.0 + speed * 0.35)

	if debris_lifetime > 0.0:
		get_tree().create_timer(debris_lifetime).timeout.connect(debris.queue_free)

## A small fire on the bonnet sells "this car is finished".
func _spawn_wreck_fire() -> void:
	if _fire != null:
		return

	_fire = CPUParticles3D.new()
	_fire.name = "WreckFire"
	_fire.emitting = true
	_fire.amount = 28
	_fire.lifetime = 0.55
	_fire.direction = Vector3(0, 1, 0)
	_fire.spread = 22.0
	_fire.gravity = Vector3(0, 3.0, 0)
	_fire.initial_velocity_min = 1.5
	_fire.initial_velocity_max = 3.5
	_fire.scale_amount_min = 0.25
	_fire.scale_amount_max = 0.7
	_fire.color = Color(1.0, 0.5, 0.08, 1.0)
	_fire.local_coords = false

	var flame_mesh := QuadMesh.new()
	flame_mesh.size = Vector2(0.5, 0.5)
	var flame_mat := StandardMaterial3D.new()
	flame_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	flame_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	flame_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	flame_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	flame_mat.albedo_color = Color(1.0, 0.45, 0.06, 0.9)
	flame_mat.vertex_color_use_as_albedo = true
	flame_mesh.material = flame_mat
	_fire.mesh = flame_mesh
	_fire.position = Vector3(0, 0.85, 1.05)
	add_child(_fire)

## Remember the wheel flags so reset can undo popped wheels.
func _capture_wheel_setup() -> void:
	_wheel_setup.clear()
	for wheel in wheels:
		_wheel_setup.append({
			"steer": wheel.use_as_steering,
			"traction": wheel.use_as_traction,
		})

func _clear_debris() -> void:
	for node in get_tree().get_nodes_in_group("car_debris"):
		if node.get_meta("car", null) == self:
			node.queue_free()

func _restore_wheels() -> void:
	for i in wheels.size():
		var wheel := wheels[i]
		wheel.set_meta("detached", false)
		if i < _wheel_setup.size():
			wheel.use_as_steering = bool(_wheel_setup[i]["steer"])
			wheel.use_as_traction = bool(_wheel_setup[i]["traction"])
		else:
			wheel.use_as_steering = wheel.name == "Wheel_FL" or wheel.name == "Wheel_FR"
			wheel.use_as_traction = wheel.name == "Wheel_RL" or wheel.name == "Wheel_RR"

		var mesh_node := wheel.get_node_or_null("WheelMesh") as MeshInstance3D
		if mesh_node != null:
			mesh_node.visible = true

func _restore_meshes() -> void:
	body_mesh.visible = true
	cabin_mesh.visible = true
	if spoiler_mesh != null:
		spoiler_mesh.visible = true
	if hood_mesh != null:
		hood_mesh.visible = true
	if bumper_mesh != null:
		bumper_mesh.visible = true
	if dent_left != null:
		dent_left.visible = true
	if dent_right != null:
		dent_right.visible = true
	if dent_front != null:
		dent_front.visible = true

func _shake_camera(amount: float) -> void:
	var rig := _get_camera_rig()
	if rig != null:
		rig.add_trauma(amount)

func _get_camera_rig() -> RallyCameraRig:
	if camera_rig == null:
		camera_rig = get_tree().get_first_node_in_group("camera_rig") as RallyCameraRig
	return camera_rig

## ── Procedural mesh deformation ───────────────────────────────────────────────
##
## Each panel is a BoxMesh primitive at first. On the first deformation it is
## converted to an ArrayMesh so individual vertices can be displaced. The
## original mesh resource is stored so the car can be fully repaired.

## Try to deform every panel; the radius check inside _deform_panel_at limits
## which ones actually get bent.
func _deform_panels_at(impact_world: Vector3, inward_world: Vector3, force_scale: float) -> void:
	var panels: Array[MeshInstance3D] = [body_mesh, hood_mesh, bumper_mesh, cabin_mesh]
	for panel in panels:
		_deform_panel_at(panel, impact_world, inward_world, force_scale)


## Convert panel to ArrayMesh on first use and displace vertices near the hit.
func _deform_panel_at(panel: MeshInstance3D, impact_world: Vector3, inward_world: Vector3, force_scale: float) -> void:
	if panel == null or not panel.visible or panel.mesh == null:
		return

	var am := _get_or_make_deformable(panel)
	if am == null or am.get_surface_count() == 0:
		return

	# Transform impact into the panel's own local space.
	var impact_local := panel.to_local(impact_world)
	var inward_local: Vector3
	if inward_world.length_squared() > 0.001:
		inward_local = (panel.global_transform.basis.inverse() * inward_world).normalized()
	else:
		inward_local = Vector3.ZERO

	var radius := 0.6
	var max_depth := minf(force_scale * 0.04, 0.12)

	var arrays := am.surface_get_arrays(0)
	if arrays.is_empty():
		return
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var modified := false

	for vi in verts.size():
		var dist := verts[vi].distance_to(impact_local)
		if dist < radius:
			var t := 1.0 - (dist / radius)
			t = t * t  # smooth, bell-shaped falloff
			verts[vi] += inward_local * max_depth * t
			modified = true

	if not modified:
		return

	# Store material before rebuilding (clear_surfaces wipes it).
	var surf_mat := am.surface_get_material(0)
	if surf_mat == null:
		surf_mat = panel.get_active_material(0)

	arrays[Mesh.ARRAY_VERTEX] = verts
	am.clear_surfaces()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	if surf_mat and panel.material_override == null:
		am.surface_set_material(0, surf_mat)


## Convert a primitive mesh to ArrayMesh, storing the original for later reset.
func _get_or_make_deformable(panel: MeshInstance3D) -> ArrayMesh:
	if panel.mesh is ArrayMesh:
		return panel.mesh as ArrayMesh

	# Remember the original so we can restore it on repair.
	if not _original_meshes.has(panel.name):
		_original_meshes[panel.name] = panel.mesh

	var orig := panel.mesh
	if orig == null:
		return null
	var am := ArrayMesh.new()
	for surf_idx in orig.get_surface_count():
		var arrays := orig.surface_get_arrays(surf_idx)
		if arrays.is_empty():
			continue
		am.add_surface_from_arrays(
			orig.surface_get_primitive_type(surf_idx),
			arrays
		)
		var surf_mat := orig.surface_get_material(surf_idx)
		if surf_mat:
			am.surface_set_material(surf_idx, surf_mat)

	panel.mesh = am
	return am


## Restore every panel to its original un-deformed mesh.
func _restore_deformed_meshes() -> void:
	for panel_name in _original_meshes:
		var mi := get_node_or_null(NodePath(panel_name)) as MeshInstance3D
		if mi == null:
			continue
		mi.mesh = _original_meshes[panel_name]

	_original_meshes.clear()
	_had_contact_this_frame = false

## ─────────────────────────────────────────────────────────────────────────────

## Move the start line. StageTimer uses this so the car always starts on the
## road when you edit the Path3D route.
func set_start_transform(start: Transform3D) -> void:
	start_transform = start
	reset_to_start()

## Put the car back at the start line and repair it.
func reset_to_start() -> void:
	global_transform = start_transform
	linear_velocity = Vector3.ZERO
	angular_velocity = Vector3.ZERO
	sleeping = false
	_repair_state()

## Debug shortcuts used by the F2/F4 overlay keys.
func debug_repair() -> void:
	respawn_at(global_transform)

func debug_wreck() -> void:
	_wreck(30.0)

## Repairs the car wherever it is. StageTimer uses this for checkpoint
## recovery, while R uses reset_to_start() to go all the way back to A.
func respawn_at(xform: Transform3D) -> void:
	global_transform = xform
	linear_velocity = Vector3.ZERO
	angular_velocity = Vector3.ZERO
	sleeping = false
	_repair_state()

func _repair_state() -> void:
	steer = 0.0
	steering = 0.0
	surface_grip = 1.0
	gear = 0
	health = max_health
	throttle_input = 0.0
	_shift_timer = 0.0
	_damage_timer = 0.0
	_tumbling = false
	_tumble_timer = 0.0
	_hit_flash = 0.0
	_wrecked = false
	_last_velocity = Vector3.ZERO
	_pull_direction = 1.0
	_misfire_timer = 0.0
	_misfire_cut = 0.0

	# Reset new feature state.
	nitro_charge = 1.0
	_nitro_active = false
	tire_wear = 0.0
	_driven_distance = 0.0
	_in_wind_zone = false
	_in_surface_zone = false
	_nitro_active_prev = false
	if _exhaust != null:
		_exhaust.emitting = false
	if _nitro_light != null:
		_nitro_light.light_energy = 0.0
	if _skid_manager != null:
		_skid_manager.clear_all()

	_drift_active = false
	_drift_score = 0.0
	_drift_multiplier = 1.0
	_drift_time = 0.0
	_was_airborne = false
	_mud_splatter = 0.0
	if _splatter_mat != null:
		_splatter_mat.albedo_color.a = 0.0

	# Put the car back together after a wreck: remove the loose parts,
	# show the bodywork again and refit every wheel.
	_clear_debris()
	_restore_meshes()
	_restore_deformed_meshes()
	_restore_wheels()

	if _fire != null:
		_fire.queue_free()
		_fire = null
	if _land_dust != null and is_instance_valid(_land_dust):
		_land_dust.emitting = false
	if _body_material != null:
		_body_material.emission_enabled = false
	if _smoke != null:
		_smoke.emitting = false
	if _oil != null:
		_oil.emitting = false

	_apply_grip()
	_update_body_color()

## ── New feature methods ────────────────────────────────────────────────────────

## Called by NitroCanister when collected.
func collect_nitro() -> void:
	nitro_charge = 1.0
	nitro_changed.emit(nitro_charge, false)

## Called by StageTimer or Weather system to reduce grip in wet conditions.
func apply_wet_factor(factor: float) -> void:
	var wet := clampf(factor, 0.0, 1.0)
	grip_tarmac = lerpf(_base_grip_tarmac, 0.6, wet)
	grip_gravel = lerpf(_base_grip_gravel, 0.45, wet)
	grip_mud = lerpf(_base_grip_mud, 0.35, wet)
	grip_grass = lerpf(_base_grip_grass, 0.55, wet)

## Called by WindZone when the car enters.
func enter_wind_zone(dir: Vector3, strength: float) -> void:
	_in_wind_zone = true
	_wind_dir = dir
	_wind_strength = strength

## Called by WindZone when the car exits.
func exit_wind_zone() -> void:
	_in_wind_zone = false

## Returns suspension compression (0=fully extended, 1=fully compressed) for
## wheel index i (0=FL, 1=FR, 2=RL, 3=RR).
func get_wheel_compression(i: int) -> float:
	if i < 0 or i >= wheels.size():
		return 0.0
	var w := wheels[i]
	var wheel_world_y := w.global_position.y
	var body_y := global_position.y
	var rel_y := wheel_world_y - body_y
	var rest_y := w.position.y
	var travel := maxf(w.suspension_travel, 0.05)
	return clampf((rest_y - rel_y + travel) / (travel * 2.0), 0.0, 1.0)

## Setup SkidMarkManager, dust particles per rear wheel, and damage OmniLight.
func _setup_wheel_effects() -> void:
	# Skid mark manager lives in the stage root so marks stay world-space.
	_skid_manager = SkidMarkManager.new()
	_skid_manager.name = "SkidMarkManager"
	var scene_root := get_tree().get_root().get_child(get_tree().get_root().get_child_count() - 1)
	scene_root.add_child.call_deferred(_skid_manager)

	# Dust particles for rear wheels.
	for i in 2:
		var dust := CPUParticles3D.new()
		dust.name = "DustWheel%d" % i
		dust.emitting = false
		dust.amount = 12
		dust.lifetime = 0.65
		dust.direction = Vector3(0, 1, 0)
		dust.spread = 55.0
		dust.gravity = Vector3(0, 1.2, 0)
		dust.initial_velocity_min = 0.8
		dust.initial_velocity_max = 2.5
		dust.scale_amount_min = 0.18
		dust.scale_amount_max = 0.55
		dust.color = Color(0.65, 0.52, 0.38, 0.7)
		dust.local_coords = false
		var dm := QuadMesh.new()
		dm.size = Vector2(0.3, 0.3)
		var dmat := StandardMaterial3D.new()
		dmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		dmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		dmat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		dmat.cull_mode = BaseMaterial3D.CULL_DISABLED
		dmat.vertex_color_use_as_albedo = true
		dm.material = dmat
		dust.mesh = dm
		dust.position = rear_wheels[i].position + Vector3(0, -0.2, 0)
		add_child(dust)
		_dust_particles.append(dust)

	# Damage OmniLight: starts invisible, brightens with damage.
	_damage_omni = OmniLight3D.new()
	_damage_omni.light_color = Color(1.0, 0.4, 0.1)
	_damage_omni.light_energy = 0.0
	_damage_omni.omni_range = 5.5
	_damage_omni.position = Vector3(0, 0.5, 0)
	add_child(_damage_omni)

	# Landing dust cloud: fired on hard landings after jumps.
	_land_dust = CPUParticles3D.new()
	_land_dust.name = "LandDust"
	_land_dust.emitting = false
	_land_dust.one_shot = true
	_land_dust.amount = 40
	_land_dust.lifetime = 1.1
	_land_dust.explosiveness = 0.9
	_land_dust.direction = Vector3(0, 1, 0)
	_land_dust.spread = 75.0
	_land_dust.gravity = Vector3(0, -4.0, 0)
	_land_dust.initial_velocity_min = 2.5
	_land_dust.initial_velocity_max = 7.0
	_land_dust.scale_amount_min = 0.4
	_land_dust.scale_amount_max = 1.4
	_land_dust.color = Color(0.65, 0.52, 0.38, 0.75)
	_land_dust.local_coords = false
	var ld_mesh := QuadMesh.new()
	ld_mesh.size = Vector2(0.5, 0.5)
	var ld_mat := StandardMaterial3D.new()
	ld_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ld_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ld_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	ld_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	ld_mat.vertex_color_use_as_albedo = true
	ld_mesh.material = ld_mat
	_land_dust.mesh = ld_mesh
	var ld_root := get_tree().get_root().get_child(get_tree().get_root().get_child_count() - 1)
	ld_root.add_child.call_deferred(_land_dust)

	# Mud splatter overlay: a translucent box over the car body that darkens on loose surfaces.
	var splatter_node := MeshInstance3D.new()
	splatter_node.name = "MudSplatter"
	var splatter_mesh := BoxMesh.new()
	splatter_mesh.size = Vector3(1.5, 1.05, 2.4)
	_splatter_mat = StandardMaterial3D.new()
	_splatter_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_splatter_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_splatter_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	_splatter_mat.albedo_color = Color(0.28, 0.18, 0.08, 0.0)
	_splatter_mat.roughness = 0.95
	_splatter_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	splatter_mesh.material = _splatter_mat
	splatter_node.mesh = splatter_mesh
	splatter_node.position = Vector3(0, 0.1, 0)
	add_child(splatter_node)

	# Exhaust puff at rear — fires on gear shift and nitro activation.
	_exhaust = CPUParticles3D.new()
	_exhaust.name = "ExhaustPuff"
	_exhaust.one_shot = true
	_exhaust.amount = 18
	_exhaust.lifetime = 0.45
	_exhaust.explosiveness = 0.75
	_exhaust.direction = Vector3(0, 0.25, -1)
	_exhaust.spread = 22.0
	_exhaust.initial_velocity_min = 2.0
	_exhaust.initial_velocity_max = 5.0
	_exhaust.scale_amount_min = 0.12
	_exhaust.scale_amount_max = 0.45
	_exhaust.color = Color(0.55, 0.55, 0.55, 0.5)
	var ex_mesh := QuadMesh.new()
	ex_mesh.size = Vector2(0.3, 0.3)
	var ex_mat := StandardMaterial3D.new()
	ex_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ex_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ex_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	ex_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	ex_mat.vertex_color_use_as_albedo = true
	ex_mesh.material = ex_mat
	_exhaust.mesh = ex_mesh
	_exhaust.position = Vector3(0, 0.3, 1.5)
	add_child(_exhaust)

	# Nitro glow light at the exhaust position.
	_nitro_light = OmniLight3D.new()
	_nitro_light.name = "NitroLight"
	_nitro_light.light_color = Color(0.2, 1.0, 0.4)
	_nitro_light.light_energy = 0.0
	_nitro_light.omni_range = 4.5
	_nitro_light.position = Vector3(0, 0.3, 1.5)
	add_child(_nitro_light)

func _update_skid_marks() -> void:
	if _skid_manager == null or _wrecked or frozen:
		return
	var lat_vel := linear_velocity.dot(global_transform.basis.x)
	var spd := linear_velocity.length()
	if absf(lat_vel) > 3.0 and spd > 4.0:
		var yaw := rad_to_deg(atan2(-global_transform.basis.z.x, -global_transform.basis.z.z))
		for i in wheels.size():
			var wpos := wheels[i].global_position + Vector3.DOWN * wheels[i].wheel_radius * 0.5
			_skid_manager.add_mark(wpos, i, yaw)
	else:
		_skid_manager.reset_last_positions()

func _update_dust_particles() -> void:
	if _dust_particles.is_empty():
		return
	var spd := linear_velocity.length()
	var on_loose := surface_grip < 0.9 and surface_grip != grip_air
	var emit := on_loose and spd > 3.5 and not frozen and not _wrecked
	for p in _dust_particles:
		if is_instance_valid(p):
			p.emitting = emit

## ── Feature: spinning wheel meshes ───────────────────────────────────────────

func _update_wheel_spin(delta: float) -> void:
	if _wrecked:
		return
	var fwd_speed := linear_velocity.dot(global_transform.basis.z)
	for wheel in wheels:
		var mesh_node := wheel.get_node_or_null("WheelMesh") as MeshInstance3D
		if mesh_node == null or not is_instance_valid(mesh_node):
			continue
		var radius := maxf(wheel.wheel_radius, 0.1)
		mesh_node.rotate_x(fwd_speed / radius * delta)

## ── Feature: drift scoring ────────────────────────────────────────────────────

func _update_drift_score(delta: float) -> void:
	if _wrecked or frozen:
		return
	var lat_vel := linear_velocity.dot(global_transform.basis.x)
	var spd := linear_velocity.length()
	if absf(lat_vel) > 4.5 and spd > 7.0:
		_drift_time += delta
		_drift_multiplier = 1.0 + minf(_drift_time * 0.5, 4.0)
		_drift_score += absf(lat_vel) * spd * delta * 0.01
		_drift_active = true
		drift_score_changed.emit(_drift_score, _drift_multiplier)
	else:
		_drift_time = maxf(_drift_time - delta * 2.0, 0.0)
		if _drift_active and _drift_time <= 0.0:
			_drift_active = false
			drift_score_changed.emit(_drift_score, 0.0)

## ── Feature: mud/dirt splatter ───────────────────────────────────────────────

func _update_mud_splatter(delta: float) -> void:
	var spd := linear_velocity.length()
	if surface_grip < 0.7 and surface_grip != grip_air and spd > 3.0 and not frozen:
		_mud_splatter = minf(_mud_splatter + delta * 0.08, 1.0)
	else:
		_mud_splatter = maxf(_mud_splatter - delta * 0.015, 0.0)
	if _splatter_mat != null:
		_splatter_mat.albedo_color.a = _mud_splatter * 0.65

## ── Feature: jump landing dust ───────────────────────────────────────────────

func _fire_landing_dust() -> void:
	if _land_dust == null or not is_instance_valid(_land_dust):
		return
	_land_dust.global_position = global_position + Vector3(0, -0.4, 0)
	_land_dust.restart()
	_land_dust.emitting = true

## ── Feature: car livery colour ───────────────────────────────────────────────

func _on_livery_settings_changed() -> void:
	if _body_material == null:
		return
	if GameSettings.car_livery_color.a > 0.1:
		_base_body_color = GameSettings.car_livery_color
	else:
		_base_body_color = _original_body_color
	_update_body_color()

## ── Feature: surface zone ────────────────────────────────────────────────────

func enter_surface_zone(zone: Area3D) -> void:
	_in_surface_zone = true
	_surface_zone_grip = float(zone.get("surface_grip") if zone.get("surface_grip") != null else 0.55)

func exit_surface_zone(_zone: Area3D) -> void:
	_in_surface_zone = false

## Apply car setup values from GameSettings (suspension, brakes, turbo).
func apply_car_setup() -> void:
	for wheel in wheels:
		wheel.suspension_stiffness = wheel.suspension_stiffness * GameSettings.suspension_stiffness
	brake_power = brake_power * GameSettings.brake_bias
	nitro_force = nitro_force * GameSettings.turbo_multiplier

## Apply permanent career upgrades from the Progression autoload. These sit on
## top of the CarProfile and the per-race Car Setup sliders.
func _apply_progression_upgrades() -> void:
	var progression := get_node_or_null("/root/Progression")
	if progression == null:
		return
	engine_power = engine_power * float(progression.call("engine_multiplier"))
	base_grip = base_grip * float(progression.call("grip_multiplier"))
	nitro_force = nitro_force * float(progression.call("nitro_multiplier"))
