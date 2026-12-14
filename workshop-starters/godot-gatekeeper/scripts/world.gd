extends Node3D
# world.gd - builds the checkpoint and runs one day at a time.
# Solo, host and client all share this scene. Solo and the host are the authority
# for visitors and the economy; clients send their calls to the host over ENet.

const SurvivorScene := preload("res://scenes/survivor_3d.tscn")
const PlayerScene := preload("res://scenes/player.tscn")
const GateScript := preload("res://scripts/gate_controller.gd")
const RulebookScript := preload("res://scripts/rulebook.gd")
const DayScript := preload("res://scripts/day_manager.gd")
const HudScript := preload("res://scripts/hud.gd")
const Thermometer := preload("res://scripts/thermometer.gd")
const Magnifier := preload("res://scripts/magnifying_glass.gd")
const SND_STAMP := preload("res://sfx/stamp.wav")
const SND_ALARM := preload("res://sfx/alarm.wav")
const SND_WIN := preload("res://sfx/victory.wav")

const DAY_SECONDS := 80.0
const GATE_Z := -4.0
const NEAR_DISTANCE := 8.0

var player: CharacterBody3D
var hud
var gate
var day_manager
var rulebook

var current_survivor = null
var _temp_known := false
var _spots_known := false
var _deciding := false
var _day_ended := false
var _sfx_stamp: AudioStreamPlayer
var _sfx_alarm: AudioStreamPlayer
var _sfx_win: AudioStreamPlayer

var _players: Dictionary = {}
var _local_id: int = 1
var _online := false
var _authority := true


func _ready() -> void:
    # Clear focus carried over from the menu so the first input is not swallowed.
    get_viewport().gui_release_focus()
    _build_environment()
    _build_static()
    _build_actors()
    _wire()

    _online = Net.is_online()
    _authority = Net.is_authority()
    _local_id = multiplayer.get_unique_id() if _online else 1

    if _online:
        Net.peer_joined.connect(_on_peer_joined)
        Net.peer_left.connect(_on_peer_left)

    _spawn_player(_local_id, true)

    if _online and not _authority:
        _spawn_player(1, false)
        hud.set_prompt("Connected. Waiting for the host to start the day...")
        rpc_id(1, "net_hello")
    else:
        GameManager.new_game()
        _start_day()


# ─── SCENE BUILD ─────────────────────────────────────────
func _build_environment() -> void:
    var world_env := WorldEnvironment.new()
    var environment := Environment.new()
    environment.background_mode = Environment.BG_COLOR
    environment.background_color = Color(0.55, 0.62, 0.72)
    environment.ambient_light_color = Color(0.72, 0.74, 0.8)
    environment.ambient_light_energy = 0.65
    world_env.environment = environment
    add_child(world_env)

    var sun := DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-55, -35, 0)
    sun.shadow_enabled = true
    add_child(sun)


func _build_static() -> void:
    var floor_body := StaticBody3D.new()
    floor_body.name = "Floor"
    var floor_collision := CollisionShape3D.new()
    var floor_shape := BoxShape3D.new()
    floor_shape.size = Vector3(30, 1, 64)
    floor_collision.shape = floor_shape
    floor_collision.position = Vector3(0, -0.5, 4)
    floor_body.add_child(floor_collision)
    var floor_mesh := CSGBox3D.new()
    floor_mesh.size = Vector3(30, 1, 64)
    floor_mesh.position = Vector3(0, -0.5, 4)
    var floor_material := StandardMaterial3D.new()
    floor_material.albedo_color = Color(0.42, 0.45, 0.42)
    floor_mesh.material = floor_material
    floor_body.add_child(floor_mesh)
    add_child(floor_body)

    var path_mesh := CSGBox3D.new()
    path_mesh.size = Vector3(4.5, 0.05, 24)
    path_mesh.position = Vector3(0, 0.03, 3)
    var path_material := StandardMaterial3D.new()
    path_material.albedo_color = Color(0.62, 0.6, 0.52)
    path_mesh.material = path_material
    add_child(path_mesh)

    _wall(Vector3(-14, 2, 4), Vector3(1, 4, 64))
    _wall(Vector3(14, 2, 4), Vector3(1, 4, 64))
    _wall(Vector3(0, 2, -28), Vector3(30, 4, 1))


func _wall(pos: Vector3, size: Vector3) -> void:
    var body := StaticBody3D.new()
    body.position = pos
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = size
    collision.shape = shape
    body.add_child(collision)
    var mesh := CSGBox3D.new()
    mesh.size = size
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.3, 0.32, 0.36)
    mesh.material = material
    body.add_child(mesh)
    add_child(body)


func _build_actors() -> void:
    gate = Node3D.new()
    gate.name = "Gate"
    gate.set_script(GateScript)
    gate.position = Vector3(0, 0, GATE_Z)
    add_child(gate)

    rulebook = Node3D.new()
    rulebook.name = "Rulebook"
    rulebook.set_script(RulebookScript)
    rulebook.position = Vector3(4.8, 1.8, -5.0)
    rulebook.rotation_degrees = Vector3(0, 152, 0)
    add_child(rulebook)

    day_manager = Node.new()
    day_manager.name = "DayManager"
    day_manager.set_script(DayScript)
    add_child(day_manager)

    hud = CanvasLayer.new()
    hud.name = "HUD"
    hud.set_script(HudScript)
    add_child(hud)
    hud.world = self

    _build_audio()


func _build_audio() -> void:
    _sfx_stamp = _make_sound(SND_STAMP, -6.0)
    _sfx_alarm = _make_sound(SND_ALARM, -7.0)
    _sfx_win = _make_sound(SND_WIN, -5.0)


func _make_sound(stream: AudioStream, volume_db: float) -> AudioStreamPlayer:
    var sound := AudioStreamPlayer.new()
    sound.stream = stream
    sound.volume_db = volume_db
    add_child(sound)
    return sound


func _wire() -> void:
    GameManager.rule_changed.connect(_on_rule_changed)
    GameManager.state_changed.connect(_on_state_changed)
    day_manager.day_done.connect(_on_day_timeout)
    day_manager.tick.connect(_on_tick)


# ─── PLAYERS ─────────────────────────────────────────────
func _spawn_player(id: int, local: bool) -> void:
    if _players.has(id):
        return
    var p = PlayerScene.instantiate()
    p.name = "Player_%d" % id
    p.player_id = id
    p.is_local = local
    p.net_world = self if _online else null
    p.position = _spawn_position(id)
    add_child(p)
    _players[id] = p
    if local:
        player = p


func _spawn_position(id: int) -> Vector3:
    return Vector3(float((id % 3) - 1) * 1.5, 1.0, 2.0 + float(id % 2) * 1.2)


func _on_peer_joined(id: int) -> void:
    if _authority:
        rpc("net_register_player", id)


func _on_peer_left(id: int) -> void:
    if _players.has(id):
        _players[id].queue_free()
        _players.erase(id)


func report_player_position(id: int, pos: Vector3) -> void:
    if _online:
        rpc("net_player_pos", id, pos)


@rpc("any_peer", "call_remote", "unreliable")
func net_player_pos(id: int, pos: Vector3) -> void:
    var p = _players.get(id)
    if p != null and not p.is_local:
        p.position = p.position.lerp(pos, 0.4)


@rpc("any_peer", "call_local")
func net_register_player(id: int) -> void:
    # Spawning is deferred: this can arrive during the peer_connected signal,
    # when the scene tree is still busy adding/removing nodes.
    var local := id == _local_id
    _spawn_player.call_deferred(id, local)


@rpc("any_peer", "call_remote")
func net_hello() -> void:
    if not _authority:
        return
    var sender := multiplayer.get_remote_sender_id()
    for pid in _players.keys():
        rpc_id(sender, "net_register_player", int(pid))
    rpc_id(sender, "net_sync_state",
        GameManager.day, GameManager.base_health, GameManager.credits,
        GameManager.visitors_remaining, str(GameManager.rule.get("text", "")),
        current_survivor != null,
        (current_survivor.stats if current_survivor != null else {}))


@rpc("authority", "call_remote")
func net_sync_state(day_value: int, health: int, credits: int, remaining: int, rule_text: String, has_survivor: bool, stats: Dictionary) -> void:
    GameManager.game_state = "playing"
    GameManager.apply_network_state(day_value, health, credits, remaining, rule_text)
    _day_ended = false
    _deciding = false
    _reset_survivor_local()
    hud.hide_panels()
    if has_survivor and stats.size() > 0:
        _spawn_visitor_local(stats)
    day_manager.start_day(DAY_SECONDS)


# ─── DAY / VISITOR FLOW ──────────────────────────────────
func _start_day() -> void:
    _temp_known = false
    _spots_known = false
    _deciding = false
    _day_ended = false
    _reset_survivor_local()
    hud.hide_panels()
    hud.clear_card()
    hud.message("", Color.WHITE)
    hud.set_prompt("Visitors are on their way. Read the rulebook, then check each one.")
    day_manager.start_day(DAY_SECONDS)
    if _online and _authority:
        rpc("net_new_day", GameManager.day, GameManager.base_health, GameManager.credits,
            GameManager.visitors_remaining, str(GameManager.rule.get("text", "")))
    _spawn_next()


@rpc("authority", "call_remote")
func net_new_day(day_value: int, health: int, credits: int, remaining: int, rule_text: String) -> void:
    GameManager.game_state = "playing"
    GameManager.apply_network_state(day_value, health, credits, remaining, rule_text)
    _temp_known = false
    _spots_known = false
    _deciding = false
    _day_ended = false
    _reset_survivor_local()
    hud.hide_panels()
    hud.clear_card()
    hud.message("", Color.WHITE)
    hud.set_prompt("Visitors are on their way. Read the rulebook, then check each one.")
    day_manager.start_day(DAY_SECONDS)


func _spawn_next() -> void:
    if not _authority:
        return
    if GameManager.visitors_remaining <= 0:
        _end_day()
        return
    var stats := _make_stats()
    _spawn_visitor_local(stats)
    if _online:
        rpc("net_spawn_visitor", stats)


@rpc("authority", "call_remote")
func net_spawn_visitor(stats: Dictionary) -> void:
    _spawn_visitor_local(stats)


func _spawn_visitor_local(stats: Dictionary) -> void:
    _reset_survivor_local()
    var survivor = SurvivorScene.instantiate()
    survivor.gate_z = GATE_Z
    survivor.stop_z = GATE_Z + 1.0
    survivor.stats = stats
    survivor.position = Vector3(float(stats.get("spawn_x", 0.0)), 0.9, 12.0)
    add_child(survivor)
    survivor.arrived.connect(_on_survivor_arrived)
    current_survivor = survivor
    _temp_known = false
    _spots_known = false
    hud.clear_card()
    hud.message("", Color.WHITE)


func _reset_survivor_local() -> void:
    if current_survivor != null:
        current_survivor.queue_free()
        current_survivor = null


func _make_stats() -> Dictionary:
    var stats := {
        "temperature": randf_range(96.0, 105.0),
        "has_spots": randf() < 0.45,
        "district": randi_range(1, 9),
        "has_permit": randf() < 0.7,
        "spawn_x": randf_range(-1.6, 1.6)
    }
    if randf() < 0.55 and not GameManager.is_safe(stats, GameManager.rule):
        stats = _force_safe(stats)
    return stats


func _force_safe(stats: Dictionary) -> Dictionary:
    stats["temperature"] = randf_range(97.0, 99.0)
    stats["has_spots"] = false
    stats["has_permit"] = true
    var allowed: Array = GameManager.rule.get("allowed_districts", [])
    if allowed.size() > 0:
        stats["district"] = int(allowed[0])
    return stats


# ─── INPUT ───────────────────────────────────────────────
func _process(_delta: float) -> void:
    if GameManager.game_state == "day_end":
        if Input.is_action_just_pressed("ui_accept") or Input.is_action_just_pressed("next_day"):
            request_next_day()
        return
    if GameManager.game_state != "playing":
        return

    if Input.is_action_just_pressed("interact"):
        request_scan_temp()
    if Input.is_action_just_pressed("inspect"):
        request_inspect()
    if Input.is_action_just_pressed("approve"):
        request_decision(true)
    if Input.is_action_just_pressed("deny"):
        request_decision(false)


func _on_survivor_arrived(survivor) -> void:
    if survivor != current_survivor:
        return
    hud.update_card(survivor.stats, false, false)
    hud.set_prompt("Scan with E and F, then press Q to Admit or X to Deny.")


func request_scan_temp() -> void:
    if not _can_act():
        _warn_far()
        return
    _temp_known = true
    hud.update_card(current_survivor.stats, _temp_known, _spots_known)
    hud.message("Thermometer: %s" % Thermometer.label(current_survivor.stats), Color(0.8, 0.9, 1.0))


func request_inspect() -> void:
    if not _can_act():
        _warn_far()
        return
    _spots_known = true
    hud.update_card(current_survivor.stats, _temp_known, _spots_known)
    hud.message("Magnifying glass: green spots = %s" % Magnifier.label(current_survivor.stats), Color(0.8, 0.9, 1.0))


# ─── DECISIONS ───────────────────────────────────────────
func request_decision(admitted: bool) -> void:
    if not _can_act():
        _warn_far()
        return
    if _authority:
        _resolve_decision(admitted)
    else:
        _deciding = true
        rpc_id(1, "net_request_decision", admitted)


@rpc("any_peer", "call_remote")
func net_request_decision(admitted: bool) -> void:
    if _authority:
        _resolve_decision(admitted)


func _resolve_decision(admitted: bool) -> void:
    if not _authority or _deciding:
        return
    if current_survivor == null or current_survivor.state != "waiting":
        return
    _deciding = true
    var safe: bool = GameManager.is_safe(current_survivor.stats, GameManager.rule)
    var result := GameManager.resolve_decision(safe, admitted)
    GameManager.consume_visitor()
    if _online:
        rpc("net_apply_decision", result.correct, GameManager.credits, GameManager.base_health,
            GameManager.visitors_remaining, admitted, int(result.credits))
    _apply_decision_visuals(result.correct, int(result.credits), admitted, true)


@rpc("authority", "call_remote")
func net_apply_decision(correct: bool, credits: int, health: int, remaining: int, admitted: bool, gain: int) -> void:
    GameManager.apply_network_state(GameManager.day, health, credits, remaining, str(GameManager.rule.get("text", "")))
    _apply_decision_visuals(correct, gain, admitted, false)


func _apply_decision_visuals(correct: bool, gain: int, admitted: bool, authority_follow_up: bool) -> void:
    _deciding = true
    if current_survivor != null:
        gate.set_open(admitted)
        if correct:
            hud.message("CORRECT   +%d credits" % gain, Color(0.55, 0.95, 0.65))
            if _sfx_stamp:
                _sfx_stamp.play()
        else:
            hud.message("MISTAKE   -20 base health", Color(1.0, 0.45, 0.45))
            gate.alarm()
            if _sfx_alarm:
                _sfx_alarm.play()
        current_survivor.start_leaving(admitted)
        current_survivor = null
        hud.clear_card()
        hud.set_prompt("")
    await get_tree().create_timer(0.9).timeout
    gate.set_open(false)
    _deciding = false
    if authority_follow_up and _authority and GameManager.game_state == "playing":
        _check_day()


func _can_act() -> bool:
    if current_survivor == null or current_survivor.state != "waiting":
        return false
    if _deciding or GameManager.game_state != "playing":
        return false
    return _player_near_gate()


func _player_near_gate() -> bool:
    if player == null:
        return false
    var p := player.global_position
    return Vector2(p.x, p.z - GATE_Z).length() <= NEAR_DISTANCE


func _warn_far() -> void:
    if current_survivor != null and current_survivor.state == "waiting" and not _deciding:
        hud.message("Move closer to the gate.", Color(0.95, 0.85, 0.55))


func _check_day() -> void:
    if not _authority:
        return
    if GameManager.visitors_remaining <= 0:
        _end_day()
    else:
        _spawn_next()


# ─── DAY END / RESULT ────────────────────────────────────
func _end_day() -> void:
    if not _authority:
        return
    if _day_ended:
        return
    _day_ended = true
    day_manager.stop()
    var summary := GameManager.day_complete()
    if summary.is_empty():
        return
    if _online:
        rpc("net_day_end", summary)
    if GameManager.game_state == "lost":
        return
    hud.show_day_end(summary)


@rpc("authority", "call_remote")
func net_day_end(summary: Dictionary) -> void:
    GameManager.apply_network_state(int(summary.get("day", GameManager.day)),
        int(summary.get("health", GameManager.base_health)),
        int(summary.get("credits", GameManager.credits)), 0, str(GameManager.rule.get("text", "")))
    GameManager.game_state = "day_end"
    _day_ended = true
    if day_manager:
        day_manager.stop()
    hud.show_day_end(summary)


func request_next_day() -> void:
    if GameManager.game_state != "day_end":
        return
    if _authority:
        _advance_day()
    else:
        rpc_id(1, "net_request_next_day")


@rpc("any_peer", "call_remote")
func net_request_next_day() -> void:
    if _authority:
        _advance_day()


func _advance_day() -> void:
    if not _authority or GameManager.game_state != "day_end":
        return
    hud.hide_panels()
    GameManager.next_day()
    if GameManager.game_state == "won" or GameManager.game_state == "lost":
        return
    _start_day()


func request_restart() -> void:
    if _online:
        Net.reset()
    get_tree().reload_current_scene()


func _on_day_timeout() -> void:
    if _authority:
        _end_day()


func _on_tick(time_left: float) -> void:
    if hud:
        hud.set_clock(time_left)


func _on_rule_changed(rule: Dictionary) -> void:
    if rulebook:
        rulebook.show_rule(str(rule.get("text", "")))


func _on_state_changed(state: String) -> void:
    if state == "won" or state == "lost":
        if day_manager:
            day_manager.stop()
        if _online and _authority:
            rpc("net_result", state == "won")
        _show_result(state == "won")


@rpc("authority", "call_remote")
func net_result(won: bool) -> void:
    GameManager.game_state = ("won" if won else "lost")
    _show_result(won)


func _show_result(won: bool) -> void:
    if won and _sfx_win:
        _sfx_win.play()
    elif not won and _sfx_alarm:
        _sfx_alarm.play()
    if hud:
        hud.show_result(won)
