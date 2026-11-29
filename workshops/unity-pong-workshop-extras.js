/* unity-pong-workshop-extras.js
   Boot.dev-beaters: per-step fold-outs, 5 Moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* ── STEP FOLD-OUTS ───────────────────────────────────────── */
  var INSIGHTS = {
    1: {
      why: 'Unity\'s scene-GameObject-Component model makes complex behaviours composable. Instead of one giant class per game object, you snap small scripts together -- the same pattern Hollow Knight\'s devs use at any scale.',
      mistake: 'Picking the wrong template (3D instead of 2D) means your camera is in the wrong projection mode. Always choose <strong>2D (Built-In)</strong> when you create the project -- it\'s hard to fix later.'
    },
    2: {
      why: '<code>Update()</code> runs once per rendered frame; <code>Time.deltaTime</code> is how many seconds that frame took. Multiplying movement by it makes the paddle run at the same speed on 60fps and 30fps machines.',
      mistake: 'Forgetting to <strong>drag the script onto the GameObject</strong>. Creating a script file doesn\'t attach it -- you must drag it onto the object in the Hierarchy or use Add Component in the Inspector.'
    },
    3: {
      why: 'A <code>PhysicsMaterial2D</code> with Bounciness = 1 and Friction = 0 makes the ball conserve its speed on every bounce. Without it, each collision loses a little energy and the ball eventually stops.',
      mistake: 'Not freezing the Z rotation on the ball\'s Rigidbody2D. Without this, the ball spins in 3D space and drifts off-axis over time, leaving the 2D play area.'
    },
    4: {
      why: 'Unity separates detecting a collision from responding to it using the message pattern. <code>OnTriggerEnter2D</code> is called automatically when two trigger volumes overlap -- no polling loop needed.',
      mistake: 'Forgetting to tick <strong>Is Trigger</strong> on the goal collider. A regular collider blocks movement; a trigger lets objects pass through and fires the event.'
    },
    5: {
      why: 'The Game Manager holds shared state (scores, game phase) as a singleton so every script can read it without passing references around. The Canvas renders at a fixed pixel resolution on top of the game view.',
      mistake: 'Placing UI Text as a child of a 2D world object instead of inside a <strong>Canvas</strong>. UI elements must live under a Canvas or they won\'t render correctly on screen.'
    },
    6: {
      why: 'A simple AI paddle moves toward the ball\'s Y position each frame -- imperfect but beatable. Capping its speed below the player\'s ensures it can always lose. This is the same approach used in early arcade AI.',
      mistake: 'Calling <code>Application.Quit()</code> while in the Unity editor -- it only works in a built .exe. In the editor, the Play button is the exit; Quit() just does nothing.'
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
  var MOVES_KEY = 'jvds-5moves-unity-pong-workshop';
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
        '🏓 I just built Pong in Unity! GameObjects, Rigidbody2D physics, C# scripts, scoring and an AI opponent. 6 steps, Level ' + lvl + ', ' + xpVal + ' XP.\n\n' +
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
