extends Control
## Full-screen island map: terrain, roads, landmarks, storm rings and the player arrow.
## Toggled with M, the touch MAP button or the gamepad Back button.

var game
var player
var world
var storm
var open := false
var _card_style: StyleBoxFlat


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	visible = false
	_card_style = StyleBoxFlat.new()
	_card_style.bg_color = Color(0.04, 0.07, 0.15, 0.88)
	_card_style.border_color = Color(0.65, 0.82, 1.0, 0.28)
	_card_style.set_border_width_all(1)
	_card_style.set_corner_radius_all(14)
	_card_style.shadow_color = Color(0.0, 0.0, 0.0, 0.35)
	_card_style.shadow_size = 8
	_card_style.shadow_offset = Vector2(0.0, 4.0)


func configure(game_ref) -> void:
	game = game_ref
	player = game.player
	world = game.world
	storm = game.storm


func toggle() -> void:
	set_open(not open)


func close() -> void:
	set_open(false)


func set_open(value: bool) -> void:
	open = value
	visible = open
	if open:
		queue_redraw()


func _process(_delta: float) -> void:
	if open:
		queue_redraw()


func _poi_points(pos: Vector2, radius: float, sides: int) -> PackedVector2Array:
	var pts: PackedVector2Array = PackedVector2Array()
	for i in sides:
		var a: float = TAU * float(i) / float(sides) - PI * 0.5
		pts.append(pos + Vector2(cos(a), sin(a)) * radius)
	return pts


func _poi_sides(kind: String) -> int:
	match kind:
		"town", "quarry", "industrial":
			return 4
		"mountain", "bluff", "cave":
			return 3
		"camp", "forest":
			return 5
		"tower", "outpost":
			return 6
		_:
			return 8


func _closed(pts: PackedVector2Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in pts:
		out.append(p)
	if pts.size() > 0:
		out.append(pts[0])
	return out


func _scale_outline(points: PackedVector2Array, center: Vector2, scale: float, factor: float) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in points:
		out.append(center + p * scale * factor)
	return out


func _draw_dashed_arc(center: Vector2, radius: float, col: Color, width: float, dashes: int = 36, duty: float = 0.55) -> void:
	for i in dashes:
		var a0 := TAU * float(i) / float(dashes)
		var a1 := a0 + TAU / float(dashes) * duty
		draw_arc(center, radius, a0, a1, 4, col, width, true)


func _draw_label(font: Font, pos: Vector2, text: String, size: int, col: Color) -> void:
	var text_size: Vector2 = font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, size)
	var box := Rect2(pos - Vector2(4.0, float(size) - 1.0), text_size + Vector2(8.0, 5.0))
	draw_rect(box, Color(0.03, 0.06, 0.12, 0.7))
	draw_string(font, pos, text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)


func _biome_color(kind: String) -> Color:
	match kind:
		"town":
			return Color(1.0, 0.74, 0.42, 0.22)
		"industrial":
			return Color(0.6, 0.72, 0.86, 0.22)
		"farm":
			return Color(0.98, 0.85, 0.36, 0.24)
		"orchard":
			return Color(0.95, 0.55, 0.42, 0.22)
		"forest":
			return Color(0.15, 0.52, 0.28, 0.42)
		"lake":
			return Color(0.2, 0.6, 0.9, 0.18)
		"mountain":
			return Color(0.85, 0.9, 0.98, 0.28)
		"ruins":
			return Color(0.75, 0.66, 0.5, 0.22)
		"settlement":
			return Color(0.72, 0.86, 0.45, 0.22)
		"beach":
			return Color(0.95, 0.86, 0.6, 0.34)
		"outpost":
			return Color(0.95, 0.6, 0.3, 0.2)
		"cave":
			return Color(0.55, 0.82, 0.95, 0.26)
		"tower":
			return Color(0.7, 0.4, 1.0, 0.22)
		"camp":
			return Color(0.96, 0.64, 0.3, 0.22)
		"bluff":
			return Color(0.8, 0.76, 1.0, 0.22)
		"quarry":
			return Color(0.72, 0.74, 0.78, 0.28)
		_:
			return Color(1.0, 1.0, 1.0, 0.14)


func _draw_poi_glyph(pos: Vector2, kind: String) -> void:
	var ink := Color(0.06, 0.08, 0.13, 0.9)
	match kind:
		"town", "quarry", "industrial":
			draw_rect(Rect2(pos + Vector2(-2.2, -1.9), Vector2(4.4, 3.8)), ink, false, 1.1)
		"farm", "orchard":
			draw_line(pos + Vector2(-2.2, 0), pos + Vector2(2.2, 0), ink, 1.2)
			draw_line(pos + Vector2(0, -2.2), pos + Vector2(0, 2.2), ink, 1.2)
		"forest":
			draw_colored_polygon(PackedVector2Array([pos + Vector2(0, -2.8), pos + Vector2(-2.4, 1.8), pos + Vector2(2.4, 1.8)]), ink)
		"mountain", "bluff", "cave":
			draw_polyline(PackedVector2Array([pos + Vector2(-2.6, 2.0), pos + Vector2(0, -2.4), pos + Vector2(2.6, 2.0)]), ink, 1.2, true)
		"lake":
			draw_arc(pos + Vector2(0, -0.8), 2.3, 0.2, PI - 0.2, 10, ink, 1.2, true)
			draw_arc(pos + Vector2(0, 1.0), 2.3, PI + 0.2, TAU - 0.2, 10, ink, 1.2, true)
		"camp", "settlement":
			draw_polyline(PackedVector2Array([pos + Vector2(-2.6, 1.9), pos + Vector2(0, -2.2), pos + Vector2(2.6, 1.9)]), ink, 1.2, true)
			draw_line(pos + Vector2(0, -2.2), pos + Vector2(0, 1.9), ink, 1.0)
		"tower", "outpost":
			draw_line(pos + Vector2(0, -2.6), pos + Vector2(0, 2.2), ink, 1.4)
			draw_line(pos + Vector2(-1.7, -0.9), pos + Vector2(1.7, -0.9), ink, 1.2)
		"ruins":
			draw_arc(pos + Vector2(0, 0.9), 2.3, PI, TAU, 10, ink, 1.3, true)
			draw_line(pos + Vector2(-2.3, 0.9), pos + Vector2(-2.3, 1.7), ink, 1.2)
			draw_line(pos + Vector2(2.3, 0.9), pos + Vector2(2.3, 1.7), ink, 1.2)
		_:
			draw_circle(pos, 1.7, ink)


func _draw() -> void:
	if not open or player == null or world == null:
		return
	var w: float = size.x
	var h: float = size.y
	if w <= 0.0 or h <= 0.0:
		return
	draw_rect(Rect2(0, 0, w, h), Color(0.015, 0.03, 0.07, 0.88))
	var island_r: float = float(world.get_island_radius())
	var play_r: float = float(world.get_play_radius())
	var map_r: float = minf(w * 0.39, h * 0.385)
	var center: Vector2 = Vector2(w * 0.5, h * 0.55)
	var map_scale: float = map_r / (island_r + 5.0)
	var font: Font = ThemeDB.fallback_font
	# Ocean depth rings and soft shadow
	draw_circle(center, map_r + 28.0, Color(0.02, 0.05, 0.1, 0.5))
	draw_circle(center, map_r + 20.0, Color(0.03, 0.09, 0.18, 0.88))
	draw_circle(center, map_r + 12.0, Color(0.07, 0.19, 0.32, 0.96))
	draw_circle(center, map_r + 5.0, Color(0.11, 0.29, 0.45, 1.0))
	for ring in [0.33, 0.66, 1.0]:
		draw_arc(center, map_r * float(ring), 0.0, TAU, 72, Color(1, 1, 1, 0.055), 1.0, true)
	var coast: PackedVector2Array = world.get_coast_outline(96)
	if coast.is_empty():
		coast = _scale_outline(PackedVector2Array([Vector2(play_r, 0)]), Vector2.ZERO, 1.0, 1.0)
	# Shallows, beach rim and layered grass using the real coastline
	draw_colored_polygon(_scale_outline(coast, center, map_scale, 1.1), Color(0.16, 0.48, 0.56, 0.55))
	draw_colored_polygon(_scale_outline(coast, center, map_scale, 1.045), Color(0.9, 0.83, 0.6, 1.0))
	draw_colored_polygon(_scale_outline(coast, center, map_scale, 0.985), Color(0.2, 0.5, 0.3, 1.0))
	draw_colored_polygon(_scale_outline(coast, center, map_scale, 0.74), Color(0.24, 0.57, 0.33, 1.0))
	draw_polyline(_closed(_scale_outline(coast, center, map_scale, 1.0)), Color(0.08, 0.24, 0.2, 0.55), 1.6, true)
	# Biome colour washes for each landmark
	for poi in world.get_pois():
		var p2: Vector2 = poi["pos2"]
		var pos: Vector2 = center + p2 * map_scale
		var kind := str(poi["type"])
		draw_circle(pos, float(poi["r"]) * map_scale * 0.95, _biome_color(kind))
	# Lake with bridge, shrine island and ripples
	var lake_pos: Vector2 = center + world.get_lake_center() * map_scale
	var lake_r: float = float(world.get_lake_radius()) * map_scale
	draw_circle(lake_pos, lake_r + 2.5, Color(0.82, 0.9, 0.94, 0.55))
	draw_circle(lake_pos, lake_r, Color(0.16, 0.5, 0.78, 1.0))
	draw_circle(lake_pos, lake_r * 0.78, Color(0.22, 0.58, 0.84, 1.0))
	draw_circle(lake_pos, 4.6 * map_scale, Color(0.86, 0.82, 0.56, 1.0))
	draw_circle(lake_pos, 3.3 * map_scale, Color(0.45, 0.76, 0.4, 1.0))
	var bridge_a: Vector2 = center + Vector2(0.0, 44.6) * map_scale
	var bridge_b: Vector2 = center + Vector2(0.0, 53.4) * map_scale
	draw_line(bridge_a, bridge_b, Color(0.38, 0.26, 0.15, 0.9), 5.0, true)
	draw_line(bridge_a, bridge_b, Color(0.68, 0.5, 0.32, 1.0), 2.8, true)
	draw_arc(lake_pos, lake_r, 0.0, TAU, 48, Color(0.72, 0.93, 1.0, 0.65), 1.2, true)
	# Walkable hills with contour rings and summit marker
	for hill in world.get_hills():
		var hill_pos2: Vector2 = hill["pos"]
		var hp: Vector2 = center + hill_pos2 * map_scale
		var hr: float = float(hill["radius"]) * map_scale
		draw_circle(hp, hr, Color(0.32, 0.65, 0.34, 0.92))
		draw_circle(hp, hr * 0.7, Color(0.42, 0.73, 0.38, 0.95))
		draw_circle(hp, hr * 0.4, Color(0.54, 0.81, 0.44, 1.0))
		draw_arc(hp, hr, 0.0, TAU, 32, Color(0.15, 0.33, 0.19, 0.65), 1.1, true)
		draw_arc(hp, hr * 0.66, 0.0, TAU, 24, Color(0.15, 0.33, 0.19, 0.4), 0.9, true)
		draw_colored_polygon(PackedVector2Array([hp + Vector2(0, -4.0), hp + Vector2(-3.2, 2.2), hp + Vector2(3.2, 2.2)]), Color(0.94, 0.96, 0.82, 0.9))
	# Roads: dark edge, warm base and a pale centre line
	for link in world._road_links:
		var a: Vector2 = center + (link[0] as Vector2) * map_scale
		var b: Vector2 = center + (link[1] as Vector2) * map_scale
		draw_line(a, b, Color(0.12, 0.14, 0.12, 0.78), 5.8, true)
	for link in world._road_links:
		var a: Vector2 = center + (link[0] as Vector2) * map_scale
		var b: Vector2 = center + (link[1] as Vector2) * map_scale
		draw_line(a, b, Color(0.84, 0.72, 0.48, 0.98), 3.2, true)
	for link in world._road_links:
		var a: Vector2 = center + (link[0] as Vector2) * map_scale
		var b: Vector2 = center + (link[1] as Vector2) * map_scale
		draw_line(a, b, Color(1.0, 0.93, 0.72, 0.52), 1.0, true)
	# Storm and safe zone
	if storm:
		var safe_center_v: Vector2 = storm.get_safe_center()
		var safe_pos: Vector2 = center + safe_center_v * map_scale
		var safe_r: float = float(storm.get_safe_radius())
		draw_arc(safe_pos, safe_r * map_scale, 0.0, TAU, 64, Color(0.82, 0.96, 1.0, 0.3), 7.0, true)
		_draw_dashed_arc(safe_pos, safe_r * map_scale, Color(1, 1, 1, 0.95), 2.4, 48, 0.56)
		var cur_center_v: Vector2 = storm.current_center
		var cur_pos: Vector2 = center + cur_center_v * map_scale
		var cur_r: float = float(storm.current_radius)
		draw_arc(cur_pos, cur_r * map_scale, 0.0, TAU, 64, Color(0.74, 0.36, 1.0, 0.32), 9.0, true)
		draw_arc(cur_pos, cur_r * map_scale, 0.0, TAU, 64, Color(0.82, 0.48, 1.0, 0.98), 3.0, true)
		draw_arc(cur_pos, cur_r * map_scale + 5.0, 0.0, TAU, 64, Color(0.82, 0.48, 1.0, 0.2), 1.4, true)
		var storm_label_pos: Vector2 = cur_pos + Vector2(cur_r * map_scale * 0.72, -cur_r * map_scale * 0.72)
		_draw_label(font, storm_label_pos, "STORM", 10, Color(0.92, 0.74, 1.0, 0.95))
	# Landmarks with bigger glow markers, glyphs and readable label pills
	for poi in world.get_pois():
		var p2: Vector2 = poi["pos2"]
		var pos: Vector2 = center + p2 * map_scale
		var col: Color = poi["color"]
		var kind := str(poi["type"])
		var sides: int = _poi_sides(kind)
		draw_circle(pos, 17.0, Color(col.r, col.g, col.b, 0.18))
		draw_circle(pos, 14.0, Color(0.04, 0.07, 0.13, 0.72))
		var pts := _poi_points(pos, 11.6, sides)
		draw_colored_polygon(pts, Color(0.05, 0.08, 0.14, 0.96))
		var inner := _poi_points(pos, 8.8, sides)
		draw_colored_polygon(inner, col)
		draw_polyline(_closed(pts), Color(1, 1, 1, 0.9), 1.8, true)
		_draw_poi_glyph(pos, kind)
		_draw_label(font, pos + Vector2(16.0, 5.0), str(poi["name"]), 15, Color(1, 1, 1, 0.98))
	# Supply drop with pulsing beacon
	if game and game.supply_pos != Vector3.ZERO:
		var spos: Vector2 = center + Vector2(float(game.supply_pos.x), float(game.supply_pos.z)) * map_scale
		var pulse: float = 0.5 + 0.5 * sin(float(Time.get_ticks_msec()) * 0.004)
		draw_circle(spos, 18.0 + pulse * 5.0, Color(1.0, 0.72, 0.2, 0.24))
		draw_circle(spos, 10.0, Color(1.0, 0.72, 0.2, 0.96))
		draw_arc(spos, 10.0, 0.0, TAU, 24, Color(1, 1, 1, 0.9), 2.2, true)
		_draw_label(font, spos + Vector2(15.0, 4.0), "SUPPLY", 12, Color(1.0, 0.86, 0.4))
	# Gunfire red dots on the overview.
	if game and game.get("gunshot_blips") != null:
		var now_ms := Time.get_ticks_msec()
		for entry in game.gunshot_blips:
			var age := now_ms - int(entry.get("time", 0))
			if age < 0 or age > 2400:
				continue
			var gpos: Vector3 = entry.get("pos", Vector3.ZERO)
			var gp: Vector2 = center + Vector2(gpos.x, gpos.z) * map_scale
			var gfade := clampf(1.0 - float(age) / 2400.0, 0.0, 1.0)
			draw_circle(gp, 10.0 * gfade + 2.0, Color(1.0, 0.16, 0.12, 0.26 * gfade))
			draw_circle(gp, 5.2, Color(1.0, 0.2, 0.16, 0.95 * gfade))
	# Online friends on the map
	if game and game.remote_avatars != null:
		for id in game.remote_avatars.keys():
			var node = game.remote_avatars[id]
			if not is_instance_valid(node):
				continue
			var rp: Vector3 = node.global_position
			var rpos: Vector2 = center + Vector2(rp.x, rp.z) * map_scale
			var rcol := Color(0.45, 0.92, 1.0)
			if node.has_method("get_marker_color"):
				rcol = node.get_marker_color()
			draw_circle(rpos, 11.5, Color(0.04, 0.07, 0.13, 0.7))
			draw_circle(rpos, 7.4, rcol)
			draw_arc(rpos, 11.5, 0.0, TAU, 20, Color(1, 1, 1, 0.86), 1.6, true)
			if node.has_method("get_display_name"):
				_draw_label(font, rpos + Vector2(13.0, -8.0), node.get_display_name(), 12, Color(0.9, 0.98, 1.0, 0.96))
	# Player marker with heading ring and glow
	var player_pos: Vector3 = player.global_position
	var yaw_val: float = float(player.yaw)
	var ppos: Vector2 = center + Vector2(player_pos.x, player_pos.z) * map_scale
	var forward: Vector2 = Vector2(-sin(yaw_val), -cos(yaw_val))
	var right: Vector2 = Vector2(-forward.y, forward.x)
	var tip: Vector2 = ppos + forward * 15.0
	var left_pt: Vector2 = ppos - forward * 9.0 - right * 8.0
	var right_pt: Vector2 = ppos - forward * 9.0 + right * 8.0
	var character: Dictionary = Settings.get_character()
	var base_col: Color = character["color"]
	var pcol: Color = base_col.lightened(0.25)
	draw_circle(ppos, 22.0, Color(base_col.r, base_col.g, base_col.b, 0.18))
	draw_arc(ppos, 19.0, 0.0, TAU, 28, Color(1, 1, 1, 0.32), 1.7, true)
	draw_colored_polygon(PackedVector2Array([tip, left_pt, right_pt]), Color(0.03, 0.05, 0.1, 0.58))
	draw_colored_polygon(PackedVector2Array([tip + forward * 1.7, left_pt + forward * 1.2, right_pt + forward * 1.2]), pcol)
	draw_polyline(PackedVector2Array([tip, left_pt, right_pt, tip]), Color(1, 1, 1, 0.95), 2.4, true)
	# Header card with live match stats
	var landmark_count: int = world.get_pois().size()
	var alive_count: int = 0
	if game and game.has_method("get_alive_count"):
		alive_count = game.get_alive_count()
	var elapsed: float = 0.0
	if game and game.get("match_time") != null:
		elapsed = float(game.match_time)
	var time_text := "%02d:%02d" % [int(elapsed) / 60, int(elapsed) % 60]
	var zone_text := "Zone 1 / 6"
	if storm and storm.has_method("get_stage_label"):
		zone_text = str(storm.get_stage_label())
	var header_rect := Rect2(center.x - 320.0, 10.0, 640.0, 78.0)
	if _card_style:
		draw_style_box(_card_style, header_rect)
	draw_string(font, Vector2(header_rect.position.x + 22.0, header_rect.position.y + 31.0), "CRESTFALL ISLAND", HORIZONTAL_ALIGNMENT_LEFT, -1, 26, Color(1.0, 0.86, 0.35))
	var subtitle := "%d landmarks  |  %d rangers alive  |  %s weather" % [landmark_count, alive_count, str(world.weather_title())]
	draw_string(font, Vector2(header_rect.position.x + 22.0, header_rect.position.y + 52.0), subtitle, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.85, 0.92, 1.0, 0.92))
	var stat_line := "TIME %s      %s      RANGERS %d      %s" % [time_text, zone_text.to_upper(), alive_count, str(world.weather_title()).to_upper()]
	draw_string(font, Vector2(header_rect.position.x + 22.0, header_rect.position.y + 69.0), stat_line, HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color(0.82, 0.9, 1.0, 0.9))
	# Scale bar (50 m)
	var bar_len: float = 50.0 * map_scale
	var bar_x: float = w - 210.0
	var bar_y: float = h - 56.0
	draw_line(Vector2(bar_x, bar_y), Vector2(bar_x + bar_len, bar_y), Color(1, 1, 1, 0.85), 2.0)
	draw_line(Vector2(bar_x, bar_y - 4.0), Vector2(bar_x, bar_y + 4.0), Color(1, 1, 1, 0.85), 2.0)
	draw_line(Vector2(bar_x + bar_len, bar_y - 4.0), Vector2(bar_x + bar_len, bar_y + 4.0), Color(1, 1, 1, 0.85), 2.0)
	draw_string(font, Vector2(bar_x, bar_y - 8.0), "50 m", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color(0.9, 0.95, 1.0, 0.88))
	# Compass rose
	var north_pos := Vector2(w * 0.5 + map_r + 58.0, center.y - map_r - 4.0)
	draw_circle(north_pos, 22.0, Color(0.04, 0.07, 0.15, 0.92))
	draw_arc(north_pos, 22.0, 0.0, TAU, 28, Color(0.8, 0.88, 1.0, 0.42), 1.2, true)
	for i in 4:
		var ang := float(i) * PI * 0.5
		var d := Vector2(sin(ang), -cos(ang))
		var side := Vector2(d.y, -d.x)
		var tip_c := north_pos + d * (14.0 if i == 0 else 10.0)
		draw_colored_polygon(PackedVector2Array([tip_c, north_pos + d * 3.0 + side * 2.4, north_pos + d * 3.0 - side * 2.4]), Color(1.0, 0.86, 0.35) if i == 0 else Color(0.72, 0.82, 0.95, 0.7))
	draw_string(font, north_pos + Vector2(-4.0, 38.0), "N", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(1, 1, 1, 0.92))
	# Legend card
	var legend_rect := Rect2(center.x - 360.0, h - 46.0, 720.0, 34.0)
	if _card_style:
		draw_style_box(_card_style, legend_rect)
	var legend_y := h - 24.0
	var legend_x := center.x - 336.0
	draw_circle(Vector2(legend_x, legend_y - 4.0), 5.0, Color(0.9, 0.83, 0.6))
	draw_string(font, Vector2(legend_x + 10.0, legend_y), "play area", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.86))
	draw_arc(Vector2(legend_x + 106.0, legend_y - 4.0), 5.0, 0.0, TAU, 16, Color(1, 1, 1, 0.95), 2.0, true)
	draw_string(font, Vector2(legend_x + 116.0, legend_y), "next safe zone", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.86))
	draw_arc(Vector2(legend_x + 244.0, legend_y - 4.0), 5.0, 0.0, TAU, 16, Color(0.82, 0.48, 1.0, 0.98), 2.5, true)
	draw_string(font, Vector2(legend_x + 254.0, legend_y), "storm", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.86))
	draw_circle(Vector2(legend_x + 318.0, legend_y - 4.0), 5.0, Color(0.42, 0.73, 0.38))
	draw_string(font, Vector2(legend_x + 328.0, legend_y), "walkable hills", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.86))
	draw_circle(Vector2(legend_x + 458.0, legend_y - 4.0), 4.6, Color(0.45, 0.92, 1.0))
	draw_string(font, Vector2(legend_x + 468.0, legend_y), "online friend", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.86))
	draw_circle(Vector2(legend_x + 580.0, legend_y - 4.0), 4.6, Color(1.0, 0.2, 0.16))
	draw_string(font, Vector2(legend_x + 590.0, legend_y), "gunfire", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.86))
	draw_string(font, Vector2(w - 220.0, h - 84.0), "M / Esc closes map", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.85, 0.92, 1.0, 0.75))
