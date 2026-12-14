extends CanvasLayer
# hud.gd - every label and button the player sees over the 3D world.
# It listens to GameManager signals so the numbers always match the shared state.

var world = null

var _root: Control
var _day_label: Label
var _health_label: Label
var _credits_label: Label
var _clock_label: Label
var _rule_label: Label
var _card_label: Label
var _prompt_label: Label
var _msg_label: Label
var _panel: PanelContainer
var _panel_title: Label
var _panel_body: Label
var _panel_btn: Button

var _panel_mode: String = ""
var _day_value: int = 1

const GREEN := Color(0.55, 0.95, 0.65)
const RED := Color(1.0, 0.45, 0.45)
const GOLD := Color(0.95, 0.85, 0.55)
const CREAM := Color(0.94, 0.92, 0.85)


func _ready() -> void:
    _build()
    GameManager.health_changed.connect(_on_health)
    GameManager.credits_changed.connect(_on_credits)
    GameManager.day_changed.connect(_on_day)
    GameManager.rule_changed.connect(_on_rule)
    GameManager.visitor_changed.connect(_on_visitors)
    _on_health(GameManager.base_health)
    _on_credits(GameManager.credits)
    _on_day(GameManager.day)
    if GameManager.rule.size() > 0:
        _on_rule(GameManager.rule)
    _on_visitors(GameManager.visitors_remaining)
    set_prompt("Walk up to the gate. Scan the visitor, then Admit or Deny.")


func _build() -> void:
    _root = Control.new()
    _root.size = Vector2(1152, 648)
    _root.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(_root)

    _day_label = _label("DAY 1 / 10", 24, 14, 460, 34, 26, CREAM)
    _health_label = _label("BASE HEALTH 100", 24, 46, 460, 30, 22, GREEN)
    _credits_label = _label("CREDITS 0", 24, 74, 460, 30, 22, GOLD)

    _clock_label = _label("01:20", 476, 12, 200, 44, 38, Color(0.9, 0.95, 1.0))
    _clock_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

    _rule_label = _label("", 256, 58, 640, 84, 18, CREAM)
    _rule_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    _rule_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

    _card_label = _label("", 828, 120, 300, 220, 18, CREAM)
    _card_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

    _msg_label = _label("", 326, 236, 500, 44, 26, Color(1, 1, 1))
    _msg_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

    _prompt_label = _label("", 256, 458, 640, 64, 18, CREAM)
    _prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    _prompt_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

    _button("Scan temp (E)", 236, 556, 150, "scan_temp")
    _button("Inspect (F)", 392, 556, 150, "inspect")
    _button("Admit (Q)", 548, 556, 150, "admit")
    _button("Deny (X)", 704, 556, 150, "deny")

    _panel = PanelContainer.new()
    _panel.position = Vector2(326, 140)
    _panel.size = Vector2(500, 360)
    _panel.visible = false
    var style := StyleBoxFlat.new()
    style.bg_color = Color(0.09, 0.1, 0.13)
    style.border_color = Color(0.35, 0.38, 0.45)
    style.set_border_width_all(2)
    style.set_corner_radius_all(14)
    style.content_margin_left = 24
    style.content_margin_right = 24
    style.content_margin_top = 20
    style.content_margin_bottom = 20
    _panel.add_theme_stylebox_override("panel", style)
    _root.add_child(_panel)

    var vb := VBoxContainer.new()
    vb.add_theme_constant_override("separation", 14)
    _panel.add_child(vb)

    _panel_title = Label.new()
    _panel_title.add_theme_font_size_override("font_size", 28)
    _panel_title.add_theme_color_override("font_color", CREAM)
    vb.add_child(_panel_title)

    _panel_body = Label.new()
    _panel_body.add_theme_font_size_override("font_size", 19)
    _panel_body.add_theme_color_override("font_color", CREAM)
    _panel_body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    _panel_body.custom_minimum_size = Vector2(440, 180)
    vb.add_child(_panel_body)

    _panel_btn = Button.new()
    _panel_btn.add_theme_font_size_override("font_size", 20)
    _panel_btn.custom_minimum_size = Vector2(0, 48)
    _panel_btn.focus_mode = Control.FOCUS_NONE
    _panel_btn.pressed.connect(_on_panel_button)
    vb.add_child(_panel_btn)


func _label(text: String, x: float, y: float, w: float, h: float, size: int, color: Color) -> Label:
    var label := Label.new()
    label.text = text
    label.position = Vector2(x, y)
    label.size = Vector2(w, h)
    label.add_theme_font_size_override("font_size", size)
    label.add_theme_color_override("font_color", color)
    label.add_theme_constant_override("outline_size", 6)
    label.add_theme_color_override("font_outline_color", Color(0.02, 0.02, 0.03, 0.85))
    _root.add_child(label)
    return label


func _button(text: String, x: float, y: float, w: float, action: String) -> void:
    var button := Button.new()
    button.text = text
    button.position = Vector2(x, y)
    button.size = Vector2(w, 40)
    button.add_theme_font_size_override("font_size", 16)
    button.focus_mode = Control.FOCUS_NONE
    button.pressed.connect(func() -> void: _act(action))
    _root.add_child(button)


func _act(action: String) -> void:
    if world == null:
        return
    match action:
        "scan_temp":
            world.request_scan_temp()
        "inspect":
            world.request_inspect()
        "admit":
            world.request_decision(true)
        "deny":
            world.request_decision(false)


func _on_panel_button() -> void:
    if world == null:
        return
    if _panel_mode == "restart":
        world.request_restart()
    else:
        world.request_next_day()


# Public helpers used by world.gd
func set_prompt(text: String) -> void:
    _prompt_label.text = text


func message(text: String, color: Color) -> void:
    _msg_label.text = text
    _msg_label.add_theme_color_override("font_color", color)


func update_card(stats: Dictionary, temp_known: bool, spots_known: bool) -> void:
    var temp_text: String = ("%d F" % int(round(float(stats.get("temperature", 98.0))))) if temp_known else "?? (press E)"
    var spots_text: String = ("YES" if bool(stats.get("has_spots", false)) else "NO") if spots_known else "?? (press F)"
    var permit_text: String = "YES" if bool(stats.get("has_permit", true)) else "NO"
    _card_label.text = "VISITOR\nDistrict: %d\nPermit: %s\nTemperature: %s\nGreen spots: %s" % [
        int(stats.get("district", 1)), permit_text, temp_text, spots_text
    ]


func clear_card() -> void:
    _card_label.text = ""


func set_clock(seconds: float) -> void:
    var total := int(ceil(seconds))
    _clock_label.text = "%02d:%02d" % [total / 60, total % 60]
    if total <= 15:
        _clock_label.add_theme_color_override("font_color", RED)
    else:
        _clock_label.add_theme_color_override("font_color", Color(0.9, 0.95, 1.0))


func show_day_end(summary: Dictionary) -> void:
    _panel_mode = "next"
    _panel_title.text = "DAY %d COMPLETE" % int(summary.get("day", 1))
    _panel_body.text = "Rent due: %d\nPaid: %d\nShortfall: %d\n\nBase health: %d\nCredits: %d\n\nSpend credits in your head, then start the next day." % [
        int(summary.get("rent", 0)),
        int(summary.get("paid", 0)),
        int(summary.get("shortfall", 0)),
        int(summary.get("health", 0)),
        int(summary.get("credits", 0))
    ]
    _panel_btn.text = "Next day (Space)"
    _panel.visible = true


func show_result(won: bool) -> void:
    _panel_mode = "restart"
    if won:
        _panel_title.text = "YOU SURVIVED 10 DAYS!"
        _panel_body.text = "You kept the base safe through every rule change.\n\nBase health: %d\nCredits: %d" % [GameManager.base_health, GameManager.credits]
    else:
        _panel_title.text = "THE BASE HAS FALLEN"
        _panel_body.text = "Too many mistakes and unpaid rent wore the base down.\n\nYou reached Day %d.\nCredits: %d" % [GameManager.day, GameManager.credits]
    _panel_btn.text = "Play again"
    _panel.visible = true


func hide_panels() -> void:
    _panel.visible = false


func _on_health(value: int) -> void:
    _health_label.text = "BASE HEALTH %d" % value
    _health_label.add_theme_color_override("font_color", GREEN if value > 40 else RED)


func _on_credits(value: int) -> void:
    _credits_label.text = "CREDITS %d" % value


func _on_day(value: int) -> void:
    _day_value = value
    _day_label.text = "DAY %d / 10" % value


func _on_rule(rule: Dictionary) -> void:
    _rule_label.text = "TODAY: " + str(rule.get("text", ""))


func _on_visitors(remaining: int) -> void:
    _day_label.text = "DAY %d / 10   %s   %d left" % [_day_value, "-", remaining]
