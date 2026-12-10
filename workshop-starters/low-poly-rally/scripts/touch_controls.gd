extends CanvasLayer
## touch_controls.gd - on-screen driving controls for phones and tablets.
##
## This is an autoload named TouchControls. It only builds itself into the view
## when a touch screen is available, so desktop players keep a clean screen.
## Every button presses and releases the same InputMap actions the keyboard and
## gamepad already use, so the car needs no special touch code.
##
## Left cluster: steer left / right
## Right cluster: accelerate, brake (also reverses at a stop), handbrake, nitro
## Top right: pause, respawn, camera

const HOLD_FONT := 24
const SMALL_FONT := 14

var _root: Control
var _touch_available := false
var _held: Dictionary = {}

func _ready() -> void:
	layer = 0
	process_mode = Node.PROCESS_MODE_ALWAYS
	_touch_available = DisplayServer.is_touchscreen_available()
	# DisplayServer can miss touch support on some browsers, so ask the page.
	if OS.has_feature("web"):
		var points = JavaScriptBridge.eval("navigator.maxTouchPoints || 0")
		if points != null and int(points) > 0:
			_touch_available = true
	_build_ui()
	visible = false

func _input(event: InputEvent) -> void:
	# The first finger tells us this really is a touch device, even if the
	# browser did not report one. From then on the controls stay available.
	if event is InputEventScreenTouch and (event as InputEventScreenTouch).pressed:
		_touch_available = true

func _process(_delta: float) -> void:
	var car := get_tree().get_first_node_in_group("player_car")
	var paused := get_tree().paused
	var finished := false
	if car != null:
		var timer := get_tree().get_first_node_in_group("stage_timer")
		if timer != null:
			# StageTimer.State.FINISHED == 3. Hide over the results panel.
			finished = int(timer.get("state")) == 3
	var show := _touch_available and car != null and not paused and not finished
	if show != visible:
		visible = show
		if not show:
			_release_all()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_WINDOW_FOCUS_OUT:
		_release_all()

func _build_ui() -> void:
	_root = Control.new()
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)

	# Left: steering.
	_pin(_hold_button("steer_left", "<", HOLD_FONT, 96, Color(0.18, 0.34, 0.5, 0.55)), false, true, 28, 40, 96)
	_pin(_hold_button("steer_right", ">", HOLD_FONT, 96, Color(0.18, 0.34, 0.5, 0.55)), false, true, 140, 40, 96)

	# Right: throttle and brake, kept left of the HUD minimap.
	_pin(_hold_button("accelerate", "GAS", 22, 108, Color(0.1, 0.58, 0.3, 0.62)), true, true, 170, 40, 108)
	_pin(_hold_button("brake", "BRAKE", 18, 96, Color(0.68, 0.16, 0.14, 0.62)), true, true, 294, 40, 96)

	# Above the pedals: handbrake and nitro.
	_pin(_hold_button("nitro", "N2O", 20, 96, Color(0.9, 0.53, 0.1, 0.68)), true, true, 170, 164, 96)
	_pin(_hold_button("handbrake", "HB", 20, 96, Color(0.62, 0.5, 0.12, 0.62)), true, true, 294, 164, 96)

	# Top left, below the clock: pause, respawn and camera.
	var pause := _utility_button("II")
	pause.pressed.connect(_open_pause)
	_pin(pause, false, false, 28, 112, 56)
	var respawn := _utility_button("RST")
	respawn.pressed.connect(_respawn)
	_pin(respawn, false, false, 96, 112, 56)
	var camera := _utility_button("CAM")
	camera.pressed.connect(_tap_action.bind("camera_next"))
	_pin(camera, false, false, 164, 112, 56)

func _hold_button(action: String, text: String, font_size: int, size: float, color: Color) -> Button:
	var button := _make_button(text, font_size, size, color)
	button.button_down.connect(_press.bind(action))
	button.button_up.connect(_release.bind(action))
	return button

func _utility_button(text: String) -> Button:
	return _make_button(text, SMALL_FONT, 64, Color(0.12, 0.15, 0.2, 0.62))

func _make_button(text: String, font_size: int, size: float, color: Color) -> Button:
	var button := Button.new()
	button.text = text
	button.focus_mode = Control.FOCUS_NONE
	button.custom_minimum_size = Vector2(size, size)
	button.add_theme_font_size_override("font_size", font_size)
	button.add_theme_color_override("font_color", Color(1, 1, 1, 0.95))
	button.add_theme_stylebox_override("normal", _style(color, 16))
	var pressed_color := color.lightened(0.18)
	pressed_color.a = minf(color.a + 0.2, 0.92)
	button.add_theme_stylebox_override("pressed", _style(pressed_color, 16))
	button.add_theme_stylebox_override("hover", _style(color.lightened(0.08), 16))
	button.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	_root.add_child(button)
	return button

func _style(color: Color, radius: int) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = color
	box.set_corner_radius_all(radius)
	box.border_width_left = 2
	box.border_width_top = 2
	box.border_width_right = 2
	box.border_width_bottom = 2
	box.border_color = Color(1, 1, 1, 0.22)
	return box

## Pin a control to a screen corner so it follows any window size or aspect.
func _pin(control: Control, from_right: bool, from_bottom: bool, x: float, y: float, size: float) -> void:
	control.custom_minimum_size = Vector2(size, size)
	control.size = Vector2(size, size)
	if from_right:
		control.anchor_left = 1.0
		control.anchor_right = 1.0
		control.offset_right = -x
		control.offset_left = -x - size
	else:
		control.anchor_left = 0.0
		control.anchor_right = 0.0
		control.offset_left = x
		control.offset_right = x + size
	if from_bottom:
		control.anchor_top = 1.0
		control.anchor_bottom = 1.0
		control.offset_bottom = -y
		control.offset_top = -y - size
	else:
		control.anchor_top = 0.0
		control.anchor_bottom = 0.0
		control.offset_top = y
		control.offset_bottom = y + size

func _press(action: String) -> void:
	if not InputMap.has_action(action):
		return
	Input.action_press(action, 1.0)
	_held[action] = true

func _release(action: String) -> void:
	if _held.has(action):
		_held.erase(action)
	Input.action_release(action)

func _release_all() -> void:
	for action in _held.keys():
		Input.action_release(action)
	_held.clear()

## Press for a moment so actions that check "just pressed" still fire.
func _tap_action(action: String) -> void:
	if not InputMap.has_action(action):
		return
	Input.action_press(action, 1.0)
	await get_tree().create_timer(0.14, true, false, true).timeout
	Input.action_release(action)

func _open_pause() -> void:
	_release_all()
	var menu := get_node_or_null("/root/OptionsMenu")
	if menu != null and menu.has_method("open"):
		menu.call("open")

func _respawn() -> void:
	_release_all()
	var timer := get_tree().get_first_node_in_group("stage_timer")
	if timer != null and timer.has_method("debug_respawn"):
		timer.call("debug_respawn")
