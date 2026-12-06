extends Control

func _ready() -> void:
	$VBox/BtnNew.pressed.connect(_on_new)
	$VBox/BtnQuit.pressed.connect(_on_quit)

func _on_new() -> void:
	get_tree().change_scene_to_file("res://scenes/CareerDashboard.tscn")

func _on_quit() -> void:
	get_tree().quit()
