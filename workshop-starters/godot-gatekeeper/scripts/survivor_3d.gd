extends CharacterBody3D
# survivor_3d.gd - one visitor walking up the path to the checkpoint.
# The world fills in "stats" before the visitor appears. The visitor walks to the
# gate, waits, then leaves through the gate (admitted) or back down the path (denied).

signal arrived(survivor)
signal left_through
signal left_back

@export var walk_speed: float = 2.6

var stats: Dictionary = {}
var gate_z: float = -4.0
var stop_z: float = -3.0
var spawn_z: float = 12.0
var state: String = "walking"


func _ready() -> void:
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = Vector3(0.8, 1.7, 0.8)
    collision.shape = shape
    add_child(collision)

    var body := CSGBox3D.new()
    body.name = "Body"
    body.size = Vector3(0.8, 1.7, 0.8)
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.58, 0.62, 0.72)
    body.material = material
    add_child(body)

    position.y = 0.85
    # Visitors pass through the guard so they never block the player.
    collision_layer = 0
    collision_mask = 0


func _physics_process(delta: float) -> void:
    match state:
        "walking":
            if absf(position.z - stop_z) <= 0.12:
                position.z = stop_z
                state = "waiting"
                arrived.emit(self)
            else:
                position.z = move_toward(position.z, stop_z, walk_speed * delta)
        "out":
            position.z = move_toward(position.z, gate_z - 5.0, walk_speed * 1.8 * delta)
            if position.z <= gate_z - 4.9:
                left_through.emit()
                queue_free()
        "back":
            position.z = move_toward(position.z, spawn_z + 2.0, walk_speed * 1.8 * delta)
            if position.z >= spawn_z + 1.9:
                left_back.emit()
                queue_free()


func start_leaving(through_gate: bool) -> void:
    state = "out" if through_gate else "back"
