extends Control
## Draws the crosshair, hit marker, scope reticles, heal/shield shimmer
## and damage flash over the 3D view.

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


# --- Crosshair styles ---

func _draw_crosshair(c: Vector2) -> void:
	var style: String = Settings.crosshair_style
	var colour: Color = Settings.get_crosshair_color()
	var outline := Color(0, 0, 0, 0.55)
	var spread: float = player.get_spread_for_hud()
	var cs: float = clampf(Settings.crosshair_size, 0.7, 1.6)
	var gap := (5.0 + spread * 5.0) * cs
	var length := 9.0 * cs
	if player.aiming:
		colour = colour.lightened(0.15)
		colour.a = 0.98
		gap = (3.0 + spread * 4.0) * cs
	var thin := 2.0 * cs
	var thick := 4.0 * cs
	match style:
		"dot":
			draw_circle(c, 3.5 * cs, outline)
			draw_circle(c, 2.5 * cs, colour)
		"cross":
			for dir in [Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1)]:
				draw_line(c + dir * 2.0 * cs, c + dir * (2.0 * cs + length), outline, thick)
				draw_line(c + dir * 2.0 * cs, c + dir * (2.0 * cs + length), colour, thin)
		"circle":
			var r := gap + length * 0.5
			draw_arc(c, r, 0.0, TAU, 32, outline, thick, true)
			draw_arc(c, r, 0.0, TAU, 32, colour, thin, true)
			draw_circle(c, 2.0 * cs, outline)
			draw_circle(c, 1.2 * cs, colour)
		"chevron":
			var cw := (8.0 + spread * 3.0) * cs
			var ch := (6.0 + spread * 2.0) * cs
			draw_line(c + Vector2(-cw, ch), c + Vector2(0, 0), outline, thick)
			draw_line(c + Vector2(cw, ch), c + Vector2(0, 0), outline, thick)
			draw_line(c + Vector2(-cw, ch), c + Vector2(0, 0), colour, thin)
			draw_line(c + Vector2(cw, ch), c + Vector2(0, 0), colour, thin)
			draw_circle(c, 1.5 * cs, colour)
		"plus":
			var arm := 6.0 * cs
			var thick_size := 2.5 * cs
			draw_rect(Rect2(c.x - thick_size * 0.5, c.y - arm, thick_size, arm * 2.0), outline)
			draw_rect(Rect2(c.x - arm, c.y - thick_size * 0.5, arm * 2.0, thick_size), outline)
			draw_rect(Rect2(c.x - (thick_size - 1.0) * 0.5, c.y - arm + 0.5, thick_size - 1.0, arm * 2.0 - 1.0), colour)
			draw_rect(Rect2(c.x - arm + 0.5, c.y - (thick_size - 1.0) * 0.5, arm * 2.0 - 1.0, thick_size - 1.0), colour)
		_:
			# Classic: 4 lines + center dot
			for dir in [Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1)]:
				draw_line(c + dir * gap, c + dir * (gap + length), outline, thick)
				draw_line(c + dir * gap, c + dir * (gap + length), colour, thin)
			draw_circle(c, 2.4 * cs, outline)
			draw_circle(c, 1.4 * cs, colour)


# --- Per-weapon aim reticles ---

func _draw_aim_reticle(c: Vector2) -> void:
	if player == null or not player.alive or player.slots.is_empty():
		return
	var weapon_id := str(player.slots[player.current_slot]["id"])
	var colour: Color = Settings.get_crosshair_color()
	if weapon_id in ["sniper", "dmr"]:
		_draw_scope(c)
		return
	_draw_ads_frame(c, colour, weapon_id)
	match weapon_id:
		"ar":
			_draw_red_dot(c, colour)
		"smg":
			_draw_holo(c, colour)
		"shotgun":
			_draw_shotgun_reticle(c, colour)
		_:
			_draw_iron_sights(c, colour)


func _draw_ads_frame(c: Vector2, colour: Color, weapon_id: String) -> void:
	var cs: float = clampf(Settings.crosshair_size, 0.7, 1.6)
	var short_side := minf(size.x, size.y)
	# Soft edge focus so aiming feels like looking through an optic.
	for i in 3:
		var band := short_side * 0.035 * float(i + 1)
		var alpha := 0.1 - float(i) * 0.03
		draw_rect(Rect2(0, 0, size.x, band), Color(0.01, 0.02, 0.05, alpha))
		draw_rect(Rect2(0, size.y - band, size.x, band), Color(0.01, 0.02, 0.05, alpha))
		draw_rect(Rect2(0, 0, band, size.y), Color(0.01, 0.02, 0.05, alpha))
		draw_rect(Rect2(size.x - band, 0, band, size.y), Color(0.01, 0.02, 0.05, alpha))
	var dark := Color(0.02, 0.03, 0.05, 0.88)
	var rim := Color(0.78, 0.88, 1.0, 0.42)
	match weapon_id:
		"ar":
			var r := short_side * 0.15
			draw_circle(c, r + 8.0 * cs, Color(0.01, 0.02, 0.04, 0.5))
			draw_arc(c, r, 0.0, TAU, 48, dark, 7.0 * cs, true)
			draw_arc(c, r + 4.0 * cs, 0.0, TAU, 48, rim, 1.6 * cs, true)
			draw_arc(c, r - 6.0 * cs, 0.0, TAU, 48, Color(0.4, 0.8, 1.0, 0.16), 1.2 * cs, true)
			draw_line(c + Vector2(0, -r - 8.0 * cs), c + Vector2(0, -r - 26.0 * cs), dark, 6.0 * cs)
		"smg":
			var half := short_side * 0.135
			var box := Rect2(c - Vector2(half, half * 0.82), Vector2(half * 2.0, half * 1.64))
			draw_rect(box.grow(5.0 * cs), Color(0.01, 0.02, 0.04, 0.48))
			draw_rect(box, dark, false, 5.0 * cs)
			draw_rect(box.grow(3.0 * cs), rim, false, 1.4 * cs)
			for corner in [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)]:
				var p: Vector2 = c + corner * Vector2(half, half * 0.82)
				draw_line(p, p - corner * Vector2(18.0, 14.0) * cs, dark, 6.0 * cs)
		"shotgun":
			var half_w := short_side * 0.16
			var half_h := short_side * 0.1
			for sx in [-1.0, 1.0]:
				for sy in [-1.0, 1.0]:
					var corner := c + Vector2(sx * half_w, sy * half_h)
					draw_line(corner, corner - Vector2(sx * 28.0 * cs, 0), dark, 6.0 * cs)
					draw_line(corner, corner - Vector2(0, sy * 22.0 * cs), dark, 6.0 * cs)
					draw_line(corner - Vector2(0, sy * 4.0 * cs), corner - Vector2(sx * 20.0 * cs, sy * 4.0 * cs), rim, 1.4 * cs)
		_:
			var half := short_side * 0.105
			draw_line(c + Vector2(-half, -half * 0.25), c + Vector2(-half * 0.7, -half * 0.25), dark, 6.0 * cs)
			draw_line(c + Vector2(half, -half * 0.25), c + Vector2(half * 0.7, -half * 0.25), dark, 6.0 * cs)
			draw_line(c + Vector2(0, -half * 0.25), c + Vector2(0, -half * 0.05), dark, 4.0 * cs)
			draw_arc(c, half * 0.78, 0.0, TAU, 32, Color(0.7, 0.86, 1.0, 0.2), 1.2 * cs, true)
	var mag: float = float(Settings.fov) / maxf(float(player.camera.fov), 1.0)
	draw_string(ThemeDB.fallback_font, c + Vector2(short_side * 0.14, -short_side * 0.12), "%.1fx  ADS" % mag, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(colour.r, colour.g, colour.b, 0.8))


func _draw_red_dot(c: Vector2, colour: Color) -> void:
	var cs: float = clampf(Settings.crosshair_size, 0.7, 1.6)
	var r := minf(size.x, size.y) * 0.06 * cs
	draw_arc(c, r, 0.0, TAU, 32, Color(0.0, 0.0, 0.0, 0.3), 2.0 * cs, true)
	draw_circle(c, 3.5 * cs, colour)
	draw_circle(c, 2.0 * cs, colour.lightened(0.3))


func _draw_holo(c: Vector2, colour: Color) -> void:
	var cs: float = clampf(Settings.crosshair_size, 0.7, 1.6)
	var r := minf(size.x, size.y) * 0.055 * cs
	draw_arc(c, r, 0.0, TAU, 32, Color(colour.r, colour.g, colour.b, 0.65), 2.0 * cs, true)
	# Tick marks at cardinal points
	for i in 4:
		var angle := TAU * float(i) / 4.0
		var from := c + Vector2(cos(angle), sin(angle)) * (r - 4.0 * cs)
		var to := c + Vector2(cos(angle), sin(angle)) * (r + 4.0 * cs)
		draw_line(from, to, colour, 1.5 * cs)
	draw_circle(c, 2.0 * cs, colour)


func _draw_shotgun_reticle(c: Vector2, colour: Color) -> void:
	var cs: float = clampf(Settings.crosshair_size, 0.7, 1.6)
	var spread: float = player.get_spread_for_hud()
	var r := (14.0 + spread * 8.0) * cs
	draw_arc(c, r, 0.0, TAU, 24, Color(colour.r, colour.g, colour.b, 0.6), 2.5 * cs, true)
	draw_circle(c, 2.5 * cs, colour)
	# Inner cross
	for dir in [Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1)]:
		draw_line(c + dir * 4.0 * cs, c + dir * 8.0 * cs, colour, 1.5 * cs)


func _draw_iron_sights(c: Vector2, colour: Color) -> void:
	var cs: float = clampf(Settings.crosshair_size, 0.7, 1.6)
	var col := Color(colour.r, colour.g, colour.b, 0.85)
	draw_line(c + Vector2(-10.0 * cs, 0), c + Vector2(-4.0 * cs, 0), col, 2.0 * cs)
	draw_line(c + Vector2(4.0 * cs, 0), c + Vector2(10.0 * cs, 0), col, 2.0 * cs)
	draw_line(c + Vector2(0, 4.0 * cs), c + Vector2(0, 8.0 * cs), col, 2.0 * cs)
	draw_circle(c, 1.5 * cs, col)


func _draw_scope(c: Vector2) -> void:
	var max_dim := maxf(size.x, size.y)
	var cs: float = clampf(Settings.crosshair_size, 0.7, 1.6)
	var zoom: int = clampi(int(player.get("zoom_level")), 0, 2)
	var inner: float = minf(size.x, size.y) * float([0.42, 0.38, 0.34][zoom])
	var thickness := max_dim * 2.0
	draw_arc(c, inner + thickness * 0.5, 0.0, TAU, 96, Color(0.0, 0.0, 0.0, 0.97), thickness, true)
	draw_arc(c, inner + 12.0, 0.0, TAU, 96, Color(0.35, 0.45, 0.62, 0.22), 22.0, true)
	draw_arc(c, inner, 0.0, TAU, 96, Color(0.05, 0.05, 0.07, 1.0), 6.0, true)
	draw_arc(c, inner - 5.0, 0.0, TAU, 96, Color(0.7, 0.82, 1.0, 0.45), 1.5, true)
	# Subtle lens tint and thick outer barrel ring.
	draw_arc(c, inner - 12.0, 0.0, TAU, 96, Color(0.35, 0.55, 0.82, 0.1), 12.0, true)
	draw_arc(c, inner + 16.0, PI * 1.08, PI * 1.92, 32, Color(0.8, 0.9, 1.0, 0.16), 2.0, true)
	var dark := Color(0.02, 0.02, 0.03, 0.95)
	draw_line(c - Vector2(inner, 0), c - Vector2(inner * 0.18, 0), dark, 2.2 * cs)
	draw_line(c + Vector2(inner, 0), c + Vector2(inner * 0.18, 0), dark, 2.2 * cs)
	draw_line(c - Vector2(0, inner), c - Vector2(0, inner * 0.18), dark, 2.2 * cs)
	draw_line(c + Vector2(0, inner), c + Vector2(0, inner * 0.18), dark, 2.2 * cs)
	# Range marks
	for i in range(-4, 5):
		if i == 0:
			continue
		var y: float = c.y + float(i) * inner * 0.07
		draw_line(Vector2(c.x - inner * 0.28, y), Vector2(c.x - inner * 0.24, y), dark, 1.6)
		draw_line(Vector2(c.x + inner * 0.24, y), Vector2(c.x + inner * 0.28, y), dark, 1.6)
	# Real magnification readout from the current camera FOV.
	var mag: float = Settings.fov / maxf(float(player.camera.fov), 1.0)
	var zoom_text := "%.1fx" % mag
	draw_string(ThemeDB.fallback_font, Vector2(c.x + inner * 0.32, c.y + inner * 0.32), zoom_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(0.7, 0.82, 1.0, 0.72))
	draw_circle(c, 2.0 * cs, Settings.get_crosshair_color())


func _draw() -> void:
	if player == null or not is_instance_valid(player):
		return
	var c := size * 0.5
	# Subtle HUD corner trim and edge shade.
	var trim := Color(0.78, 0.9, 1.0, 0.26)
	var edge := 18.0
	var arm := 26.0
	for corner in [Vector2(0, 0), Vector2(1, 0), Vector2(0, 1), Vector2(1, 1)]:
		var base_p := Vector2(edge if corner.x == 0.0 else size.x - edge, edge if corner.y == 0.0 else size.y - edge)
		var sx := 1.0 if corner.x == 0.0 else -1.0
		var sy := 1.0 if corner.y == 0.0 else -1.0
		draw_line(base_p, base_p + Vector2(sx * arm, 0.0), trim, 1.6)
		draw_line(base_p, base_p + Vector2(0.0, sy * arm), trim, 1.6)
		draw_line(base_p + Vector2(sx * 4.0, sy * 4.0), base_p + Vector2(sx * (arm * 0.5), sy * 4.0), Color(1.0, 0.86, 0.42, 0.35), 1.4)
	draw_rect(Rect2(0, 0, size.x, 10), Color(0.01, 0.02, 0.05, 0.16))
	draw_rect(Rect2(0, size.y - 10, size.x, 10), Color(0.01, 0.02, 0.05, 0.16))
	# Crosshair or scope
	if player.has_method("is_using_scope") and player.is_using_scope():
		_draw_scope(c)
	elif player.aiming:
		_draw_aim_reticle(c)
	else:
		_draw_crosshair(c)
	# Directional damage indicator
	if player.get("last_hit_time") != null and float(player.last_hit_time) > 0.0 and player.last_hit_from != null and is_instance_valid(player.last_hit_from):
		var to_src: Vector3 = player.last_hit_from.global_position - player.global_position
		var rel: float = wrapf(atan2(-to_src.x, -to_src.z) - float(player.yaw), -PI, PI)
		var arc_angle := -PI * 0.5 - rel
		var arc_alpha: float = clampf(float(player.last_hit_time) / 1.1, 0.0, 1.0)
		var arc_r := minf(size.x, size.y) * 0.22
		draw_arc(c, arc_r, arc_angle - 0.24, arc_angle + 0.24, 18, Color(1.0, 0.25, 0.22, arc_alpha * 0.9), 7.0, true)
	# Hit marker
	if hit_timer > 0.0:
		var a := clampf(hit_timer / (0.24 if hit_headshot else 0.18), 0.0, 1.0)
		var hc := Color(1.0, 0.86, 0.25, a) if hit_headshot else Color(1.0, 0.38, 0.3, a)
		var reach := 21.0 if hit_headshot else 16.0
		var width := 3.2 if hit_headshot else 2.6
		for dir in [Vector2(1, 1), Vector2(-1, 1), Vector2(1, -1), Vector2(-1, -1)]:
			draw_line(c + dir * 7.0, c + dir * reach, hc, width)
		if hit_headshot:
			draw_string(ThemeDB.fallback_font, c + Vector2(-16, -24), "HEADSHOT", HORIZONTAL_ALIGNMENT_CENTER, 60, 12, Color(1.0, 0.86, 0.25, a))
	# Heal shimmer
	if not Settings.reduced_motion and player.get("_heal_flash") != null and float(player._heal_flash) > 0.0:
		var heal_a := clampf(float(player._heal_flash), 0.0, 0.6) * 0.4
		var thickness := minf(size.x, size.y) * 0.06
		var col := Color(0.3, 0.95, 0.5, heal_a)
		draw_rect(Rect2(0, 0, size.x, thickness), col)
		draw_rect(Rect2(0, size.y - thickness, size.x, thickness), col)
		draw_rect(Rect2(0, 0, thickness, size.y), col)
		draw_rect(Rect2(size.x - thickness, 0, thickness, size.y), col)
	# Shield shimmer
	if not Settings.reduced_motion and player.get("_shield_flash") != null and float(player._shield_flash) > 0.0:
		var shield_a := clampf(float(player._shield_flash), 0.0, 0.6) * 0.4
		var thickness := minf(size.x, size.y) * 0.06
		var col := Color(0.3, 0.6, 1.0, shield_a)
		draw_rect(Rect2(0, 0, size.x, thickness), col)
		draw_rect(Rect2(0, size.y - thickness, size.x, thickness), col)
		draw_rect(Rect2(0, 0, thickness, size.y), col)
		draw_rect(Rect2(size.x - thickness, 0, thickness, size.y), col)
	# Low health vignette + damage flash
	var low := 0.0
	if player.alive and player.health < 35.0:
		var pulse := 0.0 if Settings.reduced_motion else 0.15 * sin(_pulse * 6.0)
		low = (0.35 + pulse) * (1.0 - player.health / 35.0)
	if low > 0.0 or damage_flash > 0.0:
		var red_alpha := maxf(low * 0.45, clampf(damage_flash, 0.0, 1.0) * 0.35)
		var thickness := minf(size.x, size.y) * 0.09
		var col := Color(0.95, 0.1, 0.12, red_alpha)
		draw_rect(Rect2(0, 0, size.x, thickness), col)
		draw_rect(Rect2(0, size.y - thickness, size.x, thickness), col)
		draw_rect(Rect2(0, 0, thickness, size.y), col)
		draw_rect(Rect2(size.x - thickness, 0, thickness, size.y), col)
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.95, 0.1, 0.12, red_alpha * 0.25))
