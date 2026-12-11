/* unity-2d-platformer-extras.js
   Boot.dev-beaters: fold-outs (monkey-patched renderStep), stuck timer,
   5 Moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* ── STEP FOLD-OUTS ───────────────────────────────────────── */
  var INSIGHTS = {
    1: {
      why: 'The MonoBehaviour lifecycle is Unity\'s core pattern. <code>Start()</code> and <code>Update()</code> are called by Unity\'s engine loop -- you never wire them yourself. Every behaviour on every GameObject gets its own lifecycle, so components stay decoupled.',
      mistake: 'Creating a script file but not attaching it to a GameObject in the scene. A C# file by itself does nothing in Unity -- drag it onto the object in the Hierarchy or use <strong>Add Component</strong> in the Inspector.'
    },
    2: {
      why: '<code>Rigidbody2D</code> hands movement over to Unity\'s physics engine. <code>velocity</code> and <code>AddForce</code> work in physics-world units; the engine resolves collisions automatically every <code>FixedUpdate</code> tick. You describe what you want; physics works out how.',
      mistake: 'Setting <code>Rigidbody2D.gravityScale</code> to 0 and forgetting to re-enable it. With gravity off, the character floats and jump never comes down. Keep gravity at 1 (default) for a platformer; use <code>velocity.y</code> manipulation to control jump height instead.'
    },
    3: {
      why: '<code>Input.GetAxis("Horizontal")</code> returns -1 to 1 smoothed across keyboard and controller. Multiplying by speed and <code>Time.deltaTime</code> turns "units per frame" into "units per second", making movement consistent at any frame rate.',
      mistake: 'Moving a physics object with <code>transform.position +=</code>. Overriding the transform bypasses the physics engine -- the character teleports through colliders. Use <code>rb.velocity</code> or <code>rb.MovePosition</code> so the engine can detect and resolve collisions.'
    },
    4: {
      why: 'A ground check detects when the player is touching a surface. Casting a small <code>Physics2D.OverlapCircle</code> at the character\'s feet, filtered by a Ground layer, is reliable and cheap. Gating the jump behind this check prevents infinite mid-air jumping.',
      mistake: 'Using a Raycast for the ground check and placing it exactly at the character\'s center. The ray misses when the character is slightly overlapping a slope or tile edge. Use <code>OverlapCircle</code> with a small radius at the feet position for more tolerant detection.'
    },
    5: {
      why: 'The Animator Controller is a state machine. Each state plays a clip; a <code>Parameter</code> (bool, float, int) drives transitions. Setting <code>animator.SetBool("isGrounded", isGrounded)</code> every frame keeps the state machine in sync automatically -- no manual clip switching needed.',
      mistake: 'Setting animation parameters only when input changes. The Animator reads parameters every tick; if you skip frames the transitions can get stuck. Set all movement parameters unconditionally every <code>Update</code>.'
    },
    6: {
      why: '<code>OnTriggerEnter2D</code> fires when two Collider2D shapes overlap and at least one is marked <strong>Is Trigger</strong>. The coin\'s trigger collider lets the player pass through while still reporting the event. Destroy removes the coin from the scene and from memory instantly.',
      mistake: 'Destroying the collectible inside <code>OnTriggerStay2D</code> instead of <code>OnTriggerEnter2D</code>. <code>Stay</code> fires every frame the player overlaps it -- if destroy hasn\'t processed yet you can collect the same coin multiple times. Use <code>Enter</code> so the event fires once.'
    },
    7: {
      why: 'Cinemachine\'s Virtual Camera follows a target automatically, with built-in damping and confiner support. It runs in <code>LateUpdate</code> (after all character movement) so the view never lags behind the player\'s position by a frame.',
      mistake: 'Setting the Main Camera as a child of the player GameObject. When the player rotates the camera rotates with it -- great for third-person, bad for a 2D platformer where the camera should stay upright. Keep the camera independent and use Cinemachine or a follow script in <code>LateUpdate</code>.'
    },
    8: {
      why: '<code>OnCollisionEnter2D</code> fires when two solid Collider2D shapes make contact. Unlike triggers, physics collision also applies forces and resolves overlap. <code>other.gameObject.CompareTag("Enemy")</code> is faster than <code>other.gameObject.tag == "Enemy"</code> as it avoids a string allocation.',
      mistake: 'Applying damage in <code>OnCollisionStay2D</code>. It fires every physics tick the player is in contact -- without invincibility frames the player loses all health in under a second. Use <code>OnCollisionEnter2D</code> (fires once per contact) and add an i-frame cooldown.'
    },
    9: {
      why: '<code>SceneManager.LoadScene()</code> unloads the current scene and loads a new one. Using build indices (0, 1, 2) is reliable; string names break if you rename the file. Add scenes to the Build Settings list first -- LoadScene only knows about listed scenes.',
      mistake: 'Calling <code>LoadScene</code> from an Update loop without a guard. If the trigger that calls it fires every frame before the scene loads, you queue up dozens of load requests. Guard with a bool (<code>if (levelLoading) return; levelLoading = true;</code>) so the call fires only once.'
    },
    10: {
      why: 'The completed platformer demonstrates the full Unity 2D loop: physics (Rigidbody2D), input (Input.GetAxis), animation (Animator), events (OnTriggerEnter2D, OnCollisionEnter2D), camera (Cinemachine), and scene management (SceneManager). Every 2D Unity game is built from these same patterns.',
      mistake: 'Not adding a GameManager before the project is "done". Without one, tracking lives, score and scene flow requires reloading the scene and losing state. A simple <code>DontDestroyOnLoad</code> GameManager added now saves a painful retrofit later.'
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
    if (anchor && anchor.parentNode) { anchor.parentNode.insertBefore(tmp.firstChild, anchor); }
    else { body.appendChild(tmp.firstChild); }
  }

  document.addEventListener('DOMContentLoaded', function () { injectFoldout(); });

  /* ── STUCK TIMER ─────────────────────────────────────────── */
  var stuckTimer = null;

  function resetStuck() {
    clearTimeout(stuckTimer);
    stuckTimer = setTimeout(function () {
      var bar = document.getElementById('outputBar');
      if (!bar || bar.dataset.stuckShown) return;
      bar.dataset.stuckShown = '1';
      bar.innerHTML = '🔧 <strong>Taking a moment?</strong> Try the <strong>Stuck on this step?</strong> button below, or scroll up for the ref pack download.';
    }, 90000);
  }

  /* Monkey-patch global functions from the main inline script.
     goStep and doApply are function declarations → on window. */
  var _origGoStep = window.goStep;
  if (typeof _origGoStep === 'function') {
    window.goStep = function (i) {
      _origGoStep(i);
      var bar = document.getElementById('outputBar');
      if (bar) delete bar.dataset.stuckShown;
      resetStuck();
    };
  }

  var _origDoApply = window.doApply;
  if (typeof _origDoApply === 'function') {
    window.doApply = function () {
      clearTimeout(stuckTimer);
      _origDoApply();
    };
  }

  resetStuck(); // start for step 1

  /* ── 5 MOVES TICKS ───────────────────────────────────────── */
  var MOVES_KEY = 'jvds-5moves-unity-2d-platformer';
  var moveDone = {};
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

  /* ── SHARE CARD ──────────────────────────────────────────── */
  var shareBtn = document.getElementById('shareCardBtn');
  var shareOut = document.getElementById('shareCardOut');
  var shareArea = document.getElementById('shareCardText');
  var shareCopy = document.getElementById('shareCardCopy');

  if (shareBtn) {
    shareBtn.onclick = function () {
      var lvl = document.getElementById('finalLevel') ? document.getElementById('finalLevel').textContent : '1';
      var xpVal = document.getElementById('finalXp') ? document.getElementById('finalXp').textContent : '0';
      shareArea.value =
        '🎮 I just built a 2D Platformer in Unity! Rigidbody2D physics, jump mechanics, ' +
        'collectibles, enemies & scene management. 10 steps, Level ' + lvl + ', ' + xpVal + ' XP.\n\n' +
        'Built free at jvdesignstudio.co.uk 🦊';
      shareOut.hidden = false;
      shareArea.select();
    };
  }

  if (shareCopy) {
    shareCopy.onclick = function () {
      try { navigator.clipboard.writeText(shareArea.value); } catch (e) {
        shareArea.select(); document.execCommand('copy');
      }
      shareCopy.textContent = '✅ Copied!';
      setTimeout(function () { shareCopy.textContent = 'Copy'; }, 2000);
    };
  }
})();
