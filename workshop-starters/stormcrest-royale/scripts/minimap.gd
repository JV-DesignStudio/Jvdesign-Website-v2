extends Control
## Mini-map: draws Crestfall Island, its landmarks, hills, lake, roads, the
## safe zone, the storm boundary, online friends and the player's arrow.

var player
var storm
var world
var _map_scale := 1.0
var _redraw_timer := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	clip_contents = true
	custom_minimum_size = Vector2(176, 176)
	size = Vector2(176, 176)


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
			return Color(0.14, 0.48, 0.25, 0.36)
		"farm", "orchard":
			return Color(0.95, 0.82, 0.34, 0.24)
		"beach", "bluff":
			return Color(0.95, 0.86, 0.6, 0.32)
		"quarry":
			return Color(0.72, 0.74, 0.78, 0.28)
		"mountain":
			return Color(0.85, 0.9, 0.98, 0.28)
		"cave":
			return Color(0.55, 0.82, 0.95, 0.26)
		"tower":
			return Color(0.7, 0.4, 1.0, 0.24)
		_:
			return Color(1, 1, 1, 0.08)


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
	# Ocean rings, shallows and the real island coastline
	draw_circle(center, outer_r, Color(0.04, 0.13, 0.25, 0.96))
	draw_circle(center, outer_r - 3.0, Color(0.08, 0.24, 0.38, 1.0))
	draw_circle(center, outer_r - 9.0, Color(0.12, 0.33, 0.48, 1.0))
	if world:
		var coast: PackedVector2Array = world.get_coast_outline(48)
		draw_colored_polygon(_scaled_outline(coast, center, 1.07), Color(0.22, 0.6, 0.66, 0.62))
		draw_colored_polygon(_scaled_outline(coast, center, 1.03), Color(0.86, 0.8, 0.58, 1.0))
		draw_colored_polygon(_scaled_outline(coast, center, 0.97), Color(0.22, 0.52, 0.32, 1.0))
		draw_colored_polygon(_scaled_outline(coast, center, 0.72), Color(0.27, 0.6, 0.35, 1.0))
	draw_arc(center, play_radius * _map_scale, 0.0, TAU, 48, Color(0.9, 0.84, 0.6, 0.5), 1.2, true)
	if world:
		for poi in world.get_pois():
			var p2: Vector2 = poi["pos2"]
			var map_pos := center + p2 * _map_scale
			var kind := str(poi["type"])
			draw_circle(map_pos, float(poi["r"]) * _map_scale * 0.9, _biome_tint(kind))
		var lake_c: Vector2 = center + world.get_lake_center() * _map_scale
		var lake_r: float = float(world.get_lake_radius()) * _map_scale
		draw_circle(lake_c, lake_r + 1.5, Color(0.82, 0.9, 0.94, 0.55))
		draw_circle(lake_c, lake_r, Color(0.16, 0.5, 0.78, 1.0))
		draw_circle(lake_c, lake_r * 0.8, Color(0.22, 0.58, 0.84, 1.0))
		draw_circle(lake_c, 4.6 * _map_scale, Color(0.86, 0.82, 0.56, 1.0))
		draw_circle(lake_c, 3.2 * _map_scale, Color(0.45, 0.76, 0.4, 1.0))
		var bridge_a := center + Vector2(0.0, 44.6) * _map_scale
		var bridge_b := center + Vector2(0.0, 53.4) * _map_scale
		draw_line(bridge_a, bridge_b, Color(0.62, 0.45, 0.28, 0.95), 2.6, true)
		for hill in world.get_hills():
			var hp2: Vector2 = hill["pos"]
			var hp: Vector2 = center + hp2 * _map_scale
			var hr: float = float(hill["radius"]) * _map_scale
			draw_circle(hp, hr, Color(0.34, 0.66, 0.35, 0.95))
			draw_circle(hp, hr * 0.64, Color(0.46, 0.76, 0.4, 0.97))
			draw_circle(hp, hr * 0.34, Color(0.6, 0.85, 0.46, 1.0))
			draw_arc(hp, hr, 0.0, TAU, 20, Color(0.14, 0.32, 0.18, 0.55), 0.9, true)
		for link in world._road_links:
			var a: Vector2 = center + (link[0] as Vector2) * _map_scale
			var b: Vector2 = center + (link[1] as Vector2) * _map_scale
			draw_line(a, b, Color(0.1, 0.12, 0.1, 0.55), 2.8, true)
		for link in world._road_links:
			var a: Vector2 = center + (link[0] as Vector2) * _map_scale
			var b: Vector2 = center + (link[1] as Vector2) * _map_scale
			draw_line(a, b, Color(0.88, 0.78, 0.54, 0.86), 1.4, true)
		for poi in world.get_pois():
			var p2: Vector2 = poi["pos2"]
			var map_pos := center + p2 * _map_scale
			var col: Color = poi["color"]
			draw_circle(map_pos, 4.6, Color(0.04, 0.06, 0.12, 0.88))
			draw_circle(map_pos, 3.1, col)
			draw_circle(map_pos + Vector2(-0.8, -0.8), 0.9, Color(1, 1, 1, 0.45))
	if player and player.game and player.game.supply_pos != Vector3.ZERO:
		var spos := center + Vector2(player.game.supply_pos.x, player.game.supply_pos.z) * _map_scale
		draw_circle(spos, 6.0, Color(1.0, 0.72, 0.2, 0.3))
		draw_circle(spos, 3.6, Color(1.0, 0.72, 0.2, 0.95))
		draw_arc(spos, 6.0, 0.0, TAU, 16, Color(1, 1, 1, 0.5), 1.0, true)
	if storm:
		var safe_c: Vector2 = center + storm.get_safe_center() * _map_scale
		var safe_r: float = storm.get_safe_radius() * _map_scale
		draw_arc(safe_c, safe_r, 0.0, TAU, 48, Color(1, 1, 1, 0.95), 2.0, true)
		var cur_c: Vector2 = center + storm.current_center * _map_scale
		var cur_r: float = storm.current_radius * _map_scale
		draw_arc(cur_c, cur_r, 0.0, TAU, 48, Color(0.82, 0.48, 1.0, 0.98), 2.6, true)
		draw_arc(cur_c, cur_r, 0.0, TAU, 48, Color(0.78, 0.42, 1.0, 0.28), 5.5, true)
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
			draw_circle(rpos, 5.0, Color(0.04, 0.06, 0.12, 0.85))
			draw_circle(rpos, 3.4, rcol)
			draw_arc(rpos, 5.0, 0.0, TAU, 14, Color(1, 1, 1, 0.9), 1.1, true)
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
		draw_circle(player_pos, 12.5, Color(base_color.r, base_color.g, base_color.b, 0.22))
		draw_arc(player_pos, 11.0, 0.0, TAU, 20, Color(1, 1, 1, 0.28), 1.2, true)
		draw_colored_polygon(PackedVector2Array([tip, left, right_pt]), Color(0.03, 0.05, 0.1, 0.55))
		draw_polygon(PackedVector2Array([tip + forward * 1.1, left + forward * 0.8, right_pt + forward * 0.8]), PackedColorArray([
			arrow_color, arrow_color, arrow_color
		]))
		draw_polyline(PackedVector2Array([tip, left, right_pt, tip]), accent_color, 1.8, true)
	# Compass ticks, frame and north marker
	for i in 8:
		var ang := float(i) * PI * 0.25
		var tick_dir := Vector2(sin(ang), -cos(ang))
		var inner_r := outer_r - (7.0 if i % 2 == 0 else 5.0)
		draw_line(center + tick_dir * inner_r, center + tick_dir * (outer_r - 2.0), Color(0.82, 0.9, 1.0, 0.55 if i % 2 == 0 else 0.3), 1.4 if i % 2 == 0 else 0.8)
	draw_arc(center, outer_r - 0.5, 0.0, TAU, 64, Color(0.82, 0.9, 1.0, 0.5), 1.8, true)
	draw_arc(center, outer_r - 2.5, 0.0, TAU, 64, Color(0.04, 0.08, 0.14, 0.56), 1.2, true)
	var font: Font = ThemeDB.fallback_font
	draw_colored_polygon(PackedVector2Array([Vector2(center.x, 2.0), Vector2(center.x - 4.5, 11.0), Vector2(center.x + 4.5, 11.0)]), Color(1.0, 0.86, 0.35, 0.95))
	draw_string(font, Vector2(center.x - 3.0, 20.0), "N", HORIZONTAL_ALIGNMENT_LEFT, -1, 9, Color(1, 1, 1, 0.92))
