extends Control
## Mini-map: draws Crestfall Island, its landmarks, the safe zone, the storm
## boundary and the player's arrow.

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
	_map_scale = (map_size * 0.5 - 4.0) / map_radius
	# Ocean and island
	draw_circle(center, map_size * 0.5 - 1.0, Color(0.09, 0.24, 0.4, 0.92))
	draw_circle(center, island_radius * _map_scale, Color(0.16, 0.42, 0.5, 1.0))
	draw_circle(center, play_radius * _map_scale, Color(0.32, 0.62, 0.36, 1.0))
	draw_arc(center, play_radius * _map_scale, 0.0, TAU, 40, Color(0.9, 0.84, 0.6, 0.9), 2.5, true)
	if world:
		for poi in world.get_pois():
			var p2: Vector2 = poi["pos2"]
			var map_pos := center + p2 * _map_scale
			var col: Color = poi["color"]
			draw_circle(map_pos, 4.2, Color(0.05, 0.08, 0.14, 0.8))
			draw_circle(map_pos, 3.0, col)
	if player and player.game and player.game.supply_pos != Vector3.ZERO:
		var spos := center + Vector2(player.game.supply_pos.x, player.game.supply_pos.z) * _map_scale
		draw_circle(spos, 5.5, Color(1.0, 0.72, 0.2, 0.3))
		draw_circle(spos, 3.5, Color(1.0, 0.72, 0.2, 0.95))
	if storm:
		var safe_c: Vector2 = center + storm.get_safe_center() * _map_scale
		var safe_r: float = storm.get_safe_radius() * _map_scale
		draw_arc(safe_c, safe_r, 0.0, TAU, 48, Color(1, 1, 1, 0.92), 2.0, true)
		var cur_c: Vector2 = center + storm.current_center * _map_scale
		var cur_r: float = storm.current_radius * _map_scale
		draw_arc(cur_c, cur_r, 0.0, TAU, 48, Color(0.78, 0.42, 1.0, 0.95), 2.6, true)
		# Tint the danger area outside the storm subtly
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
		draw_polygon(PackedVector2Array([tip, left, right_pt]), PackedColorArray([
			arrow_color, arrow_color, arrow_color
		]))
		draw_polyline(PackedVector2Array([tip, left, right_pt, tip]), accent_color, 1.8, true)
