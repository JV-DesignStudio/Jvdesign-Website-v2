extends Node3D
## TODO Stage 1: build the island ground, ocean, sky and one landmark.
## TODO Stage 5: add the 14 landmarks, buildings, furnished interiors, road
## lamps, benches, barrels, bushes/flowers, clouds and a turning windmill,
## spawn points, and bake the NavigationMesh with NavigationServer3D.
const POI_DEFS := []

func build(_seed_value: int = 0) -> void:
	pass

func get_pois() -> Array[Dictionary]:
	return []

func get_spawn_points() -> Array[Vector3]:
	return []

func get_loot_points() -> Array[Dictionary]:
	return []

func get_random_safe_point(_center: Vector2, _radius: float) -> Vector3:
	return Vector3.ZERO

func get_island_radius() -> float:
	return 140.0

func get_play_radius() -> float:
	return 135.0

func is_in_water(_pos: Vector3) -> bool:
	return false

func clamp_to_island(pos: Vector3) -> Vector3:
	return pos

func find_cover_point(from_pos: Vector3, _threat_pos: Vector3, _max_radius: float = 9.0) -> Vector3:
	return from_pos

func refresh_quality() -> void:
	pass

func _process(_delta: float) -> void:
	pass
