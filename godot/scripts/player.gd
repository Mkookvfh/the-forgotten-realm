extends CharacterBody3D

@export var move_speed: float = 5.0
@export var jump_velocity: float = 4.5
@export var look_sensitivity: float = 0.004

var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")
var mobile_move: Vector2 = Vector2.ZERO
var camera_yaw: float = 0.0
var camera_pitch: float = -0.15

@onready var camera_pivot: Node3D = $CameraPivot

func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= gravity * delta

	if Input.is_action_just_pressed("ui_accept") and is_on_floor():
		velocity.y = jump_velocity

	var input_vector := mobile_move
	if input_vector.length() < 0.01:
		input_vector = Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")

	var basis := camera_pivot.global_transform.basis
	var forward := -basis.z
	var right := basis.x
	var direction := (right * input_vector.x + forward * input_vector.y)
	direction.y = 0.0
	direction = direction.normalized()

	velocity.x = direction.x * move_speed
	velocity.z = direction.z * move_speed
	move_and_slide()

	if direction.length() > 0.1:
		rotation.y = lerp_angle(rotation.y, atan2(-direction.x, -direction.z), delta * 8.0)

func apply_camera_drag(delta_pixels: Vector2) -> void:
	camera_yaw -= delta_pixels.x * look_sensitivity
	camera_pitch = clamp(camera_pitch - delta_pixels.y * look_sensitivity, -0.9, 0.35)
	camera_pivot.rotation = Vector3(camera_pitch, camera_yaw, 0.0)

func set_mobile_move(value: Vector2) -> void:
	mobile_move = value.limit_length(1.0)

func mobile_jump() -> void:
	if is_on_floor():
		velocity.y = jump_velocity
