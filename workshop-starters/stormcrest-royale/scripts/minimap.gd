extends Control
## Mini-map: draws Crestfall Island, its landmarks, hills, lake, roads, the
## safe zone, the storm boundary and the player's arrow.

var player
var storm
var world
var _map_scale := 1.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	clip_contents = true
	custom_minimum_size = Vector2(176, 176)
	size = Vector2(176, 176)


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	var map_size := minf(size.x, size.y)
	var center := size * 0.5
	var island_radius := 140.0
	var play_radius := 135.0
	if world and world.has_method("get_island_radius"):
		island_radius = world.get_island_radius()
	if world and world.has_method("get_play_radius"):
		play_radius = world.get_play_radius()
	var map_radius := island_radius + 5.0
	_map_scale = (map_size * 0.5 - 6.0) / map_radius
	var outer_r: float = map_size * 0.5 - 1.0
	# Ocean and island
	draw_circle(center, outer_r, Color(0.05, 0.16, 0.29, 0.95))
	draw_circle(center, outer_r - 3.0, Color(0.1, 0.28, 0.43, 1.0))
	draw_circle(center, island_radius * _map_scale, Color(0.16, 0.42, 0.5, 1.0))
	draw_circle(center, play_radius * _map_scale, Color(0.26, 0.58, 0.34, 1.0))
	draw_circle(center, (play_radius - 12.0) * _map_scale, Color(0.3, 0.64, 0.36, 1.0))
	draw_arc(center, play_radius * _map_scale, 0.0, TAU, 48, Color(0.9, 0.84, 0.6, 0.9), 2.5, true)
	if world:
		var lake_c: Vector2 = center + world.get_lake_center() * _map_scale
		var lake_r: float = float(world.get_lake_radius()) * _map_scale
		draw_circle(lake_c, lake_r + 1.0, Color(0.8, 0.9, 0.94, 0.5))
		draw_circle(lake_c, lake_r, Color(0.16, 0.5, 0.78, 1.0))
		for hill in world.get_hills():
			var hp2: Vector2 = hill["pos"]
			var hp: Vector2 = center + hp2 * _map_scale
			var hr: float = float(hill["radius"]) * _map_scale
			draw_circle(hp, hr, Color(0.36, 0.68, 0.36, 0.9))
			draw_circle(hp, hr * 0.62, Color(0.46, 0.76, 0.4, 0.95))
			draw_circle(hp, hr * 0.32, Color(0.58, 0.84, 0.46, 1.0))
		for link in world._road_links:
			var a: Vector2 = center + (link[0] as Vector2) * _map_scale
			var b: Vector2 = center + (link[1] as Vector2) * _map_scale
			draw_line(a, b, Color(0.86, 0.76, 0.54, 0.7), 1.4, true)
		for poi in world.get_pois():
			var p2: Vector2 = poi["pos2"]
			var map_pos := center + p2 * _map_scale
			var col: Color = poi["color"]
			draw_circle(map_pos, 4.4, Color(0.04, 0.06, 0.12, 0.85))
			draw_circle(map_pos, 3.0, col)
	if player and player.game and player.game.supply_pos != Vector3.ZERO:
		var spos := center + Vector2(player.game.supply_pos.x, player.game.supply_pos.z) * _map_scale
		draw_circle(spos, 5.5, Color(1.0, 0.72, 0.2, 0.3))
		draw_circle(spos, 3.5, Color(1.0, 0.72, 0.2, 0.95))
	if storm:
		var safe_c: Vector2 = center + storm.get_safe_center() * _map_scale
		var safe_r: float = storm.get_safe_radius() * _map_scale
		draw_arc(safe_c, safe_r, 0.0, TAU, 48, Color(1, 1, 1, 0.95), 2.0, true)
		var cur_c: Vector2 = center + storm.current_center * _map_scale
		var cur_r: float = storm.current_radius * _map_scale
		draw_arc(cur_c, cur_r, 0.0, TAU, 48, Color(0.78, 0.42, 1.0, 0.3), 5.0, true)
		draw_arc(cur_c, cur_r, 0.0, TAU, 48, Color(0.82, 0.48, 1.0, 0.98), 2.6, true)
	if player and is_instance_valid(player):
		var player_pos := center + Vector2(player.global_position.x, player.global_position.z) * _map_scale
		var yaw: float = player.yaw
		var forward := Vector2(-sin(yaw), -cos(yaw))
		var right := Vector2(-forward.y, forward.x)
		var tip := player_pos + forward * 8.0
		var left := player_pos - forward * 5.0 - right * 4.5
		var right_pt := player_pos - forward * 5.0 + right * 4.5
		var character: Dictionary = Settings.get_character()
		var base_color: Color = character["color"]
		var accent_color: Color = character["accent"]
		var arrow_color: Color = base_color.lightened(0.2)
		draw_arc(player_pos, 11.0, 0.0, TAU, 20, Color(1, 1, 1, 0.25), 1.2, true)
		draw_polygon(PackedVector2Array([tip, left, right_pt]), PackedColorArray([
			arrow_color, arrow_color, arrow_color
		]))
		draw_polyline(PackedVector2Array([tip, left, right_pt, tip]), accent_color, 1.8, true)
	# Frame, north tick and map-open hint
	draw_arc(center, outer_r - 0.5, 0.0, TAU, 64, Color(0.8, 0.88, 1.0, 0.42), 1.6, true)
	var font: Font = ThemeDB.fallback_font
	draw_colored_polygon(PackedVector2Array([Vector2(center.x, 2.0), Vector2(center.x - 4.5, 11.0), Vector2(center.x + 4.5, 11.0)]), Color(1.0, 0.86, 0.35, 0.95))
	draw_string(font, Vector2(center.x - 3.0, 20.0), "N", HORIZONTAL_ALIGNMENT_LEFT, -1, 9, Color(1, 1, 1, 0.9))
