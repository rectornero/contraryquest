extends Node
## Ink: the one style toolkit. Every screen is built in code from these pieces, so the
## Storybook look stays the same everywhere (the counterpart of Starchasers' Lux).
## Words to read sit on warm paper in dark ink.

const PAPER := Color(0.97, 0.93, 0.84)
const PAPER_EDGE := Color(0.62, 0.47, 0.30)
const INK := Color(0.17, 0.11, 0.07)
const INK_SOFT := Color(0.40, 0.29, 0.19)
const INK_RED := Color(0.60, 0.18, 0.13)
const GOLD := Color(0.96, 0.78, 0.30)
const NIGHT := Color(0.07, 0.05, 0.04, 0.82)

const SIZE_BODY := 24
const SIZE_NAME := 22
const SIZE_SMALL := 18
const SIZE_TITLE := 44


func panel(bg := PAPER, edge := PAPER_EDGE, radius := 10, border := 3) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = edge
	s.set_border_width_all(border)
	s.set_corner_radius_all(radius)
	s.content_margin_left = 18
	s.content_margin_right = 18
	s.content_margin_top = 12
	s.content_margin_bottom = 12
	return s


func label(text := "", size := SIZE_BODY, color := INK, wrap_width := 0.0) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	if wrap_width > 0.0:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = wrap_width
	return l


func rich(size := SIZE_BODY) -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.fit_content = true
	r.scroll_active = false
	r.add_theme_font_size_override("normal_font_size", size)
	r.add_theme_font_size_override("italics_font_size", size)
	r.add_theme_font_size_override("bold_font_size", size)
	r.add_theme_color_override("default_color", INK)
	return r


func button(text: String, size := SIZE_SMALL) -> Button:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(96, 48)
	b.add_theme_font_size_override("font_size", size)
	b.add_theme_color_override("font_color", INK)
	b.add_theme_color_override("font_hover_color", INK_RED)
	b.add_theme_color_override("font_pressed_color", INK_RED)
	for st in ["normal", "hover", "pressed"]:
		var p := panel(PAPER if st != "pressed" else PAPER.darkened(0.08), PAPER_EDGE if st == "normal" else INK_RED, 8, 2)
		p.content_margin_top = 6
		p.content_margin_bottom = 6
		b.add_theme_stylebox_override(st, p)
	return b


## A marked frame where a picture will go once its art is approved. Never passed off as art.
func picture_slot(caption: String, size: Vector2) -> PanelContainer:
	var p := PanelContainer.new()
	p.custom_minimum_size = size
	var s := panel(PAPER.darkened(0.12), INK_SOFT, 6, 2)
	p.add_theme_stylebox_override("panel", s)
	var l := label("Picture slot\n" + caption, SIZE_SMALL, INK_SOFT, size.x - 16)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	p.add_child(l)
	return p
