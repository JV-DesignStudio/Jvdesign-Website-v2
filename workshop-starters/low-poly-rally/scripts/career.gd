extends Control
## career.gd - career hub: tiers, events, medals, credits and the garage.
##
## The screen is built in code like the main menu so students can tweak the
## layout without a huge .tscn. Progression (autoload) owns the save data.

const MAIN_MENU := "res://scenes/main_menu.tscn"

var _content: VBoxContainer
var _confirm: ConfirmationDialog

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_build_frame()
	_refresh()

func _build_frame() -> void:
	var bg := ColorRect.new()
	bg.color = Color(0.055, 0.075, 0.1, 1)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)

	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)

	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(800, 0)
	center.add_child(panel)

	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(800, 660)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	panel.add_child(scroll)

	var margin := MarginContainer.new()
	for side in ["margin_left", "margin_right", "margin_top", "margin_bottom"]:
		margin.add_theme_constant_override(side, 22)
	scroll.add_child(margin)

	_content = VBoxContainer.new()
	_content.add_theme_constant_override("separation", 9)
	margin.add_child(_content)

	_confirm = ConfirmationDialog.new()
	_confirm.title = "Reset Career"
	_confirm.dialog_text = "Erase all credits, medals and upgrades?"
	_confirm.confirmed.connect(_on_reset_confirmed)
	add_child(_confirm)

func _refresh() -> void:
	for child in _content.get_children():
		_content.remove_child(child)
		child.queue_free()

	var progression := _progression()
	if progression == null:
		return

	_build_header(progression)
	for tier in CareerCatalog.TIER_NAMES.size():
		_build_tier(progression, tier)
	_build_garage(progression)
	_build_footer()
	_focus_first.call_deferred()

func _focus_first() -> void:
	UIFocus.focus_first_button(self)

func _build_header(progression: Node) -> void:
	var title := Label.new()
	title.text = "CAREER"
	title.add_theme_font_size_override("font_size", 34)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_content.add_child(title)

	var subtitle := Label.new()
	subtitle.text = "Win medals to unlock the next tier. Spend credits in the garage."
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	subtitle.modulate = Color(0.78, 0.84, 0.9)
	_content.add_child(subtitle)

	var credits := Label.new()
	credits.text = "CREDITS  %d" % int(progression.call("get_credits"))
	credits.add_theme_font_size_override("font_size", 20)
	credits.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	credits.modulate = Color(1.0, 0.84, 0.35)
	_content.add_child(credits)
	_content.add_child(HSeparator.new())

func _build_tier(progression: Node, tier: int) -> void:
	var unlocked := bool(progression.call("is_tier_unlocked", tier))
	var medals := int(progression.call("medals_in_tier", tier))

	var header := Label.new()
	header.text = "TIER %d   %s   (%d medals)" % [tier + 1, CareerCatalog.tier_name(tier).to_upper(), medals]
	header.add_theme_font_size_override("font_size", 20)
	if not unlocked:
		header.modulate = Color(0.55, 0.6, 0.65)
	_content.add_child(header)

	if not unlocked:
		var requirement := Label.new()
		requirement.text = "Earn %d medals in %s to unlock this tier." % [
			CareerCatalog.TIER_MEDALS_TO_UNLOCK,
			CareerCatalog.tier_name(tier - 1),
		]
		requirement.add_theme_font_size_override("font_size", 12)
		requirement.modulate = Color(0.75, 0.55, 0.4)
		_content.add_child(requirement)

	for event in CareerCatalog.events_in_tier(tier):
		_build_event_row(progression, event)

	_content.add_child(HSeparator.new())

func _build_event_row(progression: Node, event: Dictionary) -> void:
	var event_id := str(event["id"])
	var unlocked := bool(progression.call("is_event_unlocked", event_id))
	var complete := bool(progression.call("is_completed", event_id))
	var medal := int(progression.call("get_medal", event_id))
	var best := float(progression.call("get_best", event_id))

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	_content.add_child(row)

	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 1)
	row.add_child(info)

	var name_label := Label.new()
	name_label.text = "%s  —  %s" % [str(event["name"]), CareerCatalog.stage_name(event)]
	name_label.add_theme_font_size_override("font_size", 16)
	if not unlocked:
		name_label.modulate = Color(0.5, 0.55, 0.6)
	info.add_child(name_label)

	var detail := Label.new()
	detail.text = CareerCatalog.format_targets(event)
	detail.add_theme_font_size_override("font_size", 11)
	detail.modulate = Color(0.6, 0.68, 0.75)
	info.add_child(detail)

	var medal_label := Label.new()
	medal_label.text = CareerCatalog.medal_name(medal) if complete else "--"
	medal_label.modulate = CareerCatalog.medal_color(medal)
	medal_label.custom_minimum_size = Vector2(72, 0)
	medal_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	row.add_child(medal_label)

	var best_label := Label.new()
	best_label.text = StageCatalog.format_best(best)
	best_label.custom_minimum_size = Vector2(72, 0)
	best_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	best_label.modulate = Color(0.85, 0.9, 0.95)
	row.add_child(best_label)

	var play := Button.new()
	play.text = "Play" if unlocked else "Locked"
	play.custom_minimum_size = Vector2(92, 0)
	play.disabled = not unlocked
	play.pressed.connect(_on_play.bind(event_id))
	row.add_child(play)

func _build_garage(progression: Node) -> void:
	var title := Label.new()
	title.text = "GARAGE"
	title.add_theme_font_size_override("font_size", 22)
	_content.add_child(title)

	var hint := Label.new()
	hint.text = "Permanent upgrades. They apply on top of your Car Setup sliders."
	hint.add_theme_font_size_override("font_size", 12)
	hint.modulate = Color(0.65, 0.72, 0.8)
	_content.add_child(hint)

	for upgrade_id in ["engine", "grip", "turbo"]:
		_build_upgrade_row(progression, upgrade_id)

	_content.add_child(HSeparator.new())

func _build_upgrade_row(progression: Node, upgrade_id: String) -> void:
	var level := int(progression.call("upgrade_level", upgrade_id))
	var max_level := int(progression.call("upgrade_max", upgrade_id))
	var cost := int(progression.call("upgrade_cost", upgrade_id))
	var credits := int(progression.call("get_credits"))

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	_content.add_child(row)

	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 1)
	row.add_child(info)

	var name_label := Label.new()
	name_label.text = "%s   %d / %d" % [str(progression.call("upgrade_name", upgrade_id)), level, max_level]
	name_label.add_theme_font_size_override("font_size", 16)
	info.add_child(name_label)

	var effect := Label.new()
	effect.text = str(progression.call("upgrade_effect_text", upgrade_id))
	effect.add_theme_font_size_override("font_size", 11)
	effect.modulate = Color(0.6, 0.75, 0.85)
	info.add_child(effect)

	var buy := Button.new()
	buy.custom_minimum_size = Vector2(130, 0)
	if cost < 0:
		buy.text = "MAX"
		buy.disabled = true
	else:
		buy.text = "Buy  %d cr" % cost
		buy.disabled = credits < cost
	buy.pressed.connect(_on_buy.bind(upgrade_id))
	row.add_child(buy)

func _build_footer() -> void:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	_content.add_child(row)

	var reset := Button.new()
	reset.text = "Reset Career"
	reset.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	reset.pressed.connect(func() -> void: _confirm.popup_centered())
	row.add_child(reset)

	var menu := Button.new()
	menu.text = "Main Menu"
	menu.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	menu.pressed.connect(_on_main_menu)
	row.add_child(menu)

func _on_play(event_id: String) -> void:
	var progression := _progression()
	if progression == null:
		return
	if not bool(progression.call("is_event_unlocked", event_id)):
		return
	var event := CareerCatalog.get_event(event_id)
	if event.is_empty():
		return
	progression.set("active_event_id", event_id)
	SceneRouter.goto(str(event["stage"]))

func _on_buy(upgrade_id: String) -> void:
	var progression := _progression()
	if progression == null:
		return
	progression.call("buy_upgrade", upgrade_id)
	_refresh()

func _on_reset_confirmed() -> void:
	var progression := _progression()
	if progression != null:
		progression.call("reset_career")
	_refresh()

func _on_main_menu() -> void:
	var progression := _progression()
	if progression != null:
		progression.set("active_event_id", "")
	SceneRouter.goto(MAIN_MENU)

func _progression() -> Node:
	return get_node_or_null("/root/Progression")
