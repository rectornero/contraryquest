extends Node2D
## The gold pin over whoever or wherever the current hint points to. It bobs gently.

var _t := 0.0


func _process(dt: float) -> void:
	if visible:
		_t += dt
		queue_redraw()


func _draw() -> void:
	var y := -sin(_t * 3.0) * 4.0 - 22
	var pts := PackedVector2Array([Vector2(0, y + 14), Vector2(-10, y), Vector2(0, y - 12), Vector2(10, y)])
	draw_colored_polygon(pts, Ink.GOLD)
	draw_polyline(pts + PackedVector2Array([pts[0]]), Color(0.35, 0.22, 0.05), 2)
