/* unreal-fighter-workshop-extras.js
   Boot.dev-beater: fold-out INSIGHTS (monkey-patched renderStep). */
(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: '<strong>BeginPlay</strong> on the Game Mode is the right place to decide the opponent mode (AI or human) because Game Mode persists for the entire match and all other Actors exist by this point. Storing the choice in a boolean variable (<code>bVsAI</code>) lets every other Blueprint check it without needing a direct reference to the Game Mode  -  just <strong>Get Game Mode → Cast → Get bVsAI</strong>.',
      mistake: 'Setting the opponent mode via a Blueprint variable default and never calling a Set node. The default only applies when the Blueprint spawns fresh  -  if the Game Mode already exists (level loaded while testing), the default is ignored. Always Set the variable explicitly in BeginPlay using the player\'s chosen value.'
    },
    2: {
      why: 'Side-on fighters use an <strong>Orthographic camera</strong> locked to the arena\'s XZ plane. Setting <strong>World Gravity Z</strong> in BeginPlay (via World Settings or Character Movement) to around −980 gives arcade-weight jumps. Creating the ring mesh procedurally (Spawn Actor) rather than placing it in the level lets you resize and retheme the arena without reopening the level editor.',
      mistake: 'Placing the camera as a free Actor in the level instead of attaching it to a Camera Actor with a fixed world position. A free camera can be accidentally moved. Attach the camera component to an empty Actor locked in the level, or use the Spring Arm + Camera setup on a dedicated Camera Manager Blueprint to keep it locked to the centre of the arena.'
    },
    3: {
      why: '<strong>Add Movement Input</strong> with the Right Vector (1, 0, 0) in a side-scroller keeps movement locked to the X axis. Reading the IA_Move <strong>Action Value</strong> (a float from −1 to +1) and passing it as the Scale feeds both left and right from one event. <strong>Set Max Walk Speed</strong> in BeginPlay (not on every Tick) caps the speed without overriding physics forces every frame.',
      mistake: 'Setting movement directly with <strong>Set Actor Location</strong> each Tick instead of Add Movement Input. Set Actor Location teleports the character and bypasses the Character Movement Component entirely  -  no collision, no friction, no physics. Always use Add Movement Input so the movement component handles the physics.'
    },
    4: {
      why: '<strong>Launch Character</strong> fires an instant vertical impulse. Using <code>bZOverride = true</code> resets existing Z velocity before the launch, giving a consistent jump height regardless of whether the character was already moving up or down. Gravity (set in the Character Movement Component\'s <strong>Gravity Scale</strong>) pulls the character back down automatically  -  no manual fall logic needed.',
      mistake: 'Letting the player jump infinitely by not checking <strong>Is Moving on Ground</strong> before Launch Character. Store a <code>bCanJump</code> boolean, set it false on jump, and restore it in the <strong>OnLanded</strong> event. Without this, holding the jump key applies infinite upward impulses and the fighter flies off screen.'
    },
    5: {
      why: 'A <strong>Health Component</strong> (a separate Actor Component Blueprint) keeps health logic reusable  -  both P1 and the AI can share the same component with different starting HP values. The component broadcasts an <strong>OnDeath</strong> event delegate; the Game Mode listens for it and awards the round win. Loose coupling: Health Component knows nothing about Game Mode, Game Mode knows nothing about how HP is calculated.',
      mistake: 'Putting health logic directly in the Fighter Character Blueprint. When P2, an AI, or a training dummy need health, you copy-paste the same nodes into every Blueprint. Any bug fix requires the same change in three places. Move health into a Component from the start.'
    },
    6: {
      why: '<strong>Play Anim Montage</strong> triggers the attack animation without blocking the execution chain. The hitbox overlap check runs after a delay (or via an Anim Notify in the Montage) so it aligns with the visual frame where the punch connects. Calling <strong>Apply Damage</strong> only on confirmed hitbox overlap prevents the fighter from dealing damage before the animation frame lands.',
      mistake: 'Applying damage immediately when the input fires instead of waiting for the Anim Notify. The fighter deals damage the frame the button is pressed, before the animation visually connects. Always use an Anim Notify inside the Montage to trigger the hitbox check at the correct animation frame.'
    },
    7: {
      why: 'Heavy attacks deal more damage and trigger different animations but share the same pipeline as light attacks  -  a good sign the logic is well-structured. Giving heavy attacks a <strong>longer recovery</strong> (the fighter cannot block or move briefly after the swing) adds risk/reward. Store the attack state in a <code>bIsAttacking</code> boolean cleared by an Anim Notify at the end of the Montage.',
      mistake: 'Reusing the light attack Montage for the heavy attack just with higher damage. The animations look identical, players can\'t tell them apart by feel, and the game loses depth. Even a small difference in Montage length and damage creates meaningful decisions about when to use each.'
    },
    8: {
      why: 'The <strong>Block</strong> input action fires two events: <strong>Started</strong> (button pressed → Set IsBlocking True) and <strong>Completed</strong> (button released → Set IsBlocking False). In the Health Component\'s TakeDamage logic, a <strong>Branch on IsBlocking</strong> either applies reduced damage (or zero). This design lets you easily add partial block (50% damage) later by swapping the branch\'s True output.',
      mistake: 'Polling <code>IsBlocking</code> every Tick to decide whether to absorb incoming damage. The correct place is inside the <code>TakeDamage</code> event  -  the frame damage arrives, not before it. Polling each Tick adds unnecessary CPU work and can miss single-frame damage hits between Tick samples.'
    },
    9: {
      why: 'A combo counter multiplies damage per consecutive hit. Store <code>ComboCount</code> (integer) and reset it after a short timer  -  if no hit lands within ~1.5 seconds, the combo drops. Using a <strong>Combo Multiplier</strong> float (1.0, 1.1, 1.2…) means the first hit in a combo does base damage and subsequent hits escalate, rewarding skilful play without breaking balance.',
      mistake: 'Resetting the combo counter on a <strong>fixed timer</strong> that ignores whether the player is still attacking. If the player attacks exactly on the timer boundary, the combo resets mid-string unfairly. Reset only when the fighter is idle and no attack is in progress  -  check <code>!bIsAttacking</code> before the reset fires.'
    },
    10: {
      why: 'A special move checks an <strong>input buffer</strong>  -  a small array of recent inputs stored each Tick. When the last 2-3 inputs match the special sequence (e.g. Down, Down+Forward, Forward, Attack), the special fires. Reading the buffer in a timed window (not on every single key press) tolerates imperfect timing and makes the move feel achievable for beginners.',
      mistake: 'Requiring exact simultaneous key presses for the special move. Real fighting games use a time window (~10 frames). Without a buffer, the special is virtually impossible on a keyboard. Store inputs with a timestamp and check if they occurred within a 0.3-second window.'
    },
    11: {
      why: '<strong>Behaviour Trees</strong> (AI Controller → Run Behaviour Tree) separate AI decisions from character logic. A simple tree with two tasks  -  Approach Target then Attack  -  covers the entire AI for a beginner fighter. The Blackboard stores shared AI data (Player Location, Health Level) that any tree node can read without direct Blueprint references.',
      mistake: 'Putting all AI logic in the character\'s <strong>Tick</strong> event as one long chain of Branches. This works for simple cases but becomes unmanageable after 3+ conditions. Behaviour Trees are visual, hierarchical, and built for exactly this  -  adding a "run away when health < 20%" is one new task node, not 10 new branches.'
    },
    12: {
      why: 'The HUD Widget is created by the <strong>Game Mode</strong> (which owns the match) and stores references to both fighters\' Health Components. When a fighter takes damage, the Health Component broadcasts a delegate; the Game Mode (which is listening) calls <strong>Update HP Bar</strong> on the Widget. The Widget never touches the Fighter directly  -  Game Mode is the bridge.',
      mistake: 'Having the Fighter Character Blueprint update its own HP bar directly with a widget reference. This creates a tight coupling: Fighter → Widget. When a second fighter needs an HP bar, you need a second widget reference inside every fighter. Use Game Mode as the mediator instead.'
    },
    13: {
      why: 'A <strong>Best of 3</strong> round system stores <code>P1Wins</code> and <code>P2Wins</code> integers in Game Mode. When <code>OnFighterDeath</code> fires, Game Mode increments the winner\'s count, checks if either has reached 2, and either starts a new round (Reset Round) or shows the victory screen. <strong>Reset Round</strong> respawns fighters, resets HP, and restarts the round timer without reloading the level  -  faster and cleaner.',
      mistake: 'Using <strong>Open Level</strong> to restart between rounds. Reloading the level takes seconds, throws away all variables, and breaks any persistent state you need (like win counts). Store round state in the Game Mode and call a Reset function instead  -  the whole reset can run in under one frame.'
    },
    14: {
      why: 'A <strong>Sequence</strong> node in BeginPlay fires its outputs in order: Enable P1 Input → Enable P2/AI → Show HUD → Start Round 1. This creates a readable entry point where any developer can see the exact initialisation order. Adding a new system (a training mode guide, a crowd manager) means adding one more output pin to the Sequence, not untangling a chain.',
      mistake: 'Naming the fighter in a hardcoded string inside the Blueprint instead of a text input. Even a simple <code>Get Text</code> from a UI field lets the player personalise their experience. Hardcoded names are invisible to players and break the moment someone wants "Player 1" to feel like their character.'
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
