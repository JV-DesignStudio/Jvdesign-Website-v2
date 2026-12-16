extends Node
## Classroom lobby over WebSocket. A teacher runs the local relay, opens a room
## and shares the link with a room code. Everyone joins the lobby, the host
## starts one seeded match, and results appear on a shared leaderboard.
## There are no accounts; names and results live only in relay memory.

signal lobby_updated
signal match_started

const WS_PATH := "/stormcrest-lobby"
const RELAY_PORT := 8789

var socket: WebSocketPeer = null
var connected := false
var connecting := false
var room_code := ""
var player_name := ""
var client_id := -1
var host_id := -1
var is_host := false
var players: Array[Dictionary] = []
var standings: Array[Dictionary] = []
var remote_players: Dictionary = {}
var status_text := "Not connected"
var match_seed := 0
var in_match := false
var pending_room := ""
var _result_sent := false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if OS.has_feature("web"):
		var js = Engine.get_singleton("JavaScriptBridge")
		if js:
			var search := str(js.eval("window.location.search"))
			var rx := RegEx.new()
			rx.compile("room=([A-Za-z0-9_-]{3,12})")
			var found := rx.search(search)
			if found:
				pending_room = found.get_string(1).to_upper()


func relay_url() -> String:
	var env_url := OS.get_environment("STORMCREST_RELAY")
	if env_url != "":
		return env_url
	if OS.has_feature("web"):
		var js = Engine.get_singleton("JavaScriptBridge")
		if js:
			return str(js.eval("(function(){var p=location.protocol==='https:'?'wss:':'ws:';return p+'//'+location.host+'" + WS_PATH + "';})()"))
	return "ws://127.0.0.1:%d%s" % [RELAY_PORT, WS_PATH]


func share_url() -> String:
	if room_code == "":
		return ""
	if OS.has_feature("web"):
		var js = Engine.get_singleton("JavaScriptBridge")
		if js:
			return str(js.eval("location.origin+location.pathname")) + "?room=" + room_code
	return "http://<teacher-ip>:%d/workshops/demos/stormcrest-royale/index.html?room=%s" % [RELAY_PORT, room_code]


func _settings_node():
	return get_node_or_null("/root/Settings")


func default_name() -> String:
	var settings = _settings_node()
	if settings:
		var ch: Dictionary = settings.get_character()
		return "%s %d" % [str(ch["name"]), randi_range(10, 99)]
	return "Ranger %d" % randi_range(10, 99)


func create_room(display_name: String = "") -> void:
	var chars := "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	var code := ""
	for i in 4:
		code += chars[randi_range(0, chars.length() - 1)]
	connect_room(code, display_name)


func connect_room(code: String, display_name: String) -> void:
	leave_room(false)
	room_code = code.strip_edges().to_upper()
	if room_code == "":
		return
	player_name = display_name.strip_edges()
	if player_name == "":
		player_name = default_name()
	socket = WebSocketPeer.new()
	var url: String = relay_url() + "?room=" + room_code
	var err := socket.connect_to_url(url)
	if err != OK:
		status_text = "Could not reach the classroom relay"
		socket = null
		lobby_updated.emit()
		return
	connecting = true
	connected = false
	status_text = "Connecting to room %s..." % room_code
	lobby_updated.emit()


func leave_room(emit_update: bool = true) -> void:
	if socket:
		socket.close()
	socket = null
	connected = false
	connecting = false
	room_code = ""
	client_id = -1
	host_id = -1
	is_host = false
	players.clear()
	standings.clear()
	remote_players.clear()
	in_match = false
	status_text = "Not connected"
	if emit_update:
		lobby_updated.emit()


func _send(obj: Dictionary) -> void:
	if socket and socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
		socket.send_text(JSON.stringify(obj))


func _process(_delta: float) -> void:
	if socket == null:
		return
	prune_remote_players()
	socket.poll()
	var st := socket.get_ready_state()
	if st == WebSocketPeer.STATE_OPEN:
		if connecting:
			connecting = false
			connected = true
			status_text = "Connected to room %s" % room_code
			_send({"type": "join", "name": player_name})
			lobby_updated.emit()
		while socket.get_available_packet_count() > 0:
			var text := socket.get_packet().get_string_from_utf8()
			_handle_message(text)
	elif st == WebSocketPeer.STATE_CLOSED:
		if connected or connecting:
			connected = false
			connecting = false
			status_text = "Disconnected from room"
			socket = null
			lobby_updated.emit()


func _handle_message(text: String) -> void:
	var parsed = JSON.parse_string(text)
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	var data: Dictionary = parsed
	match str(data.get("type", "")):
		"welcome":
			client_id = int(data.get("id", -1))
			host_id = int(data.get("hostId", -1))
			is_host = client_id == host_id
			if data.has("room"):
				room_code = str(data["room"])
			lobby_updated.emit()
		"state":
			host_id = int(data.get("hostId", host_id))
			is_host = client_id == host_id and client_id >= 0
			players.clear()
			for entry in data.get("players", []):
				if typeof(entry) == TYPE_DICTIONARY:
					players.append(entry)
			standings.clear()
			for entry in data.get("standings", []):
				if typeof(entry) == TYPE_DICTIONARY:
					standings.append(entry)
			if data.has("status"):
				status_text = "Room %s  |  %s" % [room_code, str(data["status"]).capitalize()]
			lobby_updated.emit()
		"start":
			match_seed = int(data.get("seed", randi()))
			in_match = true
			remote_players.clear()
			_result_sent = false
			status_text = "Match starting in room %s..." % room_code
			lobby_updated.emit()
			match_started.emit()
		"sync":
			var rid := int(data.get("id", -1))
			if rid > 0 and rid != client_id:
				var state: Dictionary = data.duplicate()
				state["last"] = Time.get_ticks_msec()
				remote_players[rid] = state
		"error":
			status_text = str(data.get("message", "Lobby error"))
			lobby_updated.emit()
		"room_closed":
			status_text = "Room closed"
			lobby_updated.emit()


func send_sync(state: Dictionary) -> void:
	if not connected or not in_match:
		return
	var msg: Dictionary = state.duplicate()
	msg["type"] = "sync"
	_send(msg)


func prune_remote_players() -> void:
	var now := Time.get_ticks_msec()
	for id in remote_players.keys():
		var entry: Dictionary = remote_players[id]
		if now - int(entry.get("last", 0)) > 3000:
			remote_players.erase(id)


func start_lobby_match() -> bool:
	if not connected or not is_host:
		return false
	var seed_value := int(hash("%s-%d-%d" % [room_code, Time.get_unix_time_from_system(), randi()]) & 0x7fffffff)
	_send({"type": "start", "seed": seed_value})
	return true


func reset_lobby() -> void:
	if connected and is_host:
		_send({"type": "reset"})


func report_result(stats: Dictionary) -> void:
	if not connected or not in_match or _result_sent:
		return
	_result_sent = true
	_send({
		"type": "result",
		"placement": int(stats.get("placement", 1)),
		"kills": int(stats.get("kills", 0)),
		"damage": int(stats.get("damage", 0.0)),
		"time": float(stats.get("time", 0.0)),
		"accuracy": float(stats.get("accuracy", 0.0)),
		"victory": bool(stats.get("victory", false)),
	})


func players_text() -> String:
	ensure_display()
	if not connected and not connecting:
		if pending_room != "":
			return "Room %s is linked in this page. Press Join to enter." % pending_room
		return "Create a room as the teacher, or enter a classmate's room code."
	var lines: Array[String] = []
	lines.append("Players in room %s (%d):" % [room_code, players.size()])
	for entry in players:
		var pid := int(entry.get("id", -1))
		var marker := " (host)" if pid == host_id else ""
		var me := " <- you" if pid == client_id else ""
		lines.append("  %s%s%s" % [str(entry.get("name", "Ranger")), marker, me])
	return "\n".join(lines)


func standings_text() -> String:
	if standings.is_empty():
		return "No results yet. Finish a match to appear on the board."
	var lines: Array[String] = []
	lines.append("Class standings:")
	var place := 1
	for entry in standings:
		lines.append("%d. %s  —  #%d  |  %d eliminations  |  %d damage" % [place, str(entry.get("name", "Ranger")), int(entry.get("placement", 1)), int(entry.get("kills", 0)), int(entry.get("damage", 0))])
		place += 1
	return "\n".join(lines)


func ensure_display() -> void:
	pass
