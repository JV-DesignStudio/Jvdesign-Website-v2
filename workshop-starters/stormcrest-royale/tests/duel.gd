extends SceneTree
## Headless checks for the compact P2P duel arena: host authority, movement
## clamping, cover, damage, eliminations, loot, snapshots and scene wiring.
## Run: godot --headless --path . -s tests/duel.gd

var failures := 0
var checks := 0


func check(name: String, ok: bool, detail: String = "") -> void:
	checks += 1
	if ok:
		print("PASS %s %s" % [name, detail])
	else:
		failures += 1
		print("FAIL %s %s" % [name, detail])


func _wait_frames(n: int) -> void:
	for i in n:
		await process_frame


func _approx(a: float, b: float, eps: float = 0.01) -> bool:
	return absf(a - b) <= eps


func _guest_move_to(host, target: Vector2, start_time: float) -> float:
	var now := start_time
	for i in 8:
		var current: Vector2 = host.players[2]["pos"]
		if current.distance_to(target) < 0.05:
			break
		now += 0.5
		host.host_apply_move(2, target.x, target.y, 0.0, now)
	return now


func _states_agree(host, guest) -> bool:
	var hs: Dictionary = host.snapshot()
	var gs: Dictionary = guest.snapshot()
	if int(hs["seq"]) != int(gs["seq"]) or str(hs["status"]) != str(gs["status"]) or int(hs["winner"]) != int(gs["winner"]):
		return false
	for pid in ["1", "2"]:
		var hp: Dictionary = hs["players"][pid]
		var gp: Dictionary = gs["players"][pid]
		if not _approx(float(hp["x"]), float(gp["x"])) or not _approx(float(hp["z"]), float(gp["z"])):
			return false
		if int(hp["health"]) != int(gp["health"]) or int(hp["score"]) != int(gp["score"]):
			return false
		if not _approx(float(hp["yaw"]), float(gp["yaw"])):
			return false
	if hs["loot"].size() != gs["loot"].size():
		return false
	for i in hs["loot"].size():
		if bool(hs["loot"][i]["active"]) != bool(gs["loot"][i]["active"]):
			return false
	return true


func _run() -> void:
	var DuelNet = load("res://scripts/duel_net.gd")
	var settings = root.get_node("Settings")
	var host = DuelNet.new()
	var guest = DuelNet.new()
	host.setup_host(11)
	guest.reset_guest()
	check("host spawns two rangers at full health", host.players.size() == 2 and int(host.players[1]["health"]) == 100 and int(host.players[2]["health"]) == 100, str(host.players))
	check("host spawns two health pads and two weapon pads", host.loot.size() == 4 and bool(host.loot[0]["active"]) and bool(host.loot[1]["active"]) and str(host.loot[2]["kind"]) == "weapon" and str(host.loot[3]["kind"]) == "weapon", str(host.loot))

	var inside_cover: Vector2 = host.resolve_position(Vector2.ZERO)
	check("cover pushes a player out of the centre block", inside_cover.length() > 1.0, str(inside_cover))
	var out_of_bounds: Vector2 = host.resolve_position(Vector2(99, -99))
	check("arena bounds clamp movement", out_of_bounds.x <= DuelNet.ARENA_HALF and out_of_bounds.y >= -DuelNet.ARENA_HALF, str(out_of_bounds))

	host.host_apply_move(2, 5.0, -3.5, 0.4, 2.0)
	var moved: Vector2 = host.players[2]["pos"]
	check("guest movement reaches the host", _approx(moved.x, 5.0) and _approx(moved.y, -3.5) and _approx(float(host.players[2]["yaw"]), 0.4), str(moved))
	host.host_apply_move(2, -5.0, -3.5, 0.4, 2.01)
	var clamped: Vector2 = host.players[2]["pos"]
	check("host clamps a large guest speed jump", clamped.distance_to(moved) <= 0.6, "step=%.2f" % clamped.distance_to(moved))

	# Cover blocks a shot through the middle of the arena.
	host.setup_host(12)
	host.host_apply_move(1, -4.0, 4.0, 0.0, 5.0)
	host.host_apply_move(2, 4.0, -4.0, 0.0, 5.0)
	var eye_a := Vector3(-4.0, DuelNet.EYE_HEIGHT, 4.0)
	var target_a := Vector3(4.0, DuelNet.BODY_HEIGHT, -4.0)
	var blocked: Dictionary = host.host_fire(1, (target_a - eye_a).normalized(), 5.2)
	check("centre cover blocks a direct shot", str(blocked["kind"]) == "miss", str(blocked))
	var cooldown: Dictionary = host.host_fire(1, (target_a - eye_a).normalized(), 5.25)
	check("rapid second shot hits the fire cooldown", str(cooldown["kind"]) == "cooldown", str(cooldown))

	# Clear line of sight along x = -4.
	host.setup_host(13)
	host.host_apply_move(1, -4.0, 4.0, 0.0, 5.0)
	var now := _guest_move_to(host, Vector2(-4.0, -4.0), 5.0)
	var eye := Vector3(-4.0, DuelNet.EYE_HEIGHT, 4.0)
	var target_center := Vector3(-4.0, DuelNet.BODY_HEIGHT, -4.0)
	var shot_dir := (target_center - eye).normalized()
	now += 1.0
	var hit: Dictionary = host.host_fire(1, shot_dir, now)
	check("host hit damages the guest", str(hit["kind"]) == "hit" and int(hit["target"]) == 2 and int(host.players[2]["health"]) == 75, str(hit))
	guest.apply_snapshot(host.snapshot())
	check("guest snapshot agrees after a hit", _states_agree(host, guest) and int(guest.players[2]["health"]) == 75)

	# Four hits eliminate the target, give the shooter a point and respawn the target.
	now += 0.5
	host.host_fire(1, shot_dir, now)
	now += 0.5
	host.host_fire(1, shot_dir, now)
	now += 0.5
	var kill: Dictionary = host.host_fire(1, shot_dir, now)
	check("four hits eliminate and score a point", str(kill["kind"]) == "kill" and int(host.players[1]["score"]) == 1 and int(host.players[2]["health"]) == 100, str(kill))
	var respawn: Vector2 = host.players[2]["pos"]
	check("eliminated ranger respawns at the far spawn", respawn.distance_to(DuelNet.SPAWN_2) < 0.01, str(respawn))
	guest.apply_snapshot(host.snapshot())
	check("guest agrees after a kill and respawn", _states_agree(host, guest) and int(guest.players[1]["score"]) == 1)

	# Guest firing is also host-authoritative.
	now = _guest_move_to(host, Vector2(-4.0, -4.0), now + 0.5)
	var guest_eye := Vector3(-4.0, DuelNet.EYE_HEIGHT, -4.0)
	var host_center := Vector3(-4.0, DuelNet.BODY_HEIGHT, 4.0)
	now += 1.0
	var guest_hit: Dictionary = host.host_fire(2, (host_center - guest_eye).normalized(), now)
	check("guest shot is resolved by the host", str(guest_hit["kind"]) == "hit" and int(guest_hit["target"]) == 1 and int(host.players[1]["health"]) == 75, str(guest_hit))
	guest.apply_snapshot(host.snapshot())
	check("both clients agree after a guest hit", _states_agree(host, guest))

	# Finish the match at 3 eliminations.
	host.setup_host(16)
	guest.reset_guest()
	host.host_apply_move(1, -4.0, 4.0, 0.0, 5.0)
	now = _guest_move_to(host, Vector2(-4.0, -4.0), 5.0)
	var match_win := {}
	for round_i in 3:
		if round_i > 0:
			now = _guest_move_to(host, Vector2(-4.0, -4.0), now + 0.5)
		for shot_i in 4:
			now += 0.5
			match_win = host.host_fire(1, shot_dir, now)
	check("first to three eliminations ends the match", str(match_win["kind"]) == "kill" and str(host.status) == "over" and int(host.winner) == 1 and int(host.players[1]["score"]) == 3, str(host.snapshot()))
	guest.apply_snapshot(host.snapshot())
	check("guest agrees on the match winner", guest.status == "over" and int(guest.winner) == 1 and _states_agree(host, guest))

	# Health pads heal the host-authoritative health and respawn after 8 seconds.
	host.setup_host(15)
	guest.reset_guest()
	host.host_apply_move(1, -4.0, 4.0, 0.0, 5.0)
	now = _guest_move_to(host, Vector2(-4.0, -4.0), 5.0)
	now += 1.0
	host.host_fire(1, shot_dir, now)
	now += 0.5
	host.host_fire(1, shot_dir, now)
	check("two clear hits leave the guest at 50 health", int(host.players[2]["health"]) == 50, str(host.players[2]["health"]))
	host.players[2]["pos"] = Vector2(-9.0, -9.0)
	now += 0.5
	host.host_apply_move(2, -9.0, -9.0, 0.0, now)
	check("health pad heals and deactivates", int(host.players[2]["health"]) == 85 and not bool(host.loot[0]["active"]), "hp=%d loot=%s" % [int(host.players[2]["health"]), str(host.loot[0])])
	guest.apply_snapshot(host.snapshot())
	check("guest agrees on healed health and spent pad", _states_agree(host, guest))
	host.host_tick(now + 9.0)
	check("spent health pad respawns later", bool(host.loot[0]["active"]))

	# Three arena maps, four-player free-for-all, weapon pads and weapon stats.
	var weapons = DuelNet
	check("four arena maps are defined", weapons.MAP_ORDER.size() == 4 and weapons.MAPS.has("depot") and weapons.MAPS.has("towers") and weapons.MAPS.has("island_cove"))
	host.setup_host(21, false, "depot", "duel", 4)
	var spawn_set: Dictionary = {}
	for pid in host.players:
		var ppos: Vector2 = host.players[pid]["pos"]
		spawn_set[str(ppos)] = true
	check("four-player FFA spawns four distinct rangers", host.players.size() == 4 and spawn_set.size() == 4 and host.map_id == "depot", str(spawn_set))
	host.setup_host(22, false, "courtyard", "duel", 2)
	host.players[2]["pos"] = Vector2(-9.0, 9.0)
	host.host_apply_move(2, -9.0, 9.0, 0.0, 2.0)
	check("walking over a weapon pad switches weapon", str(host.players[2]["weapon"]) == "shotgun" and not bool(host.loot[2]["active"]), str(host.players[2]["weapon"]))
	host.players[2]["pos"] = Vector2(-4.0, -4.0)
	host.players[1]["pos"] = Vector2(-4.0, 4.0)
	var sg_dir := (Vector3(-4.0, weapons.BODY_HEIGHT, 4.0) - Vector3(-4.0, weapons.EYE_HEIGHT, -4.0)).normalized()
	var sg_shot: Dictionary = host.host_fire(2, sg_dir, 3.0)
	check("weapon shot event includes tracer endpoints and weapon id", sg_shot.has("sx") and sg_shot.has("ex") and str(sg_shot.get("weapon", "")) == "shotgun", str(sg_shot).substr(0, 160))
	check("shotgun damage lands and uses its own cooldown", str(sg_shot.get("kind", "")) in ["hit", "kill"] and str(host.host_fire(2, sg_dir, 3.1).get("kind", "")) == "cooldown", str(sg_shot.get("kind", "")))

	# Rematch series keeps wins, bumps match number and moves to the next map.
	host.setup_host(23, false, "courtyard", "duel", 2)
	guest.reset_guest()
	host.players[1]["pos"] = Vector2(-4.0, 4.0)
	host.players[2]["pos"] = Vector2(-4.0, -4.0)
	var mr_dir := (Vector3(-4.0, weapons.BODY_HEIGHT, -4.0) - Vector3(-4.0, weapons.EYE_HEIGHT, 4.0)).normalized()
	var mr_now := 5.0
	for round_i in 3:
		if round_i > 0:
			host.players[2]["pos"] = Vector2(-4.0, -4.0)
		for shot_i in 4:
			mr_now += 0.5
			host.host_fire(1, mr_dir, mr_now)
	check("series records the match winner", host.status == "over" and host.winner == 1 and int(host.series_wins.get(1, 0)) == 1 and host.match_number == 1, str(host.series_wins))
	guest.apply_snapshot(host.snapshot())
	check("guest agrees on the series score", int(guest.series_wins.get(1, 0)) == 1 and guest.match_number == 1)
	host.setup_host(24, true, "depot", "duel", 2)
	check("rematch keeps the series and switches map", host.match_number == 2 and int(host.series_wins.get(1, 0)) == 1 and host.map_id == "depot" and host.status == "playing" and int(host.players[1]["score"]) == 0)
	guest.reset_guest("depot", "duel", 2)
	guest.apply_snapshot(host.snapshot())
	check("guest agrees after a rematch map switch", _states_agree(host, guest) and guest.map_id == "depot" and int(guest.series_wins.get(1, 0)) == 1)

	# Co-op bot waves: bots move, hit players, waves advance and the team wins.
	host.setup_host(30, false, "courtyard", "coop", 2)
	guest.reset_guest("courtyard", "coop", 2)
	guest.apply_snapshot(host.snapshot())
	check("co-op starts wave 1 with two bots", host.mode == "coop" and host.wave == 1 and host.bots.size() == 2 and bool(host.bots[0]["alive"]))
	var before_bot: Vector2 = host.bots[0]["pos"]
	host._last_tick = 0.0
	host.host_tick(1.0)
	host.host_tick(2.0)
	var moved_bot: bool = host.bots[0]["pos"].distance_to(before_bot) > 0.05 or host.bots[1]["pos"].distance_to(before_bot) > 0.05
	check("co-op bots move toward the players", moved_bot, str(host.bots[0]["pos"]))
	host.players[1]["pos"] = Vector2(-4.0, 4.5)
	host.bots[0]["pos"] = Vector2(-4.0, 1.5)
	host.bots[0]["alive"] = true
	host.bots[0]["health"] = 70
	host.bots[0]["fire_at"] = 0.0
	var coop_hp := int(host.players[1]["health"])
	host.host_tick(3.0)
	check("co-op bots damage players when close", int(host.players[1]["health"]) < coop_hp, "hp %d -> %d" % [coop_hp, int(host.players[1]["health"])])
	host.setup_host(31, false, "courtyard", "coop", 2)
	guest.reset_guest("courtyard", "coop", 2)
	guest.apply_snapshot(host.snapshot())
	var wave_now := 5.0
	for wave_round in 3:
		var guard := 0
		while guard < 40:
			guard += 1
			var target_bot = null
			for bot in host.bots:
				if bool(bot["alive"]):
					target_bot = bot
					break
			if target_bot == null:
				break
			var bpos := Vector2(0.0, -9.0)
			target_bot["pos"] = bpos
			var shooter_pos := Vector2(0.0, -9.8)
			host.players[1]["pos"] = shooter_pos
			for shot_i in 4:
				if not bool(target_bot["alive"]):
					break
				var bcenter := Vector3(bpos.x, weapons.BODY_HEIGHT, bpos.y)
				var beye := Vector3(shooter_pos.x, weapons.EYE_HEIGHT, shooter_pos.y)
				wave_now += 0.5
				host.host_fire(1, (bcenter - beye).normalized(), wave_now)
		wave_now += 0.2
		host.host_tick(wave_now)
	check("co-op clears three waves and wins", host.status == "over" and host.coop_won and host.wave == 3, "status=%s wave=%d won=%s" % [host.status, host.wave, str(host.coop_won)])
	guest.apply_snapshot(host.snapshot())
	check("guest agrees on the co-op win", guest.status == "over" and guest.coop_won and guest.wave == 3)

	# Co-op Island Survival: endless escalating waves on Island Cove, defeat when both fall.
	host.setup_host(41, false, "island_cove", "survival", 2)
	guest.reset_guest("island_cove", "survival", 2)
	guest.apply_snapshot(host.snapshot())
	check("Island Survival starts wave 1 on Island Cove", host.mode == "survival" and host.map_id == "island_cove" and host.wave == 1 and host.max_waves >= 50 and host.bots.size() == 2, "wave=%d bots=%d" % [host.wave, host.bots.size()])
	var surv_now := 10.0
	for kill_round in 4:
		var guard2 := 0
		while guard2 < 40:
			guard2 += 1
			var target_b: Variant = null
			for b in host.bots:
				if bool(b["alive"]):
					target_b = b
					break
			if target_b == null:
				break
			target_b["pos"] = Vector2(0.0, -9.0)
			host.players[1]["pos"] = Vector2(0.0, -9.8)
			for shot_i in 6:
				if not bool(target_b["alive"]):
					break
				var bc := Vector3(0.0, weapons.BODY_HEIGHT, -9.0)
				var be := Vector3(0.0, weapons.EYE_HEIGHT, -9.8)
				surv_now += 0.5
				host.host_fire(1, (bc - be).normalized(), surv_now)
		surv_now += 0.2
		host.host_tick(surv_now)
	check("Island Survival advances endless waves with more bots", host.status == "playing" and host.wave >= 3 and host.bots.size() >= 4, "wave=%d bots=%d" % [host.wave, host.bots.size()])
	guest.apply_snapshot(host.snapshot())
	check("guest agrees on Island Survival wave state", guest.mode == "survival" and guest.map_id == "island_cove" and guest.wave == host.wave and _states_agree(host, guest))
	host.players[1]["health"] = 0
	host.players[2]["health"] = 0
	host.host_tick(surv_now + 0.5)
	guest.apply_snapshot(host.snapshot())
	check("Island Survival ends in defeat when the team falls", host.status == "over" and not host.coop_won and guest.status == "over" and _states_agree(host, guest), "wave=%d" % host.wave)

	# Scene wiring loads the compact arena and HUD without errors.
	var duel_scene = load("res://scenes/duel.tscn")
	check("duel scene loads", duel_scene != null)
	var duel = null
	if duel_scene:
		duel = duel_scene.instantiate()
		root.add_child(duel)
		await _wait_frames(3)
		check("duel arena has camera, remote ranger, weapon HUD and touch layer", duel.camera != null and duel.remote != null and duel.health_label != null and duel.score_label != null and duel.weapon_label != null and duel.overlay != null and duel.touch_layer != null and duel.leave_button != null)
		check("duel exposes host-authoritative message handling", duel.has_method("_on_message") and duel.has_method("_fire_local"))
		check("duel HUD shows map and match info", duel.status_label.text.contains("Courtyard") or duel.status_label.text.contains("Match"), duel.status_label.text)

	# Touch overlay: stick, fire button, look drag and left-handed mirroring.
	var touch = load("res://scripts/duel_touch.gd").new()
	root.add_child(touch)
	touch.size = Vector2(844, 390)
	touch.active = true
	settings.left_handed = false
	settings.compact_hud = false
	settings.hud_scale = 1.0
	var origin: Vector2 = touch.stick_origin()
	var stick_down := InputEventScreenTouch.new()
	stick_down.index = 1
	stick_down.pressed = true
	stick_down.position = origin + Vector2(22.0, 0.0)
	touch._input(stick_down)
	check("duel touch stick reads movement", touch.move_vec.x > 0.1 and absf(touch.move_vec.y) < 0.01, str(touch.move_vec))
	var stick_up := InputEventScreenTouch.new()
	stick_up.index = 1
	stick_up.pressed = false
	stick_up.position = origin
	touch._input(stick_up)
	check("duel touch stick resets on release", touch.move_vec == Vector2.ZERO)
	var fire_pos: Vector2 = touch.fire_center()
	var fire_down := InputEventScreenTouch.new()
	fire_down.index = 2
	fire_down.pressed = true
	fire_down.position = fire_pos
	touch._input(fire_down)
	check("duel fire button starts firing", touch.fire_held and touch.fire_just)
	var fire_up := InputEventScreenTouch.new()
	fire_up.index = 2
	fire_up.pressed = false
	fire_up.position = fire_pos
	touch._input(fire_up)
	check("duel fire button releases", not touch.fire_held)
	var look_down := InputEventScreenTouch.new()
	look_down.index = 3
	look_down.pressed = true
	look_down.position = Vector2(780.0, 200.0)
	touch._input(look_down)
	var drag := InputEventScreenDrag.new()
	drag.index = 3
	drag.position = Vector2(800.0, 210.0)
	drag.relative = Vector2(20.0, 10.0)
	touch._input(drag)
	check("duel look drag accumulates look delta", touch.take_look_delta() == Vector2(20.0, 10.0))
	settings.left_handed = true
	check("duel touch mirrors with left-handed mode", touch.fire_center().x < touch.size.x * 0.5 and touch.stick_origin().x > touch.size.x * 0.5)
	settings.left_handed = false
	touch.queue_free()
	await _wait_frames(2)
	if duel:
		duel.queue_free()
		await _wait_frames(2)
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
