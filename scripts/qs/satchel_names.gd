class_name SatchelNames
extends RefCounted
## Item names in Nero's voice (data/items.json). Scripts keep the plain id ("Crisp Bread");
## the Satchel shows what Nero thinks it is ("Crisp Bread (still warm, probably not for me)").

static var _items: Dictionary = {}


static func all() -> Dictionary:
	if _items.is_empty():
		var d = JSON.parse_string(FileAccess.get_file_as_string("res://data/items.json"))
		_items = d if typeof(d) == TYPE_DICTIONARY else {}
	return _items


static func shown(id: String) -> String:
	return all().get(id, {}).get("name", id)


static func note(id: String) -> String:
	return all().get(id, {}).get("note", "")
