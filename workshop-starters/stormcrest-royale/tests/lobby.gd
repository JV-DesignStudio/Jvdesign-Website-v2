extends SceneTree
## Headless checks for the classroom lobby state: room-code validation, host
## role from state updates, reset handling, error messages and relay reset.
## Run: godot --headless --fixed-fps 60 --path . -s tests/lobby.gd

var failures := 0
var checks := 0


func check(name: String, ok: bool, detail: String = "") -> void:
	checks += 1
	if ok:
		print("PASS %s %s" % [name, detail])
	else:
		failures += 1
		print("FAIL %s %s" % [name, detail])


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var lobby = root.get_node("Lobby")
	lobby.leave_room(false)

	check("room code validation accepts generated codes", lobby._room_code_valid("AB12") and lobby._room_code_valid("CLASS-1") and not lobby._room_code_valid("!") and not lobby._room_code_valid("AB") and not lobby._room_code_valid("ABCDEFGHJKLMN"))
	lobby.connect_room("!", "Tester")
	check("invalid room code stops before connecting and explains why", lobby.socket == null and not lobby.connecting and lobby.room_code == "" and lobby.status_text.contains("3 to 12"), lobby.status_text)
	lobby.leave_room(false)

	lobby.room_code = "CLASS1"
	lobby._handle_message(JSON.stringify({"type": "welcome", "id": 2, "room": "CLASS1", "hostId": 1}))
	lobby._handle_message(JSON.stringify({"type": "state", "you": 2, "hostId": 1, "status": "lobby", "players": [{"id": 1, "name": "Teacher"}, {"id": 2, "name": "Student"}], "standings": []}))
	check("state gives the guest its id and role", lobby.client_id == 2 and lobby.host_id == 1 and not lobby.is_host and lobby.players.size() == 2)
	lobby.in_match = true
	lobby.remote_players[1] = {"name": "Teacher", "last": Time.get_ticks_msec()}
	lobby._handle_message(JSON.stringify({"type": "state", "you": 2, "hostId": 1, "status": "lobby", "players": [{"id": 1, "name": "Teacher"}, {"id": 2, "name": "Student"}], "standings": []}))
	check("a lobby state after a match clears the old match flags", not lobby.in_match and lobby.remote_players.is_empty())
	lobby._handle_message(JSON.stringify({"type": "state", "you": 2, "hostId": 2, "status": "lobby", "players": [{"id": 2, "name": "Student"}], "standings": []}))
	check("host migration promotes the remaining player", lobby.is_host and lobby.client_id == 2 and lobby.host_id == 2)

	lobby._handle_message(JSON.stringify({"type": "start", "seed": 4242}))
	check("start message sets the shared seed and match flag", lobby.in_match and lobby.match_seed == 4242)
	check("host cannot start a second time while already in a match", lobby.start_lobby_match() == false)
	lobby._handle_message(JSON.stringify({"type": "event", "event": "shot", "id": 3, "name": "Friend", "x": 1, "y": 2, "z": 3, "dx": 0, "dy": 0, "dz": -1, "weapon": "ar"}))
	lobby._handle_message(JSON.stringify({"type": "event", "event": "shot", "id": 2, "name": "Student", "x": 0, "y": 2, "z": 0, "dx": 0, "dy": 0, "dz": -1, "weapon": "pistol"}))
	check("friend shot events queue and own echoes are ignored", lobby.game_events.size() == 1 and int(lobby.game_events[0].get("id", 0)) == 3)
	var drained: Array[Dictionary] = lobby.take_game_events()
	check("game events drain cleanly", drained.size() == 1 and lobby.game_events.is_empty())
	lobby.connected = true
	lobby.p2p_role = ""
	lobby.socket = null
	lobby.standings.clear()
	lobby.standings.append({"name": "Teacher", "placement": 1})
	lobby._result_sent = true
	check("relay reset is local immediately", lobby.reset_lobby() == null and not lobby.in_match and lobby.standings.is_empty() and not lobby._result_sent)
	lobby._handle_message(JSON.stringify({"type": "reset"}))
	check("reset message returns to the lobby status", not lobby.in_match and lobby.status_text.contains("Lobby"), lobby.status_text)

	lobby.leave_room(false)
	lobby.room_code = "FULL1"
	lobby.connecting = true
	lobby._handle_message(JSON.stringify({"type": "error", "message": "Room is full"}))
	check("relay errors are kept for the closed-socket message", lobby.status_text == "Room is full" and lobby._socket_error == "Room is full")
	lobby.leave_room(false)
	check("leave clears the error and pending state", lobby._socket_error == "" and lobby.room_code == "" and lobby.players.is_empty() and not lobby.connected)
	check("LAN share origin fallback is present outside the browser", lobby.share_origin().begins_with("http://<teacher-ip>:8789"), lobby.share_origin())
	check("invite and reply links extract their P2P codes", lobby._p2p_extract_code("https://jvdesignstudio.co.uk/workshops/demos/stormcrest-royale/index.html#p2p-offer=ABC123", "p2p-offer") == "ABC123" and lobby._p2p_extract_code("https://jvdesignstudio.co.uk/#p2p-reply=REPLY_9", "p2p-reply") == "REPLY_9" and lobby._p2p_extract_code("RAWCODE", "p2p-offer") == "RAWCODE")
	check("P2P link helpers are blank outside the browser", lobby.p2p_invite_link() == "" and lobby.p2p_reply_link() == "")

	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)
