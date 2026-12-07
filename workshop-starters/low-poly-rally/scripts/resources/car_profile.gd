extends Resource
class_name CarProfile
## car_profile.gd - every tuning value for one car, stored as a .tres.
##
## Assign this on the Car node. Duplicate car_default.tres to make a faster,
## heavier, grippier or more fragile car without editing car.gd. Values left at
## their defaults match the greybox rally car.

@export_group("Engine")
@export var engine_power := 4200.0
@export var brake_power := 600.0
@export var reverse_power := 2500.0
@export var reverse_top_speed_kmh := 35.0
@export var handbrake_power := 600.0
@export var max_steer := 0.55
@export var steer_speed := 4.0
@export var top_speed_kmh := 150.0
@export var engine_brake := 300.0

@export_group("Grip")
@export var base_grip := 3.0
@export var handbrake_grip := 1.2
@export var downforce := 1.5

@export_group("Gearbox")
@export var gear_count := 5
@export var gear_speeds_kmh: Array[float] = [20.0, 45.0, 75.0, 105.0, 140.0]
@export var shift_time := 0.12
@export var shift_power := 0.35

@export_group("Damage")
@export var max_health := 100.0
@export var damage_per_mps := 1.5
@export var damage_cooldown := 0.35
@export var wheel_loss_health := 45.0
@export var wreck_impact_speed := 30.0

@export_group("Deep damage")
@export var steering_pull_health := 55.0
@export var steering_pull_strength := 0.12
@export var misfire_health := 35.0
@export var misfire_interval_min := 0.6
@export var misfire_interval_max := 2.0
@export var oil_leak_health := 65.0
@export var light_break_health := 50.0

@export_group("Ragdoll wreck")
@export var crash_tumble_speed := 16.0
@export var tumble_time := 5.0
@export var tumble_grip := 0.35
@export var break_into_debris := true
@export var debris_force := 5.0
@export var debris_lifetime := 20.0

@export_group("Assists")
## 1.0 is normal steering. Lower values make the car calmer.
@export var steering_sensitivity := 1.0
## 0 = raw rally, 1 = strong traction control on loose surfaces.
@export_range(0.0, 1.0, 0.05) var traction_assist := 0.0
## 0 = raw brakes, 1 = softer brakes for easier trail braking.
@export_range(0.0, 1.0, 0.05) var abs_assist := 0.0

@export_group("Livery")
@export var body_color := Color(0.95, 0.32, 0.08, 1)
@export var cabin_color := Color(0.08, 0.12, 0.2, 1)
@export var wheel_color := Color(0.05, 0.05, 0.06, 1)
## Optional texture for the body material, e.g. a sponsor livery.
@export var body_texture: Texture2D
@export_range(0.2, 0.6, 0.01) var wheel_radius := 0.35
@export_range(0.1, 0.6, 0.01) var wheel_width := 0.26

@export_group("Audio")
@export var audio_profile: AudioProfile
