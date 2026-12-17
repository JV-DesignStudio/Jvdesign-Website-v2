extends Control
## Compact island overview minimap. Shows the whole island at a glance, the
## safe zone and storm, classmates, supply drops and red gunfire dots.
## Redraws at 20 Hz to keep the HUD light on school laptops.

const MAP_SIZE := 132.0
var player
var storm
var world
var _map_scale := 1.0
var _redraw_timer := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	clip_contents = true
	custom_minimum_size = Vector2(MAP_SIZE, MAP_SIZE)
	size = Vector2(MAP_SIZE, MAP_SIZE)
	size_flags_horizontal = Control.SIZE_SHRINK_CENTER


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	_redraw_timer -= delta
	if _redraw_timer > 0.0:
		return
	_redraw_timer = 0.05
	queue_redraw()


func _scaled_outline(points: PackedVector2Array, center: Vector2, factor: float) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in points:
		out.append(center + p * _map_scale * factor)
	return out


func _biome_tint(kind: String) -> Color:
	match kind:
		"forest":
			return Color(0.14, 0.48, 0.25, 0.42)
		"farm", "orchard":
			return Color(0.95, 0.82, 0.34, 0.32)
		"beach", "bluff":
			return Color(0.95, 0.86, 0.6, 0.32)
		"quarry":
			return Color(0.72, 0.74, 0.78, 0.32)
		"mountain":
			return Color(0.85, 0.9, 0.98, 0.3)
		"cave":
			return Color(0.55, 0.82, 0.95, 0.28)
		"tower":
			return Color(0.7, 0.4, 1.0, 0.28)
		"town", "industrial":
			return Color(0.98, 0.68, 0.36, 0.32)
		"lake":
			return Color(0.2, 0.6, 0.9, 0.2)
		_:
			return Color(1, 1, 1, 0.1)


func _draw() -> void:
	var map_size := minf(size.x, size.y)
	var center := size * 0.5
	var island_radius := 140.0
	var play_radius := 135.0
	if world and world.has_method("get_island_radius"):
		island_radius = world.get_island_radius()
	if world and world.has_method("get_play_radius"):
		play_radius = world.get_play_radius()
	_map_scale = (map_size * 0.5 - 5.0) / (island_radius + 4.0)
	var outer_r := map_size * 0.5 - 1.0
	# Ocean frame and soft island backdrop.
	draw_circle(center, outer_r, Color(0.02, 0.06, 0.13, 0.94))
	draw_circle(center, outer_r - 2.6, Color(0.08, 0.25, 0.4, 0.98))
	draw_circle(center, outer_r - 6.0, Color(0.12, 0.34, 0.5, 0.9))
	if world:
		var coast: PackedVector2Array = world.get_coast_outline(48)
		draw_colored_polygon(_scaled_outline(coast, center, 1.05), Color(0.86, 0.8, 0.58, 1.0))
		draw_colored_polygon(_scaled_outline(coast, center, 0.98), Color(0.2, 0.52, 0.3, 1.0))
		draw_colored_polygon(_scaled_outline(coast, center, 0.8), Color(0.28, 0.62, 0.35, 1.0))
		# Large biome colour patches so the overview reads at a glance.
		for poi in world.get_pois():
			var bp: Vector2 = center + (poi["pos2"] as Vector2) * _map_scale
			var br: float = maxf(float(poi["r"]) * _map_scale * 0.85, 4.0)
			draw_circle(bp, br, _biome_tint(str(poi["type"])))
		# Lake and bridge.
		var lake_c: Vector2 = center + world.get_lake_center() * _map_scale
		var lake_r: float = float(world.get_lake_radius()) * _map_scale
		draw_circle(lake_c, lake_r + 1.2, Color(0.82, 0.9, 0.94, 0.6))
		draw_circle(lake_c, lake_r, Color(0.16, 0.5, 0.78, 1.0))
		draw_line(center + Vector2(0.0, 44.6) * _map_scale, center + Vector2(0.0, 53.4) * _map_scale, Color(0.68, 0.5, 0.3, 0.95), 2.2, true)
		# Hills as gentle highlights.
		for hill in world.get_hills():
			var hp: Vector2 = center + (hill["pos"] as Vector2) * _map_scale
			var hr: float = maxf(float(hill["radius"]) * _map_scale, 3.0)
			draw_circle(hp, hr, Color(0.36, 0.68, 0.36, 0.82))
			draw_circle(hp, hr * 0.5, Color(0.52, 0.8, 0.44, 0.9))
		# One faint road pass.
		for link in world._road_links:
			var a: Vector2 = center + (link[0] as Vector2) * _map_scale
			var b: Vector2 = center + (link[1] as Vector2) * _map_scale
			draw_line(a, b, Color(0.92, 0.82, 0.58, 0.36), 1.1, true)
		# Clear landmark dots on the overview.
		for poi in world.get_pois():
			var p2: Vector2 = center + (poi["pos2"] as Vector2) * _map_scale
			var col: Color = poi["color"]
			draw_circle(p2, 3.4, Color(0.04, 0.07, 0.12, 0.9))
			draw_circle(p2, 2.2, col.lightened(0.15))
	draw_arc(center, play_radius * _map_scale, 0.0, TAU, 48, Color(0.95, 0.9, 0.68, 0.4), 1.0, true)
	# Storm and next safe zone.
	if storm:
		var safe_c: Vector2 = center + storm.get_safe_center() * _map_scale
		var safe_r: float = storm.get_safe_radius() * _map_scale
		draw_arc(safe_c, safe_r, 0.0, TAU, 48, Color(1, 1, 1, 0.95), 1.8, true)
		var cur_c: Vector2 = center + storm.current_center * _map_scale
		var cur_r: float = storm.current_radius * _map_scale
		draw_arc(cur_c, cur_r, 0.0, TAU, 48, Color(0.82, 0.48, 1.0, 0.98), 2.2, true)
		draw_arc(cur_c, cur_r, 0.0, TAU, 48, Color(0.78, 0.42, 1.0, 0.25), 4.5, true)
	# Supply drop beacon.
	if player and player.game and player.game.supply_pos != Vector3.ZERO:
		var spos := center + Vector2(player.game.supply_pos.x, player.game.supply_pos.z) * _map_scale
		draw_circle(spos, 5.5, Color(1.0, 0.72, 0.2, 0.3))
		draw_circle(spos, 3.0, Color(1.0, 0.72, 0.2, 0.98))
	# Incoming gunfire: red dots that fade, like a COD minimap blip.
	var own_firing := false
	var now_ms := Time.get_ticks_msec()
	if player and player.game and player.game.get("gunshot_blips") != null:
		for entry in player.game.gunshot_blips:
			var age := now_ms - int(entry.get("time", 0))
			if age < 0 or age > 2400:
				continue
			var bpos: Vector3 = entry.get("pos", Vector3.ZERO)
			var bp := center + Vector2(bpos.x, bpos.z) * _map_scale
			var fade := clampf(1.0 - float(age) / 2400.0, 0.0, 1.0)
			if bool(entry.get("own", false)):
				own_firing = age < 900
				continue
			draw_circle(bp, 5.2 * fade + 1.0, Color(1.0, 0.16, 0.12, 0.28 * fade))
			draw_circle(bp, 2.8, Color(1.0, 0.2, 0.16, 0.95 * fade))
	# Online friends.
	if player and player.game and player.game.remote_avatars != null:
		for id in player.game.remote_avatars.keys():
			var node = player.game.remote_avatars[id]
			if not is_instance_valid(node):
				continue
			var rp: Vector3 = node.global_position
			var rpos := center + Vector2(rp.x, rp.z) * _map_scale
			var rcol := Color(0.45, 0.92, 1.0)
			if node.has_method("get_marker_color"):
				rcol = node.get_marker_color()
			draw_circle(rpos, 4.2, Color(0.04, 0.06, 0.12, 0.9))
			draw_circle(rpos, 2.8, rcol)
	# Player marker: arrow turns into a red firing dot while shooting.
	if player and is_instance_valid(player):
		var player_pos := center + Vector2(player.global_position.x, player.global_position.z) * _map_scale
		var yaw: float = player.yaw
		var forward := Vector2(-sin(yaw), -cos(yaw))
		var right := Vector2(-forward.y, forward.x)
		var character: Dictionary = Settings.get_character()
		var base_color: Color = character["color"]
		var arrow_color: Color = Color(1.0, 0.22, 0.16) if own_firing else base_color.lightened(0.25)
		draw_circle(player_pos, 9.0, Color(base_color.r, base_color.g, base_color.b, 0.2))
		draw_arc(player_pos, 8.1, 0.0, TAU, 20, Color(1, 1, 1, 0.32), 1.0, true)
		var tip := player_pos + forward * 6.4
		var left := player_pos - forward * 4.2 - right * 3.7
		var right_pt := player_pos - forward * 4.2 + right * 3.7
		draw_colored_polygon(PackedVector2Array([tip, left, right_pt]), Color(0.03, 0.05, 0.1, 0.6))
		draw_colored_polygon(PackedVector2Array([tip + forward * 0.8, left + forward * 0.6, right_pt + forward * 0.6]), arrow_color)
		draw_polyline(PackedVector2Array([tip, left, right_pt, tip]), Color(1, 1, 1, 0.95), 1.3, true)
		if own_firing:
			var pulse: float = 0.5 + 0.5 * sin(float(now_ms) * 0.018)
			draw_circle(player_pos, 4.2 + pulse * 1.4, Color(1.0, 0.18, 0.14, 0.9))
			draw_circle(player_pos, 2.2, Color(1.0, 0.85, 0.5, 1.0))
	# Compass ticks, frame and north marker.
	for i in 8:
		var ang := float(i) * PI * 0.25
		var tick_dir := Vector2(sin(ang), -cos(ang))
		var inner_r := outer_r - (5.0 if i % 2 == 0 else 3.5)
		draw_line(center + tick_dir * inner_r, center + tick_dir * (outer_r - 1.5), Color(0.82, 0.9, 1.0, 0.55 if i % 2 == 0 else 0.3), 1.2 if i % 2 == 0 else 0.8)
	draw_arc(center, outer_r - 0.5, 0.0, TAU, 64, Color(0.82, 0.9, 1.0, 0.55), 1.6, true)
	var font: Font = ThemeDB.fallback_font
	draw_colored_polygon(PackedVector2Array([Vector2(center.x, 2.0), Vector2(center.x - 3.8, 9.5), Vector2(center.x + 3.8, 9.5)]), Color(1.0, 0.86, 0.35, 0.95))
	draw_string(font, Vector2(center.x - 3.0, 18.0), "N", HORIZONTAL_ALIGNMENT_LEFT, -1, 8, Color(1, 1, 1, 0.92))
