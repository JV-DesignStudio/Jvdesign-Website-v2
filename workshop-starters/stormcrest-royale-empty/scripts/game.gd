extends Node3D
## TODO Stage 8: match manager. Build the world, loot, storm, player,
## 30 rivals and HUD. Handle briefing, playing, paused, won and lost states.
const AI_COUNT := 30
var world
var player
var loot_manager
var storm
var hud
var enemies: Array = []
var state := "loading"
var match_time := 0.0
var total_players := 31

func _ready() -> void:
	state = "blank"
	print("Stormcrest Royale starter: build the game stage by stage, then replace this message in game.gd.")

func start_match() -> void:
	pass

func toggle_pause() -> void:
	pass

func resume_game() -> void:
	pass

func restart_match() -> void:
	pass

func go_to_menu() -> void:
	get_tree().change_scene_to_file("res://scenes/main.tscn")

func interact() -> void:
	pass

func toggle_inventory() -> void:
	pass

func get_alive_count() -> int:
	return enemies.size() + 1

func get_interaction_prompt() -> String:
	return ""

func spawn_tracer(_from: Vector3, _to: Vector3, _enemy_shot: bool = false) -> void:
	pass

func on_enemy_died(_enemy, _source) -> void:
	pass

func on_player_died(_source) -> void:
	pass

func get_player_stats() -> Dictionary:
	return {"victory": false, "placement": 1, "total_players": total_players, "kills": 0, "damage": 0.0, "time": match_time, "accuracy": 0.0, "loot": 0}
