extends Node2D
## A person or a thing on the map. GREYBOX token (a disc with an initial) until the walking
## sprites from the art sample are approved.

const TILE := 48
signal arrived

var who := ""
var cell := Vector2i.ZERO
var facing := Vector2i.DOWN
var is_object := false
var tint := Color(0.85, 0.42, 0.30)
var moving := false
var _tw: Tween


func setup(name: String, at: Vector2i, face := Vector2i.DOWN, object := false) -> void:
	who = name
	cell = at
	facing = face
	is_object = object
	position = Vector2(at) * TILE + Vector2(TILE, TILE) / 2.0
	tint = Color.from_hsv(fmod(float(hash(name) % 1000) / 1000.0, 1.0), 0.45, 0.85)
	queue_redraw()


func step_to(c: Vector2i, secs := 0.14) -> void:
	facing = c - cell
	cell = c
	moving = true
	queue_redraw()
	if _tw:
		_tw.kill()
	_tw = create_tween()
	_tw.tween_property(self, "position", Vector2(c) * TILE + Vector2(TILE, TILE) / 2.0, secs)
	await _tw.finished
	moving = false
	arrived.emit()


func face(dir: Vector2i) -> void:
	if dir != Vector2i.ZERO:
		facing = dir
		queue_redraw()


func _draw() -> void:
	if is_object:
		draw_rect(Rect2(-18, -18, 36, 36), Color(0.45, 0.30, 0.18))
		draw_rect(Rect2(-18, -18, 36, 36), Color(0.15, 0.09, 0.05), false, 2)
		return
	draw_circle(Vector2(0, 4), 17, Color(0, 0, 0, 0.2))
	draw_circle(Vector2.ZERO, 16, tint)
	draw_arc(Vector2.ZERO, 16, 0, TAU, 24, Color(0.15, 0.09, 0.05), 2)
	draw_circle(Vector2(facing) * 11, 4, Color(0.15, 0.09, 0.05))
	var f := ThemeDB.fallback_font
	draw_string(f, Vector2(-7, 7), who.substr(0, 1), HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(0.1, 0.06, 0.03))
