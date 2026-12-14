extends Control
# menu.gd - title screen. Play solo, host a LAN game, or join one.

const CREAM := Color(0.94, 0.92, 0.85)
const TEAL := Color(0.44, 0.64, 0.65)
const GOLD := Color(0.79, 0.54, 0.18)

var _ip: LineEdit
var _status: Label
var _busy: bool = false


func _ready() -> void:
    set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    size = Vector2(1152, 648)

    var bg := ColorRect.new()
    bg.color = Color(0.07, 0.08, 0.11)
    bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(bg)

    _text("WHO GOES THERE?", 0, 96, 1152, 70, 52, CREAM, true)
    _text("A 3D checkpoint game you build in Godot", 0, 172, 1152, 36, 22, TEAL, true)

    _text("You are the gatekeeper. Read today's rule, scan each visitor with the\nthermometer and the magnifying glass, then Admit or Deny.\nWrong calls cost base health. Rent is due every night.\nSurvive all 10 days.", 176, 226, 800, 120, 19, CREAM, false)

    _text("Move: WASD / arrows     Scan temp: E     Inspect spots: F\nAdmit: Q     Deny: X     Next day: Space", 0, 364, 1152, 60, 18, Color(0.8, 0.84, 0.9), true)

    var play := Button.new()
    play.text = "PLAY"
    play.position = Vector2(476, 452)
    play.size = Vector2(200, 62)
    play.add_theme_font_size_override("font_size", 28)
    play.add_theme_color_override("font_color", Color(1, 1, 1))
    var style := StyleBoxFlat.new()
    style.bg_color = TEAL
    style.set_corner_radius_all(12)
    play.add_theme_stylebox_override("normal", style)
    play.focus_mode = Control.FOCUS_NONE
    play.pressed.connect(_on_play_solo)
    add_child(play)

    _text("Play together on the same Wi-Fi", 0, 528, 1152, 26, 15, Color(0.72, 0.78, 0.85), true)
    _button("Host co-op", 336, 560, 150, _on_host)
    _button("Join co-op", 496, 560, 150, _on_join)

    _ip = LineEdit.new()
    _ip.position = Vector2(656, 560)
    _ip.size = Vector2(160, 40)
    _ip.text = "127.0.0.1"
    _ip.placeholder_text = "Host IP"
    _ip.add_theme_font_size_override("font_size", 16)
    add_child(_ip)

    _status = Label.new()
    _status.position = Vector2(276, 606)
    _status.size = Vector2(600, 28)
    _status.add_theme_font_size_override("font_size", 15)
    _status.add_theme_color_override("font_color", GOLD)
    _status.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    add_child(_status)

    Net.reset()
    if not Net.join_ok.is_connected(_on_join_ok):
        Net.join_ok.connect(_on_join_ok)
    if not Net.join_failed.is_connected(_on_join_failed):
        Net.join_failed.connect(_on_join_failed)


func _text(text: String, x: float, y: float, w: float, h: float, size: int, color: Color, centered: bool) -> void:
    var label := Label.new()
    label.text = text
    label.position = Vector2(x, y)
    label.size = Vector2(w, h)
    label.add_theme_font_size_override("font_size", size)
    label.add_theme_color_override("font_color", color)
    if centered:
        label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    add_child(label)


func _button(text: String, x: float, y: float, w: float, cb: Callable) -> void:
    var button := Button.new()
    button.text = text
    button.position = Vector2(x, y)
    button.size = Vector2(w, 40)
    button.add_theme_font_size_override("font_size", 16)
    button.focus_mode = Control.FOCUS_NONE
    button.pressed.connect(cb)
    add_child(button)


func _on_play_solo() -> void:
    if _busy:
        return
    Net.reset()
    _go()


func _on_host() -> void:
    if _busy:
        return
    if Net.host():
        _status.text = "Hosting on port %d. Tell friends your local IP." % Net.PORT
        _go()
    else:
        _status.text = Net.last_error


func _on_join() -> void:
    if _busy:
        return
    var address: String = _ip.text.strip_edges()
    if address == "":
        address = "127.0.0.1"
    if Net.join(address):
        _busy = true
        _status.text = "Connecting to %s..." % address
    else:
        _status.text = Net.last_error


func _on_join_ok() -> void:
    _busy = false
    _status.text = "Connected. Loading the checkpoint..."
    _go()


func _on_join_failed(message: String) -> void:
    _busy = false
    _status.text = message
    Net.reset()


func _go() -> void:
    get_viewport().gui_release_focus()
    get_tree().change_scene_to_file("res://scenes/world.tscn")
