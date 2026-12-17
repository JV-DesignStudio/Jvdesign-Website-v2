class_name Weapons
extends RefCounted
## Every weapon and rarity in Stormcrest Royale lives in this one file.
## Add a new weapon by adding a new entry to DEFS, then give it a model in
## player.gd (_build_viewmodel) and a sound in sound.gd.

const RARITIES := [
	{"name": "Common", "color": Color(0.84, 0.87, 0.9), "mult": 1.0, "mag_mult": 1.0, "recoil_mult": 1.0, "spread_mult": 1.0, "reload_mult": 1.0, "head_mult": 1.0, "perk": "Standard"},
	{"name": "Uncommon", "color": Color(0.35, 0.9, 0.47), "mult": 1.12, "mag_mult": 1.08, "recoil_mult": 0.95, "spread_mult": 0.96, "reload_mult": 0.95, "head_mult": 1.05, "perk": "Steady"},
	{"name": "Rare", "color": Color(0.3, 0.63, 1.0), "mult": 1.25, "mag_mult": 1.18, "recoil_mult": 0.88, "spread_mult": 0.9, "reload_mult": 0.9, "head_mult": 1.12, "perk": "Precise"},
	{"name": "Epic", "color": Color(0.74, 0.42, 1.0), "mult": 1.42, "mag_mult": 1.32, "recoil_mult": 0.8, "spread_mult": 0.82, "reload_mult": 0.84, "head_mult": 1.22, "perk": "High Caliber"},
	{"name": "Legendary", "color": Color(1.0, 0.76, 0.2), "mult": 1.65, "mag_mult": 1.5, "recoil_mult": 0.7, "spread_mult": 0.72, "reload_mult": 0.78, "head_mult": 1.35, "perk": "Mythic"},
]
const BASE_HEADSHOT_MULT := 2.0

const DEFS := {
	"pistol": {
		"name": "Pepper Pistol",
		"damage": 21.0,
		"range": 70.0,
		"mag": 12,
		"fire_rate": 4.5,
		"reload": 1.3,
		"recoil": 0.03,
		"spread": 0.012,
		"bloom": 0.8,
		"falloff": 0.28,
		"pellets": 1,
		"auto": false,
		"ammo": "light",
		"color": Color(1.0, 0.78, 0.25),
		"body": Color(0.25, 0.28, 0.36),
	},
	"smg": {
		"name": "Zippy SMG",
		"damage": 14.0,
		"range": 72.0,
		"mag": 32,
		"fire_rate": 13.0,
		"reload": 1.7,
		"recoil": 0.02,
		"spread": 0.022,
		"bloom": 0.6,
		"falloff": 0.4,
		"pellets": 1,
		"auto": true,
		"ammo": "light",
		"color": Color(0.72, 0.42, 1.0),
		"body": Color(0.2, 0.22, 0.3),
	},
	"ar": {
		"name": "Ranger AR",
		"damage": 24.0,
		"range": 135.0,
		"mag": 30,
		"fire_rate": 8.0,
		"reload": 2.0,
		"recoil": 0.026,
		"spread": 0.014,
		"bloom": 0.55,
		"falloff": 0.32,
		"pellets": 1,
		"auto": true,
		"ammo": "medium",
		"color": Color(0.25, 0.85, 0.8),
		"body": Color(0.22, 0.26, 0.32),
	},
	"shotgun": {
		"name": "Boomstick",
		"damage": 12.0,
		"range": 34.0,
		"mag": 5,
		"fire_rate": 1.1,
		"reload": 2.6,
		"recoil": 0.072,
		"spread": 0.062,
		"bloom": 0.9,
		"falloff": 0.65,
		"pellets": 8,
		"auto": false,
		"ammo": "shells",
		"color": Color(1.0, 0.5, 0.22),
		"body": Color(0.32, 0.22, 0.16),
	},
	"sniper": {
		"name": "Starlight Sniper",
		"damage": 95.0,
		"range": 260.0,
		"mag": 5,
		"fire_rate": 0.85,
		"reload": 2.6,
		"recoil": 0.09,
		"spread": 0.003,
		"bloom": 0.45,
		"falloff": 0.12,
		"pellets": 1,
		"auto": false,
		"ammo": "heavy",
		"color": Color(0.38, 0.72, 1.0),
		"body": Color(0.18, 0.24, 0.42),
	},
	"dmr": {
		"name": "Crestfall DMR",
		"damage": 46.0,
		"range": 190.0,
		"mag": 8,
		"fire_rate": 1.8,
		"reload": 2.2,
		"recoil": 0.06,
		"spread": 0.006,
		"bloom": 0.35,
		"falloff": 0.15,
		"pellets": 1,
		"auto": false,
		"ammo": "heavy",
		"color": Color(0.3, 0.92, 0.78),
		"body": Color(0.16, 0.28, 0.24),
	},
}

const AMMO_NAMES := {
	"light": "Light Ammo",
	"medium": "Medium Ammo",
	"shells": "Shells",
	"heavy": "Heavy Ammo",
}

const WEAPON_IDS := ["pistol", "smg", "ar", "shotgun", "sniper", "dmr"]
const ATTACHMENTS := {
	"extended_mag": {"name": "Extended Mag", "color": Color(0.95, 0.78, 0.32)},
	"grip": {"name": "Tactical Grip", "color": Color(0.45, 0.88, 0.62)},
	"laser": {"name": "Laser Sight", "color": Color(0.35, 0.85, 1.0)},
	"muzzle_brake": {"name": "Muzzle Brake", "color": Color(1.0, 0.55, 0.35)},
	"speed_loader": {"name": "Speed Loader", "color": Color(0.85, 0.55, 1.0)},
}

const ATTACHMENT_DESCS := {
	"extended_mag": "+50% magazine size",
	"grip": "-28% recoil and -35% bloom",
	"laser": "-35% spread and a visible beam",
	"muzzle_brake": "-40% recoil and smaller kick",
	"speed_loader": "-32% reload time",
}


static func attachment_name(id: String) -> String:
	return str(ATTACHMENTS.get(id, {}).get("name", id))


static func attachment_desc(id: String) -> String:
	return str(ATTACHMENT_DESCS.get(id, "effect active"))
const SKIN_IDS := ["standard", "gilded", "crimson", "arctic", "storm"]
const SKINS := {
	"standard": {"name": "Standard", "points": 0, "accent": null, "body": null},
	"gilded": {"name": "Gilded", "points": 300, "accent": Color(1.0, 0.82, 0.3), "body": Color(0.34, 0.27, 0.16)},
	"crimson": {"name": "Crimson Edge", "points": 800, "accent": Color(1.0, 0.3, 0.28), "body": Color(0.32, 0.14, 0.15)},
	"arctic": {"name": "Arctic Camo", "points": 1500, "accent": Color(0.8, 0.95, 1.0), "body": Color(0.28, 0.38, 0.48)},
	"storm": {"name": "Stormforged", "points": 2500, "accent": Color(0.72, 0.42, 1.0), "body": Color(0.22, 0.16, 0.34)},
}


static func get_def(weapon_id: String) -> Dictionary:
	return DEFS.get(weapon_id, DEFS["pistol"])


static func rarity(index: int) -> Dictionary:
	return RARITIES[clampi(index, 0, RARITIES.size() - 1)]


static func rarity_index_for_color(index: int) -> int:
	return clampi(index, 0, RARITIES.size() - 1)


static func display_name(weapon_id: String, rarity_index: int) -> String:
	return "%s %s" % [rarity(rarity_index)["name"], get_def(weapon_id)["name"]]


static func skin_required_points(skin_id: String) -> int:
	var skin: Dictionary = SKINS.get(skin_id, SKINS["standard"])
	return int(skin["points"])


static func headshot_multiplier(rarity_index: int) -> float:
	return BASE_HEADSHOT_MULT * float(rarity(rarity_index).get("head_mult", 1.0))


static func mag_size(base_mag: int, rarity_index: int, extended_mag: bool = false) -> int:
	var mag := float(base_mag) * float(rarity(rarity_index).get("mag_mult", 1.0))
	if extended_mag:
		mag *= 1.5
	return maxi(1, int(ceil(mag)))


static func power_score(weapon_id: String, rarity_index: int) -> float:
	var def := get_def(weapon_id)
	var rar := rarity(rarity_index)
	var dps := float(def["damage"]) * float(def["pellets"]) * float(def["fire_rate"])
	var mag_bonus := 1.0 + (float(rar.get("mag_mult", 1.0)) - 1.0) * 0.35
	var control_bonus := 1.0 + (1.0 - float(rar.get("recoil_mult", 1.0))) * 0.35
	var head_bonus := 1.0 + (float(rar.get("head_mult", 1.0)) - 1.0) * 0.5
	return dps * float(rar["mult"]) * mag_bonus * control_bonus * head_bonus
