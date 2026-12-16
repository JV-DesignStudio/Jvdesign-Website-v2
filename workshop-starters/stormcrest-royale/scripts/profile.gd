extends Node
## Local ranger profile: XP, levels, lifetime stats, daily contracts and medals.
## Everything is saved on this device in user://stormcrest_profile.cfg.

const PATH := "user://stormcrest_profile.cfg"
const XP_PER_LEVEL := 300
const DAILY_COUNT := 3
const BANNER_IDS := ["default", "gold", "storm", "champion"]
const BANNERS := {
	"default": {"name": "Crest Green", "color": Color(0.26, 0.72, 0.52)},
	"gold": {"name": "Gold Ranger", "color": Color(1.0, 0.82, 0.3), "level": 3},
	"storm": {"name": "Storm Violet", "color": Color(0.72, 0.42, 1.0), "level": 5},
	"champion": {"name": "Champion Blue", "color": Color(0.3, 0.8, 1.0), "champion": true},
}

const CHALLENGES := {
	"kills3": {"title": "Sharp Shooter", "desc": "Eliminate 3 rivals", "stat": "kills", "target": 3.0, "xp": 150},
	"win": {"title": "Last Ranger", "desc": "Win a match", "stat": "wins", "target": 1.0, "xp": 300},
	"slides5": {"title": "Ice Skater", "desc": "Slide 5 times", "stat": "slides", "target": 5.0, "xp": 120},
	"loot12": {"title": "Treasure Hunter", "desc": "Pick up 12 items", "stat": "loot", "target": 12.0, "xp": 150},
	"headshots2": {"title": "Precision", "desc": "Land 2 headshots", "stat": "headshots", "target": 2.0, "xp": 180},
	"top10": {"title": "Survivor", "desc": "Finish in the top 10", "stat": "top10", "target": 1.0, "xp": 120},
	"shields2": {"title": "Shield Up", "desc": "Drink 2 shield potions", "stat": "shields", "target": 2.0, "xp": 120},
	"damage600": {"title": "Heavy Hitter", "desc": "Deal 600 damage", "stat": "damage", "target": 600.0, "xp": 160},
}

var total_matches := 0
var wins := 0
var top10_finishes := 0
var weapon_points: Dictionary = {}
var best_placement := 0
var total_kills := 0
var total_damage := 0.0
var total_loot := 0
var total_slides := 0
var total_headshots := 0
var win_streak := 0
var best_win_streak := 0
var xp := 0
var daily_date := ""
var daily_ids: Array[String] = []
var daily_progress: Dictionary = {}
var daily_done: Dictionary = {}
var daily_completed_total := 0
var banner_id := "default"
var practice_next := false


func _ready() -> void:
	load_profile()
	ensure_daily()


func _today() -> String:
	return Time.get_date_string_from_system()


func ensure_daily() -> void:
	var today := _today()
	if daily_date == today and daily_ids.size() == DAILY_COUNT:
		return
	daily_date = today
	daily_ids.clear()
	daily_progress.clear()
	daily_done.clear()
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(today)
	var pool: Array = CHALLENGES.keys()
	for i in DAILY_COUNT:
		if pool.is_empty():
			break
		var idx := rng.randi_range(0, pool.size() - 1)
		var id := str(pool[idx])
		pool.remove_at(idx)
		daily_ids.append(id)
		daily_progress[id] = 0.0
		daily_done[id] = false
	save_profile()


func load_profile() -> void:
	var config := ConfigFile.new()
	if config.load(PATH) != OK:
		return
	total_matches = int(config.get_value("stats", "matches", 0))
	wins = int(config.get_value("stats", "wins", 0))
	top10_finishes = int(config.get_value("stats", "top10", 0))
	best_placement = int(config.get_value("stats", "best_placement", 0))
	total_kills = int(config.get_value("stats", "kills", 0))
	total_damage = float(config.get_value("stats", "damage", 0.0))
	total_loot = int(config.get_value("stats", "loot", 0))
	total_slides = int(config.get_value("stats", "slides", 0))
	total_headshots = int(config.get_value("stats", "headshots", 0))
	win_streak = int(config.get_value("stats", "win_streak", 0))
	best_win_streak = int(config.get_value("stats", "best_win_streak", 0))
	var saved_weapon_points = config.get_value("weapons", "points", {})
	weapon_points = saved_weapon_points if typeof(saved_weapon_points) == TYPE_DICTIONARY else {}
	for wid in Weapons.WEAPON_IDS:
		weapon_points[wid] = int(weapon_points.get(wid, 0))
	xp = int(config.get_value("progress", "xp", 0))
	var saved_banner := str(config.get_value("cosmetics", "banner", "default"))
	banner_id = saved_banner if BANNERS.has(saved_banner) else "default"
	daily_completed_total = int(config.get_value("cosmetics", "daily_completed", 0))
	daily_date = str(config.get_value("daily", "date", ""))
	daily_ids.clear()
	var saved_ids: Array = config.get_value("daily", "ids", [])
	for id in saved_ids:
		var sid := str(id)
		if CHALLENGES.has(sid) and not daily_ids.has(sid):
			daily_ids.append(sid)
	var saved_progress = config.get_value("daily", "progress", {})
	var saved_done = config.get_value("daily", "done", {})
	daily_progress = saved_progress if typeof(saved_progress) == TYPE_DICTIONARY else {}
	daily_done = saved_done if typeof(saved_done) == TYPE_DICTIONARY else {}
	for id in daily_ids:
		daily_progress[id] = float(daily_progress.get(id, 0.0))
		daily_done[id] = bool(daily_done.get(id, false))


func save_profile() -> void:
	var config := ConfigFile.new()
	config.set_value("stats", "matches", total_matches)
	config.set_value("stats", "wins", wins)
	config.set_value("stats", "top10", top10_finishes)
	config.set_value("stats", "best_placement", best_placement)
	config.set_value("stats", "kills", total_kills)
	config.set_value("stats", "damage", total_damage)
	config.set_value("stats", "loot", total_loot)
	config.set_value("stats", "slides", total_slides)
	config.set_value("stats", "headshots", total_headshots)
	config.set_value("stats", "win_streak", win_streak)
	config.set_value("stats", "best_win_streak", best_win_streak)
	config.set_value("weapons", "points", weapon_points)
	config.set_value("progress", "xp", xp)
	config.set_value("daily", "date", daily_date)
	config.set_value("daily", "ids", daily_ids)
	config.set_value("daily", "progress", daily_progress)
	config.set_value("daily", "done", daily_done)
	config.set_value("cosmetics", "banner", banner_id)
	config.set_value("cosmetics", "daily_completed", daily_completed_total)
	config.save(PATH)


func get_weapon_points(weapon_id: String) -> int:
	return int(weapon_points.get(weapon_id, 0))


func get_weapon_level(weapon_id: String) -> int:
	var pts := get_weapon_points(weapon_id)
	var level := 1
	for skin_id in Weapons.SKIN_IDS:
		if skin_id == "standard":
			continue
		if pts >= Weapons.skin_required_points(skin_id):
			level += 1
	return level


func is_weapon_skin_unlocked(weapon_id: String, skin_id: String) -> bool:
	if skin_id == "standard":
		return true
	return get_weapon_points(weapon_id) >= Weapons.skin_required_points(skin_id)


func get_weapon_next_skin(weapon_id: String) -> Dictionary:
	var pts := get_weapon_points(weapon_id)
	for skin_id in Weapons.SKIN_IDS:
		var req := Weapons.skin_required_points(skin_id)
		if pts < req:
			var skin: Dictionary = Weapons.SKINS[skin_id]
			return {"id": skin_id, "name": str(skin["name"]), "points": req, "remaining": req - pts}
	return {}


func get_level() -> int:
	return 1 + int(xp / XP_PER_LEVEL)


func get_level_into() -> int:
	return xp % XP_PER_LEVEL


func get_level_progress() -> float:
	return float(xp % XP_PER_LEVEL) / float(XP_PER_LEVEL)


func get_title() -> String:
	var level := get_level()
	if level >= 12:
		return "Island Legend"
	if level >= 8:
		return "Storm Veteran"
	if level >= 5:
		return "Crest Ranger"
	if level >= 3:
		return "Field Scout"
	return "Rookie"


func get_daily_challenges() -> Array[Dictionary]:
	ensure_daily()
	var list: Array[Dictionary] = []
	for id in daily_ids:
		if not CHALLENGES.has(id):
			continue
		var def: Dictionary = CHALLENGES[id]
		var target := float(def["target"])
		var progress := clampf(float(daily_progress.get(id, 0.0)), 0.0, target)
		list.append({
			"id": id,
			"title": str(def["title"]),
			"desc": str(def["desc"]),
			"stat": str(def["stat"]),
			"progress": progress,
			"target": target,
			"done": bool(daily_done.get(id, false)),
			"xp": int(def["xp"]),
		})
	return list


func record_event(stat: String, amount: float = 1.0) -> Array[String]:
	ensure_daily()
	var completed: Array[String] = []
	for id in daily_ids:
		if bool(daily_done.get(id, false)) or not CHALLENGES.has(id):
			continue
		var def: Dictionary = CHALLENGES[id]
		if str(def["stat"]) != stat:
			continue
		var target := float(def["target"])
		daily_progress[id] = minf(target, float(daily_progress.get(id, 0.0)) + amount)
		if float(daily_progress[id]) >= target:
			daily_done[id] = true
			daily_completed_total += 1
			xp += int(def["xp"])
			completed.append(str(def["title"]))
	if not completed.is_empty():
		save_profile()
	return completed


func finish_match(stats: Dictionary) -> Dictionary:
	ensure_daily()
	var xp_before := xp
	var level_before := get_level()
	var victory: bool = bool(stats.get("victory", false))
	var placement := int(stats.get("placement", 1))
	var kills := int(stats.get("kills", 0))
	var damage := float(stats.get("damage", 0.0))
	var loot := int(stats.get("loot", 0))
	var slides := int(stats.get("slides", 0))
	var headshots := int(stats.get("headshots", 0))
	var shields := int(stats.get("shields_used", 0))
	total_matches += 1
	if victory:
		wins += 1
		win_streak += 1
		best_win_streak = maxi(best_win_streak, win_streak)
	else:
		win_streak = 0
	if placement <= 10:
		top10_finishes += 1
	if best_placement <= 0 or placement < best_placement:
		best_placement = placement
	total_kills += kills
	total_damage += damage
	total_loot += loot
	total_slides += slides
	total_headshots += headshots
	# Weapon mastery points and newly unlocked skins.
	var new_skins: Array[String] = []
	var weapon_use: Dictionary = stats.get("weapon_use", {})
	for wid in weapon_use.keys():
		var weapon_id := str(wid)
		var before_points := get_weapon_points(weapon_id)
		var gained_pts := maxi(1, int(float(weapon_use[wid]) / 4.0))
		weapon_points[weapon_id] = before_points + gained_pts
		for skin_id in Weapons.SKIN_IDS:
			var req := Weapons.skin_required_points(skin_id)
			if before_points < req and int(weapon_points[weapon_id]) >= req:
				new_skins.append("%s: %s" % [str(Weapons.SKINS[skin_id]["name"]), str(Weapons.get_def(weapon_id)["name"])])
	# Base match XP.
	var xp_gain := 40 + kills * 25 + int(damage * 0.05) + loot * 2 + slides * 3 + headshots * 15
	if victory:
		xp_gain += 180
	elif placement <= 5:
		xp_gain += 70
	elif placement <= 10:
		xp_gain += 35
	xp += xp_gain
	# Record daily contract events.
	var completed: Array[String] = []
	completed.append_array(record_event("kills", float(kills)))
	completed.append_array(record_event("damage", damage))
	completed.append_array(record_event("loot", float(loot)))
	completed.append_array(record_event("slides", float(slides)))
	completed.append_array(record_event("headshots", float(headshots)))
	completed.append_array(record_event("shields", float(shields)))
	if victory:
		completed.append_array(record_event("wins", 1.0))
	if placement <= 10:
		completed.append_array(record_event("top10", 1.0))
	save_profile()
	return {
		"xp_gained": xp - xp_before,
		"base_xp": xp_gain,
		"level": get_level(),
		"level_before": level_before,
		"level_up": get_level() > level_before,
		"title": get_title(),
		"medals": get_medals(stats),
		"challenges_completed": completed,
		"banner": get_banner_name(),
		"weapon_skins_unlocked": new_skins,
	}


func get_medals(stats: Dictionary) -> Array[String]:
	var medals: Array[String] = []
	var victory: bool = bool(stats.get("victory", false))
	if victory:
		medals.append("Victory Royale")
	if int(stats.get("headshots", 0)) >= 3:
		medals.append("Headhunter")
	if int(stats.get("shots_fired", 0)) >= 10 and float(stats.get("accuracy", 0.0)) >= 50.0:
		medals.append("Sharpshooter")
	if int(stats.get("loot", 0)) >= 15:
		medals.append("Loot Goblin")
	if int(stats.get("slides", 0)) >= 5:
		medals.append("Ice Skater")
	if int(stats.get("shields_used", 0)) >= 2:
		medals.append("Shield Wall")
	if victory and float(stats.get("min_health", 100.0)) <= 30.0:
		medals.append("Close Call")
	if victory and float(stats.get("time", 999.0)) <= 180.0:
		medals.append("Speed Runner")
	if medals.is_empty():
		medals.append("Ranger")
	return medals


func is_banner_unlocked(id: String) -> bool:
	if not BANNERS.has(id):
		return false
	var def: Dictionary = BANNERS[id]
	if def.has("level"):
		return get_level() >= int(def["level"])
	if bool(def.get("champion", false)):
		return wins > 0
	return true


func get_banners() -> Array[Dictionary]:
	var list: Array[Dictionary] = []
	for id in BANNER_IDS:
		var def: Dictionary = BANNERS[id]
		list.append({"id": id, "name": str(def["name"]), "color": def["color"], "unlocked": is_banner_unlocked(id)})
	return list


func set_banner(id: String) -> bool:
	if not is_banner_unlocked(id):
		return false
	banner_id = id
	save_profile()
	return true


func get_banner_color() -> Color:
	var def: Dictionary = BANNERS.get(banner_id, BANNERS["default"])
	return def["color"]


func get_banner_name() -> String:
	var def: Dictionary = BANNERS.get(banner_id, BANNERS["default"])
	return str(def["name"])


func get_menu_summary() -> String:
	ensure_daily()
	var lines: Array[String] = []
	lines.append("LEVEL %d  %s" % [get_level(), get_title()])
	lines.append("BANNER  %s" % get_banner_name())
	lines.append("XP %d / %d" % [get_level_into(), XP_PER_LEVEL])
	lines.append("Wins %d  |  Matches %d" % [wins, total_matches])
	lines.append("Best streak %d  |  Best finish #%d" % [best_win_streak, best_placement if best_placement > 0 else 31])
	lines.append("")
	lines.append("DAILY CONTRACTS")
	for challenge in get_daily_challenges():
		var mark := "DONE" if challenge["done"] else "%d/%d" % [int(challenge["progress"]), int(challenge["target"])]
		lines.append("%s  (%s)" % [challenge["title"], mark])
	return "\n".join(lines)
