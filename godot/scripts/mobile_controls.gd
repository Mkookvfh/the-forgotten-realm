extends Control

@export var joystick_radius: float = 90.0
@export var look_zone_start: float = 0.42

var player: CharacterBody3D
var move_touch_id: int = -1
var look_touch_id: int = -1
var joystick_origin: Vector2 = Vector2.ZERO
var joystick_vector: Vector2 = Vector2.ZERO
var jump_button_rect := Rect2()

func _ready() -> void:
	player = get_parent().get_parent().get_node("Player")
	mouse_filter = Control.MOUSE_FILTER_STOP

func _draw() -> void:
	var base := Vector2(150, size.y - 150)
	draw_circle(base, joystick_radius, Color(0.8, 0.85, 1.0, 0.14))
	draw_arc(base, joystick_radius, 0, TAU, 48, Color(0.8, 0.85, 1.0, 0.5), 3.0)
	draw_circle(base + joystick_vector * joystick_radius, 35, Color(0.8, 0.85, 1.0, 0.55))

	var jump_center := Vector2(size.x - 115, size.y - 125)
	draw_circle(jump_center, 58, Color(0.9, 0.75, 0.35, 0.35))
	draw_arc(jump_center, 58, 0, TAU, 40, Color(1.0, 0.9, 0.6, 0.8), 3.0)
	draw_string(ThemeDB.fallback_font, jump_center + Vector2(-25, 8), "JUMP", HORIZONTAL_ALIGNMENT_CENTER, 50, 20, Color.WHITE)

func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			var jump_center := Vector2(size.x - 115, size.y - 125)
			if event.position.distance_to(jump_center) < 60:
				player.mobile_jump()
				return
			if event.position.x < size.x * look_zone_start and move_touch_id == -1:
				move_touch_id = event.index
				joystick_origin = Vector2(150, size.y - 150)
			elif look_touch_id == -1:
				look_touch_id = event.index
		else:
			if event.index == move_touch_id:
				move_touch_id = -1
				joystick_vector = Vector2.ZERO
				player.set_mobile_move(Vector2.ZERO)
				queue_redraw()
			if event.index == look_touch_id:
				look_touch_id = -1

	elif event is InputEventScreenDrag:
		if event.index == move_touch_id:
			joystick_vector = ((event.position - joystick_origin) / joystick_radius).limit_length(1.0)
			player.set_mobile_move(Vector2(joystick_vector.x, -joystick_vector.y))
			queue_redraw()
		elif event.index == look_touch_id:
			player.apply_camera_drag(event.relative)
