extends Node3D

@onready var player: CharacterBody3D = $Player
@onready var guard: GateGuard = $Guard
@onready var gate: GateDoor = $Gate
@onready var status: Label = $UI/Status
@onready var message: Label = $UI/Message

var state := "playing"
var committed := false

func _ready() -> void:
    guard.caught_player.connect(_on_caught)

func _process(_delta: float) -> void:
    if state != "playing":
        if Input.is_action_just_pressed("ui_accept"):
            get_tree().reload_current_scene()
        return

    if player.global_position.y < -5.0:
        _on_caught()
        return

    var gate_z: float = gate.global_position.z

    if not committed and player.global_position.z < gate_z + 0.2:
        committed = true
    if committed and player.global_position.z > gate_z + 1.2:
        committed = false

    var open: bool = committed or guard.safe
    gate.set_open(open)

    if open:
        status.text = "Gate OPEN - run through!"
        status.add_theme_color_override("font_color", Color(0.55, 1.0, 0.62))
    else:
        status.text = "Gate LOCKED - wait for the guard to move away"
        status.add_theme_color_override("font_color", Color(1.0, 0.72, 0.45))

    if player.global_position.z < gate_z - 0.7:
        _on_win()

func _on_caught() -> void:
    if state != "playing":
        return
    state = "caught"
    committed = false
    gate.set_open(false)
    player.set_physics_process(false)
    message.text = "Caught! Press Space to try again."
    message.show()

func _on_win() -> void:
    if state != "playing":
        return
    state = "won"
    player.set_physics_process(false)
    message.text = "You got through! Press Space to play again."
    message.show()
