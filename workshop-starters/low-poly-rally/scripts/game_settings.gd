extends Node
## game_settings.gd - the player's options, saved in user://rally_settings.cfg.
##
## This is an autoload named GameSettings. The car, camera, HUD and options
## menu all read from it, so options are easy to add in one place.
##
## Options:
##   damage_multiplier    - scales every crash
##   steering_sensitivity - scales steering lock
##   traction_assist      - softens the throttle on loose surfaces
##   abs_assist           - softens the brakes
##   hud_visible          - show or hide the race HUD
##   default_camera       - chase, bonnet or cockpit
##   keybinds             - one saved physical key per input action

signal changed

const SAVE_PATH := "user://rally_settings.cfg"
const ACTIONS := [
	"accelerate", "brake", "reverse", "steer_left", "steer_right", "handbrake",
	"nitro", "reset", "respawn", "camera_next", "camera_prev",
]

var damage_multiplier := 1.0
var steering_sensitivity := 1.0
var traction_assist := 0.0
var abs_assist := 0.0
var hud_visible := true
var pacenotes_enabled := true
var default_camera := 0
var master_volume := 0.8
var music_volume := 0.5
var fullscreen := false
var window_width := 1280
var window_height := 720
var keybinds: Dictionary = {}
var car_livery_color := Color(0, 0, 0, 0)  # alpha=0 means "use default"
var suspension_stiffness := 1.0
var brake_bias := 1.0
var turbo_multiplier := 1.0
var random_stage_seed := 0
var last_stage_path := "res://scenes/rally_stage.tscn"

var _defaults: Dictionary = {}

func _ready() -> void:
	_capture_defaults()
	load_settings()
	_apply_all_keybinds()
	apply_audio()
	apply_display()

func apply_audio() -> void:
	var bus := AudioServer.get_bus_index("Master")
	if bus < 0:
		return
	if master_volume <= 0.001:
		AudioServer.set_bus_mute(bus, true)
	else:
		AudioServer.set_bus_mute(bus, false)
		AudioServer.set_bus_volume_db(bus, linear_to_db(clampf(master_volume, 0.001, 1.0)))

func apply_display() -> void:
	# The browser owns the canvas size and fullscreen, so skip native calls.
	if OS.has_feature("web"):
		return
	if fullscreen:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
	else:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
		DisplayServer.window_set_size(Vector2i(window_width, window_height))

func commit() -> void:
	save_settings()
	changed.emit()

func _capture_defaults() -> void:
	for action in ACTIONS:
		if not InputMap.has_action(action):
			continue
		for event in InputMap.action_get_events(action):
			if event is InputEventKey:
				var key := event as InputEventKey
				_defaults[action] = key.physical_keycode
				break

func load_settings() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return
	damage_multiplier = float(cfg.get_value("settings", "damage_multiplier", damage_multiplier))
	steering_sensitivity = float(cfg.get_value("settings", "steering_sensitivity", steering_sensitivity))
	traction_assist = float(cfg.get_value("settings", "traction_assist", traction_assist))
	abs_assist = float(cfg.get_value("settings", "abs_assist", abs_assist))
	hud_visible = bool(cfg.get_value("settings", "hud_visible", hud_visible))
	pacenotes_enabled = bool(cfg.get_value("settings", "pacenotes_enabled", pacenotes_enabled))
	default_camera = int(cfg.get_value("settings", "default_camera", default_camera))
	master_volume = float(cfg.get_value("settings", "master_volume", master_volume))
	music_volume = float(cfg.get_value("settings", "music_volume", music_volume))
	fullscreen = bool(cfg.get_value("settings", "fullscreen", fullscreen))
	window_width = int(cfg.get_value("settings", "window_width", window_width))
	window_height = int(cfg.get_value("settings", "window_height", window_height))
	var lc: String = str(cfg.get_value("settings", "car_livery_color", ""))
	if lc != "":
		car_livery_color = Color(lc)
	suspension_stiffness = float(cfg.get_value("settings", "suspension_stiffness", suspension_stiffness))
	brake_bias = float(cfg.get_value("settings", "brake_bias", brake_bias))
	turbo_multiplier = float(cfg.get_value("settings", "turbo_multiplier", turbo_multiplier))
	var saved_stage := str(cfg.get_value("settings", "last_stage_path", last_stage_path))
	if saved_stage != "":
		last_stage_path = saved_stage
	if cfg.has_section("keybinds"):
		for action in ACTIONS:
			var saved := int(cfg.get_value("keybinds", action, 0))
			if saved != 0:
				keybinds[action] = saved

func save_settings() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("settings", "damage_multiplier", damage_multiplier)
	cfg.set_value("settings", "steering_sensitivity", steering_sensitivity)
	cfg.set_value("settings", "traction_assist", traction_assist)
	cfg.set_value("settings", "abs_assist", abs_assist)
	cfg.set_value("settings", "hud_visible", hud_visible)
	cfg.set_value("settings", "pacenotes_enabled", pacenotes_enabled)
	cfg.set_value("settings", "default_camera", default_camera)
	cfg.set_value("settings", "master_volume", master_volume)
	cfg.set_value("settings", "music_volume", music_volume)
	cfg.set_value("settings", "fullscreen", fullscreen)
	cfg.set_value("settings", "window_width", window_width)
	cfg.set_value("settings", "window_height", window_height)
	if car_livery_color.a > 0.1:
		cfg.set_value("settings", "car_livery_color", car_livery_color.to_html())
	cfg.set_value("settings", "suspension_stiffness", suspension_stiffness)
	cfg.set_value("settings", "brake_bias", brake_bias)
	cfg.set_value("settings", "turbo_multiplier", turbo_multiplier)
	cfg.set_value("settings", "last_stage_path", last_stage_path)
	for action in keybinds.keys():
		cfg.set_value("keybinds", action, keybinds[action])
	cfg.save(SAVE_PATH)

func key_name(action: String) -> String:
	var code := int(keybinds.get(action, _defaults.get(action, 0)))
	if code == 0:
		return "--"
	return OS.get_keycode_string(code)

func set_keybind(action: String, physical_keycode: int) -> void:
	if physical_keycode == 0:
		return
	keybinds[action] = physical_keycode
	_apply_keybind(action, physical_keycode)
	commit()

func reset_keybinds() -> void:
	keybinds.clear()
	_apply_all_keybinds()
	commit()

func _apply_all_keybinds() -> void:
	for action in ACTIONS:
		var code := int(keybinds.get(action, _defaults.get(action, 0)))
		_apply_keybind(action, code)

func _apply_keybind(action: String, physical_keycode: int) -> void:
	if not InputMap.has_action(action) or physical_keycode == 0:
		return
	# Replace the keyboard binding but keep any gamepad events intact.
	for event in InputMap.action_get_events(action):
		if event is InputEventKey:
			InputMap.action_erase_event(action, event)
	var key := InputEventKey.new()
	key.physical_keycode = physical_keycode
	InputMap.action_add_event(action, key)
