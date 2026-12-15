extends Control
## Small 2D preview of the chosen ranger, including their hat.

var _time := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(84, 84)
	size = Vector2(84, 84)


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	var ch: Dictionary = Settings.get_character()
	var col: Color = ch["color"]
	var accent: Color = ch["accent"]
	var hat := str(ch["hat"])
	var c := size * 0.5 + Vector2(0, 4.0)
	var bob := sin(_time * 2.0) * 1.5
	c.y += bob
	draw_circle(size * 0.5, minf(size.x, size.y) * 0.46, Color(0.05, 0.08, 0.15, 0.55))
	draw_arc(size * 0.5, minf(size.x, size.y) * 0.46, 0.0, TAU, 40, col.lightened(0.25), 2.5, true)
	# Body
	draw_rect(Rect2(c.x - 17, c.y + 2, 34, 26), col)
	draw_rect(Rect2(c.x - 11, c.y + 8, 22, 7), accent)
	# Head
	draw_circle(c + Vector2(0, -12), 14, Color(1.0, 0.82, 0.68))
	draw_circle(c + Vector2(-5, -13), 2.0, Color(0.12, 0.12, 0.18))
	draw_circle(c + Vector2(5, -13), 2.0, Color(0.12, 0.12, 0.18))
	draw_arc(c + Vector2(0, -8), 5.0, 0.2, PI - 0.2, 10, Color(0.4, 0.2, 0.18), 1.6, true)
	# Hats
	match hat:
		"beret":
			draw_circle(c + Vector2(-2, -25), 13, accent)
			draw_rect(Rect2(c.x - 15, c.y - 26, 30, 5), accent.darkened(0.18))
		"cap":
			draw_circle(c + Vector2(0, -24), 12, accent)
			draw_rect(Rect2(c.x - 16, c.y - 24, 20, 5), accent.darkened(0.16))
			draw_rect(Rect2(c.x + 2, c.y - 24, 16, 5), accent.darkened(0.24))
		"helmet":
			draw_circle(c + Vector2(0, -19), 17, col.lightened(0.18))
			draw_rect(Rect2(c.x - 17, c.y - 15, 34, 7), col.lightened(0.28))
		"hood":
			draw_arc(c + Vector2(0, -12), 17, PI, TAU, 22, col.darkened(0.25), 8.0, true)
			draw_rect(Rect2(c.x - 17, c.y - 16, 5, 22), col.darkened(0.25))
			draw_rect(Rect2(c.x + 12, c.y - 16, 5, 22), col.darkened(0.25))
		"beanie":
			draw_rect(Rect2(c.x - 14, c.y - 29, 28, 11), accent)
			draw_circle(c + Vector2(0, -31), 5, accent.lightened(0.25))
		"bandana":
			draw_rect(Rect2(c.x - 15, c.y - 22, 30, 7), accent)
			draw_colored_polygon(PackedVector2Array([
				c + Vector2(14, -20), c + Vector2(25, -16), c + Vector2(19, -10)
			]), accent.darkened(0.15))
		"crown":
			draw_rect(Rect2(c.x - 14, c.y - 28, 28, 7), accent)
			for i in 3:
				var sx := c.x - 11 + i * 10
				draw_colored_polygon(PackedVector2Array([
					Vector2(sx, c.y - 28), Vector2(sx + 5, c.y - 37), Vector2(sx + 10, c.y - 28)
				]), accent.lightened(0.15))
			draw_circle(c + Vector2(0, -27), 2.5, Color(0.4, 0.9, 1.0))
		_:
			draw_rect(Rect2(c.x - 14, c.y - 26, 28, 8), accent)
