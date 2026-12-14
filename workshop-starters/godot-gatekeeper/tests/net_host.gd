extends Node
# Headless host for the two-process ENet test.

func _ready() -> void:
    if not Net.host(7777):
        print("HOST_FAIL ", Net.last_error)
        get_tree().quit(1)
        return
    print("HOST_READY")
    await get_tree().create_timer(8.0).timeout
    print("HOST_DONE peers=", multiplayer.get_peers().size())
    get_tree().quit(0)
