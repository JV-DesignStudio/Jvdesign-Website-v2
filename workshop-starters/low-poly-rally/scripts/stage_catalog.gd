extends RefCounted
class_name StageCatalog
## stage_catalog.gd - one place that knows which stages exist.
##
## The main menu, results panel and debug browser all read from here. Stage
## names and lengths come from the scenes themselves, so editing a route or a
## StageProfile updates the menu automatically. Best times are read from the
## same user config that StageTimer writes.

const STAGE_PATHS := [
	"res://scenes/rally_stage.tscn",
	"res://scenes/rally_stage_2.tscn",
	"res://scenes/rally_stage_3.tscn",
	"res://scenes/rally_stage_coastal.tscn",
	"res://scenes/rally_stage_alpine.tscn",
	"res://scenes/rally_stage_desert.tscn",
	"res://scenes/rally_stage_custom.tscn",
	"res://scenes/sandbox.tscn",
]

const BEST_PATH := "user://low_poly_rally_best.cfg"

static var _cache: Array = []

## Returns an Array of dictionaries: name, path, stage_id, length.
static func get_entries() -> Array:
	if not _cache.is_empty():
		return _cache

	for entry_path in STAGE_PATHS:
		var scene_path: String = str(entry_path)
		var packed := load(scene_path) as PackedScene
		if packed == null:
			continue
		var scene := packed.instantiate()
		var timer := scene.get_node_or_null("StageTimer")
		var builder := scene.get_node_or_null("TrackBuilder")
		var track_path := scene.get_node_or_null("TrackBuilder/TrackPath") as Path3D
		var title: String = scene_path.get_file().get_basename()
		if builder != null:
			var profile = builder.get("stage_profile")
			if profile != null and profile.get("display_name") != null:
				title = str(profile.get("display_name"))
		var stage_id: String = title.to_lower().replace(" ", "_")
		if timer != null:
			stage_id = str(timer.get("stage_id"))
		var length := 0.0
		if track_path != null and track_path.curve != null and track_path.curve.point_count >= 2:
			length = track_path.curve.get_baked_length()
		elif builder != null and builder.has_method("get_generated_curve_length"):
			length = float(builder.call("get_generated_curve_length"))
		_cache.append({
			"name": title,
			"path": scene_path,
			"stage_id": stage_id,
			"length": length,
		})
		scene.free()

	return _cache

static func get_best(stage_id: String) -> float:
	var cfg := ConfigFile.new()
	if cfg.load(BEST_PATH) != OK:
		return 0.0
	return float(cfg.get_value(stage_id, "best_time", 0.0))

static func next_path(current_path: String) -> String:
	for i in STAGE_PATHS.size():
		if STAGE_PATHS[i] == current_path and i + 1 < STAGE_PATHS.size():
			return STAGE_PATHS[i + 1]
	return ""

static func next_stage(stage_id: String) -> Dictionary:
	var entries := get_entries()
	for i in entries.size():
		if entries[i]["stage_id"] == stage_id:
			if i + 1 < entries.size():
				return entries[i + 1]
			return {}
	return {}

static func format_length(length_m: float) -> String:
	if length_m <= 0.0:
		return "-- km"
	return "%0.2f km" % (length_m / 1000.0)

static func format_best(seconds: float) -> String:
	if seconds <= 0.0:
		return "--"
	if seconds >= 60.0:
		var minutes := int(seconds / 60.0)
		return "%d:%05.2f" % [minutes, seconds - minutes * 60.0]
	return "%0.2f" % seconds
