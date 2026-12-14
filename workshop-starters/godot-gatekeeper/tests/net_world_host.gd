extends Node
# Headless world host for the co-op integration test (port 7788).
# Runs for a fixed wall-clock window; the harness stops it.

func _ready() -> void:
    if not Net.host(7788):
        print("HOST_FAIL ", Net.last_error)
        return
    print("HOST_READY")
    get_tree().change_scene_to_file.call_deferred("res://scenes/world.tscn")
