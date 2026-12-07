extends RefCounted
class_name CareerCatalog
## career_catalog.gd - the career ladder: 3 tiers x 4 events.
##
## Events point at the existing stage scenes. Medal targets are calculated from
## the baked length of each stage and a target average speed, so they stay fair
## if a route is edited in the TrackBuilder.
##
## Medal values: 0 = none, 1 = bronze, 2 = silver, 3 = gold.

const TIER_NAMES := ["Rookie", "Pro", "Master", "Legend"]
## Medals needed in the previous tier before the next tier opens.
const TIER_MEDALS_TO_UNLOCK := 2

## Target average speed in metres per second, easiest (bronze) to hardest (gold).
const TIER_PACES := [
	{"bronze": 9.5, "silver": 11.5, "gold": 13.5},
	{"bronze": 11.5, "silver": 13.5, "gold": 15.5},
	{"bronze": 13.5, "silver": 15.5, "gold": 17.5},
	{"bronze": 15.0, "silver": 17.0, "gold": 19.0},
]

const EVENTS := [
	{"id": "rookie_sprint", "tier": 0, "name": "First Sprint", "stage": "res://scenes/rally_stage.tscn"},
	{"id": "rookie_rain", "tier": 0, "name": "Rain Dance", "stage": "res://scenes/rally_stage_2.tscn"},
	{"id": "rookie_custom", "tier": 0, "name": "Backroad Blast", "stage": "res://scenes/rally_stage_custom.tscn"},
	{"id": "rookie_dusk", "tier": 0, "name": "Dusk Run", "stage": "res://scenes/rally_stage_3.tscn"},
	{"id": "pro_sprint", "tier": 1, "name": "Sprint Pro", "stage": "res://scenes/rally_stage.tscn"},
	{"id": "pro_rain", "tier": 1, "name": "Wet Grip", "stage": "res://scenes/rally_stage_2.tscn"},
	{"id": "pro_dusk", "tier": 1, "name": "Switchback Pro", "stage": "res://scenes/rally_stage_3.tscn"},
	{"id": "pro_custom", "tier": 1, "name": "Custom Pro", "stage": "res://scenes/rally_stage_custom.tscn"},
	{"id": "master_sprint", "tier": 2, "name": "Sprint Master", "stage": "res://scenes/rally_stage.tscn"},
	{"id": "master_rain", "tier": 2, "name": "Storm Chaser", "stage": "res://scenes/rally_stage_2.tscn"},
	{"id": "master_dusk", "tier": 2, "name": "Switchback Master", "stage": "res://scenes/rally_stage_3.tscn"},
	{"id": "master_custom", "tier": 2, "name": "Custom Master", "stage": "res://scenes/rally_stage_custom.tscn"},
	{"id": "legend_coastal", "tier": 3, "name": "Coastal Legend", "stage": "res://scenes/rally_stage_coastal.tscn"},
	{"id": "legend_alpine", "tier": 3, "name": "Alpine Legend", "stage": "res://scenes/rally_stage_alpine.tscn"},
	{"id": "legend_desert", "tier": 3, "name": "Desert Legend", "stage": "res://scenes/rally_stage_desert.tscn"},
	{"id": "legend_sprint", "tier": 3, "name": "Ultimate Sprint", "stage": "res://scenes/rally_stage.tscn"},
]

static func get_events() -> Array:
	return EVENTS

static func get_event(event_id: String) -> Dictionary:
	for event in EVENTS:
		if str(event["id"]) == event_id:
			return event
	return {}

static func events_in_tier(tier: int) -> Array:
	var out: Array = []
	for event in EVENTS:
		if int(event["tier"]) == tier:
			out.append(event)
	return out

static func tier_name(tier: int) -> String:
	if tier < 0 or tier >= TIER_NAMES.size():
		return "Unknown"
	return str(TIER_NAMES[tier])

static func stage_entry(stage_path: String) -> Dictionary:
	for entry in StageCatalog.get_entries():
		if str(entry["path"]) == stage_path:
			return entry
	return {}

static func stage_name(event: Dictionary) -> String:
	var entry := stage_entry(str(event.get("stage", "")))
	if not entry.is_empty():
		return str(entry["name"])
	return str(event.get("stage", "")).get_file().get_basename().replace("_", " ").capitalize()

static func medal_targets(event: Dictionary) -> Dictionary:
	var entry := stage_entry(str(event.get("stage", "")))
	var length := float(entry.get("length", 0.0))
	if length <= 0.0:
		return {"gold": 0.0, "silver": 0.0, "bronze": 0.0}
	var tier := clampi(int(event.get("tier", 0)), 0, TIER_PACES.size() - 1)
	var paces: Dictionary = TIER_PACES[tier]
	return {
		"gold": length / float(paces["gold"]),
		"silver": length / float(paces["silver"]),
		"bronze": length / float(paces["bronze"]),
	}

static func medal_for_time(event: Dictionary, time: float) -> int:
	if time <= 0.0:
		return 0
	var targets := medal_targets(event)
	if float(targets["gold"]) <= 0.0:
		return 0
	if time <= float(targets["gold"]):
		return 3
	if time <= float(targets["silver"]):
		return 2
	if time <= float(targets["bronze"]):
		return 1
	return 0

static func medal_name(medal: int) -> String:
	match medal:
		3:
			return "GOLD"
		2:
			return "SILVER"
		1:
			return "BRONZE"
		_:
			return "--"

static func medal_color(medal: int) -> Color:
	match medal:
		3:
			return Color(1.0, 0.84, 0.25)
		2:
			return Color(0.82, 0.86, 0.92)
		1:
			return Color(0.82, 0.52, 0.28)
		_:
			return Color(0.55, 0.6, 0.66)

static func format_targets(event: Dictionary) -> String:
	var targets := medal_targets(event)
	return "Gold %s   Silver %s   Bronze %s" % [
		StageCatalog.format_best(float(targets["gold"])),
		StageCatalog.format_best(float(targets["silver"])),
		StageCatalog.format_best(float(targets["bronze"])),
	]
