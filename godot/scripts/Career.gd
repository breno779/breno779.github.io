extends Node
# Singleton (autoload): estado da carreira — clube, calendário, tabela e progresso.

var my_club_id: String = ""
var season: int = 2027
var round_idx: int = 0          # rodadas já jogadas
var league_id: String = ""
var fixtures: Array = []        # Array de rodadas; cada rodada = Array de [homeId, awayId]
var table: Dictionary = {}      # clubId -> {pts,w,d,l,gf,ga}
var last_results: Array = []    # resultados da última rodada simulada

func start(club_id: String) -> void:
	my_club_id = club_id
	var lg := GameData.league_of(club_id)
	league_id = String(lg.get("id", ""))
	_build_fixtures(lg)
	_reset_table(lg)
	round_idx = 0
	last_results = []

func total_rounds() -> int:
	return fixtures.size()

func season_over() -> bool:
	return round_idx >= fixtures.size()

func my_club() -> Dictionary:
	return GameData.find_club(my_club_id)

func _reset_table(lg: Dictionary) -> void:
	table = {}
	for c in lg.get("clubs", []):
		table[String(c.id)] = {"pts": 0, "w": 0, "d": 0, "l": 0, "gf": 0, "ga": 0}

func _build_fixtures(lg: Dictionary) -> void:
	var ids: Array = []
	for c in lg.get("clubs", []):
		ids.append(String(c.id))
	fixtures = _round_robin(ids)

func _round_robin(ids_in: Array) -> Array:
	var teams := ids_in.duplicate()
	if teams.size() % 2 == 1:
		teams.append("__bye__")
	var n := teams.size()
	var first_leg: Array = []
	for r in range(n - 1):
		var pairs: Array = []
		for i in range(int(n / 2)):
			var a: String = teams[i]
			var b: String = teams[n - 1 - i]
			if a != "__bye__" and b != "__bye__":
				if r % 2 == 0:
					pairs.append([a, b])
				else:
					pairs.append([b, a])
		first_leg.append(pairs)
		var last = teams.pop_back()
		teams.insert(1, last)
	var second_leg: Array = []
	for pairs in first_leg:
		var rev: Array = []
		for m in pairs:
			rev.append([m[1], m[0]])
		second_leg.append(rev)
	return first_leg + second_leg

func next_round_fixtures() -> Array:
	if round_idx >= fixtures.size():
		return []
	return fixtures[round_idx]

func simulate_round() -> Array:
	last_results = []
	if round_idx >= fixtures.size():
		return last_results
	for m in fixtures[round_idx]:
		var home := GameData.find_club(m[0])
		var away := GameData.find_club(m[1])
		var r := MatchEngine.simulate(home, away)
		_apply(m[0], m[1], r.gh, r.ga)
		last_results.append({
			"home": home.get("name", "?"), "away": away.get("name", "?"),
			"gh": r.gh, "ga": r.ga, "hid": m[0], "aid": m[1]
		})
	round_idx += 1
	return last_results

func _apply(hid: String, aid: String, gh: int, ga: int) -> void:
	var h: Dictionary = table[hid]
	var a: Dictionary = table[aid]
	h.gf += gh; h.ga += ga
	a.gf += ga; a.ga += gh
	if gh > ga:
		h.pts += 3; h.w += 1; a.l += 1
	elif gh < ga:
		a.pts += 3; a.w += 1; h.l += 1
	else:
		h.pts += 1; a.pts += 1; h.d += 1; a.d += 1

func standings() -> Array:
	var lg := GameData.league_of(my_club_id)
	var rows: Array = []
	for c in lg.get("clubs", []):
		var t: Dictionary = table[String(c.id)]
		rows.append({
			"id": String(c.id), "name": c.get("name", "?"), "colors": c.get("colors", ["#888", "#fff"]),
			"pts": t.pts, "w": t.w, "d": t.d, "l": t.l, "gf": t.gf, "ga": t.ga,
			"gd": t.gf - t.ga, "p": t.w + t.d + t.l
		})
	# chave de ordenação única: pontos, depois saldo, depois gols pró
	rows.sort_custom(func(x, y):
		return (x.pts * 1000000 + (x.gd + 500) * 1000 + x.gf) > (y.pts * 1000000 + (y.gd + 500) * 1000 + y.gf))
	return rows
