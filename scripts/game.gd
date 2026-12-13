extends Node
## Game state: the Story Step, days, switches and the Satchel. Saved to one JSON file.
## Story Step numbering keeps the MV game's ranges (prologue 0-4000, Ep 1 5000-5800 ...).

signal step_changed(step: int)
signal items_changed
signal goal_changed(text: String)

const SAVE_PATH := "user://contraryquest-save.json"

var step := 0
var day := 1
var switches := {}
var items: Array[String] = []
var map_id := "NerosHouse"
var pos := Vector2i(6, 4)
var facing := Vector2i.DOWN
var seen_talks := {}


func reset() -> void:
	step = 0
	day = 1
	switches = {}
	items = []
	map_id = "NerosHouse"
	pos = Vector2i(6, 4)
	facing = Vector2i.DOWN
	seen_talks = {}


func set_step(n: int) -> void:
	if n == step:
		return
	step = n
	step_changed.emit(step)
	var h := Hints.for_step(step)
	if h.text != "":
		goal_changed.emit(h.text)


func has_item(n: String) -> bool:
	return items.has(n)


func give(n: String) -> void:
	items.append(n)
	items_changed.emit()


func take(n: String) -> void:
	items.erase(n)
	items_changed.emit()


func switch_on(n: String) -> bool:
	return switches.get(n, false)


func set_switch(n: String, on := true) -> void:
	switches[n] = on


func to_dict() -> Dictionary:
	return {"v": 1, "step": step, "day": day, "switches": switches, "items": items, "map": map_id,
		"pos": [pos.x, pos.y], "facing": [facing.x, facing.y], "seen": seen_talks}


func save_game() -> void:
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(to_dict()))


func has_save() -> bool:
	return FileAccess.file_exists(SAVE_PATH)


func load_game() -> bool:
	if not has_save():
		return false
	var d = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	if typeof(d) != TYPE_DICTIONARY:
		return false
	step = int(d.get("step", 0))
	day = int(d.get("day", 1))
	switches = d.get("switches", {})
	items.assign(d.get("items", []))
	map_id = d.get("map", "NerosHouse")
	var p: Array = d.get("pos", [6, 4])
	pos = Vector2i(int(p[0]), int(p[1]))
	var fa: Array = d.get("facing", [0, 1])
	facing = Vector2i(int(fa[0]), int(fa[1]))
	seen_talks = d.get("seen", {})
	return true
