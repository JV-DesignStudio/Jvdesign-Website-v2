extends Node3D

const ROUTE_PATH := "user://custom_rally_map.json"


func _ready() -> void:
	var builder := get_node_or_null("TrackBuilder")
	if builder == null:
		return
	if not FileAccess.file_exists(ROUTE_PATH):
		return
	if not builder.has_method("import_route"):
		return
	if not bool(builder.call("import_route", ROUTE_PATH)):
		return
	var timer := get_node_or_null("StageTimer")
	if timer != null and timer.has_method("reload_track"):
		timer.call("reload_track")
	var hud := get_node_or_null("HUD")
	if hud != null and hud.has_method("refresh_track_ui"):
		hud.call("refresh_track_ui")
