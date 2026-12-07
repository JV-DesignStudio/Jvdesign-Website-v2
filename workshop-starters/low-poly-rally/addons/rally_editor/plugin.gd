@tool
extends EditorPlugin
## Rally Track Tools — enhanced editor dock with 11+ features.
##
## Sections: Stats · Route · Width · Quick Shapes · Height · Checkpoints ·
##           Surface Zones · Import/Export · Restore Defaults

var _dock: ScrollContainer

# Stats
var _stats_label: Label

# Route editing
var _index: SpinBox

# Width
var _width_spin: SpinBox

# Lengthen
var _factor: SpinBox

# Checkpoint
var _fraction: SpinBox

# Surface zones
var _gravel_start: SpinBox
var _gravel_end: SpinBox
var _mud_start: SpinBox
var _mud_end: SpinBox
var _ice_start: SpinBox
var _ice_end: SpinBox
var _water_start: SpinBox
var _water_end: SpinBox

# Copy/paste point sequences
var _copy_start: SpinBox
var _copy_end: SpinBox
var _clipboard_points: Array = []

# Import/export
var _json_path: LineEdit

# Camber
var _camber_spin: SpinBox

# Guard rails
var _rail_height_spin: SpinBox

# Auto checkpoint distribute
var _auto_cp_count: SpinBox

# Stage metadata
var _meta_name: LineEdit
var _meta_par: SpinBox
var _meta_desc: LineEdit

# Status
var _status: Label

var _export_dialog: FileDialog
var _import_dialog: FileDialog
var _restore_dialog: ConfirmationDialog


func _enter_tree() -> void:
	_dock = _build_dock()
	add_control_to_dock(DOCK_SLOT_RIGHT_BL, _dock)

	_export_dialog = _make_file_dialog(FileDialog.FILE_MODE_SAVE_FILE)
	_export_dialog.file_selected.connect(_on_export_file_selected)
	add_child(_export_dialog)

	_import_dialog = _make_file_dialog(FileDialog.FILE_MODE_OPEN_FILE)
	_import_dialog.file_selected.connect(_on_import_file_selected)
	add_child(_import_dialog)

	_restore_dialog = ConfirmationDialog.new()
	_restore_dialog.title = "Restore Default Profiles"
	_restore_dialog.dialog_text = "Overwrite profile .tres files with defaults?"
	_restore_dialog.confirmed.connect(_restore_defaults)
	add_child(_restore_dialog)


func _make_file_dialog(mode: int) -> FileDialog:
	var dialog := FileDialog.new()
	dialog.access = FileDialog.ACCESS_RESOURCES
	dialog.file_mode = mode
	dialog.add_filter("*.json", "Rally route JSON")
	dialog.use_native_dialog = false
	return dialog


func _exit_tree() -> void:
	if _dock != null:
		remove_control_from_docks(_dock)
		_dock.queue_free()
		_dock = null


func _build_dock() -> ScrollContainer:
	var scroll := ScrollContainer.new()
	scroll.name = "Rally Track Tools"
	scroll.custom_minimum_size = Vector2(240, 0)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED

	var root := VBoxContainer.new()
	root.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	root.add_theme_constant_override("separation", 5)
	scroll.add_child(root)

	# ── Title ────────────────────────────────────────────────────────────────
	var title := Label.new()
	title.text = "RALLY TRACK TOOLS"
	title.add_theme_font_size_override("font_size", 15)
	root.add_child(title)

	var hint := Label.new()
	hint.text = "Select a TrackBuilder in the scene, then use the tools below."
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	root.add_child(hint)

	# ── Track Stats ──────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("TRACK STATS"))

	_stats_label = Label.new()
	_stats_label.text = "—"
	_stats_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	root.add_child(_stats_label)

	var refresh_btn := Button.new()
	refresh_btn.text = "Refresh Stats"
	refresh_btn.pressed.connect(_refresh_stats)
	root.add_child(refresh_btn)

	# ── Route Editing ────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("ROUTE EDITING"))

	var idx_row := HBoxContainer.new()
	root.add_child(idx_row)
	var idx_lbl := Label.new()
	idx_lbl.text = "Point #"
	idx_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	idx_row.add_child(idx_lbl)
	_index = SpinBox.new()
	_index.min_value = 0
	_index.max_value = 999
	_index.step = 1
	idx_row.add_child(_index)

	var ins_del := HBoxContainer.new()
	root.add_child(ins_del)
	var insert_btn := Button.new()
	insert_btn.text = "Insert After"
	insert_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	insert_btn.pressed.connect(_on_insert_point)
	ins_del.add_child(insert_btn)
	var delete_btn := Button.new()
	delete_btn.text = "Delete"
	delete_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	delete_btn.pressed.connect(_on_delete_point)
	ins_del.add_child(delete_btn)

	var move_row := HBoxContainer.new()
	root.add_child(move_row)
	var up_btn := Button.new()
	up_btn.text = "Move Up ↑"
	up_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	up_btn.pressed.connect(_on_move_up)
	move_row.add_child(up_btn)
	var down_btn := Button.new()
	down_btn.text = "Move Down ↓"
	down_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	down_btn.pressed.connect(_on_move_down)
	move_row.add_child(down_btn)

	# ── Width ────────────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("WIDTH AT POINT"))

	var w_row := HBoxContainer.new()
	root.add_child(w_row)
	var w_lbl := Label.new()
	w_lbl.text = "Scale"
	w_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	w_row.add_child(w_lbl)
	_width_spin = SpinBox.new()
	_width_spin.min_value = 0.3
	_width_spin.max_value = 3.0
	_width_spin.step = 0.05
	_width_spin.value = 1.0
	w_row.add_child(_width_spin)

	var w_btn_row := HBoxContainer.new()
	root.add_child(w_btn_row)
	var set_w_btn := Button.new()
	set_w_btn.text = "Set at Point"
	set_w_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	set_w_btn.pressed.connect(_on_set_width)
	w_btn_row.add_child(set_w_btn)
	var set_all_w_btn := Button.new()
	set_all_w_btn.text = "Set All"
	set_all_w_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	set_all_w_btn.pressed.connect(_on_set_all_widths)
	w_btn_row.add_child(set_all_w_btn)

	# ── Road Camber ──────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("ROAD CAMBER"))

	var cam_row := HBoxContainer.new()
	root.add_child(cam_row)
	var cam_lbl := Label.new()
	cam_lbl.text = "Degrees"
	cam_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cam_row.add_child(cam_lbl)
	_camber_spin = SpinBox.new()
	_camber_spin.min_value = -25.0
	_camber_spin.max_value = 25.0
	_camber_spin.step = 0.5
	_camber_spin.value = 0.0
	cam_row.add_child(_camber_spin)

	var cam_btn_row := HBoxContainer.new()
	root.add_child(cam_btn_row)
	var set_cam_btn := Button.new()
	set_cam_btn.text = "Set at Point"
	set_cam_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	set_cam_btn.pressed.connect(_on_set_camber)
	cam_btn_row.add_child(set_cam_btn)
	var set_all_cam_btn := Button.new()
	set_all_cam_btn.text = "Set All"
	set_all_cam_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	set_all_cam_btn.pressed.connect(_on_set_all_camber)
	cam_btn_row.add_child(set_all_cam_btn)

	# ── Shape ────────────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("SHAPE"))

	var factor_row := HBoxContainer.new()
	root.add_child(factor_row)
	var factor_lbl := Label.new()
	factor_lbl.text = "Lengthen ×"
	factor_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	factor_row.add_child(factor_lbl)
	_factor = SpinBox.new()
	_factor.min_value = 1.05
	_factor.max_value = 3.0
	_factor.step = 0.05
	_factor.value = 1.1
	factor_row.add_child(_factor)

	var shape_row1 := HBoxContainer.new()
	root.add_child(shape_row1)
	var len_btn := Button.new()
	len_btn.text = "Lengthen Route"
	len_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	len_btn.pressed.connect(_on_lengthen)
	shape_row1.add_child(len_btn)
	var flat_btn := Button.new()
	flat_btn.text = "Flatten"
	flat_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	flat_btn.pressed.connect(_on_flatten)
	shape_row1.add_child(flat_btn)

	var smooth_btn := Button.new()
	smooth_btn.text = "Smooth Hills"
	smooth_btn.pressed.connect(_on_smooth_hills)
	root.add_child(smooth_btn)

	# ── Guard Rails ──────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("GUARD RAILS"))

	var rail_row := HBoxContainer.new()
	root.add_child(rail_row)
	var rail_lbl := Label.new()
	rail_lbl.text = "Height (m)"
	rail_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	rail_row.add_child(rail_lbl)
	_rail_height_spin = SpinBox.new()
	_rail_height_spin.min_value = 0.1
	_rail_height_spin.max_value = 2.0
	_rail_height_spin.step = 0.1
	_rail_height_spin.value = 0.5
	rail_row.add_child(_rail_height_spin)

	var rail_btn_row := HBoxContainer.new()
	root.add_child(rail_btn_row)
	var rail_on_btn := Button.new()
	rail_on_btn.text = "Enable Rails"
	rail_on_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	rail_on_btn.pressed.connect(_on_toggle_guard_rails.bind(true))
	rail_btn_row.add_child(rail_on_btn)
	var rail_off_btn := Button.new()
	rail_off_btn.text = "Disable Rails"
	rail_off_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	rail_off_btn.pressed.connect(_on_toggle_guard_rails.bind(false))
	rail_btn_row.add_child(rail_off_btn)

	# ── Quick Shapes ─────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("QUICK INSERT"))

	var qs_hint := Label.new()
	qs_hint.text = "Inserts a shape after the selected point index."
	qs_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	root.add_child(qs_hint)

	var qs_row := HBoxContainer.new()
	root.add_child(qs_row)
	var hp_btn := Button.new()
	hp_btn.text = "+ Hairpin"
	hp_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hp_btn.pressed.connect(_on_insert_hairpin)
	qs_row.add_child(hp_btn)
	var ch_btn := Button.new()
	ch_btn.text = "+ Chicane"
	ch_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ch_btn.pressed.connect(_on_insert_chicane)
	qs_row.add_child(ch_btn)
	var jmp_btn := Button.new()
	jmp_btn.text = "+ Jump"
	jmp_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	jmp_btn.pressed.connect(_on_insert_jump)
	qs_row.add_child(jmp_btn)

	# ── Checkpoints ──────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("CHECKPOINTS"))

	var cp_row := HBoxContainer.new()
	root.add_child(cp_row)
	var cp_lbl := Label.new()
	cp_lbl.text = "At fraction"
	cp_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cp_row.add_child(cp_lbl)
	_fraction = SpinBox.new()
	_fraction.min_value = 0.01
	_fraction.max_value = 0.99
	_fraction.step = 0.01
	_fraction.value = 0.5
	cp_row.add_child(_fraction)

	var cp_btn := Button.new()
	cp_btn.text = "Add Checkpoint"
	cp_btn.pressed.connect(_on_add_checkpoint)
	root.add_child(cp_btn)

	var dist_row := HBoxContainer.new()
	root.add_child(dist_row)
	var dist_lbl := Label.new()
	dist_lbl.text = "Count"
	dist_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dist_row.add_child(dist_lbl)
	_auto_cp_count = SpinBox.new()
	_auto_cp_count.min_value = 2
	_auto_cp_count.max_value = 16
	_auto_cp_count.step = 1
	_auto_cp_count.value = 4
	dist_row.add_child(_auto_cp_count)
	var dist_btn := Button.new()
	dist_btn.text = "Distribute Evenly"
	dist_btn.pressed.connect(_on_auto_checkpoints)
	root.add_child(dist_btn)

	# ── Surface Zones ────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("SURFACE ZONES"))

	root.add_child(_make_zone_row("Gravel", func(): _on_set_zone("gravel")))
	root.add_child(_make_zone_lbl("start/end"))

	var gravel_spin_row := HBoxContainer.new()
	root.add_child(gravel_spin_row)
	_gravel_start = _make_fraction_spin(0.3)
	_gravel_end = _make_fraction_spin(0.42)
	gravel_spin_row.add_child(_gravel_start)
	var gravel_dash := Label.new()
	gravel_dash.text = "→"
	gravel_spin_row.add_child(gravel_dash)
	gravel_spin_row.add_child(_gravel_end)
	var gravel_set_btn := Button.new()
	gravel_set_btn.text = "Set"
	gravel_set_btn.pressed.connect(_on_set_gravel_zone)
	gravel_spin_row.add_child(gravel_set_btn)

	root.add_child(_make_zone_lbl("Mud"))
	var mud_spin_row := HBoxContainer.new()
	root.add_child(mud_spin_row)
	_mud_start = _make_fraction_spin(0.58)
	_mud_end = _make_fraction_spin(0.67)
	mud_spin_row.add_child(_mud_start)
	var mud_dash := Label.new()
	mud_dash.text = "→"
	mud_spin_row.add_child(mud_dash)
	mud_spin_row.add_child(_mud_end)
	var mud_set_btn := Button.new()
	mud_set_btn.text = "Set"
	mud_set_btn.pressed.connect(_on_set_mud_zone)
	mud_spin_row.add_child(mud_set_btn)

	root.add_child(_make_zone_lbl("Ice"))
	var ice_spin_row := HBoxContainer.new()
	root.add_child(ice_spin_row)
	_ice_start = _make_fraction_spin(0.0)
	_ice_end = _make_fraction_spin(0.0)
	ice_spin_row.add_child(_ice_start)
	var ice_dash := Label.new()
	ice_dash.text = "→"
	ice_spin_row.add_child(ice_dash)
	ice_spin_row.add_child(_ice_end)
	var ice_set_btn := Button.new()
	ice_set_btn.text = "Set"
	ice_set_btn.pressed.connect(_on_set_ice_zone)
	ice_spin_row.add_child(ice_set_btn)

	root.add_child(_make_zone_lbl("Water"))
	var water_spin_row := HBoxContainer.new()
	root.add_child(water_spin_row)
	_water_start = _make_fraction_spin(0.0)
	_water_end = _make_fraction_spin(0.0)
	water_spin_row.add_child(_water_start)
	var water_dash := Label.new()
	water_dash.text = "→"
	water_spin_row.add_child(water_dash)
	water_spin_row.add_child(_water_end)
	var water_set_btn := Button.new()
	water_set_btn.text = "Set"
	water_set_btn.pressed.connect(_on_set_water_zone)
	water_spin_row.add_child(water_set_btn)

	# ── Copy / Paste Points ──────────────────────────────────────────────────
	root.add_child(_make_sep_label("COPY / PASTE POINTS"))

	root.add_child(_make_zone_lbl("From → To (point indices)"))
	var cp_range_row := HBoxContainer.new()
	root.add_child(cp_range_row)
	_copy_start = SpinBox.new()
	_copy_start.min_value = 0
	_copy_start.max_value = 999
	_copy_start.step = 1
	_copy_start.value = 0
	_copy_start.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_copy_end = SpinBox.new()
	_copy_end.min_value = 0
	_copy_end.max_value = 999
	_copy_end.step = 1
	_copy_end.value = 3
	_copy_end.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cp_range_row.add_child(_copy_start)
	var cp_arrow := Label.new()
	cp_arrow.text = "→"
	cp_range_row.add_child(cp_arrow)
	cp_range_row.add_child(_copy_end)

	var cp_btn_row := HBoxContainer.new()
	root.add_child(cp_btn_row)
	var copy_btn := Button.new()
	copy_btn.text = "Copy"
	copy_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	copy_btn.pressed.connect(_on_copy_points)
	cp_btn_row.add_child(copy_btn)
	var paste_btn := Button.new()
	paste_btn.text = "Paste"
	paste_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	paste_btn.pressed.connect(_on_paste_points.bind(false))
	cp_btn_row.add_child(paste_btn)
	var paste_mirror_btn := Button.new()
	paste_mirror_btn.text = "Paste Mirrored"
	paste_mirror_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	paste_mirror_btn.pressed.connect(_on_paste_points.bind(true))
	cp_btn_row.add_child(paste_mirror_btn)

	# ── Stage Metadata ───────────────────────────────────────────────────────
	root.add_child(_make_sep_label("STAGE METADATA"))

	var meta_name_row := HBoxContainer.new()
	root.add_child(meta_name_row)
	var meta_name_lbl := Label.new()
	meta_name_lbl.text = "Name"
	meta_name_lbl.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	meta_name_row.add_child(meta_name_lbl)
	_meta_name = LineEdit.new()
	_meta_name.placeholder_text = "Stage display name"
	_meta_name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	meta_name_row.add_child(_meta_name)

	var meta_par_row := HBoxContainer.new()
	root.add_child(meta_par_row)
	var meta_par_lbl := Label.new()
	meta_par_lbl.text = "Par (s)"
	meta_par_lbl.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	meta_par_row.add_child(meta_par_lbl)
	_meta_par = SpinBox.new()
	_meta_par.min_value = 0.0
	_meta_par.max_value = 600.0
	_meta_par.step = 1.0
	_meta_par.value = 0.0
	_meta_par.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	meta_par_row.add_child(_meta_par)

	var meta_desc_row := HBoxContainer.new()
	root.add_child(meta_desc_row)
	var meta_desc_lbl := Label.new()
	meta_desc_lbl.text = "Desc"
	meta_desc_lbl.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	meta_desc_row.add_child(meta_desc_lbl)
	_meta_desc = LineEdit.new()
	_meta_desc.placeholder_text = "Short description"
	_meta_desc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	meta_desc_row.add_child(_meta_desc)

	var meta_btn_row := HBoxContainer.new()
	root.add_child(meta_btn_row)
	var meta_read_btn := Button.new()
	meta_read_btn.text = "Read from Stage"
	meta_read_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	meta_read_btn.pressed.connect(_on_read_metadata)
	meta_btn_row.add_child(meta_read_btn)
	var meta_apply_btn := Button.new()
	meta_apply_btn.text = "Apply to Stage"
	meta_apply_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	meta_apply_btn.pressed.connect(_on_apply_metadata)
	meta_btn_row.add_child(meta_apply_btn)

	# ── Import / Export ──────────────────────────────────────────────────────
	root.add_child(_make_sep_label("IMPORT / EXPORT"))

	_json_path = LineEdit.new()
	_json_path.text = "res://route_export.json"
	_json_path.placeholder_text = "res://my_route.json"
	root.add_child(_json_path)

	var io_row := HBoxContainer.new()
	root.add_child(io_row)
	var exp_btn := Button.new()
	exp_btn.text = "Export JSON"
	exp_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	exp_btn.pressed.connect(_on_export)
	io_row.add_child(exp_btn)
	var imp_btn := Button.new()
	imp_btn.text = "Import JSON"
	imp_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	imp_btn.pressed.connect(_on_import)
	io_row.add_child(imp_btn)

	# ── Restore ──────────────────────────────────────────────────────────────
	root.add_child(_make_sep_label("RESTORE"))

	var restore_btn := Button.new()
	restore_btn.text = "Restore Default Profile Files"
	restore_btn.pressed.connect(_on_restore_defaults)
	root.add_child(restore_btn)

	# ── Status ───────────────────────────────────────────────────────────────
	root.add_child(HSeparator.new())
	_status = Label.new()
	_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_status.text = "Ready."
	root.add_child(_status)

	return scroll


func _make_sep_label(text: String) -> VBoxContainer:
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 2)
	var sep := HSeparator.new()
	vb.add_child(sep)
	var lbl := Label.new()
	lbl.text = text
	lbl.add_theme_font_size_override("font_size", 11)
	vb.add_child(lbl)
	return vb


func _make_zone_row(label_text: String, _cb: Callable) -> HBoxContainer:
	var row := HBoxContainer.new()
	var lbl := Label.new()
	lbl.text = label_text
	lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(lbl)
	return row


func _make_zone_lbl(text: String) -> Label:
	var lbl := Label.new()
	lbl.text = text
	return lbl


func _make_fraction_spin(default_val: float) -> SpinBox:
	var sb := SpinBox.new()
	sb.min_value = 0.0
	sb.max_value = 1.0
	sb.step = 0.01
	sb.value = default_val
	sb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return sb


# ── Selection helper ──────────────────────────────────────────────────────────

func _selected_builder() -> TrackBuilder:
	var selection := get_editor_interface().get_selection()
	for node in selection.get_selected_nodes():
		var current: Node = node
		while current != null:
			if current is TrackBuilder:
				return current as TrackBuilder
			current = current.get_parent()
	return null


# ── Undo-aware wrapper ────────────────────────────────────────────────────────

func _run_curve_action(title: String, action: Callable) -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var before := builder.get_curve_copy()
	if before == null:
		_status.text = "This stage has no route curve yet."
		return
	action.call(builder)
	var after := builder.get_curve_copy()
	if after == null:
		return
	var undo := get_undo_redo()
	undo.create_action(title)
	undo.add_do_method(builder, "set_curve_snapshot", after)
	undo.add_undo_method(builder, "set_curve_snapshot", before)
	undo.commit_action()
	_status.text = "%s applied." % title


# ── Stats ─────────────────────────────────────────────────────────────────────

func _refresh_stats() -> void:
	var builder := _selected_builder()
	if builder == null:
		_stats_label.text = "Select a TrackBuilder first."
		return
	var pts := builder.get_point_count()
	var length := builder.get_route_length()
	var elev := builder.get_elevation_range()
	var est_time := length / 28.0  # ~100 km/h average
	_stats_label.text = (
		"Points: %d\nLength: %.0f m\nEst. time: %.0f s\nElevation: %.1f m → %.1f m"
		% [pts, length, est_time, elev.x, elev.y]
	)
	_status.text = "Stats updated."


# ── Route editing ─────────────────────────────────────────────────────────────

func _on_insert_point() -> void:
	_run_curve_action("Insert Rally Point", func(b): b.insert_point_after(int(_index.value)))


func _on_delete_point() -> void:
	_run_curve_action("Delete Rally Point", func(b): b.remove_point(int(_index.value)))


func _on_move_up() -> void:
	_run_curve_action("Move Rally Point Up", func(b): b.move_point_up(int(_index.value)))


func _on_move_down() -> void:
	_run_curve_action("Move Rally Point Down", func(b): b.move_point_down(int(_index.value)))


# ── Width ─────────────────────────────────────────────────────────────────────

func _on_set_width() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var before := builder.get_width_scales_copy()
	builder.set_point_width_scale(int(_index.value), _width_spin.value)
	var after := builder.get_width_scales_copy()
	var undo := get_undo_redo()
	undo.create_action("Set Width at Point")
	undo.add_do_method(builder, "set_width_scales_snapshot", after)
	undo.add_undo_method(builder, "set_width_scales_snapshot", before)
	undo.commit_action()
	_status.text = "Width %.2f set at point %d." % [_width_spin.value, int(_index.value)]


func _on_set_all_widths() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var before := builder.get_width_scales_copy()
	builder.set_all_width_scales(_width_spin.value)
	var after := builder.get_width_scales_copy()
	var undo := get_undo_redo()
	undo.create_action("Set All Widths")
	undo.add_do_method(builder, "set_width_scales_snapshot", after)
	undo.add_undo_method(builder, "set_width_scales_snapshot", before)
	undo.commit_action()
	_status.text = "All widths set to %.2f." % _width_spin.value


# ── Shape ─────────────────────────────────────────────────────────────────────

func _on_flatten() -> void:
	_run_curve_action("Flatten Rally Route", func(b): b.flatten_route())


func _on_lengthen() -> void:
	_run_curve_action("Lengthen Rally Route", func(b): b.stretch_route(_factor.value))


func _on_smooth_hills() -> void:
	_run_curve_action("Smooth Rally Hills", func(b): b.smooth_hills())


# ── Quick shapes ──────────────────────────────────────────────────────────────

func _on_insert_hairpin() -> void:
	_run_curve_action("Insert Hairpin", func(b): b.insert_shape_after(int(_index.value), "hairpin", 50.0))


func _on_insert_chicane() -> void:
	_run_curve_action("Insert Chicane", func(b): b.insert_shape_after(int(_index.value), "chicane", 60.0))


func _on_insert_jump() -> void:
	_run_curve_action("Insert Jump", func(b): b.insert_shape_after(int(_index.value), "jump", 40.0))


# ── Checkpoints ───────────────────────────────────────────────────────────────

func _on_add_checkpoint() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var before := builder.get_checkpoints_copy()
	builder.add_checkpoint(_fraction.value)
	var after := builder.get_checkpoints_copy()
	var undo := get_undo_redo()
	undo.create_action("Add Rally Checkpoint")
	undo.add_do_method(builder, "set_checkpoints_snapshot", after)
	undo.add_undo_method(builder, "set_checkpoints_snapshot", before)
	undo.commit_action()
	_status.text = "Checkpoint added at %.0f%%." % (_fraction.value * 100.0)


# ── Surface zones ─────────────────────────────────────────────────────────────

func _on_set_zone(_zone_name: String) -> void:
	pass  # handled by specific setters below


func _on_set_gravel_zone() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var s := clampf(_gravel_start.value, 0.0, 0.99)
	var e := clampf(_gravel_end.value, s + 0.01, 1.0)
	var undo := get_undo_redo()
	undo.create_action("Set Gravel Zone")
	undo.add_do_property(builder, "gravel_fractions", Vector2(s, e))
	undo.add_undo_property(builder, "gravel_fractions", builder.gravel_fractions)
	undo.commit_action()
	_status.text = "Gravel zone: %.0f%% → %.0f%%." % [s * 100, e * 100]


func _on_set_mud_zone() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var s := clampf(_mud_start.value, 0.0, 0.99)
	var e := clampf(_mud_end.value, s + 0.01, 1.0)
	var undo := get_undo_redo()
	undo.create_action("Set Mud Zone")
	undo.add_do_property(builder, "mud_fractions", Vector2(s, e))
	undo.add_undo_property(builder, "mud_fractions", builder.mud_fractions)
	undo.commit_action()
	_status.text = "Mud zone: %.0f%% → %.0f%%." % [s * 100, e * 100]


func _on_set_ice_zone() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var s := clampf(_ice_start.value, 0.0, 0.99)
	var e := clampf(_ice_end.value, s + 0.01, 1.0)
	var undo := get_undo_redo()
	undo.create_action("Set Ice Zone")
	undo.add_do_property(builder, "ice_fractions", Vector2(s, e))
	undo.add_undo_property(builder, "ice_fractions", builder.ice_fractions)
	undo.commit_action()
	_status.text = "Ice zone: %.0f%% → %.0f%%." % [s * 100, e * 100]


func _on_set_water_zone() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var s := clampf(_water_start.value, 0.0, 0.99)
	var e := clampf(_water_end.value, s + 0.01, 1.0)
	var undo := get_undo_redo()
	undo.create_action("Set Water Zone")
	undo.add_do_property(builder, "water_fractions", Vector2(s, e))
	undo.add_undo_property(builder, "water_fractions", builder.water_fractions)
	undo.commit_action()
	_status.text = "Water zone: %.0f%% → %.0f%%." % [s * 100, e * 100]


func _on_copy_points() -> void:
	var builder := _selected_builder()
	if builder == null or builder.track_path == null:
		_status.text = "Select a TrackBuilder with a track_path first."
		return
	var curve := builder.track_path.curve
	var from := int(_copy_start.value)
	var to := int(_copy_end.value)
	if from >= to or to >= curve.point_count:
		_status.text = "Invalid range. from < to < point_count required."
		return
	_clipboard_points.clear()
	for i in range(from, to + 1):
		_clipboard_points.append({
			"pos": curve.get_point_position(i),
			"in": curve.get_point_in(i),
			"out": curve.get_point_out(i),
		})
	_status.text = "Copied %d points." % _clipboard_points.size()


func _on_paste_points(mirror: bool) -> void:
	if _clipboard_points.is_empty():
		_status.text = "Nothing in clipboard. Copy first."
		return
	var builder := _selected_builder()
	if builder == null or builder.track_path == null:
		_status.text = "Select a TrackBuilder with a track_path first."
		return
	var curve := builder.track_path.curve
	var last_pos := curve.get_point_position(curve.point_count - 1) if curve.point_count > 0 else Vector3.ZERO
	var first_clip := Vector3(_clipboard_points[0]["pos"])
	var offset := last_pos - first_clip
	var undo := get_undo_redo()
	undo.create_action("Paste Points%s" % (" Mirrored" if mirror else ""))
	for entry in _clipboard_points:
		var p := Vector3(entry["pos"]) + offset
		var ti := Vector3(entry["in"])
		var to := Vector3(entry["out"])
		if mirror:
			p.x = -p.x
			ti.x = -ti.x
			to.x = -to.x
		undo.add_do_method(curve, "add_point", p, ti, to)
		undo.add_undo_method(curve, "remove_point", curve.point_count)
	undo.commit_action()
	_status.text = "Pasted %d points%s." % [_clipboard_points.size(), " (mirrored)" if mirror else ""]


# ── Import / export ───────────────────────────────────────────────────────────

func _on_export() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	_export_dialog.current_path = _json_path.text
	_export_dialog.popup_centered_ratio(0.6)


func _on_export_file_selected(path: String) -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	_json_path.text = path
	_status.text = "Route exported." if builder.export_route(path) else "Export failed."


func _on_import() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	_import_dialog.current_path = _json_path.text
	_import_dialog.popup_centered_ratio(0.6)


func _on_import_file_selected(path: String) -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	_json_path.text = path
	_status.text = "Route imported." if builder.import_route(path) else "Import failed."


# ── Restore defaults ──────────────────────────────────────────────────────────

func _on_restore_defaults() -> void:
	_restore_dialog.popup_centered()


func _restore_defaults() -> void:
	var from_dir := "res://scenes/profiles/defaults"
	var to_dir := "res://scenes/profiles"
	var dir := DirAccess.open(from_dir)
	if dir == null:
		_status.text = "No defaults folder at %s." % from_dir
		return
	var copied := 0
	dir.list_dir_begin()
	var file_name := dir.get_next()
	while file_name != "":
		if not dir.current_is_dir() and file_name.ends_with(".tres"):
			if _copy_text_file(from_dir.path_join(file_name), to_dir.path_join(file_name)):
				copied += 1
		file_name = dir.get_next()
	dir.list_dir_end()
	get_editor_interface().get_resource_filesystem().scan()
	_status.text = "Restored %d default profile files." % copied


# ── Camber ────────────────────────────────────────────────────────────────────

func _on_set_camber() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var before := builder.get_cambers_copy()
	builder.set_point_camber(int(_index.value), _camber_spin.value)
	var after := builder.get_cambers_copy()
	var undo := get_undo_redo()
	undo.create_action("Set Camber at Point")
	undo.add_do_method(builder, "set_cambers_snapshot", after)
	undo.add_undo_method(builder, "set_cambers_snapshot", before)
	undo.commit_action()
	_status.text = "Camber %.1f° set at point %d." % [_camber_spin.value, int(_index.value)]


func _on_set_all_camber() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var before := builder.get_cambers_copy()
	builder.set_all_camber(_camber_spin.value)
	var after := builder.get_cambers_copy()
	var undo := get_undo_redo()
	undo.create_action("Set All Camber")
	undo.add_do_method(builder, "set_cambers_snapshot", after)
	undo.add_undo_method(builder, "set_cambers_snapshot", before)
	undo.commit_action()
	_status.text = "All camber set to %.1f°." % _camber_spin.value


# ── Guard rails ───────────────────────────────────────────────────────────────

func _on_toggle_guard_rails(enable: bool) -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var undo := get_undo_redo()
	undo.create_action("%s Guard Rails" % ("Enable" if enable else "Disable"))
	undo.add_do_property(builder, "guard_rails_enabled", enable)
	undo.add_do_property(builder, "guard_rail_height", _rail_height_spin.value)
	undo.add_undo_property(builder, "guard_rails_enabled", builder.guard_rails_enabled)
	undo.add_undo_property(builder, "guard_rail_height", builder.guard_rail_height)
	undo.commit_action()
	_status.text = "Guard rails %s (height %.1fm)." % ["enabled" if enable else "disabled", _rail_height_spin.value]


# ── Auto checkpoints ──────────────────────────────────────────────────────────

func _on_auto_checkpoints() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var n := int(_auto_cp_count.value)
	var fractions: Array = []
	for i in n:
		fractions.append(snappedf(float(i + 1) / float(n + 1), 0.01))
	var before := builder.get_checkpoints_copy()
	builder.set_checkpoints_snapshot(fractions)
	var after := builder.get_checkpoints_copy()
	var undo := get_undo_redo()
	undo.create_action("Distribute Checkpoints")
	undo.add_do_method(builder, "set_checkpoints_snapshot", after)
	undo.add_undo_method(builder, "set_checkpoints_snapshot", before)
	undo.commit_action()
	_status.text = "Distributed %d checkpoints evenly." % n


# ── Stage metadata ────────────────────────────────────────────────────────────

func _on_read_metadata() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	_meta_name.text = builder.stage_display_name
	_meta_par.value = builder.par_time_seconds
	_meta_desc.text = builder.stage_description
	_status.text = "Metadata read from stage."


func _on_apply_metadata() -> void:
	var builder := _selected_builder()
	if builder == null:
		_status.text = "Select a TrackBuilder first."
		return
	var undo := get_undo_redo()
	undo.create_action("Apply Stage Metadata")
	undo.add_do_property(builder, "stage_display_name", _meta_name.text)
	undo.add_do_property(builder, "par_time_seconds", _meta_par.value)
	undo.add_do_property(builder, "stage_description", _meta_desc.text)
	undo.add_undo_property(builder, "stage_display_name", builder.stage_display_name)
	undo.add_undo_property(builder, "par_time_seconds", builder.par_time_seconds)
	undo.add_undo_property(builder, "stage_description", builder.stage_description)
	undo.commit_action()
	_status.text = "Metadata applied to stage."


# ── Restore / file utils ──────────────────────────────────────────────────────

func _copy_text_file(from: String, to: String) -> bool:
	if not FileAccess.file_exists(from):
		return false
	var source := FileAccess.open(from, FileAccess.READ)
	if source == null:
		return false
	var text := source.get_as_text()
	source.close()
	var target := FileAccess.open(to, FileAccess.WRITE)
	if target == null:
		return false
	target.store_string(text)
	target.close()
	return true
