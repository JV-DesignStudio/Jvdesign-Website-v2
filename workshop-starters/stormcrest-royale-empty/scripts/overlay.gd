extends Control
## TODO Stage 8: crosshair styles/size/colour palettes, hit marker, damage flash,
## reduced-motion support and sniper scope overlay.
var player
var hit_timer := 0.0
var damage_flash := 0.0

func _process(delta: float) -> void:
	hit_timer = maxf(0.0, hit_timer - delta)
	damage_flash = maxf(0.0, damage_flash - delta * 1.5)
	queue_redraw()
