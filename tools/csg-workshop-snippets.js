/* JVDS Code Snippet Generator - workshop engine packs (A3271)
   Keeps the generator in step with the workshop catalogue: every engine the
   site teaches gets ready-to-use starter snippets, and the original languages
   gain camera, audio, UI, health and level patterns.
   Plain text only (no CDN, no build step) so the offline tokenizer can run it. */
(function (root) {
  'use strict';

  var snippets = [
    /* ── GDScript depth ── */
    {id:'gd-camera-follow',cat:'Camera',lang:'gdscript',title:'Smooth Camera Follow',desc:'Make a Camera2D ease towards the player instead of snapping.',
     params:[{key:'smoothing',label:'Smoothing',type:'number',def:8,min:1,max:20,step:1}],
     code:`extends Camera2D

@export var target: Node2D
@export var smoothing: float = {{smoothing}}

func _process(delta):
    if target:
        global_position = global_position.lerp(target.global_position, smoothing * delta)`},
    {id:'gd-pause-menu',cat:'UI',lang:'gdscript',title:'Pause Menu Toggle',desc:'Freeze the game, show a menu and resume it.',
     code:`extends CanvasLayer

# Add a Control node called PauseMenu with Resume and Quit buttons
@onready var menu = $PauseMenu

func _unhandled_input(event):
    if event.is_action_pressed("ui_cancel"):
        get_tree().paused = not get_tree().paused
        menu.visible = get_tree().paused

func _on_resume_pressed():
    get_tree().paused = false
    menu.visible = false

func _on_quit_pressed():
    get_tree().paused = false
    get_tree().quit()`},
    {id:'gd-enemy-chase',cat:'Enemies',lang:'gdscript',title:'Enemy Chases Player',desc:'Move a CharacterBody2D straight towards a target.',
     params:[{key:'speed',label:'Speed',type:'number',def:120,min:10,max:600,step:10}],
     code:`extends CharacterBody2D

@export var speed: float = {{speed}}
@export var target_path: NodePath
var target: Node2D

func _ready():
    target = get_node_or_null(target_path)

func _physics_process(delta):
    if not target:
        return
    var direction = global_position.direction_to(target.global_position)
    velocity = direction * speed
    move_and_slide()`},
    {id:'gd-health',cat:'Health',lang:'gdscript',title:'Health Component',desc:'Reusable health with damage, healing and signals.',
     params:[{key:'max_health',label:'Max health',type:'number',def:100,min:10,max:1000,step:10}],
     code:`extends Node

signal health_changed(new_health)
signal died

@export var max_health: int = {{max_health}}
var health: int

func _ready():
    health = max_health

func take_damage(amount: int):
    health = max(health - amount, 0)
    health_changed.emit(health)
    if health == 0:
        died.emit()

func heal(amount: int):
    health = min(health + amount, max_health)
    health_changed.emit(health)`},

    /* ── Gate Keeper 3D workshop (A3336) ──
       Every code file taught in godot-gatekeeper-3d-part1 and part2 gets a
       ready-to-use snippet. Each card links back to the matching workshop. */
    {id:'gd-3d-player-move',cat:'Movement',lang:'gdscript',title:'3D Player Movement',desc:'Walk a CharacterBody3D around the checkpoint with gravity.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     params:[{key:'speed',label:'Speed',type:'number',def:5,min:1,max:20,step:0.5}],
     code:`extends CharacterBody3D

const SPEED = {{speed}}
var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")

func _physics_process(delta: float) -> void:
    if not is_on_floor():
        velocity.y -= gravity * delta

    var input_dir := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
    var dir := (transform.basis * Vector3(input_dir.x, 0, input_dir.y)).normalized()

    if dir:
        velocity.x = dir.x * SPEED
        velocity.z = dir.z * SPEED
    else:
        velocity.x = move_toward(velocity.x, 0, SPEED)
        velocity.z = move_toward(velocity.z, 0, SPEED)

    move_and_slide()`},
    {id:'gd-multiplayer-host',cat:'Pattern',lang:'gdscript',title:'ENet Host and Join',desc:'Host or join a desktop co-op game on your local network.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     params:[{key:'port',label:'Port',type:'number',def:7777,min:1024,max:65535,step:1},{key:'maxPlayers',label:'Max players',type:'number',def:4,min:2,max:8,step:1},{key:'address',label:'Join address',type:'text',def:'127.0.0.1'}],
     code:`# Desktop co-op only: browsers cannot open ENet UDP sockets.
extends Control

const PORT := {{port}}

func _on_host_pressed() -> void:
    var peer := ENetMultiplayerPeer.new()
    peer.create_server(PORT, {{maxPlayers}})
    multiplayer.multiplayer_peer = peer
    get_tree().change_scene_to_file("res://world.tscn")

func _on_join_pressed() -> void:
    var peer := ENetMultiplayerPeer.new()
    peer.create_client("{{address}}", PORT)
    multiplayer.multiplayer_peer = peer
    get_tree().change_scene_to_file("res://world.tscn")`},
    {id:'gd-survivor-walk',cat:'Enemies',lang:'gdscript',title:'3D Survivor Walks In',desc:'A visitor with secret stats walks up to the gate window.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     params:[{key:'walkSpeed',label:'Walk speed',type:'number',def:2,min:0.5,max:10,step:0.5}],
     code:`extends CharacterBody3D

var hidden_stats: Dictionary = {
    "temperature": 102.0,
    "has_spots": true
}

var walk_speed: float = {{walkSpeed}}
var gate_pos: Vector3 = Vector3(0.0, 0.0, 2.0)

func _process(delta: float) -> void:
    if position.distance_to(gate_pos) > 0.2:
        var dir := (gate_pos - position).normalized()
        position += dir * walk_speed * delta`},
    {id:'gd-thermometer-scan',cat:'Collision',lang:'gdscript',title:'3D Thermometer Scan',desc:'Show a survivor temperature when the tool touches them.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     code:`extends Node3D

@onready var floating_label: Label3D = $FloatingLabel

func _ready() -> void:
    floating_label.visible = false

func _on_area_3d_body_entered(body: Node3D) -> void:
    if body.is_in_group("survivor"):
        var temp: float = body.hidden_stats["temperature"]
        floating_label.text = "%.1f F" % temp
        floating_label.visible = true

func _on_area_3d_body_exited(body: Node3D) -> void:
    if body.is_in_group("survivor"):
        floating_label.visible = false`},
    {id:'gd-rulebook',cat:'UI',lang:'gdscript',title:'Daily Rule Board',desc:'Show the current day rules on a 3D sign in the booth.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     code:`extends Node3D

@onready var rule_sign: Label3D = $RuleSign

var daily_rules: Dictionary = {
    1: "DO NOT let anyone in\\nwith temp over 100F!",
    2: "DO NOT let anyone in\\nwith green spots!\\nAND: no temp over 100F!",
    3: "ADMIT anyone from District 7.\\nDeny all others with temp > 100F."
}

func _ready() -> void:
    update_for_day(GameManager.current_day)

func update_for_day(day: int) -> void:
    if day in daily_rules:
        rule_sign.text = daily_rules[day]
    else:
        rule_sign.text = "Check ALL rules from previous days!"`},
    {id:'gd-gate-controller',cat:'Collision',lang:'gdscript',title:'Gate Levers and Mistake Check',desc:'Open the gate for safe visitors and flag a wrong call.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     params:[{key:'safeTemp',label:'Safe temp',type:'number',def:100,min:80,max:120,step:1}],
     code:`extends Node3D

@onready var gate_mesh: MeshInstance3D = $GateMesh
@onready var alarm_light: OmniLight3D = $AlarmLight
var current_survivor: Node3D = null

func _on_gate_area_body_entered(body: Node3D) -> void:
    if body.is_in_group("survivor"):
        current_survivor = body

func is_safe(survivor: Node3D) -> bool:
    return survivor.hidden_stats["temperature"] <= {{safeTemp}}

func _on_green_area_body_entered(body: Node3D) -> void:
    if not body.is_in_group("players") or current_survivor == null:
        return
    if not is_safe(current_survivor):
        GameManager.mistake_made()
    var y := gate_mesh.position.y
    var tw := create_tween()
    tw.tween_property(gate_mesh, "position:y", y + 3.0, 1.0)
    tw.tween_interval(2.0)
    tw.tween_property(gate_mesh, "position:y", y, 1.0)
    _finish_visitor()

func _on_red_area_body_entered(body: Node3D) -> void:
    if not body.is_in_group("players") or current_survivor == null:
        return
    if is_safe(current_survivor):
        GameManager.mistake_made()
    _finish_visitor()
    alarm_light.visible = true
    await get_tree().create_timer(2.0).timeout
    alarm_light.visible = false

func _finish_visitor() -> void:
    current_survivor.queue_free()
    current_survivor = null`},
    {id:'gd-base-health',cat:'Health',lang:'gdscript',title:'Base Health and Game Over',desc:'Lose base health on a mistake and end the run at zero.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     params:[{key:'maxHealth',label:'Max health',type:'number',def:100,min:10,max:1000,step:10},{key:'damage',label:'Mistake damage',type:'number',def:20,min:1,max:100,step:1}],
     code:`extends Node

var base_health: int = {{maxHealth}}

func mistake_made() -> void:
    base_health -= {{damage}}
    _update_health_display()
    if base_health <= 0:
        game_over()

func _update_health_display() -> void:
    var lbl = get_tree().get_first_node_in_group("health_label")
    if lbl:
        lbl.text = "Base: %d / {{maxHealth}}" % base_health

func game_over() -> void:
    get_tree().change_scene_to_file("res://game_over.tscn")`},
    {id:'gd-day-cycle',cat:'Timer',lang:'gdscript',title:'End of Day Cycle',desc:'Start the day timer, send players to the safe room and begin the next day.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     params:[{key:'seconds',label:'Day seconds',type:'number',def:120,min:30,max:600,step:10}],
     code:`extends Node

@onready var day_timer: Timer = %DayTimer
@onready var clock_lbl: Label3D = %ClockLabel
@onready var safe_room: Node3D = %SafeRoomMarker

func _ready() -> void:
    day_timer.wait_time = {{seconds}}
    day_timer.one_shot = true
    day_timer.start()

func _process(_delta: float) -> void:
    var s := int(day_timer.time_left)
    clock_lbl.text = "%02d:%02d" % [s / 60, s % 60]

func _on_day_timer_timeout() -> void:
    end_day()

func end_day() -> void:
    for player in get_tree().get_nodes_in_group("players"):
        player.global_position = safe_room.global_position
    print("Day %d complete! Rest up." % GameManager.current_day)
    GameManager.current_day += 1

func start_next_day() -> void:
    day_timer.start()`},
    {id:'gd-world-ready',cat:'Pattern',lang:'gdscript',title:'World Ready Check',desc:'Confirm the 3D world scene loaded before the gate opens.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     code:`extends Node3D

func _ready() -> void:
    print("Checkpoint is live, Day 1 begins!")`},
    {id:'gd-day-clock',cat:'Timer',lang:'gdscript',title:'3D Day Clock',desc:'Count the day down and flash red near the end.',
     workshop:{slug:'godot-gatekeeper-3d-part2.html',name:'Who Goes There? Part 2'},
     params:[{key:'seconds',label:'Day seconds',type:'number',def:120,min:30,max:600,step:10}],
     code:`extends Label3D

@onready var day_timer: Timer = %DayTimer

func _ready() -> void:
    day_timer.wait_time = {{seconds}}
    day_timer.one_shot = true
    day_timer.start()

func _process(_delta: float) -> void:
    var s_left := int(day_timer.time_left)
    text = "%02d:%02d" % [s_left / 60, s_left % 60]
    modulate = Color.RED if s_left < 30 else Color.WHITE`},
    {id:'gd-queue-spawn',cat:'Spawning',lang:'gdscript',title:'Visitor Queue Spawner',desc:'Spawn survivors with random hidden stats until the line runs out.',
     workshop:{slug:'godot-gatekeeper-3d-part2.html',name:'Who Goes There? Part 2'},
     params:[{key:'startLine',label:'Starting line',type:'number',def:5,min:1,max:20,step:1},{key:'spawnZ',label:'Spawn Z',type:'number',def:15,min:1,max:60,step:1}],
     code:`extends Node

var visitors_in_line: int = {{startLine}}

func next_visitor() -> void:
    if visitors_in_line > 0:
        visitors_in_line -= 1
        spawn_survivor()
    else:
        print("Line is empty, the day is nearly over!")

func spawn_survivor() -> void:
    var s = preload("res://survivor_3d.tscn").instantiate()
    s.position = Vector3(0, 0, {{spawnZ}})
    s.hidden_stats["temperature"] = randf_range(96.0, 105.0)
    s.hidden_stats["has_spots"] = randf() > 0.5
    get_tree().current_scene.add_child(s)`},
    {id:'gd-credits',cat:'Score',lang:'gdscript',title:'Shared Co-op Credits',desc:'A piggy bank for the team, with correct and mistaken stamps.',
     workshop:{slug:'godot-gatekeeper-3d-part2.html',name:'Who Goes There? Part 2'},
     params:[{key:'reward',label:'Correct reward',type:'number',def:10,min:1,max:100,step:1},{key:'penalty',label:'Mistake penalty',type:'number',def:20,min:1,max:100,step:1}],
     code:`extends Node

var shared_credits: int = 50
var base_health: int = 100

func correct_stamp() -> void:
    shared_credits += {{reward}}
    _update_credits_display()

func mistake_made() -> void:
    shared_credits -= {{penalty}}
    base_health -= {{penalty}}
    _update_credits_display()
    _update_health_display()
    if shared_credits <= 0 or base_health <= 0:
        game_over()

func _update_credits_display() -> void:
    var lbl = get_tree().get_first_node_in_group("credits_label")
    if lbl:
        lbl.text = "%d coins" % shared_credits

func _update_health_display() -> void:
    var lbl = get_tree().get_first_node_in_group("health_label")
    if lbl:
        lbl.text = "Base: %d / 100" % base_health

func game_over() -> void:
    get_tree().change_scene_to_file("res://game_over.tscn")`},
    {id:'gd-end-of-day-bills',cat:'Level',lang:'gdscript',title:'End of Day Bills',desc:'Pay rent and food at the end of the day and show the summary.',
     workshop:{slug:'godot-gatekeeper-3d-part2.html',name:'Who Goes There? Part 2'},
     params:[{key:'rent',label:'Base rent',type:'number',def:20,min:0,max:200,step:1},{key:'food',label:'Food cost',type:'number',def:10,min:0,max:200,step:1}],
     code:`extends Node3D

const BASE_RENT: int = {{rent}}
const FOOD_COST: int = {{food}}

@onready var summary: Label3D = $SummaryScreen

func pay_bills() -> void:
    var before := GameManager.shared_credits
    GameManager.shared_credits -= BASE_RENT
    GameManager.shared_credits -= FOOD_COST
    GameManager._update_credits_display()

    summary.text = "DAY %d COMPLETE\\nCoins before bills: %d\\nBase Rent: -%d\\nFood: -%d\\nCoins left: %d" % [
        GameManager.current_day, before, BASE_RENT, FOOD_COST, GameManager.shared_credits
    ]`},
    {id:'gd-rule-generator',cat:'Pattern',lang:'gdscript',title:'Rule Generator Match',desc:'Swap the day rules with a match statement as difficulty rises.',
     workshop:{slug:'godot-gatekeeper-3d-part2.html',name:'Who Goes There? Part 2'},
     code:`extends Node

func get_rules(day: int) -> String:
    match day:
        1:
            return "DO NOT let in anyone\\nwith temp > 100F!"
        2:
            return "NO temp > 100F!\\nNO green spots allowed!"
        3:
            return "ADMIT District 7 residents.\\nDeny all others with temp > 100F."
        4:
            return "DENY anyone with green spots\\nOR temp > 99F, stricter today!"
        _:
            return "Check ALL previous rules.\\nStay alert, rules are stacking!"`},
    {id:'gd-magnifying-glass',cat:'Collision',lang:'gdscript',title:'3D Magnifying Glass',desc:'Reveal whether a survivor has green spots.',
     workshop:{slug:'godot-gatekeeper-3d-part2.html',name:'Who Goes There? Part 2'},
     code:`extends Node3D

@onready var result_label: Label3D = $ResultLabel

func _ready() -> void:
    result_label.visible = false

func _on_area_3d_body_entered(body: Node3D) -> void:
    if body.is_in_group("survivor"):
        var spots: bool = body.hidden_stats.get("has_spots", false)
        if spots:
            result_label.text = "GREEN SPOTS DETECTED!"
            result_label.modulate = Color.RED
        else:
            result_label.text = "No spots. Clear."
            result_label.modulate = Color.GREEN
        result_label.visible = true

func _on_area_3d_body_exited(body: Node3D) -> void:
    if body.is_in_group("survivor"):
        result_label.visible = false`},
    {id:'gd-win-lose-checker',cat:'Pattern',lang:'gdscript',title:'Win and Lose Checker',desc:'Check credits, health and the final day, then show the ending.',
     workshop:{slug:'godot-gatekeeper-3d-part2.html',name:'Who Goes There? Part 2'},
     params:[{key:'finalDay',label:'Final day',type:'number',def:10,min:1,max:30,step:1}],
     code:`extends Node3D

@onready var banner: Label3D = $ResultBanner
@onready var fireworks: GPUParticles3D = $Fireworks
@onready var sfx: AudioStreamPlayer = $VictorySound

func check_game_state() -> void:
    if GameManager.shared_credits <= 0 or GameManager.base_health <= 0:
        show_game_over()
    elif GameManager.current_day > {{finalDay}}:
        show_victory()

func show_game_over() -> void:
    banner.text = "GAME OVER!\\nThe base has fallen."
    banner.modulate = Color.RED
    fireworks.emitting = false

func show_victory() -> void:
    banner.text = "YOU SURVIVED!\\n{{finalDay}} DAYS COMPLETE!"
    banner.modulate = Color(1.0, 0.84, 0.0)
    fireworks.emitting = true
    sfx.play()`},
    {id:'gd-character-swap',cat:'Pattern',lang:'gdscript',title:'Swap Grey Box for Real Model',desc:'Hide the placeholder box and show your imported character.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     code:`extends Node3D

@onready var placeholder: MeshInstance3D = $PlaceholderBox
@onready var real_model: Node3D = $LumoFoxModel

func _ready() -> void:
    placeholder.visible = false
    real_model.visible = true
    print("Lumo is ready at the gate!")`},
    {id:'gd-raycast-interact',cat:'Input',lang:'gdscript',title:'RayCast3D Interact',desc:'Use a camera ray to press buttons and pick up tools without physics contact.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     params:[{key:'action',label:'Input action',type:'text',def:'interact'}],
     code:`extends CharacterBody3D

@onready var ray: RayCast3D = $Camera3D/RayCast3D

func _unhandled_input(event: InputEvent) -> void:
    if event.is_action_pressed("{{action}}"):
        ray.force_raycast_update()
        if ray.is_colliding():
            var hit = ray.get_collider()
            if hit and hit.has_method("interact"):
                hit.interact()`},
    {id:'gd-multiplayer-spawner',cat:'Pattern',lang:'gdscript',title:'MultiplayerSpawner Players',desc:'Spawn one player per peer and let the spawner replicate them.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     code:`# World.gd: add a MultiplayerSpawner node named PlayerSpawner,
# set its spawn_path to the Players node, then run this.
extends Node3D

@onready var spawner: MultiplayerSpawner = $PlayerSpawner
@export var player_scene: PackedScene

func _ready() -> void:
    spawner.spawn_function = _spawn_player
    if multiplayer.is_server():
        spawner.spawn(multiplayer.get_unique_id())

func _spawn_player(id: int) -> Node:
    var player := player_scene.instantiate()
    player.name = str(id)
    return player`},
    {id:'gd-multiplayer-sync',cat:'Pattern',lang:'gdscript',title:'Authority-Only Movement',desc:'Only the owning player moves, while a MultiplayerSynchronizer copies the result.',
     workshop:{slug:'godot-gatekeeper-3d-part1.html',name:'Who Goes There? Part 1'},
     code:`# Add a MultiplayerSynchronizer under the player and sync
# position, rotation and held_tool. Only the owner writes the values.
extends CharacterBody3D

@export var held_tool: String = ""
@export var speed: float = 5.0

func _physics_process(_delta: float) -> void:
    if not is_multiplayer_authority():
        return

    var input_dir := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
    var dir := (transform.basis * Vector3(input_dir.x, 0, input_dir.y)).normalized()
    velocity.x = dir.x * speed
    velocity.z = dir.z * speed
    move_and_slide()`},

    /* ── Unity C# depth ── */
    {id:'cs-camera-follow',cat:'Camera',lang:'csharp',title:'Unity Smooth Camera',desc:'Follow a target with a LateUpdate lerp.',
     params:[{key:'smoothSpeed',label:'Smooth speed',type:'number',def:5,min:1,max:20,step:1}],
     code:`using UnityEngine;

public class CameraFollow : MonoBehaviour {
    public Transform target;
    public float smoothSpeed = {{smoothSpeed}}f;
    public Vector3 offset = new Vector3(0f, 2f, -10f);

    void LateUpdate() {
        if (target == null) return;
        Vector3 wanted = target.position + offset;
        transform.position = Vector3.Lerp(transform.position, wanted, smoothSpeed * Time.deltaTime);
    }
}`},
    {id:'cs-coroutine-timer',cat:'Timer',lang:'csharp',title:'Unity Coroutine Timer',desc:'Repeat an action every few seconds with a coroutine.',
     params:[{key:'interval',label:'Seconds',type:'number',def:2,min:0.2,max:20,step:0.2}],
     code:`using System.Collections;
using UnityEngine;

public class SpawnTimer : MonoBehaviour {
    public float interval = {{interval}}f;

    void Start() {
        StartCoroutine(SpawnLoop());
    }

    IEnumerator SpawnLoop() {
        while (true) {
            Spawn();
            yield return new WaitForSeconds(interval);
        }
    }

    void Spawn() {
        Debug.Log("Spawned an enemy");
    }
}`},
    {id:'cs-scene-load',cat:'Level',lang:'csharp',title:'Unity Scene Switch',desc:'Load a level or restart the current one.',
     params:[{key:'scene',label:'Default scene',type:'text',def:'Level2'}],
     code:`using UnityEngine;
using UnityEngine.SceneManagement;

public class LevelLoader : MonoBehaviour {
    public void LoadScene(string sceneName) {
        SceneManager.LoadScene(sceneName);
    }

    public void LoadDefault() {
        LoadScene("{{scene}}");
    }

    public void Restart() {
        SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
    }
}`},
    {id:'cs-health',cat:'Health',lang:'csharp',title:'Unity Health System',desc:'Health with events for the UI and death.',
     params:[{key:'maxHealth',label:'Max health',type:'number',def:100,min:10,max:1000,step:10}],
     code:`using System;
using UnityEngine;

public class Health : MonoBehaviour {
    public int maxHealth = {{maxHealth}};
    public int currentHealth;
    public event Action<int> OnChanged;
    public event Action OnDied;

    void Awake() {
        currentHealth = maxHealth;
    }

    public void TakeDamage(int amount) {
        currentHealth = Mathf.Max(currentHealth - amount, 0);
        OnChanged?.Invoke(currentHealth);
        if (currentHealth == 0) OnDied?.Invoke();
    }
}`},
    {id:'cs-pause',cat:'UI',lang:'csharp',title:'Unity Pause Menu',desc:'Pause with Escape and freeze time.',
     code:`using UnityEngine;

public class PauseMenu : MonoBehaviour {
    public GameObject panel;
    bool paused;

    void Update() {
        if (Input.GetKeyDown(KeyCode.Escape)) Toggle();
    }

    public void Toggle() {
        paused = !paused;
        panel.SetActive(paused);
        Time.timeScale = paused ? 0f : 1f;
    }
}`},

    /* ── JavaScript depth ── */
    {id:'js-camera-follow',cat:'Camera',lang:'js',title:'Canvas Camera Follow',desc:'Smoothly scroll the canvas to keep the player in view.',
     params:[{key:'smooth',label:'Smooth',type:'number',def:0.1,min:0.01,max:1,step:0.01}],
     code:`const camera = { x: 0, y: 0, smooth: {{smooth}} };

function updateCamera(player, canvas) {
  const targetX = player.x - canvas.width / 2;
  const targetY = player.y - canvas.height / 2;
  camera.x += (targetX - camera.x) * camera.smooth;
  camera.y += (targetY - camera.y) * camera.smooth;
}

function draw(ctx, player) {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.restore();
}`},
    {id:'js-resize',cat:'Camera',lang:'js',title:'Canvas Resize and DPR',desc:'Keep the canvas sharp on phones and when the window changes.',
     code:`const canvas = document.getElementById('game');

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resize);
resize();`},
    {id:'js-audio',cat:'Audio',lang:'js',title:'Web Audio Beep',desc:'Play a quick sound with no audio files needed.',
     params:[{key:'frequency',label:'Frequency',type:'number',def:440,min:80,max:1200,step:10}],
     code:`let audioCtx;

function playTone(frequency, duration) {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.frequency.value = frequency;
  osc.type = 'square';
  gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// Browsers only allow audio after a click, so play on the first tap
document.addEventListener('click', () => playTone({{frequency}}, 0.15), { once: true });`},
    {id:'js-touch',cat:'Input',lang:'js',title:'Mobile Touch Buttons',desc:'Turn on-screen buttons into game input.',
     code:`const buttons = { left: false, right: false, jump: false };

function addTouchButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('touchstart', e => { e.preventDefault(); buttons[key] = true; });
  el.addEventListener('touchend', e => { e.preventDefault(); buttons[key] = false; });
}

addTouchButton('btnLeft', 'left');
addTouchButton('btnRight', 'right');
addTouchButton('btnJump', 'jump');`},
    {id:'js-state-machine',cat:'Level',lang:'js',title:'Game State Switch',desc:'Move between menu, play and game over cleanly.',
     code:`const GameState = { MENU: 'menu', PLAY: 'play', OVER: 'over' };
let state = GameState.MENU;

function showMenu() { console.log('Menu'); }
function startPlaying() { console.log('Playing'); }
function showGameOver() { console.log('Game over'); }

function setState(next) {
  state = next;
  if (state === GameState.MENU) showMenu();
  if (state === GameState.PLAY) startPlaying();
  if (state === GameState.OVER) showGameOver();
}`},

    /* ── Python depth ── */
    {id:'py-camera',cat:'Camera',lang:'py',title:'Pygame Camera',desc:'Follow the player and offset the world when drawing.',
     params:[{key:'smooth',label:'Smooth',type:'number',def:0.1,min:0.01,max:1,step:0.01}],
     code:`import pygame

class Camera:
    def __init__(self, width, height):
        self.x = 0
        self.y = 0
        self.width = width
        self.height = height

    def follow(self, target, smooth={{smooth}}):
        self.x += (target.x - self.width // 2 - self.x) * smooth
        self.y += (target.y - self.height // 2 - self.y) * smooth

    def apply(self, rect):
        return rect.move(-self.x, -self.y)`},
    {id:'py-health-bar',cat:'Health',lang:'py',title:'Pygame Health Bar',desc:'Draw a health bar that shrinks as you take damage.',
     params:[{key:'max_health',label:'Max health',type:'number',def:100,min:10,max:1000,step:10}],
     code:`import pygame

def draw_health_bar(screen, x, y, health, max_health={{max_health}}):
    width, height = 200, 20
    pygame.draw.rect(screen, (60, 60, 70), (x, y, width, height))
    fraction = max(0, min(health / max_health, 1))
    pygame.draw.rect(screen, (220, 70, 90), (x, y, int(width * fraction), height))
    pygame.draw.rect(screen, (240, 234, 214), (x, y, width, height), 2)`},
    {id:'py-audio',cat:'Audio',lang:'py',title:'Pygame Sound',desc:'Load a sound effect and play it at a set volume.',
     params:[{key:'volume',label:'Volume',type:'number',def:0.6,min:0,max:1,step:0.1}],
     code:`import pygame

# Put jump.wav next to this script
pygame.mixer.init()
jump_sound = pygame.mixer.Sound("jump.wav")

def play_jump():
    jump_sound.set_volume({{volume}})
    jump_sound.play()

play_jump()`},
    {id:'py-text',cat:'UI',lang:'py',title:'Pygame Text',desc:'Draw a line of text on the screen.',
     code:`import pygame

pygame.init()
screen = pygame.display.set_mode((800, 600))
pygame.font.init()
font = pygame.font.SysFont("arial", 24)

def draw_text(screen, text, x, y, colour=(240, 234, 214)):
    surface = font.render(text, True, colour)
    screen.blit(surface, (x, y))

draw_text(screen, "Score: 0", 20, 20)
pygame.display.flip()`},
    {id:'py-score',cat:'Score',lang:'py',title:'Pygame Score Display',desc:'Track a score and draw it on screen.',
     params:[{key:'points',label:'Points',type:'number',def:10,min:1,max:100,step:1}],
     code:`import pygame

score = 0

def add_points(points={{points}}):
    global score
    score += points

def draw_score(screen, font):
    text = font.render("Score: " + str(score), True, (240, 234, 214))
    screen.blit(text, (20, 20))

# Example: call add_points() when the player collects a coin
add_points()`},
    {id:'py-save',cat:'Saving',lang:'py',title:'Python Save to JSON',desc:'Save and load a dictionary in a JSON file.',
     params:[{key:'path',label:'File name',type:'text',def:'savegame.json'}],
     code:`import json

def save_game(data, path="{{path}}"):
    with open(path, "w") as f:
        json.dump(data, f)

def load_game(path="{{path}}"):
    try:
        with open(path) as f:
            return json.load(f)
    except FileNotFoundError:
        return {}

# Usage
save_game({"score": 1200, "level": 5})
print(load_game()["score"])`},
    {id:'py-enemy',cat:'Enemies',lang:'py',title:'Pygame Enemy Chase',desc:'Move an enemy towards the player each frame.',
     params:[{key:'speed',label:'Speed',type:'number',def:2,min:0.5,max:10,step:0.5}],
     code:`import math

class Enemy:
    def __init__(self, x, y):
        self.x = x
        self.y = y
        self.speed = {{speed}}

    def chase(self, player):
        dx = player.x - self.x
        dy = player.y - self.y
        distance = math.hypot(dx, dy) or 1
        self.x += dx / distance * self.speed
        self.y += dy / distance * self.speed

# Usage
# enemy = Enemy(600, 300)
# enemy.chase(player)`},

    /* ── Java depth ── */
    {id:'java-camera',cat:'Camera',lang:'java',title:'Java Camera Scroll',desc:'Smoothly follow a target around the level.',
     params:[{key:'smooth',label:'Smooth',type:'number',def:0.1,min:0.01,max:1,step:0.01}],
     code:`public class Camera {
    public float x, y;
    public float smooth = {{smooth}}f;

    public void follow(float targetX, float targetY, int screenW, int screenH) {
        float wantedX = targetX - screenW / 2f;
        float wantedY = targetY - screenH / 2f;
        x += (wantedX - x) * smooth;
        y += (wantedY - y) * smooth;
    }
}`},
    {id:'java-health',cat:'Health',lang:'java',title:'Java Health',desc:'Track health with damage and healing.',
     params:[{key:'max',label:'Max health',type:'number',def:100,min:10,max:1000,step:10}],
     code:`public class Health {
    private final int max;
    private int current;

    public Health() { this({{max}}); }

    public Health(int max) {
        this.max = max;
        this.current = max;
    }

    public void damage(int amount) {
        current = Math.max(current - amount, 0);
    }

    public void heal(int amount) {
        current = Math.min(current + amount, max);
    }

    public boolean isDead() { return current == 0; }
}`},
    {id:'java-state',cat:'Level',lang:'java',title:'Java Game States',desc:'Menu, play and game over in one place.',
     code:`public class GameState {
    public enum State { MENU, PLAY, GAME_OVER }
    private State state = State.MENU;

    public void update() {
        switch (state) {
            case MENU: menu(); break;
            case PLAY: play(); break;
            case GAME_OVER: gameOver(); break;
        }
    }

    public void set(State next) { state = next; }
    private void menu() {}
    private void play() {}
    private void gameOver() {}
}`},

    /* ── C++ depth ── */
    {id:'cpp-camera',cat:'Camera',lang:'cpp',title:'C++ Camera Follow',desc:'Scroll the world towards a target.',
     params:[{key:'smooth',label:'Smooth',type:'number',def:0.1,min:0.01,max:1,step:0.01}],
     code:`struct Camera { float x = 0, y = 0; };

void followCamera(Camera& cam, float targetX, float targetY,
                  int screenW, int screenH, float smooth = {{smooth}}) {
    float wantedX = targetX - screenW / 2.0f;
    float wantedY = targetY - screenH / 2.0f;
    cam.x += (wantedX - cam.x) * smooth;
    cam.y += (wantedY - cam.y) * smooth;
}`},
    {id:'cpp-timestep',cat:'Timer',lang:'cpp',title:'C++ Delta Time',desc:'Measure the time between frames so movement stays steady.',
     code:`#include <chrono>

using Clock = std::chrono::steady_clock;

float deltaTime = 0.0f;
auto last = Clock::now();

void tick() {
    auto now = Clock::now();
    std::chrono::duration<float> elapsed = now - last;
    deltaTime = elapsed.count();
    last = now;
}`},
    {id:'cpp-health',cat:'Health',lang:'cpp',title:'C++ Health',desc:'A small health struct with damage.',
     params:[{key:'max',label:'Max health',type:'number',def:100,min:10,max:1000,step:10}],
     code:`struct Health {
    int max = {{max}};
    int current = {{max}};

    void damage(int amount) {
        current -= amount;
        if (current < 0) current = 0;
    }

    bool dead() const { return current == 0; }
};`},

    /* ── GameMaker GML depth ── */
    {id:'gml-camera',cat:'Camera',lang:'gml',title:'GML Smooth Camera',desc:'Create a camera view and ease it towards the player.',
     params:[{key:'smooth',label:'Smooth',type:'number',def:0.1,min:0.01,max:1,step:0.01}],
     code:`/// Create event
cam = camera_create_view(0, 0, room_width, room_height);
view_camera[0] = cam;

/// Step event
var _px = obj_Player.x - camera_get_view_width(cam) / 2;
var _py = obj_Player.y - camera_get_view_height(cam) / 2;
camera_set_view_pos(cam,
    lerp(camera_get_view_x(cam), _px, {{smooth}}),
    lerp(camera_get_view_y(cam), _py, {{smooth}}));`},
    {id:'gml-alarm',cat:'Timer',lang:'gml',title:'GML Alarm Timer',desc:'Repeat an action on an alarm.',
     params:[{key:'seconds',label:'Seconds',type:'number',def:2,min:0.2,max:20,step:0.2}],
     code:`/// Create event
alarm[0] = room_speed * {{seconds}};

/// Alarm 0 event
spawn_enemy();
alarm[0] = room_speed * {{seconds}};

/// Script asset (or put this in another object)
function spawn_enemy() {
    instance_create_layer(room_width / 2, 0, "Instances", obj_Enemy);
}`},
    {id:'gml-healthbar',cat:'Health',lang:'gml',title:'GML Health Bar',desc:'Draw a health bar in the GUI layer.',
     params:[{key:'max_hp',label:'Max health',type:'number',def:100,min:10,max:1000,step:10}],
     code:`/// Create event
hp = {{max_hp}};

/// Draw GUI event
var _fraction = clamp(hp / {{max_hp}}, 0, 1);
draw_set_colour(c_black);
draw_rectangle(15, 15, 215, 35, false);
draw_set_colour(c_red);
draw_rectangle(16, 16, 16 + 198 * _fraction, 34, false);`},
    {id:'gml-sound',cat:'Audio',lang:'gml',title:'GML Sound With Pitch',desc:'Play a sound and vary the pitch a little.',
     code:`/// Play a sound with slight pitch variation
var _snd = audio_play_sound(snd_hit, 1, false);
audio_sound_pitch(_snd, random_range(0.9, 1.1));`},

    /* ── Defold depth ── */
    {id:'defold-camera',cat:'Camera',lang:'defold',title:'Defold Camera Follow',desc:'Ease the camera game object towards a target.',
     params:[{key:'smooth',label:'Smooth',type:'number',def:0.1,min:0.01,max:1,step:0.01}],
     code:`function update(self, dt)
    local pos = go.get_position("player")
    local cam = go.get_position()
    cam.x = cam.x + (pos.x - cam.x) * {{smooth}}
    cam.y = cam.y + (pos.y - cam.y) * {{smooth}}
    go.set_position(cam)
end`},
    {id:'defold-sound',cat:'Audio',lang:'defold',title:'Defold Play Sound',desc:'Send a message to a sound component.',
     code:`function play_hit()
    sound.play("#sound", { gain = 1.0 })
end`},
    {id:'defold-health',cat:'Health',lang:'defold',title:'Defold GUI Health',desc:'Fill a GUI bar as health changes.',
     params:[{key:'max_health',label:'Max health',type:'number',def:100,min:10,max:1000,step:10}],
     code:`function init(self)
    self.health = {{max_health}}
    self.max_health = {{max_health}}
end

function update_health(self, health)
    self.health = health
    local fraction = health / self.max_health
    gui.set_fill_angle(gui.get_node("health_bar"), 360 * fraction)
end`},

    /* ── Godot C# depth ── */
    {id:'godotcs-camera',cat:'Camera',lang:'godotcs',title:'Godot 4 C# Camera',desc:'Ease a Camera2D towards the player.',
     params:[{key:'smoothing',label:'Smoothing',type:'number',def:8,min:1,max:20,step:1}],
     code:`using Godot;

public partial class CameraFollow : Camera2D {
    [Export] public Node2D Target;
    [Export] public float Smoothing = {{smoothing}}f;

    public override void _Process(double delta) {
        if (Target == null) return;
        GlobalPosition = GlobalPosition.Lerp(Target.GlobalPosition, Smoothing * (float)delta);
    }
}`},
    {id:'godotcs-pause',cat:'UI',lang:'godotcs',title:'Godot 4 C# Pause',desc:'Toggle the pause menu with the cancel action.',
     code:`using Godot;

public partial class PauseMenu : CanvasLayer {
    [Export] public Control Menu;

    public override void _UnhandledInput(InputEvent @event) {
        if (@event.IsActionPressed("ui_cancel")) {
            GetTree().Paused = !GetTree().Paused;
            Menu.Visible = GetTree().Paused;
        }
    }
}`},
    {id:'godotcs-audio',cat:'Audio',lang:'godotcs',title:'Godot 4 C# SFX',desc:'Play a sound with a little random pitch.',
     params:[{key:'pitchMin',label:'Pitch min',type:'number',def:0.9,min:0.1,max:2,step:0.05},{key:'pitchMax',label:'Pitch max',type:'number',def:1.1,min:0.1,max:2,step:0.05}],
     code:`using Godot;

public partial class SfxPlayer : AudioStreamPlayer2D {
    public void PlayHit(AudioStream hit) {
        Stream = hit;
        PitchScale = (float)GD.RandRange({{pitchMin}}, {{pitchMax}});
        Play();
    }
}`},

    /* ── Phaser depth ── */
    {id:'phaser-camera',cat:'Camera',lang:'phaser',title:'Phaser 3 Camera Follow',desc:'Make the camera follow the player inside level bounds.',
     params:[{key:'lerp',label:'Lerp',type:'number',def:0.1,min:0.01,max:1,step:0.01}],
     code:`class PlayScene extends Phaser.Scene {
  create() {
    this.player = this.physics.add.sprite(100, 100, 'player');
    this.cameras.main.setBounds(0, 0, 2000, 1200);
    this.cameras.main.startFollow(this.player, true, {{lerp}}, {{lerp}});
  }
}`},
    {id:'phaser-sound',cat:'Audio',lang:'phaser',title:'Phaser 3 Sound',desc:'Load and play a sound effect at a set volume.',
     params:[{key:'volume',label:'Volume',type:'number',def:0.6,min:0,max:1,step:0.1}],
     code:`class PlayScene extends Phaser.Scene {
  preload() {
    this.load.audio('hit', 'hit.wav');
  }
  create() {
    this.sound.play('hit', { volume: {{volume}} });
  }
}`},
    {id:'phaser-scene',cat:'Level',lang:'phaser',title:'Phaser 3 Next Scene',desc:'Start another scene when the player presses a key.',
     code:`class PlayScene extends Phaser.Scene {
  create() {
    this.input.keyboard.on('keydown-ENTER', () => {
      this.scene.start('next-level');
    });
  }
}`},
    {id:'phaser-tween',cat:'Animation',lang:'phaser',title:'Phaser 3 Bounce Tween',desc:'Make a sprite bob up and down forever.',
     code:`class PlayScene extends Phaser.Scene {
  create() {
    this.coin = this.add.image(200, 200, 'coin');
    this.tweens.add({
      targets: this.coin,
      y: 160,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }
}`},

    /* ── Arcade Game Maker depth ── */
    {id:'maker-jump',cat:'Movement',lang:'maker',title:'Game Maker Jump',desc:'Give the player a jump when a key is pressed.',
     params:[{key:'jump',label:'Jump power',type:'number',def:520,min:100,max:900,step:20}],
     code:`// Paste straight into the Arcade Game Maker Code tab.
function onCreate(scene) {
  scene.jumpKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
}
function onUpdate(scene) {
  const player = scene.player || scene.actor;
  if (!player || !player.body) return;
  if (Phaser.Input.Keyboard.JustDown(scene.jumpKey) && player.body.blocked.down) {
    player.setVelocityY(-{{jump}});
  }
}`},
    {id:'maker-hud',cat:'UI',lang:'maker',title:'Game Maker HUD',desc:'Show and update the score in the corner.',
     code:`// Paste straight into the Arcade Game Maker Code tab.
function onCreate(scene) {
  scene.hud = scene.add.text(16, 16, 'Score: 0', {
    fontFamily: 'monospace', fontSize: '20px', color: '#f0ead6'
  });
}
function onUpdate(scene) {
  if (scene.hud) scene.hud.setText('Score: ' + (scene.score || 0));
}`},

    /* ── Roblox Luau depth ── */
    {id:'luau-gui',cat:'UI',lang:'luau',title:'Luau Score Label',desc:'Create a ScreenGui TextLabel for the score.',
     code:`-- LocalScript inside StarterGui
local player = game.Players.LocalPlayer
local gui = Instance.new("ScreenGui")
gui.Parent = player:WaitForChild("PlayerGui")

local label = Instance.new("TextLabel")
label.Size = UDim2.new(0, 200, 0, 50)
label.Position = UDim2.new(0, 16, 0, 16)
label.Text = "Score: 0"
label.TextColor3 = Color3.fromRGB(240, 234, 214)
label.BackgroundTransparency = 0.4
label.Parent = gui`},
    {id:'luau-tween',cat:'Animation',lang:'luau',title:'Luau Tween a Part',desc:'Smoothly move a part with TweenService.',
     params:[{key:'duration',label:'Seconds',type:'number',def:1,min:0.1,max:10,step:0.1}],
     code:`-- Smoothly move a part with TweenService
local TweenService = game:GetService("TweenService")
local part = script.Parent

local goal = { Position = part.Position + Vector3.new(0, 10, 0) }
local info = TweenInfo.new({{duration}}, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
local tween = TweenService:Create(part, info, goal)
tween:Play()`},
    {id:'luau-raycast',cat:'Input',lang:'luau',title:'Luau Raycast',desc:'Find what the camera is looking at.',
     params:[{key:'distance',label:'Distance',type:'number',def:50,min:1,max:500,step:5}],
     code:`-- Raycast from the camera to find what is in front
local Players = game:GetService("Players")
local player = Players.LocalPlayer
local camera = workspace.CurrentCamera

local origin = camera.CFrame.Position
local direction = camera.CFrame.LookVector * {{distance}}
local params = RaycastParams.new()
params.FilterDescendantsInstances = { player.Character }
params.FilterType = Enum.RaycastFilterType.Exclude

local result = workspace:Raycast(origin, direction, params)
if result then
    print("Hit:", result.Instance.Name)
end`},
    {id:'luau-camera',cat:'Camera',lang:'luau',title:'Luau Camera Shake',desc:'Shake the camera for a short burst.',
     params:[{key:'strength',label:'Strength',type:'number',def:0.5,min:0.1,max:3,step:0.1}],
     code:`-- Shake the camera when something happens
local player = game.Players.LocalPlayer
local camera = workspace.CurrentCamera

local function shake(strength, duration)
    local t = 0
    local connection
    connection = game:GetService("RunService").RenderStepped:Connect(function(dt)
        t += dt
        if t >= duration then
            connection:Disconnect()
            return
        end
        camera.CFrame = camera.CFrame * CFrame.new(
            (math.random() - 0.5) * strength,
            (math.random() - 0.5) * strength,
            0
        )
    end)
end

shake({{strength}}, 0.3)`},

    /* ── Unreal Engine (C++) ── */
    {id:'unreal-move',cat:'Movement',lang:'unreal',title:'Unreal C++ Movement',desc:'Forward and right movement to bind to your input.',
     params:[{key:'speed',label:'Speed',type:'number',def:600,min:50,max:2000,step:50}],
     code:`// MyPlayerCharacter.h
UCLASS()
class MYGAME_API AMyPlayerCharacter : public ACharacter {
    GENERATED_BODY()
public:
    void MoveForward(float Value);
    void MoveRight(float Value);
};

// MyPlayerCharacter.cpp
void AMyPlayerCharacter::MoveForward(float Value) {
    if (Controller && Value != 0.0f)
        AddMovementInput(GetActorForwardVector(), Value * {{speed}});
}

void AMyPlayerCharacter::MoveRight(float Value) {
    if (Controller && Value != 0.0f)
        AddMovementInput(GetActorRightVector(), Value * {{speed}});
}`},
    {id:'unreal-collide',cat:'Collision',lang:'unreal',title:'Unreal Overlap Pickup',desc:'Detect an overlap and award points.',
     params:[{key:'tag',label:'Player tag',type:'text',def:'Player'},{key:'points',label:'Points',type:'number',def:10,min:1,max:100,step:1}],
     code:`// MyPickup.h
UCLASS()
class MYGAME_API AMyPickup : public AActor {
    GENERATED_BODY()
public:
    AMyPickup();
    UPROPERTY(VisibleAnywhere) UBoxComponent* Trigger;

    UFUNCTION()
    void OnOverlap(UPrimitiveComponent* Overlapped, AActor* Other,
                   UPrimitiveComponent* OtherComp, int32 OtherBodyIndex,
                   bool bFromSweep, const FHitResult& Sweep);
};

// MyPickup.cpp
AMyPickup::AMyPickup() {
    Trigger = CreateDefaultSubobject<UBoxComponent>(TEXT("Trigger"));
    Trigger->SetBoxExtent(FVector(64.f, 64.f, 64.f));
    Trigger->OnComponentBeginOverlap.AddDynamic(this, &AMyPickup::OnOverlap);
    RootComponent = Trigger;
}

void AMyPickup::OnOverlap(UPrimitiveComponent* Overlapped, AActor* Other,
                          UPrimitiveComponent* OtherComp, int32 OtherBodyIndex,
                          bool bFromSweep, const FHitResult& Sweep) {
    if (Other && Other->ActorHasTag("{{tag}}")) {
        // Add {{points}} to your game mode score here
        Destroy();
    }
}`},
    {id:'unreal-score',cat:'Score',lang:'unreal',title:'Unreal Game Mode Score',desc:'A Blueprint callable score with an event.',
     code:`// MyGameMode.h
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FScoreChanged, int32, NewScore);

UCLASS()
class MYGAME_API AMyGameMode : public AGameModeBase {
    GENERATED_BODY()
public:
    UPROPERTY(BlueprintReadOnly, Category = "Score")
    int32 Score = 0;

    UPROPERTY(BlueprintAssignable, Category = "Score")
    FScoreChanged OnScoreChanged;

    UFUNCTION(BlueprintCallable, Category = "Score")
    void AddScore(int32 Points) {
        Score += Points;
        OnScoreChanged.Broadcast(Score);
    }
};`},
    {id:'unreal-save',cat:'Saving',lang:'unreal',title:'Unreal Save Game',desc:'Save and load a score to a named slot.',
     params:[{key:'slot',label:'Save slot',type:'text',def:'MySave'}],
     code:`// UMySaveGame.h
UCLASS()
class MYGAME_API UMySaveGame : public USaveGame {
    GENERATED_BODY()
public:
    UPROPERTY() int32 Score = 0;
    UPROPERTY() FString LevelName = TEXT("Level1");
};

// Save
UMySaveGame* Data = Cast<UMySaveGame>(
    UGameplayStatics::CreateSaveGameObject(UMySaveGame::StaticClass()));
Data->Score = CurrentScore;
UGameplayStatics::SaveGameToSlot(Data, TEXT("{{slot}}"), 0);

// Load
UMySaveGame* Loaded = Cast<UMySaveGame>(
    UGameplayStatics::LoadGameFromSlot(TEXT("{{slot}}"), 0));
if (Loaded) CurrentScore = Loaded->Score;`},
    {id:'unreal-camera',cat:'Camera',lang:'unreal',title:'Unreal Spring Arm Camera',desc:'A third-person camera on a spring arm.',
     params:[{key:'distance',label:'Arm length',type:'number',def:300,min:50,max:1000,step:10}],
     code:`// MyCharacter.h
UPROPERTY(VisibleAnywhere)
USpringArmComponent* SpringArm;

UPROPERTY(VisibleAnywhere)
UCameraComponent* Camera;

// MyCharacter.cpp (constructor)
SpringArm = CreateDefaultSubobject<USpringArmComponent>(TEXT("SpringArm"));
SpringArm->TargetArmLength = {{distance}};
SpringArm->bUsePawnControlRotation = true;
SpringArm->SetupAttachment(RootComponent);

Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
Camera->SetupAttachment(SpringArm, USpringArmComponent::SocketName);`},

    /* ── GDevelop (JavaScript events) ── */
    {id:'gdevelop-move',cat:'Movement',lang:'gdevelop',title:'GDevelop JS Movement',desc:'Move the Player object with the arrow keys.',
     params:[{key:'speed',label:'Speed',type:'number',def:200,min:20,max:1000,step:10}],
     code:`// Add this as a JavaScript code event in GDevelop
const objects = runtimeScene.getObjects("Player");
const dt = runtimeScene.getTimeManager().getElapsedTime();

for (const player of objects) {
  let dx = 0;
  let dy = 0;
  if (gdjs.evtTools.input.isKeyPressed(runtimeScene, "Left")) dx -= 1;
  if (gdjs.evtTools.input.isKeyPressed(runtimeScene, "Right")) dx += 1;
  if (gdjs.evtTools.input.isKeyPressed(runtimeScene, "Up")) dy -= 1;
  if (gdjs.evtTools.input.isKeyPressed(runtimeScene, "Down")) dy += 1;
  player.setX(player.getX() + dx * {{speed}} * dt);
  player.setY(player.getY() + dy * {{speed}} * dt);
}`},
    {id:'gdevelop-collide',cat:'Collision',lang:'gdevelop',title:'GDevelop JS Pickup',desc:'Collect a coin when the player is close.',
     params:[{key:'points',label:'Points',type:'number',def:10,min:1,max:100,step:1}],
     code:`// Add this as a JavaScript code event in GDevelop
const players = runtimeScene.getObjects("Player");
const coins = runtimeScene.getObjects("Coin");

for (const coin of coins) {
  for (const player of players) {
    const dx = Math.abs(player.getX() - coin.getX());
    const dy = Math.abs(player.getY() - coin.getY());
    if (dx < 32 && dy < 32) {
      coin.deleteFromScene(runtimeScene);
      runtimeScene.getGame().getVariables().get("Score").add({{points}});
    }
  }
}`},
    {id:'gdevelop-score',cat:'Score',lang:'gdevelop',title:'GDevelop JS Score Text',desc:'Copy the Score variable into a text object.',
     code:`// Add this as a JavaScript code event in GDevelop
const score = runtimeScene.getGame().getVariables().get("Score").getAsNumber();

for (const label of runtimeScene.getObjects("ScoreText")) {
  label.setString("Score: " + score);
}`},
    {id:'gdevelop-save',cat:'Saving',lang:'gdevelop',title:'GDevelop JS Save',desc:'Save the score in the browser between sessions.',
     params:[{key:'key',label:'Storage key',type:'text',def:'gdevelopSave'}],
     code:`// Add this as a JavaScript code event in GDevelop
const key = "{{key}}";

function saveGame(score) {
  localStorage.setItem(key, JSON.stringify({ score: score }));
}

function loadGame() {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

saveGame(runtimeScene.getGame().getVariables().get("Score").getAsNumber());`},
    {id:'gdevelop-audio',cat:'Audio',lang:'gdevelop',title:'GDevelop JS Sound',desc:'Play a sound file at a set volume.',
     params:[{key:'file',label:'Sound file',type:'text',def:'hit.wav'},{key:'volume',label:'Volume',type:'number',def:0.6,min:0,max:1,step:0.1}],
     code:`// Add this as a JavaScript code event in GDevelop
// Project > Resources must contain the sound file first
gdjs.evtTools.sound.playSound(runtimeScene, "{{file}}", {{volume}}, false, 1);`},
    {id:'gdevelop-camera',cat:'Camera',lang:'gdevelop',title:'GDevelop JS Camera Follow',desc:'Keep the camera centred on the player.',
     code:`// Add this as a JavaScript code event in GDevelop
const players = runtimeScene.getObjects("Player");
if (players.length) {
  const player = players[0];
  gdjs.evtTools.camera.setCameraX(runtimeScene, player.getX(), "", 0);
  gdjs.evtTools.camera.setCameraY(runtimeScene, player.getY(), "", 0);
}`},

    /* ── PICO-8 (Lua) ── */
    {id:'pico8-move',cat:'Movement',lang:'pico8',title:'PICO-8 Player Movement',desc:'Move a circle with the D-pad buttons.',
     params:[{key:'speed',label:'Speed',type:'number',def:2,min:1,max:8,step:1}],
     code:`-- PICO-8: player movement
function _init()
  px = 64
  py = 64
  speed = {{speed}}
end

function _update()
  if btn(0) then px -= speed end
  if btn(1) then px += speed end
  if btn(2) then py -= speed end
  if btn(3) then py += speed end
end

function _draw()
  cls(1)
  circfill(px, py, 4, 12)
end`},
    {id:'pico8-collide',cat:'Collision',lang:'pico8',title:'PICO-8 Circle Collision',desc:'Check when the player touches an enemy.',
     params:[{key:'radius',label:'Hit radius',type:'number',def:8,min:1,max:32,step:1}],
     code:`-- PICO-8: circle collision with an enemy
px = px or 64
py = py or 64
ex = ex or 100
ey = ey or 64

function hit(ax, ay, bx, by, r)
  return (ax - bx) * (ax - bx) + (ay - by) * (ay - by) < r * r
end

function _update()
  if hit(px, py, ex, ey, {{radius}}) then
    px = 64
    py = 64
  end
end`},
    {id:'pico8-score',cat:'Score',lang:'pico8',title:'PICO-8 Score',desc:'Add points and print the score.',
     params:[{key:'points',label:'Points',type:'number',def:10,min:1,max:1000,step:1}],
     code:`-- PICO-8: show and add to a score
function _init()
  score = 0
end

function add_points()
  score += {{points}}
end

function _draw()
  cls(1)
  print("score "..score, 4, 4, 7)
end`},
    {id:'pico8-save',cat:'Saving',lang:'pico8',title:'PICO-8 High Score',desc:'Keep a high score between runs with cartdata.',
     code:`-- PICO-8: keep a high score between runs
cartdata("jvds_game")

function _init()
  score = score or 0
  high = dget(0)
end

function check_high()
  if score > high then
    high = score
    dset(0, high)
  end
end`},
    {id:'pico8-sfx',cat:'Audio',lang:'pico8',title:'PICO-8 Sound',desc:'Play a sound effect and start the music.',
     params:[{key:'sfx',label:'SFX number',type:'number',def:0,min:0,max:63,step:1}],
     code:`-- PICO-8: sound and music
function _update()
  if btnp(4) then sfx({{sfx}}) end
  if btnp(5) then music(0) end
end`},

    /* ── Scratch (block recipe) ── */
    {id:'scratch-move',cat:'Movement',lang:'scratch',title:'Scratch Arrow Key Movement',desc:'The blocks for moving a sprite with the arrow keys.',
     params:[{key:'speed',label:'Steps',type:'number',def:5,min:1,max:20,step:1}],
     code:`when green flag clicked
forever
  if <key [right arrow v] pressed?> then
    change x by ({{speed}})
  end
  if <key [left arrow v] pressed?> then
    change x by ((0) - ({{speed}}))
  end
end`},
    {id:'scratch-collide',cat:'Collision',lang:'scratch',title:'Scratch Touching Enemy',desc:'Lose a life, respawn, then wait until you are clear.',
     code:`when green flag clicked
forever
  if <touching [Enemy v]?> then
    change [lives v] by (-1)
    go to x: (0) y: (0)
    wait until <not <touching [Enemy v]?>>
  end
end`},
    {id:'scratch-score',cat:'Score',lang:'scratch',title:'Scratch Score Pickup',desc:'Player sprite scores, coin sprite moves to a new spot.',
     params:[{key:'points',label:'Points',type:'number',def:10,min:1,max:100,step:1}],
     code:`// Player sprite
when green flag clicked
set [score v] to (0)

when green flag clicked
forever
  if <touching [Coin v]?> then
    change [score v] by ({{points}})
    broadcast [move coin v]
    wait until <not <touching [Coin v]?>>
  end
end

// Coin sprite
when I receive [move coin v]
go to x: (pick random (-200) to (200)) y: (pick random (-150) to (150))`},
    {id:'scratch-save',cat:'Saving',lang:'scratch',title:'Scratch High Score',desc:'Keep the best score safe between plays.',
     code:`when green flag clicked
set [best v] to (0)
say (join [Best: ] (best))

when [space v] key pressed
if <(score) > (best)> then
  set [best v] to (score)
end
add (score) to [high scores v]
if <(length of [high scores v]) > (5)> then
  delete (1) of [high scores v]
end`},
    {id:'scratch-audio',cat:'Audio',lang:'scratch',title:'Scratch Sound Effect',desc:'Play a sound when a key is pressed.',
     code:`when green flag clicked
forever
  if <key [space v] pressed?> then
    play sound [pop v]
    wait (0.2) seconds
  end
end`},

    /* ── Minecraft commands / datapacks ── */
    {id:'minecraft-move',cat:'Movement',lang:'minecraft',title:'Minecraft Speed Boost',desc:'Give the player a speed effect command.',
     params:[{key:'seconds',label:'Seconds',type:'number',def:30,min:1,max:300,step:1}],
     code:`# Give the nearest player a speed boost
effect give @p minecraft:speed {{seconds}} 2 true`},
    {id:'minecraft-collide',cat:'Collision',lang:'minecraft',title:'Minecraft Proximity Check',desc:'Run a command when a player is close by.',
     params:[{key:'range',label:'Range',type:'number',def:5,min:1,max:32,step:1}],
     code:`# Run when a player is within range of the marker
execute as @a[distance=..{{range}}] run say You found the totem!`},
    {id:'minecraft-score',cat:'Score',lang:'minecraft',title:'Minecraft Scoreboard',desc:'Create a scoreboard and add points.',
     params:[{key:'points',label:'Points',type:'number',def:10,min:1,max:1000,step:1}],
     code:`# Set up a scoreboard called points
scoreboard objectives add points dummy "Points"

# Add points to the nearest player
scoreboard players add @p points {{points}}

# Show it on the sidebar
scoreboard objectives setdisplay sidebar points`},
    {id:'minecraft-save',cat:'Saving',lang:'minecraft',title:'Minecraft Save Slot',desc:'Use a scoreboard as a save slot that persists.',
     code:`# Scoreboards persist between sessions, so use one as a save slot
scoreboard objectives add save dummy "Save"

# Save the player points into the save slot
scoreboard players operation @s save = @s points

# Load it back later
scoreboard players operation @s points = @s save`},
    {id:'minecraft-spawn',cat:'Enemies',lang:'minecraft',title:'Minecraft Spawn Mob',desc:'Summon a zombie in front of the nearest player.',
     params:[{key:'distance',label:'Distance',type:'number',def:3,min:1,max:10,step:1}],
     code:`# Spawn a zombie in front of the nearest player
execute at @p run summon minecraft:zombie ^ ^ ^{{distance}}`},

    /* ── Blender (Python) ── */
    {id:'blender-move',cat:'Movement',lang:'blender',title:'Blender Keyframe Move',desc:'Animate an object rising over 60 frames.',
     params:[{key:'height',label:'Height',type:'number',def:2,min:0.1,max:20,step:0.1}],
     code:`import bpy

obj = bpy.context.object
scene = bpy.context.scene

for frame, z in [(1, 0.0), (60, {{height}})]:
    obj.location.z = z
    obj.keyframe_insert(data_path="location", index=2, frame=frame)

scene.frame_end = 60`},
    {id:'blender-collide',cat:'Collision',lang:'blender',title:'Blender Overlap Test',desc:'Check whether two objects overlap in 3D.',
     code:`import bpy
from mathutils import Vector

def overlapping(a, b):
    ca = a.location + a.dimensions * 0.5
    cb = b.location + b.dimensions * 0.5
    ha = a.dimensions * 0.5
    hb = b.dimensions * 0.5
    return (abs(ca.x - cb.x) <= ha.x + hb.x and
            abs(ca.y - cb.y) <= ha.y + hb.y and
            abs(ca.z - cb.z) <= ha.z + hb.z)

if overlapping(bpy.data.objects["Cube"], bpy.data.objects["Sphere"]):
    print("They touch!")`},
    {id:'blender-score',cat:'Score',lang:'blender',title:'Blender Custom Property',desc:'Store and add to a score on an object.',
     params:[{key:'points',label:'Points',type:'number',def:10,min:1,max:1000,step:1}],
     code:`import bpy

obj = bpy.context.object
obj["score"] = obj.get("score", 0) + {{points}}

print("Score is now", obj["score"])`},
    {id:'blender-save',cat:'Saving',lang:'blender',title:'Blender Save File',desc:'Save and reopen a .blend file.',
     params:[{key:'name',label:'File name',type:'text',def:'my-scene'}],
     code:`import bpy

bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath("//{{name}}.blend"))

# Reopen it later
bpy.ops.wm.open_mainfile(filepath=bpy.path.abspath("//{{name}}.blend"))`},

    /* ── MUGEN ── */
    {id:'mugen-move',cat:'Movement',lang:'mugen',title:'MUGEN Walk Forward',desc:'CMD wiring for holding forward to walk.',
     code:`; CMD file: walk forward while holding forward
[State -1, Walk]
type = ChangeState
value = 20
triggerall = command = "holdfwd"
trigger1 = statetype != A
trigger2 = ctrl`},
    {id:'mugen-collide',cat:'Collision',lang:'mugen',title:'MUGEN Basic HitDef',desc:'A simple punch that can hit the other player.',
     params:[{key:'damage',label:'Damage',type:'number',def:70,min:1,max:300,step:1}],
     code:`; CNS file: a basic punch HitDef
[State 200, Punch]
type = HitDef
trigger1 = AnimElem = 2
attr = S, NA
damage = {{damage}}, 0
animtype = Light
ground.type = High
ground.hittime = 12
pausetime = 8, 8
sparkno = S8000`},
    {id:'mugen-pattern',cat:'Pattern',lang:'mugen',title:'MUGEN Simple AI',desc:'A small AI helper that walks towards player 2.',
     code:`; CMD file: simple AI helper
[State -1, AI Walk]
type = ChangeState
value = 20
triggerall = AILevel > 0
trigger1 = p2bodydist X > 40
trigger2 = ctrl`},
    {id:'mugen-timer',cat:'Timer',lang:'mugen',title:'MUGEN Round Timer',desc:'Count a variable down once a second and stop at zero.',
     code:`; CMD file: count down a timer variable
[State -1, Countdown]
type = VarAdd
trigger1 = roundstate = 2
trigger2 = Time % 60 = 0
trigger3 = Var(0) > 0
v = 0
value = -1`},

    /* ── OpenRCT2 (JS plugins) ── */
    {id:'openrct2-guests',cat:'Pattern',lang:'openrct2',title:'OpenRCT2 Cheer Guests',desc:'Make every guest happier and count them.',
     code:`// OpenRCT2 plugin: count and cheer every guest
function main() {
  const guests = map.getAllEntities("guest");
  for (const guest of guests) {
    guest.happiness = 255;
  }
  console.log("Guests in park: " + guests.length);
}`},
    {id:'openrct2-money',cat:'Score',lang:'openrct2',title:'OpenRCT2 Park Grant',desc:'Add money to the park and show a message.',
     params:[{key:'amount',label:'Amount',type:'number',def:5000,min:100,max:100000,step:100}],
     code:`// OpenRCT2 plugin: add money to the park
function main() {
  park.cash += {{amount}};
  ui.showError("Bonus!", "You earned a grant.");
}`},
    {id:'openrct2-rides',cat:'Pattern',lang:'openrct2',title:'OpenRCT2 List Rides',desc:'Print every ride and its status.',
     code:`// OpenRCT2 plugin: list every ride and its status
function main() {
  const rides = map.rides;
  for (const id in rides) {
    const ride = rides[id];
    console.log(ride.name + " -> " + ride.status);
  }
}`},
    {id:'openrct2-save',cat:'Saving',lang:'openrct2',title:'OpenRCT2 Shared Storage',desc:'Remember a value between plugin sessions.',
     params:[{key:'key',label:'Storage key',type:'text',def:'bestScore'},{key:'defaultScore',label:'Default',type:'number',def:0,min:0,max:10000,step:10}],
     code:`// OpenRCT2 plugin: remember a value between sessions
function saveBest(score) {
  context.sharedStorage.set("{{key}}", score);
}

function loadBest() {
  return context.sharedStorage.get("{{key}}", {{defaultScore}});
}

saveBest({{defaultScore}});
console.log("Best:", loadBest());`},
    {id:'openrct2-register',cat:'Pattern',lang:'openrct2',title:'OpenRCT2 Plugin Entry',desc:'The registerPlugin call every plugin needs.',
     params:[{key:'name',label:'Plugin name',type:'text',def:'My Plugin'}],
     code:`// OpenRCT2 plugin entry point (put this in your main file)
function main() {
  console.log("Hello from my plugin!");
}

registerPlugin({
  name: "{{name}}",
  version: "1.0",
  licence: "MIT",
  authors: ["You"],
  type: "local",
  main: main
});`},

    /* ── Stardew Valley (SMAPI C#) ── */
    {id:'stardew-move',cat:'Movement',lang:'stardew',title:'Stardew Speed Boost',desc:'Set the player speed every tick while the save is loaded.',
     params:[{key:'speed',label:'Speed',type:'number',def:4,min:1,max:12,step:1}],
     code:`using StardewModdingAPI;
using StardewValley;

public class SpeedBoost
{
    public void Apply(IModHelper helper)
    {
        helper.Events.GameLoop.UpdateTicked += (s, e) =>
        {
            if (!Context.IsWorldReady) return;
            Game1.player.speed = {{speed}};
        };
    }
}`},
    {id:'stardew-collide',cat:'Collision',lang:'stardew',title:'Stardew Tile Check',desc:'Check the tile under the player for a special index.',
     params:[{key:'tileIndex',label:'Tile index',type:'number',def:0,min:0,max:999,step:1}],
     code:`using StardewValley;

public class TileCheck
{
    public void Check()
    {
        var player = Game1.player;
        var tile = player.currentLocation.getTileIndexAt(
            (int)player.Tile.X, (int)player.Tile.Y, "Buildings");
        if (tile == {{tileIndex}})
        {
            Game1.addHUDMessage(new HUDMessage("That tile is special."));
        }
    }
}`},
    {id:'stardew-score',cat:'Score',lang:'stardew',title:'Stardew Money Bonus',desc:'Give the player gold and show a message.',
     params:[{key:'amount',label:'Gold',type:'number',def:100,min:1,max:10000,step:10}],
     code:`using StardewValley;

public class MoneyBonus
{
    public void Give()
    {
        Game1.player.Money += {{amount}};
        Game1.addHUDMessage(new HUDMessage("Bonus: {{amount}}g"));
    }
}`},
    {id:'stardew-save',cat:'Saving',lang:'stardew',title:'Stardew Save Data',desc:'Read and write data that follows the save file.',
     code:`using StardewModdingAPI;

public class SavedScore
{
    public int Best { get; set; }

    public void Load(IModHelper helper)
    {
        var data = helper.Data.ReadSaveData<SavedScore>("best-score");
        if (data != null) Best = data.Best;
    }

    public void Save(IModHelper helper)
    {
        helper.Data.WriteSaveData("best-score", this);
    }
}`},

    /* ── Terraria (tModLoader C#) ── */
    {id:'terraria-move',cat:'Movement',lang:'terraria',title:'Terraria Run Speed',desc:'Change how quickly the player speeds up and runs.',
     params:[{key:'acceleration',label:'Acceleration',type:'number',def:1.2,min:1,max:5,step:0.1},{key:'maxSpeed',label:'Max speed',type:'number',def:1.2,min:1,max:5,step:0.1}],
     code:`using Terraria.ModLoader;

public class SpeedPlayer : ModPlayer
{
    public override void PostUpdateRunSpeeds()
    {
        Player.runAcceleration *= {{acceleration}};
        Player.maxRunSpeed *= {{maxSpeed}};
    }
}`},
    {id:'terraria-collide',cat:'Collision',lang:'terraria',title:'Terraria Hit Buff',desc:'Give the player a buff when an enemy hits them.',
     params:[{key:'seconds',label:'Seconds',type:'number',def:5,min:1,max:60,step:1}],
     code:`using Terraria.ModLoader;

public class LavaBootsPlayer : ModPlayer
{
    public override void OnHitByNPC(Terraria.NPC npc, int damage, bool crit)
    {
        Player.AddBuff(Terraria.ID.BuffID.ObsidianSkin, {{seconds}} * 60);
    }
}`},
    {id:'terraria-health',cat:'Health',lang:'terraria',title:'Terraria Lifesteal',desc:'Heal the player a little when they land a hit.',
     params:[{key:'heal',label:'Heal',type:'number',def:5,min:1,max:100,step:1}],
     code:`using Terraria;
using Terraria.ModLoader;

public class LifestealPlayer : ModPlayer
{
    public override void OnHitNPC(NPC target, NPC.HitInfo hit, int damageDone)
    {
        Player.statLife += {{heal}};
        if (Player.statLife > Player.statLifeMax2)
            Player.statLife = Player.statLifeMax2;
    }
}`},
    {id:'terraria-save',cat:'Saving',lang:'terraria',title:'Terraria Save Data',desc:'Save a best score with the character.',
     code:`using Terraria.ModLoader;
using Terraria.ModLoader.IO;

public class ScorePlayer : ModPlayer
{
    public int BestScore;

    public override void SaveData(TagCompound tag)
    {
        tag["bestScore"] = BestScore;
    }

    public override void LoadData(TagCompound tag)
    {
        BestScore = tag.GetInt("bestScore");
    }
}`},
    {id:'terraria-item',cat:'Pattern',lang:'terraria',title:'Terraria Custom Sword',desc:'A melee weapon defined with ModItem defaults.',
     params:[{key:'damage',label:'Damage',type:'number',def:20,min:1,max:500,step:1}],
     code:`using Terraria.ID;
using Terraria.ModLoader;

public class MySword : ModItem
{
    public override void SetDefaults()
    {
        Item.width = 32;
        Item.height = 32;
        Item.damage = {{damage}};
        Item.DamageType = DamageClass.Melee;
        Item.useTime = 20;
        Item.useAnimation = 20;
        Item.useStyle = ItemUseStyleID.Swing;
        Item.UseSound = SoundID.Item1;
        Item.autoReuse = true;
    }
}`}
  ];

  var api = { snippets: snippets };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root = root || (typeof self !== 'undefined' ? self : this);
  root.CSG_WORKSHOP_SNIPPETS = snippets;
})(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : this));
