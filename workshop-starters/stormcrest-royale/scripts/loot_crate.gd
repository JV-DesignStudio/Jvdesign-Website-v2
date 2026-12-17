extends StaticBody3D
## Searchable supply crate. Open with E to reveal one loot item beside it.

var opened := false
var _lid: Node3D
var _lid_target := 0.0


func _ready() -> void:
	add_to_group("loot_crate")
	set_process(false)
	collision_layer = 1
	collision_mask = 0
	var shape := BoxShape3D.new()
	shape.size = Vector3(1.1, 0.9, 1.1)
	var col := CollisionShape3D.new()
	col.shape = shape
	col.position = Vector3(0, 0.45, 0)
	add_child(col)
	var body := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(1.1, 0.9, 1.1)
	body.mesh = bm
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(0.58, 0.4, 0.24)
	bmat.roughness = 0.8
	body.material_override = bmat
	body.position = Vector3(0, 0.45, 0)
	add_child(body)
	# Metal bands
	for y in [0.2, 0.7]:
		var band := MeshInstance3D.new()
		var bmesh := BoxMesh.new()
		bmesh.size = Vector3(1.16, 0.1, 1.16)
		band.mesh = bmesh
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(0.28, 0.3, 0.35)
		mat.metallic = 0.4
		band.material_override = mat
		band.position = Vector3(0, y, 0)
		add_child(band)
	_lid = Node3D.new()
	_lid.position = Vector3(0, 0.9, -0.55)
	add_child(_lid)
	var lid_mesh := MeshInstance3D.new()
	var lm := BoxMesh.new()
	lm.size = Vector3(1.16, 0.12, 1.16)
	lid_mesh.mesh = lm
	var lmat := StandardMaterial3D.new()
	lmat.albedo_color = Color(0.7, 0.5, 0.3)
	lmat.roughness = 0.7
	lid_mesh.material_override = lmat
	lid_mesh.position = Vector3(0, 0.04, 0.58)
	_lid.add_child(lid_mesh)
	var latch := MeshInstance3D.new()
	var latch_mesh := BoxMesh.new()
	latch_mesh.size = Vector3(0.22, 0.16, 0.08)
	latch.mesh = latch_mesh
	var latch_mat := StandardMaterial3D.new()
	latch_mat.albedo_color = Color(0.95, 0.78, 0.32)
	latch_mat.metallic = 0.5
	latch.material_override = latch_mat
	latch.position = Vector3(0, 0.9, 0.58)
	add_child(latch)


func open(game_ref) -> bool:
	if opened:
		return false
	opened = true
	_lid_target = -1.9
	set_process(true)
	if game_ref and game_ref.loot_manager:
		var data: Dictionary = game_ref.loot_manager.roll_loot(game_ref.rng, 1)
		var away := Vector3(1.2, 0.1, 0.0)
		if game_ref.player and is_instance_valid(game_ref.player):
			var dir: Vector3 = global_position - game_ref.player.global_position
			dir.y = 0.0
			if dir.length() > 0.1:
				away = dir.normalized() * 1.15 + Vector3(0, 0.1, 0)
		game_ref.loot_manager.spawn_loot(global_position + away, data)
		Sound.play("pickup", -4.0)
		if game_ref.hud:
			var rarity_info: Dictionary = Weapons.rarity(int(data.get("rarity", 0)))
			game_ref.hud.show_message("Crate: %s" % str(data.get("display_name", "loot")), rarity_info["color"])
	return true


func _process(delta: float) -> void:
	if _lid:
		_lid.rotation.x = lerp_angle(_lid.rotation.x, _lid_target, 1.0 - exp(-10.0 * delta))
		if absf(_lid.rotation.x - _lid_target) < 0.01:
			_lid.rotation.x = _lid_target
			set_process(false)
