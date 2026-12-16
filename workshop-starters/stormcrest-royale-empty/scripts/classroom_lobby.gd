extends Node
## TODO Stage 8: classroom lobby over WebSocket with room codes, shared seed and standings.
func create_room(_display_name: String = "") -> void:
	pass

func connect_room(_code: String, _display_name: String) -> void:
	pass

func leave_room(_emit_update: bool = true) -> void:
	pass

func start_lobby_match() -> bool:
	return false

func report_result(_stats: Dictionary) -> void:
	pass
