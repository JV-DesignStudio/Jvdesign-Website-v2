extends Control
## Main menu for Stormcrest Royale: title, Play, How to Play and Settings.

const GAME_SCENE := "res://scenes/game.tscn"
const TRAINING_SCENE := "res://scenes/training.tscn"
const DUEL_SCENE := "res://scenes/duel.tscn"
const BOT_PRESETS := [
	{"id": "standard", "name": "Standard (30 rivals)", "bots": 30, "storm": 1.0, "difficulty": "normal"},
	{"id": "big", "name": "Big Island (40 rivals)", "bots": 40, "storm": 1.0, "difficulty": "normal"},
	{"id": "mega", "name": "Mega Island (60 rivals)", "bots": 60, "storm": 1.0, "difficulty": "normal"},
	{"id": "quick", "name": "Quick Match (10 rivals)", "bots": 10, "storm": 1.0, "difficulty": "normal"},
	{"id": "duel", "name": "Duel (1 rival)", "bots": 1, "storm": 1.0, "difficulty": "normal"},
	{"id": "lightning", "name": "Lightning Storm (20, 2x, hard)", "bots": 20, "storm": 2.0, "difficulty": "hard"},
	{"id": "marathon", "name": "Long Storm (20, 0.5x, easy)", "bots": 20, "storm": 0.5, "difficulty": "easy"},
	{"id": "custom", "name": "Custom", "bots": -1, "storm": -1.0, "difficulty": ""},
]
const CharacterPreviewScript = preload("res://scripts/character_preview.gd")
const TITLE_COLOR := Color(1.0, 0.84, 0.34)
const PANEL_BG := Color(0.07, 0.1, 0.2, 0.95)
const PANEL_BORDER := Color(1.0, 0.82, 0.35, 0.55)

var _how_layer: Control
var _settings_layer: Control
var _sens_label: Label
var _aim_label: Label
var _vol_label: Label
var _scale_label: Label
var _shadow_check: CheckButton
var _fov_label: Label
var _difficulty_desc: Label
var _last_joy_focus_ms := 0
var _char_preview_label: Label
var _play_button: Button
var _how_button: Button
var _settings_button: Button
var _how_back: Button
var _settings_back: Button
var _skin_weapon_opt: OptionButton
var _skin_choice_opt: OptionButton
var _skin_progress_label: Label
var _lobby_layer: Control
var _lobby_code_input: LineEdit
var _lobby_name_input: LineEdit
var _lobby_create_button: Button
var _lobby_status: Label
var _lobby_status_dot: Label
var _lobby_room_label: Label
var _lobby_room_hint: Label
var _lobby_mode_hint: Label
var _lobby_share_button: Button
var _lobby_players_title: Label
var _lobby_standings_title: Label
var _lobby_players: Label
var _lobby_standings: Label
var _lobby_share_label: Label
var _lobby_p2p_card: Control
var _lobby_connect_card: Control
var _lobby_modes_card: Control
var _lobby_leave_button: Button
var _lobby_link_copied := false
var _p2p_offer_copied := ""
var _p2p_reply_copied := ""
var _lobby_p2p_offer: TextEdit
var _lobby_p2p_reply: TextEdit
var _lobby_start_button: Button
var _lobby_duel_button: Button
var _lobby_invite_button: Button
var _lobby_coop_button: Button
var _lobby_survival_button: Button
var _lobby_join_button: Button
var _bot_lobby_layer: Control
var _bot_count_slider: HSlider
var _bot_count_label: Label
var _storm_speed_slider: HSlider
var _storm_speed_label: Label
var _bot_seed_input: LineEdit
var _bot_diff_option: OptionButton
var _bot_preset_option: OptionButton
var _bot_preset_updating := false
var _char_buttons: Array[Button] = []
var _style_buttons: Array[Button] = []
var _color_buttons: Array[Button] = []
var _character_layer: Control
var _character_back: Button
var _char_menu_preview
var _char_name_input: LineEdit
var _char_name_label: Label
var _char_menu_buttons: Array[Button] = []
var _char_palette_buttons: Array[Button] = []
var _char_palette_hint: Label
var _char_hat_option: OptionButton
var _char_banner_option: OptionButton
var _char_loadout_options: Array[OptionButton] = []
var _char_loadout_summary: Label
var _char_skin_weapon_opt: OptionButton
var _char_skin_choice_opt: OptionButton
var _char_skin_progress_label: Label
var _char_menu_updating := false
var _menu_profile_label: Label
var _rebind_action := ""
var _keybind_buttons: Dictionary = {}


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	Settings.apply()
	if Sound:
		Sound.start_menu_music()
	_build_menu()
	_build_how_to_play()
	_build_settings()
	_build_character_menu()
	_build_lobby()
	_build_bot_lobby()
	_ensure_focusable(self)
	if Lobby:
		Lobby.lobby_updated.connect(_refresh_lobby)
		Lobby.match_started.connect(_on_lobby_match_started)
	Lobby.duel_started.connect(_on_lobby_duel_started)
	call_deferred("_focus_main")
	call_deferred("_maybe_enter_lobby")


func _focus_main() -> void:
	if _play_button and is_instance_valid(_play_button):
		_play_button.grab_focus()


func _draw() -> void:
	var w := size.x
	var h := size.y
	if w <= 0.0 or h <= 0.0:
		return
	# Sky gradient in bands
	var bands := 28
	var top := Color(0.09, 0.15, 0.36)
	var mid := Color(0.36, 0.63, 0.92)
	var horizon := Color(1.0, 0.74, 0.48)
	for i in bands:
		var t := float(i) / float(bands - 1)
		var col: Color
		if t < 0.62:
			col = top.lerp(mid, t / 0.62)
		else:
			col = mid.lerp(horizon, (t - 0.62) / 0.38)
		draw_rect(Rect2(0, t * h * 0.72, w, h * 0.72 / float(bands) + 1.0), col)
	# Sun
	var sun_pos := Vector2(w * 0.79, h * 0.27)
	draw_circle(sun_pos, 118.0, Color(1.0, 0.86, 0.5, 0.16))
	draw_circle(sun_pos, 82.0, Color(1.0, 0.88, 0.52, 0.32))
	draw_circle(sun_pos, 56.0, Color(1.0, 0.92, 0.62, 0.95))
	# Clouds
	_cloud(Vector2(w * 0.18, h * 0.18), 1.15, w, h)
	_cloud(Vector2(w * 0.62, h * 0.12), 0.8, w, h)
	_cloud(Vector2(w * 0.88, h * 0.42), 0.65, w, h)
	# Ocean
	draw_rect(Rect2(0, h * 0.68, w, h * 0.32), Color(0.11, 0.43, 0.66))
	draw_rect(Rect2(0, h * 0.68, w, 10.0), Color(0.2, 0.56, 0.78))
	for i in 7:
		var y := h * 0.72 + i * 22.0
		draw_rect(Rect2(0, y, w, 3.0), Color(1, 1, 1, 0.06 + i * 0.012))
	# Island
	var base_y := h * 0.74
	var cx := w * 0.5
	var island_pts := PackedVector2Array([
		Vector2(cx - w * 0.32, base_y), Vector2(cx - w * 0.24, base_y - h * 0.055),
		Vector2(cx - w * 0.1, base_y - h * 0.085), Vector2(cx + w * 0.05, base_y - h * 0.07),
		Vector2(cx + w * 0.22, base_y - h * 0.1), Vector2(cx + w * 0.33, base_y - h * 0.04),
		Vector2(cx + w * 0.37, base_y),
	])
	draw_colored_polygon(island_pts, Color(0.88, 0.8, 0.56))
	var grass_pts := PackedVector2Array([
		Vector2(cx - w * 0.27, base_y), Vector2(cx - w * 0.2, base_y - h * 0.035),
		Vector2(cx - w * 0.08, base_y - h * 0.06), Vector2(cx + w * 0.06, base_y - h * 0.045),
		Vector2(cx + w * 0.2, base_y - h * 0.07), Vector2(cx + w * 0.28, base_y - h * 0.02),
		Vector2(cx + w * 0.31, base_y),
	])
	draw_colored_polygon(grass_pts, Color(0.26, 0.62, 0.38))
	# Rolling walkable hills
	draw_colored_polygon(PackedVector2Array([
		Vector2(cx - w * 0.22, base_y - h * 0.028), Vector2(cx - w * 0.15, base_y - h * 0.085),
		Vector2(cx - w * 0.07, base_y - h * 0.045), Vector2(cx - w * 0.01, base_y - h * 0.06),
		Vector2(cx + w * 0.04, base_y - h * 0.028),
	]), Color(0.3, 0.7, 0.42))
	draw_colored_polygon(PackedVector2Array([
		Vector2(cx + w * 0.08, base_y - h * 0.03), Vector2(cx + w * 0.16, base_y - h * 0.095),
		Vector2(cx + w * 0.23, base_y - h * 0.05), Vector2(cx + w * 0.3, base_y - h * 0.065),
		Vector2(cx + w * 0.34, base_y - h * 0.03),
	]), Color(0.28, 0.66, 0.4))
	# Mountain
	draw_colored_polygon(PackedVector2Array([
		Vector2(cx - w * 0.02, base_y - h * 0.06), Vector2(cx + w * 0.04, base_y - h * 0.2),
		Vector2(cx + w * 0.12, base_y - h * 0.055),
	]), Color(0.46, 0.54, 0.62))
	draw_colored_polygon(PackedVector2Array([
		Vector2(cx + w * 0.018, base_y - h * 0.165), Vector2(cx + w * 0.04, base_y - h * 0.2),
		Vector2(cx + w * 0.068, base_y - h * 0.158),
	]), Color(0.95, 0.97, 1.0))
	# Little town blocks
	var block_cols := [Color(0.98, 0.46, 0.34), Color(0.28, 0.72, 0.76), Color(0.98, 0.74, 0.26), Color(0.62, 0.44, 0.86)]
	for i in 6:
		var bx := cx - w * 0.2 + i * w * 0.045
		var bh := h * (0.028 + (i % 3) * 0.008)
		var bw := w * 0.032
		draw_rect(Rect2(bx, base_y - bh - h * 0.01, bw, bh), Color(0.98, 0.94, 0.84))
		draw_colored_polygon(PackedVector2Array([
			Vector2(bx - 3, base_y - bh - h * 0.01), Vector2(bx + bw * 0.5, base_y - bh - h * 0.01 - h * 0.02),
			Vector2(bx + bw + 3, base_y - bh - h * 0.01),
		]), block_cols[i % block_cols.size()])
	# Trees
	for i in 16:
		var tx := cx + w * 0.07 + i * w * 0.014 + sin(float(i) * 2.3) * 10.0
		var ty := base_y - h * 0.01 - absf(sin(float(i) * 1.7)) * h * 0.02
		var th := h * 0.035
		draw_rect(Rect2(tx - 2, ty - th * 0.4, 4, th * 0.4), Color(0.4, 0.28, 0.18))
		draw_colored_polygon(PackedVector2Array([
			Vector2(tx, ty - th * 1.4), Vector2(tx - th * 0.45, ty - th * 0.3), Vector2(tx + th * 0.45, ty - th * 0.3),
		]), Color(0.16, 0.48, 0.3))
	# Loot beams
	draw_rect(Rect2(cx - w * 0.05, base_y - h * 0.16, 4, h * 0.14), Color(1.0, 0.78, 0.22, 0.75))
	draw_rect(Rect2(cx + w * 0.13, base_y - h * 0.14, 4, h * 0.12), Color(0.74, 0.42, 1.0, 0.7))
	draw_rect(Rect2(cx - w * 0.19, base_y - h * 0.12, 4, h * 0.1), Color(0.3, 0.63, 1.0, 0.7))
	# Storm ring in the distance
	draw_arc(Vector2(w * 0.91, h * 0.75), h * 0.12, 0.0, TAU, 40, Color(0.75, 0.42, 1.0, 0.32), 4.0, true)
	draw_arc(Vector2(w * 0.91, h * 0.75), h * 0.085, 0.0, TAU, 32, Color(0.85, 0.62, 1.0, 0.22), 2.0, true)


func _cloud(pos: Vector2, scale_factor: float, w: float, h: float) -> void:
	var s := minf(w, h) * 0.055 * scale_factor
	var col := Color(1, 1, 1, 0.72)
	draw_circle(pos, s, col)
	draw_circle(pos + Vector2(s * 1.1, s * 0.16), s * 0.78, col)
	draw_circle(pos + Vector2(-s * 1.15, s * 0.28), s * 0.66, col)
	draw_circle(pos + Vector2(s * 0.2, s * 0.42), s * 0.8, col)


func _stylebox(bg: Color, border: Color, radius: int = 14, margin: int = 12) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(radius)
	sb.set_content_margin_all(float(margin))
	sb.anti_aliasing = true
	sb.shadow_color = Color(0.0, 0.02, 0.06, 0.34)
	sb.shadow_size = 8
	sb.shadow_offset = Vector2(0.0, 4.0)
	return sb


func _make_label(text: String, font_size: int, color: Color, outline: bool = false) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", color)
	if outline:
		label.add_theme_color_override("font_outline_color", Color(0.06, 0.08, 0.16))
		label.add_theme_constant_override("outline_size", 10)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label


func _make_button(text: String, bg: Color, fg: Color = Color(0.08, 0.1, 0.18)) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(280, 52)
	button.add_theme_font_size_override("font_size", 22)
	button.add_theme_color_override("font_color", fg)
	button.add_theme_color_override("font_hover_color", fg)
	button.add_theme_color_override("font_pressed_color", fg)
	button.add_theme_stylebox_override("normal", _stylebox(bg, bg.lightened(0.25), 14, 8))
	button.add_theme_stylebox_override("hover", _stylebox(bg.lightened(0.18), Color(1, 1, 1, 0.9), 14, 8))
	button.add_theme_stylebox_override("pressed", _stylebox(bg.darkened(0.16), bg, 14, 8))
	button.add_theme_stylebox_override("focus", _stylebox(bg.lightened(0.1), Color(1, 1, 1, 0.95), 14, 8))
	button.focus_mode = Control.FOCUS_ALL
	return button


func _build_menu() -> void:
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)
	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", _stylebox(Color(0.04, 0.07, 0.16, 0.78), Color(1.0, 0.86, 0.4, 0.55), 24, 22))
	card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.add_child(card)
	var box := VBoxContainer.new()
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 10)
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	card.add_child(box)
	var kicker := _make_label("JVDesignStudio presents  ·  Island Update", 16, Color(0.86, 0.92, 1.0), true)
	box.add_child(kicker)
	var title := _make_label("STORMCREST", 68, TITLE_COLOR, true)
	box.add_child(title)
	var subtitle := _make_label("ROYALE", 46, Color(0.95, 0.98, 1.0), true)
	subtitle.add_theme_constant_override("outline_size", 10)
	box.add_child(subtitle)
	var tagline := _make_label("Drop in. Loot up. Outlast the storm.", 19, Color(0.96, 0.98, 1.0), true)
	box.add_child(tagline)
	var feature := _make_label("18 LANDMARKS  ·  WALKABLE HILLS  ·  UP TO 60 RIVALS", 13, Color(1.0, 0.9, 0.6), true)
	box.add_child(feature)
	var menu_preview := CharacterPreviewScript.new()
	add_child(menu_preview)
	menu_preview.position = Vector2(32, 28)
	menu_preview.size = Vector2(120, 120)
	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0, 18)
	box.add_child(gap)
	_play_button = _make_button("Play", Color(0.34, 0.9, 0.55))
	_play_button.pressed.connect(_on_play)
	box.add_child(_play_button)
	_how_button = _make_button("How to Play", Color(0.55, 0.75, 1.0))
	_how_button.pressed.connect(_on_how)
	box.add_child(_how_button)
	_settings_button = _make_button("Settings", Color(1.0, 0.82, 0.35))
	_settings_button.pressed.connect(_on_settings)
	box.add_child(_settings_button)
	var gap2 := Control.new()
	gap2.custom_minimum_size = Vector2(0, 14)
	box.add_child(gap2)
	var note := _make_label("Browser demo | no install | Godot 4 Compatibility renderer", 14, Color(0.9, 0.94, 1.0), true)
	box.add_child(note)
	var credit := _make_label("A free workshop game from JVDesignStudio", 13, Color(0.82, 0.9, 1.0), true)
	box.add_child(credit)
	var profile_panel := Panel.new()
	profile_panel.add_theme_stylebox_override("panel", _stylebox(Color(0.04, 0.07, 0.15, 0.91), Color(0.78, 0.88, 1.0, 0.28), 16, 0))
	profile_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(profile_panel)
	profile_panel.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	profile_panel.offset_left = -372.0
	profile_panel.offset_right = -16.0
	profile_panel.offset_top = 14.0
	profile_panel.offset_bottom = 302.0
	var banner_bar := ColorRect.new()
	banner_bar.color = Profile.get_banner_color()
	banner_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(banner_bar)
	banner_bar.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	banner_bar.offset_left = -358.0
	banner_bar.offset_right = -30.0
	banner_bar.offset_top = 22.0
	banner_bar.offset_bottom = 27.0
	var practice_button := _make_button("Warm-up Range", Color(0.55, 0.72, 0.98))
	practice_button.custom_minimum_size = Vector2(210, 44)
	practice_button.add_theme_font_size_override("font_size", 16)
	practice_button.position = Vector2(32, 170)
	practice_button.pressed.connect(_on_practice)
	add_child(practice_button)
	var lobby_button := _make_button("Classroom Lobby", Color(0.96, 0.7, 0.32))
	lobby_button.custom_minimum_size = Vector2(210, 44)
	lobby_button.add_theme_font_size_override("font_size", 16)
	lobby_button.position = Vector2(32, 226)
	lobby_button.pressed.connect(_on_lobby_button)
	add_child(lobby_button)
	var range_button := _make_button("Firing Range", Color(0.42, 0.82, 0.92))
	range_button.custom_minimum_size = Vector2(210, 44)
	range_button.add_theme_font_size_override("font_size", 16)
	range_button.position = Vector2(32, 282)
	range_button.pressed.connect(_on_target_range)
	add_child(range_button)
	var bot_lobby_button := _make_button("Bot Lobby", Color(0.93, 0.78, 0.44))
	bot_lobby_button.custom_minimum_size = Vector2(210, 44)
	bot_lobby_button.add_theme_font_size_override("font_size", 16)
	bot_lobby_button.position = Vector2(32, 338)
	bot_lobby_button.pressed.connect(_on_bot_lobby_button)
	add_child(bot_lobby_button)
	var character_button := _make_button("Character / Loadout", Color(0.75, 0.62, 1.0))
	character_button.custom_minimum_size = Vector2(210, 44)
	character_button.add_theme_font_size_override("font_size", 15)
	character_button.position = Vector2(32, 394)
	character_button.pressed.connect(_on_character_menu)
	add_child(character_button)
	var profile_label := Label.new()
	_menu_profile_label = profile_label
	profile_label.text = "%s\n%s" % [Settings.get_player_name(), Profile.get_menu_summary()]
	profile_label.add_theme_font_size_override("font_size", 13)
	profile_label.add_theme_color_override("font_color", Color(0.93, 0.96, 1.0))
	profile_label.add_theme_color_override("font_outline_color", Color(0.05, 0.07, 0.12))
	profile_label.add_theme_constant_override("outline_size", 7)
	profile_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	profile_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(profile_label)
	profile_label.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	profile_label.offset_left = -358.0
	profile_label.offset_right = -28.0
	profile_label.offset_top = 38.0
	profile_label.offset_bottom = 292.0


func _make_modal() -> Array:
	var layer := Control.new()
	layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.visible = false
	add_child(layer)
	var dim := ColorRect.new()
	dim.color = Color(0.03, 0.05, 0.11, 0.72)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(center)
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _stylebox(PANEL_BG, PANEL_BORDER, 18, 24))
	center.add_child(panel)
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(720, 560)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	panel.add_child(scroll)
	var box := VBoxContainer.new()
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation", 12)
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	scroll.add_child(box)
	return [layer, box]


func _build_how_to_play() -> void:
	var built := _make_modal()
	_how_layer = built[0]
	var box: VBoxContainer = built[1]
	box.add_child(_make_label("How to Play", 32, TITLE_COLOR, true))
	var info := _make_label(
		"W A S D  move          Mouse  look          Left click  fire\n" +
		"Right click  aim + mouse wheel zoom          R  reload          E  pick up / interact\n" +
		"1 - 6  switch weapon          Q  swap weapon          V  melee          H  heal          G  shield potion          F3  FPS\n" +
		"Space  jump / vault          Shift  sprint          Ctrl / C  crouch / slide\n" +
		"Tab  inventory / backpack          M  island map          Esc  pause, free mouse and open settings\n" +
		Settings.CONTROL_HELP_GAMEPAD + "\n" +
		Settings.CONTROL_HELP_TOUCH,
		14, Color(0.94, 0.96, 1.0))
	box.add_child(info)
	var tips := _make_label(
		"Loot has five rarities: Common, Uncommon, Rare, Epic and Legendary.\n" +
		"Shield absorbs damage before health. The purple storm hurts anyone outside it.\n" +
		"Firing Range: just you and a still bot. Warm-up Range: five rivals, no storm.\n" +
		"Be the last ranger standing to win the match.",
		14, Color(0.82, 0.9, 1.0))
	box.add_child(tips)
	_how_back = _make_button("Back", Color(0.34, 0.9, 0.55))
	_how_back.pressed.connect(_on_how_back)
	box.add_child(_how_back)


func _build_settings() -> void:
	var built := _make_modal()
	_settings_layer = built[0]
	var box: VBoxContainer = built[1]
	box.add_child(_make_label("Settings", 32, TITLE_COLOR, true))
	box.add_child(_make_label("Controls", 22, TITLE_COLOR, false))
	# Sensitivity
	var sens_row := HBoxContainer.new()
	sens_row.add_theme_constant_override("separation", 12)
	var sens_name := Label.new()
	sens_name.text = "Mouse sensitivity"
	sens_name.custom_minimum_size = Vector2(190, 0)
	sens_name.add_theme_font_size_override("font_size", 17)
	sens_row.add_child(sens_name)
	var sens_slider := HSlider.new()
	sens_slider.min_value = 0.3
	sens_slider.max_value = 2.5
	sens_slider.step = 0.05
	sens_slider.value = Settings.sensitivity
	sens_slider.custom_minimum_size = Vector2(220, 28)
	sens_row.add_child(sens_slider)
	_sens_label = Label.new()
	_sens_label.text = "%.2f" % Settings.sensitivity
	_sens_label.add_theme_font_size_override("font_size", 16)
	sens_row.add_child(_sens_label)
	sens_slider.value_changed.connect(_on_sensitivity_changed)
	box.add_child(sens_row)	# Aim sensitivity
	var aim_row := HBoxContainer.new()
	aim_row.add_theme_constant_override("separation", 12)
	var aim_name := Label.new()
	aim_name.text = "Aim sensitivity"
	aim_name.custom_minimum_size = Vector2(190, 0)
	aim_name.add_theme_font_size_override("font_size", 17)
	aim_row.add_child(aim_name)
	var aim_slider := HSlider.new()
	aim_slider.min_value = 0.2
	aim_slider.max_value = 1.5
	aim_slider.step = 0.05
	aim_slider.value = Settings.aim_sensitivity
	aim_slider.custom_minimum_size = Vector2(220, 28)
	aim_row.add_child(aim_slider)
	_aim_label = Label.new()
	_aim_label.text = "%.2f" % Settings.aim_sensitivity
	_aim_label.add_theme_font_size_override("font_size", 16)
	aim_row.add_child(_aim_label)
	aim_slider.value_changed.connect(_on_aim_sensitivity_changed)
	box.add_child(aim_row)
	_add_keybind_rows(box)
	box.add_child(_make_label("Video and audio", 22, TITLE_COLOR, false))
	# Volume
	var vol_row := HBoxContainer.new()
	vol_row.add_theme_constant_override("separation", 12)
	var vol_name := Label.new()
	vol_name.text = "Master volume"
	vol_name.custom_minimum_size = Vector2(190, 0)
	vol_name.add_theme_font_size_override("font_size", 17)
	vol_row.add_child(vol_name)
	var vol_slider := HSlider.new()
	vol_slider.min_value = 0.0
	vol_slider.max_value = 1.0
	vol_slider.step = 0.05
	vol_slider.value = Settings.master_volume
	vol_slider.custom_minimum_size = Vector2(220, 28)
	vol_row.add_child(vol_slider)
	_vol_label = Label.new()
	_vol_label.text = "%d%%" % int(Settings.master_volume * 100.0)
	_vol_label.add_theme_font_size_override("font_size", 16)
	vol_row.add_child(_vol_label)
	vol_slider.value_changed.connect(_on_volume_changed)
	box.add_child(vol_row)
	# Shadows
	var shadow_row := HBoxContainer.new()
	shadow_row.add_theme_constant_override("separation", 12)
	var shadow_name := Label.new()
	shadow_name.text = "Sun shadows"
	shadow_name.custom_minimum_size = Vector2(190, 0)
	shadow_name.add_theme_font_size_override("font_size", 17)
	shadow_row.add_child(shadow_name)
	_shadow_check = CheckButton.new()
	_shadow_check.button_pressed = Settings.shadows
	_shadow_check.text = "On"
	_shadow_check.toggled.connect(_on_shadows_toggled)
	shadow_row.add_child(_shadow_check)
	box.add_child(shadow_row)
	# Quality
	var quality_row := HBoxContainer.new()
	quality_row.add_theme_constant_override("separation", 12)
	var quality_name := Label.new()
	quality_name.text = "Render quality"
	quality_name.custom_minimum_size = Vector2(190, 0)
	quality_name.add_theme_font_size_override("font_size", 17)
	quality_row.add_child(quality_name)
	var quality_option := OptionButton.new()
	quality_option.add_item("Low (fast)")
	quality_option.add_item("Medium")
	quality_option.add_item("High")
	quality_option.selected = clampi(Settings.quality, 0, 2)
	quality_option.custom_minimum_size = Vector2(160, 36)
	quality_option.item_selected.connect(_on_quality_selected)
	quality_row.add_child(quality_option)
	box.add_child(quality_row)
	var scale_row := HBoxContainer.new()
	scale_row.add_theme_constant_override("separation", 12)
	var scale_name := Label.new()
	scale_name.text = "Render scale"
	scale_name.custom_minimum_size = Vector2(190, 0)
	scale_name.add_theme_font_size_override("font_size", 17)
	scale_row.add_child(scale_name)
	var scale_slider := HSlider.new()
	scale_slider.min_value = 0.5
	scale_slider.max_value = 1.0
	scale_slider.step = 0.05
	scale_slider.value = Settings.render_scale
	scale_slider.custom_minimum_size = Vector2(220, 28)
	scale_row.add_child(scale_slider)
	_scale_label = Label.new()
	_scale_label.text = "%d%%" % int(round(Settings.render_scale * 100.0))
	_scale_label.add_theme_font_size_override("font_size", 16)
	scale_row.add_child(_scale_label)
	scale_slider.value_changed.connect(_on_scale_changed)
	box.add_child(scale_row)
	# Field of view
	var fov_row := HBoxContainer.new()
	fov_row.add_theme_constant_override("separation", 12)
	var fov_name := Label.new()
	fov_name.text = "Field of view"
	fov_name.custom_minimum_size = Vector2(190, 0)
	fov_name.add_theme_font_size_override("font_size", 17)
	fov_row.add_child(fov_name)
	var fov_slider := HSlider.new()
	fov_slider.min_value = 60.0
	fov_slider.max_value = 110.0
	fov_slider.step = 1.0
	fov_slider.value = Settings.fov
	fov_slider.custom_minimum_size = Vector2(220, 28)
	fov_row.add_child(fov_slider)
	_fov_label = Label.new()
	_fov_label.text = "%d deg" % int(round(Settings.fov))
	_fov_label.add_theme_font_size_override("font_size", 16)
	fov_row.add_child(_fov_label)
	fov_slider.value_changed.connect(_on_fov_changed)
	box.add_child(fov_row)
	# Aim style and vertical look
	var opt_row := HBoxContainer.new()
	opt_row.add_theme_constant_override("separation", 14)
	var invert_check := CheckButton.new()
	invert_check.text = "Invert Y"
	invert_check.button_pressed = Settings.invert_y
	invert_check.toggled.connect(_on_invert_toggled)
	opt_row.add_child(invert_check)
	var toggle_check := CheckButton.new()
	toggle_check.text = "Toggle aim"
	toggle_check.button_pressed = Settings.toggle_aim
	toggle_check.toggled.connect(_on_toggle_aim_toggled)
	opt_row.add_child(toggle_check)
	box.add_child(opt_row)
	# AI difficulty
	var diff_row := HBoxContainer.new()
	diff_row.add_theme_constant_override("separation", 12)
	var diff_name := Label.new()
	diff_name.text = "AI difficulty"
	diff_name.custom_minimum_size = Vector2(190, 0)
	diff_name.add_theme_font_size_override("font_size", 17)
	diff_row.add_child(diff_name)
	var diff_opt := OptionButton.new()
	diff_opt.add_item("Easy")
	diff_opt.add_item("Normal")
	diff_opt.add_item("Hard")
	diff_opt.selected = maxi(0, ["easy", "normal", "hard"].find(Settings.ai_difficulty))
	diff_opt.custom_minimum_size = Vector2(160, 36)
	diff_opt.item_selected.connect(_on_difficulty_selected)
	diff_row.add_child(diff_opt)
	box.add_child(diff_row)
	_difficulty_desc = Label.new()
	_difficulty_desc.text = Settings.difficulty_label()
	_difficulty_desc.add_theme_font_size_override("font_size", 14)
	_difficulty_desc.add_theme_color_override("font_color", Color(0.82, 0.9, 1.0))
	_difficulty_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_difficulty_desc.custom_minimum_size = Vector2(620, 0)
	box.add_child(_difficulty_desc)
	# Character select
	box.add_child(_make_label("Character", 22, TITLE_COLOR, false))
	_char_preview_label = _make_label("", 14, Color(1.0, 0.94, 0.7))
	box.add_child(_char_preview_label)
	_char_buttons.clear()
	var char_row := HBoxContainer.new()
	char_row.add_theme_constant_override("separation", 8)
	for i in Settings.CHARACTERS.size():
		var ch: Dictionary = Settings.CHARACTERS[i]
		var unlocked_btn: bool = Settings.is_character_unlocked(i)
		var btn := Button.new()
		btn.text = str(ch["name"]) if unlocked_btn else str(ch["name"]) + " (locked)"
		btn.disabled = not unlocked_btn
		btn.custom_minimum_size = Vector2(86, 36)
		btn.add_theme_font_size_override("font_size", 13)
		var idx := i
		btn.pressed.connect(func(): _on_character_selected(idx))
		char_row.add_child(btn)
		_char_buttons.append(btn)
	var char_line := HBoxContainer.new()
	char_line.alignment = BoxContainer.ALIGNMENT_CENTER
	char_line.add_theme_constant_override("separation", 14)
	var char_preview := CharacterPreviewScript.new()
	char_line.add_child(char_preview)
	char_line.add_child(char_row)
	box.add_child(char_line)
	# Crosshair style
	box.add_child(_make_label("Crosshair", 22, TITLE_COLOR, false))
	_style_buttons.clear()
	var xhair_row := HBoxContainer.new()
	xhair_row.add_theme_constant_override("separation", 8)
	for style in Settings.CROSSHAIR_STYLES:
		var btn := Button.new()
		btn.text = str(style).capitalize()
		btn.custom_minimum_size = Vector2(68, 32)
		btn.add_theme_font_size_override("font_size", 13)
		var s := str(style)
		btn.pressed.connect(func(): _on_crosshair_style_selected(s))
		xhair_row.add_child(btn)
		_style_buttons.append(btn)
	box.add_child(xhair_row)
	# Crosshair color
	_color_buttons.clear()
	var color_row := HBoxContainer.new()
	color_row.add_theme_constant_override("separation", 6)
	for cname in Settings.CROSSHAIR_COLORS.keys():
		var col: Color = Settings.CROSSHAIR_COLORS[cname]
		var btn := Button.new()
		btn.text = str(cname).capitalize()
		btn.custom_minimum_size = Vector2(56, 28)
		btn.add_theme_font_size_override("font_size", 12)
		btn.add_theme_color_override("font_color", col)
		var cn := str(cname)
		btn.pressed.connect(func(): _on_crosshair_color_selected(cn))
		color_row.add_child(btn)
		_color_buttons.append(btn)
	box.add_child(color_row)
	# Touch, controller and accessibility
	box.add_child(_make_label("Touch, controller and accessibility", 22, TITLE_COLOR, false))
	_add_slider_row(box, "Touch look sensitivity", 0.3, 2.0, 0.05, Settings.touch_sensitivity, "touch_sensitivity", "%.2f")
	_add_slider_row(box, "Gamepad look sensitivity", 0.3, 2.0, 0.05, Settings.joy_sensitivity, "joy_sensitivity", "%.2f")
	_add_slider_row(box, "Stick dead zone", 0.05, 0.5, 0.01, Settings.stick_deadzone, "stick_deadzone", "%.2f")
	_add_slider_row(box, "Crosshair size", 0.7, 1.6, 0.05, Settings.crosshair_size, "crosshair_size", "%.2f")
	_add_slider_row(box, "Touch HUD size", 0.85, 1.15, 0.05, Settings.hud_scale, "hud_scale", "%.2f")
	var touch_opts := HBoxContainer.new()
	touch_opts.alignment = BoxContainer.ALIGNMENT_CENTER
	touch_opts.add_theme_constant_override("separation", 14)
	var left_check := CheckButton.new()
	left_check.text = "Left-handed touch"
	left_check.button_pressed = Settings.left_handed
	left_check.toggled.connect(_on_left_handed_toggled)
	touch_opts.add_child(left_check)
	var compact_check := CheckButton.new()
	compact_check.text = "Compact HUD"
	compact_check.button_pressed = Settings.compact_hud
	compact_check.toggled.connect(_on_compact_hud_toggled)
	touch_opts.add_child(compact_check)
	box.add_child(touch_opts)
	var palette_row := HBoxContainer.new()
	palette_row.add_theme_constant_override("separation", 12)
	var palette_name := Label.new()
	palette_name.text = "Reticle palette"
	palette_name.custom_minimum_size = Vector2(190, 0)
	palette_name.add_theme_font_size_override("font_size", 17)
	palette_row.add_child(palette_name)
	var palette_opt := OptionButton.new()
	for pname in Settings.RETICLE_PALETTE_NAMES:
		palette_opt.add_item(pname)
	palette_opt.selected = maxi(0, Settings.RETICLE_PALETTES.find(Settings.reticle_palette))
	for pi in Settings.RETICLE_PALETTES.size():
		palette_opt.set_item_disabled(pi, not Settings.is_palette_unlocked(Settings.RETICLE_PALETTES[pi]))
	palette_opt.custom_minimum_size = Vector2(200, 36)
	palette_opt.item_selected.connect(_on_palette_selected)
	palette_row.add_child(palette_opt)
	box.add_child(palette_row)
	var access_row := HBoxContainer.new()
	access_row.alignment = BoxContainer.ALIGNMENT_CENTER
	access_row.add_theme_constant_override("separation", 14)
	var assist_check := CheckButton.new()
	assist_check.text = "Aim assist"
	assist_check.button_pressed = Settings.aim_assist
	assist_check.toggled.connect(_on_aim_assist_toggled)
	access_row.add_child(assist_check)
	var shake_check := CheckButton.new()
	shake_check.text = "Screen shake"
	shake_check.button_pressed = Settings.screen_shake
	shake_check.toggled.connect(_on_screen_shake_toggled)
	access_row.add_child(shake_check)
	var motion_check := CheckButton.new()
	motion_check.text = "Reduced motion"
	motion_check.button_pressed = Settings.reduced_motion
	motion_check.toggled.connect(_on_reduced_motion_toggled)
	access_row.add_child(motion_check)
	box.add_child(access_row)
	_refresh_choice_buttons()
	var hint := Label.new()
	hint.text = "Lower quality helps slower school laptops stay smooth."
	hint.add_theme_font_size_override("font_size", 14)
	hint.add_theme_color_override("font_color", Color(0.8, 0.88, 1.0))
	box.add_child(hint)
	# Cosmetics
	box.add_child(_make_label("Cosmetics", 22, TITLE_COLOR, false))
	box.add_child(_make_label("Banner and hat", 18, TITLE_COLOR, false))
	_add_banner_row(box)
	_add_hat_row(box)
	box.add_child(_make_label("Weapon skins", 18, TITLE_COLOR, false))
	var skin_weapon_row := HBoxContainer.new()
	skin_weapon_row.add_theme_constant_override("separation", 12)
	var weapon_label := Label.new()
	weapon_label.text = "Weapon"
	weapon_label.custom_minimum_size = Vector2(190, 0)
	weapon_label.add_theme_font_size_override("font_size", 17)
	skin_weapon_row.add_child(weapon_label)
	_skin_weapon_opt = OptionButton.new()
	for wid in Weapons.WEAPON_IDS:
		_skin_weapon_opt.add_item(str(Weapons.get_def(wid)["name"]))
	_skin_weapon_opt.custom_minimum_size = Vector2(260, 36)
	_skin_weapon_opt.item_selected.connect(_on_skin_weapon_selected)
	skin_weapon_row.add_child(_skin_weapon_opt)
	box.add_child(skin_weapon_row)
	var skin_row := HBoxContainer.new()
	skin_row.add_theme_constant_override("separation", 12)
	var skin_label := Label.new()
	skin_label.text = "Skin"
	skin_label.custom_minimum_size = Vector2(190, 0)
	skin_label.add_theme_font_size_override("font_size", 17)
	skin_row.add_child(skin_label)
	_skin_choice_opt = OptionButton.new()
	_skin_choice_opt.custom_minimum_size = Vector2(260, 36)
	_skin_choice_opt.item_selected.connect(_on_skin_selected)
	skin_row.add_child(_skin_choice_opt)
	box.add_child(skin_row)
	_skin_progress_label = Label.new()
	_skin_progress_label.add_theme_font_size_override("font_size", 13)
	_skin_progress_label.add_theme_color_override("font_color", Color(0.86, 0.92, 1.0))
	box.add_child(_skin_progress_label)
	_refresh_skin_options()
	_settings_back = _make_button("Back", Color(0.34, 0.9, 0.55))
	_settings_back.pressed.connect(_on_settings_back)
	box.add_child(_settings_back)


func _add_banner_row(box: VBoxContainer) -> void:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	var name_label := Label.new()
	name_label.text = "Banner"
	name_label.custom_minimum_size = Vector2(190, 0)
	name_label.add_theme_font_size_override("font_size", 17)
	row.add_child(name_label)
	var opt := OptionButton.new()
	opt.custom_minimum_size = Vector2(260, 36)
	var banners: Array[Dictionary] = Profile.get_banners()
	for i in banners.size():
		opt.add_item(str(banners[i]["name"]))
		if not bool(banners[i]["unlocked"]):
			opt.set_item_disabled(i, true)
		if str(banners[i]["id"]) == Profile.banner_id:
			opt.selected = i
	opt.item_selected.connect(_on_banner_selected)
	row.add_child(opt)
	box.add_child(row)


func _add_hat_row(box: VBoxContainer) -> void:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	var name_label := Label.new()
	name_label.text = "Hat"
	name_label.custom_minimum_size = Vector2(190, 0)
	name_label.add_theme_font_size_override("font_size", 17)
	row.add_child(name_label)
	var opt := OptionButton.new()
	opt.custom_minimum_size = Vector2(260, 36)
	for i in Settings.HAT_OPTIONS.size():
		var entry: Dictionary = Settings.HAT_OPTIONS[i]
		opt.add_item(str(entry["name"]))
		if not Settings.is_hat_unlocked(str(entry["id"])):
			opt.set_item_disabled(i, true)
		if str(entry["id"]) == Settings.hat_override:
			opt.selected = i
	opt.item_selected.connect(_on_hat_selected)
	row.add_child(opt)
	box.add_child(row)


func _refresh_skin_options() -> void:
	if _skin_weapon_opt == null or _skin_choice_opt == null:
		return
	var wid: String = Weapons.WEAPON_IDS[clampi(_skin_weapon_opt.selected, 0, Weapons.WEAPON_IDS.size() - 1)]
	var selected_skin: String = Settings.get_weapon_skin(wid)
	_skin_choice_opt.clear()
	var chosen_idx := 0
	for si in Weapons.SKIN_IDS.size():
		var skin_id: String = Weapons.SKIN_IDS[si]
		var skin: Dictionary = Weapons.SKINS[skin_id]
		var req: int = Weapons.skin_required_points(skin_id)
		var unlocked: bool = Profile.is_weapon_skin_unlocked(wid, skin_id)
		var label := str(skin["name"]) if unlocked else "%s (%d pts)" % [str(skin["name"]), req]
		_skin_choice_opt.add_item(label)
		if not unlocked:
			_skin_choice_opt.set_item_disabled(si, true)
		if skin_id == selected_skin:
			chosen_idx = si
	_skin_choice_opt.selected = chosen_idx
	if _skin_progress_label:
		var pts: int = Profile.get_weapon_points(wid)
		var level: int = Profile.get_weapon_level(wid)
		var next_skin: Dictionary = Profile.get_weapon_next_skin(wid)
		if next_skin.is_empty():
			_skin_progress_label.text = "%s level %d ? %d mastery points ? all skins unlocked" % [str(Weapons.get_def(wid)["name"]), level, pts]
		else:
			_skin_progress_label.text = "%s level %d ? %d pts ? next: %s (%d more)" % [str(Weapons.get_def(wid)["name"]), level, pts, str(next_skin["name"]), int(next_skin["remaining"])]


func _on_skin_weapon_selected(_index: int) -> void:
	Sound.play("click")
	_refresh_skin_options()


func _on_skin_selected(index: int) -> void:
	if _skin_weapon_opt == null:
		return
	var wid: String = Weapons.WEAPON_IDS[clampi(_skin_weapon_opt.selected, 0, Weapons.WEAPON_IDS.size() - 1)]
	var skin_id: String = Weapons.SKIN_IDS[clampi(index, 0, Weapons.SKIN_IDS.size() - 1)]
	if Settings.set_weapon_skin(wid, skin_id):
		Sound.play("click")
	_refresh_skin_options()


func _lobby_card(parent: VBoxContainer, title: String, accent: Color, margin: int = 14) -> VBoxContainer:
	var panel := PanelContainer.new()
	var sb := _stylebox(Color(0.05, 0.08, 0.16, 0.72), Color(accent.r, accent.g, accent.b, 0.42), 16, margin)
	panel.add_theme_stylebox_override("panel", sb)
	panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	parent.add_child(panel)
	var content := VBoxContainer.new()
	content.add_theme_constant_override("separation", 8)
	panel.add_child(content)
	if title != "":
		var heading := _make_label(title, 15, accent, true)
		heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
		content.add_child(heading)
	return content


func _build_character_menu() -> void:
	var built := _make_modal()
	_character_layer = built[0]
	var box: VBoxContainer = built[1]
	box.add_child(_make_label("Character / Loadout", 32, TITLE_COLOR, true))
	var subtitle := _make_label("Set your name, ranger look, outfit colour, hat, banner and starting weapons.", 14, Color(0.88, 0.94, 1.0))
	subtitle.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	subtitle.custom_minimum_size = Vector2(640, 0)
	box.add_child(subtitle)
	var top_row := HBoxContainer.new()
	top_row.alignment = BoxContainer.ALIGNMENT_CENTER
	top_row.add_theme_constant_override("separation", 14)
	box.add_child(top_row)
	var preview_panel := PanelContainer.new()
	preview_panel.add_theme_stylebox_override("panel", _stylebox(Color(0.04, 0.07, 0.15, 0.78), Color(0.75, 0.62, 1.0, 0.45), 16, 10))
	preview_panel.custom_minimum_size = Vector2(200, 232)
	top_row.add_child(preview_panel)
	var preview_box := VBoxContainer.new()
	preview_box.add_theme_constant_override("separation", 4)
	preview_panel.add_child(preview_box)
	_char_menu_preview = CharacterPreviewScript.new()
	_char_menu_preview.custom_minimum_size = Vector2(176, 176)
	_char_menu_preview.size = Vector2(176, 176)
	preview_box.add_child(_char_menu_preview)
	_char_name_label = _make_label("", 12, Color(1.0, 0.94, 0.7))
	_char_name_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_char_name_label.custom_minimum_size = Vector2(176, 0)
	preview_box.add_child(_char_name_label)
	var right_box := VBoxContainer.new()
	right_box.add_theme_constant_override("separation", 7)
	right_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_row.add_child(right_box)
	var name_row := HBoxContainer.new()
	name_row.add_theme_constant_override("separation", 10)
	var name_title := _make_label("Name", 15, TITLE_COLOR)
	name_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	name_title.custom_minimum_size = Vector2(86, 0)
	name_row.add_child(name_title)
	_char_name_input = LineEdit.new()
	_char_name_input.placeholder_text = "Ranger"
	_char_name_input.max_length = 20
	_char_name_input.custom_minimum_size = Vector2(250, 36)
	_char_name_input.text = Settings.player_name
	_char_name_input.text_changed.connect(_on_char_name_changed)
	name_row.add_child(_char_name_input)
	right_box.add_child(name_row)
	var char_title := _make_label("Character", 15, TITLE_COLOR)
	char_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	right_box.add_child(char_title)
	_char_menu_buttons.clear()
	var char_grid := GridContainer.new()
	char_grid.columns = 4
	char_grid.add_theme_constant_override("h_separation", 6)
	char_grid.add_theme_constant_override("v_separation", 6)
	for i in Settings.CHARACTERS.size():
		var ch: Dictionary = Settings.CHARACTERS[i]
		var unlocked_btn: bool = Settings.is_character_unlocked(i)
		var btn := Button.new()
		btn.text = str(ch["name"]) if unlocked_btn else str(ch["name"]) + " (lock)"
		btn.disabled = not unlocked_btn
		btn.custom_minimum_size = Vector2(98, 34)
		btn.add_theme_font_size_override("font_size", 12)
		var idx := i
		btn.pressed.connect(func(): _on_character_selected(idx))
		char_grid.add_child(btn)
		_char_menu_buttons.append(btn)
	right_box.add_child(char_grid)
	var palette_title := _make_label("Outfit colour", 15, TITLE_COLOR)
	palette_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	right_box.add_child(palette_title)
	_char_palette_buttons.clear()
	var palette_grid := GridContainer.new()
	palette_grid.columns = 4
	palette_grid.add_theme_constant_override("h_separation", 6)
	palette_grid.add_theme_constant_override("v_separation", 6)
	for palette in Settings.LOOK_PALETTES:
		var pbtn := Button.new()
		pbtn.text = str(palette["name"])
		pbtn.custom_minimum_size = Vector2(98, 30)
		pbtn.add_theme_font_size_override("font_size", 12)
		var pid := str(palette["id"])
		if pid != "classic":
			pbtn.add_theme_color_override("font_color", (palette["color"] as Color).lightened(0.3))
		pbtn.pressed.connect(func(): _on_look_palette_selected(pid))
		palette_grid.add_child(pbtn)
		_char_palette_buttons.append(pbtn)
	right_box.add_child(palette_grid)
	_char_palette_hint = _make_label("", 11, Color(0.8, 0.88, 1.0, 0.88))
	_char_palette_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_char_palette_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_char_palette_hint.custom_minimum_size = Vector2(300, 0)
	right_box.add_child(_char_palette_hint)
	var hat_row := HBoxContainer.new()
	hat_row.add_theme_constant_override("separation", 10)
	var hat_title := _make_label("Hat", 15, TITLE_COLOR)
	hat_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	hat_title.custom_minimum_size = Vector2(86, 0)
	hat_row.add_child(hat_title)
	_char_hat_option = OptionButton.new()
	_char_hat_option.custom_minimum_size = Vector2(250, 34)
	_char_hat_option.item_selected.connect(_on_hat_selected)
	hat_row.add_child(_char_hat_option)
	right_box.add_child(hat_row)
	var banner_row := HBoxContainer.new()
	banner_row.add_theme_constant_override("separation", 10)
	var banner_title := _make_label("Banner", 15, TITLE_COLOR)
	banner_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	banner_title.custom_minimum_size = Vector2(86, 0)
	banner_row.add_child(banner_title)
	_char_banner_option = OptionButton.new()
	_char_banner_option.custom_minimum_size = Vector2(250, 34)
	_char_banner_option.item_selected.connect(_on_banner_selected)
	banner_row.add_child(_char_banner_option)
	right_box.add_child(banner_row)
	box.add_child(_make_label("Weapons", 22, TITLE_COLOR, false))
	var loadout_hint := _make_label("Every battle royale match starts with the Pepper Pistol only. Find SMGs, rifles, shotguns, snipers and the Crestfall DMR on the island. Pick your weapon skins below.", 13, Color(0.82, 0.9, 1.0))
	loadout_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	loadout_hint.custom_minimum_size = Vector2(620, 0)
	box.add_child(loadout_hint)
	_char_loadout_options.clear()
	_char_loadout_summary = _make_label("Starter weapon: Pepper Pistol (always)", 13, Color(1.0, 0.9, 0.62))
	box.add_child(_char_loadout_summary)
	box.add_child(_make_label("Weapon skins", 18, TITLE_COLOR, false))
	var skin_row := HBoxContainer.new()
	skin_row.alignment = BoxContainer.ALIGNMENT_CENTER
	skin_row.add_theme_constant_override("separation", 10)
	box.add_child(skin_row)
	_char_skin_weapon_opt = OptionButton.new()
	_char_skin_weapon_opt.custom_minimum_size = Vector2(210, 36)
	for wid in Weapons.WEAPON_IDS:
		_char_skin_weapon_opt.add_item(str(Weapons.get_def(wid)["name"]))
	_char_skin_weapon_opt.item_selected.connect(_on_char_skin_weapon_selected)
	skin_row.add_child(_char_skin_weapon_opt)
	_char_skin_choice_opt = OptionButton.new()
	_char_skin_choice_opt.custom_minimum_size = Vector2(210, 36)
	_char_skin_choice_opt.item_selected.connect(_on_char_skin_selected)
	skin_row.add_child(_char_skin_choice_opt)
	_char_skin_progress_label = _make_label("", 12, Color(0.86, 0.92, 1.0))
	box.add_child(_char_skin_progress_label)
	_character_back = _make_button("Back", Color(0.34, 0.9, 0.55))
	_character_back.pressed.connect(_on_character_back)
	box.add_child(_character_back)
	_refresh_character_menu()


func _on_character_menu() -> void:
	Sound.play("click")
	if _character_layer == null:
		return
	if _how_layer:
		_how_layer.visible = false
	if _settings_layer:
		_settings_layer.visible = false
	if _lobby_layer:
		_lobby_layer.visible = false
	if _bot_lobby_layer:
		_bot_lobby_layer.visible = false
	_char_name_input.text = Settings.player_name
	_character_layer.visible = true
	_refresh_character_menu()
	if _character_back:
		_character_back.call_deferred("grab_focus")


func _on_character_back() -> void:
	Sound.play("click")
	if _character_layer:
		_character_layer.visible = false
	_focus_main()


func _on_char_name_changed(text: String) -> void:
	Settings.player_name = text.strip_edges().substr(0, 20)
	Settings.save_settings()
	if _menu_profile_label:
		_menu_profile_label.text = "%s\n%s" % [Settings.get_player_name(), Profile.get_menu_summary()]
	if _char_name_label:
		var ch: Dictionary = Settings.get_character()
		_char_name_label.text = "%s\n%s - %s hat" % [Settings.get_player_name(), str(ch["name"]), str(ch["hat"])]


func _refresh_character_menu() -> void:
	if _character_layer == null:
		return
	_char_menu_updating = true
	var ch: Dictionary = Settings.get_character()
	if _char_name_label:
		_char_name_label.text = "%s\n%s - %s hat" % [Settings.get_player_name(), str(ch["name"]), str(ch["hat"])]
		var name_col: Color = ch["color"]
		_char_name_label.add_theme_color_override("font_color", name_col.lightened(0.3))
	for i in _char_menu_buttons.size():
		var unlocked: bool = Settings.is_character_unlocked(i)
		var selected: bool = unlocked and i == Settings.character_index
		_char_menu_buttons[i].disabled = not unlocked
		_char_menu_buttons[i].modulate = Color(1.0, 0.94, 0.6) if selected else (Color(0.78, 0.8, 0.88, 0.85) if unlocked else Color(0.45, 0.47, 0.52, 0.55))
	var active_look := Settings.active_look_palette()
	var locked_looks: Array[String] = []
	for i in _char_palette_buttons.size():
		var palette: Dictionary = Settings.LOOK_PALETTES[i]
		var pid := str(palette["id"])
		var unlocked_look: bool = Settings.is_look_palette_unlocked(pid)
		var selected_palette: bool = pid == active_look
		_char_palette_buttons[i].text = str(palette["name"]) if unlocked_look else str(palette["name"]) + " (lock)"
		_char_palette_buttons[i].disabled = not unlocked_look
		_char_palette_buttons[i].modulate = Color(1, 1, 1) if selected_palette else (Color(0.68, 0.7, 0.78, 0.62) if unlocked_look else Color(0.45, 0.47, 0.52, 0.55))
		if not unlocked_look:
			locked_looks.append("%s: %s" % [str(palette["name"]), str(palette.get("requirement", ""))])
	if _char_palette_hint:
		_char_palette_hint.text = "All outfit colours unlocked" if locked_looks.is_empty() else "Unlock: " + " | ".join(PackedStringArray(locked_looks))
	if _char_hat_option:
		_char_hat_option.clear()
		for i in Settings.HAT_OPTIONS.size():
			var entry: Dictionary = Settings.HAT_OPTIONS[i]
			_char_hat_option.add_item(str(entry["name"]))
			if not Settings.is_hat_unlocked(str(entry["id"])):
				_char_hat_option.set_item_disabled(i, true)
			if str(entry["id"]) == Settings.hat_override:
				_char_hat_option.selected = i
	if _char_banner_option:
		_char_banner_option.clear()
		var banners: Array[Dictionary] = Profile.get_banners()
		for i in banners.size():
			_char_banner_option.add_item(str(banners[i]["name"]))
			if not bool(banners[i]["unlocked"]):
				_char_banner_option.set_item_disabled(i, true)
			if str(banners[i]["id"]) == Profile.banner_id:
				_char_banner_option.selected = i
	if _char_loadout_summary:
		_char_loadout_summary.text = "Starter weapon: Pepper Pistol (always)"
	_refresh_char_skin_options()
	if _char_menu_preview:
		_char_menu_preview.queue_redraw()
	_char_menu_updating = false


func _on_look_palette_selected(id: String) -> void:
	if not Settings.is_look_palette_unlocked(id):
		Sound.play("click", -12.0, 0.8)
		return
	Sound.play("click")
	Settings.look_palette = id
	Settings.save_settings()
	_refresh_choice_buttons()
	_refresh_character_menu()


func _on_loadout_slot_selected(option_index: int, slot: int) -> void:
	if _char_menu_updating:
		return
	Sound.play("click")
	var ids: Array[String] = Settings.get_loadout()
	while ids.size() < Settings.MAX_LOADOUT:
		ids.append("")
	if slot == 0:
		ids[0] = Settings.LOADOUT_WEAPONS[clampi(option_index, 0, Settings.LOADOUT_WEAPONS.size() - 1)]
	elif slot < ids.size():
		ids[slot] = "" if option_index <= 0 else Settings.LOADOUT_WEAPONS[clampi(option_index - 1, 0, Settings.LOADOUT_WEAPONS.size() - 1)]
	var cleaned: Array[String] = []
	for wid in ids:
		if wid != "" and not cleaned.has(wid):
			cleaned.append(wid)
	Settings.set_loadout(cleaned)
	Settings.save_settings()
	_refresh_character_menu()


func _refresh_char_skin_options() -> void:
	if _char_skin_weapon_opt == null or _char_skin_choice_opt == null:
		return
	var wid: String = Weapons.WEAPON_IDS[clampi(_char_skin_weapon_opt.selected, 0, Weapons.WEAPON_IDS.size() - 1)]
	var selected_skin: String = Settings.get_weapon_skin(wid)
	_char_skin_choice_opt.clear()
	var chosen_idx := 0
	for si in Weapons.SKIN_IDS.size():
		var skin_id: String = Weapons.SKIN_IDS[si]
		var skin: Dictionary = Weapons.SKINS[skin_id]
		var req: int = Weapons.skin_required_points(skin_id)
		var unlocked: bool = Profile.is_weapon_skin_unlocked(wid, skin_id)
		var label := str(skin["name"]) if unlocked else "%s (%d pts)" % [str(skin["name"]), req]
		_char_skin_choice_opt.add_item(label)
		if not unlocked:
			_char_skin_choice_opt.set_item_disabled(si, true)
		if skin_id == selected_skin:
			chosen_idx = si
	_char_skin_choice_opt.selected = chosen_idx
	if _char_skin_progress_label:
		var pts: int = Profile.get_weapon_points(wid)
		var level: int = Profile.get_weapon_level(wid)
		var next_skin: Dictionary = Profile.get_weapon_next_skin(wid)
		if next_skin.is_empty():
			_char_skin_progress_label.text = "%s level %d - %d mastery points - all skins unlocked" % [str(Weapons.get_def(wid)["name"]), level, pts]
		else:
			_char_skin_progress_label.text = "%s level %d - %d pts - next: %s (%d more)" % [str(Weapons.get_def(wid)["name"]), level, pts, str(next_skin["name"]), int(next_skin["remaining"])]


func _on_char_skin_weapon_selected(_index: int) -> void:
	Sound.play("click")
	_refresh_char_skin_options()


func _on_char_skin_selected(index: int) -> void:
	if _char_skin_weapon_opt == null:
		return
	var wid: String = Weapons.WEAPON_IDS[clampi(_char_skin_weapon_opt.selected, 0, Weapons.WEAPON_IDS.size() - 1)]
	var skin_id: String = Weapons.SKIN_IDS[clampi(index, 0, Weapons.SKIN_IDS.size() - 1)]
	if Settings.set_weapon_skin(wid, skin_id):
		Sound.play("click")
	_refresh_char_skin_options()
	_refresh_skin_options()


func _build_lobby() -> void:
	var built := _make_modal()
	_lobby_layer = built[0]
	var box: VBoxContainer = built[1]
	var title_row := HBoxContainer.new()
	title_row.alignment = BoxContainer.ALIGNMENT_CENTER
	title_row.add_theme_constant_override("separation", 12)
	var title_label := _make_label("Classroom Lobby", 32, TITLE_COLOR, true)
	title_row.add_child(title_label)
	var live_pill := _make_label("ONLINE", 12, Color(0.55, 1.0, 0.78), true)
	live_pill.add_theme_color_override("font_outline_color", Color(0.03, 0.16, 0.1))
	title_row.add_child(live_pill)
	box.add_child(title_row)
	var note := _make_label("Classroom quick start: the teacher presses Create Room, students open the class link to join automatically, then the host presses Start Match. With no relay, Create Room and Join Room use Direct P2P. Names and results live in memory only.", 14, Color(0.88, 0.94, 1.0))
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note.custom_minimum_size = Vector2(680, 0)
	box.add_child(note)
	var status_card := _lobby_card(box, "", Color(0.45, 0.9, 1.0))
	var status_row := HBoxContainer.new()
	status_row.alignment = BoxContainer.ALIGNMENT_CENTER
	status_row.add_theme_constant_override("separation", 10)
	_lobby_status_dot = _make_label("*", 18, Color(0.95, 0.7, 0.35))
	status_row.add_child(_lobby_status_dot)
	_lobby_status = _make_label("Not connected", 15, Color(1.0, 0.9, 0.62))
	status_row.add_child(_lobby_status)
	status_card.add_child(status_row)
	_lobby_room_label = _make_label("NO ROOM YET", 28, Color(0.95, 0.98, 1.0), true)
	_lobby_room_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_card.add_child(_lobby_room_label)
	_lobby_share_label = _make_label("", 12, Color(0.78, 0.88, 1.0))
	_lobby_share_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lobby_share_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_lobby_share_label.custom_minimum_size = Vector2(620, 0)
	status_card.add_child(_lobby_share_label)
	var share_row := HBoxContainer.new()
	share_row.alignment = BoxContainer.ALIGNMENT_CENTER
	share_row.add_theme_constant_override("separation", 10)
	_lobby_share_button = _make_button("Copy Share Link", Color(0.55, 0.75, 1.0))
	_lobby_share_button.custom_minimum_size = Vector2(180, 42)
	_lobby_share_button.add_theme_font_size_override("font_size", 14)
	_lobby_share_button.pressed.connect(_on_lobby_copy_share)
	share_row.add_child(_lobby_share_button)
	_lobby_start_button = _make_button("Start Match (host)", Color(1.0, 0.82, 0.32))
	_lobby_start_button.custom_minimum_size = Vector2(210, 42)
	_lobby_start_button.add_theme_font_size_override("font_size", 15)
	_lobby_start_button.pressed.connect(_on_lobby_start)
	share_row.add_child(_lobby_start_button)
	_lobby_leave_button = _make_button("Leave Room", Color(0.86, 0.46, 0.4))
	_lobby_leave_button.custom_minimum_size = Vector2(130, 42)
	_lobby_leave_button.add_theme_font_size_override("font_size", 14)
	_lobby_leave_button.pressed.connect(_on_lobby_leave)
	share_row.add_child(_lobby_leave_button)
	status_card.add_child(share_row)
	var room_card := _lobby_card(box, "Join or create a class room", Color(0.55, 0.75, 1.0))
	_lobby_connect_card = room_card.get_parent()
	_lobby_room_hint = _make_label("", 12, Color(0.84, 0.92, 1.0))
	_lobby_room_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_lobby_room_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_lobby_room_hint.custom_minimum_size = Vector2(620, 0)
	room_card.add_child(_lobby_room_hint)
	var quick_steps := _make_label("1. Host: Create Room.   2. Students: open the link or Join Room.   3. Host: Start Match.", 12, Color(1.0, 0.9, 0.62))
	quick_steps.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	quick_steps.custom_minimum_size = Vector2(620, 0)
	room_card.add_child(quick_steps)
	var fields_row := HBoxContainer.new()
	fields_row.alignment = BoxContainer.ALIGNMENT_CENTER
	fields_row.add_theme_constant_override("separation", 12)
	var code_label := Label.new()
	code_label.text = "Room / invite code"
	code_label.add_theme_font_size_override("font_size", 15)
	fields_row.add_child(code_label)
	_lobby_code_input = LineEdit.new()
	_lobby_code_input.placeholder_text = "CODE or invite code"
	_lobby_code_input.max_length = 2048
	_lobby_code_input.custom_minimum_size = Vector2(230, 36)
	fields_row.add_child(_lobby_code_input)
	var name_label := Label.new()
	name_label.text = "Your name"
	name_label.add_theme_font_size_override("font_size", 15)
	fields_row.add_child(name_label)
	_lobby_name_input = LineEdit.new()
	_lobby_name_input.placeholder_text = "Ranger"
	_lobby_name_input.max_length = 20
	_lobby_name_input.custom_minimum_size = Vector2(190, 36)
	fields_row.add_child(_lobby_name_input)
	room_card.add_child(fields_row)
	var button_row := HBoxContainer.new()
	button_row.alignment = BoxContainer.ALIGNMENT_CENTER
	button_row.add_theme_constant_override("separation", 10)
	_lobby_create_button = _make_button("Create Room", Color(0.32, 0.88, 0.55))
	_lobby_create_button.custom_minimum_size = Vector2(190, 44)
	_lobby_create_button.add_theme_font_size_override("font_size", 14)
	_lobby_create_button.pressed.connect(_on_lobby_create)
	button_row.add_child(_lobby_create_button)
	_lobby_join_button = _make_button("Join Room", Color(0.55, 0.75, 1.0))
	_lobby_join_button.custom_minimum_size = Vector2(170, 44)
	_lobby_join_button.add_theme_font_size_override("font_size", 15)
	_lobby_join_button.pressed.connect(_on_lobby_join)
	button_row.add_child(_lobby_join_button)
	room_card.add_child(button_row)
	var p2p_card := _lobby_card(box, "Direct P2P (no server)", Color(0.78, 0.92, 1.0))
	_lobby_p2p_card = p2p_card.get_parent()
	var p2p_hint := _make_label("Create Room and Join Room use this Direct P2P flow automatically when no relay is running. Host makes an invite code, the guest pastes it and presses Join P2P or Join Room, then sends back the Reply code and the host presses Connect Reply. Works browser to browser with no server.", 12, Color(0.82, 0.9, 1.0))
	p2p_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	p2p_hint.custom_minimum_size = Vector2(620, 0)
	p2p_card.add_child(p2p_hint)
	var invite_row := HBoxContainer.new()
	invite_row.alignment = BoxContainer.ALIGNMENT_CENTER
	invite_row.add_theme_constant_override("separation", 10)
	var invite_label := Label.new()
	invite_label.text = "Invite code"
	invite_label.custom_minimum_size = Vector2(110, 0)
	invite_label.add_theme_font_size_override("font_size", 14)
	invite_row.add_child(invite_label)
	_lobby_p2p_offer = TextEdit.new()
	_lobby_p2p_offer.custom_minimum_size = Vector2(500, 54)
	_lobby_p2p_offer.placeholder_text = "Invite code appears here for the host, or paste one here as the guest"
	_lobby_p2p_offer.add_theme_font_size_override("font_size", 12)
	invite_row.add_child(_lobby_p2p_offer)
	var invite_copy := _make_button("Copy", Color(0.55, 0.75, 1.0))
	invite_copy.custom_minimum_size = Vector2(70, 36)
	invite_copy.add_theme_font_size_override("font_size", 13)
	invite_copy.pressed.connect(_on_lobby_copy_code.bind("offer"))
	invite_row.add_child(invite_copy)
	p2p_card.add_child(invite_row)
	var reply_row := HBoxContainer.new()
	reply_row.alignment = BoxContainer.ALIGNMENT_CENTER
	reply_row.add_theme_constant_override("separation", 10)
	var reply_label := Label.new()
	reply_label.text = "Reply code"
	reply_label.custom_minimum_size = Vector2(110, 0)
	reply_label.add_theme_font_size_override("font_size", 14)
	reply_row.add_child(reply_label)
	_lobby_p2p_reply = TextEdit.new()
	_lobby_p2p_reply.custom_minimum_size = Vector2(500, 54)
	_lobby_p2p_reply.placeholder_text = "Reply code appears here for the guest, or paste one here as the host"
	_lobby_p2p_reply.add_theme_font_size_override("font_size", 12)
	reply_row.add_child(_lobby_p2p_reply)
	var reply_copy := _make_button("Copy", Color(0.55, 0.75, 1.0))
	reply_copy.custom_minimum_size = Vector2(70, 36)
	reply_copy.add_theme_font_size_override("font_size", 13)
	reply_copy.pressed.connect(_on_lobby_copy_code.bind("reply"))
	reply_row.add_child(reply_copy)
	p2p_card.add_child(reply_row)
	var p2p_row := HBoxContainer.new()
	p2p_row.alignment = BoxContainer.ALIGNMENT_CENTER
	p2p_row.add_theme_constant_override("separation", 10)
	var p2p_host_btn := _make_button("Host P2P", Color(0.55, 0.75, 1.0))
	p2p_host_btn.custom_minimum_size = Vector2(150, 40)
	p2p_host_btn.add_theme_font_size_override("font_size", 14)
	p2p_host_btn.pressed.connect(_on_lobby_p2p_host)
	p2p_row.add_child(p2p_host_btn)
	var p2p_join_btn := _make_button("Join P2P", Color(0.32, 0.88, 0.55))
	p2p_join_btn.custom_minimum_size = Vector2(150, 40)
	p2p_join_btn.add_theme_font_size_override("font_size", 14)
	p2p_join_btn.pressed.connect(_on_lobby_p2p_join)
	p2p_row.add_child(p2p_join_btn)
	var p2p_connect_btn := _make_button("Connect Reply", Color(1.0, 0.82, 0.32))
	p2p_connect_btn.custom_minimum_size = Vector2(170, 40)
	p2p_connect_btn.add_theme_font_size_override("font_size", 14)
	p2p_connect_btn.pressed.connect(_on_lobby_p2p_connect_reply)
	p2p_row.add_child(p2p_connect_btn)
	p2p_card.add_child(p2p_row)
	var lists_row := HBoxContainer.new()
	lists_row.add_theme_constant_override("separation", 12)
	box.add_child(lists_row)
	var players_card := PanelContainer.new()
	players_card.add_theme_stylebox_override("panel", _stylebox(Color(0.05, 0.08, 0.16, 0.72), Color(0.45, 0.9, 0.6, 0.4), 16, 14))
	players_card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lists_row.add_child(players_card)
	var players_box := VBoxContainer.new()
	players_box.add_theme_constant_override("separation", 6)
	players_card.add_child(players_box)
	_lobby_players_title = _make_label("Players", 15, Color(0.6, 0.96, 0.74), true)
	_lobby_players_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	players_box.add_child(_lobby_players_title)
	_lobby_players = _make_label("", 14, Color(0.9, 0.95, 1.0))
	_lobby_players.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_lobby_players.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_lobby_players.custom_minimum_size = Vector2(330, 110)
	players_box.add_child(_lobby_players)
	var standings_card := PanelContainer.new()
	standings_card.add_theme_stylebox_override("panel", _stylebox(Color(0.05, 0.08, 0.16, 0.72), Color(1.0, 0.82, 0.35, 0.4), 16, 14))
	standings_card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lists_row.add_child(standings_card)
	var standings_box := VBoxContainer.new()
	standings_box.add_theme_constant_override("separation", 6)
	standings_card.add_child(standings_box)
	_lobby_standings_title = _make_label("Standings", 15, Color(1.0, 0.88, 0.56), true)
	_lobby_standings_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	standings_box.add_child(_lobby_standings_title)
	_lobby_standings = _make_label("", 14, Color(1.0, 0.9, 0.65))
	_lobby_standings.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_lobby_standings.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_lobby_standings.custom_minimum_size = Vector2(330, 110)
	standings_box.add_child(_lobby_standings)
	var modes_card := _lobby_card(box, "More P2P modes (host)", Color(1.0, 0.82, 0.32))
	_lobby_modes_card = modes_card.get_parent()
	_lobby_mode_hint = _make_label("Duel: free-for-all, first to 3 eliminations  |  Co-op: 3 bot waves  |  Survival: endless waves on Island Cove", 12, Color(0.86, 0.92, 1.0))
	_lobby_mode_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_lobby_mode_hint.custom_minimum_size = Vector2(620, 0)
	modes_card.add_child(_lobby_mode_hint)
	_lobby_duel_button = _make_button("Start P2P Duel Arena (host)", Color(0.95, 0.55, 0.45))
	_lobby_duel_button.pressed.connect(_on_lobby_duel_start)
	modes_card.add_child(_lobby_duel_button)
	_lobby_coop_button = _make_button("Start Co-op Bot Waves (host)", Color(0.45, 0.88, 0.62))
	_lobby_coop_button.pressed.connect(_on_lobby_coop_start)
	modes_card.add_child(_lobby_coop_button)
	_lobby_survival_button = _make_button("Start Co-op Island Survival (host)", Color(0.98, 0.72, 0.35))
	_lobby_survival_button.pressed.connect(_on_lobby_survival_start)
	modes_card.add_child(_lobby_survival_button)
	_lobby_invite_button = _make_button("Invite Another Player", Color(0.55, 0.75, 1.0))
	_lobby_invite_button.pressed.connect(_on_lobby_invite)
	modes_card.add_child(_lobby_invite_button)
	var back := _make_button("Back", Color(0.34, 0.9, 0.55))
	back.pressed.connect(_on_lobby_back)
	box.add_child(back)
	_refresh_lobby()


func _build_bot_lobby() -> void:
	var built := _make_modal()
	_bot_lobby_layer = built[0]
	var box: VBoxContainer = built[1]
	box.add_child(_make_label("Bot Lobby", 32, TITLE_COLOR, true))
	var note := _make_label("Set up a local match with bots. Pick how many rivals, the storm speed, a seed and difficulty. The same seed gives the same island, loot and spawns.", 14, Color(0.88, 0.94, 1.0))
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note.custom_minimum_size = Vector2(660, 0)
	box.add_child(note)
	var preset_row := HBoxContainer.new()
	preset_row.alignment = BoxContainer.ALIGNMENT_CENTER
	preset_row.add_theme_constant_override("separation", 12)
	var preset_name := Label.new()
	preset_name.text = "Preset"
	preset_name.custom_minimum_size = Vector2(190, 0)
	preset_name.add_theme_font_size_override("font_size", 17)
	preset_row.add_child(preset_name)
	_bot_preset_option = OptionButton.new()
	for preset in BOT_PRESETS:
		_bot_preset_option.add_item(str(preset["name"]))
	_bot_preset_option.custom_minimum_size = Vector2(260, 36)
	_bot_preset_option.item_selected.connect(_on_bot_preset_selected)
	preset_row.add_child(_bot_preset_option)
	box.add_child(preset_row)
	var bots_row := HBoxContainer.new()
	bots_row.alignment = BoxContainer.ALIGNMENT_CENTER
	bots_row.add_theme_constant_override("separation", 12)
	var bots_name := Label.new()
	bots_name.text = "Rivals (bots)"
	bots_name.custom_minimum_size = Vector2(190, 0)
	bots_name.add_theme_font_size_override("font_size", 17)
	bots_row.add_child(bots_name)
	_bot_count_slider = HSlider.new()
	_bot_count_slider.min_value = 1
	_bot_count_slider.max_value = 60
	_bot_count_slider.step = 1
	_bot_count_slider.value = Settings.match_bot_count
	_bot_count_slider.custom_minimum_size = Vector2(220, 28)
	bots_row.add_child(_bot_count_slider)
	_bot_count_label = Label.new()
	_bot_count_label.text = "%d rivals" % Settings.match_bot_count
	_bot_count_label.custom_minimum_size = Vector2(90, 0)
	_bot_count_label.add_theme_font_size_override("font_size", 16)
	bots_row.add_child(_bot_count_label)
	_bot_count_slider.value_changed.connect(_on_bot_count_changed)
	box.add_child(bots_row)
	var diff_row := HBoxContainer.new()
	diff_row.alignment = BoxContainer.ALIGNMENT_CENTER
	diff_row.add_theme_constant_override("separation", 12)
	var diff_name := Label.new()
	diff_name.text = "AI difficulty"
	diff_name.custom_minimum_size = Vector2(190, 0)
	diff_name.add_theme_font_size_override("font_size", 17)
	diff_row.add_child(diff_name)
	_bot_diff_option = OptionButton.new()
	_bot_diff_option.add_item("Easy")
	_bot_diff_option.add_item("Normal")
	_bot_diff_option.add_item("Hard")
	_bot_diff_option.selected = maxi(0, ["easy", "normal", "hard"].find(Settings.ai_difficulty))
	_bot_diff_option.custom_minimum_size = Vector2(220, 36)
	_bot_diff_option.item_selected.connect(_on_bot_difficulty_selected)
	diff_row.add_child(_bot_diff_option)
	box.add_child(diff_row)
	var storm_row := HBoxContainer.new()
	storm_row.alignment = BoxContainer.ALIGNMENT_CENTER
	storm_row.add_theme_constant_override("separation", 12)
	var storm_name := Label.new()
	storm_name.text = "Storm speed"
	storm_name.custom_minimum_size = Vector2(190, 0)
	storm_name.add_theme_font_size_override("font_size", 17)
	storm_row.add_child(storm_name)
	_storm_speed_slider = HSlider.new()
	_storm_speed_slider.min_value = 0.5
	_storm_speed_slider.max_value = 2.0
	_storm_speed_slider.step = 0.25
	_storm_speed_slider.value = Settings.storm_speed
	_storm_speed_slider.custom_minimum_size = Vector2(220, 28)
	storm_row.add_child(_storm_speed_slider)
	_storm_speed_label = Label.new()
	_storm_speed_label.text = "%.2fx" % Settings.storm_speed
	_storm_speed_label.custom_minimum_size = Vector2(90, 0)
	_storm_speed_label.add_theme_font_size_override("font_size", 16)
	storm_row.add_child(_storm_speed_label)
	_storm_speed_slider.value_changed.connect(_on_storm_speed_changed)
	box.add_child(storm_row)
	var seed_row := HBoxContainer.new()
	seed_row.alignment = BoxContainer.ALIGNMENT_CENTER
	seed_row.add_theme_constant_override("separation", 12)
	var seed_name := Label.new()
	seed_name.text = "Match seed"
	seed_name.custom_minimum_size = Vector2(190, 0)
	seed_name.add_theme_font_size_override("font_size", 17)
	seed_row.add_child(seed_name)
	_bot_seed_input = LineEdit.new()
	_bot_seed_input.placeholder_text = "0 = random"
	_bot_seed_input.max_length = 9
	_bot_seed_input.custom_minimum_size = Vector2(220, 36)
	seed_row.add_child(_bot_seed_input)
	box.add_child(seed_row)
	var button_row := HBoxContainer.new()
	button_row.alignment = BoxContainer.ALIGNMENT_CENTER
	button_row.add_theme_constant_override("separation", 12)
	var start_btn := _make_button("Start Match", Color(0.34, 0.9, 0.55))
	start_btn.custom_minimum_size = Vector2(200, 48)
	start_btn.add_theme_font_size_override("font_size", 18)
	start_btn.pressed.connect(_on_bot_lobby_start)
	button_row.add_child(start_btn)
	var back := _make_button("Back", Color(0.55, 0.72, 0.98))
	back.custom_minimum_size = Vector2(160, 48)
	back.add_theme_font_size_override("font_size", 18)
	back.pressed.connect(_on_bot_lobby_back)
	button_row.add_child(back)
	box.add_child(button_row)


func _maybe_enter_lobby() -> void:
	if Lobby == null:
		return
	if Lobby.pending_p2p_offer != "":
		var offer_code := Lobby.pending_p2p_offer
		Lobby.pending_p2p_offer = ""
		_lobby_layer.visible = true
		if _lobby_name_input.text == "":
			_lobby_name_input.text = Lobby.default_name()
		_p2p_offer_copied = ""
		_p2p_reply_copied = ""
		Lobby.join_p2p(_lobby_name_input.text, offer_code)
		_refresh_lobby()
	elif Lobby.pending_room != "":
		_lobby_layer.visible = true
		_lobby_code_input.text = Lobby.pending_room
		_lobby_name_input.text = Lobby.default_name()
		Lobby.pending_room = ""
		_on_lobby_join()
	elif Lobby.pending_host:
		_lobby_layer.visible = true
		if _lobby_name_input.text == "":
			_lobby_name_input.text = Lobby.default_name()
		Lobby.pending_host = false
		_on_lobby_create()
	elif Lobby.connected or Lobby.connecting or Lobby.p2p_role != "":
		_lobby_layer.visible = true
		if _lobby_name_input.text == "":
			_lobby_name_input.text = Lobby.default_name()
		_refresh_lobby()


func _on_lobby_create() -> void:
	Sound.play("click")
	if _lobby_name_input.text.strip_edges() == "":
		_lobby_name_input.text = Lobby.default_name()
	_lobby_link_copied = false
	_p2p_offer_copied = ""
	_p2p_reply_copied = ""
	if Lobby.relay_available():
		Lobby.create_room(_lobby_name_input.text)
		_lobby_code_input.text = Lobby.room_code
		var link := Lobby.share_url()
		if link != "":
			DisplayServer.clipboard_set(link)
			_lobby_link_copied = true
	else:
		if _lobby_p2p_offer:
			_lobby_p2p_offer.text = ""
		if _lobby_p2p_reply:
			_lobby_p2p_reply.text = ""
		_lobby_code_input.text = ""
		Lobby.start_p2p_host(_lobby_name_input.text)
	_refresh_lobby()


func _on_lobby_join() -> void:
	Sound.play("click")
	var code := _lobby_code_input.text.strip_edges()
	var invite := _lobby_p2p_offer.text.strip_edges() if _lobby_p2p_offer else ""
	if _lobby_name_input.text.strip_edges() == "":
		_lobby_name_input.text = Lobby.default_name()
	_lobby_link_copied = false
	var use_p2p := false
	var join_code := ""
	if code.length() > 16:
		use_p2p = true
		join_code = code
	elif invite.length() > 16 and (code == "" or not Lobby.relay_available()):
		use_p2p = true
		join_code = invite
	elif not Lobby.relay_available():
		if invite != "":
			use_p2p = true
			join_code = invite
		else:
			_lobby_status.text = "No relay here: press Create Room on the host, then paste their invite code."
			return
	elif code == "":
		_lobby_status.text = "Enter a room code or invite code first"
		return
	if use_p2p:
		if _lobby_p2p_reply:
			_lobby_p2p_reply.text = ""
		Lobby.join_p2p(_lobby_name_input.text, join_code)
	else:
		Lobby.connect_room(code.to_upper(), _lobby_name_input.text)
	_refresh_lobby()


func _on_lobby_leave() -> void:
	Sound.play("click")
	Lobby.leave_room()
	_lobby_link_copied = false
	_p2p_offer_copied = ""
	_p2p_reply_copied = ""
	if _lobby_p2p_offer:
		_lobby_p2p_offer.text = ""
	if _lobby_p2p_reply:
		_lobby_p2p_reply.text = ""
	if _lobby_code_input:
		_lobby_code_input.text = ""
	_refresh_lobby()


func _on_lobby_p2p_host() -> void:
	Sound.play("click")
	if _lobby_name_input.text.strip_edges() == "":
		_lobby_name_input.text = Lobby.default_name()
	_p2p_offer_copied = ""
	_p2p_reply_copied = ""
	if _lobby_p2p_offer:
		_lobby_p2p_offer.text = ""
	if _lobby_p2p_reply:
		_lobby_p2p_reply.text = ""
	Lobby.start_p2p_host(_lobby_name_input.text)
	_refresh_lobby()


func _on_lobby_p2p_join() -> void:
	Sound.play("click")
	var invite := _lobby_p2p_offer.text.strip_edges() if _lobby_p2p_offer else ""
	if invite == "":
		invite = _lobby_code_input.text.strip_edges()
	if invite == "":
		_lobby_status.text = "Paste the host's invite link or code first"
		return
	if _lobby_name_input.text.strip_edges() == "":
		_lobby_name_input.text = Lobby.default_name()
	_p2p_offer_copied = ""
	_p2p_reply_copied = ""
	if _lobby_p2p_reply:
		_lobby_p2p_reply.text = ""
	Lobby.join_p2p(_lobby_name_input.text, invite)
	_refresh_lobby()


func _on_lobby_p2p_connect_reply() -> void:
	Sound.play("click")
	var reply_code := _lobby_p2p_reply.text.strip_edges() if _lobby_p2p_reply else ""
	if reply_code == "":
		_lobby_status.text = "Paste your friend's reply link or code first"
		return
	Lobby.accept_p2p_reply(reply_code)
	_refresh_lobby()


func _on_lobby_copy_code(which: String) -> void:
	Sound.play("click")
	var text := ""
	if which == "offer":
		if Lobby.p2p_role == "host" and Lobby.p2p_invite_link() != "":
			text = Lobby.p2p_invite_link()
		elif _lobby_p2p_offer:
			text = _lobby_p2p_offer.text.strip_edges()
	elif which == "reply":
		if Lobby.p2p_role == "guest" and Lobby.p2p_reply_link() != "":
			text = Lobby.p2p_reply_link()
		elif _lobby_p2p_reply:
			text = _lobby_p2p_reply.text.strip_edges()
	if text == "":
		_lobby_status.text = "No link to copy yet"
		return
	DisplayServer.clipboard_set(text)
	_lobby_status.text = "Link copied to clipboard"


func _on_lobby_copy_share() -> void:
	Sound.play("click")
	var text := ""
	if Lobby.p2p_role == "host" and Lobby.p2p_offer_code != "":
		text = Lobby.p2p_invite_link() if Lobby.p2p_invite_link() != "" else Lobby.p2p_offer_code
	elif Lobby.p2p_role == "guest" and Lobby.p2p_reply_code != "":
		text = Lobby.p2p_reply_link() if Lobby.p2p_reply_link() != "" else Lobby.p2p_reply_code
	elif Lobby.p2p_role == "" and Lobby.share_url() != "":
		text = Lobby.share_url()
	elif Lobby.room_code != "":
		text = Lobby.room_code
	if text == "":
		_lobby_status.text = "Create or join a room first"
		return
	DisplayServer.clipboard_set(text)
	if Lobby.p2p_role == "" and Lobby.share_url() != "":
		_lobby_link_copied = true
		_refresh_lobby()
	_lobby_status.text = "Copied the room link and code" if Lobby.p2p_role == "" else "Copied the direct P2P link"


func _on_lobby_start() -> void:
	Sound.play("click")
	if not Lobby.start_lobby_match():
		_lobby_status.text = "Only the host can start the match"


func _on_lobby_duel_start() -> void:
	Sound.play("click")
	if not Lobby.start_p2p_duel():
		_lobby_status.text = "Start a Direct P2P session as host first"


func _on_lobby_coop_start() -> void:
	Sound.play("click")
	if not Lobby.start_p2p_coop():
		_lobby_status.text = "Start a Direct P2P session as host first"


func _on_lobby_invite() -> void:
	Sound.play("click")
	if not Lobby.invite_p2p_guest():
		_lobby_status.text = "A direct session holds up to 4 players"
	_refresh_lobby()


func _on_lobby_survival_start() -> void:
	Sound.play("click")
	if not Lobby.start_p2p_survival():
		_lobby_status.text = "Start a Direct P2P session as host first"


func _on_lobby_duel_started() -> void:
	if _lobby_layer:
		_lobby_layer.visible = false
	Profile.practice_next = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(DUEL_SCENE)


func _on_lobby_back() -> void:
	_lobby_layer.visible = false
	_focus_main()


func _on_lobby_match_started() -> void:
	if _lobby_layer:
		_lobby_layer.visible = false
	Profile.practice_next = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(GAME_SCENE)


func _refresh_lobby() -> void:
	if _lobby_layer == null or Lobby == null:
		return
	_lobby_status.text = Lobby.status_text
	_lobby_players.text = Lobby.players_text()
	_lobby_standings.text = Lobby.standings_text()
	if _lobby_status_dot:
		_lobby_status_dot.text = "*"
		if Lobby.connected:
			_lobby_status_dot.add_theme_color_override("font_color", Color(0.45, 1.0, 0.65) if Lobby.is_host else Color(0.55, 0.85, 1.0))
		elif Lobby.connecting:
			_lobby_status_dot.add_theme_color_override("font_color", Color(1.0, 0.82, 0.35))
		else:
			_lobby_status_dot.add_theme_color_override("font_color", Color(0.78, 0.62, 0.56))
	if _lobby_status:
		_lobby_status.add_theme_color_override("font_color", Color(0.82, 1.0, 0.86) if Lobby.connected else Color(1.0, 0.9, 0.62))
	if _lobby_room_label:
		if Lobby.p2p_role != "":
			_lobby_room_label.text = "DIRECT P2P"
		elif Lobby.room_code != "":
			_lobby_room_label.text = "ROOM  " + Lobby.room_code
		else:
			_lobby_room_label.text = "NO ROOM YET"
	if _lobby_players_title:
		_lobby_players_title.text = "Players (%d)" % Lobby.players.size()
	if _lobby_standings_title:
		_lobby_standings_title.text = "Class standings"
	if _lobby_room_hint:
		if Lobby.relay_available():
			_lobby_room_hint.text = "Class relay ready: Create Room makes a short code and a class link. Students who open the link join automatically."
		else:
			_lobby_room_hint.text = "No server needed: Create Room starts Direct P2P and gives you an invite link. Students open the link to join; Join Room also accepts an invite link (paste it here or below)."
	if _lobby_connect_card:
		_lobby_connect_card.visible = not Lobby.connected and not Lobby.connecting and Lobby.p2p_role == ""
	if _lobby_p2p_card:
		_lobby_p2p_card.visible = Lobby.p2p_role != ""
	if _lobby_modes_card:
		_lobby_modes_card.visible = Lobby.p2p_role == "host" and Lobby.connected
	if _lobby_create_button:
		_lobby_create_button.text = "Create Room" if Lobby.relay_available() else "Create Room (P2P)"
	if _lobby_join_button:
		_lobby_join_button.text = "Join Room" if Lobby.relay_available() else "Join Room / Invite"
	if _lobby_share_button:
		if Lobby.p2p_role == "host" and Lobby.p2p_offer_code != "":
			_lobby_share_button.text = "Copy Invite Link"
		elif Lobby.p2p_role == "guest" and Lobby.p2p_reply_code != "":
			_lobby_share_button.text = "Copy Reply Link"
		else:
			_lobby_share_button.text = "Copy Share Link"
	if _lobby_leave_button:
		_lobby_leave_button.visible = Lobby.connected or Lobby.connecting or Lobby.p2p_role != "" or Lobby.room_code != ""
		_lobby_leave_button.text = "Leave Room" if (Lobby.connected or Lobby.p2p_role != "") else "Cancel"
	if Lobby.p2p_role != "":
		_lobby_share_label.text = "Website P2P (no server): send the invite link. They open it, then send the reply link back."
	elif Lobby.room_code != "":
		var room_link := Lobby.share_url()
		if room_link != "":
			var link_tag := "Class link (copied):" if _lobby_link_copied else "Class link:"
			_lobby_share_label.text = "%s %s\nRoom code: %s" % [link_tag, room_link, Lobby.room_code]
		else:
			_lobby_share_label.text = "Share this link with ?room=%s  |  code: %s" % [Lobby.room_code, Lobby.room_code]
	else:
		_lobby_share_label.text = "Create a room or host Direct P2P to get a share link."
	if _lobby_p2p_offer and _lobby_p2p_reply:
		if Lobby.p2p_role == "host":
			_lobby_p2p_offer.editable = false
			_lobby_p2p_reply.editable = true
			var invite_link := Lobby.p2p_invite_link()
			if invite_link != "":
				if _lobby_p2p_offer.text != invite_link:
					_lobby_p2p_offer.text = invite_link
				if _p2p_offer_copied != Lobby.p2p_offer_code:
					_p2p_offer_copied = Lobby.p2p_offer_code
					DisplayServer.clipboard_set(invite_link)
			elif _lobby_p2p_offer.text != Lobby.p2p_offer_code:
				_lobby_p2p_offer.text = Lobby.p2p_offer_code
			_lobby_p2p_offer.placeholder_text = "Invite link appears here. Send it to your student."
			_lobby_p2p_reply.placeholder_text = "Paste the reply link (or code) here, then press Connect Reply."
		elif Lobby.p2p_role == "guest":
			_lobby_p2p_offer.editable = false
			_lobby_p2p_reply.editable = false
			var reply_link := Lobby.p2p_reply_link()
			if reply_link != "":
				if _lobby_p2p_reply.text != reply_link:
					_lobby_p2p_reply.text = reply_link
				if _p2p_reply_copied != Lobby.p2p_reply_code:
					_p2p_reply_copied = Lobby.p2p_reply_code
					DisplayServer.clipboard_set(reply_link)
			elif _lobby_p2p_reply.text != Lobby.p2p_reply_code:
				_lobby_p2p_reply.text = Lobby.p2p_reply_code
			_lobby_p2p_offer.placeholder_text = "Invite link received. Open the link to join, or send the reply link back."
			_lobby_p2p_reply.placeholder_text = "Reply link appears here. Send it back to the host."
		else:
			_lobby_p2p_offer.editable = true
			_lobby_p2p_reply.editable = true
			_lobby_p2p_offer.placeholder_text = "Invite link appears here for the host, or paste one here as the guest"
			_lobby_p2p_reply.placeholder_text = "Reply link appears here for the guest, or paste one here as the host"
	if _lobby_start_button:
		_lobby_start_button.visible = Lobby.connected
		_lobby_start_button.disabled = not (Lobby.connected and Lobby.is_host)
		if Lobby.connected and not Lobby.is_host:
			_lobby_start_button.text = "Waiting for host..."
		else:
			_lobby_start_button.text = "Start Match (host)"
	if _lobby_duel_button:
		_lobby_duel_button.visible = Lobby.p2p_role == "host" and Lobby.connected
		_lobby_duel_button.disabled = not (Lobby.connected and Lobby.is_host)
		_lobby_duel_button.text = "Start P2P Duel Arena (%dP host)" % maxi(2, Lobby.players.size())
	if _lobby_coop_button:
		_lobby_coop_button.visible = Lobby.p2p_role == "host" and Lobby.connected
		_lobby_coop_button.disabled = not (Lobby.connected and Lobby.is_host)
		_lobby_coop_button.text = "Start Co-op Bot Waves (%dP host)" % maxi(2, Lobby.players.size())
	if _lobby_survival_button:
		_lobby_survival_button.visible = Lobby.p2p_role == "host" and Lobby.connected
		_lobby_survival_button.disabled = not (Lobby.connected and Lobby.is_host)
		_lobby_survival_button.text = "Start Co-op Island Survival (%dP host)" % maxi(2, Lobby.players.size())
	if _lobby_invite_button:
		_lobby_invite_button.visible = Lobby.p2p_role == "host" and Lobby.connected
		_lobby_invite_button.disabled = not (Lobby.connected and Lobby.is_host) or Lobby.players.size() >= 4
		_lobby_invite_button.text = "Invite Another Player (%d/4)" % Lobby.players.size()
	if _lobby_code_input:
		_lobby_code_input.editable = not Lobby.connected and not Lobby.connecting
	if _lobby_name_input:
		_lobby_name_input.editable = not Lobby.connected and not Lobby.connecting


func _on_how_back() -> void:
	_how_layer.visible = false
	_focus_main()


func _on_settings_back() -> void:
	_rebind_action = ""
	_settings_layer.visible = false
	_focus_main()


func _on_banner_selected(index: int) -> void:
	if index >= 0 and index < Profile.BANNER_IDS.size():
		Profile.set_banner(Profile.BANNER_IDS[index])
		_refresh_character_menu()


func _on_hat_selected(index: int) -> void:
	if index >= 0 and index < Settings.HAT_OPTIONS.size():
		var entry: Dictionary = Settings.HAT_OPTIONS[index]
		if Settings.is_hat_unlocked(str(entry["id"])):
			Settings.hat_override = str(entry["id"])
			Settings.save_settings()
			_refresh_choice_buttons()
			_refresh_character_menu()


func _add_keybind_rows(box: VBoxContainer) -> void:
	box.add_child(_make_label("Key bindings", 22, TITLE_COLOR, false))
	var hint := _make_label("Click a key, then press the new key. Movement stays WASD or arrow keys.", 13, Color(0.82, 0.9, 1.0))
	box.add_child(hint)
	_keybind_buttons.clear()
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 14)
	grid.add_theme_constant_override("v_separation", 6)
	for action in Settings.DEFAULT_KEYBINDS.keys():
		var label := Label.new()
		label.text = str(action).capitalize()
		label.custom_minimum_size = Vector2(190, 0)
		label.add_theme_font_size_override("font_size", 16)
		grid.add_child(label)
		var btn := Button.new()
		btn.custom_minimum_size = Vector2(180, 34)
		btn.add_theme_font_size_override("font_size", 15)
		btn.text = Settings.key_name(str(action))
		btn.pressed.connect(_on_keybind_pressed.bind(str(action)))
		grid.add_child(btn)
		_keybind_buttons[str(action)] = btn
	box.add_child(grid)
	var reset_btn := _make_button("Reset Keys", Color(0.55, 0.72, 0.98))
	reset_btn.custom_minimum_size = Vector2(210, 40)
	reset_btn.add_theme_font_size_override("font_size", 15)
	reset_btn.pressed.connect(_on_keybinds_reset)
	box.add_child(reset_btn)


func _on_keybind_pressed(action: String) -> void:
	Sound.play("click", -14.0, 1.2)
	_rebind_action = action
	if _keybind_buttons.has(action):
		var btn: Button = _keybind_buttons[action]
		btn.text = "Press a key..."


func _on_keybinds_reset() -> void:
	Sound.play("click")
	_rebind_action = ""
	Settings.reset_keybinds()
	_refresh_keybind_buttons()


func _refresh_keybind_buttons() -> void:
	for action in _keybind_buttons.keys():
		var btn: Button = _keybind_buttons[action]
		if is_instance_valid(btn):
			btn.text = Settings.key_name(str(action))


func _input(event: InputEvent) -> void:
	if _rebind_action == "" or not (event is InputEventKey):
		return
	var key := event as InputEventKey
	if not key.pressed or key.echo:
		return
	if key.physical_keycode != KEY_ESCAPE:
		Settings.set_key(_rebind_action, int(key.physical_keycode))
	_rebind_action = ""
	_refresh_keybind_buttons()
	get_viewport().set_input_as_handled()


func _add_slider_row(box: VBoxContainer, text: String, minv: float, maxv: float, step: float, value: float, key: String, fmt: String) -> void:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	var name_label := Label.new()
	name_label.text = text
	name_label.custom_minimum_size = Vector2(190, 0)
	name_label.add_theme_font_size_override("font_size", 17)
	row.add_child(name_label)
	var slider := HSlider.new()
	slider.min_value = minv
	slider.max_value = maxv
	slider.step = step
	slider.value = value
	slider.custom_minimum_size = Vector2(220, 28)
	row.add_child(slider)
	var val_label := Label.new()
	val_label.text = fmt % value
	val_label.add_theme_font_size_override("font_size", 16)
	row.add_child(val_label)
	slider.value_changed.connect(func(v: float):
		val_label.text = fmt % v
		_on_extra_slider(key, v)
	)
	box.add_child(row)


func _on_extra_slider(key: String, value: float) -> void:
	match key:
		"touch_sensitivity":
			Settings.touch_sensitivity = value
		"joy_sensitivity":
			Settings.joy_sensitivity = value
		"stick_deadzone":
			Settings.stick_deadzone = value
		"crosshair_size":
			Settings.crosshair_size = value
		"hud_scale":
			Settings.hud_scale = clampf(value, 0.85, 1.15)
	Settings.save_settings()


func _on_palette_selected(index: int) -> void:
	var palette: String = Settings.RETICLE_PALETTES[clampi(index, 0, Settings.RETICLE_PALETTES.size() - 1)]
	if not Settings.is_palette_unlocked(palette):
		return
	Settings.reticle_palette = palette
	Settings.save_settings()
	_refresh_choice_buttons()


func _on_aim_assist_toggled(enabled: bool) -> void:
	Settings.aim_assist = enabled
	Settings.save_settings()


func _on_screen_shake_toggled(enabled: bool) -> void:
	Settings.screen_shake = enabled
	Settings.save_settings()


func _on_reduced_motion_toggled(enabled: bool) -> void:
	Settings.reduced_motion = enabled
	Settings.save_settings()


func _refresh_choice_buttons() -> void:
	for i in _char_buttons.size():
		var unlocked: bool = Settings.is_character_unlocked(i)
		var selected: bool = unlocked and i == Settings.character_index
		_char_buttons[i].modulate = Color(1.0, 0.94, 0.6) if selected else (Color(0.72, 0.75, 0.84, 0.82) if unlocked else Color(0.45, 0.47, 0.52, 0.55))
	for i in _style_buttons.size():
		var style: String = Settings.CROSSHAIR_STYLES[i]
		_style_buttons[i].modulate = Color(1.0, 0.94, 0.6) if style == Settings.crosshair_style else Color(0.72, 0.75, 0.84, 0.82)
	var color_names: Array = Settings.CROSSHAIR_COLORS.keys()
	for i in _color_buttons.size():
		var cname: String = str(color_names[i])
		_color_buttons[i].modulate = Color(1, 1, 1, 1) if cname == Settings.crosshair_color_name else Color(0.68, 0.68, 0.68, 0.5)
	if _char_preview_label:
		var ch: Dictionary = Settings.get_character()
		_char_preview_label.text = "Playing as %s  (%s hat)" % [str(ch["name"]), str(ch["hat"])]
		var col: Color = ch["color"]
		_char_preview_label.add_theme_color_override("font_color", col.lightened(0.25))


func _on_lobby_button() -> void:
	Sound.play("click")
	if _lobby_layer == null:
		return
	if _character_layer:
		_character_layer.visible = false
	_lobby_layer.visible = true
	if Lobby.room_code != "" and _lobby_code_input.text == "":
		_lobby_code_input.text = Lobby.room_code
	if _lobby_name_input.text == "":
		_lobby_name_input.text = Lobby.default_name()
	_refresh_lobby()
	if Lobby.room_code == "" and not Lobby.connected and _lobby_create_button:
		_lobby_create_button.call_deferred("grab_focus")
	elif _lobby_join_button:
		_lobby_join_button.call_deferred("grab_focus")


func _on_bot_lobby_button() -> void:
	Sound.play("click")
	if _how_layer:
		_how_layer.visible = false
	if _settings_layer:
		_settings_layer.visible = false
	if _lobby_layer:
		_lobby_layer.visible = false
	if _character_layer:
		_character_layer.visible = false
	_bot_lobby_layer.visible = true
	_bot_preset_updating = true
	_bot_count_slider.value = Settings.match_bot_count
	_storm_speed_slider.value = Settings.storm_speed
	_bot_diff_option.selected = maxi(0, ["easy", "normal", "hard"].find(Settings.ai_difficulty))
	_bot_seed_input.text = "" if Settings.match_seed <= 0 else str(Settings.match_seed)
	_on_bot_count_changed(_bot_count_slider.value)
	_on_storm_speed_changed(_storm_speed_slider.value)
	var preset_idx := 0
	for i in BOT_PRESETS.size():
		if str(BOT_PRESETS[i]["id"]) == Settings.lobby_preset:
			preset_idx = i
	_bot_preset_option.selected = preset_idx
	_bot_preset_updating = false


func _on_bot_lobby_back() -> void:
	Sound.play("click")
	if _bot_lobby_layer:
		_bot_lobby_layer.visible = false
	_focus_main()


func _mark_custom_preset() -> void:
	if _bot_preset_updating or _bot_preset_option == null:
		return
	Settings.lobby_preset = "custom"
	_bot_preset_option.selected = BOT_PRESETS.size() - 1


func apply_bot_preset(id: String) -> void:
	var preset: Dictionary = {}
	for entry in BOT_PRESETS:
		if str(entry["id"]) == id:
			preset = entry
			break
	if preset.is_empty() or int(preset.get("bots", -1)) < 0:
		return
	_bot_preset_updating = true
	Settings.lobby_preset = id
	Settings.match_bot_count = int(preset["bots"])
	Settings.storm_speed = float(preset["storm"])
	Settings.ai_difficulty = str(preset["difficulty"])
	if _bot_count_slider:
		_bot_count_slider.value = Settings.match_bot_count
	if _storm_speed_slider:
		_storm_speed_slider.value = Settings.storm_speed
	if _bot_diff_option:
		_bot_diff_option.selected = maxi(0, ["easy", "normal", "hard"].find(Settings.ai_difficulty))
	_on_bot_count_changed(Settings.match_bot_count)
	_on_storm_speed_changed(Settings.storm_speed)
	if _bot_preset_option:
		for i in BOT_PRESETS.size():
			if str(BOT_PRESETS[i]["id"]) == id:
				_bot_preset_option.selected = i
	_bot_preset_updating = false
	Settings.save_settings()


func _on_bot_preset_selected(index: int) -> void:
	if index < 0 or index >= BOT_PRESETS.size():
		return
	apply_bot_preset(str(BOT_PRESETS[index]["id"]))


func _on_bot_count_changed(value: float) -> void:
	Settings.match_bot_count = clampi(int(round(value)), 1, 60)
	if _bot_count_label:
		_bot_count_label.text = "%d rivals" % Settings.match_bot_count
	_mark_custom_preset()


func _on_storm_speed_changed(value: float) -> void:
	Settings.storm_speed = clampf(value, 0.25, 4.0)
	if _storm_speed_label:
		_storm_speed_label.text = "%.2fx" % Settings.storm_speed
	_mark_custom_preset()


func _on_bot_difficulty_selected(index: int) -> void:
	Settings.ai_difficulty = ["easy", "normal", "hard"][clampi(index, 0, 2)]
	_mark_custom_preset()
	Settings.save_settings()


func _leave_lobby_for_local() -> void:
	if Lobby == null:
		return
	if Lobby.connected or Lobby.connecting or Lobby.p2p_role != "":
		Lobby.leave_room()
	Lobby.in_match = false


func _on_bot_lobby_start() -> void:
	Sound.play("click")
	var raw := _bot_seed_input.text.strip_edges()
	var parsed_seed := 0
	if raw != "" and raw.is_valid_int():
		parsed_seed = maxi(0, int(raw))
	Settings.match_seed = parsed_seed
	Settings.save_settings()
	_leave_lobby_for_local()
	Profile.practice_next = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(GAME_SCENE)


func _on_target_range() -> void:
	Sound.play("click")
	_leave_lobby_for_local()
	Profile.practice_next = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(TRAINING_SCENE)


func _on_practice() -> void:
	Sound.play("click")
	_leave_lobby_for_local()
	Profile.practice_next = true
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(GAME_SCENE)


func _on_play() -> void:
	Sound.play("click")
	_leave_lobby_for_local()
	Profile.practice_next = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(GAME_SCENE)


func _on_how() -> void:
	Sound.play("click")
	_how_layer.visible = true
	_settings_layer.visible = false
	if _lobby_layer: _lobby_layer.visible = false
	if _bot_lobby_layer: _bot_lobby_layer.visible = false
	if _character_layer: _character_layer.visible = false
	if _how_back:
		_how_back.call_deferred("grab_focus")


func _on_settings() -> void:
	Sound.play("click")
	_settings_layer.visible = true
	_how_layer.visible = false
	if _lobby_layer: _lobby_layer.visible = false
	if _bot_lobby_layer: _bot_lobby_layer.visible = false
	if _character_layer: _character_layer.visible = false
	if _settings_back:
		_settings_back.call_deferred("grab_focus")


func _on_sensitivity_changed(value: float) -> void:
	Settings.sensitivity = value
	_sens_label.text = "%.2f" % value
	Settings.save_settings()


func _on_volume_changed(value: float) -> void:
	Settings.master_volume = value
	_vol_label.text = "%d%%" % int(value * 100.0)
	Settings.save_settings()
	Settings.apply()



func _on_aim_sensitivity_changed(value: float) -> void:
	Settings.aim_sensitivity = value
	if _aim_label:
		_aim_label.text = "%.2f" % value
	Settings.save_settings()


func _on_fov_changed(value: float) -> void:
	Settings.fov = value
	if _fov_label:
		_fov_label.text = "%d deg" % int(round(value))
	Settings.save_settings()


func _on_invert_toggled(enabled: bool) -> void:
	Settings.invert_y = enabled
	Settings.save_settings()


func _on_toggle_aim_toggled(enabled: bool) -> void:
	Settings.toggle_aim = enabled
	Settings.save_settings()


func _on_scale_changed(value: float) -> void:
	Settings.render_scale = value
	if _scale_label:
		_scale_label.text = "%d%%" % int(round(value * 100.0))
	Settings.quality = 0 if value <= 0.72 else (1 if value <= 0.9 else 2)
	Settings.save_settings()
	Settings.apply()


func _on_difficulty_selected(index: int) -> void:
	Settings.ai_difficulty = ["easy", "normal", "hard"][clampi(index, 0, 2)]
	Settings.save_settings()
	if _difficulty_desc:
		_difficulty_desc.text = Settings.difficulty_label()


func _on_left_handed_toggled(enabled: bool) -> void:
	Settings.left_handed = enabled
	Settings.save_settings()


func _on_compact_hud_toggled(enabled: bool) -> void:
	Settings.compact_hud = enabled
	Settings.save_settings()


func _on_shadows_toggled(enabled: bool) -> void:
	Settings.shadows = enabled
	Settings.save_settings()


func _on_quality_selected(index: int) -> void:
	Settings.quality = index
	Settings.render_scale = [0.7, 0.85, 1.0][clampi(index, 0, 2)]
	if index == 0:
		Settings.shadows = false
		if _shadow_check:
			_shadow_check.set_pressed_no_signal(false)
	if _scale_label:
		_scale_label.text = "%d%%" % int(round(Settings.render_scale * 100.0))
	Settings.save_settings()
	Settings.apply()


func _on_character_selected(index: int) -> void:
	if not Settings.is_character_unlocked(index):
		return
	Sound.play("click")
	Settings.character_index = index
	Settings.save_settings()
	_refresh_choice_buttons()
	_refresh_character_menu()


func _on_crosshair_style_selected(style: String) -> void:
	Sound.play("click")
	Settings.crosshair_style = style
	Settings.save_settings()
	_refresh_choice_buttons()


func _on_crosshair_color_selected(color_name: String) -> void:
	Sound.play("click")
	Settings.crosshair_color_name = color_name
	Settings.save_settings()
	_refresh_choice_buttons()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey:
		var key := event as InputEventKey
		if key.pressed and not key.echo and key.physical_keycode == KEY_ESCAPE:
			_handle_back()
	elif event is InputEventJoypadButton:
		var jb := event as InputEventJoypadButton
		if not jb.pressed:
			return
		if jb.button_index == JOY_BUTTON_DPAD_UP or jb.button_index == JOY_BUTTON_DPAD_LEFT:
			_menu_focus_step(-1)
			get_viewport().set_input_as_handled()
		elif jb.button_index == JOY_BUTTON_DPAD_DOWN or jb.button_index == JOY_BUTTON_DPAD_RIGHT:
			_menu_focus_step(1)
			get_viewport().set_input_as_handled()
		elif jb.button_index == JOY_BUTTON_A:
			_menu_activate_focus()
			get_viewport().set_input_as_handled()
		elif jb.button_index == JOY_BUTTON_B:
			_handle_back()
			get_viewport().set_input_as_handled()
	elif event is InputEventJoypadMotion:
		var jm := event as InputEventJoypadMotion
		if absf(jm.axis_value) > 0.65 and (jm.axis == JOY_AXIS_LEFT_Y or jm.axis == JOY_AXIS_LEFT_X):
			var now := Time.get_ticks_msec()
			if now - _last_joy_focus_ms > 230:
				_last_joy_focus_ms = now
				_menu_focus_step(-1 if jm.axis_value < 0.0 else 1)
				get_viewport().set_input_as_handled()


func _handle_back() -> void:
	if _how_layer and _how_layer.visible:
		_how_layer.visible = false
		_focus_main()
	elif _settings_layer and _settings_layer.visible:
		_rebind_action = ""
		_settings_layer.visible = false
		_focus_main()
	elif _character_layer and _character_layer.visible:
		_character_layer.visible = false
		_focus_main()
	elif _lobby_layer and _lobby_layer.visible:
		_lobby_layer.visible = false
		_focus_main()
	elif _bot_lobby_layer and _bot_lobby_layer.visible:
		_bot_lobby_layer.visible = false
		_focus_main()


func _ensure_focusable(node: Node) -> void:
	for child in node.get_children():
		if child is BaseButton or child is Slider or child is LineEdit or child is TextEdit:
			if child is Control:
				child.focus_mode = Control.FOCUS_ALL
		_ensure_focusable(child)


func _active_focus_root() -> Control:
	if _how_layer and _how_layer.visible:
		return _how_layer
	if _settings_layer and _settings_layer.visible:
		return _settings_layer
	if _character_layer and _character_layer.visible:
		return _character_layer
	if _lobby_layer and _lobby_layer.visible:
		return _lobby_layer
	if _bot_lobby_layer and _bot_lobby_layer.visible:
		return _bot_lobby_layer
	return self


func _collect_focusables(node: Node, out: Array) -> void:
	for child in node.get_children():
		if child is Control:
			var control := child as Control
			if control.is_visible_in_tree() and control.focus_mode != Control.FOCUS_NONE and not (control is BaseButton and (control as BaseButton).disabled):
				out.append(control)
		_collect_focusables(child, out)


func _menu_focus_step(step: int) -> bool:
	var root_node := _active_focus_root()
	var items: Array = []
	_collect_focusables(root_node, items)
	if items.is_empty():
		return false
	var current := get_viewport().gui_get_focus_owner()
	var idx := items.find(current)
	if idx < 0:
		idx = 0 if step >= 0 else items.size() - 1
	else:
		idx = posmod(idx + step, items.size())
	var target := items[idx] as Control
	target.grab_focus()
	Sound.play("click", -16.0, 1.2)
	return true


func _menu_activate_focus() -> bool:
	var current := get_viewport().gui_get_focus_owner()
	if current == null:
		return false
	if current is OptionButton:
		(current as OptionButton).show_popup()
		return true
	if current is CheckButton or current is CheckBox:
		var cb := current as BaseButton
		cb.button_pressed = not cb.button_pressed
		return true
	if current is BaseButton:
		(current as BaseButton).pressed.emit()
		return true
	return false
