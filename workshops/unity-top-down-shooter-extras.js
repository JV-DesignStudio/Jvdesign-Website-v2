/* unity-top-down-shooter-extras.js
   Boot.dev-beaters: fold-outs (monkey-patched renderStep), stuck timer,
   5 Moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* ── STEP FOLD-OUTS ───────────────────────────────────────── */
  var INSIGHTS = {
    1: {
      why: 'The MonoBehaviour lifecycle is Unity\'s core pattern. <code>Start()</code> and <code>Update()</code> are called by Unity\'s engine loop  -  you never wire them yourself. Every behaviour on every GameObject gets its own lifecycle, so components stay decoupled.',
      mistake: 'Creating a script file but not attaching it to a GameObject in the scene. A C# file by itself does nothing in Unity  -  drag it onto the object in the Hierarchy or use <strong>Add Component</strong> in the Inspector.'
    },
    2: {
      why: '<code>public</code> variables appear in the Inspector so you can tweak values without recompiling. This is Unity\'s way of separating data from code  -  a designer can adjust <code>moveSpeed</code> without touching the script.',
      mistake: 'Forgetting the <code>f</code> suffix on float literals (<code>5</code> instead of <code>5f</code>). C# treats bare <code>5</code> as an <code>int</code>; assigning it to a <code>float</code> usually works but <code>5f</code> is explicit and prevents "cannot implicitly convert" errors in stricter contexts.'
    },
    3: {
      why: '<code>Time.deltaTime</code> is the number of seconds since the last frame  -  typically ~0.016 at 60 fps. Multiplying speed by it converts "units per frame" into "units per second", making movement consistent regardless of frame rate.',
      mistake: 'Putting expensive calls inside <code>Update()</code> that only need to run occasionally. <code>FindObjectOfType()</code> every frame searches the entire scene  -  cache the reference in <code>Start()</code> once instead.'
    },
    4: {
      why: '<code>Input.GetAxis()</code> returns a smooth −1 to 1 value for keyboard and controller input. Normalising the vector before scaling prevents diagonal movement being √2 (≈1.41×) faster than cardinal movement  -  a classic game-dev trap.',
      mistake: 'Moving a physics-based object with <code>transform.position +=</code>. If the ship has a Rigidbody2D, use <code>rb.MovePosition()</code> or <code>rb.velocity</code>  -  overriding <code>transform.position</code> bypasses the physics engine and can cause tunnelling through colliders.'
    },
    5: {
      why: 'Chaining conditions with <code>&&</code> expresses the firing rule in one readable line: key held AND timer ready AND player alive. Without the fire timer, <code>Update()</code> would call <code>Shoot()</code> 60 times per second, spawning hundreds of bullets.',
      mistake: 'Using <code>Input.GetKeyDown()</code> instead of <code>Input.GetKey()</code> for held-fire. <code>GetKeyDown</code> only fires on the first frame of a keypress; <code>GetKey</code> fires every frame the key stays down  -  required for auto-fire.'
    },
    6: {
      why: '<code>Instantiate()</code> creates a live copy of a Prefab at runtime. The Prefab holds the sprite, collider and script together  -  change the Prefab once and every spawned bullet updates automatically, without editing each individual instance.',
      mistake: 'Not destroying off-screen bullets. Each <code>Instantiate()</code> call adds a new GameObject; they accumulate indefinitely and slow the game down. Always <code>Destroy(gameObject)</code> when it goes off screen, or use object pooling for high fire rates.'
    },
    7: {
      why: 'Each GameObject gets its own <em>instance</em> of the script, with its own variables. Killing one enemy decrements that enemy\'s health only  -  not a shared global. This is OOP in practice: identical template, independent data per object.',
      mistake: 'Calling <code>FindWithTag()</code> in <code>Update()</code> every frame. It searches the entire scene and is expensive at any scale. Find the player reference in <code>Start()</code> once and store it in a private field.'
    },
    8: {
      why: 'Unity\'s physics engine checks collisions for you every fixed frame. <code>OnTriggerEnter2D</code> fires automatically when two trigger volumes overlap  -  far cheaper than manual distance checks in <code>Update()</code>. <code>GetComponent&lt;T&gt;()</code> reaches any script on the colliding object.',
      mistake: 'Forgetting to tick <strong>Is Trigger</strong> on the bullet\'s Collider2D. A regular (non-trigger) collider causes physical bouncing instead of passing through and reporting the event. Both objects also need a Collider2D; at least one needs a Rigidbody2D.'
    },
    9: {
      why: '<code>StartCoroutine()</code> runs a function that can pause (<code>yield return</code>) without freezing the game  -  unlike <code>Thread.Sleep()</code>. <code>IEnumerator</code> is C#\'s iterator protocol; Unity\'s coroutine runner calls <code>MoveNext()</code> each frame until the yield condition is met.',
      mistake: 'Starting the same coroutine multiple times without stopping it. Each <code>StartCoroutine(SpawnWaves())</code> call adds an independent copy  -  two calls means two wave spawners. Store the return value and call <code>StopCoroutine()</code> before restarting.'
    },
    10: {
      why: 'The three scripts connect through Unity\'s event system: MonoBehaviour lifecycle (Start/Update), Prefab spawning (Instantiate), and physics messages (OnTriggerEnter2D). These patterns repeat in every Unity game regardless of genre.',
      mistake: 'Shipping without a GameManager. Without one, resetting the game means reloading the entire scene and losing any unsaved state. A simple static GameManager with <code>DontDestroyOnLoad</code> persists score and lives between scenes.'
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
    if (!body || body.querySelector('.tds-stuck-hint')) return;
    var el = document.createElement('div');
    el.className = 'callout tip wsi-callout-green tds-stuck-hint';
    el.innerHTML =
      '<div class="callout-icon">💡</div>' +
      '<div><strong>Stuck?</strong> Try the <em>Why does this work?</em> fold-out above, ' +
      'or re-read the concept boxes  -  the answer is usually right there!</div>';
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
  var MOVES_KEY = 'jvds-5moves-unity-top-down-shooter';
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
        '🎮 I just built a Top-Down Shooter in Unity! MonoBehaviour, variables, Input, ' +
        'Instantiate(), enemy AI, collisions and coroutines. 10 steps, Level ' + lvl + ', ' + xpVal + ' XP.\n\n' +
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
