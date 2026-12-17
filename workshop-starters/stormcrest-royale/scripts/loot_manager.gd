extends Node3D
## Spawns the island's loot and keeps track of every pickup.

const LOOT_SCENE := preload("res://scenes/loot.tscn")
const RARITY_WEIGHTS := [44, 27, 16, 9, 4]
const HIDDEN_RARITY_WEIGHTS := [14, 24, 28, 22, 12]
const WEAPON_WEIGHTS := {"pistol": 18, "smg": 22, "ar": 22, "shotgun": 20, "sniper": 18, "dmr": 12}
const AMMO_AMOUNTS := {"light": 36, "medium": 30, "shells": 8, "heavy": 6}

var loot_nodes: Array[Node3D] = []
var total_spawned := 0


func spawn_all(world, seed_rng: RandomNumberGenerator, target_count: int = 160) -> void:
	var points: Array = world.get_loot_points().duplicate()
	_shuffle(points, seed_rng)
	var chosen: Array[Dictionary] = []
	for point in points:
		if point.get("hidden", false) and point.get("tier", 0) > 0:
			chosen.append(point)
	var normal: Array[Dictionary] = []
	for point in points:
		if not point.get("hidden", false):
			normal.append(point)
	_shuffle(normal, seed_rng)
	for point in normal:
		if chosen.size() >= target_count:
			break
		chosen.append(point)
	for point in chosen:
		var tier := int(point.get("tier", 0))
		var data := _roll_item(seed_rng, tier)
		spawn_loot(point["pos"], data)
		total_spawned += 1


func spawn_loot(pos: Vector3, data: Dictionary) -> Node3D:
	var loot := LOOT_SCENE.instantiate()
	loot.configure(data)
	loot.position = Vector3(pos.x, 0.0, pos.z)
	add_child(loot)
	loot_nodes.append(loot)
	return loot


func spawn_drop(pos: Vector3, weapon_id: String, rarity: int, rng: RandomNumberGenerator) -> void:
	spawn_loot(pos, {
		"kind": "weapon", "weapon_id": weapon_id, "rarity": rarity,
		"display_name": Weapons.display_name(weapon_id, rarity),
	})
	var ammo_type := String(Weapons.get_def(weapon_id)["ammo"])
	spawn_loot(pos + Vector3(rng.randf_range(-0.6, 0.6), 0, rng.randf_range(-0.6, 0.6)), {
		"kind": "ammo", "weapon_id": ammo_type, "rarity": rarity,
		"amount": int(AMMO_AMOUNTS.get(ammo_type, 20)),
		"display_name": Weapons.AMMO_NAMES.get(ammo_type, "Ammo"),
	})
	if rng.randf() < 0.55:
		spawn_loot(pos + Vector3(rng.randf_range(-0.8, 0.8), 0, rng.randf_range(-0.8, 0.8)), {
			"kind": "bandage" if rng.randf() < 0.6 else "shield",
			"weapon_id": "", "rarity": rarity, "amount": 25 if rng.randf() < 0.6 else 50,
			"display_name": "Heal",
		})


func roll_loot(rng: RandomNumberGenerator, tier: int = 0) -> Dictionary:
	return _roll_item(rng, tier)


func _roll_item(rng: RandomNumberGenerator, tier: int) -> Dictionary:
	var kind_roll := rng.randf()
	var weapon_roll := rng.randf() * 100.0
	var weights := HIDDEN_RARITY_WEIGHTS if tier > 0 else RARITY_WEIGHTS
	var rarity := _weighted_index(weights, rng.randf() * 100.0)
	if kind_roll < 0.3:
		var weapon_id := _weighted_key(WEAPON_WEIGHTS, rng.randf() * 100.0)
		return {
			"kind": "weapon", "weapon_id": weapon_id, "rarity": rarity,
			"display_name": Weapons.display_name(weapon_id, rarity),
		}
	elif kind_roll < 0.57:
		var ammo_type: String = Weapons.get_def(_weighted_key(WEAPON_WEIGHTS, weapon_roll)).get("ammo", "light")
		var base: int = AMMO_AMOUNTS.get(ammo_type, 20)
		return {
			"kind": "ammo", "weapon_id": ammo_type, "rarity": rarity,
			"amount": base + rng.randi_range(-2, 6),
			"display_name": Weapons.AMMO_NAMES.get(ammo_type, "Ammo"),
		}
	elif kind_roll < 0.7:
		return {"kind": "health", "weapon_id": "", "rarity": rarity, "amount": 60, "display_name": "Medkit"}
	elif kind_roll < 0.83:
		return {"kind": "bandage", "weapon_id": "", "rarity": rarity, "amount": 25, "display_name": "Bandage"}
	elif kind_roll < 0.93:
		return {"kind": "shield", "weapon_id": "", "rarity": rarity, "amount": 50, "display_name": "Shield Potion"}
	else:
		var attach_ids := ["extended_mag", "grip", "laser", "muzzle_brake", "speed_loader"]
		var aid: String = attach_ids[rng.randi_range(0, attach_ids.size() - 1)]
		return {"kind": "attachment", "weapon_id": aid, "rarity": rarity, "display_name": Weapons.attachment_name(aid)}



func _weighted_index(weights: Array, roll: float) -> int:
	var total := 0
	for w in weights:
		total += int(w)
	var acc := 0.0
	for i in weights.size():
		acc += float(weights[i])
		if roll <= acc * 100.0 / float(total):
			return i
	return weights.size() - 1


func _weighted_key(weights: Dictionary, roll: float) -> String:
	var keys := weights.keys()
	var total := 0
	for k in keys:
		total += int(weights[k])
	var acc := 0.0
	for k in keys:
		acc += float(weights[k])
		if roll <= acc * 100.0 / float(total):
			return str(k)
	return str(keys[keys.size() - 1])


func _shuffle(arr: Array, rng: RandomNumberGenerator) -> void:
	for i in range(arr.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var tmp = arr[i]
		arr[i] = arr[j]
		arr[j] = tmp


func find_nearest(pos: Vector3, max_dist: float, kinds: Array = []) -> Node3D:
	var best: Node3D = null
	var best_dist := max_dist
	for loot in loot_nodes:
		if not is_instance_valid(loot) or loot.collected:
			continue
		if not kinds.is_empty() and not kinds.has(loot.kind):
			continue
		var d := loot.global_position.distance_to(pos)
		if d < best_dist:
			best_dist = d
			best = loot
	return best


func find_interactable(eye_pos: Vector3, forward: Vector3, max_dist: float = 3.6) -> Node3D:
	var best: Node3D = null
	var best_score := -1.0
	for loot in loot_nodes:
		if not is_instance_valid(loot) or loot.collected:
			continue
		var to_item := (loot.global_position + Vector3(0, 0.6, 0)) - eye_pos
		var dist := to_item.length()
		if dist > max_dist:
			continue
		var dot := forward.normalized().dot(to_item.normalized())
		if dot < 0.15:
			continue
		var score := dot - dist * 0.08
		if score > best_score:
			best_score = score
			best = loot
	return best


func remove_loot(loot: Node3D) -> void:
	if not is_instance_valid(loot):
		return
	loot.collected = true
	loot_nodes.erase(loot)
	loot.queue_free()
