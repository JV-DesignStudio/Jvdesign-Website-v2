@tool
class_name TrackBuilder
extends Node3D

## Emitted after the generated gates, ramps and scenery are rebuilt. Runtime
## listeners (such as StageTimer) use it to re-bind to the fresh gate nodes.
signal rebuilt
## track_builder.gd - builds an editable curved rally stage from a Path3D.
##
## WHY BUILD A TRACK IN CODE?
## --------------------------
## A curved road is hard to place by hand as dozens of boxes. Instead we
## describe the route with a few Path3D points, let Curve3D smooth them, then
## build:
##   - a road ribbon and its collision,
##   - grass shoulders that follow hills down to the flat ground,
##   - white edge lines,
##   - gravel and mud patches,
##   - start, sector and finish gates,
##   - jump ramps,
##   - trees, rocks, fences, bales, marker posts and mountains.
##
## EDITING A STAGE
## ---------------
## This script is a @tool script, so it also builds a preview inside the
## editor. Open rally_stage_2.tscn or rally_stage_3.tscn, select TrackPath,
## then drag its points in the 3D view. Raise a point's Y value to make a
## hill. The road, gates, ramps and scenery rebuild as you edit.
##
## The generated preview nodes are NOT saved in the scene. Add your own props
## under the "Decorations" node if you want them saved with the map.
##
## The same curve is also used by StageTimer to measure progress around corners.

const PINE_TREE := preload("res://scenes/props/pine_tree.tscn")
const ROCK := preload("res://scenes/props/rock.tscn")
const BUSH := preload("res://scenes/props/bush.tscn")
const TIRE_STACK := preload("res://scenes/props/tire_stack.tscn")
const BARREL := preload("res://scenes/props/barrel.tscn")
const HAY_BALE := preload("res://scenes/props/hay_bale.tscn")
const FENCE := preload("res://scenes/props/fence.tscn")
const MARKER_POST := preload("res://scenes/props/marker_post.tscn")
const MOUNTAIN := preload("res://scenes/props/mountain.tscn")
const RAMP := preload("res://scenes/props/ramp.tscn")
const RAGDOLL := preload("res://scenes/ragdoll.tscn")

## The grass top is at -0.05 because the ground box is centred at -0.15.
const DEFAULT_GROUND_Y := -0.05

@export_group("Stage profile")
## Optional StageProfile resource. When assigned, it drives every setting on
## this builder plus the stage sky, sun, fog and surface grip.
@export var stage_profile: StageProfile:
	set(value):
		stage_profile = value
		if value != null and is_inside_tree():
			_apply_stage_profile()
		_on_edit_property_changed()
## Optional PropPack resource. Leave empty to use the built-in greybox props.
@export var prop_pack: PropPack:
	set(value):
		prop_pack = value
		_on_edit_property_changed()
## Copies the current profile values into this builder and clears stage_profile,
## so you can keep editing inline without the profile overwriting you.
@export var detach_stage_profile_now := false:
	set(value):
		detach_stage_profile_now = false
		if value and Engine.is_editor_hint() and is_inside_tree() and stage_profile != null:
			_apply_stage_profile()
			stage_profile = null
			_fit_ground_to_route()
			_rebuild()
			_refresh_warnings()

@export_group("Track")
@export var track_path: Path3D:
	set(value):
		track_path = value
		_on_edit_property_changed()
@export_range(4.0, 30.0, 0.5) var road_width := 10.0:
	set(value):
		road_width = value
		_on_edit_property_changed()
@export_range(0.5, 10.0, 0.5) var sample_step := 2.0:
	set(value):
		sample_step = value
		_on_edit_property_changed()
## Grass strips on each side of the road. They slope from the road height
## down to ground_y, so raised track points look like proper hills.
@export_range(0.0, 40.0, 0.5) var shoulder_width := 12.0:
	set(value):
		shoulder_width = value
		_on_edit_property_changed()
@export var ground_y := DEFAULT_GROUND_Y:
	set(value):
		ground_y = value
		_on_edit_property_changed()
## The road collision is built as solid boxes under the surface so fast cars
## cannot fall through thin hills. This is how deep those boxes are.
@export var collision_thickness := 1.5:
	set(value):
		collision_thickness = value
		_on_edit_property_changed()
## How often a collision box is placed along the track. Bigger = fewer shapes.
@export var collision_step := 3.0:
	set(value):
		collision_step = value
		_on_edit_property_changed()
## Per-point road width multipliers. One value per Path3D point: 1.0 is the
## normal road_width, 0.7 makes a pinch point, 1.4 makes a wide hairpin.
## Leave the array empty for a constant-width road.
@export var point_width_scales: PackedFloat32Array = []:
	set(value):
		point_width_scales = value
		_on_edit_property_changed()
## Per-point road banking in degrees (positive = left edge raised into the bend).
## One entry per Path3D point. Leave empty to use camber_angle for the whole track.
@export var point_cambers: PackedFloat32Array = []:
	set(value):
		point_cambers = value
		_on_edit_property_changed()
## Global road banking angle applied when point_cambers is empty.
@export_range(-25.0, 25.0, 0.5) var camber_angle := 0.0:
	set(value):
		camber_angle = value
		_on_edit_property_changed()

@export_group("Editor")
## Build a live preview while the scene is open in the Godot editor.
@export var build_in_editor := true
## Rebuild automatically whenever you change a property below. This is the
## easiest way to design a stage: drag a value and watch the road update.
@export var auto_rebuild := true
## Keep the Path3D curves smooth while you drag points. Turn this off if you
## want to shape the Bezier handles by hand.
@export var auto_smooth_handles := true
## Quick starting shapes. Pick a preset, then drag the points to make it yours.
@export_enum("Keep current", "Sprint 2.1 km", "Hill loop 1.6 km", "Straight test", "Coastal Loop", "Alpine Pass", "Desert Dash") var route_preset := 0:
	set(value):
		route_preset = value
		if value > 0 and Engine.is_editor_hint() and is_inside_tree():
			_apply_route_preset(value)
## Tick this to scale the whole route outwards from its first point. It is a
## fast way to lengthen a stage without moving every point by hand.
@export_range(0.5, 2.0, 0.05) var stretch_factor := 1.1
@export var stretch_route_now := false:
	set(value):
		stretch_route_now = false
		if value and Engine.is_editor_hint() and is_inside_tree():
			_stretch_route()

@export_group("Route editing")
@export var insert_after_index := 0
@export var insert_point_now := false:
	set(value):
		insert_point_now = false
		if value and Engine.is_editor_hint() and is_inside_tree():
			insert_point_after(insert_after_index)
@export var remove_point_index := 0
@export var remove_point_now := false:
	set(value):
		remove_point_now = false
		if value and Engine.is_editor_hint() and is_inside_tree():
			remove_point(remove_point_index)
@export var flatten_route_now := false:
	set(value):
		flatten_route_now = false
		if value and Engine.is_editor_hint() and is_inside_tree():
			flatten_route()
@export var add_checkpoint_fraction := 0.5
@export var add_checkpoint_now := false:
	set(value):
		add_checkpoint_now = false
		if value and Engine.is_editor_hint() and is_inside_tree():
			add_checkpoint(add_checkpoint_fraction)
@export var json_path := "res://route_export.json"
@export var export_route_now := false:
	set(value):
		export_route_now = false
		if value and Engine.is_editor_hint() and is_inside_tree():
			export_route(json_path)
@export var import_route_now := false:
	set(value):
		import_route_now = false
		if value and Engine.is_editor_hint() and is_inside_tree():
			import_route(json_path)

## Tick this in the inspector to rebuild after changing a property.
@export var rebuild_now := false:
	set(value):
		rebuild_now = false
		if value and Engine.is_editor_hint() and is_inside_tree():
			_rebuild()

@export_group("Colours")
@export var road_color := Color(0.28, 0.29, 0.31, 1):
	set(value):
		road_color = value
		_on_edit_property_changed()
@export var line_color := Color(0.92, 0.92, 0.88, 1):
	set(value):
		line_color = value
		_on_edit_property_changed()
@export var gravel_color := Color(0.47, 0.39, 0.28, 1):
	set(value):
		gravel_color = value
		_on_edit_property_changed()
@export var mud_color := Color(0.2, 0.15, 0.1, 1):
	set(value):
		mud_color = value
		_on_edit_property_changed()
@export var shoulder_color := Color(0.2, 0.34, 0.16, 1):
	set(value):
		shoulder_color = value
		_on_edit_property_changed()

@export_group("Layout")
@export var start_gate_offset := 20.0:
	set(value):
		start_gate_offset = value
		_on_edit_property_changed()
@export var finish_inset := 2.0:
	set(value):
		finish_inset = value
		_on_edit_property_changed()
## Fractions of the track length where the yellow sector gates appear.
@export var sector_fractions: Array = [0.28, 0.52, 0.78]:
	set(value):
		sector_fractions = value
		_on_edit_property_changed()
## Extra checkpoint flags. These do not take a split time; they are recovery
## points for the car after a wreck. Add or remove fractions here.
@export var checkpoint_fractions: Array = [0.15, 0.4, 0.65, 0.9]:
	set(value):
		checkpoint_fractions = value
		_on_edit_property_changed()
## Fractions of the track length where the jump ramps appear.
@export var ramp_fractions: Array = [0.36, 0.7]:
	set(value):
		ramp_fractions = value
		_on_edit_property_changed()
## Start and end fractions for the gravel and mud patches.
@export var gravel_fractions := Vector2(0.33, 0.42):
	set(value):
		gravel_fractions = value
		_on_edit_property_changed()
@export var mud_fractions := Vector2(0.58, 0.67):
	set(value):
		mud_fractions = value
		_on_edit_property_changed()
## Ice and water surface strips (Feature 11).
@export var ice_fractions := Vector2(0.0, 0.0):
	set(value):
		ice_fractions = value
		_on_edit_property_changed()
@export var ice_color := Color(0.75, 0.88, 0.95, 1):
	set(value):
		ice_color = value
		_on_edit_property_changed()
@export var water_fractions := Vector2(0.0, 0.0):
	set(value):
		water_fractions = value
		_on_edit_property_changed()
@export var water_color := Color(0.2, 0.42, 0.65, 1):
	set(value):
		water_color = value
		_on_edit_property_changed()
## Shortcut dirt path that bypasses a section of track (Feature 5).
@export var shortcut_enabled := false:
	set(value):
		shortcut_enabled = value
		_on_edit_property_changed()
@export_range(0.0, 1.0, 0.01) var shortcut_start_fraction := 0.25:
	set(value):
		shortcut_start_fraction = value
		_on_edit_property_changed()
@export_range(0.0, 1.0, 0.01) var shortcut_end_fraction := 0.4:
	set(value):
		shortcut_end_fraction = value
		_on_edit_property_changed()
@export var shortcut_width := 5.0:
	set(value):
		shortcut_width = value
		_on_edit_property_changed()
@export var shortcut_color := Color(0.35, 0.28, 0.2, 1):
	set(value):
		shortcut_color = value
		_on_edit_property_changed()

@export_group("Guard Rails")
@export var guard_rails_enabled := false:
	set(value):
		guard_rails_enabled = value
		_on_edit_property_changed()
@export_range(0.1, 2.0, 0.1) var guard_rail_height := 0.5:
	set(value):
		guard_rail_height = value
		_on_edit_property_changed()
@export_range(0.05, 0.5, 0.05) var guard_rail_width := 0.18:
	set(value):
		guard_rail_width = value
		_on_edit_property_changed()
@export var guard_rail_color := Color(0.72, 0.72, 0.72, 1):
	set(value):
		guard_rail_color = value
		_on_edit_property_changed()

@export_group("Props")
@export var tree_count := 90:
	set(value):
		tree_count = value
		_on_edit_property_changed()
@export var rock_count := 45:
	set(value):
		rock_count = value
		_on_edit_property_changed()
@export var bush_count := 55:
	set(value):
		bush_count = value
		_on_edit_property_changed()
@export var tire_stack_count := 18:
	set(value):
		tire_stack_count = value
		_on_edit_property_changed()
@export var barrel_count := 16:
	set(value):
		barrel_count = value
		_on_edit_property_changed()
@export var hay_bale_count := 20:
	set(value):
		hay_bale_count = value
		_on_edit_property_changed()
@export var fence_count := 24:
	set(value):
		fence_count = value
		_on_edit_property_changed()
@export var marker_posts_per_side := 30:
	set(value):
		marker_posts_per_side = value
		_on_edit_property_changed()
@export var mountain_count := 9:
	set(value):
		mountain_count = value
		_on_edit_property_changed()

@export_group("Stage Metadata")
## Display name shown in the main menu and campaign screen.
@export var stage_display_name := "":
	set(value):
		stage_display_name = value
		_on_edit_property_changed()
## Target completion time in seconds (shown as par time in the UI).
@export_range(0.0, 600.0, 1.0) var par_time_seconds := 0.0:
	set(value):
		par_time_seconds = value
		_on_edit_property_changed()
## Short description shown in the stage select screen.
@export_multiline var stage_description := "":
	set(value):
		stage_description = value
		_on_edit_property_changed()

## Generated route used when the Path3D is empty. New stages can leave their
## Path3D blank and pick a built-in layout here instead.
@export_enum("Default", "Sprint", "Hill Loop", "Straight", "Coastal Loop", "Alpine Pass", "Desert Dash") var builtin_route := 0

@export_group("Random layout")
@export var world_seed := 20261105:
	set(value):
		world_seed = value
		_on_edit_property_changed()

var _curve: Curve3D
var _length := 0.0
var _rng := RandomNumberGenerator.new()
var _generated: Node3D
var _connected_curve: Curve3D
var _rebuild_queued := false
var _width_offsets: PackedFloat32Array = []
var _width_values: PackedFloat32Array = []
var _camber_offsets: PackedFloat32Array = []
var _camber_values: PackedFloat32Array = []
var _applying_profile := false

func _ready() -> void:
	_setup_track_path()
	add_to_group("track_builder")
	_apply_stage_profile()

	if Engine.is_editor_hint():
		if build_in_editor:
			_rebuild()
		return

	# Random stage: if a seed was stored by the main menu, scramble this stage.
	if GameSettings.random_stage_seed != 0:
		world_seed = GameSettings.random_stage_seed
		GameSettings.random_stage_seed = 0
		if track_path != null and track_path.curve != null:
			var rng_route := RandomNumberGenerator.new()
			rng_route.seed = world_seed
			var count := track_path.curve.get_point_count()
			for i in range(1, count - 1):
				var pos := track_path.curve.get_point_position(i)
				pos.x += rng_route.randf_range(-18.0, 18.0)
				pos.z += rng_route.randf_range(-12.0, 12.0)
				pos.y += rng_route.randf_range(-1.5, 4.0)
				track_path.curve.set_point_position(i, pos)

	_rebuild()

func _setup_track_path() -> void:
	if track_path == null:
		track_path = get_node_or_null("TrackPath") as Path3D
	if track_path != null:
		track_path.add_to_group("track_path")

## Copy the StageProfile onto this builder, the stage environment and the car.
func _apply_stage_profile() -> void:
	if stage_profile == null or _applying_profile:
		return
	_setup_track_path()
	_applying_profile = true
	stage_profile.apply_to_builder(self)
	_applying_profile = false

	stage_profile.apply_environment(get_parent())
	if not Engine.is_editor_hint():
		var player := get_tree().get_first_node_in_group("player_car")
		stage_profile.apply_surface(player)
		stage_profile.apply_race(get_parent().get_node_or_null("StageTimer"))

## Use the curve authored in the editor. If the Path3D has no points yet,
## create the default route so the stage still works out of the box.
func _get_curve() -> Curve3D:
	if track_path != null and track_path.curve != null and track_path.curve.point_count >= 2:
		if auto_smooth_handles:
			_smooth_existing_curve(track_path.curve)
		return track_path.curve

	if builtin_route > 0:
		var preset := _preset_curve(builtin_route)
		if track_path != null:
			track_path.curve = preset
		return preset

	var c := _make_curve()
	if track_path != null:
		track_path.curve = c
	return c

## Public: the length of the route this builder will use, without needing the
## scene to be inside the tree. StageCatalog uses this for menus and medals.
func get_generated_curve_length() -> float:
	if track_path != null and track_path.curve != null and track_path.curve.point_count >= 2:
		return track_path.curve.get_baked_length()
	if builtin_route > 0:
		return _preset_curve(builtin_route).get_baked_length()
	return _make_curve().get_baked_length()

## Rebuild the Bezier handles from the point positions. You only need to drag
## the points while editing; the handles follow automatically, so corners stay
## smooth and the road never kinks.
func _smooth_existing_curve(c: Curve3D) -> void:
	var count := c.point_count
	if count < 2:
		return

	for i in count:
		var p := c.get_point_position(i)
		var prev := c.get_point_position(maxi(i - 1, 0))
		var next := c.get_point_position(mini(i + 1, count - 1))

		var tangent := next - prev
		if tangent.length_squared() < 0.0001:
			tangent = Vector3.FORWARD
		tangent = tangent.normalized()

		var in_handle := Vector3.ZERO
		var out_handle := Vector3.ZERO
		if i > 0:
			in_handle = -tangent * (p.distance_to(prev) / 3.0)
		if i < count - 1:
			out_handle = tangent * (p.distance_to(next) / 3.0)

		if c.get_point_in(i).distance_to(in_handle) > 0.001:
			c.set_point_in(i, in_handle)
		if c.get_point_out(i).distance_to(out_handle) > 0.001:
			c.set_point_out(i, out_handle)

## Apply one of the ready-made route shapes. This is editable-map sugar:
## pick a preset, then drag the points to make it your own stage.
func _apply_route_preset(value: int) -> void:
	_setup_track_path()
	if track_path == null:
		route_preset = 0
		return

	track_path.curve = _preset_curve(value)
	point_width_scales = PackedFloat32Array()
	route_preset = 0
	_fit_ground_to_route()
	_rebuild()

func _preset_curve(value: int) -> Curve3D:
	var c := Curve3D.new()
	var points: Array = []
	match value:
		1:
			# The long sprint from rally_stage.tscn.
			points = [
				Vector3(0, 0, 60), Vector3(0, 0, -40),
				Vector3(10, 1, -150), Vector3(45, 3, -260),
				Vector3(110, 5, -360), Vector3(210, 7, -440),
				Vector3(330, 6, -490), Vector3(460, 4, -480),
				Vector3(570, 2, -420), Vector3(650, 0, -320),
				Vector3(690, 0, -190), Vector3(680, 2, -60),
				Vector3(620, 4, 50), Vector3(510, 6, 130),
				Vector3(380, 5, 170), Vector3(250, 3, 160),
				Vector3(140, 1, 110), Vector3(60, 0, 40),
			]
		2:
			# A wide flowing hill loop.
			points = [
				Vector3(0, 0, 51.2), Vector3(0, 0, -128),
				Vector3(25.6, 3, -256), Vector3(102.4, 6, -358.4),
				Vector3(204.8, 8, -422.4), Vector3(307.2, 8, -422.4),
				Vector3(384, 6, -358.4), Vector3(422.4, 3, -256),
				Vector3(422.4, 0, -128), Vector3(396.8, 0, 0),
				Vector3(332.8, 1, 102.4), Vector3(243.2, 2, 166.4),
				Vector3(140.8, 3, 179.2), Vector3(64, 2, 128),
				Vector3(51.2, 0, 70.4),
			]
		3:
			# A flat straight road for testing top speed and damage.
			points = [Vector3(0, 0, 60), Vector3(0, 0, -540)]
		4:
			# Coastal Loop: long sweepers around a headland.
			points = [
				Vector3(0, 0, 60), Vector3(0, 0, -80),
				Vector3(30, 1, -200), Vector3(110, 2, -300),
				Vector3(230, 3, -360), Vector3(360, 3, -380),
				Vector3(480, 2, -340), Vector3(570, 1, -250),
				Vector3(620, 0, -130), Vector3(640, 0, 0),
				Vector3(700, 1, 110), Vector3(690, 2, 230),
				Vector3(610, 3, 320), Vector3(490, 3, 360),
				Vector3(360, 2, 350), Vector3(250, 1, 290),
				Vector3(160, 0, 190), Vector3(80, 0, 110),
			]
		5:
			# Alpine Pass: climbs into hairpins and drops back down.
			points = [
				Vector3(0, 0, 60), Vector3(0, 2, -40),
				Vector3(40, 6, -120), Vector3(120, 10, -150),
				Vector3(180, 12, -200), Vector3(150, 14, -280),
				Vector3(60, 15, -300), Vector3(20, 16, -360),
				Vector3(60, 18, -430), Vector3(150, 20, -450),
				Vector3(240, 21, -420), Vector3(300, 20, -340),
				Vector3(350, 18, -250), Vector3(430, 16, -200),
				Vector3(520, 14, -230), Vector3(560, 12, -310),
				Vector3(540, 10, -400), Vector3(470, 8, -470),
				Vector3(380, 6, -500), Vector3(280, 4, -480),
				Vector3(190, 2, -420), Vector3(120, 0, -340),
				Vector3(70, 0, -240), Vector3(40, 0, -140),
				Vector3(20, 0, -40),
			]
		6:
			# Desert Dash: fast, wide sweepers.
			points = [
				Vector3(0, 0, 60), Vector3(0, 0, -60),
				Vector3(60, 0, -160), Vector3(180, 1, -220),
				Vector3(320, 1, -230), Vector3(450, 0, -180),
				Vector3(540, 0, -80), Vector3(580, 1, 40),
				Vector3(540, 2, 160), Vector3(440, 2, 250),
				Vector3(310, 1, 300), Vector3(170, 0, 290),
				Vector3(60, 0, 230), Vector3(10, 0, 140),
				Vector3(20, 0, 70),
			]
		_:
			points = [Vector3(0, 0, 60), Vector3(0, 0, -140)]

	_add_smooth_points(c, points)
	return c

## Public version used by the Rally Tools dock.
func stretch_route(factor: float = -1.0) -> void:
	if factor > 0.0:
		stretch_factor = factor
	_stretch_route()

## Scale the whole route outwards from its first point. Y is left alone so
## the hills stay the same height while the stage gets longer.
func _stretch_route() -> void:
	_setup_track_path()
	if track_path == null or track_path.curve == null or track_path.curve.point_count < 2:
		return

	var curve := track_path.curve
	var origin := curve.get_point_position(0)
	var count := curve.point_count
	for i in count:
		var p := curve.get_point_position(i)
		var in_handle := curve.get_point_in(i)
		var out_handle := curve.get_point_out(i)
		curve.set_point_position(i, Vector3(
			origin.x + (p.x - origin.x) * stretch_factor,
			p.y,
			origin.z + (p.z - origin.z) * stretch_factor
		))
		curve.set_point_in(i, Vector3(in_handle.x * stretch_factor, in_handle.y, in_handle.z * stretch_factor))
		curve.set_point_out(i, Vector3(out_handle.x * stretch_factor, out_handle.y, out_handle.z * stretch_factor))

	_fit_ground_to_route()
	_rebuild()

## Keep the flat ground box under a stretched or preset route.
func _fit_ground_to_route() -> void:
	if track_path == null or track_path.curve == null:
		return
	var ground := get_parent().get_node_or_null("Ground") as Node3D
	if ground == null:
		return

	var min_point := Vector3(INF, INF, INF)
	var max_point := Vector3(-INF, -INF, -INF)
	# Ground is a sibling of TrackBuilder, so convert the route into the Ground
	# parent's space instead of assuming the builder sits at the origin.
	var ground_parent := ground.get_parent() as Node3D
	var to_ground_space := ground_parent.global_transform.affine_inverse() if ground_parent != null else Transform3D.IDENTITY
	for i in track_path.curve.point_count:
		var p := to_ground_space * (track_path.global_transform * track_path.curve.get_point_position(i))
		min_point.x = minf(min_point.x, p.x)
		min_point.y = minf(min_point.y, p.y)
		min_point.z = minf(min_point.z, p.z)
		max_point.x = maxf(max_point.x, p.x)
		max_point.y = maxf(max_point.y, p.y)
		max_point.z = maxf(max_point.z, p.z)

	var center := (min_point + max_point) * 0.5
	var span := max_point - min_point
	var side := maxf(maxf(span.x, span.z) + 400.0, 800.0)
	ground.position.x = center.x
	ground.position.z = center.z
	for child in ground.get_children():
		if child is CollisionShape3D and child.shape is BoxShape3D:
			var shape := child.shape as BoxShape3D
			shape.size.x = side
			shape.size.z = side
		elif child is MeshInstance3D and child.mesh is BoxMesh:
			var mesh := child.mesh as BoxMesh
			mesh.size.x = side
			mesh.size.z = side

## Insert a new control point after index, halfway to the next point. The
## smooth pass gives it sensible Bezier handles.
func insert_point_after(index: int) -> int:
	_setup_track_path()
	if track_path == null or track_path.curve == null or track_path.curve.point_count < 2:
		return -1
	var curve := track_path.curve
	var count := curve.point_count
	var i := clampi(index, 0, count - 1)
	var p := curve.get_point_position(i)

	var pos := p
	if i + 1 < count:
		pos = (p + curve.get_point_position(i + 1)) * 0.5
	else:
		pos = p + (p - curve.get_point_position(maxi(i - 1, 0))) * 0.5

	curve.add_point(pos, Vector3.ZERO, Vector3.ZERO, i + 1)
	_insert_per_point_value(i + 1, 1.0, camber_angle)
	if auto_smooth_handles:
		_smooth_existing_curve(curve)
	_fit_ground_to_route()
	_rebuild()
	_refresh_warnings()
	return i + 1

func remove_point(index: int) -> bool:
	_setup_track_path()
	if track_path == null or track_path.curve == null or track_path.curve.point_count <= 2:
		return false
	var curve := track_path.curve
	var i := clampi(index, 0, curve.point_count - 1)
	curve.remove_point(i)
	_remove_per_point_value(i)
	if auto_smooth_handles:
		_smooth_existing_curve(curve)
	_fit_ground_to_route()
	_rebuild()
	_refresh_warnings()
	return true

## Keep per-point width and camber arrays lined up when the route changes, so a
## pinch or bank stays on the corner it was set on.
func _insert_per_point_value(index: int, width: float, camber: float) -> void:
	if not point_width_scales.is_empty():
		point_width_scales.insert(mini(index, point_width_scales.size()), width)
	if not point_cambers.is_empty():
		point_cambers.insert(mini(index, point_cambers.size()), camber)

func _remove_per_point_value(index: int) -> void:
	if index >= 0 and index < point_width_scales.size():
		point_width_scales.remove_at(index)
	if index >= 0 and index < point_cambers.size():
		point_cambers.remove_at(index)

## Set every point and handle to a flat height while keeping the route shape.
func flatten_route() -> void:
	_setup_track_path()
	if track_path == null or track_path.curve == null:
		return
	var curve := track_path.curve
	for i in curve.point_count:
		var p := curve.get_point_position(i)
		var in_handle := curve.get_point_in(i)
		var out_handle := curve.get_point_out(i)
		curve.set_point_position(i, Vector3(p.x, 0.0, p.z))
		curve.set_point_in(i, Vector3(in_handle.x, 0.0, in_handle.z))
		curve.set_point_out(i, Vector3(out_handle.x, 0.0, out_handle.z))
	_rebuild()
	_refresh_warnings()

## Add one more blue checkpoint flag at a fraction of the route.
func add_checkpoint(fraction: float) -> void:
	var value := clampf(fraction, 0.01, 0.99)
	if not checkpoint_fractions.has(value):
		checkpoint_fractions.append(value)
		checkpoint_fractions.sort()
	_rebuild()
	_refresh_warnings()

## Snapshot helpers used by the Rally Tools editor dock for undo/redo.
func get_curve_copy() -> Curve3D:
	_setup_track_path()
	if track_path == null or track_path.curve == null:
		return null
	return track_path.curve.duplicate() as Curve3D

func set_curve_snapshot(curve: Curve3D) -> void:
	_setup_track_path()
	if track_path == null or curve == null:
		return
	track_path.curve = curve
	_fit_ground_to_route()
	_rebuild()
	_refresh_warnings()

func get_checkpoints_copy() -> Array:
	return checkpoint_fractions.duplicate()

func set_checkpoints_snapshot(values: Array) -> void:
	checkpoint_fractions = values
	_rebuild()
	_refresh_warnings()

func get_sector_copy() -> Array:
	return sector_fractions.duplicate()

func set_sector_snapshot(values: Array) -> void:
	sector_fractions = values
	_rebuild()
	_refresh_warnings()

## Export the editable route and layout to JSON. Use res:// in the editor or
## user:// at runtime. This makes routes easy to share and version-control.
func export_route(file_path: String = "") -> bool:
	_setup_track_path()
	if track_path == null or track_path.curve == null:
		return false
	var path := file_path if file_path != "" else json_path
	var curve := track_path.curve
	var points: Array = []
	for i in curve.point_count:
		points.append({
			"p": _vec_to_array(curve.get_point_position(i)),
			"in": _vec_to_array(curve.get_point_in(i)),
			"out": _vec_to_array(curve.get_point_out(i)),
		})

	var data := {
		"version": 1,
		"bake_interval": curve.bake_interval,
		"points": points,
		"point_width_scales": Array(point_width_scales),
		"settings": {
			"road_width": road_width,
			"sample_step": sample_step,
			"shoulder_width": shoulder_width,
			"ground_y": ground_y,
			"collision_thickness": collision_thickness,
			"collision_step": collision_step,
			"start_gate_offset": start_gate_offset,
			"finish_inset": finish_inset,
			"sector_fractions": sector_fractions,
			"checkpoint_fractions": checkpoint_fractions,
			"ramp_fractions": ramp_fractions,
			"gravel_fractions": [gravel_fractions.x, gravel_fractions.y],
			"mud_fractions": [mud_fractions.x, mud_fractions.y],
			"ice_fractions": [ice_fractions.x, ice_fractions.y],
			"water_fractions": [water_fractions.x, water_fractions.y],
			"tree_count": tree_count,
			"rock_count": rock_count,
			"bush_count": bush_count,
			"tire_stack_count": tire_stack_count,
			"barrel_count": barrel_count,
			"hay_bale_count": hay_bale_count,
			"fence_count": fence_count,
			"marker_posts_per_side": marker_posts_per_side,
			"mountain_count": mountain_count,
			"world_seed": world_seed,
			"road_color": _color_to_array(road_color),
			"line_color": _color_to_array(line_color),
			"gravel_color": _color_to_array(gravel_color),
			"mud_color": _color_to_array(mud_color),
			"shoulder_color": _color_to_array(shoulder_color),
		},
	}

	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify(data, "\t"))
	file.close()
	return true

## Load a route JSON file and rebuild the stage from it.
func import_route(file_path: String = "") -> bool:
	_setup_track_path()
	var path := file_path if file_path != "" else json_path
	if not FileAccess.file_exists(path):
		return false
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		return false
	var parsed = JSON.parse_string(file.get_as_text())
	file.close()
	if not (parsed is Dictionary):
		return false
	var data: Dictionary = parsed
	if not data.has("points") or not (data["points"] is Array):
		return false

	var curve := Curve3D.new()
	curve.bake_interval = float(data.get("bake_interval", 1.0))
	for point in data["points"]:
		if not (point is Dictionary):
			continue
		curve.add_point(
			_array_to_vec(point.get("p", [0, 0, 0])),
			_array_to_vec(point.get("in", [0, 0, 0])),
			_array_to_vec(point.get("out", [0, 0, 0]))
		)
	if curve.point_count < 2:
		return false

	track_path.curve = curve
	point_width_scales = _array_to_floats(data.get("point_width_scales", []))

	var s: Dictionary = data.get("settings", {})
	for key in [
		"road_width", "sample_step", "shoulder_width", "ground_y",
		"collision_thickness", "collision_step", "start_gate_offset",
		"finish_inset",
	]:
		if s.has(key):
			set(key, float(s[key]))
	for key in [
		"tree_count", "rock_count", "bush_count", "tire_stack_count",
		"barrel_count", "hay_bale_count", "fence_count",
		"marker_posts_per_side", "mountain_count", "world_seed",
	]:
		if s.has(key):
			set(key, int(s[key]))
	if s.has("sector_fractions"):
		sector_fractions = s["sector_fractions"]
	if s.has("checkpoint_fractions"):
		checkpoint_fractions = s["checkpoint_fractions"]
	if s.has("ramp_fractions"):
		ramp_fractions = s["ramp_fractions"]
	if s.has("gravel_fractions"):
		gravel_fractions = Vector2(float(s["gravel_fractions"][0]), float(s["gravel_fractions"][1]))
	if s.has("mud_fractions"):
		mud_fractions = Vector2(float(s["mud_fractions"][0]), float(s["mud_fractions"][1]))
	if s.has("ice_fractions"):
		ice_fractions = Vector2(float(s["ice_fractions"][0]), float(s["ice_fractions"][1]))
	if s.has("water_fractions"):
		water_fractions = Vector2(float(s["water_fractions"][0]), float(s["water_fractions"][1]))
	for key in ["road_color", "line_color", "gravel_color", "mud_color", "shoulder_color"]:
		if s.has(key):
			set(key, _array_to_color(s[key]))

	_fit_ground_to_route()
	_rebuild()
	_refresh_warnings()
	return true

## ── Public API for the enhanced editor dock ─────────────────────────────────

func get_route_length() -> float:
	_setup_track_path()
	if track_path == null or track_path.curve == null:
		return 0.0
	return track_path.curve.get_baked_length()

func get_point_count() -> int:
	_setup_track_path()
	if track_path == null or track_path.curve == null:
		return 0
	return track_path.curve.point_count

func get_elevation_range() -> Vector2:
	_setup_track_path()
	if track_path == null or track_path.curve == null:
		return Vector2.ZERO
	var curve := track_path.curve
	var min_y := INF
	var max_y := -INF
	for i in curve.point_count:
		var y := curve.get_point_position(i).y
		min_y = minf(min_y, y)
		max_y = maxf(max_y, y)
	return Vector2(min_y, max_y)

func get_point_width_scale(index: int) -> float:
	var i := clampi(index, 0, maxi(get_point_count() - 1, 0))
	if i < point_width_scales.size():
		return point_width_scales[i]
	return 1.0

func set_point_width_scale(index: int, value: float) -> void:
	var count := get_point_count()
	if count == 0:
		return
	var i := clampi(index, 0, count - 1)
	while point_width_scales.size() <= i:
		point_width_scales.append(1.0)
	point_width_scales[i] = clampf(value, 0.3, 3.0)
	_rebuild()
	_refresh_warnings()

func set_all_width_scales(value: float) -> void:
	var count := get_point_count()
	if count == 0:
		return
	point_width_scales.resize(count)
	for i in count:
		point_width_scales[i] = clampf(value, 0.3, 3.0)
	_rebuild()
	_refresh_warnings()

func get_width_scales_copy() -> PackedFloat32Array:
	return point_width_scales.duplicate()

func set_width_scales_snapshot(scales: PackedFloat32Array) -> void:
	point_width_scales = scales
	_rebuild()
	_refresh_warnings()

func get_point_camber(index: int) -> float:
	var i := clampi(index, 0, maxi(get_point_count() - 1, 0))
	if i < point_cambers.size():
		return point_cambers[i]
	return camber_angle

func set_point_camber(index: int, angle_deg: float) -> void:
	var count := get_point_count()
	if count == 0:
		return
	var i := clampi(index, 0, count - 1)
	while point_cambers.size() <= i:
		point_cambers.append(camber_angle)
	point_cambers[i] = clampf(angle_deg, -25.0, 25.0)
	_rebuild()
	_refresh_warnings()

func set_all_camber(angle_deg: float) -> void:
	var count := get_point_count()
	if count == 0:
		return
	point_cambers.resize(count)
	for i in count:
		point_cambers[i] = clampf(angle_deg, -25.0, 25.0)
	_rebuild()
	_refresh_warnings()

func get_cambers_copy() -> PackedFloat32Array:
	return point_cambers.duplicate()

func set_cambers_snapshot(cambers: PackedFloat32Array) -> void:
	point_cambers = cambers
	_rebuild()
	_refresh_warnings()

## Smooth the vertical profile by averaging each point with its neighbours.
func smooth_hills() -> void:
	_setup_track_path()
	if track_path == null or track_path.curve == null or track_path.curve.point_count < 3:
		return
	var curve := track_path.curve
	var count := curve.point_count
	for i in range(1, count - 1):
		var prev_y := curve.get_point_position(i - 1).y
		var curr_y := curve.get_point_position(i).y
		var next_y := curve.get_point_position(i + 1).y
		var smooth_y := (prev_y + curr_y * 2.0 + next_y) / 4.0
		var p := curve.get_point_position(i)
		curve.set_point_position(i, Vector3(p.x, smooth_y, p.z))
	if auto_smooth_handles:
		_smooth_existing_curve(curve)
	_rebuild()
	_refresh_warnings()

## Swap this point with the previous one (move it earlier in the route).
func move_point_up(index: int) -> void:
	_setup_track_path()
	if track_path == null or track_path.curve == null:
		return
	var curve := track_path.curve
	if index <= 0 or index >= curve.point_count:
		return
	var p_a := curve.get_point_position(index - 1)
	var p_b := curve.get_point_position(index)
	var in_a := curve.get_point_in(index - 1)
	var out_a := curve.get_point_out(index - 1)
	var in_b := curve.get_point_in(index)
	var out_b := curve.get_point_out(index)
	curve.set_point_position(index - 1, p_b)
	curve.set_point_in(index - 1, in_b)
	curve.set_point_out(index - 1, out_b)
	curve.set_point_position(index, p_a)
	curve.set_point_in(index, in_a)
	curve.set_point_out(index, out_a)
	if point_width_scales.size() > index:
		var tmp := point_width_scales[index - 1]
		point_width_scales[index - 1] = point_width_scales[index]
		point_width_scales[index] = tmp
	if point_cambers.size() > index:
		var tmp_camber := point_cambers[index - 1]
		point_cambers[index - 1] = point_cambers[index]
		point_cambers[index] = tmp_camber
	if auto_smooth_handles:
		_smooth_existing_curve(curve)
	_rebuild()
	_refresh_warnings()

## Swap this point with the next one (move it later in the route).
func move_point_down(index: int) -> void:
	_setup_track_path()
	if track_path == null or track_path.curve == null:
		return
	var curve := track_path.curve
	if index < 0 or index >= curve.point_count - 1:
		return
	move_point_up(index + 1)

## Insert a preset shape (hairpin / chicane / jump) after the given point index.
## The shape is oriented along the route direction at that point.
func insert_shape_after(index: int, shape: String, scale: float = 50.0) -> void:
	_setup_track_path()
	if track_path == null or track_path.curve == null or track_path.curve.point_count < 2:
		return
	var curve := track_path.curve
	var count := curve.point_count
	var i := clampi(index, 0, count - 1)
	var p := curve.get_point_position(i)

	var forward := Vector3.ZERO
	if i + 1 < count:
		forward = curve.get_point_position(i + 1) - p
	elif i > 0:
		forward = p - curve.get_point_position(i - 1)
	forward.y = 0.0
	if forward.length_squared() < 0.001:
		forward = Vector3(0.0, 0.0, -1.0)
	forward = forward.normalized()
	var right := forward.cross(Vector3.UP).normalized()

	var pts: Array = []
	match shape:
		"hairpin":
			var r := scale * 0.5
			pts = [
				p + forward * scale * 0.5,
				p + forward * scale + right * r * 0.5,
				p + forward * scale * 1.1 + right * r,
				p + forward * scale + right * r * 1.5,
				p + forward * scale * 0.4 + right * r * 1.8,
				p + right * r * 1.8,
			]
		"chicane":
			pts = [
				p + forward * scale * 0.4 + right * scale * 0.25,
				p + forward * scale * 0.8,
				p + forward * scale * 1.2 - right * scale * 0.25,
				p + forward * scale * 1.6,
			]
		"jump":
			var mid := p + forward * scale * 0.5
			mid.y = p.y + scale * 0.06
			pts = [mid, p + forward * scale]

	for j in range(pts.size() - 1, -1, -1):
		curve.add_point(pts[j], Vector3.ZERO, Vector3.ZERO, i + 1)
	for _k in pts.size():
		_insert_per_point_value(i + 1, 1.0, camber_angle)

	if auto_smooth_handles:
		_smooth_existing_curve(curve)
	_fit_ground_to_route()
	_rebuild()
	_refresh_warnings()

## ─────────────────────────────────────────────────────────────────────────────

func _vec_to_array(v: Vector3) -> Array:
	return [v.x, v.y, v.z]

func _array_to_vec(values: Array) -> Vector3:
	if values.size() < 3:
		return Vector3.ZERO
	return Vector3(float(values[0]), float(values[1]), float(values[2]))

func _array_to_floats(values: Array) -> PackedFloat32Array:
	var result := PackedFloat32Array()
	for value in values:
		result.append(float(value))
	return result

func _color_to_array(c: Color) -> Array:
	return [c.r, c.g, c.b, c.a]

func _array_to_color(values: Array) -> Color:
	if values.size() < 3:
		return Color.WHITE
	return Color(float(values[0]), float(values[1]), float(values[2]), float(values[3]) if values.size() > 3 else 1.0)

## Public rebuild hook for the debug overlay and editor tools.
func rebuild() -> void:
	_rebuild()
	_refresh_warnings()
	if is_inside_tree():
		rebuilt.emit()

func _refresh_warnings() -> void:
	if Engine.is_editor_hint() and is_inside_tree():
		update_configuration_warnings()

## Godot shows these warnings in the Scene panel when the builder is selected.
func _get_configuration_warnings() -> PackedStringArray:
	var warnings := PackedStringArray()
	var curve: Curve3D = track_path.curve if track_path != null else null
	if curve == null or curve.point_count < 2:
		warnings.append("TrackPath needs at least 2 points.")
	else:
		var length := curve.get_baked_length()
		if length < 300.0:
			warnings.append("This route is only %.0f m long; rally stages usually feel better above 500 m." % length)

	_check_fraction_list(warnings, "Sector", sector_fractions)
	_check_fraction_list(warnings, "Checkpoint", checkpoint_fractions)
	_check_fraction_list(warnings, "Ramp", ramp_fractions)
	if curve != null and not point_width_scales.is_empty() and point_width_scales.size() != curve.point_count:
		warnings.append("point_width_scales has %d values but the route has %d points." % [
			point_width_scales.size(), curve.point_count
		])
	return warnings

func _check_fraction_list(warnings: PackedStringArray, label: String, values: Array) -> void:
	var previous := -1.0
	for value in values:
		var fraction := float(value)
		if fraction < 0.0 or fraction > 1.0:
			warnings.append("%s fraction %.2f is outside the 0..1 range." % [label, fraction])
		elif fraction < previous:
			warnings.append("%s fractions should be in ascending order." % label)
		previous = maxf(previous, fraction)

## Turn the per-point width values into a lookup table along the baked curve.
func _build_width_profile() -> void:
	_width_offsets = PackedFloat32Array()
	_width_values = PackedFloat32Array()
	if _curve == null or point_width_scales.is_empty():
		return

	var count := _curve.point_count
	var scales := point_width_scales
	if scales.size() != count:
		var resized := PackedFloat32Array()
		resized.resize(count)
		for i in count:
			resized[i] = scales[i] if i < scales.size() else 1.0
		scales = resized
		point_width_scales = resized

	for i in count:
		_width_offsets.append(_curve.get_closest_offset(_curve.get_point_position(i)))
		_width_values.append(clampf(scales[i], 0.25, 3.0))

	# Point counts are small, so a simple insertion sort is plenty.
	for i in range(1, _width_offsets.size()):
		var offset := _width_offsets[i]
		var scale := _width_values[i]
		var j := i - 1
		while j >= 0 and _width_offsets[j] > offset:
			_width_offsets[j + 1] = _width_offsets[j]
			_width_values[j + 1] = _width_values[j]
			j -= 1
		_width_offsets[j + 1] = offset
		_width_values[j + 1] = scale

func _width_scale_at(offset: float) -> float:
	if _width_offsets.is_empty():
		return 1.0
	if offset <= _width_offsets[0]:
		return _width_values[0]

	var last := _width_offsets.size() - 1
	if offset >= _width_offsets[last]:
		return _width_values[last]

	for i in last:
		var a := _width_offsets[i]
		var b := _width_offsets[i + 1]
		if offset <= b:
			var t := (offset - a) / maxf(b - a, 0.001)
			t = t * t * (3.0 - 2.0 * t)
			return lerpf(_width_values[i], _width_values[i + 1], t)
	return _width_values[last]

func _road_width_at(offset: float) -> float:
	return road_width * _width_scale_at(offset)

func _build_camber_profile() -> void:
	_camber_offsets = PackedFloat32Array()
	_camber_values = PackedFloat32Array()
	if _curve == null or point_cambers.is_empty():
		return
	var count := _curve.point_count
	var cambers := point_cambers
	if cambers.size() != count:
		var resized := PackedFloat32Array()
		resized.resize(count)
		for i in count:
			resized[i] = cambers[i] if i < cambers.size() else camber_angle
		cambers = resized
	for i in count:
		_camber_offsets.append(_curve.get_closest_offset(_curve.get_point_position(i)))
		_camber_values.append(cambers[i])
	for i in range(1, _camber_offsets.size()):
		var offset := _camber_offsets[i]
		var val := _camber_values[i]
		var j := i - 1
		while j >= 0 and _camber_offsets[j] > offset:
			_camber_offsets[j + 1] = _camber_offsets[j]
			_camber_values[j + 1] = _camber_values[j]
			j -= 1
		_camber_offsets[j + 1] = offset
		_camber_values[j + 1] = val

func _camber_at(offset: float) -> float:
	if _camber_offsets.is_empty():
		return camber_angle
	if offset <= _camber_offsets[0]:
		return _camber_values[0]
	var last := _camber_offsets.size() - 1
	if offset >= _camber_offsets[last]:
		return _camber_values[last]
	for i in last:
		var a := _camber_offsets[i]
		var b := _camber_offsets[i + 1]
		if offset <= b:
			var t := (offset - a) / maxf(b - a, 0.001)
			t = t * t * (3.0 - 2.0 * t)
			return lerpf(_camber_values[i], _camber_values[i + 1], t)
	return _camber_values[last]

func _rebuild() -> void:
	if not is_inside_tree():
		return

	_setup_track_path()
	_clear_generated()

	_curve = _get_curve()
	if _curve == null or _curve.point_count < 2:
		return

	_length = _curve.get_baked_length()
	if _length <= 0.01:
		return

	_build_width_profile()
	_build_camber_profile()

	if track_path != null:
		track_path.curve = _curve
		track_path.add_to_group("track_path")

	_rng.seed = world_seed

	_generated = Node3D.new()
	_generated.name = "GeneratedTrack"
	add_child(_generated)

	_build_strip(0.0, _length, 0.0, road_width, 0.0, road_color, true, "", true, true)
	_build_slope_strip(0.0, _length, -1.0)
	_build_slope_strip(0.0, _length, 1.0)
	_build_edge_lines()
	if guard_rails_enabled:
		_build_guard_rails()
	_build_surface_patch(gravel_fractions.x, gravel_fractions.y, "gravel", gravel_color)
	_build_surface_patch(mud_fractions.x, mud_fractions.y, "mud", mud_color)
	if ice_fractions.x < ice_fractions.y:
		_build_surface_patch(ice_fractions.x, ice_fractions.y, "ice", ice_color)
	if water_fractions.x < water_fractions.y:
		_build_surface_patch(water_fractions.x, water_fractions.y, "water", water_color)
	if shortcut_enabled and shortcut_start_fraction < shortcut_end_fraction:
		_build_shortcut()
	_build_checkpoints()
	_build_gates()
	_build_ramps()
	_scatter_props()
	_place_ragdolls()
	_build_mountains()

	_connect_curve_signal()

func _clear_generated() -> void:
	if _generated != null and is_instance_valid(_generated):
		_generated.free()
	_generated = null

	var old := get_node_or_null("GeneratedTrack")
	if old != null:
		old.free()

func _connect_curve_signal() -> void:
	if _connected_curve != null and is_instance_valid(_connected_curve):
		if _connected_curve.changed.is_connected(_on_curve_changed):
			_connected_curve.changed.disconnect(_on_curve_changed)

	_connected_curve = _curve
	if _connected_curve != null and not _connected_curve.changed.is_connected(_on_curve_changed):
		_connected_curve.changed.connect(_on_curve_changed)

func _on_curve_changed() -> void:
	if not Engine.is_editor_hint():
		return
	_queue_rebuild()

## Any inspector change calls this. It waits until the end of the frame so
## dragging a slider does not rebuild the road dozens of times per second.
func _on_edit_property_changed() -> void:
	if _applying_profile:
		return
	if not Engine.is_editor_hint():
		return
	if not is_inside_tree():
		return
	if not build_in_editor or not auto_rebuild:
		return
	_refresh_warnings()
	_queue_rebuild()

func _queue_rebuild() -> void:
	if _rebuild_queued:
		return
	_rebuild_queued = true
	call_deferred("_deferred_rebuild")

func _deferred_rebuild() -> void:
	_rebuild_queued = false
	_rebuild()

## The default route. It is only used when the Path3D is empty. Stage 2 and
## stage 3 have their routes stored in the scene, so you can edit them.
func _make_curve() -> Curve3D:
	var c := Curve3D.new()
	# The default route is a long flowing A-to-B sprint of about 2.1 km.
	# The last points curl back towards the start so the stage feels like a
	# proper rally loop without ever crossing its own road.
	var points := [
		Vector3(0, 0, 60),
		Vector3(0, 0, -40),
		Vector3(10, 1, -150),
		Vector3(45, 3, -260),
		Vector3(110, 5, -360),
		Vector3(210, 7, -440),
		Vector3(330, 6, -490),
		Vector3(460, 4, -480),
		Vector3(570, 2, -420),
		Vector3(650, 0, -320),
		Vector3(690, 0, -190),
		Vector3(680, 2, -60),
		Vector3(620, 4, 50),
		Vector3(510, 6, 130),
		Vector3(380, 5, 170),
		Vector3(250, 3, 160),
		Vector3(140, 1, 110),
		Vector3(60, 0, 40),
	]
	_add_smooth_points(c, points)
	return c

## Add points with smooth Bezier handles. This keeps corners flowing nicely
## without having to drag every handle by hand.
func _add_smooth_points(c: Curve3D, points: Array) -> void:
	var count := points.size()
	for i in count:
		var p: Vector3 = points[i]
		var prev: Vector3 = points[maxi(i - 1, 0)]
		var next: Vector3 = points[mini(i + 1, count - 1)]

		var tangent := next - prev
		if tangent.length_squared() < 0.0001:
			tangent = Vector3.FORWARD
		tangent = tangent.normalized()

		var in_handle := Vector3.ZERO
		var out_handle := Vector3.ZERO
		if i > 0:
			in_handle = -tangent * (p.distance_to(prev) / 3.0)
		if i < count - 1:
			out_handle = tangent * (p.distance_to(next) / 3.0)

		c.add_point(p, in_handle, out_handle)

	c.bake_interval = 1.0

## Position, forward direction and right direction at a distance along the road.
## The Path3D's own transform is applied so moving or rotating TrackPath does
## not make the road separate from the car.
func _frame_at(offset: float) -> Dictionary:
	var o := clampf(offset, 0.0, _length)
	var path_xform := Transform3D.IDENTITY
	if track_path != null:
		path_xform = track_path.transform

	var pos := path_xform * _curve.sample_baked(o)
	var ahead := path_xform * _curve.sample_baked(minf(o + 0.5, _length))
	var behind := path_xform * _curve.sample_baked(maxf(o - 0.5, 0.0))
	var tangent := (ahead - behind).normalized()
	if tangent.length_squared() < 0.01:
		tangent = Vector3.FORWARD
	var right := tangent.cross(Vector3.UP).normalized()
	return {"position": pos, "tangent": tangent, "right": right}

## Build a transform on the track. face_forward makes local -Z follow the road
## (used by ramps); otherwise local +Z follows the road (used by gates/fences).
func _transform_at(offset: float, lateral := 0.0, y := 0.0, face_forward := false) -> Transform3D:
	var f := _frame_at(offset)
	var pos: Vector3 = f["position"] + f["right"] * lateral
	pos.y = f["position"].y + y
	var tangent: Vector3 = f["tangent"]
	var yaw := atan2(tangent.x, tangent.z)
	if face_forward:
		yaw = atan2(-tangent.x, -tangent.z)
	return Transform3D(Basis(Vector3.UP, yaw), pos)

## Place a prop on the road, on a shoulder, or on the flat ground.
func _prop_transform_at(offset: float, lateral: float, face_forward := false) -> Transform3D:
	var f := _frame_at(offset)
	var pos: Vector3 = f["position"] + f["right"] * lateral
	pos.y = _terrain_height_at(offset, lateral)
	var tangent: Vector3 = f["tangent"]
	var yaw := atan2(tangent.x, tangent.z)
	if face_forward:
		yaw = atan2(-tangent.x, -tangent.z)
	return Transform3D(Basis(Vector3.UP, yaw), pos)

## Height of the ground at a point beside the road. The road is at the curve's
## height, the shoulder slopes down, and beyond the shoulder it is flat ground.
func _terrain_height_at(offset: float, lateral: float) -> float:
	var f := _frame_at(offset)
	var road_y: float = f["position"].y
	var edge := _road_width_at(offset) * 0.5
	var distance := absf(lateral)

	if distance <= edge:
		return road_y
	if shoulder_width > 0.0 and distance <= edge + shoulder_width:
		var t := (distance - edge) / shoulder_width
		return lerpf(road_y, ground_y, t)
	return ground_y

## Build one ribbon of road (or gravel/mud) between two offsets.
func _build_strip(offset_start: float, offset_end: float, lateral_center: float, strip_width: float, y: float, color: Color, add_collision: bool, group_name: String, follow_road_width := false, use_camber := false) -> void:
	var span := offset_end - offset_start
	if span <= 0.01:
		return

	var steps := maxi(1, ceili(span / sample_step))
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	for i in steps:
		var o0 := offset_start + span * float(i) / float(steps)
		var o1 := offset_start + span * float(i + 1) / float(steps)
		var f0 := _frame_at(o0)
		var f1 := _frame_at(o1)

		var right0: Vector3 = f0["right"]
		var right1: Vector3 = f1["right"]
		var half0 := strip_width * 0.5
		var half1 := strip_width * 0.5
		if follow_road_width:
			half0 = _road_width_at(o0) * 0.5
			half1 = _road_width_at(o1) * 0.5

		if use_camber:
			right0 = right0.rotated(f0["tangent"], deg_to_rad(_camber_at(o0)))
			right1 = right1.rotated(f1["tangent"], deg_to_rad(_camber_at(o1)))

		var center0: Vector3 = f0["position"] + right0 * lateral_center
		var center1: Vector3 = f1["position"] + right1 * lateral_center

		var l0 := center0 - right0 * half0
		var r0 := center0 + right0 * half0
		var l1 := center1 - right1 * half1
		var r1 := center1 + right1 * half1

		l0.y += y
		r0.y += y
		l1.y += y
		r1.y += y

		var normal := (r0 - l0).cross(l1 - l0)
		if normal.length_squared() < 0.0001:
			normal = Vector3.UP
		else:
			normal = normal.normalized()

		st.set_normal(normal)
		st.add_vertex(l0)
		st.add_vertex(r0)
		st.add_vertex(r1)

		st.set_normal(normal)
		st.add_vertex(l0)
		st.add_vertex(r1)
		st.add_vertex(l1)

	var mesh_instance := MeshInstance3D.new()
	mesh_instance.mesh = st.commit()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 1.0
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh_instance.material_override = mat
	_generated.add_child(mesh_instance)

	if add_collision and not Engine.is_editor_hint():
		_add_road_collision(offset_start, offset_end, lateral_center, strip_width, y, group_name, use_camber)

## Build solid box collision under a road strip. Thin concave surfaces can let
## a fast car drop through a hill, so each piece is a thick box instead.
func _add_road_collision(offset_start: float, offset_end: float, lateral_center: float, strip_width: float, y: float, group_name: String, use_camber := false) -> void:
	var span := offset_end - offset_start
	if span <= 0.01:
		return

	var steps := maxi(1, ceili(span / collision_step))
	var body := StaticBody3D.new()
	if group_name != "":
		body.add_to_group(group_name)

	for i in steps:
		var o0 := offset_start + span * float(i) / float(steps)
		var o1 := offset_start + span * float(i + 1) / float(steps)
		var f0 := _frame_at(o0)
		var f1 := _frame_at(o1)

		var right0: Vector3 = f0["right"]
		var right1: Vector3 = f1["right"]
		if use_camber:
			right0 = right0.rotated(f0["tangent"], deg_to_rad(_camber_at(o0)))
			right1 = right1.rotated(f1["tangent"], deg_to_rad(_camber_at(o1)))
		var width0 := strip_width * _width_scale_at(o0)
		var width1 := strip_width * _width_scale_at(o1)
		var center0: Vector3 = f0["position"] + right0 * lateral_center
		var center1: Vector3 = f1["position"] + right1 * lateral_center

		var l0 := center0 - right0 * (width0 * 0.5)
		var r0 := center0 + right0 * (width0 * 0.5)
		var l1 := center1 - right1 * (width1 * 0.5)
		var r1 := center1 + right1 * (width1 * 0.5)

		l0.y += y
		r0.y += y
		l1.y += y
		r1.y += y

		var mid0 := (l0 + r0) * 0.5
		var mid1 := (l1 + r1) * 0.5
		var forward := mid1 - mid0
		if forward.length_squared() < 0.0001:
			continue
		forward = forward.normalized()

		# Build the box basis from the (possibly banked) right vector so the
		# collision face follows the visible camber instead of staying flat.
		var right_avg := right0 + right1
		right_avg = right_avg.normalized() if right_avg.length_squared() > 0.0001 else Vector3.RIGHT
		var back := -forward
		var up := back.cross(right_avg).normalized()
		var basis := Basis(right_avg, up, back)
		var length := mid0.distance_to(mid1) + 0.1
		var box := BoxShape3D.new()
		box.size = Vector3((width0 + width1) * 0.5, collision_thickness, length)

		var collision := CollisionShape3D.new()
		collision.shape = box
		collision.transform = Transform3D(
			basis,
			(mid0 + mid1) * 0.5 - up * (collision_thickness * 0.5)
		)
		body.add_child(collision)

	_generated.add_child(body)

## Solid collision under the grass shoulder.
func _add_slope_collision(offset_start: float, offset_end: float, side: float) -> void:
	var span := offset_end - offset_start
	if span <= 0.01:
		return

	var steps := maxi(1, ceili(span / collision_step))
	var body := StaticBody3D.new()
	body.add_to_group("grass")

	for i in steps:
		var o0 := offset_start + span * float(i) / float(steps)
		var o1 := offset_start + span * float(i + 1) / float(steps)
		var f0 := _frame_at(o0)
		var f1 := _frame_at(o1)

		var right0: Vector3 = f0["right"]
		var right1: Vector3 = f1["right"]
		var center0: Vector3 = f0["position"]
		var center1: Vector3 = f1["position"]

		var inner_edge0 := _road_width_at(o0) * 0.5
		var inner_edge1 := _road_width_at(o1) * 0.5
		var inner0 := center0 + right0 * side * inner_edge0
		var outer0 := center0 + right0 * side * (inner_edge0 + shoulder_width)
		var inner1 := center1 + right1 * side * inner_edge1
		var outer1 := center1 + right1 * side * (inner_edge1 + shoulder_width)

		outer0.y = ground_y
		outer1.y = ground_y

		var forward := inner1 - inner0
		if forward.length_squared() < 0.0001:
			continue
		forward = forward.normalized()

		var width_vec := outer0 - inner0
		if width_vec.length_squared() < 0.0001:
			continue
		width_vec = width_vec.normalized()

		var normal := width_vec.cross(forward)
		if normal.length_squared() < 0.0001:
			normal = Vector3.UP
		else:
			normal = normal.normalized()
		if normal.y < 0.0:
			normal = -normal

		var basis := Basis.looking_at(forward, normal)
		var length := inner0.distance_to(inner1) + 0.1
		var box := BoxShape3D.new()
		box.size = Vector3(shoulder_width, collision_thickness, length)

		var collision := CollisionShape3D.new()
		collision.shape = box
		collision.transform = Transform3D(
			basis,
			(inner0 + outer0 + inner1 + outer1) * 0.25 - basis.y * (collision_thickness * 0.5)
		)
		body.add_child(collision)

	_generated.add_child(body)

## Grass shoulder that slopes from the edge of the road down to ground_y.
func _build_slope_strip(offset_start: float, offset_end: float, side: float) -> void:
	if shoulder_width <= 0.0:
		return

	var span := offset_end - offset_start
	if span <= 0.01:
		return

	var steps := maxi(1, ceili(span / sample_step))
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	for i in steps:
		var o0 := offset_start + span * float(i) / float(steps)
		var o1 := offset_start + span * float(i + 1) / float(steps)
		var f0 := _frame_at(o0)
		var f1 := _frame_at(o1)

		var right0: Vector3 = f0["right"]
		var right1: Vector3 = f1["right"]
		var center0: Vector3 = f0["position"]
		var center1: Vector3 = f1["position"]

		var inner_edge0 := _road_width_at(o0) * 0.5
		var inner_edge1 := _road_width_at(o1) * 0.5
		var inner0 := center0 + right0 * side * inner_edge0
		var outer0 := center0 + right0 * side * (inner_edge0 + shoulder_width)
		var inner1 := center1 + right1 * side * inner_edge1
		var outer1 := center1 + right1 * side * (inner_edge1 + shoulder_width)

		outer0.y = ground_y
		outer1.y = ground_y

		var normal := (inner0 - outer0).cross(inner1 - outer0)
		if normal.length_squared() < 0.0001:
			normal = Vector3.UP
		else:
			normal = normal.normalized()
		if normal.y < 0.0:
			normal = -normal

		if side > 0.0:
			st.set_normal(normal)
			st.add_vertex(inner0)
			st.add_vertex(outer0)
			st.add_vertex(outer1)

			st.set_normal(normal)
			st.add_vertex(inner0)
			st.add_vertex(outer1)
			st.add_vertex(inner1)
		else:
			st.set_normal(normal)
			st.add_vertex(outer0)
			st.add_vertex(inner0)
			st.add_vertex(inner1)

			st.set_normal(normal)
			st.add_vertex(outer0)
			st.add_vertex(inner1)
			st.add_vertex(outer1)

	var mesh_instance := MeshInstance3D.new()
	mesh_instance.mesh = st.commit()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = shoulder_color
	mat.roughness = 1.0
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh_instance.material_override = mat
	_generated.add_child(mesh_instance)

	if not Engine.is_editor_hint():
		_add_slope_collision(offset_start, offset_end, side)

## White lines just inside each edge of the road. These follow the per-point
## width profile so pinches and wide hairpins keep their edge lines.
func _build_edge_lines() -> void:
	_build_edge_line(-1.0)
	_build_edge_line(1.0)

func _build_edge_line(side: float) -> void:
	var steps := maxi(1, ceili(_length / sample_step))
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	for i in steps:
		var o0 := _length * float(i) / float(steps)
		var o1 := _length * float(i + 1) / float(steps)
		var f0 := _frame_at(o0)
		var f1 := _frame_at(o1)

		var right0: Vector3 = f0["right"]
		var right1: Vector3 = f1["right"]
		var lateral0 := side * (_road_width_at(o0) * 0.5 - 0.35)
		var lateral1 := side * (_road_width_at(o1) * 0.5 - 0.35)
		var center0: Vector3 = f0["position"] + right0 * lateral0
		var center1: Vector3 = f1["position"] + right1 * lateral1

		var l0 := center0 - right0 * 0.125
		var r0 := center0 + right0 * 0.125
		var l1 := center1 - right1 * 0.125
		var r1 := center1 + right1 * 0.125

		l0.y += 0.02
		r0.y += 0.02
		l1.y += 0.02
		r1.y += 0.02

		var normal := (r0 - l0).cross(l1 - l0)
		if normal.length_squared() < 0.0001:
			normal = Vector3.UP
		else:
			normal = normal.normalized()

		st.set_normal(normal)
		st.add_vertex(l0)
		st.add_vertex(r0)
		st.add_vertex(r1)

		st.set_normal(normal)
		st.add_vertex(l0)
		st.add_vertex(r1)
		st.add_vertex(l1)

	var mesh_instance := MeshInstance3D.new()
	mesh_instance.mesh = st.commit()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = line_color
	mat.roughness = 1.0
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh_instance.material_override = mat
	_generated.add_child(mesh_instance)

## A coloured surface patch that changes grip (gravel or mud).
func _build_surface_patch(start_fraction: float, end_fraction: float, group_name: String, color: Color) -> void:
	_build_strip(
		_length * start_fraction,
		_length * end_fraction,
		0.0,
		road_width,
		0.015,
		color,
		true,
		group_name,
		true
	)

## Dirt shortcut path that cuts between two fractions on the track (Feature 5).
func _build_shortcut() -> void:
	if track_path == null or track_path.curve == null:
		return
	var start_offset := _length * shortcut_start_fraction
	var end_offset := _length * shortcut_end_fraction
	# Build in the same local space as _generated (a child of TrackBuilder), so
	# a moved or rotated TrackBuilder does not offset the shortcut.
	var path_xform := track_path.transform
	var start_pos := path_xform * track_path.curve.sample_baked(start_offset)
	var end_pos := path_xform * track_path.curve.sample_baked(end_offset)
	var dir := (end_pos - start_pos)
	var length := dir.length()
	if length < 0.5:
		return
	dir = dir.normalized()
	var right := dir.cross(Vector3.UP).normalized()
	var half := shortcut_width * 0.5

	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var l0 := start_pos - right * half + Vector3.UP * 0.012
	var r0 := start_pos + right * half + Vector3.UP * 0.012
	var l1 := end_pos - right * half + Vector3.UP * 0.012
	var r1 := end_pos + right * half + Vector3.UP * 0.012
	st.set_normal(Vector3.UP)
	st.add_vertex(l0); st.add_vertex(r0); st.add_vertex(r1)
	st.set_normal(Vector3.UP)
	st.add_vertex(l0); st.add_vertex(r1); st.add_vertex(l1)
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = shortcut_color
	mat.roughness = 1.0
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mi.material_override = mat
	_generated.add_child(mi)

	# Collision (uses gravel grip) — only in game, not editor preview.
	if not Engine.is_editor_hint():
		var body := StaticBody3D.new()
		body.add_to_group("gravel")
		var box := BoxShape3D.new()
		box.size = Vector3(shortcut_width, 0.3, length)
		var col := CollisionShape3D.new()
		col.shape = box
		var center := (start_pos + end_pos) * 0.5
		var yaw := atan2(dir.x, dir.z)
		col.transform = Transform3D(Basis(Vector3.UP, yaw), center)
		body.add_child(col)
		_generated.add_child(body)

## Small blue flags that mark recovery checkpoints. They are deliberately
## lower than the sector gates so you can tell them apart at speed.
func _build_checkpoints() -> void:
	for i in checkpoint_fractions.size():
		var fraction := clampf(float(checkpoint_fractions[i]), 0.0, 1.0)
		var offset := _length * fraction
		var checkpoint := Node3D.new()
		checkpoint.name = "Checkpoint_%d" % (i + 1)
		checkpoint.transform = _transform_at(offset, 0.0, 0.0, false)
		checkpoint.add_to_group("checkpoint")
		checkpoint.set_meta("track_progress", offset / _length)

		var width := _road_width_at(offset)
		var post_mesh := BoxMesh.new()
		post_mesh.size = Vector3(0.16, 2.2, 0.16)
		var post_mat := StandardMaterial3D.new()
		post_mat.albedo_color = Color(0.16, 0.17, 0.19)
		post_mat.roughness = 0.9

		var flag_mesh := BoxMesh.new()
		flag_mesh.size = Vector3(0.65, 0.32, 0.06)
		var flag_mat := StandardMaterial3D.new()
		flag_mat.albedo_color = Color(0.16, 0.55, 0.95)
		flag_mat.emission_enabled = true
		flag_mat.emission = Color(0.1, 0.35, 0.8)
		flag_mat.emission_energy_multiplier = 1.4
		flag_mat.roughness = 0.5

		for side in [-1.0, 1.0]:
			var post := MeshInstance3D.new()
			post.mesh = post_mesh
			post.material_override = post_mat
			post.position = Vector3(side * (width * 0.5 + 0.55), 1.1, 0)
			checkpoint.add_child(post)

			var flag := MeshInstance3D.new()
			flag.mesh = flag_mesh
			flag.material_override = flag_mat
			flag.position = Vector3(side * (width * 0.5 + 0.55) - side * 0.32, 2.0, 0)
			checkpoint.add_child(flag)

		_generated.add_child(checkpoint)

## Build the start, sector gates and the finish gate.
func _build_gates() -> void:
	_make_gate(start_gate_offset, Color(0.1, 0.8, 0.42), "START  A", "start_gate")

	var yellow := Color(0.95, 0.78, 0.2)
	for i in sector_fractions.size():
		var offset := _length * float(sector_fractions[i])
		_make_gate(offset, yellow, "SECTOR %d" % (i + 1), "sector")

	_make_gate(_length - finish_inset, Color(0.95, 0.95, 0.95), "FINISH  B", "finish_gate")

func _make_gate(offset: float, color: Color, text: String, group_name: String) -> void:
	var gate := Area3D.new()
	gate.name = text.replace(" ", "_")
	gate.transform = _transform_at(offset, 0.0, 0.0, false)
	gate.add_to_group(group_name)
	gate.set_meta("track_progress", offset / _length)

	var gate_width := _road_width_at(offset)

	# The invisible trigger volume the car drives through.
	var collision := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(gate_width, 4.0, 2.0)
	collision.shape = box
	collision.position = Vector3(0, 2.0, 0)
	gate.add_child(collision)

	# The coloured top bar.
	var bar := MeshInstance3D.new()
	var bar_mesh := BoxMesh.new()
	bar_mesh.size = Vector3(gate_width, 0.4, 0.6)
	bar.mesh = bar_mesh
	bar.position = Vector3(0, 3.6, 0)
	var bar_mat := StandardMaterial3D.new()
	bar_mat.albedo_color = color
	bar_mat.roughness = 0.6
	bar.material_override = bar_mat
	gate.add_child(bar)

	# Two grey posts.
	var post_mesh := BoxMesh.new()
	post_mesh.size = Vector3(0.35, 4.0, 0.35)
	var post_mat := StandardMaterial3D.new()
	post_mat.albedo_color = Color(0.2, 0.21, 0.23)
	post_mat.roughness = 0.8
	for side in [-1.0, 1.0]:
		var post := MeshInstance3D.new()
		post.mesh = post_mesh
		post.material_override = post_mat
		post.position = Vector3(side * (gate_width * 0.5 - 0.2), 2.0, 0)
		gate.add_child(post)

	# Text above the gate.
	var label := Label3D.new()
	label.text = text
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test = true
	label.modulate = color
	label.outline_modulate = Color.BLACK
	label.outline_size = 18
	label.font_size = 64
	label.pixel_size = 0.012
	label.position = Vector3(0, 4.7, 0)
	gate.add_child(label)

	_generated.add_child(gate)

## Pick a prop scene from the prop pack, with the built-in greybox as fallback.
func _prop_scene(kind: String) -> PackedScene:
	if prop_pack != null:
		match kind:
			"pine_tree":
				if prop_pack.pine_tree != null:
					return prop_pack.pine_tree
			"rock":
				if prop_pack.rock != null:
					return prop_pack.rock
			"bush":
				if prop_pack.bush != null:
					return prop_pack.bush
			"tire_stack":
				if prop_pack.tire_stack != null:
					return prop_pack.tire_stack
			"barrel":
				if prop_pack.barrel != null:
					return prop_pack.barrel
			"hay_bale":
				if prop_pack.hay_bale != null:
					return prop_pack.hay_bale
			"fence":
				if prop_pack.fence != null:
					return prop_pack.fence
			"marker_post":
				if prop_pack.marker_post != null:
					return prop_pack.marker_post
			"mountain":
				if prop_pack.mountain != null:
					return prop_pack.mountain
			"ramp":
				if prop_pack.ramp != null:
					return prop_pack.ramp
			"ragdoll":
				if prop_pack.ragdoll != null:
					return prop_pack.ragdoll

	match kind:
		"rock":
			return ROCK
		"bush":
			return BUSH
		"tire_stack":
			return TIRE_STACK
		"barrel":
			return BARREL
		"hay_bale":
			return HAY_BALE
		"fence":
			return FENCE
		"marker_post":
			return MARKER_POST
		"mountain":
			return MOUNTAIN
		"ramp":
			return RAMP
		"ragdoll":
			return RAGDOLL
		_:
			return PINE_TREE

## Jump ramps at the points chosen in ramp_fractions.
func _build_ramps() -> void:
	for fraction in ramp_fractions:
		var ramp := _prop_scene("ramp").instantiate() as Node3D
		ramp.transform = _transform_at(_length * float(fraction), 0.0, 0.0, true)
		_generated.add_child(ramp)

## Scatter the same greybox props used by the straight stage.
func _scatter_props() -> void:
	for i in tree_count:
		_spawn_prop(_prop_scene("pine_tree"), _random_offset(), _random_side() * _rng.randf_range(12.0, 32.0), _rng.randf_range(0.8, 1.5), true)

	for i in rock_count:
		_spawn_prop(_prop_scene("rock"), _random_offset(), _random_side() * _rng.randf_range(7.5, 26.0), _rng.randf_range(0.5, 1.8), true)

	for i in bush_count:
		_spawn_prop(_prop_scene("bush"), _random_offset(), _random_side() * _rng.randf_range(9.0, 30.0), _rng.randf_range(0.7, 1.4), true)

	for i in tire_stack_count:
		_spawn_prop(_prop_scene("tire_stack"), _random_offset(), _random_side() * _rng.randf_range(6.9, 9.8), _rng.randf_range(0.9, 1.15), true)

	for i in barrel_count:
		_spawn_prop(_prop_scene("barrel"), _random_offset(), _random_side() * _rng.randf_range(7.1, 10.5), _rng.randf_range(0.9, 1.15), true)

	for i in hay_bale_count:
		_spawn_prop(_prop_scene("hay_bale"), _random_offset(), _random_side() * _rng.randf_range(6.8, 9.5), _rng.randf_range(0.9, 1.1), true)

	for i in fence_count:
		var offset := _random_offset()
		var xform := _prop_transform_at(offset, _random_side() * _rng.randf_range(8.0, 11.5), false)
		if not _is_prop_spot_clear(offset, xform.origin):
			continue
		var fence := _prop_scene("fence").instantiate() as Node3D
		fence.transform = xform
		fence.rotate_y(_rng.randf_range(-0.08, 0.08))
		_generated.add_child(fence)

	for i in marker_posts_per_side:
		var t := float(i) / float(maxi(marker_posts_per_side - 1, 1))
		var offset := _length * t
		for side in [-1.0, 1.0]:
			var post := _prop_scene("marker_post").instantiate() as Node3D
			post.transform = _prop_transform_at(offset, side * (_road_width_at(offset) * 0.5 + 0.8), false)
			_generated.add_child(post)

## Spectators stand just off the road at a few corners.
func _place_ragdolls() -> void:
	var spots := [0.18, 0.27, 0.52, 0.62, 0.82, 0.92]
	for i in spots.size():
		var side := -1.0 if i % 2 == 0 else 1.0
		var offset := _length * float(spots[i])
		var ragdoll := _prop_scene("ragdoll").instantiate() as Node3D
		ragdoll.transform = _prop_transform_at(offset, side * (_road_width_at(offset) * 0.5 + 1.3), false)
		ragdoll.position.y -= 0.05
		_generated.add_child(ragdoll)

## Big, distant backdrop mountains (no collision).
func _build_mountains() -> void:
	for i in mountain_count:
		var mountain := _prop_scene("mountain").instantiate() as Node3D
		var lateral := _random_side() * _rng.randf_range(90.0, 160.0)
		mountain.transform = _prop_transform_at(_random_offset(), lateral, false)
		var wide := _rng.randf_range(45.0, 80.0)
		mountain.scale = Vector3(wide, _rng.randf_range(35.0, 68.0), wide)
		mountain.rotate_y(_rng.randf_range(0.0, TAU))
		_generated.add_child(mountain)

func _random_offset() -> float:
	return _rng.randf_range(0.0, _length)

func _random_side() -> float:
	return -1.0 if _rng.randf() < 0.5 else 1.0

## Keep props off other parts of the road. This matters on switchback maps,
## where two legs can be close together. Props beside their own leg are fine.
func _is_prop_spot_clear(offset: float, pos: Vector3) -> bool:
	var closest_offset := _curve.get_closest_offset(pos)
	if absf(closest_offset - offset) < 25.0:
		return true
	var closest := _curve.get_closest_point(pos)
	var clearance := _road_width_at(offset) * 0.5 + shoulder_width + 1.0
	return pos.distance_to(closest) >= clearance

func _build_guard_rails() -> void:
	_build_guard_rail_side(-1.0)
	_build_guard_rail_side(1.0)

func _build_guard_rail_side(side: float) -> void:
	var steps := maxi(1, ceili(_length / sample_step))
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in steps:
		var o0 := _length * float(i) / float(steps)
		var o1 := _length * float(i + 1) / float(steps)
		var f0 := _frame_at(o0)
		var f1 := _frame_at(o1)
		var right0: Vector3 = f0["right"]
		var right1: Vector3 = f1["right"]
		var edge0 := _road_width_at(o0) * 0.5
		var edge1 := _road_width_at(o1) * 0.5
		var base0: Vector3 = (f0["position"] as Vector3) + right0 * side * edge0
		var base1: Vector3 = (f1["position"] as Vector3) + right1 * side * edge1
		var top0: Vector3 = base0 + Vector3.UP * guard_rail_height
		var top1: Vector3 = base1 + Vector3.UP * guard_rail_height
		var normal := right0 * side
		normal.y = 0.0
		normal = normal.normalized() if normal.length_squared() > 0.0001 else Vector3.RIGHT * side
		st.set_normal(normal)
		if side > 0.0:
			st.add_vertex(base0); st.add_vertex(top0); st.add_vertex(top1)
			st.add_vertex(base0); st.add_vertex(top1); st.add_vertex(base1)
		else:
			st.add_vertex(top0); st.add_vertex(base0); st.add_vertex(base1)
			st.add_vertex(top0); st.add_vertex(base1); st.add_vertex(top1)
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = guard_rail_color
	mat.roughness = 0.6
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mi.material_override = mat
	_generated.add_child(mi)
	if not Engine.is_editor_hint():
		_add_guard_rail_collision(side)

func _add_guard_rail_collision(side: float) -> void:
	var body := StaticBody3D.new()
	body.add_to_group("tarmac")
	var steps := maxi(1, ceili(_length / collision_step))
	for i in steps:
		var o0 := _length * float(i) / float(steps)
		var o1 := _length * float(i + 1) / float(steps)
		var f0 := _frame_at(o0)
		var f1 := _frame_at(o1)
		var edge0 := _road_width_at(o0) * 0.5
		var edge1 := _road_width_at(o1) * 0.5
		var base0: Vector3 = (f0["position"] as Vector3) + (f0["right"] as Vector3) * side * edge0
		var base1: Vector3 = (f1["position"] as Vector3) + (f1["right"] as Vector3) * side * edge1
		var mid0: Vector3 = base0 + Vector3.UP * guard_rail_height * 0.5
		var mid1: Vector3 = base1 + Vector3.UP * guard_rail_height * 0.5
		var center: Vector3 = (mid0 + mid1) * 0.5
		var forward: Vector3 = mid1 - mid0
		if forward.length_squared() < 0.0001:
			continue
		forward = forward.normalized()
		var basis := Basis.looking_at(forward, Vector3.UP)
		var box := BoxShape3D.new()
		box.size = Vector3(guard_rail_width, guard_rail_height, mid0.distance_to(mid1) + 0.1)
		var col := CollisionShape3D.new()
		col.shape = box
		col.transform = Transform3D(basis, center)
		body.add_child(col)
	_generated.add_child(body)

func _spawn_prop(scene: PackedScene, offset: float, lateral: float, scale_factor: float, random_yaw: bool) -> void:
	var xform := _prop_transform_at(offset, lateral, false)
	if not _is_prop_spot_clear(offset, xform.origin):
		return

	var prop := scene.instantiate() as Node3D
	prop.transform = xform
	prop.scale = Vector3.ONE * scale_factor
	if random_yaw:
		prop.rotate_y(_rng.randf_range(0.0, TAU))
	_generated.add_child(prop)
