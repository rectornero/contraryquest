extends Control
## What's on screen around the map: the "What now?" strip (top right), the NEW GOAL banner,
## the Satchel, the day card, the map name, and the greybox notice. Buttons for phones.

signal satchel_toggled

var _hint: Label
var _banner: PanelContainer
var _banner_text: Label
var _satchel: PanelContainer
var _satchel_list: VBoxContainer
var _card: ColorRect
var _card_text: Label
var _place: Label
var _btn_hint: Button
var _btn_satchel: Button


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	# What now? strip, top right
	var strip := PanelContainer.new()
	strip.add_theme_stylebox_override("panel", Ink.panel())
	strip.anchor_left = 1.0
	strip.anchor_right = 1.0
	strip.offset_left = -470
	strip.offset_right = -16
	strip.offset_top = 16
	add_child(strip)
	var sv := VBoxContainer.new()
	strip.add_child(sv)
	sv.add_child(Ink.label("What now?", Ink.SIZE_SMALL, Ink.INK_RED))
	_hint = Ink.label("", Ink.SIZE_SMALL + 2, Ink.INK, 420)
	sv.add_child(_hint)
	# place name, top left
	_place = Ink.label("", Ink.SIZE_NAME, Ink.PAPER)
	_place.position = Vector2(20, 14)
	_place.add_theme_color_override("font_outline_color", Ink.INK)
	_place.add_theme_constant_override("outline_size", 6)
	add_child(_place)
	var note := Ink.label("Greybox: map, people and busts are stand-ins until the art sample is approved.", 15, Ink.PAPER)
	note.position = Vector2(20, 48)
	note.add_theme_color_override("font_outline_color", Ink.INK)
	note.add_theme_constant_override("outline_size", 5)
	add_child(note)
	# NEW GOAL banner
	_banner = PanelContainer.new()
	_banner.add_theme_stylebox_override("panel", Ink.panel(Ink.PAPER, Ink.INK_RED, 10, 4))
	_banner.anchor_left = 0.5
	_banner.anchor_right = 0.5
	_banner.offset_left = -330
	_banner.offset_right = 330
	_banner.offset_top = 120
	var bv := VBoxContainer.new()
	_banner.add_child(bv)
	var t := Ink.label("NEW GOAL", Ink.SIZE_SMALL, Ink.INK_RED)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bv.add_child(t)
	_banner_text = Ink.label("", Ink.SIZE_BODY, Ink.INK, 600)
	_banner_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bv.add_child(_banner_text)
	_banner.visible = false
	_banner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_banner)
	# phone buttons, bottom right (hidden while talking by main)
	var bar := HBoxContainer.new()
	bar.anchor_left = 1.0
	bar.anchor_right = 1.0
	bar.anchor_top = 1.0
	bar.anchor_bottom = 1.0
	bar.offset_left = -300
	bar.offset_right = -16
	bar.offset_top = -70
	bar.offset_bottom = -16
	bar.add_theme_constant_override("separation", 10)
	bar.alignment = BoxContainer.ALIGNMENT_END
	add_child(bar)
	_btn_hint = Ink.button("What now? (H)")
	_btn_hint.pressed.connect(show_goal)
	bar.add_child(_btn_hint)
	_btn_satchel = Ink.button("Satchel (I)")
	_btn_satchel.pressed.connect(func(): satchel_toggled.emit())
	bar.add_child(_btn_satchel)
	# Satchel
	_satchel = PanelContainer.new()
	_satchel.add_theme_stylebox_override("panel", Ink.panel())
	_satchel.anchor_left = 0.5
	_satchel.anchor_right = 0.5
	_satchel.anchor_top = 0.5
	_satchel.anchor_bottom = 0.5
	_satchel.offset_left = -360
	_satchel.offset_right = 360
	_satchel.offset_top = -220
	_satchel.offset_bottom = 220
	var scol := VBoxContainer.new()
	_satchel.add_child(scol)
	scol.add_child(Ink.label("Satchel", Ink.SIZE_TITLE - 10, Ink.INK_RED))
	_satchel_list = VBoxContainer.new()
	_satchel_list.add_theme_constant_override("separation", 10)
	scol.add_child(_satchel_list)
	_satchel.visible = false
	add_child(_satchel)
	# day card
	_card = ColorRect.new()
	_card.color = Ink.INK
	_card.set_anchors_preset(Control.PRESET_FULL_RECT)
	_card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_card_text = Ink.label("", Ink.SIZE_TITLE, Ink.PAPER)
	_card_text.set_anchors_preset(Control.PRESET_FULL_RECT)
	_card_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_card_text.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_card.add_child(_card_text)
	_card.visible = false
	add_child(_card)


func set_hint(text: String) -> void:
	_hint.text = text


func set_place(text: String) -> void:
	_place.text = text


func set_buttons_visible(on: bool) -> void:
	_btn_hint.visible = on
	_btn_satchel.visible = on


func show_goal() -> void:
	if _hint.text == "":
		return
	_banner_text.text = _hint.text
	_banner.visible = true
	_banner.modulate.a = 1.0
	var tw := create_tween()
	tw.tween_interval(2.4)
	tw.tween_property(_banner, "modulate:a", 0.0, 0.6)
	tw.tween_callback(func(): _banner.visible = false)


func satchel_open() -> bool:
	return _satchel.visible


func toggle_satchel() -> void:
	_satchel.visible = not _satchel.visible
	if not _satchel.visible:
		return
	for c in _satchel_list.get_children():
		c.queue_free()
	if Game.items.is_empty():
		_satchel_list.add_child(Ink.label("Empty. Nero's natural state.", Ink.SIZE_BODY, Ink.INK_SOFT))
	for id in Game.items:
		var v := VBoxContainer.new()
		v.add_child(Ink.label(SatchelNames.shown(id), Ink.SIZE_BODY, Ink.INK, 640))
		var n := SatchelNames.note(id)
		if n != "":
			v.add_child(Ink.label(n, Ink.SIZE_SMALL, Ink.INK_SOFT, 640))
		_satchel_list.add_child(v)


func day_card(text: String) -> void:
	_card_text.text = text
	_card.visible = true
	_card.modulate.a = 0.0
	var tw := create_tween()
	tw.tween_property(_card, "modulate:a", 1.0, 0.5)
	tw.tween_interval(1.6)
	tw.tween_property(_card, "modulate:a", 0.0, 0.6)
	await tw.finished
	_card.visible = false
