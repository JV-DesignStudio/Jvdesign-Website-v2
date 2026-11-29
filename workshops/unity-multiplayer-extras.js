/* unity-multiplayer-extras.js
   Boot.dev-beaters: fold-outs (static DOM inject), stuck timer,
   5 Moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* ── STEP FOLD-OUTS ───────────────────────────────────────── */
  var INSIGHTS = {
    1: {
      why: 'Unity Netcode for GameObjects layers a network model on top of the normal scene. Every object on the network is owned by exactly one client (or the server); only the owner can write to its <code>NetworkVariable</code>s. The server is the authority -- it validates moves and fires RPCs to all clients to keep everyone in sync.',
      mistake: 'Installing Netcode from the Package Manager but forgetting to add the <strong>NetworkManager</strong> component to a scene GameObject. Without a NetworkManager nothing can start -- there is no host to join, no transport layer, and all <code>NetworkBehaviour</code> scripts silently do nothing.'
    },
    2: {
      why: 'A networked player prefab has a <code>NetworkObject</code> component (assigns a unique network id) and a <code>NetworkBehaviour</code> script (inherits network lifecycle). <code>IsOwner</code> returns true only on the machine that owns the object, so each player controls only their own character and ignores input for everyone else.',
      mistake: 'Reading input for all spawned players instead of gating it behind <code>if (!IsOwner) return;</code>. Without the owner check, every client drives every player simultaneously -- all characters mirror one player\'s input, moving in a confused pack. The <code>IsOwner</code> guard is the single most important line in any networked player script.'
    },
    3: {
      why: 'Running two editor instances (or a build + editor) on the same machine lets one act as host and one as client over localhost. This is the fastest way to test multiplayer without a second computer. The host runs both server logic and a local client; the joining instance is a pure client.',
      mistake: 'Testing with only one window. With a single instance there is no second client to synchronise, so desync bugs, ownership errors and RPC misses are invisible. Always test with at least two instances -- host and one client -- before adding more.'
    },
    4: {
      why: '<code>NetworkVariable&lt;T&gt;</code> is a value that is automatically synchronised from server to all clients whenever it changes. The server writes to it; clients read it. <code>OnValueChanged</code> fires on every client when the server updates the value, making it the right place to update UI or trigger sounds.',
      mistake: 'Trying to write to a <code>NetworkVariable</code> from a client. The default permission is <strong>ServerWrite</strong>; a client write silently fails. Send an RPC to the server asking it to change the value instead, or change the permission to <strong>Everyone</strong> for simple cases like a client\'s own colour choice.'
    },
    5: {
      why: 'RPCs are remote procedure calls -- methods that execute on a different machine. <code>[ServerRpc]</code> runs on the server when any client calls it (great for validated actions). <code>[ClientRpc]</code> runs on all clients when the server calls it (great for effects like explosions or score popups that everyone should see).',
      mistake: 'Calling a <code>[ServerRpc]</code> from the server itself expecting it to execute again on the server. The call is a no-op if the caller is already the server -- it only travels across the network when called by a client. If you need a method to run on the server regardless of who calls it, use a plain method and call it directly on the server path.'
    },
    6: {
      why: 'A minimal networked game ties together all the patterns: <code>NetworkObject</code> spawning, <code>IsOwner</code> input gates, <code>NetworkVariable</code> for shared state (score, health), and RPCs for events (hit, win). Every larger multiplayer game is built from these same four building blocks.',
      mistake: 'Trying to add every game feature before the network layer is stable. Networking multiplies bugs -- a local bug that only sometimes reproduces becomes a race condition between two machines. Build the simplest possible synced loop first (move, collide, score), verify it with two clients, then add features one at a time.'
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
    var active = document.querySelector('.step-card.active-step .step-body, .step-card.open .step-body');
    if (!active || active.querySelector('.mp-stuck-hint')) return;
    var el = document.createElement('div');
    el.className = 'callout tip wsi-callout-green mp-stuck-hint';
    el.innerHTML =
      '<div class="callout-icon">💡</div>' +
      '<div><strong>Stuck?</strong> Try the <em>Why does this work?</em> fold-out above, ' +
      'or re-read the concept boxes -- the answer is usually right there!</div>';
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
  var MOVES_KEY = 'jvds-5moves-unity-multiplayer';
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
        '🌐 I just completed the full Unity series at JVDesignStudio! ' +
        '8 episodes -- Pong to real-time multiplayer with Netcode, host/client, ' +
        'NetworkVariables and RPCs. Level ' + lvl + ', ' + xpVal + ' XP.\n\n' +
        'All free at jvdesignstudio.co.uk 🦊🏆';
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
