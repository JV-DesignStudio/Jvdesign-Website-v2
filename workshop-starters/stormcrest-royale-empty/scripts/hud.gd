extends CanvasLayer
## TODO Stage 8: health and shield bars, storm timer, minimap, alive count,
## kill feed, briefing, pause menu with settings, backpack and result screen.
## Stage 8 also adds the character name tag, scrolling menus and touch controls.
var game
var player
var storm
var world

func configure(game_ref) -> void:
	game = game_ref
	player = game.player
	storm = game.storm
	world = game.world

func show_briefing() -> void:
	pass

func hide_briefing() -> void:
	pass

func show_pause() -> void:
	pass

func hide_pause() -> void:
	pass

func show_result(_victory: bool, _stats: Dictionary) -> void:
	pass

func add_kill_feed(_text: String) -> void:
	pass

func toggle_inventory() -> void:
	pass
