extends SceneTree
## Headless checks for key bindings: defaults, rebinding, reset and the main
## menu key-binding editor.
## Run: godot --headless --path . -s tests/controls.gd

var failures := 0
var checks := 0


func check(name: String, ok: bool, detail: String = "") -> void:
	checks += 1
	if ok:
		print("PASS %s %s" % [name, detail])
	else:
		failures += 1
		print("FAIL %s %s" % [name, detail])


func _wait_frames(n: int) -> void:
	for i in n:
		await process_frame


func _run() -> void:
	var settings = root.get_node("Settings")
	var original: Dictionary = settings.keybinds.duplicate()
	check("default key bindings cover every action",
		settings.get_key("reload") == KEY_R and settings.get_key("interact") == KEY_E and
		settings.get_key("heal") == KEY_H and settings.get_key("shield") == KEY_G and
		settings.get_key("inventory") == KEY_TAB and settings.get_key("map") == KEY_M and
		settings.get_key("jump") == KEY_SPACE and settings.get_key("sprint") == KEY_SHIFT and
		settings.get_key("crouch") == KEY_CTRL and settings.get_key("swap") == KEY_Q)
	settings.set_key("reload", KEY_T)
	check("set_key changes a binding and action_for_key finds it",
		settings.get_key("reload") == KEY_T and settings.action_for_key(KEY_T) == "reload" and
		settings.key_name("reload") != "", settings.key_name("reload"))
	settings.set_key("reload", KEY_R)
	var main = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await _wait_frames(2)
	main._on_settings()
	await _wait_frames(2)
	check("settings menu builds key binding buttons", main._keybind_buttons.size() == settings.DEFAULT_KEYBINDS.size() and main._keybind_buttons.has("heal"))
	main._on_keybind_pressed("heal")
	check("pressing a binding button waits for a key", main._rebind_action == "heal")
	var ev := InputEventKey.new()
	ev.physical_keycode = KEY_J
	ev.pressed = true
	main._input(ev)
	check("the next key press rebinds the action", settings.get_key("heal") == KEY_J and main._rebind_action == "")
	main._on_keybinds_reset()
	check("Reset Keys restores every default", settings.get_key("heal") == KEY_H and settings.get_key("reload") == KEY_R)
	main.queue_free()
	await _wait_frames(2)
	settings.keybinds = original
	settings.save_settings()
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)


func _initialize() -> void:
	call_deferred("_run")
