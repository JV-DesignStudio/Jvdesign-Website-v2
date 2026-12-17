extends CanvasLayer
## All in-game interface: HUD, briefing, pause, inventory, kill feed,
## interaction prompt and the victory / defeat screen.

const OverlayScript = preload("res://scripts/overlay.gd")
const TouchControlsScript = preload("res://scripts/touch_controls.gd")
const MapOverlayScript = preload("res://scripts/map_overlay.gd")
const CompassScript = preload("res://scripts/compass.gd")
const WeaponIconScript = preload("res://scripts/weapon_icon.gd")
const MinimapScript = preload("res://scripts/minimap.gd")

class StatBar extends Control:
	var value := 0.0
	var fill_color := Color(0.3, 0.9, 0.45)

	func _init(colour: Color, min_size: Vector2) -> void:
		fill_color = colour
		custom_minimum_size = min_size
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.05, 0.07, 0.13, 0.82))
		var w := size.x * clampf(value, 0.0, 1.0)
		if w > 0.0:
			draw_rect(Rect2(Vector2.ZERO, Vector2(w, size.y)), fill_color)
			draw_rect(Rect2(0, 0, w, size.y * 0.35), Color(1, 1, 1, 0.18))
		draw_rect(Rect2(Vector2.ZERO, size), Color(1, 1, 1, 0.35), false, 1.5)
		if w > 0.0:
			draw_rect(Rect2(1.0, 1.0, maxf(0.0, w - 2.0), 2.0), Color(1, 1, 1, 0.25))
		for i in range(1, 10):
			var tx := size.x * float(i) / 10.0
			draw_line(Vector2(tx, 0.0), Vector2(tx, size.y), Color(0.02, 0.03, 0.06, 0.32), 1.0)

var game
var player
var storm
var world
var overlay
var minimap
var touch_controls
var map_overlay
var compass
var _root: Control
var _weapon_icon
var _coach_label: Label
var _coach_step := 0
var _coach_timer := 0.0
var _coach_start := Vector3.ZERO
var _drop_button: Button
var _resume_button: Button
var _again_button: Button
var _result_menu_button: Button
var _pause_restart_button: Button
var _pause_menu_button: Button
var _shield_bar
var _health_bar
var _storm_label: Label
var _stage_label: Label
var _storm_warning: Label
var _alive_label: Label
var _character_label: Label
var _player_name_label: Label
var _stance_label: Label
var _shield_value_label: Label
var _health_value_label: Label
var _weapon_label: Label
var _ammo_label: Label
var _reload_label: Label
var _weapon_stats_label: Label
var _map_title_label: Label
var _reload_bar
var _slots_label: Label
var _slot_panels: Array[PanelContainer] = []
var _slot_labels: Array[Label] = []
var _items_label: Label
var _attachment_label: Label
var _online_panel: PanelContainer
var _online_label: Label
var _online_roster_label: Label
var _prompt_panel: PanelContainer
var _prompt_label: Label
var _message_label: Label
var _message_timer := 0.0
var _feed_label: Label
var _feed: Array[Dictionary] = []
var _inventory_panel: PanelContainer
var _inventory_label: Label
var _inventory_open := false
var _briefing: Control
var _pause: Control
var _result: Control
var _result_title: Label
var _result_stats: Label
var _fps_label: Label
var _fps_visible := false
var _pause_labels: Dictionary = {}
var _low_fps_time := 0.0
var _low_fps_noticed := false
var _perf_steps := 0
var _difficulty_desc: Label
var _joy_focus_cooldown := 0.0


func _ready() -> void:
	layer = 10
	process_mode = Node.PROCESS_MODE_ALWAYS
	_root = Control.new()
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_root)
	overlay = OverlayScript.new()
	_root.add_child(overlay)
	_build_hud()
	_build_inventory()
	_build_briefing()
	_build_pause()
	_build_result()
	compass = CompassScript.new()
	compass.name = "Compass"
	_root.add_child(compass)
	compass.set_anchors_preset(Control.PRESET_CENTER_TOP)
	compass.offset_left = -280.0
	compass.offset_right = 280.0
	compass.offset_top = 98.0
	compass.offset_bottom = 182.0
	touch_controls = TouchControlsScript.new()
	touch_controls.name = "TouchControls"
	_root.add_child(touch_controls)
	_coach_label = _make_label("", 18, Color(1.0, 0.96, 0.75), true)
	_coach_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_coach_label.visible = false
	_root.add_child(_coach_label)
	_coach_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP, Control.PRESET_MODE_MINSIZE, 184)
	_coach_label.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_coach_label.grow_vertical = Control.GROW_DIRECTION_END
	map_overlay = MapOverlayScript.new()
	map_overlay.name = "MapOverlay"
	_root.add_child(map_overlay)
	_ensure_focusable(_root)


func configure(game_ref) -> void:
	game = game_ref
	player = game.player
	storm = game.storm
	world = game.world
	overlay.player = player
	minimap.player = player
	minimap.storm = storm
	minimap.world = world
	if touch_controls:
		touch_controls.configure(game)
	if compass:
		compass.configure(game)
	if map_overlay:
		map_overlay.configure(game)
	if player:
		player.hit_marker.connect(_on_hit_marker)
		player.damaged.connect(_on_damaged)
		player.message.connect(show_message)


func _stylebox(bg: Color, border: Color, radius: int = 16, margin: int = 12) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(1)
	sb.border_width_top = 3
	sb.set_corner_radius_all(radius)
	sb.set_content_margin_all(float(margin))
	sb.anti_aliasing = true
	sb.shadow_color = Color(0.0, 0.01, 0.04, 0.45)
	sb.shadow_size = 8
	sb.shadow_offset = Vector2(0.0, 4.0)
	return sb


func _make_panel(bg: Color, border: Color, margin: int = 12) -> PanelContainer:
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _stylebox(bg, border, 14, margin))
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return panel


func _make_label(text: String, font_size: int, color: Color, outline: bool = false) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", color)
	if outline:
		label.add_theme_color_override("font_outline_color", Color(0.05, 0.07, 0.12))
		label.add_theme_constant_override("outline_size", 5)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label


func _make_button(text: String, bg: Color, fg: Color = Color(0.1, 0.12, 0.2)) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(250, 48)
	button.add_theme_font_size_override("font_size", 20)
	button.add_theme_color_override("font_color", fg)
	button.add_theme_color_override("font_hover_color", fg)
	button.add_theme_color_override("font_pressed_color", fg)
	button.add_theme_stylebox_override("normal", _stylebox(bg, bg.lightened(0.25), 12, 8))
	button.add_theme_stylebox_override("hover", _stylebox(bg.lightened(0.18), Color(1, 1, 1, 0.85), 12, 8))
	button.add_theme_stylebox_override("pressed", _stylebox(bg.darkened(0.16), bg, 12, 8))
	button.add_theme_stylebox_override("focus", _stylebox(bg.lightened(0.1), Color(1, 1, 1, 0.9), 12, 8))
	button.focus_mode = Control.FOCUS_ALL
	button.mouse_filter = Control.MOUSE_FILTER_STOP
	return button


func _build_hud() -> void:
	# Top-left: health and shield
	var character: Dictionary = Settings.get_character()
	var character_color: Color = character["color"]
	var stats_panel := _make_panel(Color(0.04, 0.07, 0.14, 0.86), Color(character_color.r, character_color.g, character_color.b, 0.7))
	var stats_box := VBoxContainer.new()
	stats_box.add_theme_constant_override("separation", 6)
	stats_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_character_label = _make_label(str(character["name"]).to_upper(), 15, character_color.lightened(0.28))
	stats_box.add_child(_character_label)
	_player_name_label = _make_label(Settings.get_player_name().to_upper() + "  |  STANDING", 11, Color(0.78, 0.88, 1.0, 0.9))
	stats_box.add_child(_player_name_label)
	for row in [["SHIELD", Color(0.3, 0.64, 1.0), Vector2(214, 15)], ["HEALTH", Color(0.32, 0.9, 0.45), Vector2(214, 20)]]:
		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 10)
		hb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var title := _make_label(row[0], 12, Color(0.86, 0.92, 1.0))
		title.custom_minimum_size = Vector2(64, 0)
		hb.add_child(title)
		var bar = StatBar.new(row[1], row[2])
		hb.add_child(bar)
		var value_label := _make_label("0", 12, Color(0.95, 0.97, 1.0))
		value_label.custom_minimum_size = Vector2(34, 0)
		value_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		hb.add_child(value_label)
		if row[0] == "SHIELD":
			_shield_bar = bar
			_shield_value_label = value_label
		else:
			_health_bar = bar
			_health_value_label = value_label
		stats_box.add_child(hb)
	stats_panel.add_child(stats_box)
	_root.add_child(stats_panel)
	stats_panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT, Control.PRESET_MODE_MINSIZE, 20)
	stats_panel.grow_horizontal = Control.GROW_DIRECTION_END
	stats_panel.grow_vertical = Control.GROW_DIRECTION_END
	# Top-centre: storm timer
	var storm_panel := _make_panel(Color(0.09, 0.05, 0.2, 0.88), Color(0.76, 0.48, 1.0, 0.75))
	var storm_box := VBoxContainer.new()
	storm_box.alignment = BoxContainer.ALIGNMENT_CENTER
	storm_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_storm_label = _make_label("Storm shrinks in 1:25", 22, Color(1.0, 0.88, 0.5), true)
	_storm_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_stage_label = _make_label("Zone 1 / 6", 13, Color(0.86, 0.82, 1.0))
	_stage_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_storm_warning = _make_label("OUTSIDE THE STORM - MOVE TO SAFE ZONE", 14, Color(1.0, 0.35, 0.32), true)
	_storm_warning.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_storm_warning.visible = false
	storm_box.add_child(_storm_label)
	storm_box.add_child(_stage_label)
	storm_box.add_child(_storm_warning)
	storm_panel.add_child(storm_box)
	storm_panel.custom_minimum_size = Vector2(280, 0)
	_root.add_child(storm_panel)
	storm_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP, Control.PRESET_MODE_MINSIZE, 18)
	storm_panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	storm_panel.grow_vertical = Control.GROW_DIRECTION_END
	# Top-right: minimap and alive count
	var map_panel := _make_panel(Color(0.04, 0.07, 0.14, 0.88), Color(1.0, 0.82, 0.35, 0.68))
	var map_box := VBoxContainer.new()
	map_box.add_theme_constant_override("separation", 4)
	map_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_map_title_label = _make_label("CRESTFALL ISLAND", 10, Color(1.0, 0.86, 0.4, 0.92))
	_map_title_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	map_box.add_child(_map_title_label)
	minimap = MinimapScript.new()
	map_box.add_child(minimap)
	_alive_label = _make_label("ALIVE 17   ELIMS 0", 15, Color(1, 1, 1))
	_alive_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	map_box.add_child(_alive_label)
	map_panel.add_child(map_box)
	_root.add_child(map_panel)
	map_panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 20)
	map_panel.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	map_panel.grow_vertical = Control.GROW_DIRECTION_END
	# Bottom-right: weapon and ammo
	var weapon_panel := _make_panel(Color(0.04, 0.07, 0.14, 0.88), Color(1.0, 0.82, 0.35, 0.68))
	var weapon_box := VBoxContainer.new()
	weapon_box.add_theme_constant_override("separation", 2)
	weapon_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_weapon_icon = WeaponIconScript.new()
	_weapon_icon.custom_minimum_size = Vector2(154, 38)
	_weapon_icon.size_flags_horizontal = Control.SIZE_SHRINK_END
	weapon_box.add_child(_weapon_icon)
	_weapon_label = _make_label("Common Pepper Pistol", 17, Color(0.9, 0.92, 0.96))
	_weapon_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_ammo_label = _make_label("12 / 24", 36, Color(1, 1, 1), true)
	_ammo_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_weapon_stats_label = _make_label("DMG 21  |  RPM 270  |  RNG 70 m", 11, Color(0.72, 0.84, 1.0, 0.82))
	_weapon_stats_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_reload_label = _make_label("R reload | Right click aim", 12, Color(0.78, 0.85, 0.95))
	_reload_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_slots_label = _make_label("", 12, Color(0.82, 0.88, 0.96))
	_slots_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_slots_label.visible = false
	_reload_bar = StatBar.new(Color(1.0, 0.82, 0.32), Vector2(220, 6))
	_reload_bar.visible = false
	_slot_panels.clear()
	_slot_labels.clear()
	var slots_row := HBoxContainer.new()
	slots_row.alignment = BoxContainer.ALIGNMENT_END
	slots_row.add_theme_constant_override("separation", 5)
	slots_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i in 3:
		var chip := _make_panel(Color(0.08, 0.12, 0.22, 0.78), Color(0.6, 0.75, 1.0, 0.28), 5)
		chip.custom_minimum_size = Vector2(104, 28)
		var chip_label := _make_label("", 11, Color(0.84, 0.9, 1.0))
		chip_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		chip.add_child(chip_label)
		slots_row.add_child(chip)
		_slot_panels.append(chip)
		_slot_labels.append(chip_label)
	weapon_box.add_child(_weapon_label)
	weapon_box.add_child(_ammo_label)
	weapon_box.add_child(_weapon_stats_label)
	weapon_box.add_child(_reload_bar)
	weapon_box.add_child(_reload_label)
	weapon_box.add_child(slots_row)
	weapon_box.add_child(_slots_label)
	weapon_panel.add_child(weapon_box)
	weapon_panel.custom_minimum_size = Vector2(320, 0)
	_root.add_child(weapon_panel)
	weapon_panel.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT, Control.PRESET_MODE_MINSIZE, 20)
	weapon_panel.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	weapon_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	# Bottom-left: healing items and key reminder
	var items_panel := _make_panel(Color(0.04, 0.07, 0.14, 0.86), Color(0.35, 0.86, 0.72, 0.58))
	var items_box := VBoxContainer.new()
	items_box.add_theme_constant_override("separation", 3)
	items_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_items_label = _make_label("Bandages x1   Medkits x0   Shields x1", 15, Color(0.95, 0.95, 0.9))
	_attachment_label = _make_label("Attachments: none", 12, Color(0.9, 0.86, 0.6))
	var keys_hint := _make_label("H heal | G shield | V melee | Tab bag | M map | Esc pause", 12, Color(0.76, 0.84, 0.94))
	items_box.add_child(_items_label)
	items_box.add_child(_attachment_label)
	items_box.add_child(keys_hint)
	items_panel.add_child(items_box)
	_root.add_child(items_panel)
	items_panel.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT, Control.PRESET_MODE_MINSIZE, 20)
	items_panel.grow_horizontal = Control.GROW_DIRECTION_END
	items_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	# Interaction prompt
	_prompt_panel = _make_panel(Color(0.07, 0.09, 0.17, 0.86), Color(1.0, 0.86, 0.4, 0.8), 10)
	_prompt_label = _make_label("", 18, Color(1.0, 0.95, 0.75), true)
	_prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_prompt_panel.add_child(_prompt_label)
	_prompt_panel.custom_minimum_size = Vector2(380, 0)
	_prompt_panel.visible = false
	_root.add_child(_prompt_panel)
	_prompt_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE, 96)
	_prompt_panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_prompt_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	# Message toast
	_message_label = _make_label("", 24, Color(1, 1, 1), true)
	_message_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_message_label.modulate.a = 0.0
	_root.add_child(_message_label)
	_message_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE, 150)
	_message_label.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_message_label.grow_vertical = Control.GROW_DIRECTION_BEGIN
	# Kill feed
	_feed_label = _make_label("", 14, Color(1.0, 0.95, 0.85), true)
	_feed_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_root.add_child(_feed_label)
	_feed_label.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT, Control.PRESET_MODE_MINSIZE, 20)
	_feed_label.position = Vector2(22, 148)


	_fps_label = _make_label("", 12, Color(0.85, 0.95, 0.85), true)
	_fps_label.visible = false
	_root.add_child(_fps_label)
	_fps_label.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT, Control.PRESET_MODE_MINSIZE, 14)
	_fps_label.position = Vector2(14, -44)

	# Online lobby card: room, role and synced roster.
	_online_panel = _make_panel(Color(0.05, 0.08, 0.16, 0.84), Color(0.45, 0.92, 1.0, 0.6), 10)
	var online_box := VBoxContainer.new()
	online_box.add_theme_constant_override("separation", 2)
	online_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	online_box.add_child(_make_label("ONLINE LOBBY", 11, Color(0.62, 0.9, 1.0)))
	_online_label = _make_label("", 13, Color(0.95, 0.98, 1.0))
	online_box.add_child(_online_label)
	_online_roster_label = _make_label("", 12, Color(0.86, 0.93, 1.0))
	online_box.add_child(_online_roster_label)
	_online_panel.add_child(online_box)
	_online_panel.visible = false
	_root.add_child(_online_panel)
	_online_panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT, Control.PRESET_MODE_MINSIZE, 20)
	_online_panel.position = Vector2(20, 158)
	_online_panel.grow_horizontal = Control.GROW_DIRECTION_END
	_online_panel.grow_vertical = Control.GROW_DIRECTION_END


func _build_inventory() -> void:
	_inventory_panel = _make_panel(Color(0.07, 0.09, 0.17, 0.94), Color(0.6, 0.8, 1.0, 0.6), 20)
	_inventory_label = _make_label("", 17, Color(0.94, 0.96, 1.0))
	_inventory_label.vertical_alignment = VERTICAL_ALIGNMENT_TOP
	_inventory_panel.add_child(_inventory_label)
	_inventory_panel.custom_minimum_size = Vector2(440, 300)
	_inventory_panel.visible = false
	_root.add_child(_inventory_panel)
	_inventory_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER, Control.PRESET_MODE_MINSIZE, 0)
	_inventory_panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_inventory_panel.grow_vertical = Control.GROW_DIRECTION_BOTH


func _make_modal_layer() -> Array:
	var layer := Control.new()
	layer.mouse_filter = Control.MOUSE_FILTER_STOP
	layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.visible = false
	_root.add_child(layer)
	var dim := ColorRect.new()
	dim.color = Color(0.03, 0.05, 0.11, 0.72)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(dim)
	var center := CenterContainer.new()
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(center)
	var panel := _make_panel(Color(0.09, 0.11, 0.21, 0.97), Color(1.0, 0.82, 0.35, 0.55), 26)
	panel.mouse_filter = Control.MOUSE_FILTER_STOP
	center.add_child(panel)
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(760, 560)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	panel.add_child(scroll)
	var box := VBoxContainer.new()
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation", 12)
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	scroll.add_child(box)
	return [layer, box]


func _build_briefing() -> void:
	var built := _make_modal_layer()
	_briefing = built[0]
	var box: VBoxContainer = built[1]
	var title := _make_label("STORMCREST ROYALE", 42, Color(1.0, 0.86, 0.35), true)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)
	var sub := _make_label("Drop onto Crestfall Island. Loot up. Outlast the storm.", 17, Color(0.85, 0.92, 1.0))
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(sub)
	var controls := _make_label(
		"WASD move | Mouse look | Left click fire | Right click + wheel aim/zoom | 1-6 weapons | Q swap | V melee\n" +
		"R reload | E pick up | H heal | G shield | Shift sprint | Ctrl/C crouch+slide | Space jump/vault | Tab bag | M map\n" +
		"F3 FPS | Esc pause    Gamepad: sticks move/look, RT fire, LT aim, A jump, X reload, Y pick up, B swap, D-pad actions, Start pause",
		13, Color(0.95, 0.96, 1.0))
	controls.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(controls)
	var note := _make_label("Click Drop In to lock the mouse. Press Esc any time to pause\nand get your mouse pointer back. On a phone, tap Drop In and touch controls appear. A gamepad works too.", 14, Color(0.78, 0.86, 0.98))
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(note)
	var button_box := HBoxContainer.new()
	button_box.alignment = BoxContainer.ALIGNMENT_CENTER
	_drop_button = _make_button("Drop In", Color(1.0, 0.82, 0.32))
	_drop_button.pressed.connect(_on_drop_in)
	button_box.add_child(_drop_button)
	box.add_child(button_box)


func _build_pause() -> void:
	var built := _make_modal_layer()
	_pause = built[0]
	var box: VBoxContainer = built[1]
	var title := _make_label("Paused", 38, Color(1.0, 0.86, 0.35), true)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)
	var info := _make_label("The storm is waiting. Your mouse is free to move.\nResume to capture it again.", 15, Color(0.82, 0.9, 1.0))
	info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(info)
	var buttons := VBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 10)
	_resume_button = _make_button("Resume", Color(0.32, 0.88, 0.55))
	_resume_button.pressed.connect(_on_resume)
	_pause_restart_button = _make_button("Restart Match", Color(0.97, 0.75, 0.3))
	_pause_restart_button.pressed.connect(_on_restart)
	_pause_menu_button = _make_button("Main Menu", Color(0.55, 0.72, 0.98))
	_pause_menu_button.pressed.connect(_on_menu)
	buttons.add_child(_resume_button)
	buttons.add_child(_pause_restart_button)
	buttons.add_child(_pause_menu_button)
	box.add_child(buttons)
	var settings_title := _make_label("Settings", 17, Color(1.0, 0.9, 0.62))
	settings_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(settings_title)
	box.add_child(_make_pause_slider("Mouse sensitivity", 0.3, 2.5, 0.05, Settings.sensitivity, "sens"))
	box.add_child(_make_pause_slider("Aim sensitivity", 0.2, 1.5, 0.05, Settings.aim_sensitivity, "aim"))
	box.add_child(_make_pause_slider("Field of view", 60.0, 110.0, 1.0, Settings.fov, "fov"))
	box.add_child(_make_pause_slider("Master volume", 0.0, 1.0, 0.05, Settings.master_volume, "volume"))
	box.add_child(_make_pause_slider("Render scale", 0.5, 1.0, 0.05, Settings.render_scale, "scale"))
	box.add_child(_make_pause_slider("Touch look", 0.3, 2.0, 0.05, Settings.touch_sensitivity, "touch"))
	box.add_child(_make_pause_slider("Stick dead zone", 0.05, 0.5, 0.01, Settings.stick_deadzone, "deadzone"))
	box.add_child(_make_pause_slider("Crosshair size", 0.7, 1.6, 0.05, Settings.crosshair_size, "crosshair"))
	var opt_row := HBoxContainer.new()
	opt_row.alignment = BoxContainer.ALIGNMENT_CENTER
	opt_row.add_theme_constant_override("separation", 14)
	var invert_check := CheckButton.new()
	invert_check.text = "Invert Y"
	invert_check.button_pressed = Settings.invert_y
	invert_check.toggled.connect(_on_pause_invert_toggled)
	opt_row.add_child(invert_check)
	var toggle_check := CheckButton.new()
	toggle_check.text = "Toggle aim"
	toggle_check.button_pressed = Settings.toggle_aim
	toggle_check.toggled.connect(_on_pause_toggle_aim_toggled)
	opt_row.add_child(toggle_check)
	box.add_child(opt_row)
	var diff_row := HBoxContainer.new()
	diff_row.alignment = BoxContainer.ALIGNMENT_CENTER
	diff_row.add_theme_constant_override("separation", 10)
	var diff_name := _make_label("AI difficulty", 13, Color(0.86, 0.92, 1.0))
	diff_name.custom_minimum_size = Vector2(150, 0)
	diff_row.add_child(diff_name)
	var diff_opt := OptionButton.new()
	diff_opt.add_item("Easy")
	diff_opt.add_item("Normal")
	diff_opt.add_item("Hard")
	diff_opt.selected = maxi(0, ["easy", "normal", "hard"].find(Settings.ai_difficulty))
	diff_opt.custom_minimum_size = Vector2(130, 30)
	diff_opt.item_selected.connect(_on_pause_difficulty)
	diff_row.add_child(diff_opt)
	box.add_child(diff_row)
	_difficulty_desc = _make_label(Settings.difficulty_label(), 12, Color(0.82, 0.9, 1.0))
	_difficulty_desc.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_difficulty_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_difficulty_desc.custom_minimum_size = Vector2(620, 0)
	box.add_child(_difficulty_desc)
	var access_row := HBoxContainer.new()
	access_row.alignment = BoxContainer.ALIGNMENT_CENTER
	access_row.add_theme_constant_override("separation", 14)
	var assist_check := CheckButton.new()
	assist_check.text = "Aim assist"
	assist_check.button_pressed = Settings.aim_assist
	assist_check.toggled.connect(_on_pause_aim_assist_toggled)
	access_row.add_child(assist_check)
	var shake_check := CheckButton.new()
	shake_check.text = "Screen shake"
	shake_check.button_pressed = Settings.screen_shake
	shake_check.toggled.connect(_on_pause_screen_shake_toggled)
	access_row.add_child(shake_check)
	var motion_check := CheckButton.new()
	motion_check.text = "Reduced motion"
	motion_check.button_pressed = Settings.reduced_motion
	motion_check.toggled.connect(_on_pause_reduced_motion_toggled)
	access_row.add_child(motion_check)
	box.add_child(access_row)
	box.add_child(_make_pause_slider("Touch HUD size", 0.85, 1.15, 0.05, Settings.hud_scale, "hud"))
	var touch_opts := HBoxContainer.new()
	touch_opts.alignment = BoxContainer.ALIGNMENT_CENTER
	touch_opts.add_theme_constant_override("separation", 14)
	var left_check := CheckButton.new()
	left_check.text = "Left-handed touch"
	left_check.button_pressed = Settings.left_handed
	left_check.toggled.connect(_on_pause_left_handed_toggled)
	touch_opts.add_child(left_check)
	var compact_check := CheckButton.new()
	compact_check.text = "Compact HUD"
	compact_check.button_pressed = Settings.compact_hud
	compact_check.toggled.connect(_on_pause_compact_hud_toggled)
	touch_opts.add_child(compact_check)
	box.add_child(touch_opts)
	var palette_row := HBoxContainer.new()
	palette_row.alignment = BoxContainer.ALIGNMENT_CENTER
	palette_row.add_theme_constant_override("separation", 10)
	palette_row.add_child(_make_label("Reticle palette", 13, Color(0.86, 0.92, 1.0)))
	var palette_opt := OptionButton.new()
	for pname in Settings.RETICLE_PALETTE_NAMES:
		palette_opt.add_item(pname)
	palette_opt.selected = maxi(0, Settings.RETICLE_PALETTES.find(Settings.reticle_palette))
	for pi in Settings.RETICLE_PALETTES.size():
		palette_opt.set_item_disabled(pi, not Settings.is_palette_unlocked(Settings.RETICLE_PALETTES[pi]))
	palette_opt.custom_minimum_size = Vector2(190, 30)
	palette_opt.item_selected.connect(_on_pause_palette_selected)
	palette_row.add_child(palette_opt)
	box.add_child(palette_row)
	var keys_kb := _make_label("Keyboard: WASD move | mouse look | click fire | right click aim | 1-6 weapons | Q swap | V melee | R reload | E pickup | H heal | G shield | Shift sprint | Ctrl / C slide | Space jump | Tab bag | M map | Esc pause", 12, Color(0.74, 0.82, 0.94))
	keys_kb.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(keys_kb)
	var keys_pad := _make_label("Controller: left stick move | right stick look | RT fire | LT aim | A jump | X reload | Y pickup | B swap | L3 melee | D-pad up heal | down shield | left slide | right map | Start pause", 12, Color(0.74, 0.82, 0.94))
	keys_pad.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(keys_pad)
	var keys_menu := _make_label("Menus: D-pad or left stick moves focus | A / Enter selects | B / Esc goes back", 12, Color(1.0, 0.9, 0.62))
	keys_menu.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(keys_menu)
	_ensure_focusable(box)



func _make_pause_slider(text: String, minv: float, maxv: float, step: float, value: float, key: String) -> HBoxContainer:
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 10)
	var name_label := _make_label(text, 13, Color(0.86, 0.92, 1.0))
	name_label.custom_minimum_size = Vector2(150, 0)
	row.add_child(name_label)
	var slider := HSlider.new()
	slider.min_value = minv
	slider.max_value = maxv
	slider.step = step
	slider.value = value
	slider.custom_minimum_size = Vector2(180, 26)
	row.add_child(slider)
	var val_label := _make_label("", 13, Color(1.0, 0.95, 0.8))
	val_label.custom_minimum_size = Vector2(60, 0)
	row.add_child(val_label)
	_pause_labels[key] = val_label
	_update_pause_label(key, value)
	slider.value_changed.connect(func(v: float): _on_pause_slider(key, v))
	return row


func _update_pause_label(key: String, value: float) -> void:
	if not _pause_labels.has(key):
		return
	var label: Label = _pause_labels[key]
	match key:
		"volume":
			label.text = "%d%%" % int(round(value * 100.0))
		"scale":
			label.text = "%d%%" % int(round(value * 100.0))
		"fov":
			label.text = "%d deg" % int(round(value))
		"hud":
			label.text = "%d%%" % int(round(value * 100.0))
		_:
			label.text = "%.2f" % value


func _on_pause_slider(key: String, value: float) -> void:
	match key:
		"sens":
			Settings.sensitivity = value
		"aim":
			Settings.aim_sensitivity = value
		"volume":
			Settings.master_volume = value
		"scale":
			Settings.render_scale = value
		"fov":
			Settings.fov = value
		"touch":
			Settings.touch_sensitivity = value
		"deadzone":
			Settings.stick_deadzone = value
		"crosshair":
			Settings.crosshair_size = value
		"hud":
			Settings.hud_scale = value
			if touch_controls:
				touch_controls.queue_redraw()
	_update_pause_label(key, value)
	Settings.save_settings()
	Settings.apply()
	_apply_game_quality()


func _apply_game_quality() -> void:
	if game:
		if game.has_method("apply_quality"):
			game.apply_quality()
		elif game.world and game.world.has_method("refresh_quality"):
			game.world.refresh_quality()


func _on_pause_invert_toggled(enabled: bool) -> void:
	Settings.invert_y = enabled
	Settings.save_settings()


func _on_pause_toggle_aim_toggled(enabled: bool) -> void:
	Settings.toggle_aim = enabled
	Settings.save_settings()


func _on_pause_aim_assist_toggled(enabled: bool) -> void:
	Settings.aim_assist = enabled
	Settings.save_settings()


func _on_pause_screen_shake_toggled(enabled: bool) -> void:
	Settings.screen_shake = enabled
	Settings.save_settings()


func _on_pause_reduced_motion_toggled(enabled: bool) -> void:
	Settings.reduced_motion = enabled
	Settings.save_settings()


func _on_pause_left_handed_toggled(enabled: bool) -> void:
	Settings.left_handed = enabled
	Settings.save_settings()
	if touch_controls:
		touch_controls.queue_redraw()


func _on_pause_compact_hud_toggled(enabled: bool) -> void:
	Settings.compact_hud = enabled
	Settings.save_settings()
	if touch_controls:
		touch_controls.queue_redraw()


func _on_pause_palette_selected(index: int) -> void:
	if index < 0 or index >= Settings.RETICLE_PALETTES.size():
		return
	var palette: String = Settings.RETICLE_PALETTES[index]
	if not Settings.is_palette_unlocked(palette):
		return
	Settings.reticle_palette = palette
	Settings.save_settings()


func _on_pause_difficulty(index: int) -> void:
	Settings.ai_difficulty = ["easy", "normal", "hard"][clampi(index, 0, 2)]
	Settings.save_settings()
	if _difficulty_desc:
		_difficulty_desc.text = Settings.difficulty_label()
	if game:
		for e in game.enemies:
			if is_instance_valid(e):
				var diff: Dictionary = Settings.get_difficulty_scale()
				e.damage_scale = 0.32 * float(diff["damage"])
				e.fire_rate_scale = 0.55 * float(diff["fire_rate"])
				e.accuracy_scale = float(diff["accuracy"])
				e.speed_scale = float(diff["speed"])
				e.reaction_scale = float(diff.get("reaction", 1.0))
				e.engage_scale = float(diff.get("engage", 1.0))
				e.squad_scale = float(diff.get("squad", 0.75))
				e.pressure_scale = float(diff.get("pressure", 1.0))
				if e.nav_agent:
					e.nav_agent.max_speed = float(e.stats["speed"]) * e.speed_scale


func _build_result() -> void:
	var built := _make_modal_layer()
	_result = built[0]
	var box: VBoxContainer = built[1]
	_result_title = _make_label("VICTORY ROYALE!", 42, Color(1.0, 0.86, 0.35), true)
	_result_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(_result_title)
	_result_stats = _make_label("", 18, Color(0.94, 0.96, 1.0))
	_result_stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(_result_stats)
	var buttons := HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 14)
	_again_button = _make_button("Play Again", Color(0.32, 0.88, 0.55))
	_again_button.pressed.connect(_on_restart)
	_result_menu_button = _make_button("Main Menu", Color(0.55, 0.72, 0.98))
	_result_menu_button.pressed.connect(_on_menu)
	buttons.add_child(_again_button)
	buttons.add_child(_result_menu_button)
	box.add_child(buttons)


func toggle_map() -> void:
	if game == null or map_overlay == null:
		return
	if game.state != "playing":
		return
	map_overlay.toggle()
	Sound.play("click", -14.0, 1.1)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey:
		var key := event as InputEventKey
		if key.pressed and not key.echo:
			if key.physical_keycode == Settings.get_key("map") and game != null and game.state == "playing":
				toggle_map()
				get_viewport().set_input_as_handled()
				return
			if key.physical_keycode == KEY_ESCAPE and map_overlay != null and map_overlay.open:
				map_overlay.close()
				get_viewport().set_input_as_handled()
				return
			if key.physical_keycode == KEY_ESCAPE and game != null:
				if game.state == "playing" or game.state == "paused":
					game.toggle_pause()
			elif key.physical_keycode == KEY_F3:
				_fps_visible = not _fps_visible
				_fps_label.visible = _fps_visible
	elif event is InputEventJoypadButton:
		var jb := event as InputEventJoypadButton
		if not jb.pressed:
			return
		if jb.button_index == JOY_BUTTON_BACK and game != null and game.state == "playing":
			toggle_map()
			get_viewport().set_input_as_handled()
			return
		if jb.button_index == JOY_BUTTON_DPAD_RIGHT and game != null and game.state == "playing":
			toggle_map()
			get_viewport().set_input_as_handled()
			return
		if jb.button_index == JOY_BUTTON_START and game != null and game.state == "playing":
			game.toggle_pause()
			get_viewport().set_input_as_handled()
			return
		if _pause != null and _pause.visible:
			if jb.button_index == JOY_BUTTON_B or jb.button_index == JOY_BUTTON_START:
				if game:
					game.resume_game()
				get_viewport().set_input_as_handled()
				return
			if jb.button_index == JOY_BUTTON_DPAD_UP or jb.button_index == JOY_BUTTON_DPAD_LEFT:
				_joy_focus_step(-1)
				get_viewport().set_input_as_handled()
				return
			if jb.button_index == JOY_BUTTON_DPAD_DOWN or jb.button_index == JOY_BUTTON_DPAD_RIGHT:
				_joy_focus_step(1)
				get_viewport().set_input_as_handled()
				return
			if jb.button_index == JOY_BUTTON_A:
				_joy_activate_focus()
				get_viewport().set_input_as_handled()
				return
		elif (_result != null and _result.visible) or (_briefing != null and _briefing.visible):
			if jb.button_index == JOY_BUTTON_DPAD_UP or jb.button_index == JOY_BUTTON_DPAD_LEFT:
				_joy_focus_step(-1)
				get_viewport().set_input_as_handled()
				return
			if jb.button_index == JOY_BUTTON_DPAD_DOWN or jb.button_index == JOY_BUTTON_DPAD_RIGHT:
				_joy_focus_step(1)
				get_viewport().set_input_as_handled()
				return
			if jb.button_index == JOY_BUTTON_A:
				_joy_activate_focus()
				get_viewport().set_input_as_handled()
				return
	elif event is InputEventJoypadMotion:
		var jm := event as InputEventJoypadMotion
		if _joy_focus_cooldown <= 0.0 and absf(jm.axis_value) > 0.65 and (jm.axis == JOY_AXIS_LEFT_Y or jm.axis == JOY_AXIS_LEFT_X) and _active_menu() != null:
			_joy_focus_cooldown = 0.22
			_joy_focus_step(-1 if jm.axis_value < 0.0 else 1)
			get_viewport().set_input_as_handled()


func _on_drop_in() -> void:
	Sound.play("click")
	if game:
		game.start_match()


func _on_resume() -> void:
	Sound.play("click")
	if game:
		game.resume_game()


func _on_restart() -> void:
	Sound.play("click")
	if game == null:
		return
	if Lobby != null and Lobby.connected and Lobby.in_match:
		if game.state == "paused":
			game.resume_game()
			return
		if Lobby.is_host:
			Lobby.reset_lobby()
		game.return_to_lobby()
		return
	game.restart_match()


func _on_menu() -> void:
	Sound.play("click")
	if game == null:
		return
	if Lobby != null and Lobby.connected:
		Lobby.leave_room()
	game.go_to_menu()


func _on_hit_marker() -> void:
	overlay.hit_headshot = bool(player.last_hit_headshot)
	overlay.hit_timer = 0.24 if overlay.hit_headshot else 0.18


func _on_damaged() -> void:
	overlay.damage_flash = 1.0


func show_message(text: String, color: Color = Color.WHITE) -> void:
	_message_label.text = text
	_message_label.add_theme_color_override("font_color", color)
	_message_timer = 2.4
	_message_label.modulate.a = 1.0


func add_kill_feed(text: String) -> void:
	_feed.append({"text": text, "timer": 5.0})
	while _feed.size() > 4:
		_feed.pop_front()


func show_briefing() -> void:
	if map_overlay:
		map_overlay.close()
	_briefing.visible = true
	if _drop_button:
		_drop_button.call_deferred("grab_focus")
	_pause.visible = false
	_result.visible = false
	_inventory_open = false
	_inventory_panel.visible = false
	if _prompt_panel:
		_prompt_panel.visible = false


func hide_briefing() -> void:
	_briefing.visible = false
	if player:
		_coach_start = player.global_position
	_coach_step = 0
	_coach_timer = 0.0
	get_viewport().gui_release_focus()


func show_pause() -> void:
	if map_overlay:
		map_overlay.close()
	_pause.visible = true
	var online: bool = Lobby != null and Lobby.connected and Lobby.in_match
	if _pause_restart_button:
		_pause_restart_button.visible = not online
	if _pause_menu_button:
		_pause_menu_button.text = "Leave Room" if online else "Main Menu"
	if _resume_button:
		_resume_button.call_deferred("grab_focus")
	_inventory_open = false
	_inventory_panel.visible = false


func hide_pause() -> void:
	_pause.visible = false
	get_viewport().gui_release_focus()


func show_result(victory: bool, stats: Dictionary) -> void:
	if map_overlay:
		map_overlay.close()
	_briefing.visible = false
	_pause.visible = false
	_inventory_open = false
	_inventory_panel.visible = false
	_prompt_panel.visible = false
	if victory:
		_result_title.text = "VICTORY ROYALE!"
		_result_title.add_theme_color_override("font_color", Color(1.0, 0.86, 0.35))
	else:
		_result_title.text = "ELIMINATED"
		_result_title.add_theme_color_override("font_color", Color(1.0, 0.45, 0.4))
	var secs := int(stats.get("time", 0.0))
	var time_text := "%d:%02d" % [secs / 60, secs % 60]
	_result_stats.text = "Placement: #%d of %d\nEliminations: %d\nDamage dealt: %d\nSurvival time: %s\nAccuracy: %d%%\nLoot collected: %d" % [
		int(stats.get("placement", 1)), int(stats.get("total_players", 31)),
		int(stats.get("kills", 0)), int(stats.get("damage", 0.0)), time_text,
		int(stats.get("accuracy", 0.0)), int(stats.get("loot", 0)),
	]
	if bool(stats.get("champion_unlocked", false)):
		_result_stats.text += "\nNew character unlocked: Champion"
	var prof: Dictionary = stats.get("profile", {})
	var extra_lines: Array[String] = []
	var medals: Array = prof.get("medals", [])
	if not medals.is_empty():
		extra_lines.append("Medals: " + _join_text(medals))
	var completed: Array = prof.get("challenges_completed", [])
	if not completed.is_empty():
		extra_lines.append("Daily contracts: " + _join_text(completed))
	var new_skins: Array = prof.get("weapon_skins_unlocked", [])
	if not new_skins.is_empty():
		extra_lines.append("Weapon skins unlocked: " + _join_text(new_skins))
	if not prof.is_empty():
		var level_up := "  (LEVEL UP!)" if bool(prof.get("level_up", false)) else ""
		extra_lines.append("+%d XP  |  Level %d %s%s" % [int(prof.get("xp_gained", 0)), int(prof.get("level", 1)), str(prof.get("title", "Rookie")), level_up])
	var online: bool = Lobby != null and Lobby.connected and Lobby.in_match
	if Lobby != null and Lobby.connected:
		if Lobby.p2p_role != "":
			extra_lines.append("Direct P2P match  |  Return to Lobby for standings and rematch")
		else:
			extra_lines.append("Classroom room %s  |  Return to Lobby for standings and rematch" % Lobby.room_code)
	if int(stats.get("seed", 0)) != 0:
		extra_lines.append("Seed: %d   Rivals: %d" % [int(stats.get("seed", 0)), maxi(0, int(stats.get("total_players", 1)) - 1)])
	if not extra_lines.is_empty():
		_result_stats.text += "\n" + "\n".join(extra_lines)
	if _again_button:
		if online:
			_again_button.text = "Return to Lobby (host)" if Lobby.is_host else "Back to Lobby"
		else:
			_again_button.text = "Play Again"
	if _result_menu_button:
		_result_menu_button.text = "Leave Room" if online else "Main Menu"
	_result.visible = true
	if _again_button:
		_again_button.call_deferred("grab_focus")


func _join_text(items: Array) -> String:
	var parts: Array[String] = []
	for item in items:
		parts.append(str(item))
	return ", ".join(PackedStringArray(parts))


func toggle_inventory() -> void:
	_inventory_open = not _inventory_open
	_inventory_panel.visible = _inventory_open
	if _inventory_open:
		_update_inventory_text()


func _update_inventory_text() -> void:
	if player == null:
		return
	var lines: Array[String] = []
	lines.append("RANGER BACKPACK (3 weapons)")
	lines.append("")
	for i in 3:
		if i < player.slots.size():
			var w: Dictionary = player.slots[i]
			var mark := ">" if i == player.current_slot else " "
			lines.append("%s %d. %s   [%d / %d]" % [mark, i + 1, Weapons.display_name(str(w["id"]), int(w["rarity"])), int(w["mag"]), int(player.ammo_pool.get(str(Weapons.get_def(str(w["id"]))["ammo"]), 0))])
		else:
			lines.append("  %d. (empty slot)" % (i + 1))
	lines.append("")
	lines.append("Ammo: Light %d | Medium %d | Shells %d | Heavy %d" % [
		int(player.ammo_pool.get("light", 0)), int(player.ammo_pool.get("medium", 0)),
		int(player.ammo_pool.get("shells", 0)), int(player.ammo_pool.get("heavy", 0)),
	])
	lines.append("Healing: Bandages x%d | Medkits x%d | Shields x%d" % [player.bandages, player.medkits, player.shield_items])
	var owned_att: Array[String] = []
	for pair in [["extended_mag", player.has_extended_mag], ["grip", player.has_grip], ["laser", player.has_laser], ["muzzle_brake", player.has_muzzle_brake], ["speed_loader", player.has_speed_loader]]:
		if bool(pair[1]):
			owned_att.append("%s (%s)" % [Weapons.attachment_name(str(pair[0])), Weapons.attachment_desc(str(pair[0]))])
	lines.append("Attachments: " + (" | ".join(PackedStringArray(owned_att)) if not owned_att.is_empty() else "none yet"))
	lines.append("")
	lines.append("Tab closes this bag")
	_inventory_label.text = "\n".join(lines)


func _process_coach(delta: float) -> void:
	if game == null or player == null or not is_instance_valid(player):
		return
	if Settings.coach_seen or game.state != "playing" or not player.alive:
		_coach_label.visible = false
		return
	_coach_timer += delta
	var text := ""
	match _coach_step:
		0:
			text = "MOVE: WASD / left stick    LOOK: mouse / right stick"
			if player.global_position.distance_to(_coach_start) > 1.4 or _coach_timer > 8.0:
				_coach_step = 1
				_coach_timer = 0.0
		1:
			text = "AIM with the crosshair, FIRE with left click / trigger, RELOAD with R"
			if player.shots_fired > 0 or _coach_timer > 8.0:
				_coach_step = 2
				_coach_timer = 0.0
		2:
			text = "LOOT: press E (ammo is automatic)   |   M: map   |   Tab: backpack"
			if player.loot_collected > 0 or _coach_timer > 9.0:
				_coach_step = 3
				Settings.coach_seen = true
				Settings.save_settings()
		_:
			text = ""
	_coach_label.text = text
	_coach_label.visible = text != ""


func _process(delta: float) -> void:
	_joy_focus_cooldown = maxf(0.0, _joy_focus_cooldown - delta)
	if _message_timer > 0.0:
		_message_timer -= delta
	_message_label.modulate.a = clampf(_message_timer / 0.45, 0.0, 1.0)
	if _fps_visible and _fps_label:
		var draws := int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
		_fps_label.text = "FPS %d  |  render %d%%  |  draws %d" % [int(Engine.get_frames_per_second()), int(round(Settings.render_scale * 100.0)), draws]
	if game and game.state == "playing":
		var fps_now := Engine.get_frames_per_second()
		if DisplayServer.get_name() != "headless" and fps_now > 0.0 and fps_now < 55.0:
			_low_fps_time += delta
			if _low_fps_time > 1.0 and _perf_steps < 4:
				_low_fps_time = 0.0
				_perf_steps += 1
				var new_scale := maxf(0.45, Settings.render_scale - 0.1)
				if new_scale < Settings.render_scale - 0.005:
					Settings.render_scale = new_scale
					Settings.quality = 0
					if Settings.render_scale <= 0.7 and Settings.shadows:
						Settings.shadows = false
					Settings.save_settings()
					Settings.apply()
					_apply_game_quality()
					show_message("Performance mode: render scale %d%% (Esc to change)" % int(round(Settings.render_scale * 100.0)), Color(1.0, 0.82, 0.4))
				elif not _low_fps_noticed:
					_low_fps_noticed = true
					show_message("Running slow? Press Esc and lower Render scale", Color(1.0, 0.82, 0.4))
		else:
			_low_fps_time = maxf(0.0, _low_fps_time - delta * 0.5)
	if not _feed.is_empty():
		var changed := false
		for entry in _feed:
			entry["timer"] = float(entry["timer"]) - delta
		while not _feed.is_empty() and float(_feed[0]["timer"]) <= 0.0:
			_feed.pop_front()
			changed = true
		var lines: Array[String] = []
		for entry in _feed:
			lines.append(str(entry["text"]))
		_feed_label.text = "\n".join(lines)
	if game == null or player == null or not is_instance_valid(player):
		return
	if compass:
		compass.visible = game.state == "playing"
	_process_coach(delta)
	_shield_bar.value = player.shield / 100.0
	_health_bar.value = player.health / 100.0
	_shield_bar.queue_redraw()
	_health_bar.queue_redraw()
	if _shield_value_label:
		_shield_value_label.text = "%d" % int(ceil(player.shield))
	if _health_value_label:
		_health_value_label.text = "%d" % int(ceil(player.health))
	if _health_bar:
		var hp_ratio: float = clampf(player.health / 100.0, 0.0, 1.0)
		if hp_ratio > 0.5:
			_health_bar.fill_color = Color(0.32, 0.9, 0.45)
		elif hp_ratio > 0.25:
			_health_bar.fill_color = Color(1.0, 0.78, 0.3)
		else:
			_health_bar.fill_color = Color(1.0, 0.35, 0.3)
	if _player_name_label:
		var stance := "STANDING"
		if not player.alive:
			stance = "DOWN"
		elif player.sliding:
			stance = "SLIDING"
		elif player.crouching:
			stance = "CROUCH"
		elif player.aiming:
			stance = "AIMING"
		elif player.sprinting:
			stance = "SPRINT"
		_player_name_label.text = "%s  |  %s" % [Settings.get_player_name().to_upper(), stance]
	if storm:
		_storm_label.text = storm.get_status_text()
		_stage_label.text = storm.get_stage_label()
		var outside_now: bool = player.alive and storm.is_outside(player.global_position) and game.state == "playing"
		_storm_warning.visible = outside_now
		if outside_now:
			_storm_warning.modulate.a = 0.65 + 0.35 * sin(float(Time.get_ticks_msec()) * 0.006)
	var alive_count := 1
	if game and game.has_method("get_alive_count"):
		alive_count = game.get_alive_count()
	_alive_label.text = "ALIVE  %d     ELIMS  %d" % [alive_count, player.kills]
	if _online_panel and _online_label:
		if Lobby != null and Lobby.connected:
			_online_panel.visible = game.state == "playing"
			var mode_tag := "DIRECT P2P" if Lobby.p2p_role != "" else "ROOM " + str(Lobby.room_code)
			var role_tag := "HOST" if Lobby.is_host else "GUEST"
			_online_label.text = "%s  |  %s  |  %d players" % [mode_tag, role_tag, Lobby.players.size()]
			_online_label.add_theme_color_override("font_color", Color(0.62, 1.0, 0.86) if Lobby.is_host else Color(0.72, 0.92, 1.0))
			var roster_lines: Array[String] = []
			for entry in Lobby.players:
				var pid := int(entry.get("id", -1))
				var tags: Array[String] = []
				if pid == Lobby.host_id:
					tags.append("host")
				if pid == Lobby.client_id:
					tags.append("you")
				var hp_text := ""
				if Lobby.remote_players.has(pid):
					var rp: Dictionary = Lobby.remote_players[pid]
					hp_text = "  %d%%" % int(round(float(rp.get("health", 100))))
					if rp.has("weapon"):
						var rdef := Weapons.get_def(str(rp["weapon"]))
						hp_text += "  " + str(rdef.get("name", ""))
					if rp.has("kills"):
						hp_text += "  %dE" % int(rp["kills"])
				var suffix := " [" + ", ".join(PackedStringArray(tags)) + "]" if not tags.is_empty() else ""
				roster_lines.append("  " + str(entry.get("name", "Ranger")) + suffix + hp_text)
			_online_roster_label.text = "\n".join(roster_lines)
		else:
			_online_panel.visible = false
	var weapon_def := Weapons.get_def(player.get_current_weapon_id())
	var mode_text := "AUTO" if bool(weapon_def["auto"]) else "SEMI"
	var rarity_idx := 0
	if not player.slots.is_empty():
		rarity_idx = int(player.slots[player.current_slot].get("rarity", 0))
	var rarity_perk := str(Weapons.rarity(rarity_idx).get("perk", ""))
	_weapon_label.text = "%s  [%s]  %s" % [player.get_display_name(), mode_text, rarity_perk]
	_weapon_label.add_theme_color_override("font_color", player.get_weapon_color())
	if _weapon_stats_label:
		var base_dmg: float = float(weapon_def["damage"]) * float(weapon_def["pellets"])
		_weapon_stats_label.text = "DMG %d  |  RPM %d  |  RNG %d m" % [int(round(base_dmg)), int(round(float(weapon_def["fire_rate"]) * 60.0)), int(round(float(weapon_def["range"])))]
	if _weapon_icon:
		_weapon_icon.set_weapon(player.get_current_weapon_id(), player.get_weapon_color())
	_ammo_label.text = player.get_mag_text()
	var mag_now := 0
	if not player.slots.is_empty():
		mag_now = int(player.slots[player.current_slot]["mag"])
	var low_ammo := mag_now <= maxi(1, int(weapon_def["mag"]) / 4)
	_ammo_label.add_theme_color_override("font_color", Color(1.0, 0.34, 0.3) if low_ammo else Color(1, 1, 1))
	if _reload_bar:
		_reload_bar.visible = player.reloading
		_reload_bar.value = player.get_reload_progress() if player.reloading else 0.0
		_reload_bar.queue_redraw()
	if player.reloading:
		_reload_label.text = "RELOADING  %d%%  |  magazine out" % int(player.get_reload_progress() * 100.0)
	elif player.aiming:
		var zoom_mag: float = Settings.fov / maxf(float(player.camera.fov), 1.0)
		_reload_label.text = "ZOOM %.1fx  |  Wheel changes zoom" % zoom_mag
	else:
		_reload_label.text = "R reload | Right click aim | Wheel zoom | M map"
	var slot_parts: Array[String] = []
	for i in player.slots.size():
		var sid := str(player.slots[i]["id"])
		var prefix := ">" if i == player.current_slot else " "
		slot_parts.append("%s%d %s" % [prefix, i + 1, Weapons.get_def(sid)["name"]])
	_slots_label.text = "  ".join(slot_parts)
	for i in _slot_panels.size():
		var chip_panel: PanelContainer = _slot_panels[i]
		var chip_label: Label = _slot_labels[i]
		if i < player.slots.size():
			chip_panel.visible = true
			var slot_id := str(player.slots[i]["id"])
			var active: bool = i == int(player.current_slot)
			chip_label.text = "%d  %s" % [i + 1, str(Weapons.get_def(slot_id)["name"])]
			chip_label.add_theme_color_override("font_color", Color(1.0, 0.9, 0.55) if active else Color(0.76, 0.84, 0.96))
			chip_panel.modulate = Color(1, 1, 1, 1.0) if active else Color(0.82, 0.86, 0.94, 0.72)
		else:
			chip_panel.visible = false
	_items_label.text = "Bandages x%d   Medkits x%d   Shields x%d\nAmmo  L:%d  M:%d  S:%d  H:%d" % [player.bandages, player.medkits, player.shield_items, int(player.ammo_pool.get("light", 0)), int(player.ammo_pool.get("medium", 0)), int(player.ammo_pool.get("shells", 0)), int(player.ammo_pool.get("heavy", 0))]
	if _attachment_label:
		var att_parts: Array[String] = []
		if player.has_extended_mag:
			att_parts.append("EXT MAG")
		if player.has_grip:
			att_parts.append("GRIP")
		if player.has_laser:
			att_parts.append("LASER")
		if player.has_muzzle_brake:
			att_parts.append("BRAKE")
		if player.has_speed_loader:
			att_parts.append("SPEED LOAD")
		_attachment_label.text = "Attachments: " + ("  ".join(PackedStringArray(att_parts)) if not att_parts.is_empty() else "none")
		_attachment_label.add_theme_color_override("font_color", Color(1.0, 0.86, 0.48) if not att_parts.is_empty() else Color(0.6, 0.68, 0.8))
	var prompt := ""
	if game and game.has_method("get_interaction_prompt"):
		prompt = game.get_interaction_prompt()
	if prompt != "":
		_prompt_label.text = "[E]  " + prompt
		_prompt_panel.visible = true
	else:
		_prompt_panel.visible = false
	if _inventory_open:
		_update_inventory_text()

func _ensure_focusable(node: Node) -> void:
	for child in node.get_children():
		if child is BaseButton or child is Slider or child is LineEdit or child is TextEdit:
			if child is Control:
				child.focus_mode = Control.FOCUS_ALL
		_ensure_focusable(child)


func _active_menu() -> Control:
	if _pause and _pause.visible:
		return _pause
	if _result and _result.visible:
		return _result
	if _briefing and _briefing.visible:
		return _briefing
	return null


func _collect_focusables(node: Node, out: Array) -> void:
	for child in node.get_children():
		if child is Control:
			var control := child as Control
			if control.is_visible_in_tree() and control.focus_mode != Control.FOCUS_NONE and not (control is BaseButton and (control as BaseButton).disabled):
				out.append(control)
		_collect_focusables(child, out)


func _joy_focus_step(step: int) -> bool:
	var root_menu := _active_menu()
	if root_menu == null:
		return false
	var items: Array = []
	_collect_focusables(root_menu, items)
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


func _joy_activate_focus() -> bool:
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
