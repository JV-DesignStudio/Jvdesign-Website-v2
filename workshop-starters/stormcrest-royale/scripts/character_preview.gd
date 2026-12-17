extends Control
## Animated 2D preview of the chosen ranger, including their outfit colours,
## hat, banner trim and weapon.

var _time := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(120, 120)
	size = Vector2(120, 120)


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	var ch: Dictionary = Settings.get_character()
	var col: Color = ch["color"]
	var accent: Color = ch["accent"]
	var hat := str(ch["hat"])
	var w: float = maxf(size.x, 1.0)
	var h: float = maxf(size.y, 1.0)
	var s: float = minf(w, h) / 100.0
	var c := Vector2(w * 0.5, h * 0.54)
	var bob := sin(_time * 2.0) * 1.8 * s
	c.y += bob
	var dark := col.darkened(0.3)
	var skin := Color(1.0, 0.82, 0.68)
	var radius: float = minf(w, h) * 0.45
	# Soft backdrop, ring, shadow and banner stripes
	draw_circle(Vector2(w * 0.5, h * 0.5), radius, Color(0.04, 0.07, 0.14, 0.55))
	draw_arc(Vector2(w * 0.5, h * 0.5), radius, 0.0, TAU, 48, col.lightened(0.28), 2.5 * s, true)
	draw_arc(Vector2(w * 0.5, h * 0.5), radius - 5.0 * s, 0.0, TAU, 48, Color(accent.r, accent.g, accent.b, 0.32), 1.4 * s, true)
	draw_rect(Rect2(w * 0.5 - 22.0 * s, h * 0.86, 44.0 * s, 4.0 * s), Color(0.02, 0.04, 0.08, 0.45))
	var banner: Color = Profile.get_banner_color()
	draw_rect(Rect2(w * 0.5 - 30.0 * s, h * 0.83, 60.0 * s, 3.0 * s), Color(banner.r, banner.g, banner.b, 0.8))
	# Legs and boots
	var leg_swing := sin(_time * 2.0) * 2.0 * s
	draw_rect(Rect2(c.x - 13.0 * s, c.y + 20.0 * s, 10.0 * s, 25.0 * s), dark)
	draw_rect(Rect2(c.x + 3.0 * s, c.y + 20.0 * s, 10.0 * s, 25.0 * s), dark)
	draw_rect(Rect2(c.x - 15.0 * s, c.y + 41.0 * s + leg_swing, 14.0 * s, 6.0 * s), Color(0.1, 0.12, 0.18))
	draw_rect(Rect2(c.x + 1.0 * s, c.y + 41.0 * s - leg_swing, 14.0 * s, 6.0 * s), Color(0.1, 0.12, 0.18))
	draw_rect(Rect2(c.x - 11.0 * s, c.y + 28.0 * s, 8.0 * s, 4.0 * s), accent.darkened(0.2))
	draw_rect(Rect2(c.x + 3.0 * s, c.y + 28.0 * s, 8.0 * s, 4.0 * s), accent.darkened(0.2))
	# Arms and shoulders
	draw_rect(Rect2(c.x - 29.0 * s, c.y + 2.0 * s, 10.0 * s, 30.0 * s), col.darkened(0.12))
	draw_rect(Rect2(c.x + 19.0 * s, c.y + 2.0 * s, 10.0 * s, 28.0 * s), col.darkened(0.12))
	draw_rect(Rect2(c.x - 30.0 * s, c.y + 30.0 * s, 11.0 * s, 7.0 * s), accent)
	draw_rect(Rect2(c.x + 19.0 * s, c.y + 28.0 * s, 11.0 * s, 7.0 * s), accent)
	# Torso, belt, chest plate and backpack strap
	draw_rect(Rect2(c.x - 19.0 * s, c.y - 4.0 * s, 38.0 * s, 35.0 * s), col)
	draw_rect(Rect2(c.x - 13.0 * s, c.y + 2.0 * s, 26.0 * s, 8.0 * s), accent)
	draw_rect(Rect2(c.x - 21.0 * s, c.y + 13.0 * s, 42.0 * s, 5.0 * s), dark)
	draw_rect(Rect2(c.x - 4.0 * s, c.y + 13.0 * s, 8.0 * s, 5.0 * s), accent.lightened(0.2))
	draw_rect(Rect2(c.x - 7.0 * s, c.y + 4.0 * s, 14.0 * s, 6.0 * s), col.lightened(0.18))
	draw_rect(Rect2(c.x - 24.0 * s, c.y + 1.0 * s, 5.0 * s, 18.0 * s), Color(0.2, 0.24, 0.34))
	# Head and face
	var head := c + Vector2(0, -17.0 * s)
	draw_circle(head, 15.0 * s, skin)
	draw_rect(Rect2(head.x - 12.0 * s, head.y - 3.0 * s, 24.0 * s, 3.0 * s), Color(0.14, 0.17, 0.26))
	draw_circle(head + Vector2(-5.5 * s, -1.0 * s), 2.4 * s, Color(0.14, 0.16, 0.24))
	draw_circle(head + Vector2(5.5 * s, -1.0 * s), 2.4 * s, Color(0.14, 0.16, 0.24))
	draw_arc(head + Vector2(0, 4.0 * s), 5.0 * s, 0.25, PI - 0.25, 10, Color(0.4, 0.2, 0.18), 1.6 * s, true)
	# Hats
	match hat:
		"beret":
			draw_circle(head + Vector2(-2, -12) * s, 14.0 * s, accent)
			draw_rect(Rect2(head.x - 16.0 * s, head.y - 13.0 * s, 32.0 * s, 5.0 * s), accent.darkened(0.18))
			draw_circle(head + Vector2(12, -15) * s, 3.0 * s, accent.darkened(0.25))
		"cap":
			draw_circle(head + Vector2(0, -11) * s, 13.0 * s, accent)
			draw_rect(Rect2(head.x - 17.0 * s, head.y - 11.0 * s, 21.0 * s, 5.0 * s), accent.darkened(0.16))
			draw_rect(Rect2(head.x + 2.0 * s, head.y - 11.0 * s, 18.0 * s, 5.0 * s), accent.darkened(0.24))
		"helmet":
			draw_circle(head + Vector2(0, -6) * s, 18.0 * s, col.lightened(0.18))
			draw_rect(Rect2(head.x - 18.0 * s, head.y - 4.0 * s, 36.0 * s, 6.0 * s), col.lightened(0.3))
			draw_rect(Rect2(head.x - 2.0 * s, head.y - 21.0 * s, 4.0 * s, 10.0 * s), accent)
		"hood":
			draw_arc(head + Vector2(0, -2) * s, 18.0 * s, PI, TAU, 22, col.darkened(0.25), 8.0 * s, true)
			draw_rect(Rect2(head.x - 18.0 * s, head.y - 6.0 * s, 5.0 * s, 23.0 * s), col.darkened(0.25))
			draw_rect(Rect2(head.x + 13.0 * s, head.y - 6.0 * s, 5.0 * s, 23.0 * s), col.darkened(0.25))
		"beanie":
			draw_rect(Rect2(head.x - 15.0 * s, head.y - 19.0 * s, 30.0 * s, 11.0 * s), accent)
			draw_circle(head + Vector2(0, -21) * s, 5.0 * s, accent.lightened(0.25))
		"bandana":
			draw_rect(Rect2(head.x - 16.0 * s, head.y - 11.0 * s, 32.0 * s, 7.0 * s), accent)
			draw_colored_polygon(PackedVector2Array([
				head + Vector2(15, -9) * s, head + Vector2(27, -5) * s, head + Vector2(20, 2) * s
			]), accent.darkened(0.15))
		"crown":
			draw_rect(Rect2(head.x - 15.0 * s, head.y - 18.0 * s, 30.0 * s, 7.0 * s), accent)
			for i in 3:
				var sx: float = head.x - 12.0 * s + i * 10.0 * s
				draw_colored_polygon(PackedVector2Array([
					Vector2(sx, head.y - 18.0 * s), Vector2(sx + 5.0 * s, head.y - 27.0 * s), Vector2(sx + 10.0 * s, head.y - 18.0 * s)
				]), accent.lightened(0.15))
			draw_circle(head + Vector2(0, -17) * s, 2.5 * s, Color(0.4, 0.9, 1.0))
		"tophat":
			draw_rect(Rect2(head.x - 12.0 * s, head.y - 24.0 * s, 24.0 * s, 15.0 * s), Color(0.16, 0.17, 0.22))
			draw_rect(Rect2(head.x - 18.0 * s, head.y - 13.0 * s, 36.0 * s, 5.0 * s), Color(0.16, 0.17, 0.22))
			draw_rect(Rect2(head.x - 12.0 * s, head.y - 16.0 * s, 24.0 * s, 4.0 * s), accent)
		"explorer":
			draw_circle(head + Vector2(0, -11) * s, 14.0 * s, Color(0.74, 0.62, 0.4))
			draw_rect(Rect2(head.x - 19.0 * s, head.y - 11.0 * s, 38.0 * s, 5.0 * s), Color(0.62, 0.5, 0.3))
		_:
			draw_rect(Rect2(head.x - 15.0 * s, head.y - 16.0 * s, 30.0 * s, 8.0 * s), accent)
	# Shoulder weapon silhouette
	draw_rect(Rect2(c.x + 12.0 * s, c.y + 8.0 * s, 28.0 * s, 7.0 * s), accent.lightened(0.15))
	draw_rect(Rect2(c.x + 34.0 * s, c.y + 9.0 * s, 14.0 * s, 4.0 * s), Color(0.16, 0.18, 0.24))
	draw_rect(Rect2(c.x + 18.0 * s, c.y + 15.0 * s, 7.0 * s, 10.0 * s), dark)
