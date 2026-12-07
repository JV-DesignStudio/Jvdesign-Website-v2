extends Node3D
class_name Ragdoll
## ragdoll.gd - a blocky low-poly spectator made of physics parts.
##
## HOW THE RAGDOLL WORKS
## ---------------------
## The scene is made from eleven RigidBody3D blocks:
##   hips, torso, head, two upper arms, two lower arms, two thighs, two shins.
##
## PinJoint3D nodes sit at the neck, waist, shoulders, elbows, hips and knees.
## A pin joint is a ball-and-socket: it holds two parts together but lets them
## swing. That is exactly what makes a ragdoll flop.
##
## The parts start FROZEN, so the spectator stands still like a statue.
## An Area3D trigger watches for the player car. When the car arrives we
## unfreeze every part and give it a shove, then normal physics takes over.

@export var trigger: Area3D

## Every RigidBody3D that belongs to the ragdoll.
var _parts: Array[RigidBody3D] = []

## The frozen "standing" pose, saved so R can put the spectator back.
var _start_transforms: Array[Transform3D] = []

## True once the car has knocked this ragdoll over.
var _awake := false

func _ready() -> void:
	add_to_group("ragdoll")
	_collect_parts()

	if trigger == null:
		trigger = get_node_or_null("Trigger") as Area3D
	if trigger != null:
		trigger.body_entered.connect(_on_trigger_entered)

## Find the physical body parts and remember their starting pose.
## We only look at direct children: the trigger and the joints are ignored.
func _collect_parts() -> void:
	for child in get_children():
		if child is RigidBody3D:
			var body := child as RigidBody3D
			_parts.append(body)
			_start_transforms.append(body.transform)
			body.freeze = true
			body.add_to_group("ragdoll_part")

func _on_trigger_entered(body: Node3D) -> void:
	if body.is_in_group("player_car"):
		knock(body.global_position, body.linear_velocity)

## Unfreeze the body and push every part away from the car.
## from_position is where the car is; velocity is how fast it was going.
func knock(from_position: Vector3, velocity: Vector3) -> void:
	if _awake:
		return
	_awake = true

	# Faster car = bigger shove. Clamp it so a huge speed does not launch the
	# spectator into space.
	var force := clampf(velocity.length() * 1.2, 3.0, 20.0)

	for body in _parts:
		body.freeze = false

		# Push outwards on the ground plane, with a little lift so the figure
		# tumbles instead of sliding like a box.
		var away := body.global_position - from_position
		away.y = 0.0
		var direction := away.normalized() if away.length() > 0.01 else Vector3.UP
		var impulse := (direction + Vector3.UP * 0.8) * force * body.mass * 0.35
		body.apply_central_impulse(impulse)

		# A random spin makes every crash look a little different.
		var spin := Vector3(_random_axis(), _random_axis(), _random_axis())
		body.apply_torque_impulse(spin * force * 0.12)

## Put the ragdoll back into its frozen standing pose.
## StageTimer calls this when the player presses R.
func reset_pose() -> void:
	_awake = false
	for i in _parts.size():
		var body := _parts[i]
		body.freeze = true
		body.transform = _start_transforms[i]
		body.linear_velocity = Vector3.ZERO
		body.angular_velocity = Vector3.ZERO

func _random_axis() -> float:
	return randf_range(-1.0, 1.0)
