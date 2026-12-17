extends Control
## Full-screen island map: terrain, roads, landmarks, storm rings and the player arrow.
## Toggled with M, the touch MAP button or the gamepad Back button.

var game
var player
var world
var storm
var open := false


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	visible = false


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


func _draw_label(font: Font, pos: Vector2, text: String, size: int, col: Color) -> void:
	var text_size: Vector2 = font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, size)
	var box := Rect2(pos - Vector2(3.0, float(size) - 1.0), text_size + Vector2(6.0, 4.0))
	draw_rect(box, Color(0.03, 0.06, 0.12, 0.62))
	draw_string(font, pos, text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)


func _draw() -> void:
	if not open or player == null or world == null:
		return
	var w: float = size.x
	var h: float = size.y
	if w <= 0.0 or h <= 0.0:
		return
	draw_rect(Rect2(0, 0, w, h), Color(0.02, 0.04, 0.09, 0.84))
	var island_r: float = float(world.get_island_radius())
	var play_r: float = float(world.get_play_radius())
	var map_r: float = minf(w * 0.34, h * 0.36)
	var center: Vector2 = Vector2(w * 0.5, h * 0.55)
	var map_scale: float = map_r / (island_r + 5.0)
	# Ocean, coastline and island layers
	draw_circle(center, map_r + 20.0, Color(0.03, 0.09, 0.18, 0.86))
	draw_circle(center, map_r + 11.0, Color(0.06, 0.18, 0.31, 0.96))
	draw_circle(center, map_r + 4.0, Color(0.11, 0.3, 0.45, 1.0))
	draw_circle(center, play_r * map_scale, Color(0.19, 0.48, 0.29, 1.0))
	draw_circle(center, (play_r - 13.0) * map_scale, Color(0.24, 0.56, 0.32, 1.0))
	draw_arc(center, play_r * map_scale, 0.0, TAU, 96, Color(0.94, 0.86, 0.56, 0.95), 3.0, true)
	draw_arc(center, map_r + 6.0, 0.0, TAU, 96, Color(0.07, 0.18, 0.28, 0.8), 2.0, true)
	for ring in [0.33, 0.66, 1.0]:
		draw_arc(center, map_r * float(ring), 0.0, TAU, 72, Color(1, 1, 1, 0.055), 1.0, true)
	# Lake
	var lake_pos: Vector2 = center + world.get_lake_center() * map_scale
	var lake_r: float = float(world.get_lake_radius()) * map_scale
	draw_circle(lake_pos, lake_r + 2.5, Color(0.82, 0.9, 0.94, 0.5))
	draw_circle(lake_pos, lake_r, Color(0.16, 0.5, 0.78, 1.0))
	draw_arc(lake_pos, lake_r, 0.0, TAU, 40, Color(0.72, 0.93, 1.0, 0.6), 1.2, true)
	# Walkable hills with contour rings
	for hill in world.get_hills():
		var hill_pos2: Vector2 = hill["pos"]
		var hp: Vector2 = center + hill_pos2 * map_scale
		var hr: float = float(hill["radius"]) * map_scale
		draw_circle(hp, hr, Color(0.32, 0.65, 0.34, 0.92))
		draw_circle(hp, hr * 0.68, Color(0.42, 0.73, 0.38, 0.95))
		draw_circle(hp, hr * 0.36, Color(0.54, 0.81, 0.44, 1.0))
		draw_arc(hp, hr, 0.0, TAU, 28, Color(0.15, 0.33, 0.19, 0.6), 1.0, true)
	# Roads: dark edge with a warm inner line
	for link in world._road_links:
		var a: Vector2 = center + (link[0] as Vector2) * map_scale
		var b: Vector2 = center + (link[1] as Vector2) * map_scale
		draw_line(a, b, Color(0.14, 0.16, 0.14, 0.72), 5.2, true)
	for link in world._road_links:
		var a: Vector2 = center + (link[0] as Vector2) * map_scale
		var b: Vector2 = center + (link[1] as Vector2) * map_scale
		draw_line(a, b, Color(0.88, 0.78, 0.56, 0.95), 2.4, true)
	var font: Font = ThemeDB.fallback_font
	# Storm and safe zone
	if storm:
		var safe_center_v: Vector2 = storm.get_safe_center()
		var safe_pos: Vector2 = center + safe_center_v * map_scale
		var safe_r: float = float(storm.get_safe_radius())
		draw_arc(safe_pos, safe_r * map_scale, 0.0, TAU, 64, Color(0.82, 0.96, 1.0, 0.35), 6.0, true)
		draw_arc(safe_pos, safe_r * map_scale, 0.0, TAU, 64, Color(1, 1, 1, 0.95), 2.5, true)
		var cur_center_v: Vector2 = storm.current_center
		var cur_pos: Vector2 = center + cur_center_v * map_scale
		var cur_r: float = float(storm.current_radius)
		draw_arc(cur_pos, cur_r * map_scale, 0.0, TAU, 64, Color(0.74, 0.36, 1.0, 0.32), 8.0, true)
		draw_arc(cur_pos, cur_r * map_scale, 0.0, TAU, 64, Color(0.82, 0.48, 1.0, 0.98), 3.0, true)
	# Landmarks with type-shaped markers and labels
	for poi in world.get_pois():
		var p2: Vector2 = poi["pos2"]
		var pos: Vector2 = center + p2 * map_scale
		var col: Color = poi["color"]
		var sides: int = _poi_sides(str(poi["type"]))
		draw_circle(pos, 9.5, Color(0.04, 0.07, 0.13, 0.55))
		var pts := _poi_points(pos, 7.8, sides)
		draw_colored_polygon(pts, Color(0.05, 0.08, 0.14, 0.95))
		var inner := _poi_points(pos, 5.4, sides)
		draw_colored_polygon(inner, col)
		draw_polyline(_closed(pts), Color(1, 1, 1, 0.75), 1.2, true)
		_draw_label(font, pos + Vector2(11.0, 5.0), str(poi["name"]), 12, Color(1, 1, 1, 0.95))
	# Supply drop
	if game and game.supply_pos != Vector3.ZERO:
		var spos: Vector2 = center + Vector2(float(game.supply_pos.x), float(game.supply_pos.z)) * map_scale
		var pulse: float = 0.5 + 0.5 * sin(float(Time.get_ticks_msec()) * 0.004)
		draw_circle(spos, 13.0 + pulse * 3.0, Color(1.0, 0.72, 0.2, 0.22))
		draw_circle(spos, 7.5, Color(1.0, 0.72, 0.2, 0.95))
		draw_arc(spos, 7.5, 0.0, TAU, 24, Color(1, 1, 1, 0.9), 2.0, true)
		_draw_label(font, spos + Vector2(11.0, 4.0), "SUPPLY", 11, Color(1.0, 0.86, 0.4))
	# Player marker with heading ring
	var player_pos: Vector3 = player.global_position
	var yaw_val: float = float(player.yaw)
	var ppos: Vector2 = center + Vector2(player_pos.x, player_pos.z) * map_scale
	var forward: Vector2 = Vector2(-sin(yaw_val), -cos(yaw_val))
	var right: Vector2 = Vector2(-forward.y, forward.x)
	var tip: Vector2 = ppos + forward * 11.0
	var left_pt: Vector2 = ppos - forward * 7.0 - right * 6.0
	var right_pt: Vector2 = ppos - forward * 7.0 + right * 6.0
	var character: Dictionary = Settings.get_character()
	var base_col: Color = character["color"]
	var pcol: Color = base_col.lightened(0.25)
	draw_arc(ppos, 15.0, 0.0, TAU, 28, Color(1, 1, 1, 0.28), 1.5, true)
	draw_colored_polygon(PackedVector2Array([tip, left_pt, right_pt]), pcol)
	draw_polyline(PackedVector2Array([tip, left_pt, right_pt, tip]), Color(1, 1, 1, 0.92), 2.0, true)
	# Header, compass, scale and legend
	var landmark_count: int = world.get_pois().size()
	var alive_count: int = 0
	if game and game.has_method("get_alive_count"):
		alive_count = game.get_alive_count()
	draw_string(font, Vector2(center.x - 190.0, 44.0), "CRESTFALL ISLAND", HORIZONTAL_ALIGNMENT_LEFT, -1, 28, Color(1.0, 0.86, 0.35))
	var subtitle := "%d landmarks  |  %d rangers alive  |  %s weather" % [landmark_count, alive_count, str(world.weather_title())]
	draw_string(font, Vector2(center.x - 190.0, 68.0), subtitle, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.85, 0.92, 1.0, 0.92))
	# North marker
	var north_pos := Vector2(w * 0.5 + map_r + 54.0, center.y - map_r - 6.0)
	draw_circle(north_pos, 16.0, Color(0.05, 0.08, 0.16, 0.85))
	draw_colored_polygon(PackedVector2Array([north_pos + Vector2(0, -10), north_pos + Vector2(-5, 4), north_pos + Vector2(0, 1), north_pos + Vector2(5, 4)]), Color(1.0, 0.86, 0.35))
	draw_string(font, north_pos + Vector2(-4, 14), "N", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color(1, 1, 1, 0.9))
	# Scale bar (50 m)
	var bar_len: float = 50.0 * map_scale
	var bar_x: float = w - 190.0
	var bar_y: float = h - 52.0
	draw_line(Vector2(bar_x, bar_y), Vector2(bar_x + bar_len, bar_y), Color(1, 1, 1, 0.8), 2.0)
	draw_line(Vector2(bar_x, bar_y - 4.0), Vector2(bar_x, bar_y + 4.0), Color(1, 1, 1, 0.8), 2.0)
	draw_line(Vector2(bar_x + bar_len, bar_y - 4.0), Vector2(bar_x + bar_len, bar_y + 4.0), Color(1, 1, 1, 0.8), 2.0)
	draw_string(font, Vector2(bar_x, bar_y - 8.0), "50 m", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color(0.9, 0.95, 1.0, 0.85))
	# Legend strip
	var legend_y := h - 26.0
	var legend_x := center.x - 250.0
	draw_circle(Vector2(legend_x, legend_y - 4.0), 5.0, Color(0.94, 0.86, 0.56))
	draw_string(font, Vector2(legend_x + 10.0, legend_y), "play area", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.85))
	draw_arc(Vector2(legend_x + 100.0, legend_y - 4.0), 5.0, 0.0, TAU, 16, Color(1, 1, 1, 0.95), 2.0, true)
	draw_string(font, Vector2(legend_x + 110.0, legend_y), "next safe zone", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.85))
	draw_arc(Vector2(legend_x + 234.0, legend_y - 4.0), 5.0, 0.0, TAU, 16, Color(0.82, 0.48, 1.0, 0.98), 2.5, true)
	draw_string(font, Vector2(legend_x + 244.0, legend_y), "storm", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.85))
	draw_circle(Vector2(legend_x + 298.0, legend_y - 4.0), 5.0, Color(0.42, 0.73, 0.38))
	draw_string(font, Vector2(legend_x + 308.0, legend_y), "walkable hills", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.86, 0.92, 1.0, 0.85))
	draw_string(font, Vector2(w - 220.0, h - 78.0), "M / Esc closes map", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.85, 0.92, 1.0, 0.75))


func _closed(pts: PackedVector2Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in pts:
		out.append(p)
	if pts.size() > 0:
		out.append(pts[0])
	return out
