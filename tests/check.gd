extends SceneTree
## Headless checks: ./run.sh check  (or godot --headless --path . --script res://tests/check.gd)
## 1. every Quest Script file parses  2. maps and placements are sound  3. no silent gates
## 4. every Story Step has a hint and every pin exists  5. every item has a name in Nero's voice
## 6. Day 1 plays through from the opening to bed, and paths open only when the bridge is fixed.
## 7. builds: the export presets ship the story and data files, and this version has patch notes.

var fails: Array[String] = []
var passes := 0


func ok(cond: bool, what: String) -> void:
	if cond:
		passes += 1
	else:
		fails.append(what)


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var story = root.get_node("Story")
	var game = root.get_node("Game")
	story.load_all()
	ok(story.errors.is_empty(), "Quest Script errors: %s" % [story.errors])
	ok(story.maps.size() >= 2, "maps parsed")

	# 2. maps and placements
	var MapView = load("res://scripts/world/map_view.gd")
	for id in story.maps:
		var m: Dictionary = story.maps[id]
		var mv = MapView.new()
		mv.load_grid(m.grid)
		ok(mv.size.x > 0, "%s: grid %s loads" % [id, m.grid])
		for g in mv.grid:
			ok(g.length() == mv.size.x, "%s: every row is %d wide" % [id, mv.size.x])
		for n in m.npcs:
			ok(mv.walkable(n.at), "%s: %s stands on a walkable tile %s" % [id, n.name, n.at])
		for o in m.objects:
			ok(o.at.x >= 0 and o.at.y >= 0 and o.at.x < mv.size.x and o.at.y < mv.size.y, "%s: %s inside the map" % [id, o.name])
		for e in m.exits:
			ok(mv.walkable(e.at), "%s: exit %s on a walkable tile" % [id, e.name])
			# 3. a closed exit must say why
			if not e.when.is_empty():
				ok(story.talks.has(e.name), "%s: exit %s can be closed, so it needs a @talk %s (no silent gates)" % [id, e.name, e.name])
			ok(story.maps.has(e.to) or not e.when.is_empty(), "%s: exit %s leads to a known map" % [id, e.name])
		mv.free()

	# 4. hints
	var steps := {0: true}
	var given := {}
	for name in story.talks:
		for b in story.talks[name]:
			_collect(b.lines, steps, given)
	var Hints = load("res://scripts/qs/hints.gd")
	for s in steps:
		var h: Dictionary = Hints.for_step(s)
		ok(h.text != "", "step %d has a hint" % s)
		ok(h.text.length() <= 120, "step %d hint is at most 120 characters" % s)
	for r in Hints.rows():
		for map_id in r.get("pin", {}):
			var pin_name: String = r.pin[map_id]
			var found := false
			var m: Dictionary = story.maps.get(map_id, {})
			for k in ["npcs", "objects", "exits"]:
				for e in m.get(k, []):
					if e.name == pin_name:
						found = true
			ok(found, "hint %d-%d pin %s exists on %s" % [r.from, r.to, pin_name, map_id])

	# 5. items
	var SatchelNames = load("res://scripts/qs/satchel_names.gd")
	for it in given:
		ok(SatchelNames.all().has(it), "item %s has a Satchel name in data/items.json" % it)

	# 6. play Day 1
	game.reset()
	var main = load("res://scenes/main.tscn").instantiate()
	main.autostart = false
	root.add_child(main)
	await process_frame
	main.box.auto = true
	await main.start(true)
	ok(game.step == 100, "opening: step 100 (got %d)" % game.step)
	ok(game.has_item("Grandma's Coins"), "opening: Grandma's Coins")
	main.enter_map("Fourleaves", Vector2i(9, 7))
	ok(not main.find_path(Vector2i(9, 7), Vector2i(10, 14), true).is_empty(), "a path leads to Lena")
	ok(main.find_path(Vector2i(9, 7), Vector2i(0, 9), false).is_empty(), "no path to the west road before the bridge")
	await main.run_talk("Lena")
	ok(game.step == 200 and game.has_item("Crisp Bread"), "Lena: bread, step 200")
	main.enter_map("NerosHouse", Vector2i(6, 5))
	await main.run_talk("Agata")
	ok(game.step == 300 and not game.has_item("Crisp Bread"), "Agata: step 300")
	main.enter_map("Fourleaves", Vector2i(9, 7))
	await main.run_talk("Marco")
	ok(game.step == 400 and game.has_item("Chopping Axe"), "Marco: axe, step 400")
	await main.run_talk("Fallen Oak")
	ok(game.step == 500 and game.has_item("Planks") and game.switch_on("OakChopped"), "oak: planks, step 500")
	ok(main.actor_at_name("Fallen Oak") == null or main.actor_at_name("Fallen Oak").is_queued_for_deletion(), "the oak is gone")
	await main.run_talk("Broken Bridge")
	ok(game.step == 600 and game.switch_on("BridgeFixed"), "bridge fixed, step 600")
	ok(not main.find_path(Vector2i(9, 7), Vector2i(0, 9), false).is_empty(), "a path to the west road once the bridge is fixed")
	await main.run_talk("Marco")
	ok(game.step == 700, "Marco at the bridge: step 700")
	main.enter_map("NerosHouse", Vector2i(6, 5))
	await main.run_talk("Bed")
	ok(game.step == 1000 and game.day == 2, "bed: day 2, step 1000")
	# a closed exit talks instead of going nowhere
	main.enter_map("Fourleaves", Vector2i(1, 9))
	ok(not story.talk_for("West Road").is_empty(), "the west road says why it is closed")

	# 7. builds: story/ and data/ are plain files Godot only exports when the presets name them
	var presets := ConfigFile.new()
	ok(presets.load("res://export_presets.cfg") == OK, "export_presets.cfg loads")
	var names := []
	for sec in presets.get_sections():
		if sec.ends_with(".options") or not presets.has_section_key(sec, "name"):
			continue
		names.append(presets.get_value(sec, "name"))
		var inc: String = presets.get_value(sec, "include_filter", "")
		var exc: String = presets.get_value(sec, "exclude_filter", "")
		ok("story/*" in inc and "data/*" in inc, "%s build ships story/ and data/" % presets.get_value(sec, "name"))
		ok("tests/*" in exc and "tools/*" in exc, "%s build leaves out tests/ and tools/" % presets.get_value(sec, "name"))
	ok("Windows" in names and "Android" in names, "Windows and Android presets (got %s)" % [names])
	var ver: String = ProjectSettings.get_setting("application/config/version", "")
	ok(FileAccess.file_exists("res://patch-notes/%s.md" % ver), "patch notes for version %s" % ver)

	print("check: %d passed, %d failed" % [passes, fails.size()])
	for f in fails:
		print("  FAIL " + f)
	quit(1 if fails.size() > 0 else 0)


func _collect(lines: Array, steps: Dictionary, given: Dictionary) -> void:
	for ln in lines:
		if ln.kind == "action" and ln.verb == "step":
			steps[int(ln.arg)] = true
		elif ln.kind == "action" and ln.verb == "give":
			given[ln.arg] = true
		elif ln.kind == "choice":
			for o in ln.options:
				_collect(o.lines, steps, given)
