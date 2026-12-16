extends Control
## TODO Stage 8: build the main menu with Play, How to Play and Settings,
## a character preview, selected-choice highlights and accessibility settings.
## Play should change_scene_to_file("res://scenes/game.tscn").

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var box := VBoxContainer.new()
	box.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	add_child(box)
	var title := Label.new()
	title.text = "Stormcrest Royale - Starter"
	title.add_theme_font_size_override("font_size", 40)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)
	var note := Label.new()
	note.text = "Open scripts/ and follow the TODOs for Stage 1 to Stage 9.\nKeep the finished project zip nearby as your reference solution."
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(note)
