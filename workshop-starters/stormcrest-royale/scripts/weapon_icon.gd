extends Control
## Small 2D weapon silhouette shown in the HUD so each weapon reads at a glance.

var weapon_id := "pistol"
var accent := Color(1.0, 0.86, 0.4)
var _rarity_color := Color(1, 1, 1)


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(132, 38)


func set_weapon(id: String, weapon_color: Color) -> void:
	weapon_id = id
	_rarity_color = weapon_color
	var visuals: Dictionary = Settings.get_weapon_visuals(id)
	accent = visuals["accent"]
	queue_redraw()


func _rect(x: float, y: float, w: float, h: float, color: Color) -> void:
	draw_rect(Rect2(x, y, w, h), color)


func _draw() -> void:
	var w := size.x
	var h := size.y
	if w <= 0.0 or h <= 0.0:
		return
	var base := Color(0.18, 0.21, 0.28)
	var light := Color(0.42, 0.46, 0.55)
	var cy := h * 0.52
	var col := accent
	match weapon_id:
		"pistol":
			_rect(w * 0.36, cy - 10.0, w * 0.34, 11.0, light)
			_rect(w * 0.42, cy - 8.0, w * 0.22, 8.0, col)
			_rect(w * 0.4, cy + 1.0, w * 0.1, 14.0, base)
			_rect(w * 0.69, cy - 6.0, w * 0.05, 4.0, Color(0.85, 0.9, 1.0))
		"smg":
			_rect(w * 0.2, cy - 9.0, w * 0.48, 12.0, light)
			_rect(w * 0.34, cy - 7.0, w * 0.26, 8.0, col)
			_rect(w * 0.34, cy + 3.0, w * 0.1, 15.0, base)
			_rect(w * 0.66, cy - 6.0, w * 0.16, 5.0, accent)
			_rect(w * 0.15, cy - 6.0, w * 0.07, 8.0, base)
			_rect(w * 0.54, cy - 13.0, w * 0.16, 3.0, light)
		"ar":
			_rect(w * 0.14, cy - 8.0, w * 0.56, 11.0, light)
			_rect(w * 0.3, cy - 6.0, w * 0.3, 7.0, col)
			_rect(w * 0.66, cy - 6.0, w * 0.24, 5.0, base)
			_rect(w * 0.46, cy + 3.0, w * 0.1, 14.0, base)
			_rect(w * 0.14, cy - 11.0, w * 0.16, 4.0, accent)
			_rect(w * 0.28, cy - 13.0, w * 0.18, 3.0, light)
		"shotgun":
			_rect(w * 0.12, cy - 10.0, w * 0.58, 12.0, base)
			_rect(w * 0.7, cy - 9.0, w * 0.22, 5.0, light)
			_rect(w * 0.7, cy - 2.0, w * 0.22, 5.0, light)
			_rect(w * 0.36, cy + 2.0, w * 0.14, 6.0, col)
			_rect(w * 0.12, cy - 6.0, w * 0.12, 8.0, accent)
		"dmr":
			_rect(w * 0.1, cy - 7.0, w * 0.62, 8.0, base)
			_rect(w * 0.72, cy - 8.0, w * 0.24, 3.5, light)
			_rect(w * 0.72, cy - 3.0, w * 0.24, 3.5, light)
			_rect(w * 0.34, cy - 13.0, w * 0.26, 5.0, col)
			_rect(w * 0.4, cy - 8.0, w * 0.1, 2.5, light)
			_rect(w * 0.36, cy + 1.0, w * 0.08, 11.0, accent)
		"sniper":
			_rect(w * 0.08, cy - 7.0, w * 0.66, 8.0, base)
			_rect(w * 0.74, cy - 10.0, w * 0.22, 4.0, light)
			_rect(w * 0.74, cy - 4.0, w * 0.22, 4.0, light)
			_rect(w * 0.34, cy - 15.0, w * 0.24, 6.0, col)
			_rect(w * 0.4, cy - 9.0, w * 0.1, 3.0, light)
			_rect(w * 0.34, cy + 1.0, w * 0.07, 12.0, accent)
			_rect(w * 0.5, cy + 1.0, w * 0.07, 12.0, accent)
		_:
			_rect(w * 0.25, cy - 8.0, w * 0.5, 10.0, light)
	var gem_positions: Dictionary = {"pistol": 0.55, "smg": 0.42, "ar": 0.35, "shotgun": 0.5, "sniper": 0.48, "dmr": 0.5}
	var gem_x: float = float(gem_positions.get(weapon_id, 0.5))
	draw_rect(Rect2(w * gem_x, cy - 12.0, 7.0, 7.0), _rarity_color)
