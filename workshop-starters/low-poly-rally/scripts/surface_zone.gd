extends Area3D
class_name SurfaceZone
## surface_zone.gd - paint a grip override onto a section of the stage.
##
## HOW TO USE
## ----------
## Place a SurfaceZone node in a stage scene. The CollisionShape3D child defines
## the footprint of the zone. Any RallyCar that drives through it will have its
## surface grip replaced for the duration of the overlap.
##
## This is the artist-friendly surface painter: you can box-paint mud patches,
## ice sections or wet tarmac without touching the physics material on the road.
##
## SETTINGS
##   surface_grip  - grip multiplier (0.1 = ice, 0.55 = mud, 1.0 = tarmac)
##   surface_name  - human label shown in the editor (no effect at runtime)

@export_group("Surface")
## Grip multiplier while inside this zone (0.1 = ice, 1.0 = dry tarmac).
@export_range(0.1, 1.5, 0.05) var surface_grip := 0.55
## Human-readable label (mud, ice, wet, gravel …). No runtime effect.
@export var surface_name := "mud"

func _ready() -> void:
	body_entered.connect(_on_body_entered)
	body_exited.connect(_on_body_exited)

func _on_body_entered(body: Node3D) -> void:
	if body.has_method("enter_surface_zone"):
		body.enter_surface_zone(self)

func _on_body_exited(body: Node3D) -> void:
	if body.has_method("exit_surface_zone"):
		body.exit_surface_zone(self)
