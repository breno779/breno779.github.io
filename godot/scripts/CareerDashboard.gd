extends Control

func _ready() -> void:
	var data := _load_teams()
	if data.is_empty():
		return
	# Lista os clubes carregados do teams.json na aba Calendário (prova de que a base abre).
	var lbl := Label.new()
	lbl.text = _summary(data)
	lbl.add_theme_font_size_override("font_size", 16)
	$Tabs/Calendário.add_child(lbl)

func _load_teams() -> Dictionary:
	var path := "res://database/teams.json"
	if not FileAccess.file_exists(path):
		push_warning("teams.json não encontrado em " + path)
		return {}
	var f := FileAccess.open(path, FileAccess.READ)
	var txt := f.get_as_text()
	f.close()
	var parsed = JSON.parse_string(txt)
	return parsed if parsed is Dictionary else {}

func _summary(data: Dictionary) -> String:
	var s := "País: %s\n" % data.get("country", "?")
	for league in data.get("leagues", []):
		s += "\n%s (%d clubes):\n" % [league.get("name", "?"), league.get("clubs", []).size()]
		for c in league.get("clubs", []):
			# Carrega o escudo com fallback automático (default_shield.png) — resultado não usado aqui,
			# mas demonstra a integração do ClubBadgeLoader sem quebrar se o PNG não existir.
			var _badge: Texture2D = ClubBadgeLoader.load_badge(c.get("id", ""))
			s += "  • %s\n" % c.get("name", "?")
	return s
