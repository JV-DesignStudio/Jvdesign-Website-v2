/* unity-action-rpg-extras.js
   Boot.dev-beaters: fold-outs (static DOM inject), stuck timer,
   5 Moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* ── STEP FOLD-OUTS ───────────────────────────────────────── */
  var INSIGHTS = {
    1: {
      why: 'Moving a 2D character with <code>Rigidbody2D.linearVelocity</code> lets the physics engine handle wall sliding and collisions automatically. <code>Vector2.normalized</code> caps the diagonal speed at 1 (not √2), which is the classic fix for "diagonal is faster than cardinal" bug.',
      mistake: 'Reading input and applying physics in the same method. Input updates every frame; the physics engine steps on a fixed interval (<code>FixedUpdate</code>). Moving in <code>Update</code> causes stuttering at different frame rates. Always read input in <code>Update</code>, apply velocity in <code>FixedUpdate</code>.'
    },
    2: {
      why: 'The Animator Controller is a state machine where each state plays a clip. Parameters (like <code>MoveX</code> and <code>MoveY</code>) drive transitions automatically. Setting <code>animator.SetFloat("MoveX", input.x)</code> every frame keeps the state machine in sync with zero extra logic.',
      mistake: 'Setting animation parameters only when input changes (e.g. inside an <code>if</code> block). The Animator reads parameters every tick; if you skip frames the transitions can get stuck in a half-triggered state. Set all movement parameters unconditionally every <code>Update</code>.'
    },
    3: {
      why: 'A sword hitbox is a Trigger Collider that is only enabled during the swing frames. Enabling it on attack start and disabling it on attack end means no extra raycasts or overlap checks are needed -- the physics engine reports <code>OnTriggerEnter2D</code> automatically when an enemy enters the active zone.',
      mistake: 'Keeping the hitbox collider enabled all the time. The sword would deal damage just by touching an enemy while sheathed, and enemies could be knocked back whenever the player walks near them. Enable the collider in the attack animation\'s start event, disable it in the end event.'
    },
    4: {
      why: 'Enemy AI chases the player by normalising the direction vector each frame and setting <code>rb.linearVelocity</code>. Knockback is a one-off impulse (<code>rb.AddForce</code>) applied in the direction away from the hit source. Combining both in one <code>EnemyController</code> script keeps the AI self-contained.',
      mistake: 'Applying knockback by directly setting <code>rb.linearVelocity</code> to the knockback direction. The next <code>FixedUpdate</code> the AI immediately overwrites that velocity with its chase velocity, so knockback vanishes in one frame. Use <code>AddForce(Impulse)</code> and lock AI input for a brief window using a <code>knockbackTimer</code>.'
    },
    5: {
      why: 'Invincibility frames (i-frames) are a brief window after taking damage during which the player cannot take damage again. Without them a single enemy touch triggers dozens of damage events per second. A simple <code>isInvincible</code> bool and a coroutine timer (or <code>Time.time</code> check) is all that is needed.',
      mistake: 'Applying damage in <code>OnTriggerStay2D</code> instead of <code>OnTriggerEnter2D</code>. <code>Stay</code> fires every physics tick the player overlaps the enemy -- that is 50 hits per second without i-frames. Use <code>Enter</code> so damage triggers once per collision event, then apply i-frames to prevent re-entry.'
    },
    6: {
      why: '<code>SceneManager.LoadScene()</code> unloads the current scene and loads a new one, persisting only <code>DontDestroyOnLoad</code> objects (like a GameManager singleton). Passing data between scenes through a static class or a singleton avoids the complexity of serialising state to disk for a simple slice.',
      mistake: 'Storing scene-to-scene data in a local script variable and expecting it to survive a scene load. All scene objects are destroyed when <code>LoadScene</code> runs. Store persistent data in a <code>DontDestroyOnLoad</code> GameManager, in <code>PlayerPrefs</code>, or in a static class -- never in a component on a scene object.'
    }
  };

  function injectFoldouts() {
    document.querySelectorAll('.step-card[data-step]').forEach(function (card) {
      var stepNum = parseInt(card.dataset.step, 10);
      var d = INSIGHTS[stepNum];
      if (!d) return;
      var body = card.querySelector('.step-body');
      if (!body) return;
      var anchor =
        body.querySelector('.concept-fill') ||
        body.querySelector('.quiz-gate') ||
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
      if (anchor) {
        body.insertBefore(tmp.firstChild, anchor);
      } else {
        body.appendChild(tmp.firstChild);
      }
    });
  }

  /* ── STUCK TIMER ─────────────────────────────────────────── */
  var stuckTimer = null;
  var STUCK_SECONDS = 90;

  function resetStuckTimer() {
    if (stuckTimer) clearTimeout(stuckTimer);
    stuckTimer = setTimeout(showStuckHint, STUCK_SECONDS * 1000);
  }

  function showStuckHint() {
    var builder = document.getElementById('builder') || document.querySelector('main');
    if (!builder) return;
    var active = builder.querySelector('.step-card.active-step .step-body, .step-card.open .step-body');
    if (!active || active.querySelector('.arpg-stuck-hint')) return;
    var el = document.createElement('div');
    el.className = 'callout tip wsi-callout-green arpg-stuck-hint';
    el.innerHTML =
      '<div class="callout-icon">💡</div>' +
      '<div><strong>Stuck?</strong> Try the <em>Why does this work?</em> fold-out above, ' +
      'or re-read the concept boxes  -  the answer is usually right there!</div>';
    active.appendChild(el);
  }

  function attachStuckReset() {
    var builder = document.getElementById('builder') || document.querySelector('main');
    if (!builder) return;
    ['click', 'keydown'].forEach(function (evt) {
      builder.addEventListener(evt, resetStuckTimer, { passive: true });
    });
  }

  /* ── 5 MOVES TICKS ───────────────────────────────────────── */
  var MOVES_KEY = 'jvds-5moves-unity-action-rpg';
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
        li.style.opacity = moveDone[stage] ? '0.6' : '1';
        try { localStorage.setItem(MOVES_KEY, JSON.stringify(moveDone)); } catch (e) {}
      };
      li.style.opacity = moveDone[stage] ? '0.6' : '1';
      li.style.position = 'relative';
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
        '⚔️ I just built an Action RPG in Unity! 8-way movement, animation states, ' +
        'hitbox combat, enemy AI, hearts and i-frames, and scene flow. 6 steps, Level ' + lvl + ', ' + xpVal + ' XP.\n\n' +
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
    injectFoldouts();
    attachStuckReset();
    resetStuckTimer();
    initFiveMovesTicks();
    initShareCard();
  });
})();
