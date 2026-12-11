extends StaticBody3D
class_name GateDoor

@export var lift := 3.2

var _closed_y := 0.0
var is_open := false
var _tween: Tween

func _ready() -> void:
    _closed_y = position.y
    collision_layer = 1

func set_open(open: bool) -> void:
    if open == is_open:
        return
    is_open = open
    collision_layer = 0 if open else 1
    if _tween:
        _tween.kill()
    _tween = create_tween()
    var target_y := _closed_y + (lift if open else 0.0)
    _tween.tween_property(self, "position:y", target_y, 0.3)
