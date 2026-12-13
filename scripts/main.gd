extends Node2D
## The game scene: one map at a time, Nero, the people on it, and the talk box.
## Keyboard: arrows/WASD walk, Enter/Space/Z/E talk or use, H shows the goal, I opens the Satchel.
## Mouse or touch: tap a tile to walk there, tap a person or a thing to walk up and talk.

const TILE := 48
const Actor := preload("res://scripts/world/actor.gd")
const MapView := preload("res://scripts/world/map_view.gd")
const DialogueBox := preload("res://scripts/ui/dialogue_box.gd")
const Hud := preload("res://scripts/ui/hud.gd")

var map: Node2D
var people: Node2D
var player: Node2D
var cam: Camera2D
var pin: Node2D
var gab: Label
var box: Control
var hud: Control
var busy := false
var autostart := true   # tests turn this off and drive start() themselves
var map_def := {}
var _path: Array[Vector2i] = []
var _pending_use := Vector2i(-1, -1)
var _gab_steps := 0
var _gab_idx := 0


func _ready() -> void:
	map = MapView.new()
	add_child(map)
	people = Node2D.new()
	people.y_sort_enabled = true
	add_child(people)
	pin = _make_pin()
	add_child(pin)
	gab = Ink.label("", Ink.SIZE_SMALL, Ink.INK)
	gab.add_theme_stylebox_override("normal", Ink.panel(Ink.PAPER, Ink.PAPER_EDGE, 8, 2))
	gab.autowrap_mode = TextServer.AUTOWRAP_OFF
	gab.visible = false
	gab.z_index = 10
	add_child(gab)
	player = Actor.new()
	player.z_index = 1
	cam = Camera2D.new()
	cam.position_smoothing_enabled = true
	player.add_child(cam)
	var ui := CanvasLayer.new()
	add_child(ui)
	hud = Hud.new()
	ui.add_child(hud)
	box = DialogueBox.new()
	ui.add_child(box)
	hud.satchel_toggled.connect(hud.toggle_satchel)
	Game.goal_changed.connect(func(_t): _refresh_hint(); hud.show_goal())
	if autostart:
		start(not Game.load_game())


## new_game: wipe the state and play the opening; else continue from Game's loaded state.
func start(new_game: bool) -> void:
	if new_game:
		Game.reset()
		Game.pos = Vector2i(3, 3)
		Game.facing = Vector2i.LEFT
	enter_map(Game.map_id, Game.pos)
	if new_game:
		await run_talk("Opening")


func enter_map(id: String, at: Vector2i) -> void:
	map_def = Story.map_def(id)
	if map_def.is_empty():
		push_error("no map " + id)
		return
	Game.map_id = id
	map.load_grid(map_def.grid)
	if player.get_parent():
		player.get_parent().remove_child(player)
	people.add_child(player)
	player.setup("Nero", at, Game.facing)
	Game.pos = at
	var w: int = map.size.x * TILE
	var h: int = map.size.y * TILE
	cam.limit_left = mini(0, (w - 1280) / 2)
	cam.limit_top = mini(0, (h - 720) / 2) - 60
	cam.limit_right = maxi(w, 1280 + (w - 1280) / 2)
	cam.limit_bottom = maxi(h, 720 + (h - 720) / 2) + 200
	cam.reset_smoothing()
	hud.set_place(map_def.title)
	refresh_people()


func refresh_people() -> void:
	for c in people.get_children():
		if c != player:
			c.queue_free()
	for kind in ["npcs", "objects"]:
		for e in map_def.get(kind, []):
			if Story.visible(e):
				var a := Actor.new()
				a.setup(e.name, e.at, e.face, kind == "objects")
				people.add_child(a)
	map.queue_redraw()
	_refresh_hint()


func _refresh_hint() -> void:
	var h := Hints.for_step(Game.step, Game.map_id)
	hud.set_hint(h.text)
	var target := _thing_at_name(h.pin)
	pin.visible = target != Vector2i(-1, -1)
	if pin.visible:
		pin.position = Vector2(target) * TILE + Vector2(TILE / 2.0, -6)


func _thing_at_name(n: String) -> Vector2i:
	if n == "":
		return Vector2i(-1, -1)
	for c in people.get_children():
		if c != player and c.who == n and not c.is_queued_for_deletion():
			return c.cell
	for e in map_def.get("exits", []):
		if e.name == n:
			return e.at
	return Vector2i(-1, -1)


func actor_at(c: Vector2i) -> Node2D:
	for a in people.get_children():
		if a != player and a.cell == c and not a.is_queued_for_deletion():
			return a
	return null


func blocked(c: Vector2i) -> bool:
	return not map.walkable(c) or actor_at(c) != null


# ---------------------------------------------------------------- talking

func run_talk(name: String) -> void:
	var lines := Story.talk_for(name)
	if lines.is_empty():
		return
	busy = true
	hud.set_buttons_visible(false)
	gab.visible = false
	var a := actor_at_name(name)
	if a and not a.is_object:
		a.face(player.cell - a.cell)
	await run_lines(lines)
	box.close()
	hud.set_buttons_visible(true)
	busy = false
	refresh_people()


func actor_at_name(n: String) -> Node2D:
	for a in people.get_children():
		if a != player and a.who == n:
			return a
	return null


func run_lines(lines: Array) -> void:
	for ln in lines:
		match ln.kind:
			"say":
				await box.say(ln.who, ln.mood, ln.text)
			"choice":
				var i: int = await box.choose(ln.options)
				await run_lines(ln.options[i].lines)
			"action":
				var req: Dictionary = Story.do_action(ln.verb, ln.arg)
				if req.has("go"):
					Game.facing = player.facing
					enter_map(req.go, req.at)
				elif req.has("day"):
					box.close()
					if not box.auto:
						await hud.day_card("Day %d" % req.day)
				refresh_people()


func use_facing() -> void:
	var c: Vector2i = player.cell + player.facing
	var a := actor_at(c)
	if a:
		await run_talk(a.who)


# ---------------------------------------------------------------- walking

func _process(_dt: float) -> void:
	if busy or player.moving or hud.satchel_open():
		return
	if not _path.is_empty():
		var nxt: Vector2i = _path.pop_front()
		if blocked(nxt):
			_path.clear()
			return
		await _walk(nxt)
		if _path.is_empty() and _pending_use != Vector2i(-1, -1):
			player.face(_pending_use - player.cell)
			_pending_use = Vector2i(-1, -1)
			await use_facing()
		return
	var d := Vector2i.ZERO
	if Input.is_action_pressed("ui_left") or Input.is_key_pressed(KEY_A):
		d = Vector2i.LEFT
	elif Input.is_action_pressed("ui_right") or Input.is_key_pressed(KEY_D):
		d = Vector2i.RIGHT
	elif Input.is_action_pressed("ui_up") or Input.is_key_pressed(KEY_W):
		d = Vector2i.UP
	elif Input.is_action_pressed("ui_down") or Input.is_key_pressed(KEY_S):
		d = Vector2i.DOWN
	if d == Vector2i.ZERO:
		return
	player.face(d)
	var c: Vector2i = player.cell + d
	if _exit_at(c).is_empty() and blocked(c):
		return
	await _walk(c)


func _walk(c: Vector2i) -> void:
	var ex := _exit_at(c)
	if not ex.is_empty() and not Story.visible(ex):
		# a closed exit always says why (no silent gates)
		_path.clear()
		await run_talk(ex.name)
		return
	await player.step_to(c)
	Game.pos = c
	if not ex.is_empty():
		_path.clear()
		Game.facing = player.facing
		enter_map(ex.to, ex.to_at)
		Game.save_game()
		return
	_maybe_gab()


func _exit_at(c: Vector2i) -> Dictionary:
	for e in map_def.get("exits", []):
		if e.at == c:
			return e
	return {}


func _unhandled_input(event: InputEvent) -> void:
	if busy:
		return
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_ENTER, KEY_KP_ENTER, KEY_SPACE, KEY_Z, KEY_E:
				if hud.satchel_open():
					hud.toggle_satchel()
				elif not player.moving:
					use_facing()
			KEY_H:
				hud.show_goal()
			KEY_I:
				hud.toggle_satchel()
			KEY_ESCAPE:
				if hud.satchel_open():
					hud.toggle_satchel()
		return
	var tap := Vector2.INF
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		tap = event.position
	if tap == Vector2.INF:
		return
	if hud.satchel_open():
		hud.toggle_satchel()
		return
	var world: Vector2 = get_canvas_transform().affine_inverse() * tap
	var c := Vector2i(floori(world.x / TILE), floori(world.y / TILE))
	var a := actor_at(c)
	if a:
		if (c - player.cell).length_squared() == 1:
			player.face(c - player.cell)
			use_facing()
			return
		_path = find_path(player.cell, c, true)
		_pending_use = c if not _path.is_empty() else Vector2i(-1, -1)
		return
	_pending_use = Vector2i(-1, -1)
	_path = find_path(player.cell, c, false)


## Breadth-first path over walkable tiles. to_neighbour: stop next to the goal (to talk to it).
func find_path(from: Vector2i, goal: Vector2i, to_neighbour: bool) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	var prev := {from: from}
	var q: Array[Vector2i] = [from]
	var end := Vector2i(-1, -1)
	while not q.is_empty():
		var cur: Vector2i = q.pop_front()
		if (to_neighbour and (cur - goal).length_squared() == 1) or (not to_neighbour and cur == goal):
			end = cur
			break
		for d in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
			var n: Vector2i = cur + d
			if prev.has(n) or (blocked(n) and _exit_at(n).is_empty()):
				continue
			if not _exit_at(n).is_empty() and n != goal:
				continue
			prev[n] = cur
			q.append(n)
	if end == Vector2i(-1, -1):
		return out
	var c := end
	while c != from:
		out.push_front(c)
		c = prev[c]
	return out


# ---------------------------------------------------------------- gabs

## Overhead lines: every few steps, someone near Nero says one of their lines. No timers, only walking.
func _maybe_gab() -> void:
	_gab_steps += 1
	if _gab_steps < 6:
		return
	var pool: Array = []
	for b in Story.gabs.get(Game.map_id, []):
		if Story.all_hold(b.when):
			for g in b.lines:
				var a := actor_at_name(g.who)
				if a and (a.cell - player.cell).length() <= 5.0:
					pool.append([a, g.text])
	if pool.is_empty():
		return
	_gab_steps = 0
	_gab_idx = (_gab_idx + 1) % pool.size()
	var pick: Array = pool[_gab_idx]
	gab.text = pick[1]
	gab.visible = true
	gab.reset_size()
	gab.position = pick[0].position + Vector2(-gab.size.x / 2.0, -64)
	gab.modulate.a = 1.0
	var tw := create_tween()
	tw.tween_interval(2.6)
	tw.tween_property(gab, "modulate:a", 0.0, 0.5)


func _make_pin() -> Node2D:
	var p := Node2D.new()
	p.z_index = 20
	p.set_script(preload("res://scripts/world/pin.gd"))
	return p
