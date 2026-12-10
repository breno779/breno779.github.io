extends Control
# Painel do modo carreira: Calendário, Tabela, Elenco, Transferências, Táticas. UI em código.

var header: Label
var cal_results: RichTextLabel
var cal_next: RichTextLabel
var table_rt: RichTextLabel
var squad_rt: RichTextLabel

func _ready() -> void:
	var root := VBoxContainer.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.offset_left = 10
	root.offset_top = 10
	root.offset_right = -10
	root.offset_bottom = -10
	add_child(root)

	header = Label.new()
	header.add_theme_font_size_override("font_size", 20)
	root.add_child(header)

	var tabs := TabContainer.new()
	tabs.size_flags_vertical = Control.SIZE_EXPAND_FILL
	root.add_child(tabs)

	# --- Calendário ---
	var cal := VBoxContainer.new()
	cal.name = "Calendário"
	tabs.add_child(cal)
	var btn := Button.new()
	btn.text = "▶ Simular rodada"
	btn.pressed.connect(_on_simulate)
	cal.add_child(btn)
	cal_next = _make_rt()
	cal.add_child(cal_next)
	var sep := Label.new()
	sep.text = "Resultados da última rodada:"
	cal.add_child(sep)
	cal_results = _make_rt()
	cal.add_child(cal_results)

	# --- Tabela ---
	var tb := VBoxContainer.new()
	tb.name = "Tabela"
	tabs.add_child(tb)
	table_rt = _make_rt()
	tb.add_child(table_rt)

	# --- Elenco ---
	var el := VBoxContainer.new()
	el.name = "Elenco"
	tabs.add_child(el)
	squad_rt = _make_rt()
	el.add_child(squad_rt)

	# --- Transferências ---
	var tr := VBoxContainer.new()
	tr.name = "Transferências"
	tabs.add_child(tr)
	var trl := Label.new()
	trl.text = "Mercado de transferências — em construção (Parte 4)."
	tr.add_child(trl)

	# --- Táticas ---
	var ta := VBoxContainer.new()
	ta.name = "Táticas"
	tabs.add_child(ta)
	var tal := Label.new()
	tal.text = "Formações e táticas — em construção."
	ta.add_child(tal)

	_build_squad()
	refresh()

func _make_rt() -> RichTextLabel:
	var rt := RichTextLabel.new()
	rt.bbcode_enabled = true
	rt.fit_content = true
	rt.scroll_active = true
	rt.size_flags_vertical = Control.SIZE_EXPAND_FILL
	rt.add_theme_font_size_override("normal_font_size", 15)
	return rt

func _on_simulate() -> void:
	Career.simulate_round()
	refresh()

func refresh() -> void:
	var club := Career.my_club()
	header.text = "%s · Temporada %d · Rodada %d/%d" % [
		club.get("name", "?"), Career.season, Career.round_idx, Career.total_rounds()]
	_build_next()
	_build_results()
	_build_table()

func _build_next() -> void:
	var fx := Career.next_round_fixtures()
	if fx.is_empty():
		cal_next.text = "[b]Temporada encerrada.[/b]"
		return
	var s := "[b]Próxima rodada:[/b]\n"
	for m in fx:
		var h := GameData.find_club(m[0])
		var a := GameData.find_club(m[1])
		var mark := "➤ " if (m[0] == Career.my_club_id or m[1] == Career.my_club_id) else "   "
		s += "%s%s  x  %s\n" % [mark, h.get("name", "?"), a.get("name", "?")]
	cal_next.text = s

func _build_results() -> void:
	if Career.last_results.is_empty():
		cal_results.text = "(nenhuma rodada simulada ainda)"
		return
	var s := ""
	for r in Career.last_results:
		var mine: bool = (r.hid == Career.my_club_id or r.aid == Career.my_club_id)
		var line := "%s [b]%d x %d[/b] %s" % [r.home, r.gh, r.ga, r.away]
		if mine:
			line = "[color=#9fd0ff]%s[/color]" % line
		s += line + "\n"
	cal_results.text = s

func _build_table() -> void:
	var rows := Career.standings()
	var s := "[b]%-22s %3s %3s %3s %3s %4s %4s[/b]\n" % ["CLUBE", "J", "V", "E", "D", "SG", "PTS"]
	var pos := 0
	for r in rows:
		pos += 1
		var name_s: String = String(r.name).substr(0, 20)
		var line := "%2d %-20s %3d %3d %3d %3d %+4d %4d" % [pos, name_s, r.p, r.w, r.d, r.l, r.gd, r.pts]
		if r.id == Career.my_club_id:
			line = "[bgcolor=#1d5a3a]%s[/bgcolor]" % line
		s += line + "\n"
	table_rt.text = s

func _build_squad() -> void:
	var club := Career.my_club()
	var players: Array = club.get("players", []).duplicate()
	var order := {"GK": 0, "DEF": 1, "MID": 2, "ATT": 3}
	players.sort_custom(func(x, y):
		var ox: int = order.get(x.get("pos", "MID"), 2)
		var oy: int = order.get(y.get("pos", "MID"), 2)
		if ox != oy:
			return ox < oy
		return float(x.get("rating", 0)) > float(y.get("rating", 0)))
	var s := "[b]Elenco — %s[/b]  (valor: €%.1fM)\n\n" % [club.get("name", "?"), GameData.squad_value(club)]
	s += "[b]%-24s %4s %4s %4s[/b]\n" % ["JOGADOR", "POS", "IDA", "NOTA"]
	for p in players:
		s += "%-24s %4s %4d %4d   €%.1fM\n" % [
			String(p.get("name", "?")).substr(0, 22), p.get("pos", "?"),
			int(p.get("age", 0)), int(p.get("rating", 0)), float(p.get("value", 0.0))]
	squad_rt.text = s
