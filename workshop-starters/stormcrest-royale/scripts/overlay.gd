extends Control
## Draws the crosshair, hit marker and damage flash over the 3D view.

var player
var hit_timer := 0.0
var hit_headshot := false
var damage_flash := 0.0
var _pulse := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func _process(delta: float) -> void:
	hit_timer = maxf(0.0, hit_timer - delta)
	damage_flash = maxf(0.0, damage_flash - delta * 1.5)
	_pulse += delta
	queue_redraw()


func _draw_crosshair(c: Vector2) -> void:
	var spread: float = player.get_spread_for_hud()
	var gap := 5.0 + spread * 5.0
	var length := 9.0
	var colour := Color(1, 1, 1, 0.94)
	var outline := Color(0, 0, 0, 0.55)
	if player.aiming:
		colour = Color(1.0, 0.92, 0.55, 0.98)
		gap = 3.0 + spread * 4.0
	for dir in [Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1)]:
		draw_line(c + dir * gap, c + dir * (gap + length), outline, 4.0)
		draw_line(c + dir * gap, c + dir * (gap + length), colour, 2.0)
	draw_circle(c, 2.4, outline)
	draw_circle(c, 1.4, colour)


func _draw_scope(c: Vector2) -> void:
	var max_dim := maxf(size.x, size.y)
	var zoom: int = clampi(int(player.get("zoom_level")), 0, 2)
	var inner: float = minf(size.x, size.y) * float([0.42, 0.38, 0.34][zoom])
	var thickness := max_dim * 2.0
	draw_arc(c, inner + thickness * 0.5, 0.0, TAU, 96, Color(0.0, 0.0, 0.0, 0.97), thickness, true)
	draw_arc(c, inner, 0.0, TAU, 96, Color(0.05, 0.05, 0.07, 1.0), 6.0, true)
	draw_arc(c, inner - 5.0, 0.0, TAU, 96, Color(0.7, 0.82, 1.0, 0.45), 1.5, true)
	var dark := Color(0.02, 0.02, 0.03, 0.95)
	draw_line(c - Vector2(inner, 0), c - Vector2(inner * 0.18, 0), dark, 2.2)
	draw_line(c + Vector2(inner, 0), c + Vector2(inner * 0.18, 0), dark, 2.2)
	draw_line(c - Vector2(0, inner), c - Vector2(0, inner * 0.18), dark, 2.2)
	draw_line(c + Vector2(0, inner), c + Vector2(0, inner * 0.18), dark, 2.2)
	for i in range(-4, 5):
		if i == 0:
			continue
		var y: float = c.y + float(i) * inner * 0.07
		draw_line(Vector2(c.x - inner * 0.28, y), Vector2(c.x - inner * 0.24, y), dark, 1.6)
		draw_line(Vector2(c.x + inner * 0.24, y), Vector2(c.x + inner * 0.28, y), dark, 1.6)
	draw_circle(c, 2.0, Color(0.95, 0.25, 0.25, 0.95))

func _draw() -> void:
	if player == null or not is_instance_valid(player):
		return
	var c := size * 0.5
	if player.has_method("is_using_scope") and player.is_using_scope():
		_draw_scope(c)
	else:
		_draw_crosshair(c)
	if player.get("last_hit_time") != null and float(player.last_hit_time) > 0.0 and player.last_hit_from != null and is_instance_valid(player.last_hit_from):
		var to_src: Vector3 = player.last_hit_from.global_position - player.global_position
		var rel: float = wrapf(atan2(-to_src.x, -to_src.z) - float(player.yaw), -PI, PI)
		var arc_angle := -PI * 0.5 - rel
		var arc_alpha: float = clampf(float(player.last_hit_time) / 1.1, 0.0, 1.0)
		var arc_r := minf(size.x, size.y) * 0.22
		draw_arc(c, arc_r, arc_angle - 0.24, arc_angle + 0.24, 18, Color(1.0, 0.25, 0.22, arc_alpha * 0.9), 7.0, true)
	if hit_timer > 0.0:
		var a := clampf(hit_timer / (0.24 if hit_headshot else 0.18), 0.0, 1.0)
		var hc := Color(1.0, 0.86, 0.25, a) if hit_headshot else Color(1.0, 0.38, 0.3, a)
		var reach := 21.0 if hit_headshot else 16.0
		var width := 3.2 if hit_headshot else 2.6
		for dir in [Vector2(1, 1), Vector2(-1, 1), Vector2(1, -1), Vector2(-1, -1)]:
			draw_line(c + dir * 7.0, c + dir * reach, hc, width)
	var low := 0.0
	if player.alive and player.health < 35.0:
		low = (0.35 + 0.15 * sin(_pulse * 6.0)) * (1.0 - player.health / 35.0)
	if low > 0.0 or damage_flash > 0.0:
		var red_alpha := maxf(low * 0.45, clampf(damage_flash, 0.0, 1.0) * 0.35)
		var thickness := minf(size.x, size.y) * 0.09
		var col := Color(0.95, 0.1, 0.12, red_alpha)
		draw_rect(Rect2(0, 0, size.x, thickness), col)
		draw_rect(Rect2(0, size.y - thickness, size.x, thickness), col)
		draw_rect(Rect2(0, 0, thickness, size.y), col)
		draw_rect(Rect2(size.x - thickness, 0, thickness, size.y), col)
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.95, 0.1, 0.12, red_alpha * 0.25))
