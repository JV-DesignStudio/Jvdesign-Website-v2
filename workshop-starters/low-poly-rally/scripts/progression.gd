extends Node
## progression.gd - persistent career save (credits, medals, upgrades).
##
## This is an autoload named Progression. It stores everything the career mode
## needs outside the project folder, so a new build keeps the player's save.
##
## active_event_id is deliberately NOT saved. It means "a career event is in
## progress right now". The HUD checks it when the stage finishes and clears it
## when the player leaves the stage.

const SAVE_PATH := "user://rally_career.cfg"

## Credits awarded for a first-time bronze/silver/gold medal.
const MEDAL_CREDITS := [0, 120, 220, 350]
## Later tiers pay more, so the upgrade shop keeps pace with difficulty.
const TIER_REWARD_MULT := [1.0, 1.5, 2.0, 2.6]
## Repeat finishes still pay something so a stage is never a waste of time.
const REPEAT_NEW_BEST := 0.4
const REPEAT_SAME := 0.15
const FIRST_FINISH_CREDIT := 30

const UPGRADES := {
	"engine": {
		"name": "Engine",
		"max": 3,
		"costs": [400, 900, 1600],
		"multipliers": [1.0, 1.08, 1.16, 1.25],
		"effect": "power",
	},
	"grip": {
		"name": "Tires",
		"max": 3,
		"costs": [350, 800, 1400],
		"multipliers": [1.0, 1.06, 1.12, 1.18],
		"effect": "grip",
	},
	"turbo": {
		"name": "Turbo",
		"max": 3,
		"costs": [300, 700, 1200],
		"multipliers": [1.0, 1.10, 1.20, 1.35],
		"effect": "nitro",
	},
}

var credits := 0
var bests: Dictionary = {}
var medals: Dictionary = {}
var completed: Dictionary = {}
var upgrades: Dictionary = {}
var active_event_id := ""

func _ready() -> void:
	load_save()

# ── Save / load ─────────────────────────────────────────────────────────────

func load_save() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return
	credits = int(cfg.get_value("career", "credits", 0))
	var loaded: Variant = cfg.get_value("career", "bests", {})
	if loaded is Dictionary:
		bests = loaded as Dictionary
	loaded = cfg.get_value("career", "medals", {})
	if loaded is Dictionary:
		medals = loaded as Dictionary
	loaded = cfg.get_value("career", "completed", {})
	if loaded is Dictionary:
		completed = loaded as Dictionary
	loaded = cfg.get_value("career", "upgrades", {})
	if loaded is Dictionary:
		upgrades = loaded as Dictionary

func save() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("career", "credits", credits)
	cfg.set_value("career", "bests", bests)
	cfg.set_value("career", "medals", medals)
	cfg.set_value("career", "completed", completed)
	cfg.set_value("career", "upgrades", upgrades)
	cfg.save(SAVE_PATH)

func reset_career() -> void:
	credits = 0
	bests.clear()
	medals.clear()
	completed.clear()
	upgrades.clear()
	active_event_id = ""
	save()

# ── Career progress ─────────────────────────────────────────────────────────

func get_credits() -> int:
	return credits

func add_credits(amount: int) -> void:
	credits += maxi(amount, 0)
	save()

func get_best(event_id: String) -> float:
	return float(bests.get(event_id, 0.0))

func get_medal(event_id: String) -> int:
	return int(medals.get(event_id, 0))

func is_completed(event_id: String) -> bool:
	return bool(completed.get(event_id, false))

func medals_in_tier(tier: int) -> int:
	var count := 0
	for event in CareerCatalog.events_in_tier(tier):
		if get_medal(str(event["id"])) > 0:
			count += 1
	return count

func is_tier_unlocked(tier: int) -> bool:
	if tier <= 0:
		return true
	return medals_in_tier(tier - 1) >= CareerCatalog.TIER_MEDALS_TO_UNLOCK

## Events unlock in order inside a tier. The first event of an unlocked tier is
## always available; each later event needs the one before it finished.
func is_event_unlocked(event_id: String) -> bool:
	var event := CareerCatalog.get_event(event_id)
	if event.is_empty():
		return false
	var tier := int(event.get("tier", 0))
	if not is_tier_unlocked(tier):
		return false
	var previous_done := true
	for candidate in CareerCatalog.events_in_tier(tier):
		if str(candidate["id"]) == event_id:
			return previous_done
		if not is_completed(str(candidate["id"])):
			previous_done = false
	return false

## Called by the HUD when a career stage finishes. Returns a result summary.
func record_result(event_id: String, time: float) -> Dictionary:
	var event := CareerCatalog.get_event(event_id)
	if event.is_empty():
		return {"medal": 0, "credits": 0, "new_best": false, "best": time, "targets": {}}

	var medal := CareerCatalog.medal_for_time(event, time)
	var targets := CareerCatalog.medal_targets(event)
	var previous_best := get_best(event_id)
	var previous_medal := get_medal(event_id)
	var was_completed := is_completed(event_id)
	var new_best := previous_best <= 0.0 or time < previous_best

	if new_best:
		bests[event_id] = time
	if medal > previous_medal:
		medals[event_id] = medal
	completed[event_id] = true

	var earned := 0
	if medal > 0:
		var tier := clampi(int(event.get("tier", 0)), 0, TIER_REWARD_MULT.size() - 1)
		var base := int(round(float(MEDAL_CREDITS[medal]) * float(TIER_REWARD_MULT[tier])))
		if medal > previous_medal:
			earned = base
		elif new_best:
			earned = int(round(float(base) * REPEAT_NEW_BEST))
		else:
			earned = int(round(float(base) * REPEAT_SAME))
	elif not was_completed:
		earned = FIRST_FINISH_CREDIT

	credits += maxi(earned, 0)
	save()

	return {
		"medal": medal,
		"credits": earned,
		"new_best": new_best,
		"best": get_best(event_id),
		"targets": targets,
	}

# ── Upgrade shop ────────────────────────────────────────────────────────────

func upgrade_level(upgrade_id: String) -> int:
	return int(upgrades.get(upgrade_id, 0))

func upgrade_max(upgrade_id: String) -> int:
	var data: Dictionary = UPGRADES.get(upgrade_id, {})
	return int(data.get("max", 0))

func upgrade_cost(upgrade_id: String) -> int:
	var data: Dictionary = UPGRADES.get(upgrade_id, {})
	if data.is_empty():
		return -1
	var level := upgrade_level(upgrade_id)
	if level >= int(data.get("max", 0)):
		return -1
	var costs: Array = data.get("costs", [])
	if level < 0 or level >= costs.size():
		return -1
	return int(costs[level])

func can_buy_upgrade(upgrade_id: String) -> bool:
	var cost := upgrade_cost(upgrade_id)
	return cost >= 0 and credits >= cost

func buy_upgrade(upgrade_id: String) -> bool:
	if not can_buy_upgrade(upgrade_id):
		return false
	credits -= upgrade_cost(upgrade_id)
	upgrades[upgrade_id] = upgrade_level(upgrade_id) + 1
	save()
	return true

func upgrade_multiplier(upgrade_id: String) -> float:
	var data: Dictionary = UPGRADES.get(upgrade_id, {})
	if data.is_empty():
		return 1.0
	var multipliers: Array = data.get("multipliers", [1.0])
	var level := clampi(upgrade_level(upgrade_id), 0, multipliers.size() - 1)
	return float(multipliers[level])

func upgrade_name(upgrade_id: String) -> String:
	var data: Dictionary = UPGRADES.get(upgrade_id, {})
	return str(data.get("name", upgrade_id.capitalize()))

func upgrade_effect_text(upgrade_id: String) -> String:
	var data: Dictionary = UPGRADES.get(upgrade_id, {})
	var effect := str(data.get("effect", ""))
	var percent := roundi((upgrade_multiplier(upgrade_id) - 1.0) * 100.0)
	return "+%d%% %s" % [percent, effect]

func engine_multiplier() -> float:
	return upgrade_multiplier("engine")

func grip_multiplier() -> float:
	return upgrade_multiplier("grip")

func nitro_multiplier() -> float:
	return upgrade_multiplier("turbo")
