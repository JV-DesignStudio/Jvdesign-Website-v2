extends Node3D
## TODO Stage 6: spawn 160 loot items using rarity weights, hidden weights,
## weapon weights and ammo amounts.
var loot_nodes: Array[Node3D] = []
var total_spawned := 0

func spawn_all(_world, _seed_rng: RandomNumberGenerator, _target_count: int = 160) -> void:
	pass

func spawn_loot(_pos: Vector3, data: Dictionary) -> Node3D:
	var loot := load("res://scenes/loot.tscn").instantiate()
	loot.configure(data)
	add_child(loot)
	loot_nodes.append(loot)
	return loot

func find_nearest(_pos: Vector3, _max_dist: float, _kinds: Array = []) -> Node3D:
	return null

func find_interactable(_eye_pos: Vector3, _forward: Vector3, _max_dist: float = 3.6) -> Node3D:
	return null

func remove_loot(loot: Node3D) -> void:
	if is_instance_valid(loot):
		loot.collected = true
		loot.queue_free()
