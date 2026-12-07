extends Area3D
class_name NitroCanister
## Collectible nitro boost canister. Drive through it to gain a full nitro charge.
## Place under a stage's Decorations node. Respawns after respawn_time seconds.

@export var respawn_time := 20.0
@export var rotation_speed := 1.5

var _collected := false
var _mesh: MeshInstance3D
var _light: OmniLight3D
var _respawn_timer := 0.0

func _ready() -> void:
	add_to_group("nitro_canister")
	body_entered.connect(_on_body_entered)
	_build_visuals()

func _build_visuals() -> void:
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.28
	cyl.bottom_radius = 0.28
	cyl.height = 0.65
	cyl.radial_segments = 10
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.1, 0.9, 0.3, 1)
	mat.emission_enabled = true
	mat.emission = Color(0.05, 0.6, 0.15, 1)
	mat.emission_energy_multiplier = 2.5
	mat.roughness = 0.3
	cyl.material = mat

	_mesh = MeshInstance3D.new()
	_mesh.mesh = cyl
	_mesh.position.y = 0.5
	add_child(_mesh)

	_light = OmniLight3D.new()
	_light.light_color = Color(0.1, 1.0, 0.3)
	_light.light_energy = 1.5
	_light.omni_range = 4.0
	_light.position.y = 0.5
	add_child(_light)

	var shape := CylinderShape3D.new()
	shape.radius = 0.9
	shape.height = 1.5
	var col := CollisionShape3D.new()
	col.shape = shape
	col.position.y = 0.5
	add_child(col)

func _process(delta: float) -> void:
	if _mesh != null and not _collected:
		_mesh.rotate_y(rotation_speed * delta)
	if _collected:
		_respawn_timer -= delta
		if _respawn_timer <= 0.0:
			_collected = false
			if _mesh != null:
				_mesh.visible = true
			if _light != null:
				_light.visible = true
			monitoring = true

func _on_body_entered(body: Node) -> void:
	if _collected:
		return
	if body is RallyCar:
		_collected = true
		if _mesh != null:
			_mesh.visible = false
		if _light != null:
			_light.visible = false
		monitoring = false
		_respawn_timer = respawn_time
		(body as RallyCar).collect_nitro()
