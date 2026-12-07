@tool
extends Node3D
class_name SandboxSigns
## sandbox_signs.gd - floating teaching labels for the sandbox stage.
##
## The labels are built from fractions along TrackPath, so they follow the
## route if you drag points. Edit fractions/texts in the inspector.

@export var track_path: Path3D
@export var fractions: Array = [0.05, 0.2, 0.35, 0.5, 0.66, 0.82]
@export var texts: Array = [
	"WELCOME TO THE SANDBOX",
	"NARROW SECTION - grip + width",
	"TIGHT CORNER - try the handbrake",
	"CHECKPOINT FLAGS = respawn points",
	"JUMP RAMP",
	"MUD PATCH - lower grip",
]

func _ready() -> void:
	_build_labels()

func _build_labels() -> void:
	if track_path == null:
		for node in get_tree().get_nodes_in_group("track_path"):
			if node is Path3D:
				track_path = node
				break
	if track_path == null or track_path.curve == null:
		return

	for child in get_children():
		if child.name.begins_with("Sign_"):
			child.free()

	var length := track_path.curve.get_baked_length()
	for i in mini(fractions.size(), texts.size()):
		var offset := clampf(float(fractions[i]), 0.0, 1.0) * length
		var pos := track_path.to_global(track_path.curve.sample_baked(offset))
		var label := Label3D.new()
		label.name = "Sign_%d" % (i + 1)
		label.text = str(texts[i])
		label.position = pos + Vector3.UP * 3.4
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.no_depth_test = true
		label.modulate = Color(0.75, 0.95, 1.0, 1)
		label.outline_modulate = Color(0, 0, 0, 1)
		label.outline_size = 14
		label.font_size = 52
		label.pixel_size = 0.012
		add_child(label)
