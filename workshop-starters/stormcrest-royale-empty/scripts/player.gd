extends CharacterBody3D
## TODO Stage 2: first-person movement with WASD, sprint, jump, crouch and mouse look.
## TODO Stage 3: viewmodel, _fire() raycasts, reload, weapon slots and pickups.
## TODO Stage 6: healing, shields and loot interaction.
signal message(text: String, color: Color)
signal hit_marker
signal damaged
signal died(source)
signal weapon_changed
var alive := true
var health := 100.0
var shield := 0.0
var yaw := 0.0
var pitch := 0.0
var aiming := false
var zoom_level := 0
var crouching := false
var slots: Array[Dictionary] = []
var current_slot := 0
var ammo_pool := {}
var bandages := 0
var medkits := 0
var shield_items := 0
var camera: Camera3D
var input_enabled := true

func set_input_enabled(enabled: bool) -> void:
	input_enabled = enabled

func start_reload() -> void:
	pass

func switch_weapon(_index: int) -> void:
	pass

func use_heal() -> void:
	pass

func use_shield() -> void:
	pass

func pickup_loot(_loot) -> void:
	pass

func take_damage(_amount: float, _source = null, _from_weapon := true) -> void:
	pass

func take_storm_damage(_amount: float) -> void:
	pass
