/* JVDS Code Snippet Generator - base language packs (A3323)
   The core snippets for Godot, Unity, JavaScript, Python, Java, C++, GameMaker,
   Defold, Godot C#, Phaser, Arcade Game Maker, Roblox Luau and the workshop
   engines, kept out of the page so the inline script stays small and editable.
   Plain text only (no CDN, no build step) so the offline tokenizer can run it. */
(function (root) {
  'use strict';

  var snippets = [
  {id:'gd-move',cat:'Movement',lang:'gdscript',title:'2D Character Movement',desc:'GDScript character body with WASD/arrow input',
   params:[{key:'speed',label:'Speed',type:'number',def:300,min:50,max:1000,step:10},{key:'jump',label:'Jump force',type:'number',def:-400},{key:'left',label:'Left action',type:'text',def:'ui_left'},{key:'right',label:'Right action',type:'text',def:'ui_right'}],
   code:`extends CharacterBody2D

const SPEED = {{speed}}
const JUMP_VELOCITY = {{jump}}
var gravity = ProjectSettings.get_setting("physics/2d/default_gravity")

func _physics_process(delta):
    if not is_on_floor():
        velocity.y += gravity * delta
    if Input.is_action_just_pressed("ui_accept") and is_on_floor():
        velocity.y = JUMP_VELOCITY
    var direction = Input.get_axis("{{left}}","{{right}}")
    velocity.x = direction * SPEED
    move_and_slide()`},
  {id:'cs-move',cat:'Movement',lang:'csharp',title:'Unity Player Controller',desc:'CharacterController with input, gravity and jump',
   params:[{key:'className',label:'Class name',type:'text',def:'PlayerController'},{key:'speed',label:'Speed',type:'number',def:6,min:1,max:40,step:0.5},{key:'jumpHeight',label:'Jump height',type:'number',def:2,min:0.5,max:10,step:0.5}],
   code:`using UnityEngine;

public class {{className}} : MonoBehaviour {
    public float speed = {{speed}}f;
    public float jumpHeight = {{jumpHeight}}f;
    CharacterController cc;
    float gravity = -9.81f;
    float yVelocity;

    void Start() => cc = GetComponent<CharacterController>();

    void Update() {
        float h = Input.GetAxis("Horizontal");
        float v = Input.GetAxis("Vertical");
        Vector3 move = new Vector3(h, 0, v);
        cc.SimpleMove(move * speed);
        if (Input.GetButtonDown("Jump") && cc.isGrounded)
            yVelocity = Mathf.Sqrt(jumpHeight * -2f * gravity);
        yVelocity += gravity * Time.deltaTime;
        cc.Move(Vector3.up * yVelocity * Time.deltaTime);
    }
}`},
  {id:'js-move',cat:'Movement',lang:'js',title:'Canvas 2D Movement',desc:'Arrow key movement for a 2D canvas game',
   params:[{key:'colour',label:'Player colour',type:'color',def:'#7c3aed'},{key:'speed',label:'Speed',type:'number',def:4,min:1,max:20,step:1}],
   code:`const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keys = {};
document.addEventListener('keydown', e => keys[e.key] = true);
document.addEventListener('keyup', e => keys[e.key] = false);

const player = { x: 100, y: 100, w: 32, h: 32, speed: {{speed}} };

function update() {
  if (keys['ArrowLeft']) player.x -= player.speed;
  if (keys['ArrowRight']) player.x += player.speed;
  if (keys['ArrowUp']) player.y -= player.speed;
  if (keys['ArrowDown']) player.y += player.speed;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '{{colour}}';
  ctx.fillRect(player.x, player.y, player.w, player.h);
}

function gameLoop() { update(); draw(); requestAnimationFrame(gameLoop); }
gameLoop();`},
  {id:'py-move',cat:'Movement',lang:'py',title:'Pygame Movement',desc:'Basic player movement with Pygame',
   params:[{key:'speed',label:'Speed',type:'number',def:5,min:1,max:20,step:1}],
   code:`import pygame

pygame.init()
screen = pygame.display.set_mode((800, 600))
clock = pygame.time.Clock()

player = pygame.Rect(400, 300, 40, 40)
speed = {{speed}}

running = True
while running:
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            running = False

    keys = pygame.key.get_pressed()
    if keys[pygame.K_LEFT]: player.x -= speed
    if keys[pygame.K_RIGHT]: player.x += speed
    if keys[pygame.K_UP]: player.y -= speed
    if keys[pygame.K_DOWN]: player.y += speed

    screen.fill((0, 0, 0))
    pygame.draw.rect(screen, (124, 58, 237), player)
    pygame.display.flip()
    clock.tick(60)

pygame.quit()`},
  {id:'gd-collide',cat:'Collision',lang:'gdscript',title:'Area2D Collision',desc:'Detect when a player touches an enemy',
   params:[{key:'group',label:'Player group',type:'text',def:'player'},{key:'damage',label:'Damage',type:'number',def:10,min:1,max:100,step:1}],
   code:`# enemy.gd (Area2D, connected to the body_entered signal)
extends Area2D

func _on_body_entered(body):
    if body.is_in_group("{{group}}"):
        body.take_damage({{damage}})
        queue_free()

# -------------------------------------------------
# player.gd (CharacterBody2D) has the method it calls
# -------------------------------------------------
# extends CharacterBody2D
# var health := 30
# func take_damage(amount: int):
#     health -= amount
#     if health <= 0:
#         queue_free()`},
  {id:'cs-collide',cat:'Collision',lang:'csharp',title:'Unity Trigger Collision',desc:'OnTriggerEnter for pickups',
   params:[{key:'tag',label:'Player tag',type:'text',def:'Player'},{key:'points',label:'Points',type:'number',def:10,min:1,max:100,step:1}],
   code:`using UnityEngine;

public static class GameScore {
    public static int Value;
    public static void Add(int points) => Value += points;
}

public class Pickup : MonoBehaviour {
    public int points = {{points}};

    void OnTriggerEnter(Collider other) {
        if (other.CompareTag("{{tag}}")) {
            GameScore.Add(points);
            Destroy(gameObject);
        }
    }
}`},
  {id:'js-collide',cat:'Collision',lang:'js',title:'AABB Collision',desc:'Simple rectangle overlap check',
   params:[{key:'damage',label:'Damage',type:'number',def:10,min:1,max:100,step:1}],
   code:`const player = { x: 100, y: 100, w: 32, h: 32, health: 100 };
const enemy = { x: 120, y: 110, w: 32, h: 32, alive: true };

function aabbCollision(a, b) {
  return a.x < b.x + b.w &&
         a.x + a.w > b.x &&
         a.y < b.y + b.h &&
         a.y + a.h > b.y;
}

// Usage
if (enemy.alive && aabbCollision(player, enemy)) {
  player.health -= {{damage}};
  enemy.alive = false;
}`},
  {id:'py-collide',cat:'Collision',lang:'py',title:'Pygame Rect Collision',desc:'Use pygame.Rect for overlap detection',
   params:[{key:'knockback',label:'Knockback',type:'number',def:50,min:1,max:300,step:5}],
   code:`import pygame

# Rect overlap check
player = pygame.Rect(400, 300, 40, 40)
enemy = pygame.Rect(500, 300, 40, 40)

if player.colliderect(enemy):
    player.x -= {{knockback}}  # knockback
    enemy.x = -1000            # move the enemy off screen

# Sprite group collision (sprites, not bare Rects)
class Player(pygame.sprite.Sprite):
    def __init__(self):
        super().__init__()
        self.image = pygame.Surface((40, 40))
        self.image.fill((124, 58, 237))
        self.rect = self.image.get_rect(center=(400, 300))

class Enemy(pygame.sprite.Sprite):
    def __init__(self):
        super().__init__()
        self.image = pygame.Surface((40, 40))
        self.image.fill((200, 60, 80))
        self.rect = self.image.get_rect(center=(500, 300))

player_sprite = Player()
enemies = pygame.sprite.Group(Enemy())
hits = pygame.sprite.spritecollide(player_sprite, enemies, True)  # True = kill on hit
if hits:
    player_sprite.rect.x -= {{knockback}}`},
  {id:'gd-spawn',cat:'Spawning',lang:'gdscript',title:'Enemy Spawner',desc:'Spawn enemies at random intervals',
   params:[{key:'delay',label:'Spawn delay',type:'number',def:2,min:0.2,max:10,step:0.2},{key:'spawnWidth',label:'Spawn width',type:'number',def:1152,min:100,max:2000,step:10}],
   code:`extends Node2D

@export var enemy_scene: PackedScene
@export var spawn_delay: float = {{delay}}
var timer: float = 0.0

func _process(delta):
    timer += delta
    if timer >= spawn_delay:
        timer = 0.0
        spawn_enemy()

func spawn_enemy():
    var enemy = enemy_scene.instantiate()
    enemy.position = Vector2(randf_range(0, {{spawnWidth}}), -50)
    add_child(enemy)`},
  {id:'cs-pool',cat:'Spawning',lang:'csharp',title:'Unity Object Pool',desc:'Reuse objects instead of instantiating',
   params:[{key:'className',label:'Class name',type:'text',def:'ObjectPool'},{key:'poolSize',label:'Pool size',type:'number',def:10,min:1,max:200,step:1}],
   code:`using UnityEngine;
using System.Collections.Generic;

public class {{className}} : MonoBehaviour {
    public GameObject prefab;
    public int poolSize = {{poolSize}};
    List<GameObject> pool = new List<GameObject>();

    void Awake() {
        for (int i = 0; i < poolSize; i++) {
            var obj = Instantiate(prefab, transform);
            obj.SetActive(false);
            pool.Add(obj);
        }
    }

    public GameObject Get() {
        foreach (var obj in pool)
            if (!obj.activeSelf) { obj.SetActive(true); return obj; }
        var newObj = Instantiate(prefab, transform);
        pool.Add(newObj);
        return newObj;
    }
}`},
  {id:'gd-score',cat:'Score',lang:'gdscript',title:'Score Display',desc:'HUD score with label',
   params:[{key:'prefix',label:'Label prefix',type:'text',def:'Score: '}],
   code:`extends CanvasLayer

@onready var label = $Label
var score = 0

func add_score(points):
    score += points
    label.text = "{{prefix}}" + str(score)`},
  {id:'cs-score',cat:'Score',lang:'csharp',title:'Unity Score Manager',desc:'Singleton score tracker',
   params:[{key:'className',label:'Class name',type:'text',def:'ScoreManager'}],
   code:`using UnityEngine;
using UnityEngine.UI;

public class {{className}} : MonoBehaviour {
    public static {{className}} Instance;
    public Text scoreText;
    private int score = 0;

    void Awake() => Instance = this;

    public void AddScore(int points) {
        score += points;
        scoreText.text = "Score: " + score;
    }
}`},
  {id:'cs-save',cat:'Saving',lang:'csharp',title:'Unity Save to JSON',desc:'Save and load progress in the persistent data folder',
   params:[{key:'fileName',label:'File name',type:'text',def:'save.json'}],
   code:`using System.IO;
using UnityEngine;

public static class SaveSystem {
    [System.Serializable]
    public class SaveData {
        public int score;
        public int level;
    }

    static string Path => System.IO.Path.Combine(Application.persistentDataPath, "{{fileName}}");

    public static void Save(SaveData data) {
        File.WriteAllText(Path, JsonUtility.ToJson(data));
    }

    public static SaveData Load() {
        if (!File.Exists(Path)) return new SaveData();
        return JsonUtility.FromJson<SaveData>(File.ReadAllText(Path));
    }
}`},
  {id:'gd-audio',cat:'Audio',lang:'gdscript',title:'Play Sound Effect',desc:'Play a one-shot SFX',
   params:[{key:'soundPath',label:'Sound file',type:'text',def:'res://hit.wav'}],
   code:`@onready var sfx = $AudioStreamPlayer2D

func play_hit():
    sfx.stream = preload("{{soundPath}}")
    sfx.pitch_scale = randf_range(0.9, 1.1)
    sfx.play()`},
  {id:'cs-audio',cat:'Audio',lang:'csharp',title:'Unity Audio Play',desc:'Play SFX with pitch variation',
   params:[{key:'pitchMin',label:'Pitch min',type:'number',def:0.9,min:0.1,max:2,step:0.05},{key:'pitchMax',label:'Pitch max',type:'number',def:1.1,min:0.1,max:2,step:0.05}],
   code:`using UnityEngine;

public class AudioManager : MonoBehaviour {
    public static AudioManager Instance;
    public AudioClip hitSfx;
    AudioSource src;

    void Awake() { Instance = this; src = GetComponent<AudioSource>(); }

    public void PlayHit() {
        src.pitch = Random.Range({{pitchMin}}f, {{pitchMax}}f);
        src.PlayOneShot(hitSfx);
    }
}`},
  {id:'gd-state',cat:'State',lang:'gdscript',title:'Simple State Machine',desc:'Finite state pattern for enemies',
   params:[{key:'attackRange',label:'Attack range',type:'number',def:50,min:5,max:500,step:5}],
   code:`extends CharacterBody2D

enum State { IDLE, CHASE, ATTACK }
var current_state = State.IDLE

@export var player: Node2D
@export var speed: float = 120.0
@export var attack_range: float = {{attackRange}}

func can_see_player() -> bool:
    return player != null and global_position.distance_to(player.global_position) < 400.0

func chase_player(delta: float) -> void:
    if player:
        global_position = global_position.move_toward(player.global_position, speed * delta)

func attack() -> void:
    print("Attacking!")

func _physics_process(delta):
    match current_state:
        State.IDLE:
            if can_see_player():
                current_state = State.CHASE
        State.CHASE:
            chase_player(delta)
            if player and global_position.distance_to(player.global_position) < attack_range:
                current_state = State.ATTACK
        State.ATTACK:
            attack()
            if not can_see_player():
                current_state = State.IDLE`},
  {id:'cs-state',cat:'State',lang:'csharp',title:'Unity State Pattern',desc:'Interface-based state machine',
   code:`public interface IState {
    void Enter();
    void Update();
    void Exit();
}

public class StateMachine {
    IState currentState;
    public void ChangeState(IState newState) {
        currentState?.Exit();
        currentState = newState;
        currentState.Enter();
    }
    public void Update() => currentState?.Update();
}`},
  {id:'gd-ui',cat:'UI',lang:'gdscript',title:'Simple Menu',desc:'Main menu with start button',
   params:[{key:'scene',label:'Game scene',type:'text',def:'res://game.tscn'}],
   code:`extends Control

func _on_start_pressed():
    get_tree().change_scene_to_file("{{scene}}")

func _on_quit_pressed():
    get_tree().quit()`},
  {id:'cs-ui',cat:'UI',lang:'csharp',title:'Unity UI Manager',desc:'Show/hide panels with a manager',
   code:`using UnityEngine;
using UnityEngine.UI;

public class UIManager : MonoBehaviour {
    public GameObject startPanel, gamePanel, gameOverPanel;

    void Start() => ShowPanel(startPanel);

    public void ShowPanel(GameObject panel) {
        startPanel.SetActive(false);
        gamePanel.SetActive(false);
        gameOverPanel.SetActive(false);
        panel.SetActive(true);
    }
}`},
  {id:'gd-timer',cat:'Timer',lang:'gdscript',title:'Countdown Timer',desc:'Display time remaining',
   params:[{key:'seconds',label:'Seconds',type:'number',def:60,min:5,max:600,step:5}],
   code:`extends Control

@onready var label = $Label
var time_left = {{seconds}}

func _process(delta):
    time_left -= delta
    label.text = str(int(time_left))
    if time_left <= 0:
        get_tree().reload_current_scene()`},
  {id:'js-timer',cat:'Timer',lang:'js',title:'Game Timer',desc:'Simple countdown with display',
   params:[{key:'seconds',label:'Seconds',type:'number',def:60,min:5,max:600,step:5}],
   code:`let timeLeft = {{seconds}};
const timerEl = document.getElementById('timer');

function gameOver() {
  console.log('Time up!');
}

const countdown = setInterval(() => {
  timeLeft--;
  timerEl.textContent = timeLeft;
  if (timeLeft <= 0) {
    clearInterval(countdown);
    gameOver();
  }
}, 1000);`},
  {id:'gd-singleton',cat:'Pattern',lang:'gdscript',title:'Singleton Autoload',desc:'Global game manager pattern',
   params:[{key:'pointsPerLevel',label:'Points per level',type:'number',def:100,min:10,max:1000,step:10}],
   code:`# game_manager.gd (set as Autoload in Project Settings)
extends Node

var score = 0
var level = 1

func add_score(points):
    score += points
    if score >= level * {{pointsPerLevel}}:
        level += 1
        level_up()

func level_up():
    print("Level up! Now level ", level)`},
  {id:'cs-singleton',cat:'Pattern',lang:'csharp',title:'Unity Singleton',desc:'DontDestroyOnLoad singleton',
   code:`using UnityEngine;

public class GameManager : MonoBehaviour {
    public static GameManager Instance { get; private set; }

    void Awake() {
        if (Instance != null && Instance != this) { Destroy(gameObject); return; }
        Instance = this;
        DontDestroyOnLoad(gameObject);
    }

    public int Score { get; private set; }
    public void AddScore(int n) => Score += n;
}`},
  {id:'js-emitter',cat:'Pattern',lang:'js',title:'Event Emitter',desc:'Simple pub/sub for game events',
   code:`class EventEmitter {
  constructor() { this.listeners = {}; }
  on(event, fn) {
    (this.listeners[event] = this.listeners[event] || []).push(fn);
  }
  emit(event, data) {
    (this.listeners[event] || []).forEach(fn => fn(data));
  }
  off(event, fn) {
    this.listeners[event] = (this.listeners[event] || []).filter(f => f !== fn);
  }
}

// Usage
const events = new EventEmitter();
events.on('enemyKilled', score => console.log('Killed:', score));
events.emit('enemyKilled', 100);`},
  {id:'py-gameloop',cat:'Pattern',lang:'py',title:'Pygame Game Loop',desc:'Structured game loop with states',
   params:[{key:'width',label:'Width',type:'number',def:800,min:320,max:1920,step:10},{key:'height',label:'Height',type:'number',def:600,min:240,max:1080,step:10}],
   code:`import pygame

class Game:
    def __init__(self):
        pygame.init()
        self.screen = pygame.display.set_mode(({{width}}, {{height}}))
        self.clock = pygame.time.Clock()
        self.state = 'menu'
        self.running = True

    def run(self):
        while self.running:
            if self.state == 'menu': self.menu()
            elif self.state == 'play': self.play()
            elif self.state == 'over': self.game_over()

    def menu(self):
        for event in pygame.event.get():
            if event.type == pygame.QUIT: self.running = False
            if event.type == pygame.KEYDOWN: self.state = 'play'
        self.screen.fill((30, 30, 40))
        pygame.display.flip()
        self.clock.tick(60)

    def play(self):
        for event in pygame.event.get():
            if event.type == pygame.QUIT: self.running = False
        self.screen.fill((10, 10, 20))
        pygame.display.flip()
        self.clock.tick(60)

    def game_over(self):
        for event in pygame.event.get():
            if event.type == pygame.QUIT: self.running = False
            if event.type == pygame.KEYDOWN: self.state = 'menu'
        self.screen.fill((40, 10, 10))
        pygame.display.flip()
        self.clock.tick(60)

Game().run()`},
  {id:'gd-save',cat:'Saving',lang:'gdscript',title:'Save/Load JSON',desc:'Save game data to file',
   params:[{key:'path',label:'Save path',type:'text',def:'user://savegame.json'}],
   code:`const SAVE_PATH = "{{path}}"

func save_game(data: Dictionary):
    var file = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
    file.store_string(JSON.stringify(data))

func load_game() -> Dictionary:
    if not FileAccess.file_exists(SAVE_PATH):
        return {}
    var file = FileAccess.open(SAVE_PATH, FileAccess.READ)
    var parsed = JSON.parse_string(file.get_as_text())
    return parsed if parsed is Dictionary else {}`},
  {id:'js-save',cat:'Saving',lang:'js',title:'LocalStorage Save',desc:'Save/load with localStorage',
   params:[{key:'key',label:'Storage key',type:'text',def:'gameSave'}],
   code:`function saveGame(data) {
  localStorage.setItem('{{key}}', JSON.stringify(data));
}

function loadGame() {
  const raw = localStorage.getItem('{{key}}');
  return raw ? JSON.parse(raw) : null;
}

// Usage
saveGame({ score: 1200, level: 5, inventory: ['sword', 'shield'] });
const save = loadGame();
console.log(save.score); // 1200`},
  {id:'js-score',cat:'Score',lang:'js',title:'Canvas Score Text',desc:'Track a score and draw it on the canvas',
   params:[{key:'colour',label:'Text colour',type:'color',def:'#f0ead6'}],
   code:`let score = 0;

function addScore(points) {
  score += points;
}

function drawScore(ctx) {
  ctx.fillStyle = '{{colour}}';
  ctx.font = '20px monospace';
  ctx.fillText('Score: ' + score, 16, 32);
}

// In your game loop, after clearing the canvas:
// drawScore(ctx);
addScore(10);`},
  // ── Luau (Roblox) snippets ──
  {id:'luau-move',cat:'Movement',lang:'luau',title:'Character Movement (LocalScript)',desc:'Move a Roblox character with UserInputService',
   params:[{key:'walkSpeed',label:'Walk speed',type:'number',def:16,min:1,max:100,step:1},{key:'sprintSpeed',label:'Sprint speed',type:'number',def:32,min:1,max:200,step:1}],
   code:`-- LocalScript inside StarterCharacterScripts
local Players = game:GetService("Players")
local UIS = game:GetService("UserInputService")

local player = Players.LocalPlayer
local character = player.Character or player.CharacterAdded:Wait()
local humanoid = character:WaitForChild("Humanoid")

-- Double speed on sprint
UIS.InputBegan:Connect(function(input, processed)
    if processed then return end
    if input.KeyCode == Enum.KeyCode.LeftShift then
        humanoid.WalkSpeed = {{sprintSpeed}}
    end
end)

UIS.InputEnded:Connect(function(input)
    if input.KeyCode == Enum.KeyCode.LeftShift then
        humanoid.WalkSpeed = {{walkSpeed}}
    end
end)`},
  {id:'luau-touch',cat:'Collision',lang:'luau',title:'Part Touched Event',desc:'Run code when a player touches a part',
   params:[{key:'damage',label:'Damage',type:'number',def:10,min:1,max:100,step:1},{key:'cooldown',label:'Cooldown (s)',type:'number',def:1,min:0.1,max:10,step:0.1}],
   code:`-- Script inside a Part
local part = script.Parent

local function onTouched(hit)
    local character = hit.Parent
    local humanoid = character:FindFirstChildWhichIsA("Humanoid")
    if humanoid then
        humanoid.Health = humanoid.Health - {{damage}}
        print(character.Name .. " took damage!")
    end
end

-- Debounce so it only fires once per touch
local debounce = false
part.Touched:Connect(function(hit)
    if debounce then return end
    debounce = true
    onTouched(hit)
    task.wait({{cooldown}})
    debounce = false
end)`},
  {id:'luau-leader',cat:'Score',lang:'luau',title:'Leaderboard & Score',desc:'Add a leaderstats board that updates score',
   code:`-- Script inside ServerScriptService
local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player)
    local leaderstats = Instance.new("Folder")
    leaderstats.Name = "leaderstats"
    leaderstats.Parent = player

    local score = Instance.new("IntValue")
    score.Name = "Score"
    score.Value = 0
    score.Parent = leaderstats
end)

-- Add score from anywhere on server
local function addScore(player, points)
    local ls = player:FindFirstChild("leaderstats")
    if ls and ls:FindFirstChild("Score") then
        ls.Score.Value += points
    end
end`},
  {id:'luau-data',cat:'Saving',lang:'luau',title:'DataStore Save/Load',desc:'Persist player data across sessions',
   params:[{key:'storeName',label:'DataStore name',type:'text',def:'PlayerData'}],
   code:`-- Script inside ServerScriptService
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ds = DataStoreService:GetDataStore("{{storeName}}")

local playerData = {}

Players.PlayerAdded:Connect(function(player)
    local key = "player_" .. player.UserId
    local success, data = pcall(function()
        return ds:GetAsync(key)
    end)
    playerData[player] = (success and data) or { coins = 0, level = 1 }
    print(player.Name .. " loaded: " .. tostring(playerData[player].coins) .. " coins")
end)

Players.PlayerRemoving:Connect(function(player)
    local key = "player_" .. player.UserId
    local data = playerData[player] or { coins = 0, level = 1 }
    pcall(function()
        ds:SetAsync(key, data)
    end)
    playerData[player] = nil
end)`},
  {id:'luau-module',cat:'Pattern',lang:'luau',title:'ModuleScript Pattern',desc:'Share code between scripts with a module',
   params:[{key:'walkSpeed',label:'Walk speed',type:'number',def:16,min:1,max:100,step:1},{key:'maxHealth',label:'Max health',type:'number',def:100,min:1,max:1000,step:10}],
   code:`-- ModuleScript (e.g. ReplicatedStorage > GameConfig)
local GameConfig = {}

GameConfig.WALK_SPEED = {{walkSpeed}}
GameConfig.SPRINT_SPEED = 32
GameConfig.MAX_HEALTH = {{maxHealth}}

function GameConfig.applySettings(humanoid)
    humanoid.WalkSpeed = GameConfig.WALK_SPEED
    humanoid.MaxHealth = GameConfig.MAX_HEALTH
    humanoid.Health = GameConfig.MAX_HEALTH
end

return GameConfig

-- In any other Script or LocalScript:
-- local Config = require(game.ReplicatedStorage.GameConfig)
-- Config.applySettings(humanoid)`},
  // ── Java snippets ──
  {id:'java-move',cat:'Movement',lang:'java',title:'Java Player Movement',desc:'Keyboard movement for a simple Java game object',
   params:[{key:'speed',label:'Speed',type:'number',def:4,min:1,max:20,step:1}],
   code:`public class Player {
    public float x = 100, y = 100;
    public float speed = {{speed}}f;
    public boolean up, down, left, right;

    public void update() {
        if (left)  x -= speed;
        if (right) x += speed;
        if (up)    y -= speed;
        if (down)  y += speed;
    }
}`},
  {id:'java-collide',cat:'Collision',lang:'java',title:'Java AABB Collision',desc:'Rectangle overlap check in Java',
   params:[{key:'damage',label:'Damage',type:'number',def:10,min:1,max:100,step:1}],
   code:`public class Collision {
    static class Entity {
        float x, y, w = 32, h = 32;
        int health = 100;
        boolean alive = true;
    }

    public static boolean overlaps(Entity a, Entity b) {
        return a.x < b.x + b.w && a.x + a.w > b.x &&
               a.y < b.y + b.h && a.y + a.h > b.y;
    }

    public static void main(String[] args) {
        Entity player = new Entity();
        Entity enemy = new Entity();
        player.x = 100; player.y = 100;
        enemy.x = 110;  enemy.y = 110;

        if (overlaps(player, enemy)) {
            player.health -= {{damage}};
            enemy.alive = false;
        }
    }
}`},
  {id:'java-score',cat:'Score',lang:'java',title:'Java Score Counter',desc:'Track and add to a score in Java',
   params:[{key:'step',label:'Points per pickup',type:'number',def:10,min:1,max:100,step:1}],
   code:`public class Score {
    private int score = 0;

    public void addPickup() {
        score += {{step}};
    }

    public int get() { return score; }
}`},
  {id:'java-save',cat:'Saving',lang:'java',title:'Java Save to File',desc:'Write and read a save file in Java',
   params:[{key:'fileName',label:'File name',type:'text',def:'savegame.txt'}],
   code:`import java.io.IOException;
import java.nio.file.*;

public class SaveGame {
    static final Path FILE = Path.of("{{fileName}}");

    public static void save(String data) throws IOException {
        Files.writeString(FILE, data);
    }

    public static String load() throws IOException {
        if (!Files.exists(FILE)) return "";
        return Files.readString(FILE);
    }
}`},
  // ── C++ snippets ──
  {id:'cpp-move',cat:'Movement',lang:'cpp',title:'C++ Player Movement',desc:'Keyboard movement for a C++ game object',
   params:[{key:'speed',label:'Speed',type:'number',def:4,min:1,max:20,step:1}],
   code:`struct Player {
    float x = 100, y = 100;
    float speed = {{speed}}f;
};

void update(Player& p, bool up, bool down, bool left, bool right) {
    if (left)  p.x -= p.speed;
    if (right) p.x += p.speed;
    if (up)    p.y -= p.speed;
    if (down)  p.y += p.speed;
}`},
  {id:'cpp-collide',cat:'Collision',lang:'cpp',title:'C++ AABB Collision',desc:'Rectangle overlap check in C++',
   params:[{key:'damage',label:'Damage',type:'number',def:10,min:1,max:100,step:1}],
   code:`struct Box { float x, y, w, h; int health = 100; bool alive = true; };

bool overlaps(const Box& a, const Box& b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
}

int main() {
    Box player{100, 100, 32, 32};
    Box enemy{110, 110, 32, 32};

    if (overlaps(player, enemy)) {
        player.health -= {{damage}};
        enemy.alive = false;
    }
    return 0;
}`},
  {id:'cpp-score',cat:'Score',lang:'cpp',title:'C++ Score Counter',desc:'Track a score in C++',
   params:[{key:'step',label:'Points per pickup',type:'number',def:10,min:1,max:100,step:1}],
   code:`struct Score {
    int value = 0;

    void addPickup() {
        value += {{step}};
    }
};`},
  {id:'cpp-save',cat:'Saving',lang:'cpp',title:'C++ Save to File',desc:'Write and read a save file with fstream',
   params:[{key:'fileName',label:'File name',type:'text',def:'savegame.txt'}],
   code:`#include <fstream>
#include <string>
#include <iterator>

void saveGame(const std::string& data) {
    std::ofstream out("{{fileName}}");
    out << data;
}

std::string loadGame() {
    std::ifstream in("{{fileName}}");
    std::string data((std::istreambuf_iterator<char>(in)),
                      std::istreambuf_iterator<char>());
    return data;
}`},
  // ── GML (GameMaker) snippets ──
  {id:'gml-move',cat:'Movement',lang:'gml',title:'GML Player Movement',desc:'Top-down movement in GameMaker (Step event)',
   params:[{key:'speed',label:'Speed',type:'number',def:4,min:1,max:20,step:1}],
   code:`/// Step event
var _h = keyboard_check(vk_right) - keyboard_check(vk_left);
var _v = keyboard_check(vk_down) - keyboard_check(vk_up);

x += _h * {{speed}};
y += _v * {{speed}};`},
  {id:'gml-collide',cat:'Collision',lang:'gml',title:'GML Collision Check',desc:'Check and handle a collision in GameMaker',
   params:[{key:'damage',label:'Damage',type:'number',def:10,min:1,max:100,step:1}],
   code:`/// Create event
hp = 100;

/// Step event
if (place_meeting(x, y, obj_Enemy)) {
    hp -= {{damage}};
    if (hp <= 0) instance_destroy();
}`},
  {id:'gml-score',cat:'Score',lang:'gml',title:'GML Score and Draw',desc:'Add to the score and draw it',
   params:[{key:'step',label:'Points per pickup',type:'number',def:10,min:1,max:100,step:1}],
   code:`/// Collision with obj_Coin
score += {{step}};
instance_destroy();

/// Draw GUI event
draw_text(16, 16, "Score: " + string(score));`},
  {id:'gml-save',cat:'Saving',lang:'gml',title:'GML Save/Load',desc:'Save and load game data in GameMaker',
   params:[{key:'fileName',label:'File name',type:'text',def:'save.dat'}],
   code:`/// Save
var _data = { score: score, room: room_get_name(room) };
var _f = file_text_open_write("{{fileName}}");
file_text_write_string(_f, json_stringify(_data));
file_text_close(_f);

/// Load
if (file_exists("{{fileName}}")) {
    var _f = file_text_open_read("{{fileName}}");
    var _data = json_parse(file_text_read_string(_f));
    file_text_close(_f);
    score = _data.score;
    var _room = asset_get_index(_data.room);
    if (_room >= 0) room_goto(_room);
}`},
  // ── Defold (Lua) snippets ──
  {id:'defold-move',cat:'Movement',lang:'defold',title:'Defold Player Movement',desc:'Move a game object with the arrow keys',
   params:[{key:'speed',label:'Speed',type:'number',def:200,min:10,max:1000,step:10}],
   code:`-- player.script
function init(self)
    self.dir = vmath.vector3()
end

function on_input(self, action_id, action)
    if action_id == hash("left") then
        self.dir.x = action.pressed and -1 or (action.released and 0 or self.dir.x)
    elseif action_id == hash("right") then
        self.dir.x = action.pressed and 1 or (action.released and 0 or self.dir.x)
    elseif action_id == hash("up") then
        self.dir.y = action.pressed and 1 or (action.released and 0 or self.dir.y)
    elseif action_id == hash("down") then
        self.dir.y = action.pressed and -1 or (action.released and 0 or self.dir.y)
    end
end

function update(self, dt)
    local pos = go.get_position()
    pos = pos + self.dir * {{speed}} * dt
    go.set_position(pos)
end`},
  {id:'defold-collide',cat:'Collision',lang:'defold',title:'Defold Collision Message',desc:'React to a collision message',
   params:[{key:'damage',label:'Damage',type:'number',def:10,min:1,max:100,step:1}],
   code:`function init(self)
    self.health = 100
end

function on_message(self, message_id, message, sender)
    if message_id == hash("collision_response") then
        self.health = self.health - {{damage}}
        if self.health <= 0 then
            go.delete()
        end
    end
end`},
  {id:'defold-score',cat:'Score',lang:'defold',title:'Defold Score Label',desc:'Update a GUI score label',
   params:[{key:'step',label:'Points per pickup',type:'number',def:10,min:1,max:100,step:1}],
   code:`function init(self)
    self.score = 0
    msg.post(".", "acquire_input_focus")
end

function on_message(self, message_id, message, sender)
    if message_id == hash("pickup") then
        self.score = self.score + {{step}}
        label.set_text("#score", "Score: " .. self.score)
    end
end`},
  {id:'defold-save',cat:'Saving',lang:'defold',title:'Defold Save/Load',desc:'Save and load data with sys.save',
   params:[{key:'fileName',label:'File name',type:'text',def:'savegame'}],
   code:`function save_game(data)
    sys.save("{{fileName}}", data)
end

function load_game()
    local ok, data = pcall(sys.load, "{{fileName}}")
    if ok and data then
        return data
    end
    return {}
end`},
  // ── Godot 4 C# snippets ──
  {id:'godotcs-move',cat:'Movement',lang:'godotcs',title:'Godot 4 C# Movement',desc:'CharacterBody2D movement in C#',
   params:[{key:'speed',label:'Speed',type:'number',def:300,min:50,max:1000,step:10},{key:'jump',label:'Jump velocity',type:'number',def:-400}],
   code:`using Godot;

public partial class Player : CharacterBody2D {
    [Export] public float Speed = {{speed}}f;
    [Export] public float JumpVelocity = {{jump}}f;
    public float Gravity = ProjectSettings.GetSetting("physics/2d/default_gravity").AsSingle();

    public override void _PhysicsProcess(double delta) {
        Vector2 velocity = Velocity;
        if (!IsOnFloor())
            velocity.Y += Gravity * (float)delta;
        if (Input.IsActionJustPressed("ui_accept") && IsOnFloor())
            velocity.Y = JumpVelocity;
        float direction = Input.GetAxis("ui_left", "ui_right");
        velocity.X = direction * Speed;
        Velocity = velocity;
        MoveAndSlide();
    }
}`},
  {id:'godotcs-collide',cat:'Collision',lang:'godotcs',title:'Godot 4 C# Area Collision',desc:'Area2D body entered in C#',
   params:[{key:'group',label:'Player group',type:'text',def:'player'},{key:'damage',label:'Damage',type:'number',def:10,min:1,max:100,step:1}],
   code:`using Godot;

public partial class Hazard : Area2D {
    public override void _Ready() {
        BodyEntered += OnBodyEntered;
    }

    private void OnBodyEntered(Node2D body) {
        if (body.IsInGroup("{{group}}")) {
            body.Call("take_damage", {{damage}});
            QueueFree();
        }
    }
}`},
  {id:'godotcs-score',cat:'Score',lang:'godotcs',title:'Godot 4 C# Score',desc:'Update a score label in C#',
   params:[{key:'prefix',label:'Label prefix',type:'text',def:'Score: '}],
   code:`using Godot;

public partial class Score : CanvasLayer {
    private Label _label;
    private int _score = 0;

    public override void _Ready() {
        _label = GetNode<Label>("Label");
        UpdateLabel();
    }

    public void AddScore(int points) {
        _score += points;
        UpdateLabel();
    }

    private void UpdateLabel() => _label.Text = "{{prefix}}" + _score;
}`},
  {id:'godotcs-save',cat:'Saving',lang:'godotcs',title:'Godot 4 C# Save/Load',desc:'Save JSON to user:// in C#',
   params:[{key:'path',label:'Save path',type:'text',def:'user://savegame.json'}],
   code:`using Godot;
using System.Collections.Generic;

public static class SaveGame {
    private const string Path = "{{path}}";

    public static void Save(Dictionary<string, Variant> data) {
        using var file = FileAccess.Open(Path, FileAccess.ModeFlags.Write);
        file.StoreString(Json.Stringify(data));
    }

    public static Variant Load() {
        if (!FileAccess.FileExists(Path)) return default;
        using var file = FileAccess.Open(Path, FileAccess.ModeFlags.Read);
        return Json.ParseString(file.GetAsText());
    }
}`},
  {id:'phaser-move',cat:'Movement',lang:'phaser',title:'Phaser 3 Player Movement',desc:'Arcade physics sprite moved with the arrow keys',
   code:`class PlayScene extends Phaser.Scene {
  create() {
    this.player = this.physics.add.sprite(100, 100, 'player');
    this.cursors = this.input.keyboard.createCursorKeys();
  }
  update() {
    const speed = 200;
    this.player.setVelocity(0);
    if (this.cursors.left.isDown)  this.player.setVelocityX(-speed);
    else if (this.cursors.right.isDown) this.player.setVelocityX(speed);
    if (this.cursors.up.isDown)    this.player.setVelocityY(-speed);
    else if (this.cursors.down.isDown)  this.player.setVelocityY(speed);
  }
}`},
  {id:'phaser-collide',cat:'Collision',lang:'phaser',title:'Phaser 3 Overlap',desc:'Detect the player touching a coin and collect it',
   code:`class PlayScene extends Phaser.Scene {
  create() {
    this.player = this.physics.add.sprite(100, 100, 'player');
    this.coins = this.physics.add.group();
    const coin = this.coins.create(300, 200, 'coin');
    this.physics.add.overlap(this.player, coin, () => {
      coin.destroy();
      this.score = (this.score || 0) + 10;
    });
  }
}`},
  {id:'phaser-score',cat:'Score',lang:'phaser',title:'Phaser 3 Score Text',desc:'Draw a live score and update it',
   code:`class PlayScene extends Phaser.Scene {
  create() {
    this.score = 0;
    this.scoreText = this.add.text(12, 12, 'Score: 0', { fontSize: '18px', color: '#ffffff' });
  }
  addPoints(n) {
    this.score += n;
    this.scoreText.setText('Score: ' + this.score);
  }
}`},
  {id:'phaser-save',cat:'Saving',lang:'phaser',title:'Phaser 3 Save/Load',desc:'Save and load progress with localStorage',
   code:`function saveGame(state) {
  localStorage.setItem('myGameSave', JSON.stringify(state));
}
function loadGame() {
  try { return JSON.parse(localStorage.getItem('myGameSave')); }
  catch (e) { return null; }
}`},
  {id:'maker-move',cat:'Movement',lang:'maker',title:'Game Maker Sprint',desc:'Speed the player up once the score passes 100',
   code:`// Paste straight into the Arcade Game Maker Code tab.
function onUpdate(scene) {
  if (scene.score > 100) liveConfig.speed = 400;
  else liveConfig.speed = 260;
}`},
  {id:'maker-collide',cat:'Collision',lang:'maker',title:'Game Maker Collect',desc:'Collect an object when the player touches it',
   code:`// Paste straight into the Arcade Game Maker Code tab.
function onCreate(scene) {
  const player = scene.player || scene.actor;
  if (!player) return;
  const pickup = scene.physics.add.image(320, 200, 'block');
  scene.physics.add.overlap(player, pickup, () => {
    pickup.destroy();
    showToast('Collected!');
  });
}`},
  {id:'maker-score',cat:'Score',lang:'maker',title:'Game Maker Combo',desc:'Show a combo message every 500 points',
   code:`// Paste straight into the Arcade Game Maker Code tab.
function onUpdate(scene) {
  const step = Math.floor((scene.score || 0) / 500);
  if (step > 0 && step !== scene._comboStep) {
    scene._comboStep = step;
    showToast('Combo x' + step + '!');
  }
}`},
  {id:'maker-save',cat:'Saving',lang:'maker',title:'Game Maker Best Score',desc:'Remember the best score on this device',
   code:`// Paste straight into the Arcade Game Maker Code tab.
function onUpdate(scene) {
  const best = Number(localStorage.getItem('jv_custom_best') || 0);
  if ((scene.score || 0) > best) localStorage.setItem('jv_custom_best', scene.score);
}`},
];

  var api = { snippets: snippets };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root = root || (typeof self !== 'undefined' ? self : this);
  root.CSG_BASE_SNIPPETS = snippets;
})(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : this));
