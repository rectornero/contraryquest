extends Control
## The talk box: a paper panel at the bottom, the speaker's bust slot on the left, the name in red ink.
## say() waits for a click, a tap, Enter or Space. choose() waits for a pick. Busts never breathe.

signal advanced
signal picked(index: int)

var _panel: PanelContainer
var _name: Label
var _text: RichTextLabel
var _bust: PanelContainer
var _choices: VBoxContainer
var _waiting := false
var auto := false   # tests: lines pass at once, choices pick the first option


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel = PanelContainer.new()
	_panel.add_theme_stylebox_override("panel", Ink.panel())
	_panel.anchor_left = 0.0
	_panel.anchor_right = 1.0
	_panel.anchor_top = 1.0
	_panel.anchor_bottom = 1.0
	_panel.offset_left = 24
	_panel.offset_right = -24
	_panel.offset_top = -210
	_panel.offset_bottom = -20
	_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	add_child(_panel)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 18)
	_panel.add_child(row)
	_bust = Ink.picture_slot("bust", Vector2(150, 160))
	row.add_child(_bust)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(col)
	_name = Ink.label("", Ink.SIZE_NAME, Ink.INK_RED)
	col.add_child(_name)
	_text = Ink.rich()
	_text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_text.custom_minimum_size = Vector2(700, 0)
	col.add_child(_text)
	_choices = VBoxContainer.new()
	_choices.add_theme_constant_override("separation", 8)
	col.add_child(_choices)
	visible = false


func say(who: String, mood: String, text: String) -> void:
	visible = true
	_clear_choices()
	var thought := mood == "thought"
	_name.text = "" if who == "" else (who + ("  (thinking)" if thought else ""))
	_bust.visible = who != ""
	if who != "":
		(_bust.get_child(0) as Label).text = "Picture slot\nbust: %s%s" % [who, ("\n" + mood) if mood != "" and not thought else ""]
	var t := text.replace("[", "[lb]")
	_text.text = ("[i]%s[/i]" % t) if (thought or who == "") else t
	if auto:
		return
	_waiting = true
	await advanced
	_waiting = false


func choose(options: Array) -> int:
	visible = true
	_clear_choices()
	if auto:
		return 0
	for i in options.size():
		var b := Ink.button(options[i].text, Ink.SIZE_BODY)
		b.pressed.connect(func(): picked.emit(i))
		_choices.add_child(b)
	var idx: int = await picked
	_clear_choices()
	return idx


func close() -> void:
	visible = false
	_clear_choices()


func _clear_choices() -> void:
	for c in _choices.get_children():
		c.queue_free()


func _input(event: InputEvent) -> void:
	if not _waiting:
		return
	var go := false
	if event is InputEventKey and event.pressed and not event.echo:
		go = event.keycode in [KEY_ENTER, KEY_KP_ENTER, KEY_SPACE, KEY_Z, KEY_E]
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		go = true
	if go:
		get_viewport().set_input_as_handled()
		advanced.emit()
