/* unity-3d-platformer-extras.js
   Boot.dev-beaters: fold-outs (monkey-patched renderStep), stuck timer,
   5 Moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* ── STEP FOLD-OUTS ───────────────────────────────────────── */
  var INSIGHTS = {
    1: {
      why: 'A 3D project creates a scene with a perspective camera and a default directional light. Choosing <strong>3D (Built-In)</strong> gives you the standard rendering pipeline -- the simplest starting point before you need post-processing or advanced shaders.',
      mistake: 'Picking the wrong render pipeline (URP or HDRP) for a first project. Both are more powerful but add complexity. Stick with Built-In until you know what the extra settings do -- switching pipelines mid-project breaks materials and lighting.'
    },
    2: {
      why: 'Unity\'s scene is a tree of GameObjects. A <code>Renderer</code> draws it, a <code>Collider</code> stops it, a <code>Rigidbody</code> moves it -- but the same GameObject can hold any mix of components. This composition pattern means you build complex behaviour from small, reusable pieces.',
      mistake: 'Stacking too many MonoBehaviour scripts on one GameObject when a single script could hold all related logic. Five tiny scripts on one object is harder to follow than one well-organised script -- keep components cohesive, not granular.'
    },
    3: {
      why: '<code>Start()</code> and <code>Update()</code> are Unity messages -- the engine calls them automatically on every MonoBehaviour. You never create instances yourself or call <code>new PlayerController()</code>. Unity\'s lifecycle handles everything through the component system.',
      mistake: 'Writing logic directly in class-level field initialisers that depends on other GameObjects. Those other objects may not exist yet. Use <code>Start()</code> for any setup that touches the scene, and class-level only for plain default values.'
    },
    4: {
      why: '<code>Input.GetAxis("Horizontal")</code> returns a smoothed −1 to 1 value that works for both keyboard (instant) and controller (gradual) input. <code>GetAxisRaw</code> skips smoothing -- useful when you want snappy grid movement.',
      mistake: 'Reading input inside <code>FixedUpdate()</code>. Input state is captured per rendered frame, not per physics tick, so <code>GetKeyDown</code> can be missed entirely in <code>FixedUpdate</code>. Always read input in <code>Update()</code>, even when you apply movement in <code>FixedUpdate</code>.'
    },
    5: {
      why: '<code>CharacterController</code> handles step-ups, slope limits and skinWidth (a small buffer that prevents jitter against surfaces) without needing a Rigidbody. <code>Move()</code> and <code>SimpleMove()</code> report collision flags like <code>isGrounded</code> after each call, so you can build state machines on top.',
      mistake: 'Putting a Rigidbody on the same object as a CharacterController. They fight for control of the transform each frame, causing stuttering and tunnelling. Use one or the other -- CharacterController for direct movement, Rigidbody for physics-driven objects.'
    },
    6: {
      why: 'CharacterController ignores Unity\'s gravity. You apply gravity manually: accumulate a <code>verticalVelocity</code> variable each frame by subtracting <code>Physics.gravity.y * Time.deltaTime</code>, then pass it to <code>Move()</code>. This gives you full control over fall speed and terminal velocity.',
      mistake: 'Resetting <code>verticalVelocity</code> to zero when grounded instead of to a small negative value (e.g. <code>-2f</code>). Zero means the player is not pressing against the ground each frame, so <code>isGrounded</code> can flicker to false when going down shallow slopes.'
    },
    7: {
      why: 'A jump sets <code>verticalVelocity</code> to a positive value derived from the formula <code>Mathf.Sqrt(jumpHeight * -2 * gravity)</code>. This physics formula means "how fast must I leave the ground to reach <code>jumpHeight</code> metres" -- changing gravity or height automatically updates the launch speed.',
      mistake: 'Checking <code>isGrounded</code> and jumping in <code>FixedUpdate</code>. If you apply the jump force a tick early or late relative to the Input read, the launch speed is inconsistent. Read jump input in <code>Update</code> and store a flag; apply the velocity in <code>Update</code> too if you are using CharacterController.'
    },
    8: {
      why: 'A third-person camera follows the player at a fixed offset then rotates to look at the player position. Using <code>Vector3.SmoothDamp</code> for position and <code>Quaternion.Slerp</code> for rotation gives lag-free following without snapping, which feels less nauseating.',
      mistake: 'Setting the camera as a child of the player GameObject. The camera then inherits every rotation the player makes -- including when the character turns -- causing disorienting spins. Keep the camera as an independent object and move it in <code>LateUpdate</code> (runs after all Updates, so the player has already moved).'
    },
    9: {
      why: 'Unity\'s lighting model: <code>Directional Light</code> simulates the sun and casts shadows across the whole scene. <code>Materials</code> reference a <code>Shader</code> that defines how light interacts with the surface; changing <code>Albedo</code> changes the base colour without touching the shader code.',
      mistake: 'Keeping <code>Auto Generate Lighting</code> on during development. It runs a bake in the background every time you change something, slowing the editor. Disable it and bake manually when you want to check lightmap results.'
    },
    10: {
      why: '<code>OnTriggerEnter</code> fires when two Colliders overlap and at least one is marked <strong>Is Trigger</strong>. The coin\'s collider lets the player pass through while still reporting the event. <code>Destroy(gameObject)</code> removes it instantly from the scene and from memory.',
      mistake: 'Destroying the coin immediately without disabling its renderer first. If the destroy call and the render frame are out of sync you can see a one-frame flash of the coin vanishing. Call <code>gameObject.SetActive(false)</code> first if that matters, or just <code>Destroy</code> and accept the rare flash.'
    },
    11: {
      why: 'The Singleton pattern holds one instance in a static field so any script can read it without keeping a serialised reference. <code>DontDestroyOnLoad</code> keeps the manager alive when you change scenes, preserving score and state across the whole game.',
      mistake: 'Not guarding against duplicate singletons. If you reload a scene that contains the GameManager prefab, a second instance spawns and two managers fight. Add an <code>if (instance != null && instance != this) { Destroy(gameObject); return; }</code> guard in <code>Awake</code>.'
    },
    12: {
      why: '3D enemy AI chases the player by normalising the direction vector each frame and translating along it. <code>NavMeshAgent</code> does this automatically with obstacle avoidance baked in; for a simple chaser, manual <code>transform.Translate</code> is enough and avoids baking a NavMesh.',
      mistake: 'Moving the enemy with <code>transform.position +=</code> when it has a Rigidbody. Direct position changes bypass physics and cause enemies to clip through walls. Use <code>Rigidbody.MovePosition</code> or <code>CharacterController.Move</code> so collisions are detected.'
    },
    13: {
      why: 'A hazard calls <code>TakeDamage()</code> on the player through <code>GetComponent</code>. The hazard knows nothing about the player\'s health system -- it just calls a public method. This decoupling means you can change how damage works in one place (the PlayerHealth script) without touching every hazard.',
      mistake: 'Applying damage every frame while the player stays inside a trigger. Without a damage cooldown (invincibility frames), the player dies instantly. Store a timer and only apply damage once per second, or once per trigger-enter event.'
    },
    14: {
      why: 'A checkpoint stores the player\'s position and respawns them there on death. Using a static reference on the PlayerHealth script (or passing through the GameManager) keeps the respawn logic central -- no messy scene references needed.',
      mistake: 'Saving the checkpoint\'s Transform reference directly instead of copying its position into a <code>Vector3</code>. If the checkpoint later moves (e.g. a moving platform checkpoint), the saved position moves too, respawning the player at the wrong place.'
    },
    15: {
      why: 'The Animator Controller is a state machine. Each state plays a clip; Transitions move between states when <code>Parameters</code> change. You set parameters from code (<code>animator.SetBool("isMoving", true)</code>) and Unity handles the blending -- no manual lerp needed.',
      mistake: 'Triggering animation by directly setting <code>clip</code> on the Animator instead of using Parameters and transitions. Direct clip control bypasses the state machine, so exit conditions and blending are ignored and you get instant pop between poses.'
    },
    16: {
      why: 'A Particle System GameObject emits particles controlled by modules (Emission, Shape, Velocity, Color over Lifetime). Instantiating a Particle Prefab at a world position and destroying it after its duration gives you cheap, flexible bursts with zero ongoing cost.',
      mistake: 'Not setting <code>Stop Action</code> to <strong>Destroy</strong> (or not calling <code>Destroy(ps.gameObject, ps.main.duration)</code>). Particle objects pile up in the Hierarchy, eventually lagging the editor and the build. Always auto-destroy finished particle bursts.'
    },
    17: {
      why: '<code>AudioSource</code> is the emitter attached to a GameObject; <code>AudioClip</code> is the asset. <code>PlayOneShot(clip)</code> fires a one-off sound without interrupting any currently playing clip on the same source, making it ideal for footsteps and jumps.',
      mistake: 'Calling <code>audioSource.Play()</code> on an already-playing source for rapid-fire sounds (footsteps, bullets). It restarts from the beginning every time, causing a cut-off stutter. Use <code>PlayOneShot</code>, or add a cooldown before calling <code>Play</code> again.'
    },
    18: {
      why: 'A blob shadow is a flat dark disc on a Projector or plane that follows the player\'s X/Z but stays on the ground. It is cheap and readable -- players use it to judge where they will land. Real-time shadows from the player\'s mesh are expensive; a blob costs almost nothing.',
      mistake: 'Rayasting for the shadow every <code>Update</code> frame at the same frequency as gameplay logic. Shadow position does not need to update at 60 fps. Run it every 2nd or 3rd frame, or on a fixed interval, to save CPU.'
    },
    19: {
      why: 'Double jump is an additional use of the jump formula, gated by a boolean or counter. Resetting the counter on <code>isGrounded</code> each frame means the player automatically regains the ability when they land -- no special "on land" event needed.',
      mistake: 'Resetting the jump counter inside <code>OnControllerColliderHit</code> instead of checking <code>isGrounded</code>. <code>OnControllerColliderHit</code> fires for <em>any</em> collision (walls, ceilings), which would reset the double jump mid-air when the player brushes a wall.'
    },
    20: {
      why: 'A collectible fires <code>OnTriggerEnter</code>, increments a counter in the GameManager, and destroys itself. Separating the counter (GameManager) from the collectible (self-contained prefab) means you can add 100 more coins without changing the manager.',
      mistake: 'Using <code>FindObjectOfType&lt;GameManager&gt;()</code> inside each collectible\'s trigger. It works but is slow at runtime and fails silently if the manager is missing. Set the reference once -- either as a singleton or via a static event -- so each coin doesn\'t pay the search cost.'
    },
    21: {
      why: 'A moving platform oscillates between two world-space points using <code>Vector3.Lerp</code> or <code>PingPong</code>. The player stays on it because <code>CharacterController.Move</code> moves relative to the world, so you must also move the player by the platform\'s delta each frame.',
      mistake: 'Parenting the player to the platform when they step on. This works for simple cases but breaks when the platform rotates -- the player rotates with it, which is usually wrong for a platformer. Add the platform velocity to the player\'s move vector instead.'
    },
    22: {
      why: 'A spring sets <code>verticalVelocity</code> to a large positive value on trigger enter -- the same mechanism as a jump, just much stronger. No special physics joint is needed; it is just an override of the velocity accumulator.',
      mistake: 'Applying the spring force via <code>Rigidbody.AddForce</code> on a CharacterController character. The CharacterController ignores Rigidbody forces entirely. Apply the force by setting <code>verticalVelocity</code> directly in the player script, called from the spring\'s trigger handler via <code>GetComponent</code>.'
    },
    23: {
      why: 'Unity\'s Canvas renders UI on top of the 3D world in Screen Space -- Overlay mode. <code>TextMeshPro</code> handles text with crisp sub-pixel rendering. Listening to events (coins collected, health changed) rather than polling lets the HUD update only when something changes.',
      mistake: 'Placing the HUD Canvas as a child of the player or camera in world space. It moves with the camera but at game resolution, text becomes tiny or huge depending on distance. Keep Screen Space -- Overlay so it always fills the screen at a fixed pixel size.'
    },
    24: {
      why: 'Unity\'s built-in fog (Window → Rendering → Lighting → Environment tab) applies per-vertex or per-pixel depth fog in one tick box. It hides the draw-distance cutoff and makes the scene feel larger and more atmospheric at almost zero cost.',
      mistake: 'Using Exponential Squared fog with a very low density for mild haze. It applies a squared falloff, so subtle hazes look uneven. Use Linear fog with explicit start/end distances when you need precise control, and Exponential only for heavy effects like thick jungle or snow.'
    },
    25: {
      why: '<code>SceneManager.LoadScene()</code> unloads the current scene and loads a new one. Using an index (0, 1, 2) is reliable; using a string name breaks if you rename the file. Add scenes to the Build Settings list first -- LoadScene only knows about listed scenes.',
      mistake: 'Not calling <code>SceneManager.LoadScene</code> asynchronously for large scenes. The synchronous version freezes the game for the entire load duration. Use <code>LoadSceneAsync</code> and show a progress bar or loading screen so the freeze is not visible to the player.'
    }
  };

  /* ── MONKEY-PATCH renderStep ─────────────────────────────── */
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
        ? '<details class="step-insight step-insight--why"><summary><span class="si-icon">💡</span><span class="si-label">Why does this work?</span></summary><p>' + d.why + '</p></details>'
        : '') +
      (d.mistake
        ? '<details class="step-insight step-insight--mistake"><summary><span class="si-icon">⚠️</span><span class="si-label">Common mistake</span></summary><p>' + d.mistake + '</p></details>'
        : '') +
      '</div>';
    var tmp = document.createElement('div');
    tmp.innerHTML = html;
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(tmp.firstChild, anchor);
    } else {
      body.appendChild(tmp.firstChild);
    }
  }

  /* ── STUCK TIMER ─────────────────────────────────────────── */
  var stuckTimer = null;
  var STUCK_SECONDS = 90;

  function resetStuckTimer() {
    if (stuckTimer) clearTimeout(stuckTimer);
    stuckTimer = setTimeout(showStuckHint, STUCK_SECONDS * 1000);
  }

  function showStuckHint() {
    var body = document.getElementById('stepBody');
    if (!body || body.querySelector('.p3d-stuck-hint')) return;
    var el = document.createElement('div');
    el.className = 'callout tip wsi-callout-green p3d-stuck-hint';
    el.innerHTML =
      '<div class="callout-icon">💡</div>' +
      '<div><strong>Stuck?</strong> Try the <em>Why does this work?</em> fold-out above, ' +
      'or re-read the concept boxes -- the answer is usually right there!</div>';
    body.appendChild(el);
  }

  if (typeof window.goStep === 'function') {
    var _origGoStep = window.goStep;
    window.goStep = function () {
      resetStuckTimer();
      return _origGoStep.apply(this, arguments);
    };
  }

  if (typeof window.doApply === 'function') {
    var _origDoApply = window.doApply;
    window.doApply = function () {
      resetStuckTimer();
      return _origDoApply.apply(this, arguments);
    };
  }

  /* ── 5 MOVES TICKS ───────────────────────────────────────── */
  var MOVES_KEY = 'jvds-5moves-unity-3d-platformer';
  var moveDone = {};

  function initFiveMovesTicks() {
    try { moveDone = JSON.parse(localStorage.getItem(MOVES_KEY) || '{}'); } catch (e) {}
    document.querySelectorAll('.ws-release-stage').forEach(function (li) {
      var stage = li.dataset.stage;
      if (!stage) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'five-moves-tick' + (moveDone[stage] ? ' five-moves-tick--done' : '');
      btn.setAttribute('aria-pressed', moveDone[stage] ? 'true' : 'false');
      btn.setAttribute('aria-label', 'Mark this move done');
      btn.textContent = moveDone[stage] ? '✅' : '☐';
      btn.onclick = function () {
        moveDone[stage] = !moveDone[stage];
        btn.textContent = moveDone[stage] ? '✅' : '☐';
        btn.className = 'five-moves-tick' + (moveDone[stage] ? ' five-moves-tick--done' : '');
        btn.setAttribute('aria-pressed', moveDone[stage] ? 'true' : 'false');
        li.classList.toggle('is-move-done', !!moveDone[stage]);
        try { localStorage.setItem(MOVES_KEY, JSON.stringify(moveDone)); } catch (e) {}
      };
      li.classList.toggle('is-move-done', !!moveDone[stage]);
      /* position and done state come from the stylesheet */
      li.appendChild(btn);
    });
  }

  /* ── SHARE CARD ──────────────────────────────────────────── */
  function initShareCard() {
    var shareBtn = document.getElementById('shareCardBtn');
    var shareOut = document.getElementById('shareCardOut');
    var shareArea = document.getElementById('shareCardText');
    var shareCopy = document.getElementById('shareCardCopy');
    if (!shareBtn) return;
    shareBtn.onclick = function () {
      var lvl = document.getElementById('finalLevel') ? document.getElementById('finalLevel').textContent : '1';
      var xpVal = document.getElementById('finalXp') ? document.getElementById('finalXp').textContent : '0';
      shareArea.value =
        '🎮 I just built a 3D Platformer in Unity! CharacterController, 3D camera, physics, lighting, ' +
        'collectibles, enemies, checkpoints and scene management. 25 steps, Level ' + lvl + ', ' + xpVal + ' XP.\n\n' +
        'Built free at jvdesignstudio.co.uk 🦊';
      shareOut.hidden = false;
      shareArea.select();
    };
    if (shareCopy) {
      shareCopy.onclick = function () {
        try { navigator.clipboard.writeText(shareArea.value); } catch (e) {
          shareArea.select(); document.execCommand('copy');
        }
        shareCopy.textContent = '✅ Copied!';
        setTimeout(function () { shareCopy.textContent = 'Copy'; }, 2000);
      };
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    injectFoldout();
    resetStuckTimer();
    initFiveMovesTicks();
    initShareCard();
  });
})();
