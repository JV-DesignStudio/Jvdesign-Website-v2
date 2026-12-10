extends Node3D

const ROUTE_PATH := "user://custom_rally_map.json"
const ROAD_Y := 2.8
const MAX_UNDO := 24

var _builder: TrackBuilder
var _path: Path3D
var _camera: Camera3D
var _markers: Node3D
var _selected_marker: MeshInstance3D
var _marker_mesh: SphereMesh
var _marker_mat: StandardMaterial3D

var _cam_target := Vector3(0.0, ROAD_Y, -60.0)
var _cam_yaw := 0.0
var _cam_pitch := deg_to_rad(54.0)
var _cam_dist := 420.0
var _orbiting := false
var _dragging := false
var _drag_index := -1
var _selected := -1
var _dirty := false
var _rebuild_timer := 0.0
var _undo: Array[Curve3D] = []

var _status: Label
var _stats: Label
var _height_slider: HSlider
var _width_slider: HSlider


func _ready() -> void:
	_setup_world()
	_setup_track()
	_setup_markers()
	_setup_camera()
	_build_ui()
	_load_saved_or_default()
	_frame_route()
	_refresh_all()


func _process(delta: float) -> void:
	if not _dirty:
		return
	_rebuild_timer += delta
	if _rebuild_timer < 0.12:
		return
	_dirty = false
	_rebuild_now()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var button := event as InputEventMouseButton
		match button.button_index:
			MOUSE_BUTTON_LEFT:
				if button.pressed:
					_on_pointer_down(button.position)
				else:
					_dragging = false
					_drag_index = -1
			MOUSE_BUTTON_RIGHT, MOUSE_BUTTON_MIDDLE:
				_orbiting = button.pressed
			MOUSE_BUTTON_WHEEL_UP:
				if button.pressed:
					_zoom(0.9)
			MOUSE_BUTTON_WHEEL_DOWN:
				if button.pressed:
					_zoom(1.1)
	elif event is InputEventMouseMotion:
		var motion := event as InputEventMouseMotion
		if _dragging and _drag_index >= 0:
			_move_point_to_screen(_drag_index, motion.position)
		elif _orbiting:
			_cam_yaw -= motion.relative.x * 0.01
			_cam_pitch = clampf(_cam_pitch - motion.relative.y * 0.01, deg_to_rad(15.0), deg_to_rad(85.0))
			_update_camera()


func _setup_world() -> void:
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.16, 0.3, 0.5, 1)
	sky_mat.sky_horizon_color = Color(0.7, 0.78, 0.84, 1)
	sky_mat.ground_horizon_color = Color(0.6, 0.62, 0.58, 1)
	sky_mat.ground_bottom_color = Color(0.16, 0.2, 0.16, 1)

	var sky := Sky.new()
	sky.sky_material = sky_mat

	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.9
	env.fog_enabled = false

	var world := WorldEnvironment.new()
	world.name = "WorldEnvironment"
	world.environment = env
	add_child(world)

	var sun := DirectionalLight3D.new()
	sun.name = "Sun"
	sun.rotation_degrees = Vector3(-52, -32, 0)
	sun.light_color = Color(1, 0.95, 0.86, 1)
	sun.light_energy = 1.15
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 240.0
	add_child(sun)

	var fill := DirectionalLight3D.new()
	fill.name = "FillLight"
	fill.rotation_degrees = Vector3(-38, 148, 0)
	fill.light_color = Color(0.65, 0.75, 0.9, 1)
	fill.light_energy = 0.35
	add_child(fill)

	var ground := StaticBody3D.new()
	ground.name = "Ground"
	ground.position = Vector3(0, -0.15, 0)

	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(1800, 0.2, 1800)
	shape.shape = box
	ground.add_child(shape)

	var mesh := MeshInstance3D.new()
	var box_mesh := BoxMesh.new()
	box_mesh.size = Vector3(1800, 0.2, 1800)
	var ground_mat := StandardMaterial3D.new()
	ground_mat.albedo_color = Color(0.2, 0.34, 0.16, 1)
	box_mesh.material = ground_mat
	mesh.mesh = box_mesh
	ground.add_child(mesh)
	add_child(ground)


func _setup_track() -> void:
	_builder = TrackBuilder.new()
	_builder.name = "TrackBuilder"
	_builder.road_width = 16.0
	_builder.sample_step = 6.0
	_builder.shoulder_width = 14.0
	_builder.auto_smooth_handles = true
	_builder.world_seed = 20261210
	_set_edit_counts()

	_path = Path3D.new()
	_path.name = "TrackPath"
	_path.curve = _default_curve()
	_builder.add_child(_path)
	_builder.track_path = _path
	add_child(_builder)


func _set_edit_counts() -> void:
	_builder.tree_count = 40
	_builder.rock_count = 24
	_builder.bush_count = 36
	_builder.tire_stack_count = 10
	_builder.barrel_count = 8
	_builder.hay_bale_count = 12
	_builder.fence_count = 18
	_builder.marker_posts_per_side = 30
	_builder.mountain_count = 0


func _set_race_counts() -> void:
	_builder.tree_count = 150
	_builder.rock_count = 80
	_builder.bush_count = 90
	_builder.tire_stack_count = 22
	_builder.barrel_count = 18
	_builder.hay_bale_count = 28
	_builder.fence_count = 45
	_builder.marker_posts_per_side = 60
	_builder.mountain_count = 12


func _default_curve() -> Curve3D:
	var points := [
		Vector3(0, ROAD_Y, 90),
		Vector3(95, ROAD_Y, 45),
		Vector3(120, ROAD_Y, -50),
		Vector3(45, ROAD_Y, -125),
		Vector3(-60, ROAD_Y, -125),
		Vector3(-125, ROAD_Y, -45),
		Vector3(-100, ROAD_Y, 50),
		Vector3(-25, ROAD_Y, 100),
	]
	var curve := Curve3D.new()
	curve.bake_interval = 1.0
	for point in points:
		curve.add_point(point)
	return curve


func _setup_markers() -> void:
	_markers = Node3D.new()
	_markers.name = "RouteMarkers"
	add_child(_markers)

	_marker_mesh = SphereMesh.new()
	_marker_mesh.radius = 3.4
	_marker_mesh.height = 6.8
	_marker_mat = StandardMaterial3D.new()
	_marker_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_marker_mat.albedo_color = Color(0.35, 0.9, 0.95, 1)

	_selected_marker = MeshInstance3D.new()
	_selected_marker.name = "SelectedPoint"
	var selected_mesh := SphereMesh.new()
	selected_mesh.radius = 5.0
	selected_mesh.height = 10.0
	_selected_marker.mesh = selected_mesh
	var selected_mat := StandardMaterial3D.new()
	selected_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	selected_mat.albedo_color = Color(1.0, 0.85, 0.2, 1)
	_selected_marker.material_override = selected_mat
	_selected_marker.visible = false
	add_child(_selected_marker)


func _setup_camera() -> void:
	_camera = Camera3D.new()
	_camera.name = "Camera3D"
	_camera.current = true
	_camera.fov = 55.0
	_camera.far = 4000.0
	add_child(_camera)
	_update_camera()


func _update_camera() -> void:
	if _camera == null:
		return
	var dir := Vector3(
		sin(_cam_yaw) * cos(_cam_pitch),
		sin(_cam_pitch),
		cos(_cam_yaw) * cos(_cam_pitch)
	)
	_camera.global_position = _cam_target + dir * _cam_dist
	_camera.look_at(_cam_target, Vector3.UP)


func _build_ui() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 10
	add_child(layer)

	var panel := PanelContainer.new()
	panel.anchor_left = 0.0
	panel.anchor_top = 0.0
	panel.anchor_right = 0.0
	panel.anchor_bottom = 1.0
	panel.offset_left = 14.0
	panel.offset_top = 14.0
	panel.offset_right = 354.0
	panel.offset_bottom = -14.0

	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.045, 0.06, 0.08, 0.92)
	style.corner_radius_top_left = 12
	style.corner_radius_top_right = 12
	style.corner_radius_bottom_left = 12
	style.corner_radius_bottom_right = 12
	style.content_margin_left = 12
	style.content_margin_right = 12
	style.content_margin_top = 12
	style.content_margin_bottom = 12
	panel.add_theme_stylebox_override("panel", style)
	layer.add_child(panel)

	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(300, 0)
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	panel.add_child(scroll)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(box)

	var title := Label.new()
	title.text = "MAP MAKER"
	title.add_theme_font_size_override("font_size", 26)
	box.add_child(title)

	var hint := Label.new()
	hint.text = "Click the ground to add a point. Drag a point to move it. Right-drag to look around."
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint.modulate = Color(0.75, 0.82, 0.9)
	box.add_child(hint)

	_stats = Label.new()
	_stats.modulate = Color(0.65, 0.9, 0.85)
	box.add_child(_stats)

	box.add_child(HSeparator.new())

	var action_row := HBoxContainer.new()
	action_row.add_theme_constant_override("separation", 6)
	box.add_child(action_row)

	var drive := _make_button("Test Drive", _on_test_drive)
	drive.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	drive.add_theme_font_size_override("font_size", 18)
	action_row.add_child(drive)

	var menu := _make_button("Menu", _on_menu)
	menu.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	action_row.add_child(menu)

	_status = Label.new()
	_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_status.modulate = Color(0.9, 0.8, 0.6)
	box.add_child(_status)

	box.add_child(HSeparator.new())

	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	box.add_child(grid)
	grid.add_child(_make_button("Add point", _append_point_ahead))
	grid.add_child(_make_button("Undo", _on_undo))
	grid.add_child(_make_button("Delete point", _on_delete))
	grid.add_child(_make_button("Smooth hills", _on_smooth))
	grid.add_child(_make_button("Flatten", _on_flatten))
	grid.add_child(_make_button("New track", _on_new))
	grid.add_child(_make_button("Hairpin", _insert_hairpin))
	grid.add_child(_make_button("Chicane", _insert_chicane))
	grid.add_child(_make_button("Jump", _insert_jump))
	grid.add_child(_make_button("Checkpoints", _on_checkpoints))
	grid.add_child(_make_button("Save", _on_save))
	grid.add_child(_make_button("Load", _on_load))

	box.add_child(HSeparator.new())

	_width_slider = _add_slider(box, "Road width", 8.0, 30.0, 0.5, _builder.road_width, _on_width_changed)
	_height_slider = _add_slider(box, "Hill height", 0.0, 40.0, 0.5, ROAD_Y, _on_height_changed)
	if _height_slider != null:
		_height_slider.drag_started.connect(_push_undo)

	box.add_child(HSeparator.new())

	var cam_row := HBoxContainer.new()
	cam_row.add_theme_constant_override("separation", 6)
	box.add_child(cam_row)
	cam_row.add_child(_make_button("Rotate left", _rotate_left))
	cam_row.add_child(_make_button("Rotate right", _rotate_right))
	cam_row.add_child(_make_button("Zoom +", _zoom_in))
	cam_row.add_child(_make_button("Zoom -", _zoom_out))
	box.add_child(_make_button("Frame route", _frame_route))


func _make_button(text: String, action: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(0, 34)
	button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	button.pressed.connect(action)
	return button


func _add_slider(parent: VBoxContainer, label_text: String, minv: float, maxv: float, step: float, value: float, action: Callable) -> HSlider:
	var row := VBoxContainer.new()
	row.add_theme_constant_override("separation", 2)
	parent.add_child(row)

	var label := Label.new()
	label.text = label_text
	row.add_child(label)

	var slider := HSlider.new()
	slider.min_value = minv
	slider.max_value = maxv
	slider.step = step
	slider.value = value
	slider.custom_minimum_size = Vector2(0, 24)
	slider.value_changed.connect(action)
	row.add_child(slider)
	return slider


func _load_saved_or_default() -> void:
	if FileAccess.file_exists(ROUTE_PATH) and _builder.import_route(ROUTE_PATH):
		_set_edit_counts()
		_rebuild_now()
		_selected = -1
		return
	_path.curve = _default_curve()
	_builder.rebuild()
	_selected = -1


func _frame_route() -> void:
	var curve := _path.curve
	if curve == null or curve.point_count == 0:
		return
	var min_point := Vector3(INF, INF, INF)
	var max_point := Vector3(-INF, -INF, -INF)
	for i in curve.point_count:
		var point := _path.to_global(curve.get_point_position(i))
		min_point = Vector3(minf(min_point.x, point.x), minf(min_point.y, point.y), minf(min_point.z, point.z))
		max_point = Vector3(maxf(max_point.x, point.x), maxf(max_point.y, point.y), maxf(max_point.z, point.z))
	var center := (min_point + max_point) * 0.5
	var span := maxf(max_point.x - min_point.x, max_point.z - min_point.z)
	_cam_target = Vector3(center.x, ROAD_Y, center.z)
	_cam_dist = clampf(span * 1.15 + 130.0, 180.0, 1600.0)
	_cam_yaw = 0.0
	_cam_pitch = deg_to_rad(54.0)
	_update_camera()


func _refresh_all() -> void:
	_update_markers()
	_update_stats()
	_update_height_slider()


func _rebuild_now() -> void:
	if _builder == null or not _builder.is_inside_tree():
		return
	_builder._fit_ground_to_route()
	_builder.rebuild()
	_update_markers()
	_update_stats()


func _queue_rebuild() -> void:
	_dirty = true
	_rebuild_timer = 0.0


func _on_pointer_down(screen_pos: Vector2) -> void:
	var hit = _screen_to_ground(screen_pos)
	if hit == null:
		return
	var local := _path.to_local(hit)
	var index := _nearest_point(local)
	if index >= 0:
		_selected = index
		_drag_index = index
		_dragging = true
		_push_undo()
		_update_height_slider()
		_update_markers()
		return
	_add_point_at(local)
	_dragging = true
	_drag_index = _selected
	_set_status("Point added. Drag it to shape the corner.")


func _screen_to_ground(screen_pos: Vector2):
	if _camera == null:
		return null
	var from := _camera.project_ray_origin(screen_pos)
	var dir := _camera.project_ray_normal(screen_pos)
	var plane := Plane(Vector3.UP, ROAD_Y)
	return plane.intersects_ray(from, dir)


func _nearest_point(local: Vector3) -> int:
	var curve := _path.curve
	if curve == null or curve.point_count == 0:
		return -1
	var best := -1
	var best_distance := INF
	for i in curve.point_count:
		var point := curve.get_point_position(i)
		var distance := Vector2(point.x - local.x, point.z - local.z).length()
		if distance < best_distance:
			best_distance = distance
			best = i
	var threshold := clampf(_cam_dist * 0.035, 6.0, 30.0)
	if best_distance <= threshold:
		return best
	return -1


func _move_point_to_screen(index: int, screen_pos: Vector2) -> void:
	var hit = _screen_to_ground(screen_pos)
	if hit == null:
		return
	var curve := _path.curve
	if curve == null or index < 0 or index >= curve.point_count:
		return
	var local := _path.to_local(hit)
	var point := curve.get_point_position(index)
	curve.set_point_position(index, Vector3(local.x, point.y, local.z))
	_queue_rebuild()
	_update_markers()


func _add_point_at(local: Vector3) -> void:
	_push_undo()
	var curve := _path.curve
	if curve == null:
		curve = Curve3D.new()
		_path.curve = curve
	curve.add_point(Vector3(local.x, ROAD_Y, local.z))
	_selected = curve.point_count - 1
	_rebuild_now()
	_update_height_slider()


func _push_undo() -> void:
	var curve := _path.curve if _path != null else null
	if curve == null:
		return
	_undo.append(curve.duplicate() as Curve3D)
	if _undo.size() > MAX_UNDO:
		_undo.pop_front()


func _update_markers() -> void:
	if _markers == null or _path == null or _path.curve == null:
		return
	var curve := _path.curve
	var count := curve.point_count
	while _markers.get_child_count() < count:
		var marker := MeshInstance3D.new()
		marker.mesh = _marker_mesh
		marker.material_override = _marker_mat
		_markers.add_child(marker)
	while _markers.get_child_count() > count:
		var extra := _markers.get_child(_markers.get_child_count() - 1)
		_markers.remove_child(extra)
		extra.queue_free()
	for i in count:
		var marker := _markers.get_child(i) as Node3D
		if marker != null:
			marker.global_position = _path.to_global(curve.get_point_position(i))
	if _selected >= 0 and _selected < count:
		_selected_marker.visible = true
		_selected_marker.global_position = _path.to_global(curve.get_point_position(_selected))
	else:
		_selected_marker.visible = false


func _update_stats() -> void:
	if _stats == null or _builder == null:
		return
	var length := _builder.get_route_length()
	var points := _builder.get_point_count()
	var elevation := _builder.get_elevation_range()
	var hills := maxf(elevation.y - elevation.x, 0.0)
	_stats.text = "%d points  -  %s  -  hills %.1f m" % [points, _format_length(length), hills]


func _format_length(length: float) -> String:
	if length <= 0.0:
		return "-- m"
	if length >= 1000.0:
		return "%0.2f km" % (length / 1000.0)
	return "%0.0f m" % length


func _update_height_slider() -> void:
	if _height_slider == null or _path == null or _path.curve == null:
		return
	var curve := _path.curve
	var valid := _selected >= 0 and _selected < curve.point_count
	_height_slider.editable = valid
	if valid:
		_height_slider.set_value_no_signal(curve.get_point_position(_selected).y)


func _set_status(text: String) -> void:
	if _status != null:
		_status.text = text


func _append_point_ahead() -> void:
	var curve := _path.curve
	if curve == null or curve.point_count == 0:
		_add_point_at(Vector3.ZERO)
		return
	var last := curve.get_point_position(curve.point_count - 1)
	var previous := curve.get_point_position(maxi(curve.point_count - 2, 0))
	var direction := last - previous
	direction.y = 0.0
	if direction.length() < 0.1:
		direction = Vector3(0, 0, -1)
	direction = direction.normalized() * 45.0
	_add_point_at(last + direction)


func _on_undo() -> void:
	if _undo.is_empty():
		_set_status("Nothing to undo.")
		return
	_path.curve = _undo.pop_back()
	_selected = mini(_selected, _path.curve.point_count - 1)
	_rebuild_now()
	_update_height_slider()
	_set_status("Undone.")


func _on_delete() -> void:
	var curve := _path.curve
	if curve == null:
		return
	if curve.point_count <= 2:
		_set_status("A track needs at least two points.")
		return
	var index := _selected if _selected >= 0 else curve.point_count - 1
	_push_undo()
	_builder.remove_point(index)
	_selected = mini(index, _builder.get_point_count() - 1)
	_refresh_all()
	_set_status("Point removed.")


func _on_smooth() -> void:
	_push_undo()
	_builder.smooth_hills()
	_refresh_all()
	_set_status("Hills smoothed.")


func _on_flatten() -> void:
	_push_undo()
	_builder.flatten_route()
	_refresh_all()
	_set_status("Hills flattened.")


func _on_new() -> void:
	_push_undo()
	_path.curve = _default_curve()
	_builder.point_width_scales = PackedFloat32Array()
	_builder.point_cambers = PackedFloat32Array()
	_selected = -1
	_rebuild_now()
	_frame_route()
	_refresh_all()
	_set_status("New track started.")


func _insert_hairpin() -> void:
	_insert_shape("hairpin")


func _insert_chicane() -> void:
	_insert_shape("chicane")


func _insert_jump() -> void:
	_insert_shape("jump")


func _insert_shape(shape: String) -> void:
	var curve := _path.curve
	if curve == null or curve.point_count < 2:
		return
	_push_undo()
	var index := _selected if _selected >= 0 else curve.point_count - 1
	_builder.insert_shape_after(index, shape, 60.0)
	_selected = _builder.get_point_count() - 1
	_refresh_all()
	_set_status("%s added." % shape.capitalize())


func _on_checkpoints() -> void:
	_push_undo()
	_builder.set_checkpoints_snapshot([0.2, 0.4, 0.6, 0.8])
	_set_status("Four checkpoints added.")


func _on_width_changed(value: float) -> void:
	if _builder == null:
		return
	_builder.road_width = value
	_builder.shoulder_width = maxf(8.0, value * 0.85)
	_queue_rebuild()


func _on_height_changed(value: float) -> void:
	if _selected < 0 or _path == null or _path.curve == null:
		return
	var curve := _path.curve
	if _selected >= curve.point_count:
		return
	var point := curve.get_point_position(_selected)
	curve.set_point_position(_selected, Vector3(point.x, value, point.z))
	_queue_rebuild()
	_update_markers()


func _rotate_left() -> void:
	_cam_yaw -= deg_to_rad(25.0)
	_update_camera()


func _rotate_right() -> void:
	_cam_yaw += deg_to_rad(25.0)
	_update_camera()


func _zoom_in() -> void:
	_zoom(0.8)


func _zoom_out() -> void:
	_zoom(1.25)


func _zoom(factor: float) -> void:
	_cam_dist = clampf(_cam_dist * factor, 90.0, 1600.0)
	_update_camera()


func _save_track() -> bool:
	_set_race_counts()
	var ok := _builder.export_route(ROUTE_PATH)
	_set_edit_counts()
	return ok


func _on_save() -> void:
	if _save_track():
		_set_status("Saved. Test Drive uses this track.")
	else:
		_set_status("Could not save the track.")


func _on_load() -> void:
	if not FileAccess.file_exists(ROUTE_PATH):
		_set_status("No saved track yet.")
		return
	_push_undo()
	if _builder.import_route(ROUTE_PATH):
		_set_edit_counts()
		_rebuild_now()
		_selected = -1
		_frame_route()
		_refresh_all()
		_set_status("Loaded your saved track.")
	else:
		_set_status("Could not load the saved track.")


func _on_test_drive() -> void:
	if not _save_track():
		_set_status("Could not save the track.")
		return
	SceneRouter.goto("res://scenes/rally_stage_edited.tscn")


func _on_menu() -> void:
	SceneRouter.goto("res://scenes/main_menu.tscn")
