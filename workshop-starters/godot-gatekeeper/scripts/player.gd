extends CharacterBody3D
# player.gd - one guard in the checkpoint. In solo the local guard walks with
# WASD / arrows and owns the camera. In co-op every peer has an avatar; the
# remote ones have no camera and follow the position the owner sends.

@export var speed: float = 6.0
@export var jump_velocity: float = 6.0
var gravity: float = 18.0

var player_id: int = 1
var is_local: bool = true
var net_world = null
var _send_timer: float = 0.0


func _ready() -> void:
    var collision := CollisionShape3D.new()
    var shape := CapsuleShape3D.new()
    shape.radius = 0.4
    shape.height = 1.8
    collision.shape = shape
    add_child(collision)

    var body := CSGSphere3D.new()
    body.name = "Visual"
    body.radius = 0.5
    if not is_local:
        var material := StandardMaterial3D.new()
        material.albedo_color = Color(0.85, 0.62, 0.32)
        body.material = material
    add_child(body)

    if is_local:
        var camera := Camera3D.new()
        camera.name = "Camera3D"
        add_child(camera)
        camera.look_at_from_position(
            global_position + Vector3(0, 9, 9),
            global_position + Vector3(0, 0.8, 0),
            Vector3.UP
        )
        camera.current = true


func _physics_process(delta: float) -> void:
    if not is_local:
        return

    if not is_on_floor():
        velocity.y -= gravity * delta
    elif Input.is_action_just_pressed("ui_accept"):
        velocity.y = jump_velocity

    var input := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
    velocity.x = input.x * speed
    velocity.z = input.y * speed
    move_and_slide()

    if net_world != null:
        _send_timer += delta
        if _send_timer >= 0.1:
            _send_timer = 0.0
            net_world.report_player_position(player_id, global_position)
