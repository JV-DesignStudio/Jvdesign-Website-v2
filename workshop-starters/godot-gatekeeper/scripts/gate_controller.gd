extends Node3D
# gate_controller.gd - the physical gate. It lifts for an admitted visitor and
# flashes a red alarm when the team makes a mistake.

var _bar: CSGBox3D
var _closed_y: float = 1.5
var _alarm: OmniLight3D
var _is_open: bool = false
var _tween: Tween


func _ready() -> void:
    _build()
    _closed_y = _bar.position.y


func _build() -> void:
    var post_left := CSGBox3D.new()
    post_left.size = Vector3(0.4, 3.2, 0.4)
    post_left.position = Vector3(-3.4, 1.6, 0)
    add_child(post_left)

    var post_right := CSGBox3D.new()
    post_right.size = Vector3(0.4, 3.2, 0.4)
    post_right.position = Vector3(3.4, 1.6, 0)
    add_child(post_right)

    _bar = CSGBox3D.new()
    _bar.size = Vector3(6.8, 0.5, 0.4)
    _bar.position = Vector3(0, _closed_y, 0)
    var bar_material := StandardMaterial3D.new()
    bar_material.albedo_color = Color(0.75, 0.22, 0.2)
    _bar.material = bar_material
    add_child(_bar)

    _alarm = OmniLight3D.new()
    _alarm.name = "AlarmLight"
    _alarm.light_color = Color(1.0, 0.2, 0.2)
    _alarm.omni_range = 9.0
    _alarm.light_energy = 0.0
    _alarm.position = Vector3(0, 2.6, 0)
    add_child(_alarm)


func set_open(open: bool) -> void:
    if open == _is_open:
        return
    _is_open = open
    if _tween:
        _tween.kill()
    _tween = create_tween()
    var target_y := _closed_y + (3.0 if open else 0.0)
    _tween.tween_property(_bar, "position:y", target_y, 0.35)


func alarm() -> void:
    _alarm.light_energy = 6.0
    await get_tree().create_timer(0.35).timeout
    _alarm.light_energy = 0.0
