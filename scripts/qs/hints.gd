class_name Hints
extends RefCounted
## "What now?" hints, one per Story Step range (data/hints.json). The player must always
## know what to do: every step has a hint, and its pin points at the person or exit.

static var _rows: Array = []


static func rows() -> Array:
	if _rows.is_empty():
		var d = JSON.parse_string(FileAccess.get_file_as_string("res://data/hints.json"))
		_rows = d if typeof(d) == TYPE_ARRAY else []
	return _rows


## {text, pin (name on the current map or ""), from, to}
static func for_step(step: int, map_id := "") -> Dictionary:
	for r in rows():
		if step >= int(r.from) and step <= int(r.to):
			var pins: Dictionary = r.get("pin", {})
			return {"text": r.text, "pin": pins.get(map_id, ""), "from": int(r.from), "to": int(r.to)}
	return {"text": "", "pin": "", "from": -1, "to": -1}
