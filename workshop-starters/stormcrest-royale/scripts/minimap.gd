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
			return Color(0.14, 0.48, 0.25, 0.46)
		"farm", "orchard":
			return Color(0.95, 0.82, 0.34, 0.4)
		"beach", "bluff":
			return Color(0.95, 0.86, 0.6, 0.4)
		"quarry":
			return Color(0.72, 0.74, 0.78, 0.38)
		"mountain":
			return Color(0.85, 0.9, 0.98, 0.36)
		"cave":
			return Color(0.55, 0.82, 0.95, 0.34)
		"tower":
			return Color(0.7, 0.4, 1.0, 0.36)
		"town", "industrial":
			return Color(0.98, 0.68, 0.36, 0.4)
		"lake":
			return Color(0.2, 0.6, 0.9, 0.26)
		"hidden":
			return Color(1.0, 0.76, 0.2, 0.26)
		_:
			return Color(1, 1, 1, 0.12)


func _diamond(pos: Vector2, radius: float) -> PackedVector2Array:
	return PackedVector2Array([
		pos + Vector2(0.0, -radius), pos + Vector2(radius * 0.86, 0.0),
		pos + Vector2(0.0, radius), pos + Vector2(-radius * 0.86, 0.0)
	])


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
	draw_circle(center + Vector2(0.0, 2.5), outer_r + 1.0, Color(0.0, 0.01, 0.03, 0.45))
	draw_circle(center, outer_r + 1.5, Color(0.02, 0.05, 0.11, 0.95))
	draw_circle(center, outer_r, Color(0.06, 0.2, 0.35, 1.0))
	draw_circle(center, outer_r - 2.6, Color(0.09, 0.28, 0.46, 0.98))
	draw_circle(center, outer_r - 5.8, Color(0.12, 0.34, 0.5, 0.9))
	for ring in [0.42, 0.68, 0.9]:
		draw_arc(center, outer_r * float(ring), 0.0, TAU, 48, Color(1, 1, 1, 0.055), 0.9, true)
	# Subtle coordinate dots so the overview reads like a real map.
	for gx in range(-4, 5):
		for gz in range(-4, 5):
			var gp := center + Vector2(float(gx) * 32.0, float(gz) * 32.0) * _map_scale
			if gp.distance_to(center) < outer_r - 7.0:
				draw_circle(gp, 0.7, Color(0.8, 0.9, 1.0, 0.11))
	if world:
		var coast: PackedVector2Array = world.get_coast_outline(48)
		draw_colored_polygon(_scaled_outline(coast, center, 1.07), Color(0.16, 0.52, 0.62, 0.65))
		draw_colored_polygon(_scaled_outline(coast, center, 1.035), Color(0.9, 0.83, 0.6, 1.0))
		draw_colored_polygon(_scaled_outline(coast, center, 0.97), Color(0.2, 0.52, 0.3, 1.0))
		draw_colored_polygon(_scaled_outline(coast, center, 0.76), Color(0.28, 0.62, 0.35, 1.0))
		var coast_line := _scaled_outline(coast, center, 0.97)
		if coast_line.size() > 2:
			draw_polyline(coast_line, Color(0.06, 0.22, 0.2, 0.7), 1.1, true)
		# Large biome colour patches so the overview reads at a glance.
		for poi in world.get_pois():
			var bp: Vector2 = center + (poi["pos2"] as Vector2) * _map_scale
			var br: float = maxf(float(poi["r"]) * _map_scale * 0.85, 4.0)
			draw_circle(bp, br, _biome_tint(str(poi["type"])))
		# Forest canopy texture from the real tree scatter.
		var trees = world.get("_tree_positions")
		if trees != null:
			var tree_step: int = 1 if trees.size() < 160 else 2
			for i in range(0, trees.size(), tree_step):
				var tp: Vector3 = trees[i]
				var tpos := center + Vector2(tp.x, tp.z) * _map_scale
				if tpos.distance_to(center) < outer_r - 9.0:
					draw_circle(tpos, 0.85, Color(0.08, 0.3, 0.15, 0.58))
		# Lake and bridge.
		var lake_c: Vector2 = center + world.get_lake_center() * _map_scale
		var lake_r: float = float(world.get_lake_radius()) * _map_scale
		draw_circle(lake_c, lake_r + 1.2, Color(0.82, 0.9, 0.94, 0.65))
		draw_circle(lake_c, lake_r, Color(0.16, 0.5, 0.78, 1.0))
		draw_circle(lake_c, lake_r * 0.78, Color(0.22, 0.58, 0.84, 1.0))
		# Hills as layered contour highlights.
		for hill in world.get_hills():
			var hp: Vector2 = center + (hill["pos"] as Vector2) * _map_scale
			var hr: float = maxf(float(hill["radius"]) * _map_scale, 3.0)
			draw_circle(hp, hr, Color(0.32, 0.68, 0.36, 0.9))
			draw_circle(hp, hr * 0.68, Color(0.45, 0.78, 0.42, 0.94))
			draw_circle(hp, hr * 0.34, Color(0.6, 0.86, 0.48, 0.98))
			draw_arc(hp, hr, 0.0, TAU, 24, Color(0.12, 0.3, 0.17, 0.55), 0.9, true)
		# Road network in three passes: shadow, warm road, centre highlight.
		for link in world._road_links:
			var a: Vector2 = center + (link[0] as Vector2) * _map_scale
			var b: Vector2 = center + (link[1] as Vector2) * _map_scale
			draw_line(a, b, Color(0.09, 0.12, 0.11, 0.75), 2.4, true)
		for link in world._road_links:
			var a: Vector2 = center + (link[0] as Vector2) * _map_scale
			var b: Vector2 = center + (link[1] as Vector2) * _map_scale
			draw_line(a, b, Color(0.88, 0.76, 0.5, 0.95), 1.25, true)
		draw_line(center + Vector2(0.0, 44.6) * _map_scale, center + Vector2(0.0, 53.4) * _map_scale, Color(0.72, 0.54, 0.32, 1.0), 2.4, true)
		draw_line(center + Vector2(-0.4, 44.6) * _map_scale, center + Vector2(-0.4, 53.4) * _map_scale, Color(0.3, 0.2, 0.12, 0.75), 0.9, true)
		# Clear landmark markers with a type-coloured diamond.
		for poi in world.get_pois():
			var p2: Vector2 = center + (poi["pos2"] as Vector2) * _map_scale
			var col: Color = poi["color"]
			draw_circle(p2, 4.2, Color(0.02, 0.05, 0.1, 0.82))
			draw_colored_polygon(_diamond(p2, 3.4), col.lightened(0.14))
			draw_circle(p2, 1.05, Color(0.04, 0.06, 0.11, 0.92))
	draw_arc(center, play_radius * _map_scale, 0.0, TAU, 48, Color(0.95, 0.9, 0.68, 0.4), 1.0, true)
	# Storm and next safe zone.
	if storm:
		var safe_c: Vector2 = center + storm.get_safe_center() * _map_scale
		var safe_r: float = storm.get_safe_radius() * _map_scale
		draw_arc(safe_c, safe_r, 0.0, TAU, 48, Color(1, 1, 1, 0.95), 1.8, true)
		var cur_c: Vector2 = center + storm.current_center * _map_scale
		var cur_r: float = storm.current_radius * _map_scale
		draw_arc(cur_c, cur_r, 0.0, TAU, 48, Color(0.82, 0.48, 1.0, 0.98), 2.2, true)
		draw_arc(cur_c, cur_r + 4.0, 0.0, TAU, 48, Color(0.78, 0.42, 1.0, 0.2), 8.0, true)
		draw_circle(cur_c, 1.8, Color(0.9, 0.72, 1.0, 0.85))
	# Supply drop beacon.
	if player and player.game and player.game.supply_pos != Vector3.ZERO:
		var spos := center + Vector2(player.game.supply_pos.x, player.game.supply_pos.z) * _map_scale
		draw_circle(spos, 6.5, Color(1.0, 0.72, 0.2, 0.28))
		draw_circle(spos, 3.2, Color(1.0, 0.78, 0.28, 1.0))
		draw_arc(spos, 5.8, 0.0, TAU, 16, Color(1.0, 0.88, 0.5, 0.8), 1.0, true)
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
			draw_circle(rpos, 4.6, Color(0.02, 0.04, 0.09, 0.95))
			draw_circle(rpos, 2.9, rcol.lightened(0.15))
			draw_arc(rpos, 4.6, 0.0, TAU, 16, Color(1, 1, 1, 0.8), 0.9, true)
	# Player marker: arrow turns into a red firing dot while shooting.
	if player and is_instance_valid(player):
		var player_pos := center + Vector2(player.global_position.x, player.global_position.z) * _map_scale
		var yaw: float = player.yaw
		var forward := Vector2(-sin(yaw), -cos(yaw))
		var right := Vector2(-forward.y, forward.x)
		var character: Dictionary = Settings.get_character()
		var base_color: Color = character["color"]
		var arrow_color: Color = Color(1.0, 0.22, 0.16) if own_firing else base_color.lightened(0.25)
		draw_circle(player_pos, 10.0, Color(base_color.r, base_color.g, base_color.b, 0.22))
		draw_arc(player_pos, 8.4, 0.0, TAU, 24, Color(1, 1, 1, 0.45), 1.1, true)
		draw_colored_polygon(PackedVector2Array([
			player_pos + forward * 6.8,
			player_pos - forward * 4.4 - right * 4.0,
			player_pos - forward * 4.4 + right * 4.0
		]), Color(0.03, 0.05, 0.1, 0.72))
		draw_colored_polygon(PackedVector2Array([
			player_pos + forward * 6.2,
			player_pos - forward * 3.8 - right * 3.2,
			player_pos - forward * 3.8 + right * 3.2
		]), arrow_color)
		draw_polyline(PackedVector2Array([
			player_pos + forward * 6.8,
			player_pos - forward * 4.4 - right * 4.0,
			player_pos - forward * 4.4 + right * 4.0,
			player_pos + forward * 6.8
		]), Color(1, 1, 1, 0.95), 1.25, true)
		if own_firing:
			var pulse: float = 0.5 + 0.5 * sin(float(now_ms) * 0.018)
			draw_circle(player_pos, 4.2 + pulse * 1.4, Color(1.0, 0.18, 0.14, 0.9))
			draw_circle(player_pos, 2.2, Color(1.0, 0.85, 0.5, 1.0))
	# Compass ticks, frame and north marker.
	for i in 16:
		var ang := float(i) * TAU / 16.0
		var tick_dir := Vector2(sin(ang), -cos(ang))
		var cardinal: bool = i % 4 == 0
		var inner_r := outer_r - (7.0 if cardinal else 4.2)
		draw_line(center + tick_dir * inner_r, center + tick_dir * (outer_r - 2.2), Color(0.85, 0.92, 1.0, 0.65 if cardinal else 0.3), 1.4 if cardinal else 0.9)
	draw_arc(center, outer_r - 0.5, 0.0, TAU, 64, Color(0.82, 0.9, 1.0, 0.65), 1.6, true)
	draw_arc(center, outer_r - 14.0, 0.0, TAU, 64, Color(0.82, 0.9, 1.0, 0.14), 0.8, true)
	var font: Font = ThemeDB.fallback_font
	draw_colored_polygon(PackedVector2Array([Vector2(center.x, 1.5), Vector2(center.x - 4.0, 9.8), Vector2(center.x + 4.0, 9.8)]), Color(1.0, 0.86, 0.35, 0.98))
	draw_string(font, Vector2(center.x - 12.0, 20.0), "N", HORIZONTAL_ALIGNMENT_CENTER, 24.0, 9, Color(1, 1, 1, 0.96))
	draw_string(font, Vector2(center.x + outer_r - 13.0, center.y + 3.0), "E", HORIZONTAL_ALIGNMENT_LEFT, -1, 7, Color(1, 1, 1, 0.55))
	draw_string(font, Vector2(center.x - outer_r + 5.0, center.y + 3.0), "W", HORIZONTAL_ALIGNMENT_LEFT, -1, 7, Color(1, 1, 1, 0.55))
	draw_string(font, Vector2(center.x - 12.0, center.y + outer_r - 7.0), "S", HORIZONTAL_ALIGNMENT_CENTER, 24.0, 7, Color(1, 1, 1, 0.55))
