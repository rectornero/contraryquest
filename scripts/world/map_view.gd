extends Node2D
## Draws one map from its character grid (data/maps/<grid>.txt). GREYBOX: flat colours stand in
## until the approved tile art lands; the grid, walls and doors stay the same when it does.

const TILE := 48
const COLORS := {
	".": Color(0.55, 0.68, 0.38), ",": Color(0.78, 0.69, 0.50), "p": Color(0.72, 0.70, 0.64),
	"F": Color(0.80, 0.72, 0.36), "f": Color(0.74, 0.60, 0.44), "d": Color(0.50, 0.36, 0.24),
	"~": Color(0.33, 0.52, 0.70), "x": Color(0.42, 0.33, 0.24), "=": Color(0.60, 0.46, 0.30),
	"T": Color(0.24, 0.40, 0.22), "h": Color(0.86, 0.80, 0.68), "r": Color(0.62, 0.30, 0.24),
	"w": Color(0.36, 0.26, 0.20), "c": Color(0.46, 0.34, 0.26), "t": Color(0.56, 0.40, 0.28),
}
const WALK := ".,pFfd="

var grid: Array[String] = []
var size := Vector2i.ZERO


func load_grid(name: String) -> void:
	grid.clear()
	for line in FileAccess.get_file_as_string("res://data/maps/%s.txt" % name).split("\n"):
		if line.strip_edges() != "":
			grid.append(line)
	size = Vector2i(grid[0].length() if grid.size() > 0 else 0, grid.size())
	queue_redraw()


func char_at(c: Vector2i) -> String:
	if c.y < 0 or c.y >= grid.size() or c.x < 0 or c.x >= grid[c.y].length():
		return "#"
	var ch := grid[c.y][c.x]
	if ch == "x" and Game.switch_on("BridgeFixed"):
		return "="
	return ch


func walkable(c: Vector2i) -> bool:
	return WALK.contains(char_at(c))


func _draw() -> void:
	for y in size.y:
		for x in size.x:
			var ch := char_at(Vector2i(x, y))
			var r := Rect2(x * TILE, y * TILE, TILE, TILE)
			draw_rect(r, COLORS.get(ch, Color.MAGENTA))
			if ch == "~":
				draw_line(r.position + Vector2(8, 30), r.position + Vector2(40, 26), Color(1, 1, 1, 0.25), 2)
			elif ch == "T":
				draw_rect(r.grow(-4), Color(0.18, 0.31, 0.17))
			elif ch == "x":
				draw_line(r.position + Vector2(6, 6), r.end - Vector2(6, 6), Color(0.2, 0.12, 0.08), 3)
			draw_rect(r, Color(0, 0, 0, 0.06), false, 1)
