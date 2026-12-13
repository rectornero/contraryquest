extends SceneTree
## Screenshots for checking the layout: ./run.sh shots  -> shots/*.png

func _initialize() -> void:
	_run.call_deferred()


func _snap(name: String) -> void:
	for i in 8:
		await process_frame
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://shots"))
	root.get_viewport().get_texture().get_image().save_png("res://shots/%s.png" % name)
	print("shot " + name)


func _run() -> void:
	var game = root.get_node("Game")
	game.reset()
	var main = load("res://scenes/main.tscn").instantiate()
	main.autostart = false
	root.add_child(main)
	await process_frame
	game.pos = Vector2i(3, 3)
	game.facing = Vector2i.LEFT
	main.enter_map("NerosHouse", game.pos)
	main.box.say("Agata", "stern", "I can see you're awake. Your left eye just opened.")
	print("hud ", main.hud.size, " box ", main.box.size, " panel ", main.box._panel.get_rect(), " vp ", root.get_viewport().get_visible_rect())
	await _snap("01-house-talk")
	main.box.advanced.emit()
	main.box.close()
	game.set_step(100)
	main.busy = false
	main.enter_map("Fourleaves", Vector2i(10, 9))
	main.refresh_people()
	main.hud.show_goal()
	await _snap("02-village-goal")
	main.hud.toggle_satchel()
	game.give("Grandma's Coins")
	main.hud.toggle_satchel()
	main.hud.toggle_satchel()
	await _snap("03-satchel")
	quit()
