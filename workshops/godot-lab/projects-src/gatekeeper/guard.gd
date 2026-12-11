extends Node3D
class_name GateGuard

signal caught_player

@export var patrol_distance := 9.0
@export var speed := 0.8
@export var catch_range := 1.2

var start_x := 0.0
var safe := false
var _player: CharacterBody3D = null
var _mat: StandardMaterial3D
var _done := false

func _ready() -> void:
    start_x = position.x
    _player = get_tree().get_first_node_in_group("player") as CharacterBody3D
    _mat = StandardMaterial3D.new()
    $Visual.material = _mat

func _process(_delta: float) -> void:
    var t := Time.get_ticks_msec() / 1000.0 * speed
    position.x = start_x + sin(t) * patrol_distance
    safe = absf(position.x - start_x) > patrol_distance * 0.72
    if _mat:
        _mat.albedo_color = Color(0.32, 0.85, 0.42) if safe else Color(0.85, 0.3, 0.3)
    if _done or _player == null:
        return
    if global_position.distance_to(_player.global_position) < catch_range:
        _done = true
        caught_player.emit()
