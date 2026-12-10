extends Node
# Singleton (autoload): simula uma partida a partir da força dos dois clubes.

func simulate(home: Dictionary, away: Dictionary) -> Dictionary:
	var hs := GameData.club_strength(home)
	var aw := GameData.club_strength(away)
	var hx := _xg(hs.atk + 4.0, aw.def)   # vantagem de jogar em casa
	var ax := _xg(aw.atk, hs.def + 2.0)
	return {"gh": _poisson(hx), "ga": _poisson(ax), "hx": hx, "ax": ax}

func _xg(atk: float, deff: float) -> float:
	var base := 1.35 + (atk - deff) * 0.055
	return clampf(base, 0.2, 4.5)

func _poisson(lmb: float) -> int:
	var l := exp(-lmb)
	var k := 0
	var p := 1.0
	while true:
		k += 1
		p *= randf()
		if p <= l:
			break
		if k > 25:
			break
	return k - 1
