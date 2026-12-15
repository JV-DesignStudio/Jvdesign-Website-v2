extends Node3D
## TODO Stage 6: one pickup with a glow ring, rarity beam and item model.
var kind := "weapon"
var weapon_id := "pistol"
var rarity := 0
var amount := 0
var collected := false
var display_name := "Loot"

func configure(data: Dictionary) -> void:
	kind = data.get("kind", "weapon")
	weapon_id = data.get("weapon_id", "pistol")
	rarity = int(data.get("rarity", 0))
	amount = int(data.get("amount", 0))
	display_name = data.get("display_name", "Loot")

func get_pickup_text() -> String:
	return display_name
