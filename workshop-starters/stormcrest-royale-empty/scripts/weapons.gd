class_name Weapons
extends RefCounted
## TODO Stage 3: add RARITIES (five rarities with colour and multiplier)
## and DEFS for pistol, smg, ar, shotgun and sniper, including spread, bloom,
## recoil, falloff and pellets.
const RARITIES := []
const DEFS := {}
const AMMO_NAMES := {}
const WEAPON_IDS := []

static func get_def(_weapon_id: String) -> Dictionary:
	return {}

static func rarity(_index: int) -> Dictionary:
	return {}

static func display_name(weapon_id: String, rarity_index: int) -> String:
	return "%s %s" % [rarity_index, weapon_id]
