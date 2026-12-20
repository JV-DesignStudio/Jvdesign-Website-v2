/* godot-companions.js (A3926)
 * Zero-install Godot 4 browser companions shared by every active Godot episode.
 * Mounts into any [data-gcomp-episode] element injected by
 * scripts/apply-godot-companions.js. Vanilla JS, no network, no dependencies.
 *
 * Three companions:
 *  1. My First Godot Game Canvas - build the node tree and draw it live.
 *  2. GDScript Check-Your-Code - parse indentation, declarations and signal bindings.
 *  3. Broken-Console Error Fixer - diagnose real Godot debugger output.
 */
(function () {
  'use strict';

  var STORE_PREFIX = 'jvds_gcomp_';

  function fixerPack(node, fn, prop, signal) {
    return [
      {
        id: 'null',
        log: "ERROR: Invalid access to property or key '" + prop + "' on a base object of type 'null instance'.\n   at: _process (res://scripts/" + node.toLowerCase() + ".gd:12)",
        question: 'Godot says the object is a null instance. What is the fix?',
        options: [
          'Delete the variable and hope it works.',
          'Get the node first, for example with @onready var target = $' + node + ', so it is not null when used.',
          'Change the value into a string.'
        ],
        answer: 1,
        why: 'A null instance means no node is attached yet. @onready or get_node() gives the variable a real node before the line runs.'
      },
      {
        id: 'call',
        log: "ERROR: Invalid call. Nonexistent function '" + fn + "' in base '" + node + "'.\n   at: _physics_process (res://scripts/" + node.toLowerCase() + ".gd:20)",
        question: 'The script calls a function that Godot cannot find. What do you change?',
        options: [
          'Fix the spelling or add the missing func ' + fn + '() to the script.',
          'Turn the whole project off and on again.',
          'Rename the scene file.'
        ],
        answer: 0,
        why: 'Godot only knows functions that exist in that script or its parent class. A typo or a missing func causes this exact error.'
      },
      {
        id: 'set',
        log: "ERROR: Invalid set index '" + prop + "' (on base: 'Nil') with value of type 'int'.\n   at: _ready (res://scripts/" + node.toLowerCase() + ".gd:6)",
        question: 'Setting ' + prop + ' failed on Nil. Which line belongs at the top of the script?',
        options: [
          'var ' + prop + ' = 0',
          'delete ' + prop,
          'func ' + prop + '()'
        ],
        answer: 0,
        why: 'The variable was never created, so the base is Nil. Declaring var ' + prop + ' = 0 creates it before _ready runs.'
      },
      {
        id: 'signal',
        log: "ERROR: Cannot connect to signal '" + signal + "': the signal does not exist on the given node.\n   at: _ready (res://scripts/" + node.toLowerCase() + ".gd:8)",
        question: 'The signal binding fails. Pick the correct connection line.',
        options: [
          node + '.' + signal + '.connect(_on_' + signal + ')',
          'connect(' + node + ', ' + signal + ')',
          'signal ' + node + '.' + signal
        ],
        answer: 0,
        why: 'In Godot 4 every signal is an object: node.signal_name.connect(callable). The callable is a function in the same script.'
      }
    ];
  }

  var PACKS = {
    space: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Player', type: 'CharacterBody2D', script: 'player.gd' },
        { name: 'Bullet', type: 'Area2D', script: 'bullet.gd' },
        { name: 'Invader', type: 'Area2D', script: 'invader.gd' },
        { name: 'ShotTimer', type: 'Timer', script: '' }
      ] },
      checker: [
        { prompt: 'Declare a speed variable for the player.', starter: 'extends CharacterBody2D\n\n', need: [{ re: '\\bvar\\s+speed\\b', label: 'declare speed with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Write _ready() and connect a signal from a child node.', starter: 'extends CharacterBody2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Player', 'shoot', 'speed', 'timeout')
    },
    platformer: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Player', type: 'CharacterBody2D', script: 'player.gd' },
        { name: 'Coin', type: 'Area2D', script: 'coin.gd' },
        { name: 'Enemy', type: 'CharacterBody2D', script: 'enemy.gd' },
        { name: 'Goal', type: 'Area2D', script: '' }
      ] },
      checker: [
        { prompt: 'Declare the jump strength as a number.', starter: 'extends CharacterBody2D\n\n', need: [{ re: '\\bvar\\s+jump_force\\b', label: 'declare jump_force with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Use an @onready node reference and connect its signal in _ready().', starter: 'extends CharacterBody2D\n\n@onready var sprite = $Sprite2D\n\nfunc _ready():\n\t', need: [{ re: '@onready|get_node\\s*\\(', label: 'a node reference with @onready or get_node()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Player', 'jump', 'velocity', 'body_entered')
    },
    barrel: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Hero', type: 'CharacterBody2D', script: 'hero.gd' },
        { name: 'Barrel', type: 'Area2D', script: 'barrel.gd' },
        { name: 'Girders', type: 'StaticBody2D', script: '' },
        { name: 'WinZone', type: 'Area2D', script: 'win_zone.gd' }
      ] },
      checker: [
        { prompt: 'Declare the climb speed as a number.', starter: 'extends CharacterBody2D\n\n', need: [{ re: '\\bvar\\s+climb_speed\\b', label: 'declare climb_speed with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Write _ready() and connect the WinZone signal.', starter: 'extends CharacterBody2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Hero', 'climb', 'climb_speed', 'body_entered')
    },
    racer: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Car', type: 'CharacterBody2D', script: 'car.gd' },
        { name: 'Track', type: 'StaticBody2D', script: 'track.gd' },
        { name: 'Checkpoint', type: 'Area2D', script: 'checkpoint.gd' },
        { name: 'FinishLine', type: 'Area2D', script: '' }
      ] },
      checker: [
        { prompt: 'Declare the engine power as a number.', starter: 'extends CharacterBody2D\n\n', need: [{ re: '\\bvar\\s+engine_power\\b', label: 'declare engine_power with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect the checkpoint signal in _ready().', starter: 'extends CharacterBody2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Car', 'accelerate', 'engine_power', 'body_entered')
    },
    shooter: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Player', type: 'CharacterBody2D', script: 'player.gd' },
        { name: 'Bullet', type: 'Area2D', script: 'bullet.gd' },
        { name: 'Enemy', type: 'CharacterBody2D', script: 'enemy.gd' },
        { name: 'Main', type: 'Node2D', script: 'main.gd' }
      ] },
      checker: [
        { prompt: 'Declare the fire rate as a number.', starter: 'extends CharacterBody2D\n\n', need: [{ re: '\\bvar\\s+fire_rate\\b', label: 'declare fire_rate with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect a child node signal inside _ready().', starter: 'extends CharacterBody2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Player', 'fire', 'fire_rate', 'body_entered')
    },
    survivor: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Fairy', type: 'CharacterBody2D', script: 'fairy.gd' },
        { name: 'Bug', type: 'CharacterBody2D', script: 'bug.gd' },
        { name: 'Sparkle', type: 'Area2D', script: 'sparkle.gd' },
        { name: 'Main', type: 'Node2D', script: 'main.gd' }
      ] },
      checker: [
        { prompt: 'Declare the move speed as a number.', starter: 'extends CharacterBody2D\n\n', need: [{ re: '\\bvar\\s+move_speed\\b', label: 'declare move_speed with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect the sparkle signal inside _ready().', starter: 'extends CharacterBody2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Fairy', 'cast_spell', 'move_speed', 'body_entered')
    },
    adventure: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Hero', type: 'CharacterBody2D', script: 'hero.gd' },
        { name: 'Slime', type: 'CharacterBody2D', script: 'slime.gd' },
        { name: 'Door', type: 'Area2D', script: 'door.gd' },
        { name: 'Key', type: 'Area2D', script: 'key.gd' }
      ] },
      checker: [
        { prompt: 'Declare the walk speed as a number.', starter: 'extends CharacterBody2D\n\n', need: [{ re: '\\bvar\\s+walk_speed\\b', label: 'declare walk_speed with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Write _ready() and connect the Key signal.', starter: 'extends CharacterBody2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Hero', 'swing_sword', 'walk_speed', 'body_entered')
    },
    gatekeeper: {
      canvas: { root: 'Node3D', nodes: [
        { name: 'Player', type: 'CharacterBody3D', script: 'player.gd' },
        { name: 'GateLever', type: 'Area3D', script: 'gate_lever.gd' },
        { name: 'Visitor', type: 'CharacterBody3D', script: 'visitor.gd' },
        { name: 'Thermometer', type: 'RayCast3D', script: 'thermometer.gd' }
      ] },
      checker: [
        { prompt: 'Declare the walk speed as a number.', starter: 'extends CharacterBody3D\n\n', need: [{ re: '\\bvar\\s+walk_speed\\b', label: 'declare walk_speed with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect the gate signal in _ready().', starter: 'extends CharacterBody3D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Player', 'scan_visitor', 'walk_speed', 'body_entered')
    },
    horror: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Viewer', type: 'Node2D', script: 'viewer.gd' },
        { name: 'Door', type: 'Area2D', script: 'door.gd' },
        { name: 'Camera', type: 'TextureButton', script: 'camera.gd' },
        { name: 'Animatronic', type: 'CharacterBody2D', script: 'animatronic.gd' }
      ] },
      checker: [
        { prompt: 'Declare the power drain as a number.', starter: 'extends Node2D\n\n', need: [{ re: '\\bvar\\s+power\\b', label: 'declare power with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect the door button signal in _ready().', starter: 'extends Node2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Viewer', 'close_door', 'power', 'pressed')
    },
    ui: {
      canvas: { root: 'Control', nodes: [
        { name: 'Biscuit', type: 'TextureButton', script: 'biscuit.gd' },
        { name: 'Score', type: 'Label', script: '' },
        { name: 'GoldButton', type: 'Button', script: 'gold_button.gd' },
        { name: 'TapperTimer', type: 'Timer', script: '' }
      ] },
      checker: [
        { prompt: 'Declare the biscuits counter as a number.', starter: 'extends Control\n\n', need: [{ re: '\\bvar\\s+biscuits\\b', label: 'declare biscuits with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect the button signal in _ready().', starter: 'extends Control\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Biscuit', 'tap', 'biscuits', 'pressed')
    },
    rally: {
      canvas: { root: 'Node3D', nodes: [
        { name: 'Car', type: 'VehicleBody3D', script: 'car.gd' },
        { name: 'Track', type: 'StaticBody3D', script: '' },
        { name: 'Checkpoint', type: 'Area3D', script: 'checkpoint.gd' },
        { name: 'Camera', type: 'Camera3D', script: 'camera.gd' }
      ] },
      checker: [
        { prompt: 'Declare the steering force as a number.', starter: 'extends VehicleBody3D\n\n', need: [{ re: '\\bvar\\s+steer_force\\b', label: 'declare steer_force with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect the checkpoint signal in _ready().', starter: 'extends VehicleBody3D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Car', 'brake', 'steer_force', 'body_entered')
    },
    gdscript: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Player', type: 'CharacterBody2D', script: 'player.gd' },
        { name: 'Coin', type: 'Area2D', script: 'coin.gd' },
        { name: 'HUD', type: 'CanvasLayer', script: 'hud.gd' },
        { name: 'GameTimer', type: 'Timer', script: '' }
      ] },
      checker: [
        { prompt: 'Declare a score variable and give it a number.', starter: 'extends Node2D\n\n', need: [{ re: '\\bvar\\s+score\\b', label: 'declare score with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Write _ready() and connect a signal from a node.', starter: 'extends Node2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Player', 'collect_coin', 'score', 'timeout')
    },
    traffic: {
      canvas: { root: 'Node2D', nodes: [
        { name: 'Car', type: 'CharacterBody2D', script: 'car.gd' },
        { name: 'Traffic', type: 'Area2D', script: 'traffic.gd' },
        { name: 'Road', type: 'Node2D', script: '' },
        { name: 'FinishTimer', type: 'Timer', script: '' }
      ] },
      checker: [
        { prompt: 'Declare the lane speed as a number.', starter: 'extends CharacterBody2D\n\n', need: [{ re: '\\bvar\\s+lane_speed\\b', label: 'declare lane_speed with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect the finish timer signal in _ready().', starter: 'extends CharacterBody2D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Car', 'change_lane', 'lane_speed', 'timeout')
    },
    stormcrest: {
      canvas: { root: 'Node3D', nodes: [
        { name: 'Player', type: 'CharacterBody3D', script: 'player.gd' },
        { name: 'Weapon', type: 'RayCast3D', script: 'weapon.gd' },
        { name: 'Rival', type: 'CharacterBody3D', script: 'rival.gd' },
        { name: 'Storm', type: 'Area3D', script: 'storm.gd' }
      ] },
      checker: [
        { prompt: 'Declare the move speed as a number.', starter: 'extends CharacterBody3D\n\n', need: [{ re: '\\bvar\\s+move_speed\\b', label: 'declare move_speed with var' }, { re: '=\\s*[0-9]', label: 'give it a number' }] },
        { prompt: 'Connect the storm signal in _ready().', starter: 'extends CharacterBody3D\n\nfunc _ready():\n\t', need: [{ re: 'func\\s+_ready\\s*\\(', label: 'func _ready()' }, { re: '\\.connect\\s*\\(', label: 'a .connect() signal binding' }] }
      ],
      fixer: fixerPack('Player', 'fire', 'move_speed', 'body_entered')
    }
  };

  var SLUG_PACK = {
    'space_invaders_tutorial': 'space',
    'jump-jump-mario-workshop': 'platformer',
    'barrel-blast-workshop': 'barrel',
    'godot-racing-workshop': 'racer',
    'godot-racing-workshop-2': 'racer',
    'nuclear-throne-guide': 'shooter',
    'fairy-survivors-guide': 'survivor',
    'pixel-quest-workshop': 'adventure',
    'godot-gatekeeper-3d-part1': 'gatekeeper',
    'godot-gatekeeper-3d-part2': 'gatekeeper',
    'night-watch-workshop': 'horror',
    'night-watch-part2-workshop': 'horror',
    'night-watch-part3-workshop': 'horror',
    'godot-autoclicker-workshop': 'ui',
    'godot-creator-brief': 'gdscript',
    'godot-gdscript-essentials': 'gdscript',
    'godot-rally-workshop': 'rally',
    'godot-world-workshop': 'platformer',
    'godot_tutorial': 'platformer',
    'traffic-dash-workshop': 'traffic',
    'stormcrest-royale-workshop': 'stormcrest'
  };

  var NODE_TYPES = ['Node2D', 'Node3D', 'Control', 'CharacterBody2D', 'CharacterBody3D', 'StaticBody2D', 'StaticBody3D', 'RigidBody2D', 'VehicleBody3D', 'Area2D', 'Area3D', 'Sprite2D', 'CollisionShape2D', 'CollisionShape3D', 'AnimatedSprite2D', 'Timer', 'Label', 'Button', 'TextureButton', 'CanvasLayer', 'Camera3D', 'RayCast3D', 'AudioStreamPlayer'];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function loadStore(key, fallback) {
    try {
      var raw = localStorage.getItem(STORE_PREFIX + key);
      if (!raw) return fallback;
      var data = JSON.parse(raw);
      return data && typeof data === 'object' ? data : fallback;
    } catch (e) { return fallback; }
  }

  function saveStore(key, value) {
    try { localStorage.setItem(STORE_PREFIX + key, JSON.stringify(value)); } catch (e) {}
  }

  /* ---------- Companion 1: My First Godot Game Canvas ---------- */
  function buildCanvas(panel, pack, slug, store) {
    var cfg = pack.canvas;
    var state = store.canvas && Array.isArray(store.canvas.nodes) ? store.canvas.nodes : null;
    if (!state) state = [{ name: 'Main', type: cfg.root, script: '', parent: -1 }];
    var selected = 0;
    var message = el('p', 'gcomp-msg');
    message.setAttribute('role', 'status');

    var wrap = el('div', 'gcomp-canvas-wrap');
    var builder = el('div', 'gcomp-canvas-builder');
    var tools = el('div', 'gcomp-canvas-tools');

    var typeLabel = el('label', 'gcomp-field', 'Node type');
    var typeSel = el('select', 'gcomp-select');
    typeSel.setAttribute('aria-label', 'Node type');
    NODE_TYPES.forEach(function (t) { var o = el('option', '', t); o.value = t; typeSel.appendChild(o); });
    typeLabel.appendChild(typeSel);

    var nameLabel = el('label', 'gcomp-field', 'Node name');
    var nameIn = el('input', 'gcomp-input');
    nameIn.type = 'text';
    nameIn.placeholder = 'Player';
    nameIn.setAttribute('aria-label', 'Node name');
    nameLabel.appendChild(nameIn);

    var scriptLabel = el('label', 'gcomp-field', 'Script (optional)');
    var scriptIn = el('input', 'gcomp-input');
    scriptIn.type = 'text';
    scriptIn.placeholder = 'player.gd';
    scriptIn.setAttribute('aria-label', 'Script file');
    scriptLabel.appendChild(scriptIn);

    var parentLabel = el('label', 'gcomp-field', 'Add under');
    var parentSel = el('select', 'gcomp-select');
    parentSel.setAttribute('aria-label', 'Parent node');
    parentLabel.appendChild(parentSel);

    var addBtn = el('button', 'gcomp-btn', 'Add node');
    addBtn.type = 'button';
    var checkBtn = el('button', 'gcomp-btn gcomp-btn--primary', 'Check my tree');
    checkBtn.type = 'button';
    var clearBtn = el('button', 'gcomp-btn', 'Clear extras');
    clearBtn.type = 'button';

    [typeLabel, nameLabel, scriptLabel, parentLabel].forEach(function (n) { tools.appendChild(n); });
    var actions = el('div', 'gcomp-actions');
    actions.appendChild(addBtn);
    actions.appendChild(checkBtn);
    actions.appendChild(clearBtn);
    tools.appendChild(actions);
    tools.appendChild(message);

    var treeBox = el('div', 'gcomp-tree');
    treeBox.setAttribute('role', 'group');
    treeBox.setAttribute('aria-label', 'Your node tree');
    var canvas = el('canvas', 'gcomp-canvas');
    canvas.width = 340;
    canvas.height = 200;
    canvas.setAttribute('aria-label', 'Visual preview of the node tree');
    var treeScroll = el('div', 'gcomp-tree-list');

    builder.appendChild(tools);
    builder.appendChild(canvas);
    treeBox.appendChild(treeScroll);
    wrap.appendChild(builder);
    wrap.appendChild(treeBox);
    panel.appendChild(wrap);

    function persist() { store.canvas = { nodes: state }; saveStore(slug, store); }

    function refreshParents() {
      parentSel.innerHTML = '';
      state.forEach(function (n, i) {
        var o = el('option', '', n.name || ('Node ' + (i + 1)));
        o.value = String(i);
        parentSel.appendChild(o);
      });
      if (parentSel.value === '' && state[0]) parentSel.value = '0';
    }

    function refreshTree() {
      treeScroll.innerHTML = '';
      state.forEach(function (n, i) {
        var row = el('div', 'gcomp-node' + (i === selected ? ' gcomp-node--sel' : ''));
        var depth = 0;
        var p = n.parent;
        while (p != null && p >= 0 && depth < 12 && state[p]) { depth++; p = state[p].parent; }
        row.style.marginLeft = (depth * 14) + 'px';
        var btn = el('button', 'gcomp-node-btn');
        btn.type = 'button';
        var label = el('span', 'gcomp-node-name', n.name || 'Node');
        var type = el('span', 'gcomp-node-type', n.type);
        var script = el('span', 'gcomp-node-script', n.script || 'no script');
        btn.appendChild(label); btn.appendChild(type); btn.appendChild(script);
        btn.setAttribute('aria-pressed', i === selected ? 'true' : 'false');
        btn.addEventListener('click', function () { selected = i; refreshTree(); });
        row.appendChild(btn);
        if (i > 0) {
          var rm = el('button', 'gcomp-x', 'Remove');
          rm.type = 'button';
          rm.setAttribute('aria-label', 'Remove ' + (n.name || 'node'));
          rm.addEventListener('click', function () {
            var kids = state.map(function (m, k) { return m.parent === i ? k : -1; }).filter(function (k) { return k >= 0; });
            kids.forEach(function (k) { state[k].parent = state[i].parent; });
            state.splice(i, 1);
            selected = Math.max(0, Math.min(selected, state.length - 1));
            persist(); refreshParents(); refreshTree(); draw();
          });
          row.appendChild(rm);
        }
        treeScroll.appendChild(row);
      });
      refreshParents();
    }

    function draw() {
      var dpr = window.devicePixelRatio || 1;
      var cssW = canvas.clientWidth || 340;
      var cssH = 200;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#0f1724';
      ctx.fillRect(0, 0, cssW, cssH);
      var depths = state.map(function (n) {
        var d = 0, p = n.parent;
        while (p != null && p >= 0 && d < 12 && state[p]) { d++; p = state[p].parent; }
        return d;
      });
      var cols = {};
      var maxDepth = 0;
      state.forEach(function (n, i) {
        var d = depths[i];
        maxDepth = Math.max(maxDepth, d);
        cols[d] = (cols[d] || 0) + 1;
      });
      var rowH = Math.max(22, Math.min(40, (cssH - 20) / Math.max(1, maxDepth + 1)));
      var pos = state.map(function (n, i) {
        var d = depths[i];
        var idx = 0;
        for (var k = 0; k < i; k++) if (depths[k] === d) idx++;
        var count = cols[d] || 1;
        var w = Math.max(60, Math.min(120, (cssW - 24) / Math.max(1, count) - 8));
        var x = 12 + (idx + 0.5) * ((cssW - 24) / Math.max(1, count)) - w / 2;
        var y = 12 + d * rowH;
        return { x: x, y: y, w: w, h: 20, depth: d };
      });
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#4dd9e0';
      state.forEach(function (n, i) {
        if (n.parent == null || n.parent < 0 || !pos[n.parent]) return;
        var a = pos[n.parent], b = pos[i];
        ctx.beginPath();
        ctx.moveTo(a.x + a.w / 2, a.y + a.h);
        ctx.lineTo(b.x + b.w / 2, b.y);
        ctx.stroke();
      });
      state.forEach(function (n, i) {
        var p = pos[i];
        ctx.fillStyle = i === selected ? '#2b4c5a' : '#1c2b3d';
        ctx.strokeStyle = i === selected ? '#ffd166' : '#4dd9e0';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(p.x, p.y, p.w, p.h, 5);
        else ctx.rect(p.x, p.y, p.w, p.h);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f5efe0';
        ctx.font = '600 10px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var text = n.name || n.type;
        if (text.length > 14) text = text.slice(0, 13) + '...';
        ctx.fillText(text, p.x + p.w / 2, p.y + p.h / 2);
      });
    }

    addBtn.addEventListener('click', function () {
      var nm = (nameIn.value || '').trim();
      if (!nm) { message.textContent = 'Give the node a name first.'; message.className = 'gcomp-msg gcomp-msg--warn'; return; }
      var parent = Number(parentSel.value);
      if (!isFinite(parent) || !state[parent]) parent = 0;
      state.push({ name: nm, type: typeSel.value, script: (scriptIn.value || '').trim(), parent: parent });
      nameIn.value = '';
      scriptIn.value = '';
      selected = state.length - 1;
      message.textContent = 'Added ' + nm + ' under ' + state[parent].name + '.';
      message.className = 'gcomp-msg';
      persist(); refreshParents(); refreshTree(); draw();
    });

    clearBtn.addEventListener('click', function () {
      state = [{ name: 'Main', type: cfg.root, script: '', parent: -1 }];
      selected = 0;
      message.textContent = 'Tree reset to the root node. Try again.';
      message.className = 'gcomp-msg';
      persist(); refreshParents(); refreshTree(); draw();
    });

    checkBtn.addEventListener('click', function () {
      var problems = [];
      if (!state[0] || state[0].type !== cfg.root) problems.push('The root node should be a ' + cfg.root + '.');
      var rootOk = state[0] && state[0].type === cfg.root;
      var pureRoots = state.filter(function (n, i) { return i > 0 && n.parent === 0; });
      cfg.nodes.forEach(function (want) {
        var match = pureRoots.filter(function (n) { return n.name === want.name && n.type === want.type; })[0] ||
          state.filter(function (n, i) { return i > 0 && n.name === want.name && n.type === want.type; })[0];
        if (!match) { problems.push('Add a ' + want.type + ' called ' + want.name + '.'); return; }
        if (want.script && match.script !== want.script) problems.push(want.name + ' needs the script ' + want.script + '.');
        if (match.parent !== 0) problems.push(want.name + ' should sit directly under ' + state[0].name + '.');
      });
      if (problems.length) {
        message.textContent = 'Not quite yet: ' + problems.join(' ');
        message.className = 'gcomp-msg gcomp-msg--warn';
      } else {
        message.textContent = 'Tree matches! ' + state[0].name + ' (' + cfg.root + ') now holds ' + cfg.nodes.map(function (n) { return n.name; }).join(', ') + '.';
        message.className = 'gcomp-msg gcomp-msg--ok';
      }
      if (rootOk) store.canvasPassed = !problems.length;
      saveStore(slug, store);
    });

    refreshParents();
    refreshTree();
    draw();
    window.addEventListener('resize', draw);

    var guide = el('p', 'gcomp-hint');
    guide.textContent = 'Target tree: ' + cfg.root + ' with ' + cfg.nodes.map(function (n) {
      return n.name + ' (' + n.type + (n.script ? ', ' + n.script : '') + ')';
    }).join(' · ');
    panel.insertBefore(guide, wrap);
  }

  /* ---------- Companion 2: GDScript Check-Your-Code ---------- */
  function parseGDScript(code) {
    var issues = [];
    var lines = String(code || '').replace(/\r\n?/g, '\n').split('\n');
    var unit = null;
    var nonEmpty = [];
    lines.forEach(function (raw, i) {
      var n = i + 1;
      if (!raw.trim() || /^\s*#/.test(raw)) return;
      nonEmpty.push({ n: n, raw: raw, indent: raw.match(/^[ \t]*/)[0], text: raw.trim() });
    });
    nonEmpty.forEach(function (row) {
      if (/\t/.test(row.indent) && / /.test(row.indent)) issues.push('Line ' + row.n + ': mixes tabs and spaces in the indent.');
      if (row.indent) {
        if (!unit) unit = /\t/.test(row.indent) ? '\t' : (row.indent.length >= 4 ? '    ' : '2sp');
        if (unit === '\t' && / /.test(row.indent)) issues.push('Line ' + row.n + ': use tabs only, like the rest of the file.');
        if (unit === '    ' && (row.indent.length % 4 !== 0)) issues.push('Line ' + row.n + ': indent by 4 spaces per level.');
        if (unit === '2sp' && (row.indent.length % 2 !== 0)) issues.push('Line ' + row.n + ': indent by 2 spaces per level.');
      }
    });
    for (var i = 0; i < nonEmpty.length - 1; i++) {
      if (/:\s*$/.test(nonEmpty[i].text) && !/^\s*#/.test(nonEmpty[i + 1].text)) {
        if (nonEmpty[i + 1].indent.length <= nonEmpty[i].indent.length) {
          issues.push('Line ' + nonEmpty[i + 1].n + ': this block needs indenting under line ' + (nonEmpty[i].n - 1) + '.');
        }
      }
    }
    return issues;
  }

  function buildChecker(panel, pack, slug, store) {
    var intro = el('p', 'gcomp-hint', 'Paste or type GDScript. The checker parses indentation, variable declarations and node signal bindings. Nothing leaves this page.');
    panel.appendChild(intro);
    var saved = store.checker || {};
    pack.checker.forEach(function (ch, ci) {
      var card = el('div', 'gcomp-challenge');
      var head = el('div', 'gcomp-challenge-head');
      var num = el('span', 'gcomp-pill', 'Challenge ' + (ci + 1));
      var title = el('strong', '', ch.prompt);
      head.appendChild(num); head.appendChild(title);
      var ta = el('textarea', 'gcomp-code');
      ta.setAttribute('aria-label', 'GDScript for challenge ' + (ci + 1));
      ta.spellcheck = false;
      ta.rows = 6;
      ta.value = typeof saved[ci] === 'string' && saved[ci].length ? saved[ci] : ch.starter;
      var actions = el('div', 'gcomp-actions');
      var checkBtn = el('button', 'gcomp-btn gcomp-btn--primary', 'Check my code');
      checkBtn.type = 'button';
      var resetBtn = el('button', 'gcomp-btn', 'Reset starter');
      resetBtn.type = 'button';
      actions.appendChild(checkBtn); actions.appendChild(resetBtn);
      var out = el('div', 'gcomp-feedback');
      out.setAttribute('role', 'status');
      card.appendChild(head);
      card.appendChild(ta);
      card.appendChild(actions);
      card.appendChild(out);
      panel.appendChild(card);

      ta.addEventListener('input', function () {
        saved[ci] = ta.value;
        store.checker = saved;
        saveStore(slug, store);
      });
      resetBtn.addEventListener('click', function () {
        ta.value = ch.starter;
        saved[ci] = ta.value;
        store.checker = saved;
        saveStore(slug, store);
        out.innerHTML = '';
      });
      checkBtn.addEventListener('click', function () {
        var code = ta.value;
        var issues = parseGDScript(code);
        if (!/\bextends\s+\w+/.test(code)) issues.push('Start the script with extends (for example extends CharacterBody2D).');
        ch.need.forEach(function (rule) {
          if (!new RegExp(rule.re).test(code)) issues.push('Missing: ' + rule.label + '.');
        });
        out.innerHTML = '';
        if (issues.length) {
          out.className = 'gcomp-feedback gcomp-feedback--warn';
          var ul = el('ul');
          issues.forEach(function (t) { ul.appendChild(el('li', '', t)); });
          out.appendChild(el('strong', '', 'Not yet. Fix these:'));
          out.appendChild(ul);
        } else {
          out.className = 'gcomp-feedback gcomp-feedback--ok';
          out.appendChild(el('strong', '', 'Pass!'));
          out.appendChild(el('span', '', ' Indentation, declaration and signal binding all check out.'));
          store.checkerPassed = store.checkerPassed || {};
          store.checkerPassed[ci] = true;
          saveStore(slug, store);
        }
      });
    });
  }

  /* ---------- Companion 3: Broken-Console Error Fixer ---------- */
  function buildFixer(panel, pack, slug, store) {
    var intro = el('p', 'gcomp-hint', 'Read the Godot debugger output, pick the fix that belongs in the script, then run it. Every card uses a real Godot 4 error message.');
    panel.appendChild(intro);
    var solved = store.fixer || {};
    var count = el('p', 'gcomp-msg');
    count.setAttribute('role', 'status');
    function updateCount() {
      var done = pack.fixer.filter(function (f) { return solved[f.id]; }).length;
      count.textContent = done + ' of ' + pack.fixer.length + ' console errors fixed.';
      count.className = 'gcomp-msg' + (done === pack.fixer.length ? ' gcomp-msg--ok' : '');
    }
    pack.fixer.forEach(function (f, fi) {
      var card = el('div', 'gcomp-challenge gcomp-error');
      var head = el('div', 'gcomp-challenge-head');
      head.appendChild(el('span', 'gcomp-pill gcomp-pill--error', 'Error ' + (fi + 1)));
      head.appendChild(el('strong', '', f.question));
      var pre = el('pre', 'gcomp-console');
      pre.textContent = f.log;
      pre.setAttribute('tabindex', '0');
      var fieldset = el('div', 'gcomp-options');
      fieldset.setAttribute('role', 'radiogroup');
      fieldset.setAttribute('aria-label', 'Fix for error ' + (fi + 1));
      var picked = -1;
      f.options.forEach(function (opt, oi) {
        var label = el('label', 'gcomp-option');
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = slug + '-fix-' + f.id;
        input.value = String(oi);
        input.addEventListener('change', function () { picked = oi; });
        label.appendChild(input);
        label.appendChild(el('span', '', opt));
        fieldset.appendChild(label);
      });
      var actions = el('div', 'gcomp-actions');
      var fixBtn = el('button', 'gcomp-btn gcomp-btn--primary', 'Run fix');
      fixBtn.type = 'button';
      actions.appendChild(fixBtn);
      var out = el('div', 'gcomp-feedback');
      out.setAttribute('role', 'status');
      if (solved[f.id]) {
        out.className = 'gcomp-feedback gcomp-feedback--ok';
        out.appendChild(el('strong', '', 'Fixed. '));
        out.appendChild(el('span', '', f.why));
      }
      fixBtn.addEventListener('click', function () {
        out.innerHTML = '';
        if (picked < 0) {
          out.className = 'gcomp-feedback gcomp-feedback--warn';
          out.appendChild(el('strong', '', 'Pick one fix first.'));
          return;
        }
        if (picked === f.answer) {
          solved[f.id] = true;
          store.fixer = solved;
          saveStore(slug, store);
          out.className = 'gcomp-feedback gcomp-feedback--ok';
          out.appendChild(el('strong', '', 'Fixed. '));
          out.appendChild(el('span', '', f.why));
          updateCount();
        } else {
          out.className = 'gcomp-feedback gcomp-feedback--warn';
          out.appendChild(el('strong', '', 'Not that one. '));
          out.appendChild(el('span', '', 'Read the error line again: it names the object and what failed. Try another option.'));
        }
      });
      card.appendChild(head);
      card.appendChild(pre);
      card.appendChild(fieldset);
      card.appendChild(actions);
      card.appendChild(out);
      panel.appendChild(card);
    });
    panel.appendChild(count);
    updateCount();
  }

  /* ---------- Mount ---------- */
  function mount(root) {
    if (root.getAttribute('data-gcomp-ready') === '1') return;
    var slug = root.getAttribute('data-gcomp-episode') || '';
    var pack = PACKS[SLUG_PACK[slug]] || PACKS.gdscript;
    var store = loadStore(slug, {});
    root.setAttribute('data-gcomp-ready', '1');

    var head = el('div', 'gcomp-head');
    var kicker = el('span', 'gcomp-kicker', 'Episode 1 · Browser companions');
    var title = el('h2', 'gcomp-title', 'Try it in your browser before you install');
    var sub = el('p', 'gcomp-sub', 'No install, no account. Build the node tree, check your GDScript and fix a broken console, then do the same in Godot 4.');
    head.appendChild(kicker); head.appendChild(title); head.appendChild(sub);
    root.appendChild(head);

    var tablist = el('div', 'gcomp-tabs');
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', 'Godot companions');
    var names = [
      { id: 'canvas', label: 'Node Canvas', icon: '🧩' },
      { id: 'checker', label: 'Check Your Code', icon: '📝' },
      { id: 'fixer', label: 'Error Fixer', icon: '🛠️' }
    ];
    var panels = {};
    names.forEach(function (t, i) {
      var btn = el('button', 'gcomp-tab' + (i === 0 ? ' gcomp-tab--on' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.id = slug + '-tab-' + t.id;
      btn.setAttribute('aria-controls', slug + '-panel-' + t.id);
      btn.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      btn.tabIndex = i === 0 ? 0 : -1;
      btn.textContent = t.icon + ' ' + t.label;
      tablist.appendChild(btn);
      var panel = el('div', 'gcomp-panel');
      panel.setAttribute('role', 'tabpanel');
      panel.id = slug + '-panel-' + t.id;
      panel.setAttribute('aria-labelledby', slug + '-tab-' + t.id);
      panel.setAttribute('data-gcomp-panel', t.id);
      if (i !== 0) panel.hidden = true;
      panels[t.id] = { btn: btn, panel: panel };
      btn.addEventListener('click', function () { select(t.id); });
      btn.addEventListener('keydown', function (ev) {
        var idx = names.findIndex(function (n) { return n.id === t.id; });
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          var next = names[(idx + (ev.key === 'ArrowRight' ? 1 : names.length - 1)) % names.length];
          select(next.id);
          panels[next.id].btn.focus();
        }
      });
    });
    function select(id) {
      names.forEach(function (t) {
        var p = panels[t.id];
        var on = t.id === id;
        p.btn.classList.toggle('gcomp-tab--on', on);
        p.btn.setAttribute('aria-selected', on ? 'true' : 'false');
        p.btn.tabIndex = on ? 0 : -1;
        p.panel.hidden = !on;
      });
      if (id === 'canvas') {
        var cv = root.querySelector('.gcomp-canvas');
        if (cv) window.dispatchEvent(new Event('resize'));
      }
    }
    root.appendChild(tablist);
    root.appendChild(panels.canvas.panel);
    root.appendChild(panels.checker.panel);
    root.appendChild(panels.fixer.panel);

    try {
      buildCanvas(panels.canvas.panel, pack, slug, store);
      buildChecker(panels.checker.panel, pack, slug, store);
      buildFixer(panels.fixer.panel, pack, slug, store);
    } catch (err) {
      var warn = el('p', 'gcomp-msg gcomp-msg--warn', 'Companion failed to load: ' + (err && err.message ? err.message : err));
      root.appendChild(warn);
    }
  }

  function boot() {
    var nodes = document.querySelectorAll('[data-gcomp-episode]');
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.JVDSGodotCompanions = { packs: PACKS, slugPack: SLUG_PACK, parseGDScript: parseGDScript, mount: mount };
})();
