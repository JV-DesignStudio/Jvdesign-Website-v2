extends Control
## Top-centre compass strip with cardinal points, degree ticks and landmark bearings.

var game
var player
var world
var _bg: StyleBoxFlat
var _pill: StyleBoxFlat


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(560, 84)
	clip_contents = true
	_bg = StyleBoxFlat.new()
	_bg.bg_color = Color(0.04, 0.07, 0.15, 0.82)
	_bg.border_color = Color(0.62, 0.82, 1.0, 0.34)
	_bg.set_border_width_all(1)
	_bg.border_width_bottom = 2
	_bg.set_corner_radius_all(16)
	_bg.shadow_color = Color(0.0, 0.02, 0.06, 0.34)
	_bg.shadow_size = 8
	_bg.shadow_offset = Vector2(0.0, 4.0)
	_pill = StyleBoxFlat.new()
	_pill.bg_color = Color(0.02, 0.04, 0.09, 0.92)
	_pill.border_color = Color(1.0, 0.84, 0.35, 0.55)
	_pill.set_border_width_all(1)
	_pill.set_corner_radius_all(10)


func configure(game_ref) -> void:
	game = game_ref
	player = game.player
	world = game.world


func _process(_delta: float) -> void:
	if visible:
		queue_redraw()


func _compass_label(degrees: float) -> String:
	var dirs := ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
	var idx: int = int(round(fposmod(degrees, 360.0) / 45.0)) % 8
	return dirs[idx]


func _draw() -> void:
	if player == null or world == null:
		return
	var w: float = size.x
	var h: float = size.y
	if w <= 0.0 or h <= 0.0:
		return
	var cx: float = w * 0.5
	var font: Font = ThemeDB.fallback_font
	if _bg:
		draw_style_box(_bg, Rect2(0, 0, w, h))
	else:
		draw_rect(Rect2(0, 0, w, h), Color(0.05, 0.08, 0.16, 0.62))
	draw_line(Vector2(18.0, 1.5), Vector2(w - 18.0, 1.5), Color(0.8, 0.9, 1.0, 0.22), 1.0)
	# Faint backing band behind the tick scale.
	draw_rect(Rect2(14.0, 27.0, w - 28.0, 15.0), Color(0.1, 0.16, 0.28, 0.34))
	draw_line(Vector2(18.0, 42.0), Vector2(w - 18.0, 42.0), Color(0.68, 0.82, 1.0, 0.24), 1.0)
	# Centre heading notch
	draw_colored_polygon(PackedVector2Array([Vector2(cx - 10.0, 0.5), Vector2(cx + 10.0, 0.5), Vector2(cx, 11.0)]), Color(1.0, 0.86, 0.35, 0.95))
	draw_line(Vector2(cx, 11.0), Vector2(cx, 42.0), Color(1.0, 0.86, 0.35, 0.32), 1.5)
	var heading: float = wrapf(-float(player.yaw), -PI, PI)
	var heading_deg: float = rad_to_deg(wrapf(heading, 0.0, TAU))
	if heading_deg < 0.0:
		heading_deg += 360.0
	var span: float = deg_to_rad(150.0)
	var half: float = span * 0.5
	var pixels_per_rad: float = (w - 44.0) / span
	var cardinals := ["N", "E", "S", "W"]
	# Fine degree ticks every 5 degrees.
	for i in 72:
		var bearing: float = deg_to_rad(float(i) * 5.0)
		var delta: float = wrapf(bearing - heading, -PI, PI)
		if absf(delta) > half:
			continue
		var x: float = cx + delta * pixels_per_rad
		var edge: float = clampf((half - absf(delta)) / (half * 0.22), 0.0, 1.0)
		var major: bool = i % 18 == 0
		var medium: bool = i % 6 == 0
		var tick_top: float = 30.0 if major else (33.0 if medium else 36.0)
		var tick_col := Color(1, 1, 1, (0.82 if major else (0.46 if medium else 0.2)) * edge)
		draw_line(Vector2(x, tick_top), Vector2(x, 41.0), tick_col, 2.2 if major else (1.4 if medium else 1.0))
		if major:
			var label: String = cardinals[i / 18]
			var is_north: bool = label == "N"
			draw_string(font, Vector2(x - 26.0, 22.0), label, HORIZONTAL_ALIGNMENT_CENTER, 52.0, 15, Color(1.0, 0.86, 0.38, 0.98) if is_north else Color(0.94, 0.97, 1.0, 0.95))
		elif medium:
			var deg_text := "%d" % (i * 5)
			draw_string(font, Vector2(x - 16.0, 21.0), deg_text, HORIZONTAL_ALIGNMENT_CENTER, 32.0, 9, Color(0.72, 0.82, 0.96, 0.58 * edge))
	# Landmark bearings with decluttered distance labels (nearest win).
	var player_pos: Vector3 = player.global_position
	var marker_list: Array[Dictionary] = []
	for poi in world.get_pois():
		var p2: Vector2 = poi["pos2"]
		var dx: float = p2.x - player_pos.x
		var dz: float = p2.y - player_pos.z
		var bearing: float = atan2(dx, -dz)
		var delta: float = wrapf(bearing - heading, -PI, PI)
		if absf(delta) > half * 0.96:
			continue
		var x: float = cx + delta * pixels_per_rad
		var edge_fade: float = clampf((half - absf(delta)) / (half * 0.18), 0.0, 1.0)
		var col: Color = poi["color"]
		var marker_y: float = 56.0
		draw_line(Vector2(x, 43.0), Vector2(x, marker_y - 4.0), Color(col.r, col.g, col.b, 0.45 * edge_fade), 1.0)
		draw_colored_polygon(PackedVector2Array([
			Vector2(x, marker_y - 5.5), Vector2(x + 4.8, marker_y), Vector2(x, marker_y + 5.5), Vector2(x - 4.8, marker_y)
		]), Color(0.02, 0.04, 0.09, 0.9))
		draw_colored_polygon(PackedVector2Array([
			Vector2(x, marker_y - 4.0), Vector2(x + 3.4, marker_y), Vector2(x, marker_y + 4.0), Vector2(x - 3.4, marker_y)
		]), col.lightened(0.18))
		var short_name: String = str(poi["name"]).split(" ")[0]
		if short_name.length() > 9:
			short_name = short_name.substr(0, 9)
		marker_list.append({
			"x": x, "dist": Vector2(dx, dz).length(), "name": short_name, "fade": edge_fade
		})
	marker_list.sort_custom(func(a, b): return float(a["dist"]) < float(b["dist"]))
	var used_x: Array[float] = []
	for m in marker_list:
		var mx: float = m["x"]
		if absf(mx - cx) <= 54.0:
			continue
		var clash := false
		for ux in used_x:
			if absf(ux - mx) < 68.0:
				clash = true
				break
		if clash:
			continue
		used_x.append(mx)
		draw_string(font, Vector2(mx - 52.0, 75.0), "%s %dm" % [str(m["name"]), int(round(float(m["dist"])))], HORIZONTAL_ALIGNMENT_CENTER, 104.0, 9, Color(1, 1, 1, 0.82 * float(m["fade"])))
	# Heading pill at the bottom centre.
	var pill_rect := Rect2(cx - 48.0, h - 22.0, 96.0, 19.0)
	if _pill:
		draw_style_box(_pill, pill_rect)
	var heading_text := "%s  %03d°" % [_compass_label(heading_deg), int(round(heading_deg)) % 360]
	draw_string(font, Vector2(cx - 48.0, h - 8.0), heading_text, HORIZONTAL_ALIGNMENT_CENTER, 96.0, 11, Color(1.0, 0.9, 0.58, 0.96))
