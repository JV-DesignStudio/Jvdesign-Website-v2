extends Resource
class_name PropPack
## prop_pack.gd - a swappable set of roadside prop scenes.
##
## Make a copy of default_prop_pack.tres, point the fields at your own scenes,
## and assign it to a StageProfile (or a TrackBuilder) to reskin a whole stage
## without touching any code.

@export_group("Scenery")
@export var pine_tree: PackedScene
@export var rock: PackedScene
@export var bush: PackedScene
@export var tire_stack: PackedScene
@export var barrel: PackedScene
@export var hay_bale: PackedScene
@export var fence: PackedScene
@export var marker_post: PackedScene
@export var mountain: PackedScene

@export_group("Gameplay props")
@export var ramp: PackedScene
@export var ragdoll: PackedScene
