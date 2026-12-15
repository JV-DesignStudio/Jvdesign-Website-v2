extends Node
## TODO Stage 8: settings autoload.
## Save sensitivity, aim_sensitivity, master_volume, render_scale, shadows
## and ai_difficulty to user://stormcrest_settings.cfg and apply them.
var sensitivity := 1.0
var aim_sensitivity := 0.75
var fov := 76.0
var invert_y := false
var toggle_aim := false
var master_volume := 0.8
var render_scale := 1.0
var shadows := true
var ai_difficulty := "normal"

func apply() -> void:
	pass
