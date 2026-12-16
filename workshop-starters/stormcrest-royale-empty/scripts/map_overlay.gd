extends Control
## TODO Stage 8: full-screen map with roads, landmark labels, storm rings and player arrow.
var open := false

func close() -> void:
	open = false
	visible = false
