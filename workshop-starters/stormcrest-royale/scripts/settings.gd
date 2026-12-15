extends Node
## Settings autoload: remembers mouse, aim, audio, difficulty and render scale.

const CONFIG_PATH := "user://stormcrest_settings.cfg"

var sensitivity := 1.0
var aim_sensitivity := 0.75
var fov := 76.0
var invert_y := false
var toggle_aim := false
var master_volume := 0.8
var quality := 1
var render_scale := 1.0
var shadows := true
var ai_difficulty := "normal"


func _ready() -> void:
	load_settings()
	apply()


func load_settings() -> void:
	var config := ConfigFile.new()
	if config.load(CONFIG_PATH) != OK:
		return
	sensitivity = float(config.get_value("controls", "sensitivity", sensitivity))
	aim_sensitivity = float(config.get_value("controls", "aim_sensitivity", aim_sensitivity))
	fov = float(config.get_value("controls", "fov", fov))
	invert_y = bool(config.get_value("controls", "invert_y", invert_y))
	toggle_aim = bool(config.get_value("controls", "toggle_aim", toggle_aim))
	master_volume = float(config.get_value("audio", "master_volume", master_volume))
	quality = int(config.get_value("video", "quality", quality))
	render_scale = float(config.get_value("video", "render_scale", render_scale))
	shadows = bool(config.get_value("video", "shadows", shadows))
	ai_difficulty = str(config.get_value("game", "ai_difficulty", ai_difficulty))


func save_settings() -> void:
	var config := ConfigFile.new()
	config.set_value("controls", "sensitivity", sensitivity)
	config.set_value("controls", "aim_sensitivity", aim_sensitivity)
	config.set_value("controls", "fov", fov)
	config.set_value("controls", "invert_y", invert_y)
	config.set_value("controls", "toggle_aim", toggle_aim)
	config.set_value("audio", "master_volume", master_volume)
	config.set_value("video", "quality", quality)
	config.set_value("video", "render_scale", render_scale)
	config.set_value("video", "shadows", shadows)
	config.set_value("game", "ai_difficulty", ai_difficulty)
	config.save(CONFIG_PATH)


func get_difficulty_scale() -> Dictionary:
	match ai_difficulty:
		"easy":
			return {"accuracy": 0.72, "damage": 0.75, "fire_rate": 0.8, "speed": 0.9}
		"hard":
			return {"accuracy": 1.25, "damage": 1.35, "fire_rate": 1.15, "speed": 1.08}
		_:
			return {"accuracy": 1.0, "damage": 1.0, "fire_rate": 1.0, "speed": 1.0}


func apply() -> void:
	var master_index := AudioServer.get_bus_index("Master")
	if master_index >= 0:
		AudioServer.set_bus_volume_db(master_index, linear_to_db(clampf(master_volume, 0.001, 1.0)))
		AudioServer.set_bus_mute(master_index, master_volume <= 0.001)
	var viewport := get_viewport()
	if viewport:
		viewport.scaling_3d_scale = clampf(render_scale, 0.5, 1.0)
