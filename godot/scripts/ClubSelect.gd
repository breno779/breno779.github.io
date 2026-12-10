extends Control
# Lista ligas e clubes (modelo aberto: qualquer clube é jogável). UI montada em código.

func _ready() -> void:
	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 6)
	root.offset_left = 16
	root.offset_top = 16
	root.offset_right = -16
	root.offset_bottom = -16
	root.set_anchors_preset(Control.PRESET_FULL_RECT)

	var title := Label.new()
	title.text = "Escolha seu clube"
	title.add_theme_font_size_override("font_size", 24)
	root.add_child(title)

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	root.add_child(scroll)

	var list := VBoxContainer.new()
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	list.add_theme_constant_override("separation", 4)
	scroll.add_child(list)

	for lg in GameData.leagues:
		var head := Label.new()
		head.text = "%s · %s" % [lg.get("country", "?"), lg.get("name", "?")]
		head.add_theme_font_size_override("font_size", 18)
		head.add_theme_color_override("font_color", Color(0.65, 0.78, 1.0))
		list.add_child(head)
		var grid := GridContainer.new()
		grid.columns = 2
		grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		list.add_child(grid)
		for c in lg.get("clubs", []):
			var btn := Button.new()
			var ovr := GameData.club_overall(c)
			btn.text = "%s  (%d)" % [c.get("name", "?"), ovr]
			btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			btn.alignment = HORIZONTAL_ALIGNMENT_LEFT
			var cid := String(c.get("id", ""))
			btn.pressed.connect(func(): _pick(cid))
			grid.add_child(btn)

	add_child(root)

func _pick(club_id: String) -> void:
	Career.start(club_id)
	get_tree().change_scene_to_file("res://scenes/CareerDashboard.tscn")
