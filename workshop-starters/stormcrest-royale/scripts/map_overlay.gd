extends Control
## Full-screen island map: roads, landmarks, storm rings and the player arrow.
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


func _draw() -> void:
	if not open or player == null or world == null:
		return
	var w: float = size.x
	var h: float = size.y
	if w <= 0.0 or h <= 0.0:
		return
	draw_rect(Rect2(0, 0, w, h), Color(0.02, 0.04, 0.09, 0.8))
	var island_r: float = float(world.get_island_radius())
	var play_r: float = float(world.get_play_radius())
	var map_r: float = minf(w * 0.34, h * 0.36)
	var center: Vector2 = Vector2(w * 0.5, h * 0.54)
	var map_scale: float = map_r / (island_r + 5.0)
	draw_circle(center, map_r + 8.0, Color(0.09, 0.24, 0.4, 0.96))
	draw_circle(center, island_r * map_scale, Color(0.16, 0.42, 0.5, 1.0))
	draw_circle(center, play_r * map_scale, Color(0.26, 0.58, 0.34, 1.0))
	draw_arc(center, play_r * map_scale, 0.0, TAU, 72, Color(0.9, 0.84, 0.6, 0.85), 2.5, true)
	for ring in [0.33, 0.66, 1.0]:
		draw_arc(center, map_r * float(ring), 0.0, TAU, 64, Color(1, 1, 1, 0.06), 1.0, true)
	for link in world._road_links:
		var a: Vector2 = link[0]
		var b: Vector2 = link[1]
		draw_line(center + a * map_scale, center + b * map_scale, Color(0.82, 0.74, 0.56, 0.65), 2.0)
	var font: Font = ThemeDB.fallback_font
	if storm:
		var safe_center_v: Vector2 = storm.get_safe_center()
		var safe_pos: Vector2 = center + safe_center_v * map_scale
		var safe_r: float = float(storm.get_safe_radius())
		draw_arc(safe_pos, safe_r * map_scale, 0.0, TAU, 64, Color(1, 1, 1, 0.92), 2.5, true)
		var cur_center_v: Vector2 = storm.current_center
		var cur_pos: Vector2 = center + cur_center_v * map_scale
		var cur_r: float = float(storm.current_radius)
		draw_arc(cur_pos, cur_r * map_scale, 0.0, TAU, 64, Color(0.78, 0.42, 1.0, 0.95), 3.0, true)
	for poi in world.get_pois():
		var p2: Vector2 = poi["pos2"]
		var pos: Vector2 = center + p2 * map_scale
		var col: Color = poi["color"]
		draw_circle(pos, 7.5, Color(0.05, 0.08, 0.14, 0.9))
		draw_circle(pos, 5.0, col)
		var name_text := str(poi["name"])
		draw_string(font, pos + Vector2(9, 4), name_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(1, 1, 1, 0.92))
	if game and game.supply_pos != Vector3.ZERO:
		var spos: Vector2 = center + Vector2(float(game.supply_pos.x), float(game.supply_pos.z)) * map_scale
		draw_circle(spos, 10.0, Color(1.0, 0.72, 0.2, 0.28))
		draw_circle(spos, 7.0, Color(1.0, 0.72, 0.2, 0.95))
		draw_arc(spos, 7.0, 0.0, TAU, 24, Color(1, 1, 1, 0.9), 2.0, true)
		draw_string(font, spos + Vector2(10, 4), "SUPPLY", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color(1.0, 0.86, 0.4))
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
	draw_colored_polygon(PackedVector2Array([tip, left_pt, right_pt]), pcol)
	draw_polyline(PackedVector2Array([tip, left_pt, right_pt, tip]), Color(1, 1, 1, 0.9), 2.0, true)
	draw_string(font, Vector2(center.x - 130.0, 42.0), "CRESTFALL ISLAND", HORIZONTAL_ALIGNMENT_LEFT, -1, 26, Color(1.0, 0.86, 0.35))
	draw_string(font, Vector2(center.x - 160.0, 66.0), "14 landmarks  |  white = next safe zone  |  purple = storm", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.85, 0.92, 1.0, 0.9))
	draw_string(font, Vector2(w - 220.0, h - 24.0), "M / Esc closes map", HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(0.85, 0.92, 1.0, 0.75))
