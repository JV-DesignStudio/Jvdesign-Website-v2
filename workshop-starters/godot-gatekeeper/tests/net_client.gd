extends Node
# Headless client for the two-process ENet test. Connects to 127.0.0.1:7777.

var done := false

func _ready() -> void:
    Net.join_ok.connect(_on_ok)
    Net.join_failed.connect(_on_fail)
    await get_tree().create_timer(1.5).timeout
    if not Net.join("127.0.0.1", 7777):
        print("CLIENT_FAIL ", Net.last_error)
        get_tree().quit(1)
        return
    await get_tree().create_timer(6.0).timeout
    if not done:
        print("CLIENT_TIMEOUT")
        get_tree().quit(1)


func _on_ok() -> void:
    if done:
        return
    done = true
    print("CLIENT_CONNECTED id=", multiplayer.get_unique_id())
    get_tree().quit(0)


func _on_fail(message: String) -> void:
    if done:
        return
    done = true
    print("CLIENT_FAIL ", message)
    get_tree().quit(1)
