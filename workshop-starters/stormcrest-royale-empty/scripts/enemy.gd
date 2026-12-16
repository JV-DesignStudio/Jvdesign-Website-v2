extends CharacterBody3D
## TODO Stage 4: 30 AI rivals with four personalities, a NavigationAgent3D,
## line-of-sight perception, combat, cover, avoidance, retreat and storm states.
## Add body/head hitboxes, character hats and animated limbs when you polish it.
signal died(enemy, killer)
var game
var alive := true
var hp := 100.0
var state := "explore"
var display_name := "Rival"
var stats: Dictionary = {"color": Color.WHITE, "accuracy": 0.3, "view": 50.0}
var weapon := {"id": "pistol", "rarity": 0}

func configure(game_ref, _personality: String, spawn_pos: Vector3, name_text: String, _seed_value: int) -> void:
	game = game_ref
	position = spawn_pos
	display_name = name_text

func take_damage(_amount: float, _source = null, _from_player := false) -> void:
	pass

func take_storm_damage(_amount: float) -> void:
	pass
