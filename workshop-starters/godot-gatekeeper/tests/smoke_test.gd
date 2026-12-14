extends Node
# smoke_test.gd - headless check of the game rules. Run with:
#   godot --headless --path . res://tests/smoke_test.tscn
# Checks decisions, credits, health, rent, day advance and win/lose.

var failures: int = 0


func _ready() -> void:
    call_deferred("_run")


func _check(condition: bool, label: String) -> void:
    if condition:
        print("  ok   ", label)
    else:
        failures += 1
        print("  FAIL ", label)


func _run() -> void:
    print("Who Goes There? 3D - logic smoke test")

    GameManager.new_game()
    _check(GameManager.day == 1, "starts on day 1")
    _check(GameManager.base_health == 100, "starts with 100 health")
    _check(GameManager.visitors_remaining == 6, "day 1 has 6 visitors (4 + 1*2)")
    _check(GameManager.game_state == "playing", "state is playing")
    _check(int(GameManager.rule["max_temp"]) == 100, "day 1 rule max temp 100")
    _check(GameManager.rule["deny_spots"] == false, "day 1 allows spots")

    var safe := {"temperature": 98.0, "has_spots": true, "district": 3, "has_permit": false}
    var sick := {"temperature": 103.0, "has_spots": false, "district": 3, "has_permit": true}
    _check(GameManager.is_safe(safe, GameManager.rule), "cool visitor is safe on day 1")
    _check(not GameManager.is_safe(sick, GameManager.rule), "hot visitor is danger on day 1")

    var start_credits := GameManager.credits
    var good := GameManager.resolve_decision(false, false)
    _check(good.correct, "denying a sick visitor is correct")
    _check(GameManager.credits > start_credits, "correct call earns credits")

    var health_before := GameManager.base_health
    var bad := GameManager.resolve_decision(false, true)
    _check(not bad.correct, "admitting a sick visitor is a mistake")
    _check(GameManager.base_health == health_before - 20, "mistake costs 20 health")

    GameManager.visitors_remaining = 0
    var summary := GameManager.day_complete()
    _check(GameManager.game_state == "day_end", "day is complete when queue empties")
    _check(int(summary.get("day", 0)) == 1, "summary reports day 1")
    _check(int(summary.get("rent", 0)) == 10, "day 1 rent is 10")

    GameManager.next_day()
    _check(GameManager.day == 2, "next_day advances to day 2")
    _check(GameManager.rule["deny_spots"] == true, "day 2 denies green spots")

    GameManager.base_health = 20
    GameManager.visitors_remaining = 5
    GameManager.resolve_decision(true, false)
    _check(GameManager.game_state == "lost", "base falls at zero health")

    GameManager.new_game()
    GameManager.day = 10
    GameManager.begin_day()
    GameManager.visitors_remaining = 0
    GameManager.day_complete()
    GameManager.next_day()
    _check(GameManager.game_state == "won", "surviving day 10 wins")

    _check(ResourceLoader.exists("res://sfx/stamp.wav"), "stamp sound present")
    _check(ResourceLoader.exists("res://sfx/alarm.wav"), "alarm sound present")
    _check(ResourceLoader.exists("res://sfx/victory.wav"), "victory sound present")

    print("")
    if failures == 0:
        print("PASS: all logic checks passed")
        get_tree().quit(0)
    else:
        print("FAILED: %d checks failed" % failures)
        get_tree().quit(1)
