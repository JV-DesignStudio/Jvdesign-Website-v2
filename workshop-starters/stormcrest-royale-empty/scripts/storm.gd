extends Node3D
## TODO Stage 7: six storm stages, shrinking wall, damage outside the circle
## and next-safe-zone selection inside the current circle.
const STAGES := []

func configure(_game_ref, _seed_rng: RandomNumberGenerator) -> void:
	pass

func start() -> void:
	pass

func is_outside(_pos: Vector3) -> bool:
	return false

func is_in_safe_zone(_pos: Vector3) -> bool:
	return true

func get_safe_center() -> Vector2:
	return Vector2.ZERO

func get_safe_radius() -> float:
	return 100.0

func get_status_text() -> String:
	return "Storm not built yet"

func get_stage_label() -> String:
	return "Zone 0 / 6"
