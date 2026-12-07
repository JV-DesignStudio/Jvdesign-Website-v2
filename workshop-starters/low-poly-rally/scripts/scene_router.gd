extends CanvasLayer
## scene_router.gd - fade-to-black scene changes.
##
## Autoload named SceneRouter. Replace get_tree().change_scene_to_file(path)
## with SceneRouter.goto(path) for a short, game-like transition.

var _fade: ColorRect
var _busy := false

func _ready() -> void:
	layer = 200
	process_mode = Node.PROCESS_MODE_ALWAYS

	_fade = ColorRect.new()
	_fade.color = Color(0.03, 0.04, 0.06, 1.0)
	_fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_fade.modulate.a = 0.0
	add_child(_fade)

func goto(path: String, duration := 0.18) -> void:
	if _busy or path.is_empty():
		return
	_busy = true
	_fade.mouse_filter = Control.MOUSE_FILTER_STOP

	var fade_out := create_tween()
	fade_out.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	fade_out.tween_property(_fade, "modulate:a", 1.0, duration)
	await fade_out.finished

	get_tree().paused = false
	var err := get_tree().change_scene_to_file(path)
	if err != OK:
		_finish_fade()
		return

	await get_tree().process_frame
	var fade_in := create_tween()
	fade_in.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	fade_in.tween_property(_fade, "modulate:a", 0.0, duration)
	await fade_in.finished
	_finish_fade()

func _finish_fade() -> void:
	_fade.modulate.a = 0.0
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_busy = false
