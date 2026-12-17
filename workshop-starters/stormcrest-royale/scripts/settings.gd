extends Node
## Settings autoload: remembers mouse, aim, audio, difficulty, render scale,
## character choice, crosshair style, touch/gamepad tuning and accessibility.

const CONFIG_PATH := "user://stormcrest_settings.cfg"

const CHARACTERS := [
	{"id": "ranger", "name": "Ranger", "color": Color(0.26, 0.72, 0.52), "accent": Color(1.0, 0.92, 0.42), "hat": "beret"},
	{"id": "scout", "name": "Scout", "color": Color(0.35, 0.65, 0.95), "accent": Color(0.95, 0.98, 1.0), "hat": "cap"},
	{"id": "blaze", "name": "Blaze", "color": Color(0.95, 0.42, 0.28), "accent": Color(1.0, 0.82, 0.3), "hat": "helmet"},
	{"id": "phantom", "name": "Phantom", "color": Color(0.68, 0.38, 0.95), "accent": Color(0.92, 0.78, 1.0), "hat": "hood"},
	{"id": "frost", "name": "Frost", "color": Color(0.42, 0.86, 0.92), "accent": Color(0.96, 1.0, 1.0), "hat": "beanie"},
	{"id": "ember", "name": "Ember", "color": Color(1.0, 0.68, 0.22), "accent": Color(1.0, 0.96, 0.82), "hat": "bandana"},
	{"id": "champion", "name": "Champion", "color": Color(0.98, 0.8, 0.22), "accent": Color(0.3, 0.9, 1.0), "hat": "crown", "locked": true},
]

const HAT_OPTIONS := [
	{"id": "auto", "name": "Character hat"},
	{"id": "tophat", "name": "Top Hat (level 3)", "level": 3},
	{"id": "explorer", "name": "Explorer Cap (2 daily contracts)", "daily": 2},
]
const MAX_LOADOUT := 3
const LOOK_PALETTES := [
	{"id": "classic", "name": "Classic", "requirement": "", "color": Color(0, 0, 0, 0), "accent": Color(0, 0, 0, 0)},
	{"id": "sunset", "name": "Sunset", "requirement": "Level 2", "color": Color(0.96, 0.46, 0.3), "accent": Color(1.0, 0.86, 0.42)},
	{"id": "ocean", "name": "Ocean", "requirement": "Level 4", "color": Color(0.22, 0.58, 0.92), "accent": Color(0.7, 0.96, 1.0)},
	{"id": "forest", "name": "Forest", "requirement": "Play 3 matches", "color": Color(0.3, 0.68, 0.36), "accent": Color(0.94, 0.88, 0.5)},
	{"id": "royal", "name": "Royal", "requirement": "2 daily contracts", "color": Color(0.6, 0.34, 0.92), "accent": Color(1.0, 0.82, 0.95)},
	{"id": "midnight", "name": "Midnight", "requirement": "Level 6", "color": Color(0.24, 0.27, 0.38), "accent": Color(0.98, 0.86, 0.42)},
	{"id": "snow", "name": "Snow", "requirement": "1 win or 4 daily contracts", "color": Color(0.82, 0.9, 0.96), "accent": Color(0.3, 0.68, 0.94)},
	{"id": "aurora", "name": "Aurora", "requirement": "3 daily contracts", "color": Color(0.16, 0.72, 0.68), "accent": Color(0.78, 0.42, 1.0)},
	{"id": "lava", "name": "Lava", "requirement": "5 daily contracts", "color": Color(0.86, 0.28, 0.18), "accent": Color(1.0, 0.74, 0.2)},
]
const LOADOUT_WEAPONS := ["pistol", "smg", "ar", "shotgun", "sniper", "dmr"]
const DEFAULT_KEYBINDS := {
	"reload": KEY_R, "interact": KEY_E, "heal": KEY_H, "shield": KEY_G,
	"inventory": KEY_TAB, "map": KEY_M, "jump": KEY_SPACE,
	"sprint": KEY_SHIFT, "crouch": KEY_CTRL, "swap": KEY_Q, "melee": KEY_V,
}
const CONTROL_HELP_KEYBOARD := "WASD move | Mouse look | Left click fire | Right click aim | Wheel zoom | 1-6 weapons | Q swap | V melee | R reload | E pick up | H heal | G shield | Shift sprint | Ctrl / C crouch + slide | Space jump / vault | Tab backpack | M map | F3 FPS | Esc pause"
const CONTROL_HELP_GAMEPAD := "Left stick move | Right stick look | RT fire | LT aim | A jump / vault | X reload | Y pick up | B swap | L3 melee | D-pad up heal | D-pad down shield | D-pad left slide / crouch | D-pad right map | Start pause"
const CONTROL_HELP_TOUCH := "Left stick move | Drag right side look | FIRE, AIM, JUMP, R reload, SWAP, MELEE, H heal, G shield, CROUCH, MAP and II pause buttons"
const CONTROL_HELP_DUEL := "WASD / arrows move | Mouse or right stick look | Left click or RT shoot | Esc frees the mouse | Walk over pads for health and weapons | Touch: stick move, drag look, FIRE"
const CONTROL_HELP_TRAINING := "WASD move | Mouse look | Left click fire | Right click aim + wheel zoom | 1-6 weapons | Q swap | V melee | R reload | H heal | G shield | B 30s drill | T reset | Esc pause"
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
const RETICLE_PALETTES := ["default", "red_green_safe", "blue_yellow_safe", "high_contrast"]
const RETICLE_PALETTE_NAMES := ["Default", "Red-green safe", "Blue-yellow safe", "High contrast"]
const RETICLE_MAPS := {
	"red_green_safe": {
		"green": Color(0.34, 0.71, 0.91), "red": Color(0.9, 0.62, 0.0),
		"pink": Color(0.8, 0.47, 0.65), "orange": Color(0.94, 0.89, 0.25),
		"yellow": Color(0.94, 0.89, 0.25), "cyan": Color(0.34, 0.71, 0.91),
		"purple": Color(0.0, 0.45, 0.7), "white": Color(1, 1, 1),
	},
	"blue_yellow_safe": {
		"cyan": Color(0.9, 0.6, 0.0), "green": Color(0.94, 0.89, 0.25),
		"red": Color(0.84, 0.37, 0.0), "pink": Color(0.8, 0.47, 0.65),
		"orange": Color(0.94, 0.89, 0.25), "yellow": Color(0.94, 0.89, 0.25),
		"purple": Color(0.0, 0.45, 0.7), "white": Color(1, 1, 1),
	},
	"high_contrast": {
		"green": Color(0.0, 1.0, 0.25), "red": Color(1.0, 0.15, 0.15),
		"cyan": Color(0.1, 0.95, 1.0), "yellow": Color(1.0, 1.0, 0.0),
		"pink": Color(1.0, 0.25, 0.75), "orange": Color(1.0, 0.65, 0.0),
		"purple": Color(0.8, 0.4, 1.0), "white": Color(1, 1, 1),
	},
}

var sensitivity := 1.0
var aim_sensitivity := 0.75
var fov := 76.0
var invert_y := false
var toggle_aim := false
var touch_sensitivity := 1.0
var left_handed := false
var compact_hud := false
var hud_scale := 1.0
var joy_sensitivity := 1.0
var stick_deadzone := 0.22
var aim_assist := true
var master_volume := 0.8
var quality := 1
var render_scale := 1.0
var shadows := true
var screen_shake := true
var reduced_motion := false
var ai_difficulty := "normal"
var match_bot_count := 30
var storm_speed := 1.0
var match_seed := 0
var training_best_score := 0
var lobby_preset := "standard"
var character_index := 0
var champion_unlocked := false
var player_name := ""
var look_palette := "classic"
var loadout: Array[String] = ["pistol"]
var keybinds: Dictionary = DEFAULT_KEYBINDS.duplicate()
var crosshair_style := "classic"
var crosshair_color_name := "white"
var crosshair_size := 1.0
var reticle_palette := "default"
var hat_override := "auto"
var weapon_skins: Dictionary = {}
var coach_seen := false
var touch_tutorial_seen := false


func _ready() -> void:
	var first_run := not FileAccess.file_exists(CONFIG_PATH)
	load_settings()
	if first_run and (DisplayServer.is_touchscreen_available() or OS.has_feature("mobile")):
		render_scale = 0.7
		quality = 0
		shadows = false
		save_settings()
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
	touch_sensitivity = clampf(float(config.get_value("controls", "touch_sensitivity", touch_sensitivity)), 0.3, 2.0)
	left_handed = bool(config.get_value("controls", "left_handed", left_handed))
	hud_scale = clampf(float(config.get_value("controls", "hud_scale", hud_scale)), 0.85, 1.15)
	compact_hud = bool(config.get_value("hud", "compact_hud", compact_hud))
	joy_sensitivity = clampf(float(config.get_value("controls", "joy_sensitivity", joy_sensitivity)), 0.3, 2.0)
	stick_deadzone = clampf(float(config.get_value("controls", "stick_deadzone", stick_deadzone)), 0.05, 0.5)
	aim_assist = bool(config.get_value("controls", "aim_assist", aim_assist))
	master_volume = float(config.get_value("audio", "master_volume", master_volume))
	quality = int(config.get_value("video", "quality", quality))
	render_scale = float(config.get_value("video", "render_scale", render_scale))
	shadows = bool(config.get_value("video", "shadows", shadows))
	screen_shake = bool(config.get_value("video", "screen_shake", screen_shake))
	reduced_motion = bool(config.get_value("video", "reduced_motion", reduced_motion))
	ai_difficulty = str(config.get_value("game", "ai_difficulty", ai_difficulty))
	match_bot_count = clampi(int(config.get_value("game", "match_bot_count", match_bot_count)), 1, 60)
	storm_speed = clampf(float(config.get_value("game", "storm_speed", storm_speed)), 0.25, 4.0)
	match_seed = maxi(0, int(config.get_value("game", "match_seed", match_seed)))
	training_best_score = maxi(0, int(config.get_value("game", "training_best_score", training_best_score)))
	lobby_preset = str(config.get_value("game", "lobby_preset", lobby_preset))
	champion_unlocked = bool(config.get_value("game", "champion_unlocked", champion_unlocked))
	character_index = clampi(int(config.get_value("game", "character_index", character_index)), 0, CHARACTERS.size() - 1)
	if character_index == CHARACTERS.size() - 1 and not champion_unlocked:
		character_index = 0
	player_name = str(config.get_value("profile", "player_name", player_name)).strip_edges().substr(0, 20)
	var saved_look := str(config.get_value("profile", "look_palette", look_palette))
	var look_ok := false
	for palette in LOOK_PALETTES:
		if str(palette["id"]) == saved_look:
			look_ok = true
			break
	look_palette = saved_look if look_ok else "classic"
	loadout = sanitize_loadout(config.get_value("loadout", "weapons", loadout))
	keybinds = DEFAULT_KEYBINDS.duplicate()
	var saved_binds = config.get_value("input", "keybinds", {})
	if typeof(saved_binds) == TYPE_DICTIONARY:
		for action in DEFAULT_KEYBINDS.keys():
			if saved_binds.has(action):
				var code := int(saved_binds[action])
				if code > 0:
					keybinds[action] = code
	crosshair_style = str(config.get_value("hud", "crosshair_style", crosshair_style))
	if crosshair_style not in CROSSHAIR_STYLES:
		crosshair_style = "classic"
	crosshair_color_name = str(config.get_value("hud", "crosshair_color", crosshair_color_name))
	if crosshair_color_name not in CROSSHAIR_COLORS:
		crosshair_color_name = "white"
	crosshair_size = clampf(float(config.get_value("hud", "crosshair_size", crosshair_size)), 0.7, 1.6)
	reticle_palette = str(config.get_value("hud", "reticle_palette", reticle_palette))
	if reticle_palette not in RETICLE_PALETTES:
		reticle_palette = "default"
	var saved_hat := str(config.get_value("game", "hat_override", hat_override))
	hat_override = saved_hat if HAT_OPTIONS.any(func(o): return str(o["id"]) == saved_hat) else "auto"
	var saved_skins = config.get_value("cosmetics", "weapon_skins", {})
	weapon_skins = saved_skins if typeof(saved_skins) == TYPE_DICTIONARY else {}
	coach_seen = bool(config.get_value("hud", "coach_seen", coach_seen))
	touch_tutorial_seen = bool(config.get_value("hud", "touch_tutorial_seen", touch_tutorial_seen))


func save_settings() -> void:
	var config := ConfigFile.new()
	config.set_value("controls", "sensitivity", sensitivity)
	config.set_value("controls", "aim_sensitivity", aim_sensitivity)
	config.set_value("controls", "fov", fov)
	config.set_value("controls", "invert_y", invert_y)
	config.set_value("controls", "toggle_aim", toggle_aim)
	config.set_value("controls", "touch_sensitivity", touch_sensitivity)
	config.set_value("controls", "left_handed", left_handed)
	config.set_value("controls", "hud_scale", hud_scale)
	config.set_value("hud", "compact_hud", compact_hud)
	config.set_value("controls", "joy_sensitivity", joy_sensitivity)
	config.set_value("controls", "stick_deadzone", stick_deadzone)
	config.set_value("controls", "aim_assist", aim_assist)
	config.set_value("audio", "master_volume", master_volume)
	config.set_value("video", "quality", quality)
	config.set_value("video", "render_scale", render_scale)
	config.set_value("video", "shadows", shadows)
	config.set_value("video", "screen_shake", screen_shake)
	config.set_value("video", "reduced_motion", reduced_motion)
	config.set_value("game", "ai_difficulty", ai_difficulty)
	config.set_value("game", "match_bot_count", match_bot_count)
	config.set_value("game", "storm_speed", storm_speed)
	config.set_value("game", "match_seed", match_seed)
	config.set_value("game", "training_best_score", training_best_score)
	config.set_value("game", "lobby_preset", lobby_preset)
	config.set_value("game", "character_index", character_index)
	config.set_value("game", "champion_unlocked", champion_unlocked)
	config.set_value("profile", "player_name", player_name)
	config.set_value("profile", "look_palette", look_palette)
	config.set_value("loadout", "weapons", loadout)
	config.set_value("input", "keybinds", keybinds)
	config.set_value("hud", "crosshair_style", crosshair_style)
	config.set_value("hud", "crosshair_color", crosshair_color_name)
	config.set_value("hud", "crosshair_size", crosshair_size)
	config.set_value("hud", "reticle_palette", reticle_palette)
	config.set_value("game", "hat_override", hat_override)
	config.set_value("cosmetics", "weapon_skins", weapon_skins)
	config.set_value("hud", "coach_seen", coach_seen)
	config.set_value("hud", "touch_tutorial_seen", touch_tutorial_seen)
	config.save(CONFIG_PATH)


func get_difficulty_scale() -> Dictionary:
	match ai_difficulty:
		"easy":
			return {"accuracy": 0.72, "damage": 0.75, "fire_rate": 0.8, "speed": 0.9, "reaction": 1.15, "engage": 0.85, "squad": 0.45, "pressure": 0.75}
		"hard":
			return {"accuracy": 1.25, "damage": 1.35, "fire_rate": 1.15, "speed": 1.08, "reaction": 0.8, "engage": 1.15, "squad": 1.0, "pressure": 1.25}
		_:
			return {"accuracy": 1.0, "damage": 1.0, "fire_rate": 1.0, "speed": 1.0, "reaction": 1.0, "engage": 1.0, "squad": 0.75, "pressure": 1.0}


func touch_layout_scale() -> float:
	var value := clampf(hud_scale, 0.85, 1.15)
	if compact_hud:
		value *= 0.86
	return clampf(value, 0.72, 1.25)


func difficulty_label() -> String:
	match ai_difficulty:
		"easy":
			return "Easy: slower reactions, lighter hits and small patrol packs."
		"hard":
			return "Hard: fast reactions, heavier hits and squads that share sightings and flank."
		_:
			return "Normal: balanced reactions, damage and squad pressure."


func is_character_unlocked(index: int) -> bool:
	if index < 0 or index >= CHARACTERS.size():
		return false
	if index == CHARACTERS.size() - 1 and CHARACTERS[index].get("locked", false):
		return champion_unlocked
	return true


func unlock_champion() -> bool:
	if champion_unlocked:
		return false
	champion_unlocked = true
	save_settings()
	return true


func _profile_node():
	return get_node_or_null("/root/Profile")


func is_hat_unlocked(id: String) -> bool:
	if id == "auto":
		return true
	var prof = _profile_node()
	for option in HAT_OPTIONS:
		if str(option["id"]) != id:
			continue
		if prof == null:
			return false
		if option.has("level"):
			return int(prof.get_level()) >= int(option["level"])
		if option.has("daily"):
			return int(prof.daily_completed_total) >= int(option["daily"])
		return true
	return false


func get_weapon_skin(weapon_id: String) -> String:
	var skin_id := str(weapon_skins.get(weapon_id, "standard"))
	if not Weapons.SKIN_IDS.has(skin_id):
		return "standard"
	var prof = _profile_node()
	if prof != null and not bool(prof.is_weapon_skin_unlocked(weapon_id, skin_id)):
		return "standard"
	return skin_id


func set_weapon_skin(weapon_id: String, skin_id: String) -> bool:
	if not Weapons.SKIN_IDS.has(skin_id):
		return false
	var prof = _profile_node()
	if prof != null and not bool(prof.is_weapon_skin_unlocked(weapon_id, skin_id)):
		return false
	weapon_skins[weapon_id] = skin_id
	save_settings()
	return true


func get_weapon_visuals(weapon_id: String) -> Dictionary:
	var def := Weapons.get_def(weapon_id)
	var accent: Color = def["color"]
	var body: Color = def["body"]
	var skin_id := get_weapon_skin(weapon_id)
	if skin_id != "standard":
		var skin: Dictionary = Weapons.SKINS[skin_id]
		if skin.get("accent") != null:
			accent = skin["accent"]
		if skin.get("body") != null:
			body = skin["body"]
	return {"accent": accent, "body": body, "skin": skin_id}


func is_palette_unlocked(id: String) -> bool:
	if id == "default" or id == "red_green_safe":
		return true
	var prof = _profile_node()
	if prof == null:
		return false
	if id == "blue_yellow_safe":
		return int(prof.get_level()) >= 2
	if id == "high_contrast":
		return int(prof.daily_completed_total) >= 3
	return false


func get_key(action: String) -> int:
	return int(keybinds.get(action, DEFAULT_KEYBINDS.get(action, 0)))


func set_key(action: String, keycode: int) -> void:
	if DEFAULT_KEYBINDS.has(action) and keycode > 0:
		keybinds[action] = keycode
		save_settings()


func reset_keybinds() -> void:
	keybinds = DEFAULT_KEYBINDS.duplicate()
	save_settings()


func key_name(action: String) -> String:
	var code := get_key(action)
	var text := OS.get_keycode_string(code)
	return text if text != "" else "Key %d" % code


func action_for_key(keycode: int) -> String:
	for action in DEFAULT_KEYBINDS.keys():
		if get_key(str(action)) == keycode:
			return str(action)
	return ""


func sanitize_loadout(raw) -> Array[String]:
	var out: Array[String] = []
	if typeof(raw) == TYPE_ARRAY or typeof(raw) == TYPE_PACKED_STRING_ARRAY:
		for item in raw:
			var wid := str(item)
			if LOADOUT_WEAPONS.has(wid) and not out.has(wid) and out.size() < MAX_LOADOUT:
				out.append(wid)
	if out.is_empty():
		out.append("pistol")
	return out


func get_loadout() -> Array[String]:
	loadout = sanitize_loadout(loadout)
	return loadout.duplicate()


func set_loadout(ids: Array) -> void:
	loadout = sanitize_loadout(ids)


func get_player_name() -> String:
	var clean := player_name.strip_edges().substr(0, 20)
	return clean if clean != "" else "Ranger"


func is_look_palette_unlocked(id: String) -> bool:
	if id == "classic":
		return true
	var prof = _profile_node()
	if prof == null:
		return true
	match id:
		"sunset":
			return int(prof.get_level()) >= 2
		"ocean":
			return int(prof.get_level()) >= 4
		"forest":
			return int(prof.total_matches) >= 3
		"royal":
			return int(prof.daily_completed_total) >= 2
		"midnight":
			return int(prof.get_level()) >= 6
		"snow":
			return int(prof.wins) >= 1 or int(prof.daily_completed_total) >= 4
		"aurora":
			return int(prof.daily_completed_total) >= 3
		"lava":
			return int(prof.daily_completed_total) >= 5
	return false


func active_look_palette() -> String:
	return look_palette if is_look_palette_unlocked(look_palette) else "classic"


func get_look_palette() -> Dictionary:
	for palette in LOOK_PALETTES:
		if str(palette["id"]) == active_look_palette():
			return palette
	return LOOK_PALETTES[0]


func get_character() -> Dictionary:
	var idx := clampi(character_index, 0, CHARACTERS.size() - 1)
	if not is_character_unlocked(idx):
		idx = 0
	var ch: Dictionary = CHARACTERS[idx].duplicate()
	if hat_override != "auto" and is_hat_unlocked(hat_override):
		ch["hat"] = hat_override
	var applied_look := active_look_palette()
	if applied_look != "classic":
		var palette: Dictionary = get_look_palette()
		ch["color"] = palette["color"]
		ch["accent"] = palette["accent"]
	ch["look"] = applied_look
	return ch


func get_crosshair_color() -> Color:
	var base: Color = CROSSHAIR_COLORS.get(crosshair_color_name, Color.WHITE)
	if is_palette_unlocked(reticle_palette):
		var mapping: Dictionary = RETICLE_MAPS.get(reticle_palette, {})
		if mapping.has(crosshair_color_name):
			return mapping[crosshair_color_name]
	return base


func apply() -> void:
	var master_index := AudioServer.get_bus_index("Master")
	if master_index >= 0:
		AudioServer.set_bus_volume_db(master_index, linear_to_db(clampf(master_volume, 0.001, 1.0)))
		AudioServer.set_bus_mute(master_index, master_volume <= 0.001)
	var viewport := get_viewport()
	if viewport:
		viewport.scaling_3d_scale = clampf(render_scale, 0.5, 1.0)
