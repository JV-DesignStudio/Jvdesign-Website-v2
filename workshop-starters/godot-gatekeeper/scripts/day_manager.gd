extends Node
# day_manager.gd - runs the clock for one day. When it reaches zero it tells the
# world the day is over. The world decides whether to pay rent or end the game.

signal tick(time_left: float)
signal day_done

var running: bool = false
var time_left: float = 0.0


func start_day(seconds: float) -> void:
    time_left = seconds
    running = true


func stop() -> void:
    running = false


func _process(delta: float) -> void:
    if not running:
        return
    time_left = maxf(0.0, time_left - delta)
    tick.emit(time_left)
    if time_left <= 0.0:
        running = false
        day_done.emit()
