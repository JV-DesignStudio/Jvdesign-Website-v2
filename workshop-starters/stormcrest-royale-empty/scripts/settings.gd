extends Node
## TODO Stage 8: settings autoload.
## Save sensitivity, aim_sensitivity, touch/gamepad tuning, aim assist,
## master_volume, render_scale, shadows, accessibility options, character and
## crosshair choices to user://stormcrest_settings.cfg and apply them.
var sensitivity := 1.0
var aim_sensitivity := 0.75
var fov := 76.0
var invert_y := false
var toggle_aim := false
var master_volume := 0.8
var render_scale := 1.0
var shadows := true
var ai_difficulty := "normal"
var touch_sensitivity := 1.0
var joy_sensitivity := 1.0
var stick_deadzone := 0.22
var aim_assist := true
var screen_shake := true
var reduced_motion := false
var character_index := 0
var champion_unlocked := false
var crosshair_style := "classic"
var crosshair_color_name := "white"
var crosshair_size := 1.0
var reticle_palette := "default"
var hat_override := "auto"
var coach_seen := false

func apply() -> void:
	pass
