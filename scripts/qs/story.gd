extends Node
## Quest Script: Nero's plain-text story language, read straight from story/**/*.qs.
## A file holds blocks that start with @:
##   @map Id "Title" grid=file        the map the next @npc/@object/@exit/@gab lines belong to
##   @npc Name at X,Y [face down] [when: ...]
##   @object Name at X,Y [when: ...]   something to look at or use (a bed, a fallen oak)
##   @exit Name at X,Y to Map X,Y [when: ...]   a closed exit runs "@talk Name" instead (no silent gates)
##   @talk Name [when: cond, cond]     lines until the next @; the first block whose conditions hold runs
##   @gab Map [when: ...]              overhead lines, "Who: line", shown when the player walks near Who
## Lines: "Who (mood): line", "Who: line", "(thought) line" or "Nero (thought): line", plain text = narration,
## "? choice" with its branch indented below, "! action". "~" starts a note for Claude, ignored here.
## Conditions: step N, step N+, step <N, has Item, !has Item, switch Name, !switch Name, day N.
## Actions: ! step N, ! give Item, ! take Item, ! switch Name [off], ! go Map X,Y, ! day N, ! save.

var maps := {}        # id -> {id, title, grid, npcs:[], objects:[], exits:[]}
var talks := {}       # name -> [ {when:[], lines:[]} ]
var gabs := {}        # map id -> [ {when:[], lines:[{who, text}]} ]
var errors: Array[String] = []

const NAME_RE := "^([A-Z][A-Za-zàèéìòù' ]{0,24}?)(?: \\(([^)]*)\\))?: (.*)$"
var _name_re := RegEx.new()


func _ready() -> void:
	_name_re.compile(NAME_RE)
	load_all()


func load_all() -> void:
	maps.clear()
	talks.clear()
	gabs.clear()
	errors.clear()
	if _name_re.get_pattern() == "":
		_name_re.compile(NAME_RE)
	for path in _qs_files("res://story"):
		parse_text(FileAccess.get_file_as_string(path), path)


func _qs_files(dir: String) -> Array[String]:
	var out: Array[String] = []
	var d := DirAccess.open(dir)
	if d == null:
		return out
	for f in d.get_files():
		if f.ends_with(".qs"):
			out.append(dir + "/" + f)
	for sub in d.get_directories():
		out.append_array(_qs_files(dir + "/" + sub))
	out.sort()
	return out


# ---------------------------------------------------------------- parsing

func parse_text(text: String, src := "") -> void:
	var cur_map := ""
	var cur: Variant = null     # the lines array being filled
	var lines := text.split("\n")
	var i := 0
	while i < lines.size():
		var raw: String = lines[i].replace("\r", "")
		i += 1
		var s := raw.strip_edges()
		if s == "" or s.begins_with("~"):
			continue
		if s.begins_with("@"):
			cur = null
			var head := s
			var cond: Array = []
			var w := head.find(" when:")
			if w >= 0:
				cond = _parse_cond(head.substr(w + 6))
				head = head.substr(0, w).strip_edges()
			var kw := head.get_slice(" ", 0)
			var rest := head.substr(kw.length()).strip_edges()
			match kw:
				"@map":
					var id := rest.get_slice(" ", 0)
					var title := id
					var q := rest.find("\"")
					if q >= 0:
						title = rest.substr(q + 1, rest.find("\"", q + 1) - q - 1)
					var grid := id.to_lower()
					var g := rest.find("grid=")
					if g >= 0:
						grid = rest.substr(g + 5).get_slice(" ", 0)
					cur_map = id
					if not maps.has(id):
						maps[id] = {"id": id, "title": title, "grid": grid, "npcs": [], "objects": [], "exits": []}
				"@npc", "@object":
					var p := _parse_at(rest)
					if p.is_empty() or cur_map == "":
						errors.append("%s: bad %s line: %s" % [src, kw, s])
						continue
					var face := Vector2i.DOWN
					var fi := rest.find(" face ")
					if fi >= 0:
						face = {"up": Vector2i.UP, "down": Vector2i.DOWN, "left": Vector2i.LEFT, "right": Vector2i.RIGHT}.get(rest.substr(fi + 6).strip_edges().get_slice(" ", 0), Vector2i.DOWN)
					var key := "npcs" if kw == "@npc" else "objects"
					maps[cur_map][key].append({"name": p.name, "at": p.at, "face": face, "when": cond})
				"@exit":
					var p := _parse_at(rest)
					var t := rest.find(" to ")
					if p.is_empty() or t < 0 or cur_map == "":
						errors.append("%s: bad @exit line: %s" % [src, s])
						continue
					var to := rest.substr(t + 4).strip_edges()
					var tm := to.get_slice(" ", 0)
					var txy := to.get_slice(" ", 1).split(",")
					maps[cur_map].exits.append({"name": p.name, "at": p.at, "to": tm,
						"to_at": Vector2i(int(txy[0]), int(txy[1])) if txy.size() == 2 else Vector2i.ZERO, "when": cond})
				"@talk":
					var block := {"when": cond, "lines": [], "src": src}
					if not talks.has(rest):
						talks[rest] = []
					talks[rest].append(block)
					cur = block.lines
				"@gab":
					var block := {"when": cond, "lines": []}
					if not gabs.has(rest):
						gabs[rest] = []
					gabs[rest].append(block)
					cur = block.lines
				_:
					errors.append("%s: unknown block %s" % [src, kw])
			continue
		if cur == null:
			errors.append("%s: line outside a block: %s" % [src, s])
			continue
		if s.begins_with("?"):
			# a choice: its branch is every following indented line
			var branch: Array[String] = []
			while i < lines.size():
				var nxt: String = lines[i].replace("\r", "")
				if nxt.begins_with("  ") or nxt.begins_with("\t"):
					branch.append(nxt.strip_edges())
					i += 1
				elif nxt.strip_edges() == "":
					i += 1
					break
				else:
					break
			var sub: Array = []
			for b in branch:
				if b != "" and not b.begins_with("~"):
					sub.append(_parse_line(b))
			# consecutive choices are grouped into one menu
			if not cur.is_empty() and cur[-1].kind == "choice":
				cur[-1].options.append({"text": s.substr(1).strip_edges(), "lines": sub})
			else:
				cur.append({"kind": "choice", "options": [{"text": s.substr(1).strip_edges(), "lines": sub}]})
			continue
		cur.append(_parse_line(s))


func _parse_line(s: String) -> Dictionary:
	if s.begins_with("!"):
		var a := s.substr(1).strip_edges()
		return {"kind": "action", "verb": a.get_slice(" ", 0), "arg": a.substr(a.get_slice(" ", 0).length()).strip_edges()}
	if s.begins_with("(thought)"):
		return {"kind": "say", "who": "Nero", "mood": "thought", "text": s.substr(9).strip_edges()}
	var m := _name_re.search(s)
	if m:
		return {"kind": "say", "who": m.get_string(1), "mood": m.get_string(2), "text": m.get_string(3)}
	return {"kind": "say", "who": "", "mood": "", "text": s}


func _parse_at(rest: String) -> Dictionary:
	var a := rest.find(" at ")
	if a < 0:
		return {}
	var xy := rest.substr(a + 4).strip_edges().get_slice(" ", 0).split(",")
	if xy.size() != 2:
		return {}
	return {"name": rest.substr(0, a).strip_edges(), "at": Vector2i(int(xy[0]), int(xy[1]))}


func _parse_cond(t: String) -> Array:
	var out: Array = []
	for part in t.replace(" and ", ",").split(","):
		var c := part.strip_edges()
		if c != "":
			out.append(c)
	return out


# ---------------------------------------------------------------- queries

func cond_holds(c: String) -> bool:
	var neg := c.begins_with("!")
	if neg:
		c = c.substr(1).strip_edges()
	var word := c.get_slice(" ", 0)
	var arg := c.substr(word.length()).strip_edges()
	var ok := false
	match word:
		"step":
			if arg.ends_with("+"):
				ok = Game.step >= int(arg.trim_suffix("+"))
			elif arg.begins_with("<"):
				ok = Game.step < int(arg.substr(1))
			elif arg.contains("-"):
				ok = Game.step >= int(arg.get_slice("-", 0)) and Game.step <= int(arg.get_slice("-", 1))
			else:
				ok = Game.step == int(arg)
		"has":
			ok = Game.has_item(arg)
		"switch":
			ok = Game.switch_on(arg)
		"day":
			ok = Game.day == int(arg)
		_:
			push_warning("Quest Script: unknown condition " + c)
	return ok != neg


func all_hold(conds: Array) -> bool:
	for c in conds:
		if not cond_holds(c):
			return false
	return true


func talk_for(name: String) -> Array:
	for b in talks.get(name, []):
		if all_hold(b.when):
			return b.lines
	return []


func map_def(id: String) -> Dictionary:
	return maps.get(id, {})


func visible(entry: Dictionary) -> bool:
	return all_hold(entry.get("when", []))


## Runs an action line. Returns a request for the scene ("go", "day") or {}.
func do_action(verb: String, arg: String) -> Dictionary:
	match verb:
		"step":
			Game.set_step(int(arg))
		"give":
			Game.give(arg)
		"take":
			Game.take(arg)
		"switch":
			if arg.ends_with(" off"):
				Game.set_switch(arg.trim_suffix(" off").strip_edges(), false)
			else:
				Game.set_switch(arg, true)
		"day":
			Game.day = int(arg)
			return {"day": Game.day}
		"go":
			var m := arg.get_slice(" ", 0)
			var xy := arg.get_slice(" ", 1).split(",")
			return {"go": m, "at": Vector2i(int(xy[0]), int(xy[1]))}
		"save":
			Game.save_game()
		"plugin":
			pass
		_:
			push_warning("Quest Script: unknown action " + verb)
	return {}
