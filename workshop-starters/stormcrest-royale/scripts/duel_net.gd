extends RefCounted
## Host-authoritative P2P arena simulation for Stormcrest Royale.
## Supports 2-4 player free-for-all duels, 1-4 player co-op bot waves,
## three arena maps, weapon pickups and a rematch series score.
## Positions are 2D on the arena floor (x, z); shots are 3D rays checked
## against targets and cover. The host owns health, scores, loot, wave state
## and snapshots so every browser agrees.

const ARENA_HALF := 11.0
const PLAYER_RADIUS := 0.55
const MAX_SPEED := 5.2
const EYE_HEIGHT := 1.55
const BODY_HEIGHT := 1.15
const HIT_RADIUS := 0.8
const SHOT_RANGE := 45.0
const FIRE_COOLDOWN := 0.38
const SHOT_DAMAGE := 25
const START_HEALTH := 100
const WIN_SCORE := 3
const LOOT_HEAL := 35
const LOOT_RADIUS := 1.5
const LOOT_RESPAWN := 8.0
const WEAPON_RESPAWN := 10.0
const MAX_WAVES := 3
const BOT_SPEED := 2.1
const BOT_DAMAGE := 7
const BOT_BASE_HEALTH := 60

const SPAWN_1 := Vector2(-7.0, 7.0)
const SPAWN_2 := Vector2(7.0, -7.0)
const SPAWN_3 := Vector2(-7.0, -7.0)
const SPAWN_4 := Vector2(7.0, 7.0)

const COVER := [
	{"x": 0.0, "z": 0.0, "w": 2.4, "d": 2.4, "h": 2.6},
	{"x": -6.0, "z": -3.5, "w": 1.8, "d": 1.8, "h": 1.9},
	{"x": 6.0, "z": 3.5, "w": 1.8, "d": 1.8, "h": 1.9},
	{"x": -4.5, "z": 5.5, "w": 2.8, "d": 0.8, "h": 1.4},
	{"x": 4.5, "z": -5.5, "w": 2.8, "d": 0.8, "h": 1.4},
]

const LOOT_SPOTS := [
	{"x": -9.0, "z": -9.0},
	{"x": 9.0, "z": 9.0},
]

const MAP_ORDER := ["courtyard", "depot", "towers", "island_cove"]

const MAPS := {
	"courtyard": {
		"title": "Courtyard",
		"spawns": [SPAWN_1, SPAWN_2, SPAWN_3, SPAWN_4],
		"cover": COVER,
		"health_spots": [{"x": -9.0, "z": -9.0}, {"x": 9.0, "z": 9.0}],
		"weapon_spots": [
			{"x": -9.0, "z": 9.0, "weapon": "shotgun"},
			{"x": 9.0, "z": -9.0, "weapon": "sniper"},
		],
	},
	"depot": {
		"title": "Depot",
		"spawns": [Vector2(-9.0, 0.0), Vector2(9.0, 0.0), Vector2(0.0, -9.0), Vector2(0.0, 9.0)],
		"cover": [
			{"x": 0.0, "z": -4.0, "w": 4.6, "d": 1.2, "h": 2.2},
			{"x": 0.0, "z": 4.0, "w": 4.6, "d": 1.2, "h": 2.2},
			{"x": -5.6, "z": 0.0, "w": 1.4, "d": 3.2, "h": 1.8},
			{"x": 5.6, "z": 0.0, "w": 1.4, "d": 3.2, "h": 1.8},
			{"x": 0.0, "z": 0.0, "w": 1.2, "d": 1.2, "h": 2.6},
		],
		"health_spots": [{"x": -9.5, "z": -9.5}, {"x": 9.5, "z": 9.5}],
		"weapon_spots": [
			{"x": -9.5, "z": 9.5, "weapon": "rifle"},
			{"x": 9.5, "z": -9.5, "weapon": "shotgun"},
		],
	},
	"island_cove": {
		"title": "Island Cove",
		"spawns": [Vector2(-7.0, 7.0), Vector2(7.0, -7.0), Vector2(-7.0, -7.0), Vector2(7.0, 7.0)],
		"cover": [
			{"x": 0.0, "z": 0.0, "w": 3.4, "d": 2.2, "h": 1.7},
			{"x": -5.6, "z": 3.4, "w": 1.7, "d": 1.7, "h": 1.9},
			{"x": 5.6, "z": -3.4, "w": 1.7, "d": 1.7, "h": 1.9},
			{"x": -5.0, "z": -4.6, "w": 2.8, "d": 0.8, "h": 1.3},
			{"x": 5.0, "z": 4.6, "w": 2.8, "d": 0.8, "h": 1.3},
		],
		"health_spots": [{"x": -9.0, "z": 0.0}, {"x": 9.0, "z": 0.0}],
		"weapon_spots": [
			{"x": 0.0, "z": -9.0, "weapon": "rifle"},
			{"x": 0.0, "z": 9.0, "weapon": "shotgun"},
		],
	},
	"towers": {
		"title": "Twin Towers",
		"spawns": [Vector2(-8.5, -8.5), Vector2(8.5, 8.5), Vector2(8.5, -8.5), Vector2(-8.5, 8.5)],
		"cover": [
			{"x": -4.5, "z": -4.5, "w": 2.0, "d": 2.0, "h": 2.8},
			{"x": 4.5, "z": 4.5, "w": 2.0, "d": 2.0, "h": 2.8},
			{"x": -4.5, "z": 4.5, "w": 2.0, "d": 2.0, "h": 2.8},
			{"x": 4.5, "z": -4.5, "w": 2.0, "d": 2.0, "h": 2.8},
			{"x": 0.0, "z": 0.0, "w": 2.8, "d": 2.8, "h": 2.2},
		],
		"health_spots": [{"x": 0.0, "z": -9.5}, {"x": 0.0, "z": 9.5}],
		"weapon_spots": [
			{"x": -9.5, "z": 0.0, "weapon": "sniper"},
			{"x": 9.5, "z": 0.0, "weapon": "rifle"},
		],
	},
}

const WEAPONS := {
	"pistol": {"name": "Ranger Pistol", "damage": 25, "cooldown": 0.38, "pellets": 1, "spread": 0.0, "range": 45.0},
	"rifle": {"name": "Pulse Rifle", "damage": 14, "cooldown": 0.16, "pellets": 1, "spread": 0.018, "range": 50.0},
	"shotgun": {"name": "Scatter Blaster", "damage": 10, "cooldown": 0.70, "pellets": 5, "spread": 0.09, "range": 24.0},
	"sniper": {"name": "Rail Sniper", "damage": 70, "cooldown": 1.10, "pellets": 1, "spread": 0.0, "range": 70.0},
}

var players: Dictionary = {}
var loot: Array = []
var bots: Array = []
var status := "playing"
var winner := 0
var seq := 0
var map_id := "courtyard"
var mode := "duel"
var wave := 1
var max_waves := MAX_WAVES
var coop_won := false
var series_wins: Dictionary = {}
var match_number := 1
var cover: Array = []
var spawns: Array = []
var health_spots: Array = []
var weapon_spots: Array = []
var rng := RandomNumberGenerator.new()
var _last_fire: Dictionary = {}
var _last_move_at: Dictionary = {}
var _last_tick := 0.0
var _next_bot_id := 1


func _apply_map() -> void:
	if not MAPS.has(map_id):
		map_id = "courtyard"
	var def: Dictionary = MAPS[map_id]
	cover = def["cover"]
	spawns = def["spawns"]
	health_spots = def["health_spots"]
	weapon_spots = def["weapon_spots"]


func map_title() -> String:
	if MAPS.has(map_id):
		return str(MAPS[map_id]["title"])
	return str(map_id).capitalize()


func next_map_id() -> String:
	var idx := MAP_ORDER.find(map_id)
	return MAP_ORDER[(idx + 1) % MAP_ORDER.size()]


func weapon_def(weapon_id: String) -> Dictionary:
	return WEAPONS.get(weapon_id, WEAPONS["pistol"])


func _spawn_for(player_id: int) -> Vector2:
	if spawns.is_empty():
		return Vector2.ZERO
	return spawns[(player_id - 1) % spawns.size()]


func _yaw_toward(from: Vector2, to: Vector2) -> float:
	var d := (to - from)
	if d.length() < 0.001:
		return 0.0
	d = d.normalized()
	return atan2(-d.x, -d.y)


func _fresh_loot() -> Array:
	var out: Array = []
	for spot in health_spots:
		out.append({"kind": "health", "weapon": "", "x": float(spot["x"]), "z": float(spot["z"]), "active": true, "respawn_at": 0.0})
	for spot in weapon_spots:
		out.append({"kind": "weapon", "weapon": str(spot["weapon"]), "x": float(spot["x"]), "z": float(spot["z"]), "active": true, "respawn_at": 0.0})
	return out


func _make_players(count: int) -> Dictionary:
	var out: Dictionary = {}
	var total := clampi(count, 1, 4)
	for i in range(1, total + 1):
		var sp := _spawn_for(i)
		out[i] = {"pos": sp, "yaw": _yaw_toward(sp, Vector2.ZERO), "health": START_HEALTH, "score": 0, "weapon": "pistol"}
	return out


func setup_host(seed_value: int = 0, keep_series: bool = false, map_choice: String = "", mode_choice: String = "duel", player_count: int = 2) -> Dictionary:
	rng.seed = (seed_value if seed_value != 0 else 1) + 7919
	if not keep_series:
		mode = mode_choice if mode_choice in ["duel", "coop", "survival"] else "duel"
	elif mode_choice in ["duel", "coop", "survival"]:
		mode = mode_choice
	if map_choice != "" and MAPS.has(map_choice):
		map_id = map_choice
	elif not keep_series or not MAPS.has(map_id):
		map_id = "courtyard"
	_apply_map()
	var total := clampi(player_count, 2 if mode == "duel" else 1, 4)
	players = _make_players(total)
	if not keep_series or series_wins.is_empty():
		series_wins = {}
		match_number = 1
	else:
		match_number += 1
	for i in range(1, 5):
		if not series_wins.has(i):
			series_wins[i] = 0
	loot = _fresh_loot()
	bots.clear()
	wave = 1
	max_waves = 99 if mode == "survival" else MAX_WAVES
	coop_won = false
	status = "playing"
	winner = 0
	seq = 0
	_last_fire = {}
	_last_move_at = {}
	for pid in players:
		_last_fire[pid] = -99.0
		_last_move_at[pid] = 0.0
	_last_tick = 0.0
	_next_bot_id = 1
	if mode == "coop" or mode == "survival":
		_spawn_wave(1, 0.0)
	return snapshot()


func reset_guest(map_choice: String = "", mode_choice: String = "duel", player_count: int = 2) -> void:
	map_id = map_choice if MAPS.has(map_choice) else "courtyard"
	mode = mode_choice if mode_choice in ["duel", "coop", "survival"] else "duel"
	_apply_map()
	players = _make_players(clampi(player_count, 1, 4))
	loot = _fresh_loot()
	bots.clear()
	wave = 1
	max_waves = 99 if mode == "survival" else MAX_WAVES
	coop_won = false
	status = "playing"
	winner = 0
	seq = -1
	_last_fire = {}
	_last_move_at = {}
	for pid in players:
		_last_fire[pid] = -99.0
		_last_move_at[pid] = 0.0
	_last_tick = 0.0
	_next_bot_id = 1
	if series_wins.is_empty():
		match_number = 1
		for i in range(1, 5):
			series_wins[i] = 0


func resolve_position(pos: Vector2) -> Vector2:
	var limit := ARENA_HALF - PLAYER_RADIUS
	var out := Vector2(clampf(pos.x, -limit, limit), clampf(pos.y, -limit, limit))
	for box in cover:
		var hx := float(box["w"]) * 0.5 + PLAYER_RADIUS
		var hz := float(box["d"]) * 0.5 + PLAYER_RADIUS
		var cx := float(box["x"])
		var cz := float(box["z"])
		var dx := out.x - cx
		var dz := out.y - cz
		if absf(dx) < hx and absf(dz) < hz:
			var push_x := hx - absf(dx)
			var push_z := hz - absf(dz)
			if push_x < push_z:
				out.x = cx + (signf(dx) if dx != 0.0 else 1.0) * hx
			else:
				out.y = cz + (signf(dz) if dz != 0.0 else 1.0) * hz
		out.x = clampf(out.x, -limit, limit)
		out.y = clampf(out.y, -limit, limit)
	return out


func host_apply_move(player_id: int, x: float, z: float, yaw: float, now: float) -> bool:
	if status != "playing" or not players.has(player_id):
		return false
	var player: Dictionary = players[player_id]
	if mode == "coop" and int(player["health"]) <= 0:
		return false
	var last_time := float(_last_move_at.get(player_id, now - 0.05))
	var dt := clampf(now - last_time, 0.02, 0.5)
	var max_step := MAX_SPEED * dt * 1.6 + 0.3
	var current: Vector2 = player["pos"]
	var requested := Vector2(x, z)
	var offset := requested - current
	if offset.length() > max_step:
		requested = current + offset.normalized() * max_step
	requested = resolve_position(requested)
	player["pos"] = requested
	player["yaw"] = yaw
	_last_move_at[player_id] = now
	_check_loot(player_id, now)
	return true


func _check_loot(player_id: int, now: float) -> void:
	var player: Dictionary = players[player_id]
	var pos: Vector2 = player["pos"]
	for item in loot:
		if not bool(item["active"]):
			continue
		var loot_pos := Vector2(float(item["x"]), float(item["z"]))
		if pos.distance_to(loot_pos) > LOOT_RADIUS:
			continue
		if str(item["kind"]) == "health":
			var health := int(player["health"])
			if health <= 0 or health >= START_HEALTH:
				continue
			player["health"] = mini(START_HEALTH, health + LOOT_HEAL)
			item["active"] = false
			item["respawn_at"] = now + LOOT_RESPAWN
			seq += 1
			return
		var wanted := str(item.get("weapon", ""))
		if wanted != "" and str(player.get("weapon", "pistol")) != wanted:
			player["weapon"] = wanted
			item["active"] = false
			item["respawn_at"] = now + WEAPON_RESPAWN
			seq += 1
			return


func _spawn_wave(wave_num: int, now: float) -> void:
	bots.clear()
	var survival: bool = mode == "survival"
	var count := mini(1 + wave_num, 9) if survival else 1 + wave_num
	var health := BOT_BASE_HEALTH + (wave_num * 16 if survival else wave_num * 10)
	var speed := BOT_SPEED + (minf(float(wave_num) * 0.07, 1.1) if survival else 0.0)
	var damage := BOT_DAMAGE + (mini(wave_num, 5) if survival else 0)
	var gap := maxf(0.55, 1.3 - float(wave_num) * 0.04) if survival else 1.3
	for i in count:
		var ang := TAU * float(i) / float(count) + float(wave_num) * 0.7
		var pos := resolve_position(Vector2(cos(ang), sin(ang)) * 6.5)
		bots.append({
			"id": _next_bot_id,
			"pos": pos,
			"yaw": _yaw_toward(pos, Vector2.ZERO),
			"health": health,
			"alive": true,
			"fire_at": now + gap + rng.randf_range(0.0, 0.7),
			"speed": speed,
			"damage": damage,
			"gap": gap,
		})
		_next_bot_id += 1


func _nearest_alive_player(from_pos: Vector2) -> int:
	var best := 0
	var best_dist := INF
	for pid in players:
		var p: Dictionary = players[pid]
		if int(p["health"]) <= 0:
			continue
		var d: float = from_pos.distance_to(p["pos"])
		if d < best_dist:
			best_dist = d
			best = int(pid)
	return best


func host_tick(now: float) -> bool:
	if status != "playing":
		return false
	var changed := false
	for item in loot:
		if not bool(item["active"]) and float(item.get("respawn_at", 0.0)) > 0.0 and now >= float(item["respawn_at"]):
			item["active"] = true
			item["respawn_at"] = 0.0
			changed = true
	if mode == "coop" or mode == "survival":
		var dt := clampf(now - _last_tick, 0.01, 0.2) if _last_tick > 0.0 else 0.05
		_last_tick = now
		for bot in bots:
			if not bool(bot["alive"]):
				continue
			var bpos: Vector2 = bot["pos"]
			var target_id := _nearest_alive_player(bpos)
			if target_id <= 0:
				continue
			var tp: Dictionary = players[target_id]
			var tpos: Vector2 = tp["pos"]
			var to_t := tpos - bpos
			var dist := to_t.length()
			var dir2 := to_t.normalized() if dist > 0.01 else Vector2.ZERO
			bot["yaw"] = _yaw_toward(bpos, tpos)
			if dist > 5.0 and dir2 != Vector2.ZERO:
				var moved := resolve_position(bpos + dir2 * float(bot.get("speed", BOT_SPEED)) * dt)
				if moved != bpos:
					bot["pos"] = moved
					changed = true
			if dist <= 14.0 and now >= float(bot["fire_at"]):
				bot["fire_at"] = now + float(bot.get("gap", 1.3)) + rng.randf_range(0.0, 0.7)
				var eye := Vector3(bpos.x, EYE_HEIGHT, bpos.y)
				var target_center := Vector3(tpos.x, BODY_HEIGHT, tpos.y)
				var ray := target_center - eye
				if ray.length() > 0.1:
					ray = ray.normalized()
					var hit_t := _ray_sphere(eye, ray, target_center, HIT_RADIUS)
					if hit_t >= 0.0:
						var cover_t := _ray_cover(eye, ray, hit_t)
						if cover_t < 0.0 or cover_t >= hit_t:
							tp["health"] = maxi(0, int(tp["health"]) - BOT_DAMAGE)
							changed = true
		var alive_bots := 0
		for bot in bots:
			if bool(bot["alive"]):
				alive_bots += 1
		if alive_bots == 0:
			if mode == "survival":
				wave += 1
				_spawn_wave(wave, now)
				changed = true
			elif wave >= max_waves:
				status = "over"
				winner = 0
				coop_won = true
				changed = true
			else:
				wave += 1
				_spawn_wave(wave, now)
				changed = true
		var any_alive := false
		for pid in players:
			if int(players[pid]["health"]) > 0:
				any_alive = true
		if not any_alive and status == "playing":
			status = "over"
			winner = 0
			coop_won = false
			changed = true
	if changed:
		seq += 1
	return changed


func host_fire(shooter_id: int, direction: Vector3, now: float) -> Dictionary:
	if status != "playing" or not players.has(shooter_id):
		return {"kind": "miss", "reason": "over", "shooter": shooter_id}
	var shooter: Dictionary = players[shooter_id]
	if mode == "coop" and int(shooter["health"]) <= 0:
		return {"kind": "miss", "shooter": shooter_id}
	var weapon_id := str(shooter.get("weapon", "pistol"))
	var wdef: Dictionary = weapon_def(weapon_id)
	if now - float(_last_fire.get(shooter_id, -99.0)) < float(wdef["cooldown"]):
		return {"kind": "cooldown", "shooter": shooter_id}
	_last_fire[shooter_id] = now
	if direction.length() < 0.05:
		return {"kind": "miss", "shooter": shooter_id, "weapon": weapon_id}
	var base_dir := direction.normalized()
	var sp: Vector2 = shooter["pos"]
	var eye := Vector3(sp.x, EYE_HEIGHT, sp.y)
	var pellets := maxi(1, int(wdef["pellets"]))
	var spread := float(wdef["spread"])
	var max_range := float(wdef["range"])
	var damage_totals: Dictionary = {}
	var end_point := eye + base_dir * max_range
	var any_hit := false
	for pellet_i in pellets:
		var dir := base_dir
		if spread > 0.0:
			dir = dir.rotated(Vector3.UP, rng.randf_range(-1.0, 1.0) * spread).rotated(Vector3.RIGHT, rng.randf_range(-1.0, 1.0) * spread).normalized()
		var cover_t := _ray_cover(eye, dir, max_range)
		var limit := max_range if cover_t < 0.0 else cover_t
		if pellet_i == 0:
			end_point = eye + dir * limit
		var best_kind := ""
		var best_id := 0
		var best_t := limit
		if mode == "duel":
			for other_id in players:
				if int(other_id) == shooter_id:
					continue
				var op: Dictionary = players[other_id]
				var opos: Vector2 = op["pos"]
				var center := Vector3(opos.x, BODY_HEIGHT, opos.y)
				var t := _ray_sphere(eye, dir, center, HIT_RADIUS)
				if t >= 0.0 and t <= best_t:
					var ct := _ray_cover(eye, dir, t)
					if ct < 0.0 or ct >= t:
						best_kind = "p"
						best_id = int(other_id)
						best_t = t
		else:
			for bot in bots:
				if not bool(bot["alive"]):
					continue
				var bpos: Vector2 = bot["pos"]
				var bcenter := Vector3(bpos.x, BODY_HEIGHT, bpos.y)
				var t := _ray_sphere(eye, dir, bcenter, HIT_RADIUS)
				if t >= 0.0 and t <= best_t:
					var ct := _ray_cover(eye, dir, t)
					if ct < 0.0 or ct >= t:
						best_kind = "b"
						best_id = int(bot["id"])
						best_t = t
		if best_kind != "":
			any_hit = true
			var key := best_kind + ":" + str(best_id)
			damage_totals[key] = int(damage_totals.get(key, 0)) + int(wdef["damage"])
			if pellet_i == 0:
				end_point = eye + dir * best_t
	var event := {
		"kind": "miss",
		"shooter": shooter_id,
		"target": 0,
		"bot": 0,
		"damage": 0,
		"killed": false,
		"winner": winner,
		"score": int(shooter["score"]),
		"weapon": weapon_id,
		"sx": eye.x, "sy": eye.y, "sz": eye.z,
		"ex": end_point.x, "ey": end_point.y, "ez": end_point.z,
		"hit": false,
	}
	if any_hit:
		event["hit"] = true
		var total_damage := 0
		var any_kill := false
		for key in damage_totals:
			var parts := str(key).split(":")
			var kind := parts[0]
			var tid := int(parts[1])
			var dmg := int(damage_totals[key])
			total_damage += dmg
			if kind == "p":
				var tp: Dictionary = players[tid]
				var health := maxi(0, int(tp["health"]) - dmg)
				tp["health"] = health
				event["target"] = tid
				if health <= 0:
					any_kill = true
					shooter["score"] = int(shooter["score"]) + 1
					event["score"] = int(shooter["score"])
					event["killed"] = true
					if int(shooter["score"]) >= WIN_SCORE:
						status = "over"
						winner = shooter_id
						series_wins[shooter_id] = int(series_wins.get(shooter_id, 0)) + 1
						event["winner"] = winner
					else:
						var rsp := _spawn_for(tid)
						tp["pos"] = rsp
						tp["yaw"] = _yaw_toward(rsp, Vector2.ZERO)
						tp["health"] = START_HEALTH
						tp["weapon"] = "pistol"
			else:
				for bot in bots:
					if int(bot["id"]) == tid:
						bot["health"] = maxi(0, int(bot["health"]) - dmg)
						event["bot"] = tid
						if int(bot["health"]) <= 0 and bool(bot["alive"]):
							bot["alive"] = false
							any_kill = true
							shooter["score"] = int(shooter["score"]) + 1
							event["score"] = int(shooter["score"])
							event["killed"] = true
						break
		event["damage"] = total_damage
		event["kind"] = "kill" if any_kill else "hit"
	seq += 1
	return event


func _ray_sphere(origin: Vector3, dir: Vector3, center: Vector3, radius: float) -> float:
	var oc := origin - center
	var b := oc.dot(dir)
	var c := oc.dot(oc) - radius * radius
	var disc := b * b - c
	if disc < 0.0:
		return -1.0
	var t := -b - sqrt(disc)
	if t < 0.0:
		t = -b + sqrt(disc)
	return t if t >= 0.0 else -1.0


func _ray_cover(origin: Vector3, dir: Vector3, max_t: float) -> float:
	var origins := [origin.x, origin.y, origin.z]
	var dirs := [dir.x, dir.y, dir.z]
	var best := -1.0
	for box in cover:
		var cx := float(box["x"])
		var cz := float(box["z"])
		var hw := float(box["w"]) * 0.5
		var hd := float(box["d"]) * 0.5
		var lows := [cx - hw, 0.0, cz - hd]
		var highs := [cx + hw, float(box["h"]), cz + hd]
		var tmin := 0.0
		var tmax := max_t
		var hit := true
		for axis in 3:
			var o: float = origins[axis]
			var d: float = dirs[axis]
			var lo: float = lows[axis]
			var hi: float = highs[axis]
			if absf(d) < 0.0001:
				if o < lo or o > hi:
					hit = false
					break
			else:
				var t1 := (lo - o) / d
				var t2 := (hi - o) / d
				if t1 > t2:
					var swap := t1
					t1 = t2
					t2 = swap
				tmin = maxf(tmin, t1)
				tmax = minf(tmax, t2)
				if tmin > tmax:
					hit = false
					break
		if hit and tmin > 0.05 and (best < 0.0 or tmin < best):
			best = tmin
	return best


func snapshot() -> Dictionary:
	var out_players: Dictionary = {}
	for pid in players:
		var player: Dictionary = players[pid]
		var pos: Vector2 = player["pos"]
		out_players[str(pid)] = {
			"x": pos.x,
			"z": pos.y,
			"yaw": float(player["yaw"]),
			"health": int(player["health"]),
			"score": int(player["score"]),
			"weapon": str(player.get("weapon", "pistol")),
		}
	var out_loot: Array = []
	for item in loot:
		out_loot.append({
			"kind": str(item.get("kind", "health")),
			"weapon": str(item.get("weapon", "")),
			"x": float(item["x"]),
			"z": float(item["z"]),
			"active": bool(item["active"]),
		})
	var out_bots: Array = []
	for bot in bots:
		var bpos: Vector2 = bot["pos"]
		out_bots.append({
			"id": int(bot["id"]),
			"x": bpos.x,
			"z": bpos.y,
			"yaw": float(bot["yaw"]),
			"health": int(bot["health"]),
			"alive": bool(bot["alive"]),
		})
	var out_series: Dictionary = {}
	for pid in series_wins:
		out_series[str(pid)] = int(series_wins[pid])
	return {
		"type": "duel_state",
		"seq": seq,
		"status": status,
		"winner": winner,
		"map": map_id,
		"mode": mode,
		"wave": wave,
		"max_waves": max_waves,
		"coop_won": coop_won,
		"series": out_series,
		"match": match_number,
		"players": out_players,
		"loot": out_loot,
		"bots": out_bots,
	}


func apply_snapshot(data: Dictionary) -> bool:
	if not data.has("players") or typeof(data["players"]) != TYPE_DICTIONARY:
		return false
	var new_seq := int(data.get("seq", 0))
	var incoming_status := str(data.get("status", "playing"))
	if seq >= 0 and new_seq < seq and not (new_seq == 0 and incoming_status == "playing"):
		return false
	seq = new_seq
	status = incoming_status
	winner = int(data.get("winner", 0))
	var incoming_map := str(data.get("map", map_id))
	if MAPS.has(incoming_map):
		map_id = incoming_map
	_apply_map()
	mode = str(data.get("mode", mode))
	wave = maxi(1, int(data.get("wave", 1)))
	max_waves = maxi(1, int(data.get("max_waves", MAX_WAVES)))
	coop_won = bool(data.get("coop_won", false))
	match_number = maxi(1, int(data.get("match", 1)))
	var incoming_series = data.get("series", {})
	if typeof(incoming_series) == TYPE_DICTIONARY:
		series_wins.clear()
		for key in incoming_series:
			series_wins[int(key)] = int(incoming_series[key])
	var incoming: Dictionary = data["players"]
	players.clear()
	for key in incoming:
		var pid := int(key)
		if typeof(incoming[key]) != TYPE_DICTIONARY:
			continue
		var entry: Dictionary = incoming[key]
		players[pid] = {
			"pos": Vector2(float(entry.get("x", 0.0)), float(entry.get("z", 0.0))),
			"yaw": float(entry.get("yaw", 0.0)),
			"health": int(entry.get("health", START_HEALTH)),
			"score": int(entry.get("score", 0)),
			"weapon": str(entry.get("weapon", "pistol")),
		}
	var incoming_loot = data.get("loot", [])
	loot.clear()
	if typeof(incoming_loot) == TYPE_ARRAY:
		for entry in incoming_loot:
			if typeof(entry) == TYPE_DICTIONARY:
				loot.append({
					"kind": str(entry.get("kind", "health")),
					"weapon": str(entry.get("weapon", "")),
					"x": float(entry.get("x", 0.0)),
					"z": float(entry.get("z", 0.0)),
					"active": bool(entry.get("active", true)),
					"respawn_at": 0.0,
				})
	var incoming_bots = data.get("bots", [])
	bots.clear()
	if typeof(incoming_bots) == TYPE_ARRAY:
		for entry in incoming_bots:
			if typeof(entry) == TYPE_DICTIONARY:
				bots.append({
					"id": int(entry.get("id", 0)),
					"pos": Vector2(float(entry.get("x", 0.0)), float(entry.get("z", 0.0))),
					"yaw": float(entry.get("yaw", 0.0)),
					"health": int(entry.get("health", 0)),
					"alive": bool(entry.get("alive", true)),
					"fire_at": 0.0,
				})
	return true
