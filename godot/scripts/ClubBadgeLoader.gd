class_name ClubBadgeLoader
extends Node

const CLUBS_PATH = "res://assets/images/clubs/"
const DEFAULT_BADGE = "res://assets/images/clubs/default_shield.png"

static func load_badge(club_id: String) -> Texture2D:
	var file_path = CLUBS_PATH + club_id + ".png"

	if ResourceLoader.exists(file_path):
		return load(file_path) as Texture2D
	else:
		if ResourceLoader.exists(DEFAULT_BADGE):
			return load(DEFAULT_BADGE) as Texture2D
		return null
