extends Node
# Singleton (autoload): carrega o banco de dados do mundo e calcula força dos clubes.

var leagues: Array = []

func _ready() -> void:
	load_world()

func load_world() -> void:
	var path := "res://database/world.json"
	if not FileAccess.file_exists(path):
		push_error("world.json não encontrado em " + path)
		return
	var f := FileAccess.open(path, FileAccess.READ)
	var txt := f.get_as_text()
	f.close()
	var data = JSON.parse_string(txt)
	if data is Dictionary:
		leagues = data.get("leagues", [])
	else:
		push_error("world.json inválido")

func find_club(club_id: String) -> Dictionary:
	for lg in leagues:
		for c in lg.get("clubs", []):
			if String(c.get("id", "")) == club_id:
				return c
	return {}

func league_of(club_id: String) -> Dictionary:
	for lg in leagues:
		for c in lg.get("clubs", []):
			if String(c.get("id", "")) == club_id:
				return lg
	return {}

func _max(arr: Array) -> float:
	var best := 55.0
	for v in arr:
		if float(v) > best:
			best = float(v)
	return best

func _avg_top(arr_in: Array, n: int) -> float:
	var arr := arr_in.duplicate()
	arr.sort()
	arr.reverse()
	var s := 0.0
	var cnt := 0
	for i in range(min(n, arr.size())):
		s += float(arr[i])
		cnt += 1
	return (s / cnt) if cnt > 0 else 55.0

func club_strength(club: Dictionary) -> Dictionary:
	var gk: Array = []
	var d: Array = []
	var m: Array = []
	var a: Array = []
	for p in club.get("players", []):
		match String(p.get("pos", "MID")):
			"GK": gk.append(p.get("rating", 55))
			"DEF": d.append(p.get("rating", 55))
			"MID": m.append(p.get("rating", 55))
			"ATT": a.append(p.get("rating", 55))
	var gkr := _max(gk)
	var dr := _avg_top(d, 4)
	var mr := _avg_top(m, 4)
	var ar := _avg_top(a, 2)
	var atk := 0.75 * ar + 0.25 * mr
	var deff := 0.3 * gkr + 0.7 * dr
	var ovr := int(round(0.4 * atk + 0.3 * mr + 0.3 * deff))
	return {"atk": atk, "mid": mr, "def": deff, "gk": gkr, "ovr": ovr}

func club_overall(club: Dictionary) -> int:
	return int(club_strength(club).get("ovr", 55))

func squad_value(club: Dictionary) -> float:
	var v := 0.0
	for p in club.get("players", []):
		v += float(p.get("value", 0.0))
	return snappedf(v, 0.1)
