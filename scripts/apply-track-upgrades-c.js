#!/usr/bin/env node
/* scripts/apply-track-upgrades-c.js (A3932)
 * Stamps the desktop track upgrades into the workshop pages:
 *   - Blender: Blender 4.x interface map on every My First 3D Model episode,
 *     the shortcut cheat sheet embedded in Episode 1, and the Export to Godot 4
 *     (.glb) capstone on Episode 7 and the series hub.
 *   - Unity: Godot 4 bridge notes on every Unity lesson, the browser Studio and
 *     the series hub, plus a curated professional C# track that marks the Pong,
 *     2D Platformer and Breakout lessons as optional 2D arcade warm-ups.
 *   - Unreal Engine 5: hardware compatibility notices and annotated Blueprint
 *     node-flow breakdowns on every starter, and a Blueprint-first policy with
 *     the C++ Top-Down Shooter clearly marked as an optional extension.
 *   - C++ and SFML: one 7-episode My First C++ Game path on every lesson, a
 *     streamlined CMake setup block, and the in-browser syntax warm-up.
 * It also refreshes content/engine-hubs.json so the generated engine hubs carry
 * the matching panels, sections and hardware facts.
 *
 * Every block is wrapped in markers, so the script is idempotent.
 * Run: node scripts/apply-track-upgrades-c.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');
const CSS_TAG = '<link rel="stylesheet" href="/assets/css/track-upgrades-c.css">';
const WARMUP_TAG = '<script defer src="/assets/js/cpp-syntax-warmup.js"></script>';

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureHeadCss(html) {
  if (html.includes('/assets/css/track-upgrades-c.css')) return html;
  const i = html.lastIndexOf('</head>');
  if (i < 0) return html;
  return html.slice(0, i) + CSS_TAG + '\n' + html.slice(i);
}

function ensureBodyScript(html, tag) {
  if (html.includes(tag)) return html;
  const i = html.toLowerCase().lastIndexOf('</body>');
  if (i < 0) return html;
  return html.slice(0, i) + tag + '\n' + html.slice(i);
}

function placeBlock(html, start, end, inner, insertIdx) {
  const s = html.indexOf(start);
  if (s >= 0) {
    const e = html.indexOf(end, s + start.length);
    if (e >= 0) {
      return html.slice(0, s + start.length) + '\n' + inner + '\n' + html.slice(e);
    }
  }
  if (insertIdx < 0) return html;
  const before = html.slice(0, insertIdx).replace(/\s+$/, '');
  const after = html.slice(insertIdx).replace(/^\s+/, '');
  return before + '\n\n' + start + '\n' + inner + '\n' + end + '\n\n' + after;
}

function idxBefore(html, needle) {
  return html.indexOf(needle);
}

function idxAfter(html, needle) {
  const i = html.indexOf(needle);
  return i < 0 ? -1 : i + needle.length;
}

/* ---------------- Blender ---------------- */

const BLENDER_EPISODES = [
  {
    slug: 'blender-cube-workshop',
    ep: 1,
    lesson: 'Hello 3D: Simple Cube Scene',
    focus: 'Add a cube with Shift+A, switch to Edit Mode with Tab and render your first picture with F12.',
    tip: 'Blender 4.x keeps the Object Mode dropdown at the top left of the 3D Viewport. Use Add > Mesh > Cube or Shift+A to start.'
  },
  {
    slug: 'blender-character-workshop',
    ep: 2,
    lesson: 'Character Basics',
    focus: 'Shape a low-poly character in Edit Mode using Extrude (E), Inset (I) and Bevel (Ctrl+B).',
    tip: 'Blender 4.x keeps the Edit Mode tools in the top left dropdown. Select a face or edge, then use the same shortcut from the lesson.'
  },
  {
    slug: 'blender-rigging-workshop',
    ep: 3,
    lesson: 'Rigging and Bones',
    focus: 'Add an Armature, parent the mesh with automatic weights and test the bones in Pose Mode.',
    tip: 'In Blender 4.x the Armature data tab is the green figure icon in Properties. Pose Mode is in the top left mode dropdown.'
  },
  {
    slug: 'blender-animation-workshop',
    ep: 4,
    lesson: 'Character Animation',
    focus: 'Set keyframes with I in the 3D Viewport and shape the walk cycle in the Dope Sheet and Graph Editor.',
    tip: 'Blender 4.x groups animation channels in the Dope Sheet and Graph Editor. Press I over the viewport to keyframe location, rotation or scale.'
  },
  {
    slug: 'blender-materials-workshop',
    ep: 5,
    lesson: 'Materials and Textures',
    focus: 'Build a Principled BSDF material in the Shader Editor and add colour, roughness and a texture.',
    tip: 'Blender 4.x renames several Principled BSDF inputs. Look for Base Color, Metallic, Roughness, Emission Color and Transmission Weight.'
  },
  {
    slug: 'blender-lighting-workshop',
    ep: 6,
    lesson: 'Lighting and Effects',
    focus: 'Set up three-point lighting, add an HDRI world and choose EEVEE or Cycles in Properties > Render.',
    tip: 'Blender 4.2 and newer use EEVEE Next as the real-time engine. Pick it or Cycles from the Render Engine menu in Properties > Render.'
  },
  {
    slug: 'blender-scene-workshop',
    ep: 7,
    lesson: 'Complete Scene',
    focus: 'Block the scene, dress it, light it and render a finished image with composition and colour.',
    tip: 'Blender 4.x output settings live in Properties > Output. Check the frame size and file format before you press F12.'
  }
];

function blender4xInner(meta) {
  return `<section class="tuc-section tuc-blender-4x" id="blender-4x" data-tuc="blender-4x" data-blender-version="4.x">
  <div class="tuc-inner">
    <p class="tuc-kicker">Blender 4.x interface check</p>
    <h2 class="tuc-title">Blender 4.x: what you see on screen</h2>
    <p class="tuc-intro">This interface map matches the Blender 4.x default Layout workspace. Captions name the editors and menus exactly as they appear in 4.x, so the lesson steps line up with your screen.</p>
    <div class="tuc-ui" role="img" aria-label="Blender 4.x default layout: top bar, toolbar, 3D Viewport, Outliner, Properties editor and Timeline">
      <div class="tuc-ui-top"><span>Blender 4.x</span><span>Layout workspace</span><span>Object Mode</span><span>File / Edit / Render / Window / Help</span></div>
      <div class="tuc-ui-main">
        <div class="tuc-ui-tools">
          <div class="tuc-ui-tool"><span class="tuc-ui-label">Toolbar</span><span class="tuc-ui-sub">Select Box, Cursor, Move, Rotate, Scale, Transform, Annotate, Measure, Add Cube</span></div>
          <div class="tuc-ui-tool"><span class="tuc-ui-label">Shortcut T</span><span class="tuc-ui-sub">Shows or hides the toolbar</span></div>
        </div>
        <div class="tuc-ui-view">
          <span class="tuc-ui-label">3D Viewport</span>
          <span class="tuc-ui-sub">Your model lives here. Shift+A opens Add. Tab toggles Edit Mode. Numpad 1, 3 and 7 snap to Front, Right and Top views.</span>
        </div>
        <div class="tuc-ui-side">
          <div class="tuc-ui-panel"><span class="tuc-ui-label">Outliner</span><span class="tuc-ui-sub">Top right in 4.x. Lists every object, light and camera in the scene.</span></div>
          <div class="tuc-ui-panel"><span class="tuc-ui-label">Properties editor</span><span class="tuc-ui-sub">Wrench tab = Modifiers. Material tab = Materials. Render tab = engine and quality.</span></div>
        </div>
      </div>
      <div class="tuc-ui-bottom"><span><strong>Timeline</strong> keyframes and playback</span><span><strong>Asset Browser</strong> available in 4.x</span></div>
    </div>
    <ul class="tuc-tips">
      <li><strong>Episode ${meta.ep} focus:</strong> ${esc(meta.focus)}</li>
      <li><strong>Blender 4.x tip:</strong> ${esc(meta.tip)}</li>
      <li><strong>Menus look different?</strong> Open Help &gt; About Blender and check it says 4.x. If you are on an older version, update from blender.org before you follow the shortcut steps.</li>
    </ul>
    <p class="tuc-links"><a href="my-first-3d-model.html">My First 3D Model hub</a><a href="blender-cheatsheet.html">Full shortcut cheat sheet</a><a href="engine-blender.html">All Blender workshops</a></p>
  </div>
</section>`;
}

const BLENDER_SHORTCUTS = [
  ['G', 'Grab and move the selected object'],
  ['R', 'Rotate the selected object'],
  ['S', 'Scale the selected object'],
  ['G then X / Y / Z', 'Move along one axis only'],
  ['Tab', 'Switch between Object Mode and Edit Mode'],
  ['Shift+A', 'Open the Add menu'],
  ['E', 'Extrude a face or edge'],
  ['I', 'Inset faces'],
  ['Ctrl+B', 'Bevel the selected edge'],
  ['Ctrl+R', 'Loop Cut a mesh'],
  ['F3', 'Search for any command'],
  ['Numpad 1 / 3 / 7', 'Front, Right and Top views'],
  ['Numpad .', 'Frame the selected object'],
  ['F12', 'Render the current frame'],
  ['Ctrl+S', 'Save the Blender file'],
  ['Ctrl+Z', 'Undo the last change']
];

function blenderCheatsheetInner() {
  const keys = BLENDER_SHORTCUTS.map(([key, label]) =>
    `      <li class="tuc-key"><kbd>${esc(key)}</kbd><span>${esc(label)}</span></li>`
  ).join('\n');
  return `<section class="tuc-section tuc-cheatsheet" id="blender-shortcuts" data-tuc="blender-cheatsheet">
  <div class="tuc-inner">
    <p class="tuc-kicker">Shortcut cheat sheet, built into Episode 1</p>
    <h2 class="tuc-title">Keep the Blender 4.x shortcuts beside you</h2>
    <p class="tuc-intro">You do not need to memorise these. Keep this card open while you build Episode 1, try one shortcut at a time, then print the full cheat sheet for your desk.</p>
    <ul class="tuc-keys">
${keys}
    </ul>
    <p class="tuc-links"><a href="blender-cheatsheet.html">Open the full printable Blender Shortcuts guide</a><a href="#blender-4x">Back to the Blender 4.x interface map</a></p>
  </div>
</section>`;
}

function blenderGlbInner() {
  return `<section class="tuc-section tuc-glb-capstone" id="glb-capstone" data-tuc="blender-glb-capstone">
  <div class="tuc-inner">
    <p class="tuc-kicker">Capstone: My First 3D Model, Episode 7</p>
    <h2 class="tuc-title">Export your scene to Godot 4 as a .glb</h2>
    <p class="tuc-intro">Finish the track by sending your finished scene into Godot 4 as one glTF Binary (.glb) file. Keep it as a portfolio model, or drop it straight into a Godot scene and walk around it.</p>
    <ol class="tuc-steps">
      <li><strong>Clean the scene.</strong> Select the objects you want to keep, press Ctrl+A and choose Rotation &amp; Scale, then apply any modifiers you want baked into the mesh.</li>
      <li><strong>Open File &gt; Export &gt; glTF 2.0 (.glb/.gltf).</strong> In Blender 4.x this sits in the File menu.</li>
      <li><strong>Choose the right options.</strong> Set Format to glTF Binary (.glb), tick Include &gt; Selected Objects, tick Transform &gt; +Y Up and tick Geometry &gt; Apply Modifiers.</li>
      <li><strong>Name the file.</strong> Save it as <code>my-first-3d-model.glb</code> and click Export.</li>
      <li><strong>Import into Godot 4.</strong> Drag the .glb into the Godot FileSystem dock, then drag it from FileSystem into your scene. Godot imports the meshes, materials and animations.</li>
    </ol>
    <ul class="tuc-check">
      <li>The .glb opens in Godot 4 with no missing textures.</li>
      <li>Scale and rotation look right in both Blender and Godot.</li>
      <li>You can say which material or light you would change next.</li>
    </ul>
    <p class="tuc-links"><a href="engine-godot.html">Open the Godot 4 hub</a><a href="godot-world-workshop.html">Continue with Make Your First Game in Godot</a><a href="blender-cheatsheet.html">Shortcut cheat sheet</a></p>
  </div>
</section>`;
}

function blenderHubInner() {
  const episodes = BLENDER_EPISODES.map((meta) => {
    const title = meta.lesson.replace(/ & /g, ' &amp; ');
    return `      <li><a href="${esc(meta.slug)}.html"><span class="tuc-path-num">${meta.ep}</span><span class="tuc-path-text"><strong>Episode ${meta.ep}: ${esc(title)}</strong> ${esc(meta.focus)}</span></a></li>`;
  }).join('\n');
  return `<section class="tuc-section tuc-blender-hub" id="blender-track" data-tuc="blender-track">
  <div class="tuc-inner">
    <p class="tuc-kicker">Blender 4.x track</p>
    <h2 class="tuc-title">My First 3D Model, Episodes 1 to 7</h2>
    <p class="tuc-intro">The whole Blender track is one seven-episode series built for Blender 4.x. Episode 1 embeds the shortcut cheat sheet, every episode carries the 4.x interface map, and Episode 7 finishes with an Export to Godot 4 (.glb) capstone.</p>
    <ol class="tuc-path" aria-label="My First 3D Model episodes 1 to 7">
${episodes}
    </ol>
    <div class="tuc-cards">
      <div class="tuc-card"><h3>1. Blender 4.x interface map</h3><p>Every episode opens with the same labelled 4.x layout: 3D Viewport, Outliner, Properties editor and Timeline.</p></div>
      <div class="tuc-card"><h3>2. Shortcut cheat sheet</h3><p>Episode 1 now embeds the core shortcuts, with the full printable sheet one click away.</p></div>
      <div class="tuc-card"><h3>3. Export to Godot 4 (.glb)</h3><p>Episode 7 ends with a glTF Binary .glb export checklist and a ready link into Godot 4.</p></div>
    </div>
    <p class="tuc-links"><a href="blender-cube-workshop.html">Start Episode 1</a><a href="blender-cube-workshop.html#blender-shortcuts">See the embedded shortcut sheet</a><a href="blender-scene-workshop.html#glb-capstone">Jump to the .glb capstone</a><a href="engine-blender.html">All Blender workshops</a></p>
  </div>
</section>`;
}

/* ---------------- Unity ---------------- */

const UNITY_EPISODES = [
  'unity-pong-workshop',
  'unity-2d-platformer',
  'unity-breakout-workshop',
  'unity-top-down-shooter',
  'unity-3d-platformer',
  'unity-action-rpg-workshop',
  'unity-ui-workshop',
  'unity-multiplayer-workshop'
];

const UNITY_BRIDGE_ROWS = [
  ['Node and scene tree', 'GameObject and Hierarchy', 'Each GameObject is a node. The Hierarchy panel is the scene tree, and a Prefab is a saved PackedScene.'],
  ['signal', 'C# event or UnityEvent', 'Both let one object announce that something happened and another object listen for it.'],
  ['GDScript script', 'C# MonoBehaviour script', 'Attach the script to a GameObject. Start() replaces _ready(), Update() replaces _process(delta) and FixedUpdate() replaces _physics_process(delta).'],
  ['@export var speed := 5.0', '[SerializeField] float speed = 5f;', 'Both show a private value in the Inspector without making it public.'],
  ['CharacterBody2D or CharacterBody3D', 'Rigidbody2D, CharacterController or Rigidbody', 'Unity splits 2D physics bodies, 3D physics bodies and first-person controllers into separate components.'],
  ['@onready var sprite = $Sprite2D', 'GetComponent<SpriteRenderer>() in Awake or Start', 'Both fetch a child or component once so you do not search for it every frame.']
];

function unityBridgeInner() {
  const rows = UNITY_BRIDGE_ROWS.map(([godot, unity, note]) =>
    `      <div class="tuc-bridge-row" role="row">
        <span class="tuc-bridge-godot" role="cell"><span class="tuc-bridge-k">Godot 4</span>${esc(godot)}</span>
        <span class="tuc-bridge-unity" role="cell"><span class="tuc-bridge-k">Unity</span>${esc(unity)}</span>
        <span class="tuc-bridge-note" role="cell"><span class="tuc-bridge-k">Bridge note</span>${esc(note)}</span>
      </div>`
  ).join('\n');
  return `<section class="tuc-section tuc-unity-bridge" id="unity-godot-bridge" data-tuc="unity-bridge" aria-label="How this Unity lesson compares to Godot 4">
  <div class="tuc-inner">
    <p class="tuc-kicker">How this compares to Godot 4</p>
    <h2 class="tuc-title">Coming from Godot 4? Here is the Unity translation</h2>
    <p class="tuc-intro">Unity uses the same ideas as Godot with different names. Keep this table beside the lesson when a Unity word is new to you.</p>
    <div class="tuc-bridge" role="table" aria-label="Godot 4 and Unity term comparison">
      <div class="tuc-bridge-head" role="row"><span role="columnheader">Godot 4</span><span role="columnheader">Unity</span><span role="columnheader">What it means</span></div>
${rows}
    </div>
    <p class="tuc-note">Godot 4 is free, small and quick to install on a school computer. Unity is the professional C# track here: the ideas carry across, and Unity adds a much larger asset store and studio workflow.</p>
    <p class="tuc-links"><a href="engine-godot.html">Open the Godot 4 hub</a><a href="my-first-unity-game.html">My First Unity Game hub</a><a href="engine-unity.html">All Unity workshops</a></p>
  </div>
</section>`;
}

function unityTrackInner() {
  const core = [
    ['unity-top-down-shooter.html', 'Top-Down Shooter', 'C# core: input, instantiate, collisions and coroutines.'],
    ['unity-3d-platformer.html', '3D Platformer', 'CharacterController movement, follow camera and a 3D level.'],
    ['unity-action-rpg-workshop.html', 'Action RPG', 'Combat, enemy AI, health systems and world flow.'],
    ['unity-ui-workshop.html', 'UI and Menus', 'Pause screens, health bars and timeScale polish.'],
    ['unity-multiplayer-workshop.html', 'Multiplayer Basics', 'Netcode, ownership and syncing players.']
  ].map(([href, title, note], i) =>
    `        <li><a href="${href}"><span class="tuc-path-num">${i + 1}</span><span class="tuc-path-text"><strong>${esc(title)}</strong> ${esc(note)}</span></a></li>`
  ).join('\n');
  return `<section class="tuc-section tuc-unity-track" id="unity-csharp-track" data-tuc="unity-track">
  <div class="tuc-inner">
    <p class="tuc-kicker">The professional C# track</p>
    <h2 class="tuc-title">Start the C# track at Episode 4, skip the 2D arcade warm-ups</h2>
    <p class="tuc-intro">Episodes 1 to 3 (Pong, 2D Platformer and Breakout) are optional 2D arcade warm-ups. They overlap with the multi-engine Pong, Breakout and Platformer courses, so they are no longer required steps here. If you are new to Unity, use them once for C# basics. If you already built those arcade games, start at Episode 4 with the C# essentials list below.</p>
    <div class="tuc-cards">
      <div class="tuc-card">
        <h3>Core C# track (start at Episode 4)</h3>
        <ol class="tuc-path" aria-label="Unity professional C# track">
${core}
        </ol>
      </div>
      <div class="tuc-card">
        <h3>C# essentials from Episodes 1 to 3</h3>
        <ul class="tuc-check">
          <li>Variables, types and a first C# script on a GameObject.</li>
          <li>MonoBehaviour, Start() and Update() in the game loop.</li>
          <li>Rigidbody2D, colliders and input for a 2D character.</li>
          <li>Prefabs, Instantiate() and a simple score.</li>
        </ul>
        <p class="tuc-note">Optional warm-ups: <a href="unity-pong-workshop.html">Pong</a>, <a href="unity-2d-platformer.html">2D Platformer</a> and <a href="unity-breakout-workshop.html">Breakout</a>. The other multi-engine courses cover the same arcade builds in Godot, GDevelop, JavaScript and more.</p>
      </div>
      <div class="tuc-card">
        <h3>Unity or Godot 4?</h3>
        <p>Godot 4 is the light, free first engine for a school computer. Unity is the professional C# step for industry tools and a bigger asset store. The bridge table below translates the words you already know.</p>
        <p class="tuc-links"><a href="#unity-godot-bridge">Read the Godot 4 bridge notes</a></p>
      </div>
    </div>
  </div>
</section>`;
}

/* ---------------- Unreal ---------------- */

const UNREAL_FLOWS = {
  'unreal-basics-workshop': {
    title: 'Read the first Blueprint graph before you build it',
    intro: 'Episode 1 wires a short chain. Follow the white execution wire from left to right, then read the note under each node.',
    nodes: [
      ['event', 'Event BeginPlay', 'Runs once when the game starts. It is the entry point for the graph.'],
      ['action', 'Print String', 'Draws a message on screen. It proves the graph ran.'],
      ['output', 'Hello Unreal on screen', 'The Text pin feeds the message. Press Play to see it.']
    ],
    footnote: 'White wires carry execution order. Coloured pins carry data. If nothing runs, check the white wire is connected from the event to the action.'
  },
  'unreal-blueprint-shooter': {
    title: 'Follow the shooter loop as a Blueprint node flow',
    intro: 'The shooter episode is all Blueprints. This chain shows the order the nodes fire when you press Play.',
    nodes: [
      ['event', 'Event Tick', 'Runs every frame and gives you Delta Seconds.'],
      ['action', 'Add Movement Input', 'Moves the character in the input direction, scaled by Delta Seconds.'],
      ['action', 'Spawn Actor from Class', 'Creates a bullet at the muzzle when the fire input starts.'],
      ['output', 'Update HUD', 'Copies health and score changes into the Widget Blueprint.']
    ],
    footnote: 'Multiply movement by Delta Seconds so the speed stays the same on fast and slow computers. No C++ is needed in this episode.'
  },
  'unreal-clicker-builder': {
    title: 'Trace one click through the Blueprint graph',
    intro: 'The clicker episode repeats one small node chain every time the player presses the button.',
    nodes: [
      ['event', 'On Clicked (Button)', 'Fires once each time the player presses the button.'],
      ['action', 'Add Coins', 'Adds the click value to the Coins variable.'],
      ['action', 'Set Text', 'Copies the Coins total into the score text block.'],
      ['output', 'Score updates on screen', 'The Text binding refreshes the label.']
    ],
    footnote: 'Keep the click value in a variable so you can upgrade it later without adding new nodes.'
  },
  'unreal-2d-platformer': {
    title: 'See how the platformer branches in Blueprints',
    intro: 'A platformer needs a branch on falling state. Read the two paths out of the red Branch node.',
    nodes: [
      ['event', 'Event Tick', 'Reads input and the current falling state each frame.'],
      ['branch', 'Is Falling?', 'Splits the flow into grounded and airborne paths.'],
      ['action', 'Set Velocity Z or Play Flipbook', 'Gives a jump impulse or swaps to the run animation.'],
      ['output', 'Character moves', 'The sprite and collider follow the new velocity.']
    ],
    footnote: 'Only one branch runs each frame: True for falling, False for grounded.'
  },
  'unreal-fighter-workshop': {
    title: 'Break the fighting combo into Blueprint nodes',
    intro: 'Each punch travels from the input event through the animation and a sphere trace to damage.',
    nodes: [
      ['event', 'Enhanced Input Action: Punch', 'Runs when the punch key is pressed.'],
      ['action', 'Play Montage', 'Plays the attack animation.'],
      ['action', 'Sphere Trace by Channel', 'Checks whether the fist overlaps the other fighter.'],
      ['output', 'Apply Damage', 'Takes health away when the trace hits.']
    ],
    footnote: 'The Sphere Trace is a question node: it returns True when the other fighter is inside the sphere.'
  },
  'unreal-zombie-survivor': {
    title: 'Map the zombie wave to the Blueprint node flow',
    intro: 'The zombie survivor episode spawns enemies, moves them and pays out score. Follow one zombie through the chain.',
    nodes: [
      ['event', 'Event BeginPlay', 'Sets up the first wave and the starting score.'],
      ['action', 'Spawn Actor from Class', 'Creates a zombie at a random spawn point.'],
      ['action', 'AI Move To', 'Walks the zombie toward the player.'],
      ['output', 'On Death: Add Score', 'Adds points when the zombie health reaches zero.']
    ],
    footnote: 'Keep the spawn point list in an array so you can add new doors and corners later.'
  },
  'unreal-top-down-shooter': {
    title: 'Connect the C++ extension back to the Blueprint graph',
    intro: 'This optional C++ page maps one to one onto Blueprint nodes. Read the Blueprint version of each step first, then see the same flow in the C++ files.',
    nodes: [
      ['event', 'Input Action Fire', 'Runs when the fire action is pressed.'],
      ['action', 'FireBullet (C++ function)', 'The Blueprint node calls the C++ function on TopDownCharacter.'],
      ['action', 'Line Trace and Spawn Bullet', 'Finds the aim point and spawns the bullet Actor.'],
      ['output', 'Update HUD', 'Copies health, ammo and score to the widget.']
    ],
    footnote: 'Optional extension only: finish the six Blueprint starters before you open this C++ page.'
  },
  'unreal-advanced-workshop': {
    title: 'See how the advanced systems avoid Event Tick',
    intro: 'Part of making a game feel smooth is replacing per-frame nodes with timers and components.',
    nodes: [
      ['event', 'Event BeginPlay', 'Starts timers and components once at the start.'],
      ['action', 'Set Timer by Event', 'Runs a repeated action on a steady interval.'],
      ['action', 'Rotating Movement or Timeline', 'Moves or rotates without Event Tick.'],
      ['output', 'Steady frame time', 'stat unit shows the Game thread time stays low.']
    ],
    footnote: 'Use timers for repeated actions and Event Tick only when something truly changes every frame.'
  },
  'unreal-multiplayer-workshop': {
    title: 'Split the multiplayer graph by authority',
    intro: 'The multiplayer episode branches on Has Authority so the server owns the real state and clients only mirror it.',
    nodes: [
      ['event', 'Event BeginPlay', 'Runs on the server and on every client.'],
      ['branch', 'Has Authority?', 'Only the server takes the authoritative path.'],
      ['action', 'Replicated Spawn or Set Replicated Health', 'Sends the change to every client.'],
      ['output', 'On Rep Health', 'Clients refresh the health UI when the value changes.']
    ],
    footnote: 'If a value changes on a client but not on the server, check the branch and the Replicate setting.'
  },
  'unreal-studio': {
    title: 'From Blueprint graph to live sketch in the browser',
    intro: 'The browser Studio follows the same node flow you will build in Unreal Engine 5, so you can practise the order before you install anything.',
    nodes: [
      ['event', 'Pick a game and graph', 'Choose a starter graph such as Shooter or Zombie Survivor.'],
      ['action', 'Edit the Blueprint nodes', 'Drag nodes in order and change the values in the Details panel.'],
      ['action', 'Press Play', 'The live sketch runs the same event, action and output chain.'],
      ['output', 'Export the recipe', 'Download the Blueprint recipe as a reference for the desktop engine.']
    ],
    footnote: 'The Studio works on school laptops and needs no install. Desktop Unreal Engine 5 has hardware requirements in the notice above.'
  }
};

function unrealHardwareInner() {
  return `<section class="tuc-section tuc-hardware" id="unreal-hardware" data-tuc="hardware" data-hardware-notice="true">
  <div class="tuc-inner">
    <p class="tuc-kicker">Hardware compatibility notice</p>
    <h2 class="tuc-title">Can your computer run Unreal Engine 5?</h2>
    <p class="tuc-intro">Unreal Engine 5 is a desktop app for a gaming or creator PC. Check these requirements before you download the Epic Games Launcher.</p>
    <div class="tuc-hw">
      <div class="tuc-hw-item"><strong>System</strong>Windows 10 or 11 (64-bit), macOS 13 or newer, or a modern Linux distribution.</div>
      <div class="tuc-hw-item"><strong>Memory</strong>8 GB RAM minimum. 16 GB or more is recommended once scenes get busy.</div>
      <div class="tuc-hw-item"><strong>Graphics</strong>A dedicated graphics card with Vulkan or DirectX 11 or 12. 4 GB of video memory is recommended.</div>
      <div class="tuc-hw-item"><strong>Storage</strong>About 30 GB of free disk space for Unreal Engine 5 and one starter project.</div>
    </div>
    <p class="tuc-note">First launch can spend 10 to 30 minutes compiling shaders. On a school Chromebook or a laptop with 8 GB of RAM or less, use <a href="unreal-studio.html">Unreal Studio in your browser</a> instead. It needs no install and follows the same Blueprint ideas.</p>
  </div>
</section>`;
}

function unrealBlueprintFirstInner() {
  return `<section class="tuc-section tuc-blueprint-first" id="blueprint-first" data-tuc="blueprint-first">
  <div class="tuc-inner">
    <p class="tuc-kicker">Blueprint-first starters</p>
    <h2 class="tuc-title">Every starter uses Blueprints only</h2>
    <p class="tuc-intro">Episodes 1 to 6 use no C++ at all. You place nodes, wire events and test in the Blueprint editor. C++ appears only in the optional extension after the Blueprint track, so your first build never depends on a compiler.</p>
    <ul class="tuc-check">
      <li>Starters use Blueprint graphs and Event Graphs only.</li>
      <li>No C++ classes, no compiler and no Visual Studio on the starter path.</li>
      <li>The optional C++ Top-Down Shooter sits after the six Blueprint builds.</li>
    </ul>
    <p class="tuc-links"><a href="unreal-basics-workshop.html">Start Episode 1: Blueprint Basics</a><a href="unreal-studio.html">Try Unreal Studio in the browser</a></p>
  </div>
</section>`;
}

function unrealOptionalCppInner() {
  return `<section class="tuc-section tuc-blueprint-first" id="cpp-optional-extension" data-tuc="cpp-optional">
  <div class="tuc-inner">
    <p class="tuc-kicker">Optional C++ extension</p>
    <h2 class="tuc-title">Finish the Blueprint track first</h2>
    <p class="tuc-intro">This page is the optional C++ extension to My First Unreal Game. It is not a starter. Complete the six Blueprint builds first (Basics, Blueprint Shooter, Clicker, 2D Platformer, Fighter and Zombie Survivor), then come here when you want to translate the same ideas into C++ classes.</p>
    <p class="tuc-links"><a href="my-first-unreal-game.html">Back to the Blueprint-first series</a><a href="unreal-studio.html">Keep building in the browser</a></p>
  </div>
</section>`;
}

function unrealFlowInner(slug) {
  const meta = UNREAL_FLOWS[slug];
  if (!meta) return '';
  const nodes = meta.nodes.map(([kind, label, note], i) => {
    const arrow = i < meta.nodes.length - 1 ? '\n    <span class="tuc-flow-arrow" aria-hidden="true">&rarr;</span>' : '';
    return `    <div class="tuc-flow-node tuc-flow-node--${kind}" role="listitem">
      <span class="tuc-flow-kind">${esc(kind === 'event' ? 'Event' : kind === 'branch' ? 'Branch' : kind === 'output' ? 'Output' : 'Action')}</span>
      <strong>${esc(label)}</strong>
      <span>${esc(note)}</span>
    </div>${arrow}`;
  }).join('\n');
  return `<section class="tuc-section tuc-blueprint-flow" id="blueprint-flow" data-tuc="blueprint-flow" aria-label="Annotated Blueprint node flow">
  <div class="tuc-inner">
    <p class="tuc-kicker">Annotated Blueprint node flow</p>
    <h2 class="tuc-title">${esc(meta.title)}</h2>
    <p class="tuc-intro">${esc(meta.intro)}</p>
    <div class="tuc-flow" role="list" aria-label="Blueprint node flow">
${nodes}
    </div>
    <p class="tuc-note">${esc(meta.footnote)}</p>
    <p class="tuc-links"><a href="my-first-unreal-game.html">My First Unreal Game hub</a><a href="unreal-studio.html">Try it in Unreal Studio</a><a href="engine-unreal.html">All Unreal workshops</a></p>
  </div>
</section>`;
}

/* ---------------- C++ ---------------- */

const CPP_EPISODES = [
  { slug: 'cpp-pong-workshop', ep: 1, title: 'Pong', skill: 'Window, game loop and input' },
  { slug: 'cpp-snake-workshop', ep: 2, title: 'Snake', skill: 'Grid, input and a growing tail' },
  { slug: 'cpp-breakout-workshop', ep: 3, title: 'Breakout', skill: 'Bricks, bouncing ball and score' },
  { slug: 'cpp-platformer-workshop', ep: 4, title: 'Platformer', skill: 'Gravity, jumps and a level' },
  { slug: 'cpp-platformer-part2-workshop', ep: 5, title: 'Platformer Part 2', skill: 'Enemies, levels and a full game' },
  { slug: 'cpp-tower-part1-workshop', ep: 6, title: 'Tower Defence Part 1', skill: 'Towers, paths and waves, steps 1 to 10' },
  { slug: 'cpp-tower-part2-workshop', ep: 7, title: 'Tower Defence Part 2', skill: 'Waves, upgrades and boss, steps 11 to 20' }
];

function cppPathList(currentSlug) {
  return CPP_EPISODES.map((meta) => {
    const current = meta.slug === currentSlug;
    return `      <li${current ? ' class="is-current"' : ''}><a href="${esc(meta.slug)}.html"${current ? ' aria-current="page"' : ''}><span class="tuc-path-num">${meta.ep}</span><span class="tuc-path-text"><strong>${esc(meta.title)}</strong> ${esc(meta.skill)}</span></a></li>`;
  }).join('\n');
}

function cppPathInner(slug) {
  const meta = CPP_EPISODES.find((ep) => ep.slug === slug) || CPP_EPISODES[0];
  return `<section class="tuc-section tuc-cpp-path" id="cpp-track" data-tuc="cpp-path" data-cpp-path="${esc(slug)}">
  <div class="tuc-inner">
    <p class="tuc-kicker">My First C++ Game: Episode ${meta.ep} of 7</p>
    <h2 class="tuc-title">Your C++ path, Episode 1 to 7</h2>
    <p class="tuc-intro">Every C++ workshop now sits in one series. Follow Episodes 1 to 7 in order, or jump back to a step you need. Build locally with two CMake commands: <code>cmake -S . -B build</code> then <code>cmake --build build</code>. On a school computer, warm up the syntax in the browser first.</p>
    <ol class="tuc-path" aria-label="My First C++ Game episodes 1 to 7">
${cppPathList(slug)}
    </ol>
    <p class="tuc-links"><a href="my-first-cpp-game.html">Open the My First C++ Game hub</a><a href="engine-cpp.html#setup">Compiler and CMake setup</a><a href="cpp-pong-workshop.html#cpp-syntax-warmup">In-browser syntax warm-up</a></p>
  </div>
</section>`;
}

function cppSetupInner() {
  return `<section class="tuc-section tuc-cpp-setup" id="cpp-setup-quick" data-tuc="cpp-setup">
  <div class="tuc-inner">
    <p class="tuc-kicker">Streamlined setup</p>
    <h2 class="tuc-title">Compiler and CMake setup in three short steps</h2>
    <ol class="tuc-steps">
      <li><strong>Warm up in the browser.</strong> Do the four syntax questions in the warm-up below in a free browser compiler such as Programiz. Nothing to install.</li>
      <li><strong>Install one compiler.</strong> Windows: MSYS2 with the MinGW UCRT64 GCC package, or Visual Studio Build Tools. macOS: Xcode Command Line Tools. Linux: build-essential.</li>
      <li><strong>Let CMake fetch SFML.</strong> Every reference project includes a CMakeLists.txt that uses FetchContent for SFML 2.6. Run <code>cmake -S . -B build</code> then <code>cmake --build build</code> in the project folder.</li>
    </ol>
    <p class="tuc-note">Stuck on SFML/Graphics.hpp? That means the project has not found SFML yet. Open the <a href="engine-cpp.html#setup">C++ setup hub</a> for the full list of browser compilers and the home install walkthrough.</p>
  </div>
</section>`;
}

function cppWarmupInner() {
  return `<section class="tuc-section tuc-warmup" id="cpp-syntax-warmup" data-tuc="cpp-warmup" data-cpp-warmup="true">
  <div class="tuc-inner">
    <p class="tuc-kicker">In-browser syntax warm-up</p>
    <h2 class="tuc-title">Four quick fixes before you compile</h2>
    <p class="tuc-intro">Read the snippet, pick the answer and check it. It runs offline on this page, so you can practise C++ syntax before you install a compiler.</p>
    <div class="tuc-wu">
      <p class="tuc-wu-progress" data-wu-progress>Question 1 of 4</p>
      <p class="tuc-wu-prompt" data-wu-prompt>Loading the first question...</p>
      <pre class="tuc-wu-code" data-wu-code></pre>
      <div class="tuc-wu-options" data-wu-options></div>
      <p class="tuc-wu-feedback" data-wu-feedback role="status" aria-live="polite"></p>
      <div class="tuc-wu-actions">
        <button type="button" class="tuc-wu-btn tuc-wu-btn--primary" data-wu-check>Check answer</button>
        <button type="button" class="tuc-wu-btn" data-wu-next hidden>Next question</button>
        <button type="button" class="tuc-wu-btn" data-wu-reset>Start again</button>
      </div>
    </div>
  </div>
</section>`;
}

function cppHubInner() {
  return `<section class="tuc-section tuc-cpp-hub" id="cpp-track-overview" data-tuc="cpp-hub">
  <div class="tuc-inner">
    <p class="tuc-kicker">One C++ series</p>
    <h2 class="tuc-title">My First C++ Game: Episodes 1 to 7 in one home</h2>
    <p class="tuc-intro">The former C++ World Workshop and the standalone Tower Defence builder are now part of this single series. Follow the seven episodes in order, starting with the browser syntax warm-up and the streamlined compiler and CMake setup.</p>
    <ol class="tuc-path" aria-label="My First C++ Game episodes 1 to 7">
${cppPathList('')}
    </ol>
    <div class="tuc-cards">
      <div class="tuc-card"><h3>1. In-browser warm-up</h3><p>Four syntax questions run offline in the page before you install a compiler. Try them on a school computer with no setup.</p></div>
      <div class="tuc-card"><h3>2. Streamlined CMake setup</h3><p>Install one compiler, then run two CMake commands. The reference CMakeLists.txt fetches SFML 2.6 for you.</p></div>
      <div class="tuc-card"><h3>3. Episodes 1 to 7</h3><p>Pong, Snake, Breakout, Platformer, Platformer Part 2 and one continuous 20-step Tower Defence in Episodes 6 and 7.</p></div>
    </div>
    <p class="tuc-links"><a href="cpp-pong-workshop.html">Start Episode 1</a><a href="cpp-pong-workshop.html#cpp-syntax-warmup">Try the syntax warm-up</a><a href="engine-cpp.html#setup">Compiler and CMake setup hub</a></p>
  </div>
</section>`;
}

/* ---------------- driver ---------------- */

function readPage(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

let changed = 0;
const stale = [];
const touched = [];

function commit(file, next, original) {
  if (next === original) return;
  touched.push(file);
  if (CHECK) { stale.push(file); return; }
  fs.writeFileSync(path.join(ROOT, file), next);
  changed++;
}

/* Blender episodes: 4.x interface map, embedded cheat sheet and .glb capstone */
for (const meta of BLENDER_EPISODES) {
  const file = 'workshops/' + meta.slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  const outcomeAt = idxBefore(html, '<!-- WS-OUTCOME:START -->');
  html = placeBlock(html, '<!-- WS-BLENDER-4X:START -->', '<!-- WS-BLENDER-4X:END -->',
    blender4xInner(meta), outcomeAt);
  if (meta.slug === 'blender-cube-workshop') {
    html = placeBlock(html, '<!-- WS-CHEATSHEET-EMBED:START -->', '<!-- WS-CHEATSHEET-EMBED:END -->',
      blenderCheatsheetInner(), idxAfter(html, '<!-- WS-BLENDER-4X:END -->'));
    html = html.replace(
      'Right-click in Blender 2.x, left-click in 3.x+. Check your version!',
      'Right-click selects in the default Blender 4.x keymap. Left-click selects in the older 2.7x keymap. Check your version in Help &gt; About Blender!'
    );
  }
  if (meta.slug === 'blender-scene-workshop') {
    html = placeBlock(html, '<!-- WS-GLB-CAPSTONE:START -->', '<!-- WS-GLB-CAPSTONE:END -->',
      blenderGlbInner(), idxAfter(html, '<!-- WS-BLENDER-4X:END -->'));
  }
  commit(file, html, original);
}

/* Blender series hub: the consolidated 7-episode Blender 4.x track */
{
  const file = 'workshops/my-first-3d-model.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-BLENDER-HUB:START -->', '<!-- WS-BLENDER-HUB:END -->',
    blenderHubInner(), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  commit(file, html, original);
}

/* Unity lessons and browser studio: Godot 4 bridge notes */
for (const slug of UNITY_EPISODES.concat(['unity-studio'])) {
  const file = 'workshops/' + slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-UNITY-BRIDGE:START -->', '<!-- WS-UNITY-BRIDGE:END -->',
    unityBridgeInner(), idxBefore(html, '<!-- WS-OUTCOME:START -->'));
  commit(file, html, original);
}

/* Unity series hub: curated C# track plus Godot 4 bridge notes */
{
  const file = 'workshops/my-first-unity-game.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-UNITY-TRACK:START -->', '<!-- WS-UNITY-TRACK:END -->',
    unityTrackInner(), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  html = placeBlock(html, '<!-- WS-UNITY-BRIDGE:START -->', '<!-- WS-UNITY-BRIDGE:END -->',
    unityBridgeInner(), idxAfter(html, '<!-- WS-UNITY-TRACK:END -->'));
  html = html.replace(
    'Start at Episode 1 to get Unity installed and learn C# basics, then work through the series in order, each one builds on the skills from the last.',
    'Episodes 1 to 3 are optional 2D arcade warm-ups that overlap with the multi-engine Pong, Breakout and Platformer courses. The professional C# track starts at Episode 4. Do the warm-ups once if you are new to Unity, or jump straight to Episode 4 if you already built those arcade games.'
  );
  commit(file, html, original);
}

/* Unreal workshops: hardware notice, Blueprint-first rule and node-flow breakdown */
for (const slug of Object.keys(UNREAL_FLOWS)) {
  if (slug === 'unreal-studio') continue;
  const file = 'workshops/' + slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  if (slug === 'unreal-top-down-shooter') {
    html = placeBlock(html, '<!-- WS-CPP-OPTIONAL:START -->', '<!-- WS-CPP-OPTIONAL:END -->',
      unrealOptionalCppInner(), idxBefore(html, '<!-- WS-OUTCOME:START -->'));
  }
  const outcomeAt = idxBefore(html, '<!-- WS-OUTCOME:START -->');
  html = placeBlock(html, '<!-- WS-HARDWARE:START -->', '<!-- WS-HARDWARE:END -->',
    unrealHardwareInner(), outcomeAt);
  html = placeBlock(html, '<!-- WS-BLUEPRINT-FLOW:START -->', '<!-- WS-BLUEPRINT-FLOW:END -->',
    unrealFlowInner(slug), idxAfter(html, '<!-- WS-HARDWARE:END -->'));
  commit(file, html, original);
}

/* Unreal browser studio: hardware notice, Blueprint-first rule and node flow */
{
  const file = 'workshops/unreal-studio.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-HARDWARE:START -->', '<!-- WS-HARDWARE:END -->',
    unrealHardwareInner(), idxBefore(html, '<!-- WS-OUTCOME:START -->'));
  html = placeBlock(html, '<!-- WS-BLUEPRINT-FIRST:START -->', '<!-- WS-BLUEPRINT-FIRST:END -->',
    unrealBlueprintFirstInner(), idxAfter(html, '<!-- WS-HARDWARE:END -->'));
  html = placeBlock(html, '<!-- WS-BLUEPRINT-FLOW:START -->', '<!-- WS-BLUEPRINT-FLOW:END -->',
    unrealFlowInner('unreal-studio'), idxAfter(html, '<!-- WS-BLUEPRINT-FIRST:END -->'));
  html = html.replace(
    /(<button class="us-game-btn" data-game="topdown">)[^<]*(<\/button>)/,
    '$1Top-Down Shooter$2'
  );
  commit(file, html, original);
}

/* Unreal series hub: Blueprint-first policy, hardware notice and copy fixes */
{
  const file = 'workshops/my-first-unreal-game.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-BLUEPRINT-FIRST:START -->', '<!-- WS-BLUEPRINT-FIRST:END -->',
    unrealBlueprintFirstInner(), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  html = placeBlock(html, '<!-- WS-HARDWARE:START -->', '<!-- WS-HARDWARE:END -->',
    unrealHardwareInner(), idxAfter(html, '<!-- WS-BLUEPRINT-FIRST:END -->'));
  html = html.split('Build 9 real Unreal Engine 5 games from scratch, starting with pure Blueprints and working up to C++ and multiplayer.')
    .join('Build 9 real Unreal Engine 5 games from scratch. Episodes 1 to 6 are Blueprint-only starters, Episode 7 is an optional C++ extension and multiplayer comes last.');
  html = html
    .split('Episodes 1-6 use Blueprints only; Episode 7 introduces C++.')
    .join('Episodes 1 to 6 use Blueprints only. Episode 7 is an optional C++ extension you can try after the Blueprint track.')
    .split("Episodes 1-6 use Blueprints UE5's visual scripting system. You connect nodes instead of typing code. Episode 7 onward introduces real C++ once you're ready.")
    .join("Episodes 1 to 6 use Blueprints only, UE5's visual scripting system. You connect nodes instead of typing code. Episode 7 is an optional C++ extension for later, never a starter.")
    .split("Not to start. Episodes 1-6 use Blueprints Unreal's visual scripting system where you drag and connect nodes instead of writing code. Episode 7 introduces real C++ once you're comfortable with the engine.")
    .join("Not to start. Episodes 1 to 6 use Blueprints only, Unreal's visual scripting system where you drag and connect nodes instead of writing code. Episode 7 is an optional C++ extension once you are comfortable with the engine.")
    .split('Episodes 1-4 work from age 10 with adult support during setup. Episodes 5-6 involve more Blueprint complexity and suit ages 10-11+. Episodes 7-9 introduce C++ and multiplayer and suit ages 12+ who are comfortable following longer instructions.')
    .join('Episodes 1 to 4 work from age 10 with adult support during setup. Episodes 5 to 6 involve more Blueprint complexity and suit ages 10-11+. Episode 7 is an optional C++ extension, Episode 8 adds advanced systems and Episode 9 adds multiplayer; those suit ages 12+ who are comfortable following longer instructions.')
    .split('Start at Episode 1 to learn the Unreal Editor and Blueprints from scratch. Each episode builds on the last upgrade your skills one node at a time, right through to C++ and multiplayer.')
    .join('Start at Episode 1 to learn the Unreal Editor and Blueprints from scratch. Episodes 1 to 6 are Blueprint-only starters. Episode 7 is an optional C++ extension and multiplayer comes last.')
    .replace(/<div class="ep-tag">First C\+\+[^<]*<\/div>/, '<div class="ep-tag">Optional C++ extension · Enhanced Input · AI · HUD</div>')
    .replace(/<div class="ep-title">Top-Down Shooter Your First C\+\+ Game<\/div>/, '<div class="ep-title">Top-Down Shooter Optional C++ Extension</div>')
    .replace('Time to leave Blueprints and write real C++. Build a Nuclear Throne-style top-down shooter',
      'Optional C++ extension, not a starter. After the six Blueprint games, build a Nuclear Throne-style top-down shooter');
  commit(file, html, original);
}

/* Unreal Zombie Survivor: mark the next C++ page as optional, not the next starter */
{
  const file = 'workshops/unreal-zombie-survivor.html';
  const original = readPage(file);
  let html = original;
  html = html
    .split('Episode 7: Top-Down Shooter (C++)')
    .join('Optional C++ extension: Top-Down Shooter')
    .split('Episode 7: Top-Down Shooter in C++')
    .join('Optional C++ extension: Top-Down Shooter')
    .split('Rebuild the shooter with C++ classes')
    .join('Optional extra after the six Blueprint builds')
    .split('<span class="more-name">C++ Shooter</span>')
    .join('<span class="more-name">Optional C++ Shooter</span>');
  commit(file, html, original);
}

/* C++ episodes: the 7-episode path, with the setup and warm-up in Episode 1 */
for (const meta of CPP_EPISODES) {
  const file = 'workshops/' + meta.slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-CPP-PATH:START -->', '<!-- WS-CPP-PATH:END -->',
    cppPathInner(meta.slug), idxBefore(html, '<!-- WS-OUTCOME:START -->'));
  if (meta.slug === 'cpp-pong-workshop') {
    html = ensureBodyScript(html, WARMUP_TAG);
    html = placeBlock(html, '<!-- WS-CPP-SETUP-QUICK:START -->', '<!-- WS-CPP-SETUP-QUICK:END -->',
      cppSetupInner(), idxAfter(html, '<!-- WS-CPP-PATH:END -->'));
    html = placeBlock(html, '<!-- WS-CPP-WARMUP:START -->', '<!-- WS-CPP-WARMUP:END -->',
      cppWarmupInner(), idxAfter(html, '<!-- WS-CPP-SETUP-QUICK:END -->'));
  }
  commit(file, html, original);
}

/* C++ series hub: consolidated path, streamlined setup and syntax warm-up */
{
  const file = 'workshops/my-first-cpp-game.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = ensureBodyScript(html, WARMUP_TAG);
  html = placeBlock(html, '<!-- WS-CPP-HUB:START -->', '<!-- WS-CPP-HUB:END -->',
    cppHubInner(), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  html = placeBlock(html, '<!-- WS-CPP-SETUP-QUICK:START -->', '<!-- WS-CPP-SETUP-QUICK:END -->',
    cppSetupInner(), idxAfter(html, '<!-- WS-CPP-HUB:END -->'));
  html = placeBlock(html, '<!-- WS-CPP-WARMUP:START -->', '<!-- WS-CPP-WARMUP:END -->',
    cppWarmupInner(), idxAfter(html, '<!-- WS-CPP-SETUP-QUICK:END -->'));
  commit(file, html, original);
}

/* Engine hub config: panels, sections, hardware facts and consolidated copy */
{
  const file = 'content/engine-hubs.json';
  const original = readPage(file);
  const config = JSON.parse(original);
  const byId = (id) => config.engines.find((e) => e.id === id);

  const blender = byId('blender');
  if (blender) {
    blender.install = 'Blender 4.x is a free download and needs no account. The interface maps and shortcut sheet in every episode match the Blender 4.x default layout.';
    blender.lumo = 'Start with your first cube scene, then follow the My First 3D Model episodes in Blender 4.x. Episode 1 embeds the shortcut cheat sheet and Episode 7 exports to Godot 4 (.glb).';
    blender.libraryBlurb = 'Every Blender workshop in the My First 3D Model series, with Blender 4.x interface guides, the shortcut cheat sheet and the Godot 4 .glb capstone.';
    blender.panel = {
      id: 'blender-track',
      kicker: 'Blender 4.x track',
      title: 'My First 3D Model, Episodes 1 to 7',
      intro: 'One seven-episode path for Blender 4.x. Every episode carries an interface map for the 4.x layout, Episode 1 embeds the shortcut cheat sheet, and Episode 7 finishes with an Export to Godot 4 (.glb) capstone.',
      rows: [
        { label: 'Episode 1: Cube scene', text: 'The 3D Viewport, Outliner, Properties editor and Timeline, plus the core shortcuts embedded on the page.' },
        { label: 'Episodes 2 to 6', text: 'Character, rigging, animation, Principled BSDF materials in 4.x and lighting with EEVEE Next or Cycles.' },
        { label: 'Episode 7: Complete scene', text: 'Compose and render a finished scene, then export it as one glTF Binary (.glb) file with +Y Up and Apply Modifiers.' },
        { label: 'Godot 4 hand-off', text: 'Drag the .glb into the Godot 4 FileSystem dock to walk around your model in a real game engine.' }
      ],
      note: 'Blender 4.2 and newer use EEVEE Next. Menus look different on older copies: open Help > About Blender to check your version.',
      links: [
        { href: 'my-first-3d-model.html', label: 'Open the My First 3D Model hub' },
        { href: 'blender-cube-workshop.html', label: 'Start Episode 1' },
        { href: 'blender-cheatsheet.html', label: 'Shortcut cheat sheet' },
        { href: 'engine-godot.html', label: 'Godot 4 hub' }
      ]
    };
  }

  const unity = byId('unity');
  if (unity) {
    unity.tagline = 'A popular engine for 2D and 3D games, coded in C#. This is the professional C# track, with Godot 4 bridge notes for the words you already know.';
    unity.lumo = 'Try the browser studio first, then follow the professional C# track from Episode 4. The 2D arcade warm-ups are optional if you already built Pong, Breakout or a platformer.';
    unity.libraryBlurb = 'The curated Unity C# track: Top-Down Shooter, 3D Platformer, Action RPG, UI and Multiplayer. The Pong, 2D Platformer and Breakout lessons are kept as optional 2D arcade warm-ups.';
    unity.notes = Object.assign({}, unity.notes, {
      'unity-pong-workshop': 'Optional 2D arcade warm-up. Use it for C# basics if you are new, or skip to Episode 4.',
      'unity-2d-platformer': 'Optional 2D arcade warm-up that overlaps with the multi-engine Platformer courses.',
      'unity-breakout-workshop': 'Optional 2D arcade warm-up that overlaps with the multi-engine Breakout course.',
      'unity-top-down-shooter': 'Core C# track, Episode 4. Input, Instantiate, collisions and coroutines.',
      'unity-3d-platformer': 'Core C# track, Episode 5. CharacterController, follow camera and a 3D level.'
    });
    const core = ['unity-top-down-shooter', 'unity-3d-platformer', 'unity-action-rpg-workshop', 'unity-ui-workshop', 'unity-multiplayer-workshop'];
    const warmups = ['unity-pong-workshop', 'unity-2d-platformer', 'unity-breakout-workshop'];
    if (Array.isArray(unity.sections)) {
      unity.sections.forEach((section) => {
        if (section.id === 'first-steps') {
          section.title = 'My First Unity Game: professional C# track';
          section.blurb = 'The core C# track starts at Episode 4 with Top-Down Shooter, then 3D Platformer, Action RPG, UI and Multiplayer. Godot 4 bridge notes translate every word.';
          section.workshops = core;
        } else if (section.id === 'workshops') {
          section.title = 'Optional 2D arcade warm-ups';
          section.blurb = 'Optional warm-ups: Pong, 2D Platformer and Breakout overlap with the multi-engine arcade courses. Use them once for C# basics, or skip straight to the C# track at Episode 4.';
          section.workshops = warmups;
        }
      });
    }
    if (unity.spotlight) {
      unity.spotlight.blurb = 'Try Unity in the browser, then follow the professional C# track. The 2D arcade warm-ups are optional if you already built Pong, Breakout or a platformer.';
      unity.spotlight.note = 'The studio runs in the browser. Unity and Unity Hub are free at home. Godot 4 bridge notes sit beside every C# lesson.';
    }
    unity.panel = {
      id: 'unity-godot-bridge',
      kicker: 'How this compares to Godot 4',
      title: 'Godot 4 bridge notes for the Unity track',
      intro: 'Unity uses the same ideas as Godot 4 with different names. This track is the professional C# step, and every word you learned in Godot carries across.',
      rows: [
        { label: 'Node and scene tree', text: 'GameObject and Hierarchy. Each GameObject is a node and a Prefab is a saved PackedScene.' },
        { label: 'GDScript script', text: 'C# MonoBehaviour script. Start() replaces _ready() and Update() replaces _process(delta).' },
        { label: 'signal', text: 'C# event or UnityEvent. One object announces something and another listens.' },
        { label: '@export var speed := 5.0', text: '[SerializeField] float speed = 5f; shows a private value in the Inspector.' },
        { label: 'CharacterBody2D or 3D', text: 'Rigidbody2D, CharacterController or Rigidbody. Unity splits physics and controllers into components.' },
        { label: '@onready var sprite = $Sprite2D', text: 'GetComponent<SpriteRenderer>() in Awake or Start, fetched once instead of every frame.' }
      ],
      note: 'Optional 2D arcade warm-ups (Pong, 2D Platformer and Breakout) overlap with the multi-engine Pong, Breakout and Platformer courses. The core C# track starts at Episode 4.',
      links: [
        { href: 'my-first-unity-game.html', label: 'My First Unity Game hub' },
        { href: 'unity-studio.html', label: 'Unity Studio in the browser' },
        { href: 'engine-godot.html', label: 'Godot 4 hub' }
      ]
    };
  }

  const unreal = byId('unreal');
  if (unreal) {
    unreal.install = 'Unreal Engine 5 is a free desktop download for a gaming PC: 8 GB RAM minimum, 16 GB recommended, a dedicated GPU with Vulkan or DirectX 11 or 12, and about 30 GB of free disk space. On a school laptop, use Unreal Studio in the browser instead.';
    unreal.lumo = 'Try the browser studio first, then follow the Blueprint-first series on a gaming PC. Every starter is Blueprints only; the C++ Top-Down Shooter is an optional extension for later.';
    unreal.libraryBlurb = 'Six Blueprint-only starters, then advanced Blueprint systems, multiplayer and the optional C++ extension. Check the hardware notice before you install Unreal Engine 5.';
    unreal.heroFacts = [
      'Desktop UE5: 8 GB RAM min, 16 GB recommended',
      'Dedicated GPU with Vulkan or DirectX 11 or 12',
      'About 30 GB free disk space',
      'Browser Studio works on school laptops'
    ];
    if (unreal.spotlight) {
      unreal.spotlight.blurb = 'Build in the browser with nothing to install, or install Unreal Engine 5 on a gaming PC (8 GB RAM minimum, 16 GB recommended) and follow the Blueprint-first series.';
      unreal.spotlight.note = 'The studio runs in the browser. Unreal Engine 5 is free at home and needs a gaming PC. Starters are Blueprints only; C++ is optional and comes later.';
      if (Array.isArray(unreal.spotlight.next)) {
        unreal.spotlight.next = [
          { href: 'unreal-blueprint-shooter.html', label: 'Blueprint Shooter', text: 'Wire a Blueprint top-down shooter with no C++ needed.' },
          { href: 'unreal-zombie-survivor.html', label: 'Zombie Survivor', text: 'Build waves of enemies and a survival loop in Blueprints.' }
        ];
      }
    }
    if (Array.isArray(unreal.sections)) {
      const blueprintStarters = [
        'unreal-basics-workshop',
        'unreal-blueprint-shooter',
        'unreal-clicker-builder',
        'unreal-2d-platformer',
        'unreal-fighter-workshop',
        'unreal-zombie-survivor'
      ];
      const later = ['unreal-advanced-workshop', 'unreal-multiplayer-workshop', 'unreal-top-down-shooter'];
      unreal.sections.forEach((section) => {
        if (section.id === 'first-steps') {
          section.title = 'My First Unreal Game: Blueprint starters';
          section.blurb = 'Six Blueprint-only starters with no C++ needed. Start with Blueprint Basics, then build a shooter, clicker, 2D platformer, fighter and zombie survivor.';
          section.workshops = blueprintStarters;
        } else if (section.id === 'workshops') {
          section.title = 'Later systems and the optional C++ extension';
          section.blurb = 'Advanced Blueprint systems and multiplayer come next. The C++ Top-Down Shooter is optional and sits after the six Blueprint builds.';
          section.workshops = later;
        }
      });
    }
    unreal.panel = {
      id: 'unreal-hardware',
      kicker: 'Before you install',
      title: 'Hardware check and Blueprint-first rule',
      intro: 'Unreal Engine 5 needs a gaming PC. Unreal Studio in the browser needs no install and follows the same Blueprint node flow.',
      rows: [
        { label: 'System', text: 'Windows 10 or 11 (64-bit), macOS 13 or newer, or a modern Linux distribution.' },
        { label: 'Memory', text: '8 GB RAM minimum, 16 GB or more recommended once scenes get busy.' },
        { label: 'Graphics', text: 'A dedicated GPU with Vulkan or DirectX 11 or 12. 4 GB of video memory is recommended.' },
        { label: 'Storage', text: 'About 30 GB of free disk space for Unreal Engine 5 and one starter project.' },
        { label: 'Blueprint-first starters', text: 'Episodes 1 to 6 use Blueprints only, with no C++ and no compiler on the starter path.' },
        { label: 'Optional C++ extension', text: 'The Top-Down Shooter C++ page sits after the six Blueprint builds. It is never a starter.' }
      ],
      note: 'On a school Chromebook or a laptop with 8 GB of RAM or less, use Unreal Studio in the browser. It needs no install.',
      links: [
        { href: 'unreal-studio.html', label: 'Open Unreal Studio' },
        { href: 'my-first-unreal-game.html', label: 'Blueprint-first series hub' }
      ]
    };
  }

  const cpp = byId('cpp');
  if (cpp) {
    cpp.tagline = 'A fast language used in real games and engines. This is one 7-episode My First C++ Game series with SFML, a streamlined CMake setup and an in-browser syntax warm-up.';
    cpp.lumo = 'Start with Episode 1: run the four syntax questions in the browser, then set up CMake once and build Pong. Episodes 1 to 7 are one series.';
    cpp.pip = 'Try the syntax warm-up and each game in the page first. It runs in your browser, so there is nothing to set up to have a go.';
    cpp.libraryBlurb = 'One 7-episode My First C++ Game series: Pong, Snake, Breakout, Platformer, Platformer Part 2 and a continuous 20-step Tower Defence.';
    if (Array.isArray(cpp.sections)) {
      const episodes2to7 = [
        'cpp-snake-workshop',
        'cpp-breakout-workshop',
        'cpp-platformer-workshop',
        'cpp-platformer-part2-workshop',
        'cpp-tower-part1-workshop',
        'cpp-tower-part2-workshop'
      ];
      cpp.sections.forEach((section) => {
        if (section.id === 'start') {
          section.title = 'My First C++ Game: Episode 1';
          section.blurb = 'Start at Episode 1: try the browser syntax warm-up, then build Pong with the streamlined compiler and CMake setup.';
          section.workshops = ['cpp-pong-workshop'];
        } else if (section.id === 'first-steps') {
          section.title = 'My First C++ Game: Episodes 2 to 7';
          section.blurb = 'The rest of the single 7-episode path: Snake, Breakout, Platformer, Platformer Part 2 and one continuous 20-step Tower Defence in Episodes 6 and 7.';
          section.workshops = episodes2to7;
        }
      });
    }
    if (cpp.spotlight) {
      cpp.spotlight.blurb = 'Episodes 1 to 7 are one series. Warm up the syntax in the browser, set up CMake once, then build Pong through Tower Defence.';
      cpp.spotlight.note = 'Every episode has a canvas that runs in the browser. The full games use one CMake setup that fetches SFML 2.6 for you.';
      if (Array.isArray(cpp.spotlight.next)) {
        cpp.spotlight.next = [
          { href: 'cpp-tower-part1-workshop.html', label: 'C++ Tower Defence', text: 'Episodes 6 and 7 are one continuous 20-step build.' },
          { href: 'my-first-cpp-game.html', label: 'My First C++ Game hub', text: 'See the whole 7-episode path and the setup steps.' }
        ];
      }
    }
    cpp.panel = {
      id: 'cpp-path',
      kicker: 'One C++ series',
      title: 'My First C++ Game: Episodes 1 to 7 and the streamlined setup',
      intro: 'Every C++ workshop lives in one series. Start with the in-browser syntax warm-up, install one compiler, then let CMake fetch SFML 2.6 with two commands.',
      rows: [
        { label: 'Episode 1: Pong', text: 'Compiler and CMake setup, the in-browser syntax warm-up, the window, game loop and input.' },
        { label: 'Episodes 2 to 5', text: 'Snake, Breakout, Platformer and Platformer Part 2 add grids, physics and a full game.' },
        { label: 'Episodes 6 to 7: Tower Defence', text: 'One continuous 20-step build: Episode 6 covers steps 1 to 10 and Episode 7 continues with steps 11 to 20.' },
        { label: 'Setup in two commands', text: 'Install one compiler (MSYS2 MinGW UCRT64 or Visual Studio Build Tools on Windows), then run cmake -S . -B build and cmake --build build.' },
        { label: 'In-browser syntax warm-up', text: 'Four quick fixes run offline in the page before you compile anything locally.' },
        { label: 'School computer path', text: 'Use a free browser compiler such as Programiz for the syntax while the full SFML games stay at home.' }
      ],
      note: 'The reference projects include a CMakeLists.txt that uses FetchContent for SFML 2.6, so there is no separate SFML download to wire up by hand.',
      links: [
        { href: 'my-first-cpp-game.html', label: 'Open the My First C++ Game hub' },
        { href: 'cpp-pong-workshop.html', label: 'Start Episode 1' },
        { href: 'cpp-pong-workshop.html#cpp-syntax-warmup', label: 'In-browser syntax warm-up' },
        { href: 'engine-cpp.html#setup', label: 'Compiler and CMake setup' }
      ]
    };
  }

  const next = JSON.stringify(config, null, 2) + '\n';
  commit(file, next, original);
}

if (CHECK) {
  if (stale.length) {
    console.log('track upgrades c: ' + stale.length + ' file(s) out of date: ' + stale.join(', '));
    process.exit(1);
  }
  console.log('track upgrades c: all files in sync (' + touched.length + ' touched this run)');
} else {
  console.log('track upgrades c: updated ' + changed + ' file(s)');
}
