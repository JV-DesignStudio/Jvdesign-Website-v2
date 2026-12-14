extends Node
# Headless world client for the co-op integration test. Joins 127.0.0.1:7788.
# Runs for a fixed wall-clock window; the harness stops it.

var done := false

func _ready() -> void:
    Net.join_ok.connect(_on_ok)
    Net.join_failed.connect(_on_fail)
    get_tree().create_timer(1.5).timeout.connect(_connect)


func _connect() -> void:
    if not Net.join("127.0.0.1", 7788):
        print("CLIENT_FAIL ", Net.last_error)


func _on_ok() -> void:
    if done:
        return
    done = true
    print("CLIENT_CONNECTED")
    get_tree().change_scene_to_file.call_deferred("res://scenes/world.tscn")


func _on_fail(message: String) -> void:
    if done:
        return
    done = true
    print("CLIENT_FAIL ", message)
