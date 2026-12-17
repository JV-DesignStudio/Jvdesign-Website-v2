extends Node
## Classroom lobby over WebSocket or direct P2P. A teacher can run the local
## relay, open a room and share the link with a room code. Two browsers can also
## connect directly with a peer-to-peer invite code and reply code, with no
## relay server at all. Everyone gets the same seeded match, sees each other's
## rangers move and results appear on a shared standings list. There are no
## accounts; names and results live in memory only.

signal lobby_updated
signal match_started
signal duel_started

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
var pending_host := false
var pending_p2p_offer := ""
var _socket_error := ""
var _result_sent := false

var p2p_role := ""
var p2p_offer_code := ""
var p2p_reply_code := ""
var _p2p_seen_state := "off"
var _p2p_host_result = null
var _p2p_guest_result = null
var duel_active := false
var duel_seed := 0
var duel_mode := "duel"
var duel_map := "courtyard"
var duel_player_count := 2
var duel_messages: Array[Dictionary] = []
var game_events: Array[Dictionary] = []
var _p2p_results: Dictionary = {}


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
			var host_rx := RegEx.new()
			host_rx.compile("(?:[?&])host=1(?:&|$)")
			if host_rx.search(search) != null:
				pending_host = true
			var hash_text := str(js.eval("window.location.hash"))
			var offer_rx := RegEx.new()
			offer_rx.compile("p2p-offer=([A-Za-z0-9_-]+)")
			var offer_found := offer_rx.search(search + "&" + hash_text)
			if offer_found != null:
				pending_p2p_offer = offer_found.get_string(1)


func _configured_relay() -> String:
	var raw := ""
	if OS.has_feature("web"):
		var js = Engine.get_singleton("JavaScriptBridge")
		if js:
			raw = str(js.eval("(typeof window!=='undefined' && window.STORMCREST_RELAY) ? String(window.STORMCREST_RELAY) : ''"))
	if raw.strip_edges() == "":
		raw = OS.get_environment("STORMCREST_RELAY")
	return raw.strip_edges()


func _lobby_url_from_base(base: String) -> String:
	var url := base.strip_edges().trim_suffix("/")
	if url.begins_with("https://"):
		url = "wss://" + url.trim_prefix("https://")
	elif url.begins_with("http://"):
		url = "ws://" + url.trim_prefix("http://")
	if url.ends_with("/stormcrest-lobby"):
		return url
	if url.ends_with("/stormcrest-health"):
		url = url.trim_suffix("/stormcrest-health")
	return url + WS_PATH


func relay_url() -> String:
	var configured := _configured_relay()
	if configured != "" and configured != "auto":
		return _lobby_url_from_base(configured)
	if OS.has_feature("web"):
		var js = Engine.get_singleton("JavaScriptBridge")
		if js:
			return str(js.eval("(function(){var p=location.protocol==='https:'?'wss:':'ws:';return p+'//'+location.host+'" + WS_PATH + "';})()"))
	return "ws://127.0.0.1:%d%s" % [RELAY_PORT, WS_PATH]


func share_origin() -> String:
	if OS.has_feature("web"):
		var js = Engine.get_singleton("JavaScriptBridge")
		if js:
			var lan := str(js.eval("(function(){try{var m=document.querySelector('meta[name=stormcrest-lan-origin]');return m?m.getAttribute('content'):'';}catch(e){return '';}})()")).strip_edges()
			if lan != "":
				return lan.trim_suffix("/")
			return str(js.eval("location.origin")).trim_suffix("/")
	return "http://<teacher-ip>:%d" % RELAY_PORT


func share_url() -> String:
	if room_code == "" or p2p_role != "":
		return ""
	var relay := _configured_relay()
	var relay_param := ""
	if relay != "" and relay != "auto":
		relay_param = "&relay=" + relay.uri_encode()
	if OS.has_feature("web"):
		var js = Engine.get_singleton("JavaScriptBridge")
		if js:
			return share_origin() + str(js.eval("location.pathname")) + "?room=" + room_code + relay_param
	return "http://<teacher-ip>:%d/workshops/demos/stormcrest-royale/index.html?room=%s" % [RELAY_PORT, room_code]


func _settings_node():
	return get_node_or_null("/root/Settings")


func default_name() -> String:
	var settings = _settings_node()
	if settings:
		var saved := str(settings.player_name).strip_edges()
		if saved != "":
			return saved.substr(0, 20)
		var ch: Dictionary = settings.get_character()
		return "%s %d" % [str(ch["name"]), randi_range(10, 99)]
	return "Ranger %d" % randi_range(10, 99)


func relay_available() -> bool:
	if not OS.has_feature("web"):
		return true
	var js = Engine.get_singleton("JavaScriptBridge")
	if js == null:
		return false
	var raw := str(js.eval("(function(){try{if(typeof window==='undefined')return '0';var m=document.querySelector('meta[name=stormcrest-lan-origin]');if(m&&m.getAttribute('content'))return '1';var raw=(typeof window.STORMCREST_RELAY!=='undefined')?String(window.STORMCREST_RELAY):'';if(raw==='auto')return '1';if(raw&&raw!=='auto')return '1';if(String(window.location.port)==='8789')return '1';return '0';}catch(e){return '0';}})()"))
	return _p2p_ok(raw)


func create_room(display_name: String = "") -> void:
	var chars := "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	var code := ""
	for i in 4:
		code += chars[randi_range(0, chars.length() - 1)]
	connect_room(code, display_name)


func _room_code_valid(code: String) -> bool:
	if code.length() < 3 or code.length() > 12:
		return false
	for i in code.length():
		var ch := code[i]
		var ok := (ch >= "A" and ch <= "Z") or (ch >= "0" and ch <= "9") or ch == "_" or ch == "-"
		if not ok:
			return false
	return true


func connect_room(code: String, display_name: String) -> void:
	leave_room(false)
	room_code = code.strip_edges().to_upper()
	if not _room_code_valid(room_code):
		status_text = "Enter the 3 to 12 letter or number room code from the host."
		room_code = ""
		lobby_updated.emit()
		return
	player_name = display_name.strip_edges()
	if player_name == "":
		player_name = default_name()
	_socket_error = ""
	socket = WebSocketPeer.new()
	var url: String = relay_url() + "?room=" + room_code
	var err := socket.connect_to_url(url)
	if err != OK:
		status_text = "Could not reach the classroom relay. Is the teacher relay running?"
		socket = null
		lobby_updated.emit()
		return
	connecting = true
	connected = false
	status_text = "Connecting to room %s..." % room_code
	lobby_updated.emit()


func _p2p_eval(expr: String) -> Variant:
	if not OS.has_feature("web"):
		return null
	var js = Engine.get_singleton("JavaScriptBridge")
	if js == null:
		return null
	return js.eval(expr)


func _p2p_ok(value) -> bool:
	var text := str(value).strip_edges().to_lower()
	return text == "true" or text == "1"


func p2p_supported() -> bool:
	if not OS.has_feature("web"):
		return false
	return _p2p_ok(_p2p_eval("(typeof StormcrestP2P !== 'undefined' && StormcrestP2P.supported()) ? '1' : '0'"))


func _p2p_clean_code(text: String) -> String:
	var out := ""
	for i in text.length():
		var ch := text[i]
		if ch != " " and ch != "\n" and ch != "\r" and ch != "\t":
			out += ch
	return out


func _p2p_extract_code(text: String, marker: String) -> String:
	var rx := RegEx.new()
	rx.compile(marker + "=([A-Za-z0-9_-]+)")
	var found := rx.search(text)
	if found != null:
		return found.get_string(1)
	return _p2p_clean_code(text)


func _web_page_link() -> String:
	if not OS.has_feature("web"):
		return ""
	var js = Engine.get_singleton("JavaScriptBridge")
	if js == null:
		return ""
	return str(js.eval("location.origin+location.pathname")).trim_suffix("/")


func p2p_invite_link() -> String:
	if p2p_role != "host" or p2p_offer_code == "":
		return ""
	var base := _web_page_link()
	if base == "":
		return ""
	return base + "#p2p-offer=" + p2p_offer_code


func p2p_reply_link() -> String:
	if p2p_role != "guest" or p2p_reply_code == "":
		return ""
	var base := _web_page_link()
	if base == "":
		return ""
	return base + "#p2p-reply=" + p2p_reply_code


func _p2p_begin_host(display_name: String) -> void:
	player_name = display_name.strip_edges()
	if player_name == "":
		player_name = default_name()
	p2p_role = "host"
	room_code = "P2P"
	client_id = 1
	host_id = 1
	is_host = true
	players = [{"id": 1, "name": player_name, "character": "Ranger"}]
	standings.clear()
	in_match = false
	_result_sent = false
	p2p_offer_code = ""
	p2p_reply_code = ""
	_p2p_seen_state = "off"
	_p2p_host_result = null
	_p2p_guest_result = null
	_p2p_results.clear()
	duel_active = false
	status_text = "Creating invite code..."


func start_p2p_host(display_name: String = "") -> bool:
	leave_room(false)
	if not p2p_supported():
		status_text = "Direct P2P works in the browser demo"
		lobby_updated.emit()
		return false
	_p2p_begin_host(display_name)
	lobby_updated.emit()
	var ok: bool = _p2p_ok(_p2p_eval("StormcrestP2P.host()"))
	if not ok:
		p2p_role = ""
		status_text = "Could not start a direct connection"
		lobby_updated.emit()
	return ok


func _p2p_begin_guest(display_name: String) -> void:
	player_name = display_name.strip_edges()
	if player_name == "":
		player_name = default_name()
	p2p_role = "guest"
	room_code = "P2P"
	client_id = 2
	host_id = 1
	is_host = false
	players.clear()
	standings.clear()
	in_match = false
	_result_sent = false
	p2p_offer_code = ""
	p2p_reply_code = ""
	_p2p_seen_state = "off"
	_p2p_host_result = null
	_p2p_guest_result = null
	_p2p_results.clear()
	duel_active = false
	status_text = "Reading invite code..."


func join_p2p(display_name: String, offer_code: String) -> bool:
	leave_room(false)
	var code := _p2p_extract_code(offer_code, "p2p-offer")
	if code == "":
		status_text = "Paste the host's invite link or code first"
		lobby_updated.emit()
		return false
	if not p2p_supported():
		status_text = "Direct P2P works in the browser demo"
		lobby_updated.emit()
		return false
	_p2p_begin_guest(display_name)
	lobby_updated.emit()
	var ok: bool = _p2p_ok(_p2p_eval("StormcrestP2P.join(" + JSON.stringify(code) + ")"))
	if not ok:
		p2p_role = ""
		status_text = "That invite code did not work"
		lobby_updated.emit()
	return ok


func accept_p2p_reply(answer_code: String) -> bool:
	if p2p_role != "host":
		return false
	var code := _p2p_extract_code(answer_code, "p2p-reply")
	if code == "":
		status_text = "Paste your friend's reply link or code first"
		lobby_updated.emit()
		return false
	var ok: bool = _p2p_ok(_p2p_eval("StormcrestP2P.acceptAnswer(" + JSON.stringify(code) + ")"))
	if not ok:
		status_text = "That reply code did not work"
		lobby_updated.emit()
		return false
	status_text = "Connecting directly..."
	lobby_updated.emit()
	return true


func invite_p2p_guest() -> bool:
	if p2p_role != "host" or not connected:
		return false
	if players.size() >= 4:
		status_text = "Room full: Direct P2P holds up to 4 players."
		lobby_updated.emit()
		return false
	p2p_offer_code = ""
	p2p_reply_code = ""
	status_text = "Creating invite code..."
	lobby_updated.emit()
	var ok: bool = _p2p_ok(_p2p_eval("StormcrestP2P.invite()"))
	if not ok:
		status_text = "Could not create another invite"
		lobby_updated.emit()
	return ok


func leave_room(emit_update: bool = true) -> void:
	if socket:
		socket.close()
	socket = null
	if p2p_role != "":
		_p2p_eval("(typeof StormcrestP2P !== 'undefined') && StormcrestP2P.close()")
	p2p_role = ""
	p2p_offer_code = ""
	p2p_reply_code = ""
	_p2p_seen_state = "off"
	_p2p_host_result = null
	_p2p_guest_result = null
	_p2p_results.clear()
	duel_active = false
	duel_seed = 0
	duel_mode = "duel"
	duel_map = "courtyard"
	duel_player_count = 2
	duel_messages.clear()
	game_events.clear()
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
	_result_sent = false
	_socket_error = ""
	pending_room = ""
	pending_p2p_offer = ""
	status_text = "Not connected"
	if emit_update:
		lobby_updated.emit()


func _send(obj: Dictionary) -> void:
	if p2p_role != "":
		_p2p_eval("StormcrestP2P.send(" + JSON.stringify(JSON.stringify(obj)) + ")")
		return
	if socket and socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
		socket.send_text(JSON.stringify(obj))


func _send_to_peer(slot: int, obj: Dictionary) -> void:
	if p2p_role != "":
		_p2p_eval("StormcrestP2P.sendTo(" + str(slot) + ", " + JSON.stringify(JSON.stringify(obj)) + ")")


func _process(_delta: float) -> void:
	if p2p_role != "":
		prune_remote_players()
		_p2p_poll()
		return
	if socket == null:
		return
	prune_remote_players()
	socket.poll()
	while socket.get_available_packet_count() > 0:
		var text := socket.get_packet().get_string_from_utf8()
		_handle_message(text)
	var st := socket.get_ready_state()
	if st == WebSocketPeer.STATE_OPEN:
		if connecting:
			connecting = false
			connected = true
			status_text = "Connected to room %s" % room_code
			var join_character := "Ranger"
			var join_look := "classic"
			var join_hat := "auto"
			var settings_node = _settings_node()
			if settings_node:
				join_character = str(settings_node.get_character().get("id", "ranger"))
				join_look = settings_node.active_look_palette()
				join_hat = str(settings_node.get_character().get("hat", "auto"))
			_send({"type": "join", "name": player_name, "character": join_character, "look": join_look, "hat": join_hat})
			lobby_updated.emit()
	elif st == WebSocketPeer.STATE_CLOSED:
		if connecting:
			connecting = false
			connected = false
			var message := _socket_error
			var had_relay := relay_available()
			socket = null
			if message != "":
				status_text = message
			elif had_relay:
				status_text = "Could not join room %s. Check the code and try again." % room_code
			else:
				status_text = "No classroom relay here. Create Room starts Direct P2P, or run the teacher relay."
			lobby_updated.emit()
		elif connected:
			connected = false
			in_match = false
			remote_players.clear()
			socket = null
			status_text = "Disconnected from room %s" % room_code
			lobby_updated.emit()
		else:
			socket = null


func send_p2p_message(obj: Dictionary) -> void:
	if p2p_role != "":
		_send(obj)


func send_game_event(kind: String, data: Dictionary = {}) -> void:
	if not connected or not in_match:
		return
	var msg: Dictionary = data.duplicate()
	msg["type"] = "event"
	msg["event"] = kind
	if p2p_role != "":
		msg["id"] = client_id
		msg["name"] = player_name
	_send(msg)


func take_game_events() -> Array[Dictionary]:
	var out: Array[Dictionary] = game_events.duplicate()
	game_events.clear()
	return out


func take_duel_messages() -> Array[Dictionary]:
	var out: Array[Dictionary] = duel_messages.duplicate()
	duel_messages.clear()
	return out


func start_p2p_duel() -> bool:
	return _start_p2p_arena("duel")


func start_p2p_coop() -> bool:
	return _start_p2p_arena("coop")


func start_p2p_survival() -> bool:
	return _start_p2p_arena("survival")


func _start_p2p_arena(mode_name: String) -> bool:
	if not connected or not is_host or p2p_role != "host":
		return false
	duel_seed = randi()
	duel_active = true
	duel_mode = mode_name
	duel_map = "island_cove" if mode_name == "survival" else "courtyard"
	duel_player_count = clampi(players.size(), 2 if mode_name == "duel" else 1, 4)
	duel_messages.clear()
	in_match = false
	_send({
		"type": "duel_start",
		"seed": duel_seed,
		"mode": duel_mode,
		"map": duel_map,
		"players": duel_player_count,
	})
	if duel_mode == "duel":
		status_text = "Direct P2P duel starting..."
	elif duel_mode == "survival":
		status_text = "Direct P2P co-op survival starting..."
	else:
		status_text = "Direct P2P co-op waves starting..."
	lobby_updated.emit()
	duel_started.emit()
	return true


func _p2p_poll() -> void:
	var raw := str(_p2p_eval("(typeof StormcrestP2P !== 'undefined') ? StormcrestP2P.poll() : ''"))
	if raw == "":
		return
	var parsed = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	var data: Dictionary = parsed
	var current_state := str(data.get("state", "idle"))
	var current_code := str(data.get("code", ""))
	var current_error := str(data.get("error", ""))
	if p2p_role == "host" and current_code != "" and current_code != p2p_offer_code:
		p2p_offer_code = current_code
		lobby_updated.emit()
	if p2p_role == "guest" and current_state == "answer-ready" and current_code != "" and current_code != p2p_reply_code:
		p2p_reply_code = current_code
		lobby_updated.emit()
	if current_state != _p2p_seen_state:
		_p2p_seen_state = current_state
		_p2p_on_state(current_state, current_error)
	var opened_slots = data.get("opened", [])
	if p2p_role == "host" and typeof(opened_slots) == TYPE_ARRAY:
		for slot_entry in opened_slots:
			var slot := int(slot_entry)
			if slot > 0:
				_p2p_peer_opened(slot)
	var messages = data.get("messages", [])
	if typeof(messages) == TYPE_ARRAY:
		for entry in messages:
			if typeof(entry) == TYPE_DICTIONARY:
				_p2p_on_message(entry)


func _p2p_on_state(state: String, error_text: String) -> void:
	match state:
		"offering":
			status_text = "Creating invite code..."
			lobby_updated.emit()
		"offer-ready":
			status_text = "Share the invite code, then paste the reply code below."
			lobby_updated.emit()
		"joining":
			status_text = "Reading invite code..."
			lobby_updated.emit()
		"answer-ready":
			status_text = "Send the reply code to your friend, then wait here."
			lobby_updated.emit()
		"connecting":
			status_text = "Connecting directly..."
			lobby_updated.emit()
		"open":
			if not connected:
				connected = true
				connecting = false
				status_text = "Direct P2P  |  Lobby"
				if p2p_role == "guest":
					var guest_character := "Ranger"
					var guest_look := "classic"
					var guest_hat := "auto"
					var guest_settings = _settings_node()
					if guest_settings:
						guest_character = str(guest_settings.get_character().get("id", "ranger"))
						guest_look = guest_settings.active_look_palette()
						guest_hat = str(guest_settings.get_character().get("hat", "auto"))
					_send({"type": "join", "name": player_name, "character": guest_character, "look": guest_look, "hat": guest_hat})
				lobby_updated.emit()
		"closed":
			if connected or connecting:
				connected = false
				connecting = false
				remote_players.clear()
				if p2p_role == "host":
					status_text = "A student disconnected. Press Invite Another Player to make a new invite link."
				elif p2p_role == "guest":
					status_text = "Connection lost. Ask the host for a new invite link and open it here."
				else:
					status_text = "Direct connection closed"
				lobby_updated.emit()
		"error":
			connected = false
			connecting = false
			status_text = error_text if error_text != "" else "Direct connection failed. Ask the host for a new invite link."
			lobby_updated.emit()
		"idle":
			pass


func _p2p_peer_opened(slot: int) -> void:
	if p2p_role != "host":
		return
	var guest_id := slot + 1
	var exists := false
	for entry in players:
		if int(entry.get("id", -1)) == guest_id:
			exists = true
			break
	if not exists:
		players.append({"id": guest_id, "name": "Ranger %d" % guest_id, "character": "Ranger"})
	_send_to_peer(slot, {"type": "welcome", "id": guest_id, "room": "P2P", "hostId": 1})
	_send_to_peer(slot, _p2p_state_payload())
	if not standings.is_empty():
		_send_to_peer(slot, {"type": "standings", "standings": standings})
	lobby_updated.emit()


func _p2p_on_message(data: Dictionary) -> void:
	var kind := str(data.get("type", ""))
	if p2p_role == "host" and data.has("__peer"):
		data["__player"] = int(data["__peer"]) + 1
	if kind == "duel_start":
		duel_active = true
		duel_seed = int(data.get("seed", 0))
		duel_mode = str(data.get("mode", "duel"))
		duel_map = str(data.get("map", "courtyard"))
		duel_player_count = maxi(2 if duel_mode == "duel" else 1, int(data.get("players", 2)))
		duel_messages.clear()
		in_match = false
		if duel_mode == "duel":
			status_text = "Direct P2P duel starting..."
		elif duel_mode == "survival":
			status_text = "Direct P2P co-op survival starting..."
		else:
			status_text = "Direct P2P co-op waves starting..."
		lobby_updated.emit()
		duel_started.emit()
		return
	if kind.begins_with("duel_"):
		if duel_active:
			duel_messages.append(data)
		return
	if p2p_role == "host":
		if kind == "sync":
			var sync_sender := int(data.get("__player", 2))
			data["id"] = sync_sender
			var sync_name := "Ranger"
			var sync_character := "Ranger"
			for entry in players:
				if int(entry.get("id", -1)) == sync_sender:
					sync_name = str(entry.get("name", "Ranger"))
					sync_character = str(entry.get("character", "Ranger"))
					break
			data["name"] = sync_name
			if not data.has("character"):
				data["character"] = sync_character
			_send(data)
			_handle_message(JSON.stringify(data))
			return
		if kind == "event":
			var event_sender := int(data.get("__player", 2))
			data["id"] = event_sender
			var event_name := "Ranger"
			for entry in players:
				if int(entry.get("id", -1)) == event_sender:
					event_name = str(entry.get("name", "Ranger"))
					break
			data["name"] = event_name
			_send(data)
			_handle_message(JSON.stringify(data))
			return
		if kind == "join":
			var sender_id := int(data.get("__player", 2))
			var guest_name := str(data.get("name", "Ranger")).strip_edges().substr(0, 20)
			if guest_name == "":
				guest_name = "Ranger"
			var guest_character := str(data.get("character", "Ranger"))
			var found := false
			for entry in players:
				if int(entry.get("id", -1)) == sender_id:
					entry["name"] = guest_name
					entry["character"] = guest_character
					found = true
					break
			if not found:
				players.append({"id": sender_id, "name": guest_name, "character": guest_character})
			_p2p_send_state()
			if not standings.is_empty():
				_send({"type": "standings", "standings": standings})
			lobby_updated.emit()
			return
		if kind == "result":
			var sender_id := int(data.get("__player", 2))
			_p2p_store_result(sender_id, {
				"placement": maxi(1, int(data.get("placement", 1))),
				"kills": maxi(0, int(data.get("kills", 0))),
				"damage": maxf(0.0, float(data.get("damage", 0.0))),
				"time": maxf(0.0, float(data.get("time", 0.0))),
				"accuracy": maxf(0.0, float(data.get("accuracy", 0.0))),
				"victory": bool(data.get("victory", false)),
			})
			_p2p_refresh_host_standings()
			_send({"type": "standings", "standings": standings})
			_p2p_send_state()
			lobby_updated.emit()
			return
		if kind == "ping":
			_send({"type": "pong"})
			return
		if kind == "bye":
			connected = false
			remote_players.clear()
			status_text = "Friend left the direct session"
			lobby_updated.emit()
			return
	_handle_message(JSON.stringify(data))


func _p2p_state_payload() -> Dictionary:
	var send_players: Array = []
	for entry in players:
		var copy: Dictionary = entry.duplicate()
		var pid := int(copy.get("id", 0))
		copy["hasResult"] = _p2p_results.has(pid)
		send_players.append(copy)
	return {
		"type": "state",
		"room": "P2P",
		"you": 2,
		"hostId": 1,
		"status": "playing" if in_match else "lobby",
		"players": send_players,
		"standings": standings,
	}


func _p2p_send_state() -> void:
	_send(_p2p_state_payload())


func _p2p_store_result(player_id: int, row: Dictionary) -> void:
	_p2p_results[player_id] = row
	if player_id == 1:
		_p2p_host_result = row
	elif player_id == 2:
		_p2p_guest_result = row


func _p2p_guest_name() -> String:
	if players.size() >= 2:
		return str(players[1].get("name", "Ranger"))
	return "Ranger"


func _p2p_row_before(a: Dictionary, b: Dictionary) -> bool:
	var pa := int(a.get("placement", 99))
	var pb := int(b.get("placement", 99))
	if pa == pb:
		return int(a.get("kills", 0)) > int(b.get("kills", 0))
	return pa < pb


func _p2p_refresh_host_standings() -> void:
	var rows: Array = []
	for pid in _p2p_results:
		var row: Dictionary = _p2p_results[pid].duplicate()
		row["id"] = int(pid)
		var pname := "Ranger"
		for entry in players:
			if int(entry.get("id", -1)) == int(pid):
				pname = str(entry.get("name", "Ranger"))
				break
		if int(pid) == 1:
			pname = player_name
		row["name"] = pname
		rows.append(row)
	for i in range(1, rows.size()):
		var current: Dictionary = rows[i]
		var j := i - 1
		while j >= 0 and _p2p_row_before(current, rows[j]):
			rows[j + 1] = rows[j]
			j -= 1
		rows[j + 1] = current
	standings.clear()
	for row in rows:
		standings.append(row)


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
			if data.has("you") and int(data.get("you", -1)) > 0:
				client_id = int(data["you"])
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
				var room_status := str(data["status"])
				if room_status == "lobby" and in_match:
					in_match = false
					_result_sent = false
					remote_players.clear()
				if p2p_role != "":
					status_text = "Direct P2P  |  %s" % room_status.capitalize()
				else:
					status_text = "Room %s  |  %s" % [room_code, room_status.capitalize()]
			lobby_updated.emit()
		"start":
			match_seed = int(data.get("seed", randi()))
			in_match = true
			remote_players.clear()
			_result_sent = false
			if p2p_role != "":
				status_text = "Direct P2P match starting..."
			else:
				status_text = "Match starting in room %s..." % room_code
			lobby_updated.emit()
			match_started.emit()
		"sync":
			var rid := int(data.get("id", -1))
			if rid > 0 and rid != client_id:
				var state: Dictionary = data.duplicate()
				state["last"] = Time.get_ticks_msec()
				remote_players[rid] = state
		"event":
			var event_id := int(data.get("id", -1))
			if event_id > 0 and event_id != client_id:
				data["id"] = event_id
				game_events.append(data)
				if game_events.size() > 64:
					game_events.pop_front()
		"standings":
			standings.clear()
			for entry in data.get("standings", []):
				if typeof(entry) == TYPE_DICTIONARY:
					standings.append(entry)
			lobby_updated.emit()
		"reset":
			in_match = false
			remote_players.clear()
			_result_sent = false
			standings.clear()
			status_text = "Direct P2P  |  Lobby" if p2p_role != "" else "Room %s  |  Lobby" % room_code
			lobby_updated.emit()
		"pong":
			pass
		"error":
			var message := str(data.get("message", "Lobby error"))
			status_text = message
			if connecting:
				_socket_error = message
			lobby_updated.emit()
		"room_closed":
			status_text = "Room closed"
			lobby_updated.emit()


func send_sync(state: Dictionary) -> void:
	if not connected or not in_match:
		return
	var msg: Dictionary = state.duplicate()
	msg["type"] = "sync"
	if p2p_role != "":
		msg["id"] = client_id
		msg["name"] = player_name
	_send(msg)


func set_player_name(new_name: String) -> void:
	player_name = new_name.strip_edges().substr(0, 20)
	if player_name == "":
		player_name = default_name()


func prune_remote_players() -> void:
	var now := Time.get_ticks_msec()
	for id in remote_players.keys():
		var entry: Dictionary = remote_players[id]
		if now - int(entry.get("last", 0)) > 3000:
			remote_players.erase(id)


func start_lobby_match() -> bool:
	if not connected or not is_host or in_match:
		return false
	var seed_value := int(hash("%s-%d-%d" % [room_code, Time.get_unix_time_from_system(), randi()]) & 0x7fffffff)
	if p2p_role == "host":
		match_seed = seed_value
		in_match = true
		_result_sent = false
		remote_players.clear()
		_send({"type": "start", "seed": seed_value, "room": "P2P"})
		status_text = "Direct P2P match starting..."
		lobby_updated.emit()
		match_started.emit()
		return true
	_send({"type": "start", "seed": seed_value})
	return true


func reset_lobby() -> void:
	if not connected or not is_host:
		return
	if p2p_role == "host":
		in_match = false
		standings.clear()
		remote_players.clear()
		_result_sent = false
		_p2p_host_result = null
		_p2p_guest_result = null
		_p2p_results.clear()
		_send({"type": "reset"})
		_p2p_send_state()
		lobby_updated.emit()
		return
	in_match = false
	_result_sent = false
	remote_players.clear()
	standings.clear()
	_send({"type": "reset"})
	lobby_updated.emit()


func report_result(stats: Dictionary) -> void:
	if not connected or not in_match or _result_sent:
		return
	_result_sent = true
	var entry := {
		"placement": int(stats.get("placement", 1)),
		"kills": int(stats.get("kills", 0)),
		"damage": int(stats.get("damage", 0.0)),
		"time": float(stats.get("time", 0.0)),
		"accuracy": float(stats.get("accuracy", 0.0)),
		"victory": bool(stats.get("victory", false)),
	}
	if p2p_role == "host":
		_p2p_store_result(1, entry)
		_p2p_refresh_host_standings()
		_send({"type": "standings", "standings": standings})
		_p2p_send_state()
		lobby_updated.emit()
		return
	entry["type"] = "result"
	_send(entry)


func players_text() -> String:
	ensure_display()
	if not connected and not connecting:
		if pending_room != "":
			return "Room %s is linked in this page. Press Join to enter." % pending_room
		if p2p_role != "":
			return "Direct P2P: press Host P2P or Join P2P to connect two browsers."
		return "Create a room as the teacher, or enter a classmate's room code."
	var lines: Array[String] = []
	if p2p_role != "":
		lines.append("Direct P2P players (%d):" % players.size())
	else:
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
	lines.append("Direct match standings:" if p2p_role != "" else "Class standings:")
	var place := 1
	for entry in standings:
		lines.append("%d. %s  —  #%d  |  %d eliminations  |  %d damage" % [place, str(entry.get("name", "Ranger")), int(entry.get("placement", 1)), int(entry.get("kills", 0)), int(entry.get("damage", 0))])
		place += 1
	return "\n".join(lines)


func ensure_display() -> void:
	pass
