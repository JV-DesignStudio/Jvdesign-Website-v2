/* unity-breakout-workshop-extras.js
   Boot.dev-beaters: per-step fold-outs, 5 Moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* ── STEP FOLD-OUTS ───────────────────────────────────────── */
  var INSIGHTS = {
    1: {
      why: '<code>Input.mousePosition</code> gives screen coordinates; <code>Camera.main.ScreenToWorldPoint()</code> converts them to world space so you can position GameObjects accurately regardless of screen resolution.',
      mistake: 'Moving the paddle without clamping its position. Without bounds, the paddle flies off-screen. Clamp the x (or y) coordinate between the wall positions every frame.'
    },
    2: {
      why: 'A Prefab is Unity\'s reusable blueprint: change the original and every instance updates automatically. Without prefabs, changing 50 bricks would need 50 manual edits in the scene.',
      mistake: 'Editing a brick <strong>instance</strong> in the scene instead of editing the Prefab asset. Changes to an instance don\'t propagate to other bricks -- always use <strong>Open Prefab</strong> to change the shared template.'
    },
    3: {
      why: '<code>Instantiate()</code> creates GameObjects at runtime from a Prefab. Using a nested loop (rows x columns) positions them mathematically -- no manual placing. This is how any grid layout (levels, inventories, boards) works in Unity.',
      mistake: 'Using world-space positions that don\'t account for the brick\'s size. Multiply the grid index by <strong>(brick width + gap)</strong> so bricks don\'t overlap or leave gaps.'
    },
    4: {
      why: '<code>OnCollisionEnter2D</code> fires when the physics engine detects contact between two Rigidbody colliders. Calling <code>Destroy(gameObject)</code> inside it removes the brick and its collider -- the wall shrinks in real time.',
      mistake: 'Calling <code>Destroy(gameObject)</code> from inside <strong>BallController.cs</strong>, which destroys the ball instead of the brick. Use the <code>collision.gameObject</code> reference to destroy only the object you hit.'
    },
    5: {
      why: 'Particle Systems are Unity\'s built-in VFX engine. Instantiating a Particle Prefab at the brick position and auto-destroying it after its duration gives you cheap, flexible explosion effects with no ongoing cost.',
      mistake: 'Not destroying the Particle GameObject after it plays. Particle objects pile up in the Hierarchy, eventually lagging the game. Set Stop Action to <strong>Destroy</strong> or call <code>Destroy(ps, duration)</code>.'
    },
    6: {
      why: '<code>SceneManager.LoadScene(0)</code> reloads the first scene, resetting all GameObjects instantly -- far simpler than writing manual reset logic for every variable. The Singleton pattern (a static <code>instance</code> field) lets any script find the manager without a serialized reference.',
      mistake: 'Not deciding upfront whether the Game Manager should survive scene reloads. If you want a fresh start, let it be destroyed and recreated. If you want it to persist, add <code>DontDestroyOnLoad(gameObject)</code> -- but only one, or duplicates stack up.'
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    insertFoldouts();
    initFiveMovesTicks();
    initShareCard();
  });

  function insertFoldouts() {
    document.querySelectorAll('.step-card[data-step]').forEach(function (card) {
      var n = parseInt(card.dataset.step, 10);
      var d = INSIGHTS[n];
      if (!d) return;
      var body = card.querySelector('.step-body');
      if (!body) return;
      var anchor = body.querySelector('.concept-fill') || body.querySelector('.quiz-gate');
      var html =
        '<div class="step-insights">' +
        (d.why ? '<details class="step-insight step-insight--why"><summary><span class="si-icon">💡</span><span class="si-label">Why does this work?</span></summary><p>' + d.why + '</p></details>' : '') +
        (d.mistake ? '<details class="step-insight step-insight--mistake"><summary><span class="si-icon">⚠️</span><span class="si-label">Common mistake</span></summary><p>' + d.mistake + '</p></details>' : '') +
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

  /* ── 5 MOVES TICKS ───────────────────────────────────────── */
  var MOVES_KEY = 'jvds-5moves-unity-breakout-workshop';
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
        '🧱 I just built Breakout in Unity! Prefabs, Instantiate(), physics bounces, particles and a game manager. 6 steps, Level ' + lvl + ', ' + xpVal + ' XP.\n\n' +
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
})();
