extends Node
# net.gd - LAN co-op for Who Goes There? 3D. Autoload named "Net".
# solo (offline) is the default. Host opens port 7777, Join connects to an IP.

signal peer_joined(id: int)
signal peer_left(id: int)
signal join_ok
signal join_failed(message: String)

const PORT := 7777
const MAX_PLAYERS := 8

var mode: String = "offline"   # offline, host, client
var last_error: String = ""


func _ready() -> void:
    multiplayer.peer_connected.connect(func(id: int) -> void: peer_joined.emit(id))
    multiplayer.peer_disconnected.connect(func(id: int) -> void: peer_left.emit(id))
    multiplayer.connected_to_server.connect(func() -> void: join_ok.emit())
    multiplayer.connection_failed.connect(func() -> void:
        last_error = "Could not reach the host."
        join_failed.emit(last_error)
    )
    multiplayer.server_disconnected.connect(func() -> void:
        last_error = "The host left the game."
        join_failed.emit(last_error)
    )


func host(port: int = PORT) -> bool:
    reset()
    var peer := ENetMultiplayerPeer.new()
    var err := peer.create_server(port, MAX_PLAYERS)
    if err != OK:
        last_error = "Could not start the host. Is port %d already in use?" % port
        return false
    multiplayer.multiplayer_peer = peer
    mode = "host"
    return true


func join(address: String, port: int = PORT) -> bool:
    reset()
    var peer := ENetMultiplayerPeer.new()
    var err := peer.create_client(address.strip_edges(), port)
    if err != OK:
        last_error = "Could not connect to %s." % address
        return false
    multiplayer.multiplayer_peer = peer
    mode = "client"
    return true


func reset() -> void:
    if multiplayer.multiplayer_peer != null:
        multiplayer.multiplayer_peer.close()
    multiplayer.multiplayer_peer = null
    mode = "offline"


func is_online() -> bool:
    return mode != "offline"


# Offline and host both run the game logic; only clients defer to the host.
func is_authority() -> bool:
    return mode != "client"
