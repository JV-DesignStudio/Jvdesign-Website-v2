extends Node3D
class_name WorldDecorator
## world_decorator.gd - dresses the greybox stage with simple low-poly props.
##
## WHY USE A DECORATOR?
## --------------------
## Hand-placing 100 trees in the editor is slow and makes the scene file huge.
## Instead, this node spawns them in _ready() from a fixed random seed.
## The seed means the same forest appears every run, so lap times stay fair.
##
## All props are Godot primitives (boxes, cylinders and spheres), so this
## project still opens with no external art files. Open a prop scene in
## scenes/props/ to see how each one is built.

const PINE_TREE := preload("res://scenes/props/pine_tree.tscn")
const ROCK := preload("res://scenes/props/rock.tscn")
const HAY_BALE := preload("res://scenes/props/hay_bale.tscn")
const FENCE := preload("res://scenes/props/fence.tscn")
const MARKER_POST := preload("res://scenes/props/marker_post.tscn")
const MOUNTAIN := preload("res://scenes/props/mountain.tscn")

## The grass box is 0.2 thick and centred at y = -0.15, so its top is -0.05.
## Props sit on that surface instead of floating at y = 0.
const GROUND_Y := -0.05

@export_group("Stage bounds")
## Z position of the start of the stage.
@export var front_z := 24.0
## Z position of the finish end of the stage.
@export var back_z := -232.0
## The road is this many metres from the centre line.
@export var road_half_width := 5.0

@export_group("How many props")
@export var tree_count := 70
@export var rock_count := 34
@export var hay_bale_count := 14
@export var fence_count := 18
@export var marker_posts_per_side := 20
@export var mountain_count := 7

@export_group("Random layout")
## Change this number to grow a completely different forest.
@export var world_seed := 7331

var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.seed = world_seed
	_scatter_trees()
	_scatter_rocks()
	_scatter_hay_bales()
	_scatter_fences()
	_build_marker_posts()
	_build_mountains()

## Return -1 or +1 so props appear on both sides of the road.
func _random_side() -> float:
	return -1.0 if _rng.randf() < 0.5 else 1.0

func _scatter_trees() -> void:
	for i in tree_count:
		var x := _random_side() * _rng.randf_range(12.0, 34.0)
		var z := _rng.randf_range(back_z, front_z)
		_spawn_prop(PINE_TREE, Vector3(x, GROUND_Y, z), _rng.randf_range(0.8, 1.5))

func _scatter_rocks() -> void:
	for i in rock_count:
		var x := _random_side() * _rng.randf_range(7.5, 28.0)
		var z := _rng.randf_range(back_z, front_z)
		_spawn_prop(ROCK, Vector3(x, GROUND_Y, z), _rng.randf_range(0.5, 1.8))

func _scatter_hay_bales() -> void:
	for i in hay_bale_count:
		# Hay bales sit close to the road, like real rally corner markers.
		var x := _random_side() * _rng.randf_range(6.8, 9.5)
		var z := _rng.randf_range(back_z, front_z)
		_spawn_prop(HAY_BALE, Vector3(x, GROUND_Y, z), _rng.randf_range(0.9, 1.1))

func _scatter_fences() -> void:
	for i in fence_count:
		var fence := FENCE.instantiate() as Node3D
		fence.position = Vector3(
			_random_side() * _rng.randf_range(8.0, 11.5),
			GROUND_Y,
			_rng.randf_range(back_z, front_z)
		)
		# The fence is built along Z, so only a tiny random twist is needed.
		fence.rotation.y = _rng.randf_range(-0.08, 0.08)
		add_child(fence)

func _build_marker_posts() -> void:
	# A neat line of markers on each side, evenly spaced from A to B.
	for side in [-1.0, 1.0]:
		for i in marker_posts_per_side:
			var t := float(i) / float(marker_posts_per_side - 1)
			var post := MARKER_POST.instantiate() as Node3D
			post.position = Vector3(
				side * (road_half_width + 0.8),
				GROUND_Y,
				lerpf(front_z, back_z, t)
			)
			add_child(post)

func _build_mountains() -> void:
	# Fixed, far-away positions. They are pure background scenery.
	var spots := [
		Vector3(-170.0, 0.0, -300.0),
		Vector3(-90.0, 0.0, -330.0),
		Vector3(-10.0, 0.0, -360.0),
		Vector3(70.0, 0.0, -330.0),
		Vector3(160.0, 0.0, -300.0),
		Vector3(-210.0, 0.0, -250.0),
		Vector3(210.0, 0.0, -260.0),
	]
	var count := mini(mountain_count, spots.size())
	for i in count:
		var mountain := MOUNTAIN.instantiate() as Node3D
		mountain.position = spots[i]
		mountain.position.y = GROUND_Y
		var wide := _rng.randf_range(45.0, 80.0)
		mountain.scale = Vector3(wide, _rng.randf_range(35.0, 68.0), wide)
		mountain.rotation.y = _rng.randf_range(0.0, TAU)
		add_child(mountain)

## Instance a prop, place it, give it a random yaw and a uniform scale.
func _spawn_prop(scene: PackedScene, position: Vector3, scale_factor: float) -> void:
	var prop := scene.instantiate() as Node3D
	prop.position = position
	prop.rotation.y = _rng.randf_range(0.0, TAU)
	prop.scale = Vector3.ONE * scale_factor
	add_child(prop)
