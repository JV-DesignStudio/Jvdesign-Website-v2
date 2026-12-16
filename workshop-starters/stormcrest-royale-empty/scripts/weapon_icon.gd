extends Control
## TODO Stage 8: draw a distinct 2D weapon silhouette in the HUD for each weapon id.
var weapon_id := "pistol"

func set_weapon(id: String, _weapon_color: Color) -> void:
	weapon_id = id
	queue_redraw()
