extends Control
## Top-centre compass strip with cardinal points and landmark bearings.

var game
var player
var world
var _bg: StyleBoxFlat


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(520, 62)
	clip_contents = true
	_bg = StyleBoxFlat.new()
	_bg.bg_color = Color(0.05, 0.08, 0.16, 0.72)
	_bg.border_color = Color(0.72, 0.85, 1.0, 0.38)
	_bg.border_width_bottom = 2
	_bg.corner_radius_bottom_left = 12
	_bg.corner_radius_bottom_right = 12
	_bg.shadow_color = Color(0.0, 0.02, 0.06, 0.3)
	_bg.shadow_size = 6
	_bg.shadow_offset = Vector2(0.0, 3.0)


func configure(game_ref) -> void:
	game = game_ref
	player = game.player
	world = game.world


func _process(_delta: float) -> void:
	if visible:
		queue_redraw()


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
	draw_line(Vector2(12.0, h - 1.0), Vector2(w - 12.0, h - 1.0), Color(0.7, 0.82, 1.0, 0.35), 1.5)
	# Centre heading notch
	draw_colored_polygon(PackedVector2Array([Vector2(cx - 9.0, 0.5), Vector2(cx + 9.0, 0.5), Vector2(cx, 10.0)]), Color(1.0, 0.86, 0.35, 0.9))
	var heading: float = -float(player.yaw)
	var span: float = deg_to_rad(120.0)
	var half: float = span * 0.5
	var pixels_per_rad: float = w / span
	var cardinals := ["N", "E", "S", "W"]
	for i in 24:
		var bearing: float = deg_to_rad(float(i) * 15.0)
		var delta: float = wrapf(bearing - heading, -PI, PI)
		if absf(delta) > half:
			continue
		var x: float = cx + delta * pixels_per_rad
		var major: bool = i % 6 == 0
		draw_line(Vector2(x, 22.0 if major else 28.0), Vector2(x, 34.0), Color(1, 1, 1, 0.75 if major else 0.28), 2.0 if major else 1.0)
		if major:
			var label: String = cardinals[i / 6]
			draw_string(font, Vector2(x - 24.0, 17.0), label, HORIZONTAL_ALIGNMENT_CENTER, 48.0, 13, Color(1.0, 0.9, 0.6, 0.95))
	var player_pos: Vector3 = player.global_position
	for poi in world.get_pois():
		var p2: Vector2 = poi["pos2"]
		var dx: float = p2.x - player_pos.x
		var dz: float = p2.y - player_pos.z
		var bearing: float = atan2(dx, -dz)
		var delta: float = wrapf(bearing - heading, -PI, PI)
		if absf(delta) > half:
			continue
		var x: float = cx + delta * pixels_per_rad
		var col: Color = poi["color"]
		draw_colored_polygon(PackedVector2Array([Vector2(x, 36.0), Vector2(x - 5.0, 46.0), Vector2(x + 5.0, 46.0)]), col)
		var short_name: String = str(poi["name"]).split(" ")[0]
		draw_string(font, Vector2(x - 46.0, 57.0), short_name, HORIZONTAL_ALIGNMENT_CENTER, 92.0, 9, Color(1, 1, 1, 0.82))
	draw_colored_polygon(PackedVector2Array([Vector2(cx - 6.0, 0.0), Vector2(cx + 6.0, 0.0), Vector2(cx, 8.0)]), Color(1.0, 0.86, 0.35))
