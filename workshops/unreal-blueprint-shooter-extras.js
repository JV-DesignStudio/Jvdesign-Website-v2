/* unreal-blueprint-shooter-extras.js
   Boot.dev-beater: fold-out INSIGHTS (monkey-patched renderStep).
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* -- STEP FOLD-OUTS --------------------------------------------------- */
  var INSIGHTS = {
    1: {
      why: 'Every object in Unreal is an <strong>Actor</strong>. <strong>Event BeginPlay</strong> fires exactly once when the Actor enters the world -- not in editor, only when the game starts. It is the safe place to run setup code (Add Mapping Context, Create Widgets, store references) that must run after everything is spawned.',
      mistake: 'Running setup code outside BeginPlay -- for example at the top of the Event Graph with no event node. Blueprint nodes with no input exec wire never fire. Every chain must start from an event node.'
    },
    2: {
      why: 'Blueprint variables are <strong>typed</strong>: Float, Integer, Boolean, Vector, etc. The colour of a pin tells you the type at a glance -- green = bool, blue = object, yellow = float. Setting a default value in the Details panel means the variable starts at that value every time the Blueprint spawns, so you do not need a BeginPlay Set every time.',
      mistake: 'Naming a variable "Speed" but leaving the type as Object. The wrong type means you cannot wire it to Move Input (which expects a float), and the compiler flags it. Always confirm the type in the Details panel before wiring.'
    },
    3: {
      why: '<strong>Event Tick</strong> fires every rendered frame. <strong>Delta Seconds</strong> is the time since the last frame -- roughly 0.016 at 60 fps. Multiplying any per-frame value by Delta Seconds converts it from "units per frame" to "units per second", making movement consistent whether the game runs at 30 fps or 120 fps.',
      mistake: 'Moving the character by a fixed amount every Tick without multiplying by Delta Seconds. At 30 fps the character moves half as far as at 60 fps, making the game feel different on slow machines and breaking physics-based collision timing.'
    },
    4: {
      why: '<strong>Enhanced Input</strong> is Unreal\'s modern input system. An <strong>Input Mapping Context</strong> is a named set of bindings (IA_Move, IA_Shoot, etc.) that can be swapped at runtime -- useful for switching between on-foot and vehicle controls. Without <strong>Add Mapping Context</strong> in BeginPlay, the IA_ events never fire even if the asset is set up correctly.',
      mistake: 'Setting up the Input Action and Mapping Context assets in the editor but forgetting to call Add Mapping Context in the character\'s BeginPlay. The events will be silent -- no error, just nothing happens when you press the key.'
    },
    5: {
      why: '<strong>Break Vector2D</strong> splits one two-float pin into separate X and Y outputs, letting you wire each axis independently to different Add Movement Input calls. Using the camera\'s forward and right vectors as the direction means movement stays relative to the view even if the camera rotates.',
      mistake: 'Wiring the IA_Move Vector2D output directly into a single Add Movement Input node. That node expects a Vector (3D), not a Vector2D, so the wire turns red and movement does not compile. Always Break Vector2D first and wire X and Y into two separate Add Movement Input nodes.'
    },
    6: {
      why: '<strong>Get Hit Result Under Cursor by Channel</strong> casts a ray from the camera through the mouse cursor into the world and returns a Hit Result struct. The <strong>bBlockingHit</strong> pin is false when the cursor is over empty space (no geometry), so a Branch prevents using a zero-vector hit location that would snap the character\'s aim to the origin.',
      mistake: 'Skipping the Branch on bBlockingHit and using the hit location even when it is (0,0,0). The character will snap its aim to world origin every frame the cursor is off a valid surface, causing an obvious rotation glitch.'
    },
    7: {
      why: '<strong>Find Look at Rotation</strong> returns the rotation needed to face from one point to another. <strong>RInterp To</strong> (Rotational Interpolation To) smoothly steps from the current rotation toward the target each frame -- the speed (interp speed) controls how snappy or floaty the aim feels without any extra maths.',
      mistake: 'Setting Actor Rotation directly to Find Look at Rotation without RInterp To. The character will snap instantly to face the cursor every frame -- technically correct, but it looks robotic. Add RInterp To for free polish.'
    },
    8: {
      why: '<strong>AND Boolean</strong> is a pure (no exec) node that returns True only when ALL inputs are True. Chaining three boolean checks before a Branch keeps the fire condition readable -- one node per condition, one AND to combine them, one Branch to act on the result. The False output from the Branch can be left unconnected if nothing happens when the conditions are not met.',
      mistake: 'Chaining multiple nested Branch nodes instead of AND Boolean. Nested Branches work but create a "pyramid of doom" -- every condition adds another level of indentation and two wires. AND Boolean keeps the same logic flat and readable.'
    },
    9: {
      why: 'A <strong>Gate</strong> starts closed. The first Enter pulse is blocked; once an Open pulse arrives, the next Enter passes through as Exit. Connecting the fire event to Enter, and a Delay\'s Completed output to Open, creates a fire-rate limiter with no boolean variable needed -- the Gate state IS the cooldown state.',
      mistake: 'Setting the Delay Duration to 0. At 0 seconds the Delay completes before the next frame, making the gate open immediately and allowing unlimited fire rate despite the node being there. Use at least 0.05 seconds (20 rounds per second) as the minimum meaningful value.'
    },
    10: {
      why: '<strong>Spawn Actor from Class</strong> instantiates a Blueprint at a given world transform. The <strong>Class</strong> pin takes a Blueprint class reference (like a cookie cutter), not an instance. Storing the class in a variable (Bullet Class Ref) means you can swap the bullet type at runtime without recompiling the Blueprint.',
      mistake: 'Ignoring the <strong>Return Value</strong> pin. If you need to set the bullet\'s velocity or any property right after spawning, you must store the returned actor reference immediately -- the moment the next node runs, that exact reference is gone unless it is in a variable.'
    },
    11: {
      why: '<strong>Set Initial Speed</strong> tells the Projectile Movement component how fast to launch. <strong>Set Life Span</strong> schedules an automatic Destroy Actor after N seconds -- Unreal\'s cleanest way to auto-delete missed bullets. Without a life span, every bullet that misses stays in memory, moving, checking collisions, and degrading performance permanently.',
      mistake: 'Setting Initial Speed but leaving Max Speed at the Projectile Movement component\'s default (which may be lower than Initial Speed). The bullet will accelerate up to Max Speed, not Initial Speed. Set both to the same value in the component Details, or Set Max Speed in Blueprint too.'
    },
    12: {
      why: '<strong>On Actor Begin Overlap</strong> fires when this Actor\'s collision shape enters another\'s. <strong>Cast To BP_Enemy</strong> checks whether the Other Actor is specifically a BP_Enemy Blueprint -- if the cast succeeds, you have a typed reference with access to all BP_Enemy variables. Without the cast, Apply Damage still fires but you cannot read BP_Enemy-specific data.',
      mistake: 'Setting the bullet\'s Collision Preset to BlockAll instead of OverlapAllDynamic. BlockAll triggers OnHit events, not OnOverlap, so On Actor Begin Overlap never fires even with Generate Overlap Events ticked. Use OverlapAllDynamic for bullets.'
    },
    13: {
      why: '<strong>Event Any Damage</strong> is Unreal\'s built-in damage receiver. When Apply Damage is called on an Actor, Unreal routes the damage through that Actor\'s Event Any Damage -- the bullet and enemy do not need a direct reference to each other. The pipeline is loose-coupled: bullet calls Apply Damage, Unreal routes, enemy responds.',
      mistake: 'Subtracting the Damage float from the Health integer with a direct connection and getting a type mismatch error. Break it into two steps: first convert Damage to Integer (Truncate or Round), then subtract from Health. Or use a Float Health variable and convert when checking against 0.'
    },
    14: {
      why: '<strong>Custom Events</strong> are named, callable entry points inside a Blueprint. Naming the death response "On Death" and calling it from anywhere (the enemy itself, a game mode, another Blueprint) keeps death logic in one place. Adding the custom event\'s name as an input pin lets callers pass data -- for example the killer\'s reference.',
      mistake: 'Putting all death logic (VFX, sound, score, destroy) inline on the Event Any Damage chain. As the game grows you need to trigger death from other sources (poison, traps, falls). Without a named Custom Event, you must duplicate the whole chain every time.'
    },
    15: {
      why: 'An <strong>Array</strong> stores an ordered list of items of the same type. Blueprint array nodes (Add, Remove, Length, For Each Loop) operate on the array variable directly -- no size to declare, the engine manages memory. <strong>Remove Item</strong> removes by value, <strong>Remove Index</strong> by position -- using the wrong one when tracking actor references leads to silent removal failures.',
      mistake: 'Never checking <strong>Is Valid</strong> before using a reference retrieved from the array. An Actor can be destroyed (killed) while still in the list. Using a stale reference to call a function crashes with an "Accessed None" error. Always Is Valid before using stored actor references.'
    },
    16: {
      why: '<strong>For Each Loop</strong>\'s <strong>Loop Body</strong> fires once per element; <strong>Completed</strong> fires after all elements. The <strong>Array Element</strong> output is the current item. This is cleaner than tracking an index variable manually and handles empty arrays correctly (Completed fires immediately with no body executions).',
      mistake: 'Removing elements from the array inside the For Each Loop body. This shifts all indices and causes the loop to skip elements or run out of bounds. Collect items to remove in a temporary array, loop over that after the main loop completes.'
    },
    17: {
      why: '<strong>Select</strong> is a pure node that maps an index (usually an enum value) to one of several data outputs. It replaces a chain of Branch nodes with a single clean lookup -- one node instead of N nested if-else checks. The enum auto-populates Select\'s input pins, so adding a new enemy type adds a new pin automatically.',
      mistake: 'Using a chain of Branch nodes to pick a float value based on enemy type. It works but becomes unreadable with 3+ types and hard to extend. Select with an enum is the idiomatic Unreal pattern for picking one value from a fixed set.'
    },
    18: {
      why: '<strong>Set Timer by Function Name</strong> calls a function by name on a looping schedule. The <strong>Looping</strong> pin set to True means SpawnWave fires every N seconds automatically. Storing the returned <strong>Timer Handle</strong> lets you cancel waves later (boss arrival, game over) with <strong>Clear and Invalidate Timer by Handle</strong>.',
      mistake: 'Typing the function name incorrectly in the string pin. Blueprints will not error at compile time -- the timer silently does nothing. The string must exactly match a Custom Event or function name, case-sensitive. Test with Print String inside SpawnWave to confirm it fires.'
    },
    19: {
      why: '<strong>Random Integer in Range</strong> returns a whole number from Min to Max inclusive. Wiring it into a <strong>Select (Vector)</strong> that maps 0-3 to four edge positions is cleaner than four nested Branches and immediately readable -- any developer can see "pick one of four vectors by random index".',
      mistake: 'Hardcoding spawn positions as exact world coordinates. When the arena size changes the enemies spawn inside walls or off-screen. Use offsets relative to the player\'s location (Get Actor Location on the character, then add the edge vector) so spawns always scale with the play area.'
    },
    20: {
      why: '<strong>Cast To</strong> checks if an Actor reference is a specific Blueprint type AND gives you a typed reference on success. Without the typed reference ("As BP_TopDownChar" output) you can only call functions defined on the base Actor class. The typed reference exposes all custom variables and functions you added to BP_TopDownCharacter.',
      mistake: 'Casting every Tick inside a loop. Casting has a small CPU cost (type lookup). Cast once in BeginPlay, store the typed reference in a variable, and reuse it. A per-Tick cast on every enemy against the player across 20 enemies adds up.'
    },
    21: {
      why: '<strong>Is Valid</strong> checks two things: the reference is not null AND the pointed-to Actor has not been destroyed. A non-null pointer to a destroyed Actor passes a null check but fails Is Valid -- this is the most common source of "Accessed None" crashes in Blueprint. Always use Is Valid, never just a null check.',
      mistake: 'Using Is Valid once at the start and trusting the reference for the rest of the event. Another Blueprint can destroy the Actor between two nodes in the same chain. For references that might be destroyed, Is Valid before every use -- especially inside loops.'
    },
    22: {
      why: '<strong>Sequence</strong> fires its output pins <strong>Then 0, Then 1, Then 2...</strong> in order from a single input. It replaces a long horizontal chain of nodes where each exec output feeds the next -- instead, all chains start from one place, spread vertically, and are easy to read at a glance.',
      mistake: 'Connecting all the On Death logic in a single horizontal exec chain (VFX → sound → score → destroy). With 4+ actions this graph extends far off the right edge of the screen and is painful to reorganise. Add a Sequence node and spread the chains vertically instead.'
    },
    23: {
      why: '<strong>Launch Character</strong> applies an instant velocity impulse, overriding current movement. Setting <strong>bXYOverride</strong> to True cancels existing horizontal velocity first, making the dash feel snappy regardless of which direction the character was already moving. Without the override, the dash adds to existing velocity and feels inconsistent.',
      mistake: 'Calculating the launch velocity as a fixed vector (e.g. 800, 0, 0) instead of Get Actor Forward Vector * DashDistance. The character always dashes forward in world space, not in the direction they are facing. Always derive direction from the character\'s own orientation.'
    },
    24: {
      why: '<strong>Create Widget</strong> instantiates a Widget Blueprint in memory. <strong>Add to Viewport</strong> makes it visible on screen. Storing the Return Value in a HUD Reference variable is essential -- without it you have no handle to call Set Health Percent or Set Score Text later when health or score changes.',
      mistake: 'Creating the widget in BeginPlay but calling Add to Viewport from a different Blueprint. If that Blueprint runs before the widget is created, the reference is null and nothing shows. Create AND add in the same BeginPlay chain, in the same Blueprint that owns the reference.'
    },
    25: {
      why: 'Dividing Health by Max Health gives a 0.0-1.0 fraction, which is exactly what a Progress Bar\'s Percent pin expects. Calling <strong>Update HUD</strong> (a Custom Event that sets health AND score) whenever either value changes keeps the HUD in sync -- one event, two data bindings, one place to change.',
      mistake: 'Binding the Progress Bar Percent directly to the Health variable via a Blueprint binding. Bindings run every frame and recalculate even when health has not changed. For a value that only changes on hit, calling Update HUD on damage events is cheaper than a per-frame binding.'
    },
    26: {
      why: '<strong>Game Mode</strong> only exists on the server (or in single-player). It is the authority for game-level rules: when the game starts, when it ends, how players respawn. <strong>Player State</strong> replicates to all clients and stores per-player data. Use Game Mode for rules, Player State for scores and stats.',
      mistake: 'Putting the respawn delay logic inside the player character\'s BeginPlay instead of Game Mode. When the character is destroyed its BeginPlay is long gone. Put death handling in Game Mode, which persists across player deaths, and call Restart Player from there.'
    },
    27: {
      why: '<strong>Blueprint Interfaces</strong> define a function signature (name + pins) any Blueprint can implement independently. A door, a pickup, and an NPC can all implement <strong>BPI_Interactable</strong> with completely different Interact logic. The player only needs to call the interface function -- no Cast needed, no dependency on the specific class.',
      mistake: 'Using Cast to BP_Door, Cast to BP_Pickup, Cast to BP_NPC as separate branches for each interactable type. This is fragile -- adding a new interactable type requires editing the player Blueprint. With an Interface, adding a new type only requires the new Blueprint to implement Interact.'
    },
    28: {
      why: 'Unreal\'s <strong>SaveGame</strong> system persists data between sessions. Creating a Blueprint that extends SaveGame gives you a typed save object with your own variables (High Score, Unlocks). The <strong>Slot Name</strong> string identifies which save file to write -- use a constant string per slot, never a dynamic one based on session state.',
      mistake: 'Loading a save without checking <strong>Does Save Game Exist</strong> first. Loading an empty slot returns null. Calling Set High Score on null triggers "Accessed None" and crashes immediately. Always check existence before loading; create a fresh save object if the slot is empty.'
    },
    29: {
      why: '<strong>Niagara\'s Spawn System at Location</strong> fires a one-shot particle burst at a world position. Exposing a <strong>Colour</strong> parameter inside the Niagara graph lets Blueprint pass the enemy\'s colour at spawn time -- one asset, any colour. Without an exposed parameter, every enemy type needs its own Niagara asset.',
      mistake: 'Spawning the Niagara system AFTER calling Destroy Actor. The actor is gone before the system can read its location -- Spawn System at Location receives (0,0,0). Get Actor Location first and cache it in a local variable, then Destroy Actor, then Spawn System at Location using the cached position.'
    },
    30: {
      why: 'A <strong>Sequence</strong> in BeginPlay that enables all four game systems (Player, Enemies, HUD, Waves) in order is a clean, maintainable entry point. Each system\'s enable function can run its own setup independently -- the game mode coordinates, the systems initialise themselves.',
      mistake: 'Putting all enable logic directly in BeginPlay as one long chain. As systems grow (add a save system, add a boss round) the chain becomes fragile. Wrapping each system enable in a named Custom Event, then calling them from a Sequence, keeps BeginPlay readable and each system testable in isolation.'
    }
  };

  if (typeof window.renderStep === 'function') {
    var _origRender = window.renderStep;
    window.renderStep = function () {
      _origRender.apply(this, arguments);
      injectFoldout();
    };
  }

  function injectFoldout() {
    var activeTab = document.querySelector('#stepsTabs .tab-btn.active');
    var idx = activeTab ? parseInt(activeTab.dataset.arg, 10) : 0;
    var d = INSIGHTS[idx + 1];
    if (!d) return;
    var body = document.getElementById('stepBody');
    if (!body) return;
    var existing = body.querySelector('.step-insights');
    if (existing) existing.remove();
    var anchor =
      body.querySelector('.quiz-gate') ||
      body.querySelector('.concept-fill') ||
      body.querySelector('.predict-challenge') ||
      body.querySelector('.code-challenge') ||
      body.querySelector('.tf-round') ||
      body.querySelector('.order-challenge');
    var html =
      '<div class="step-insights">' +
      (d.why
        ? '<details class="step-insight step-insight--why"><summary><span class="si-icon">&#x1F4A1;</span><span class="si-label">Why does this work?</span></summary><p>' + d.why + '</p></details>'
        : '') +
      (d.mistake
        ? '<details class="step-insight step-insight--mistake"><summary><span class="si-icon">&#x26A0;&#xFE0F;</span><span class="si-label">Common mistake</span></summary><p>' + d.mistake + '</p></details>'
        : '') +
      '</div>';
    var tmp = document.createElement('div');
    tmp.innerHTML = html;
    if (anchor) { body.insertBefore(tmp.firstChild, anchor); }
    else { body.appendChild(tmp.firstChild); }
  }

  document.addEventListener('DOMContentLoaded', function () { injectFoldout(); });
})();
