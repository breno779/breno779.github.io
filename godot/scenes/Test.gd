extends Node

func _ready() -> void:
	print("=== SELFTEST ===")
	print("leagues: ", GameData.leagues.size())
	var total_clubs := 0
	for lg in GameData.leagues:
		total_clubs += lg.clubs.size()
	print("clubs: ", total_clubs)

	var fla := GameData.find_club("flamengo")
	print("flamengo found: ", not fla.is_empty(), " ovr=", GameData.club_overall(fla), " squadval=", GameData.squad_value(fla))

	Career.start("flamengo")
	print("league: ", Career.league_id, " rounds: ", Career.total_rounds())
	while not Career.season_over():
		Career.simulate_round()
	print("rounds played: ", Career.round_idx)

	var st := Career.standings()
	print("campeao: ", st[0].name, " pts=", st[0].pts, " J=", st[0].p)
	var mypos := 0
	for i in range(st.size()):
		if st[i].id == "flamengo":
			mypos = i + 1
	print("flamengo pos: ", mypos, "/", st.size(), " pts=", Career.table["flamengo"].pts)

	var games: int = st[0].p
	var consistent := true
	for r in st:
		if r.p != games:
			consistent = false
	print("todos jogaram ", games, " jogos, consistente=", consistent)
	print("=== END ===")
	get_tree().quit()
