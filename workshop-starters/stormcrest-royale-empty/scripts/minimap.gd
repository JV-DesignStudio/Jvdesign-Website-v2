extends Control
## TODO Stage 7/8: draw the island, landmarks, safe zone, storm boundary
## and the player arrow using _map_scale.
var player
var storm
var world

func _process(_delta: float) -> void:
	queue_redraw()
