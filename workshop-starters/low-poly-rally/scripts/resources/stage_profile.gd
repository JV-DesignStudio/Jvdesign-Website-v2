@tool
extends Resource
class_name StageProfile
## stage_profile.gd - one .tres that describes a whole stage.
##
## Assign it on a TrackBuilder. The builder copies the track, prop, gate and
## scenery settings from here, then applies the environment preset to the
## stage's WorldEnvironment, Sun and FillLight. Surface grip values are pushed
## to the player car at runtime.
##
## Leaving route empty keeps the Path3D curve that is stored in the scene, so
## you can drag points in 3D. Set route if you want the route itself to live in
## this resource.

enum EnvironmentPreset { DAY, DUSK, RAIN, FOG, NIGHT }

@export var display_name := "New Stage"
@export var route: Curve3D

@export_group("Track")
@export var road_width := 10.0
@export var sample_step := 2.0
@export var shoulder_width := 12.0
@export var ground_y := -0.05
@export var collision_thickness := 1.5
@export var collision_step := 3.0

@export_group("Colours")
@export var road_color := Color(0.28, 0.29, 0.31, 1)
@export var line_color := Color(0.92, 0.92, 0.88, 1)
@export var gravel_color := Color(0.47, 0.39, 0.28, 1)
@export var mud_color := Color(0.2, 0.15, 0.1, 1)
@export var shoulder_color := Color(0.2, 0.34, 0.16, 1)

@export_group("Layout")
@export var start_gate_offset := 20.0
@export var finish_inset := 2.0
@export var sector_fractions: Array = [0.28, 0.52, 0.78]
@export var checkpoint_fractions: Array = [0.15, 0.4, 0.65, 0.9]
@export var ramp_fractions: Array = [0.36, 0.7]
@export var gravel_fractions := Vector2(0.33, 0.42)
@export var mud_fractions := Vector2(0.58, 0.67)
## One road-width multiplier per Path3D point. Empty keeps constant width.
@export var point_width_scales: PackedFloat32Array = []

@export_group("Props")
@export var tree_count := 90
@export var rock_count := 45
@export var bush_count := 55
@export var tire_stack_count := 18
@export var barrel_count := 16
@export var hay_bale_count := 20
@export var fence_count := 24
@export var marker_posts_per_side := 30
@export var mountain_count := 9
@export var world_seed := 20261105
@export var prop_pack: PropPack

@export_group("Surface grip")
@export_range(0.0, 2.0, 0.05) var grip_tarmac := 1.0
@export_range(0.0, 2.0, 0.05) var grip_gravel := 0.75
@export_range(0.0, 2.0, 0.05) var grip_mud := 0.55
@export_range(0.0, 2.0, 0.05) var grip_grass := 0.85
@export_range(0.0, 2.0, 0.05) var grip_air := 0.6

@export_group("Environment")
@export_enum("Day", "Dusk", "Rain", "Fog", "Night") var environment_preset: int = EnvironmentPreset.DAY
## Tick this to use the colour fields below instead of the preset palette.
@export var override_colors := false
@export var sky_top_color := Color(0.16, 0.3, 0.5, 1)
@export var sky_horizon_color := Color(0.7, 0.78, 0.84, 1)
@export var ground_horizon_color := Color(0.6, 0.62, 0.58, 1)
@export var ground_bottom_color := Color(0.16, 0.2, 0.16, 1)
@export var sun_rotation := Vector3(-52, -32, 0)
@export var sun_color := Color(1, 0.95, 0.86, 1)
@export var sun_energy := 1.15
@export var ambient_color := Color(0.76, 0.8, 0.86, 1)
@export var ambient_energy := 0.9
@export var fill_color := Color(0.65, 0.75, 0.9, 1)
@export var fill_energy := 0.35
@export var fog_enabled := false
@export var fog_color := Color(0.68, 0.74, 0.8, 1)
@export var fog_energy := 0.8
@export var fog_density := 0.003

@export_group("Race")
## Turn on the mid-stage dry-to-wet weather transition plus rain particles.
@export var weather_enabled := false
@export var weather_start_time := 35.0
@export var weather_transition_time := 12.0
## Show a ghost replay of the best run.
@export var ghost_enabled := true

@export_group("Surface hazards")
@export var ice_fractions := Vector2(0.0, 0.0)
@export var ice_color := Color(0.75, 0.88, 0.95, 1)
@export var water_fractions := Vector2(0.0, 0.0)
@export var water_color := Color(0.2, 0.42, 0.65, 1)

@export_group("Shortcut")
@export var shortcut_enabled := false
@export_range(0.0, 1.0, 0.01) var shortcut_start_fraction := 0.25
@export_range(0.0, 1.0, 0.01) var shortcut_end_fraction := 0.4
@export var shortcut_width := 5.0
@export var shortcut_color := Color(0.35, 0.28, 0.2, 1)

## Copy the track, scenery and gate settings onto a TrackBuilder.
func apply_to_builder(builder: Node) -> void:
	if builder == null:
		return

	if route != null and builder.get("track_path") != null:
		var path := builder.get("track_path") as Path3D
		if path != null:
			path.curve = route

	for property in [
		"road_width", "sample_step", "shoulder_width", "ground_y",
		"collision_thickness", "collision_step",
		"road_color", "line_color", "gravel_color", "mud_color", "shoulder_color",
		"start_gate_offset", "finish_inset",
		"sector_fractions", "checkpoint_fractions", "ramp_fractions",
		"gravel_fractions", "mud_fractions", "point_width_scales",
		"ice_fractions", "ice_color", "water_fractions", "water_color",
		"shortcut_enabled", "shortcut_start_fraction",
		"shortcut_end_fraction", "shortcut_width", "shortcut_color",
		"tree_count", "rock_count", "bush_count", "tire_stack_count",
		"barrel_count", "hay_bale_count", "fence_count",
		"marker_posts_per_side", "mountain_count", "world_seed", "prop_pack",
	]:
		if builder.get(property) != null or property == "prop_pack":
			builder.set(property, get(property))

## Push per-stage surface grip onto the car.
func apply_surface(car: Node) -> void:
	if car == null:
		return
	if car.has_method("apply_surface_grips"):
		car.apply_surface_grips(grip_tarmac, grip_gravel, grip_mud, grip_grass, grip_air)

## Push the race rules (weather, ghost) onto the stage's StageTimer.
func apply_race(timer: Node) -> void:
	if timer == null:
		return
	timer.set("weather_enabled", weather_enabled)
	timer.set("weather_start_time", weather_start_time)
	timer.set("weather_transition_time", weather_transition_time)
	timer.set("ghost_enabled", ghost_enabled)

## Apply this profile's sky, sun and fog to the stage's environment nodes.
func apply_environment(root: Node) -> void:
	var world_env := root.get_node_or_null("WorldEnvironment") as WorldEnvironment
	var sun := root.get_node_or_null("Sun") as DirectionalLight3D
	var fill := root.get_node_or_null("FillLight") as DirectionalLight3D
	if world_env != null and world_env.environment != null:
		apply_to_environment(world_env.environment, sun, fill)

func apply_to_environment(env: Environment, sun: DirectionalLight3D, fill: DirectionalLight3D) -> void:
	var data := _preset_data(environment_preset)

	var top: Color = sky_top_color if override_colors else data["sky_top"]
	var horizon: Color = sky_horizon_color if override_colors else data["sky_horizon"]
	var ground_horizon: Color = ground_horizon_color if override_colors else data["ground_horizon"]
	var ground_bottom: Color = ground_bottom_color if override_colors else data["ground_bottom"]
	var used_sun: Color = sun_color if override_colors else data["sun_color"]
	var used_sun_energy: float = sun_energy if override_colors else data["sun_energy"]
	var used_sun_rotation: Vector3 = sun_rotation if override_colors else data["sun_rotation"]
	var used_ambient: Color = ambient_color if override_colors else data["ambient_color"]
	var used_ambient_energy: float = ambient_energy if override_colors else data["ambient_energy"]
	var used_fill: Color = fill_color if override_colors else data["fill_color"]
	var used_fill_energy: float = fill_energy if override_colors else data["fill_energy"]
	var used_fog: bool = fog_enabled if override_colors else data["fog_enabled"]
	var used_fog_color: Color = fog_color if override_colors else data["fog_color"]
	var used_fog_energy: float = fog_energy if override_colors else float(data["fog_energy"])
	var used_fog_density: float = fog_density if override_colors else data["fog_density"]

	if env.sky != null and env.sky.sky_material is ProceduralSkyMaterial:
		var sky_mat := env.sky.sky_material as ProceduralSkyMaterial
		sky_mat.sky_top_color = top
		sky_mat.sky_horizon_color = horizon
		sky_mat.ground_horizon_color = ground_horizon
		sky_mat.ground_bottom_color = ground_bottom

	env.ambient_light_color = used_ambient
	env.ambient_light_energy = used_ambient_energy
	env.fog_enabled = used_fog
	env.fog_light_color = used_fog_color
	env.fog_light_energy = used_fog_energy
	env.fog_density = used_fog_density

	if sun != null:
		sun.rotation_degrees = used_sun_rotation
		sun.light_color = used_sun
		sun.light_energy = used_sun_energy
	if fill != null:
		fill.light_color = used_fill
		fill.light_energy = used_fill_energy

func _preset_data(preset: int) -> Dictionary:
	match preset:
		EnvironmentPreset.DUSK:
			return {
				"sky_top": Color(0.16, 0.1, 0.22, 1),
				"sky_horizon": Color(0.85, 0.45, 0.28, 1),
				"ground_horizon": Color(0.5, 0.32, 0.24, 1),
				"ground_bottom": Color(0.12, 0.09, 0.1, 1),
				"sun_color": Color(1.0, 0.62, 0.36, 1),
				"sun_energy": 0.95,
				"sun_rotation": Vector3(-24, -42, 0),
				"ambient_color": Color(0.5, 0.43, 0.52, 1),
				"ambient_energy": 0.55,
				"fill_color": Color(0.4, 0.45, 0.65, 1),
				"fill_energy": 0.28,
				"fog_enabled": true,
				"fog_color": Color(0.55, 0.36, 0.3, 1),
				"fog_energy": 0.7,
				"fog_density": 0.006,
			}
		EnvironmentPreset.RAIN:
			return {
				"sky_top": Color(0.2, 0.25, 0.3, 1),
				"sky_horizon": Color(0.55, 0.6, 0.65, 1),
				"ground_horizon": Color(0.36, 0.38, 0.36, 1),
				"ground_bottom": Color(0.14, 0.16, 0.15, 1),
				"sun_color": Color(0.72, 0.78, 0.88, 1),
				"sun_energy": 0.55,
				"sun_rotation": Vector3(-65, -20, 0),
				"ambient_color": Color(0.58, 0.63, 0.68, 1),
				"ambient_energy": 0.75,
				"fill_color": Color(0.5, 0.55, 0.62, 1),
				"fill_energy": 0.3,
				"fog_enabled": true,
				"fog_color": Color(0.6, 0.65, 0.7, 1),
				"fog_energy": 0.8,
				"fog_density": 0.012,
			}
		EnvironmentPreset.FOG:
			return {
				"sky_top": Color(0.45, 0.5, 0.55, 1),
				"sky_horizon": Color(0.75, 0.78, 0.8, 1),
				"ground_horizon": Color(0.7, 0.72, 0.7, 1),
				"ground_bottom": Color(0.35, 0.37, 0.35, 1),
				"sun_color": Color(0.9, 0.9, 0.86, 1),
				"sun_energy": 0.8,
				"sun_rotation": Vector3(-45, -30, 0),
				"ambient_color": Color(0.78, 0.8, 0.82, 1),
				"ambient_energy": 1.0,
				"fill_color": Color(0.7, 0.72, 0.75, 1),
				"fill_energy": 0.35,
				"fog_enabled": true,
				"fog_color": Color(0.8, 0.82, 0.85, 1),
				"fog_energy": 0.9,
				"fog_density": 0.02,
			}
		EnvironmentPreset.NIGHT:
			return {
				"sky_top": Color(0.02, 0.03, 0.08, 1),
				"sky_horizon": Color(0.08, 0.12, 0.2, 1),
				"ground_horizon": Color(0.06, 0.08, 0.1, 1),
				"ground_bottom": Color(0.02, 0.03, 0.03, 1),
				"sun_color": Color(0.55, 0.65, 0.9, 1),
				"sun_energy": 0.35,
				"sun_rotation": Vector3(-55, -35, 0),
				"ambient_color": Color(0.2, 0.25, 0.38, 1),
				"ambient_energy": 0.35,
				"fill_color": Color(0.25, 0.3, 0.5, 1),
				"fill_energy": 0.2,
				"fog_enabled": true,
				"fog_color": Color(0.05, 0.07, 0.12, 1),
				"fog_energy": 0.5,
				"fog_density": 0.009,
			}
		_:
			return {
				"sky_top": Color(0.16, 0.3, 0.5, 1),
				"sky_horizon": Color(0.7, 0.78, 0.84, 1),
				"ground_horizon": Color(0.6, 0.62, 0.58, 1),
				"ground_bottom": Color(0.16, 0.2, 0.16, 1),
				"sun_color": Color(1, 0.95, 0.86, 1),
				"sun_energy": 1.15,
				"sun_rotation": Vector3(-52, -32, 0),
				"ambient_color": Color(0.76, 0.8, 0.86, 1),
				"ambient_energy": 0.9,
				"fill_color": Color(0.65, 0.75, 0.9, 1),
				"fill_energy": 0.35,
				"fog_enabled": false,
				"fog_color": Color(0.68, 0.74, 0.8, 1),
				"fog_energy": 0.8,
				"fog_density": 0.003,
			}
