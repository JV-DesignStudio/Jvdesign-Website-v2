extends Node
## Settings autoload: remembers mouse, aim, audio, difficulty, render scale,
## character choice and crosshair style.

const CONFIG_PATH := "user://stormcrest_settings.cfg"

const CHARACTERS := [
	{"id": "ranger", "name": "Ranger", "color": Color(0.26, 0.72, 0.52), "accent": Color(1.0, 0.92, 0.42), "hat": "beret"},
	{"id": "scout", "name": "Scout", "color": Color(0.35, 0.65, 0.95), "accent": Color(0.95, 0.98, 1.0), "hat": "cap"},
	{"id": "blaze", "name": "Blaze", "color": Color(0.95, 0.42, 0.28), "accent": Color(1.0, 0.82, 0.3), "hat": "helmet"},
	{"id": "phantom", "name": "Phantom", "color": Color(0.68, 0.38, 0.95), "accent": Color(0.92, 0.78, 1.0), "hat": "hood"},
	{"id": "frost", "name": "Frost", "color": Color(0.42, 0.86, 0.92), "accent": Color(0.96, 1.0, 1.0), "hat": "beanie"},
	{"id": "ember", "name": "Ember", "color": Color(1.0, 0.68, 0.22), "accent": Color(1.0, 0.96, 0.82), "hat": "bandana"},
]

const CROSSHAIR_STYLES := ["classic", "dot", "cross", "circle", "chevron", "plus"]
const CROSSHAIR_COLORS := {
	"white": Color(1.0, 1.0, 1.0),
	"green": Color(0.25, 1.0, 0.42),
	"cyan": Color(0.3, 0.95, 1.0),
	"yellow": Color(1.0, 0.92, 0.3),
	"pink": Color(1.0, 0.45, 0.72),
	"red": Color(1.0, 0.3, 0.3),
	"orange": Color(1.0, 0.65, 0.22),
	"purple": Color(0.72, 0.42, 1.0),
}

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
var character_index := 0
var crosshair_style := "classic"
var crosshair_color_name := "white"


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
	character_index = clampi(int(config.get_value("game", "character_index", character_index)), 0, CHARACTERS.size() - 1)
	crosshair_style = str(config.get_value("hud", "crosshair_style", crosshair_style))
	if crosshair_style not in CROSSHAIR_STYLES:
		crosshair_style = "classic"
	crosshair_color_name = str(config.get_value("hud", "crosshair_color", crosshair_color_name))
	if crosshair_color_name not in CROSSHAIR_COLORS:
		crosshair_color_name = "white"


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
	config.set_value("game", "character_index", character_index)
	config.set_value("hud", "crosshair_style", crosshair_style)
	config.set_value("hud", "crosshair_color", crosshair_color_name)
	config.save(CONFIG_PATH)


func get_difficulty_scale() -> Dictionary:
	match ai_difficulty:
		"easy":
			return {"accuracy": 0.72, "damage": 0.75, "fire_rate": 0.8, "speed": 0.9}
		"hard":
			return {"accuracy": 1.25, "damage": 1.35, "fire_rate": 1.15, "speed": 1.08}
		_:
			return {"accuracy": 1.0, "damage": 1.0, "fire_rate": 1.0, "speed": 1.0}


func get_character() -> Dictionary:
	return CHARACTERS[clampi(character_index, 0, CHARACTERS.size() - 1)]


func get_crosshair_color() -> Color:
	return CROSSHAIR_COLORS.get(crosshair_color_name, Color.WHITE)


func apply() -> void:
	var master_index := AudioServer.get_bus_index("Master")
	if master_index >= 0:
		AudioServer.set_bus_volume_db(master_index, linear_to_db(clampf(master_volume, 0.001, 1.0)))
		AudioServer.set_bus_mute(master_index, master_volume <= 0.001)
	var viewport := get_viewport()
	if viewport:
		viewport.scaling_3d_scale = clampf(render_scale, 0.5, 1.0)
