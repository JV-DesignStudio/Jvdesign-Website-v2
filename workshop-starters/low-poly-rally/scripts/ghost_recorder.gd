extends RefCounted
class_name GhostRecorder
## Records car transforms at a fixed interval so the best lap can be replayed.

const MAX_FRAMES := 1200
const INTERVAL := 0.1

var _frames: Array = []
var _next_sample := 0.0

func reset() -> void:
	_frames.clear()
	_next_sample = 0.0

func record(car: RallyCar, time: float) -> void:
	if time < _next_sample or _frames.size() >= MAX_FRAMES:
		return
	_next_sample = time + INTERVAL
	var xf := car.global_transform
	_frames.append([
		time,
		xf.origin.x, xf.origin.y, xf.origin.z,
		xf.basis.x.x, xf.basis.x.y, xf.basis.x.z,
		xf.basis.y.x, xf.basis.y.y, xf.basis.y.z,
		xf.basis.z.x, xf.basis.z.y, xf.basis.z.z,
	])

func frame_count() -> int:
	return _frames.size()

## Frames in the same {"t", "xform"} format that load_frames() returns, so a
## ghost recorded this session can be replayed without a save/reload round-trip.
func get_frames() -> Array:
	return _parse_rows(_frames)

func save(stage_id: String) -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("ghost", "frames", _frames)
	cfg.save("user://rally_ghost_%s.cfg" % stage_id)

static func load_frames(stage_id: String) -> Array:
	var cfg := ConfigFile.new()
	if cfg.load("user://rally_ghost_%s.cfg" % stage_id) != OK:
		return []
	return _parse_rows(cfg.get_value("ghost", "frames", []))

static func _parse_rows(raw: Array) -> Array:
	var out: Array = []
	for row in raw:
		if (row as Array).size() < 13:
			continue
		var t := float(row[0])
		var origin := Vector3(float(row[1]), float(row[2]), float(row[3]))
		var basis := Basis(
			Vector3(float(row[4]), float(row[5]), float(row[6])),
			Vector3(float(row[7]), float(row[8]), float(row[9])),
			Vector3(float(row[10]), float(row[11]), float(row[12]))
		)
		out.append({"t": t, "xform": Transform3D(basis, origin)})
	return out
