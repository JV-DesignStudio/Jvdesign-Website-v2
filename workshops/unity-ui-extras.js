/* unity-ui-extras.js
   Boot.dev-beaters: fold-outs (static DOM inject), stuck timer,
   5 Moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* ── STEP FOLD-OUTS ───────────────────────────────────────── */
  var INSIGHTS = {
    1: {
      why: 'The Canvas is Unity\'s 2D drawing surface that always renders on top of the 3D scene. <strong>Screen Space - Overlay</strong> mode means UI elements are sized in pixels and stretch to fill the display regardless of camera position. <strong>Anchors</strong> pin each element to a point on the Canvas so it stays in the right corner at any resolution.',
      mistake: 'Setting pixel-precise positions without anchors. The design looks perfect at 1920×1080 and breaks on a 1280×720 laptop because absolute positions don\'t scale. Set the anchor preset first (bottom-left, top-right, etc.) then adjust the offset -- that way the layout adapts to any screen size.'
    },
    2: {
      why: 'A Button\'s <strong>OnClick()</strong> event in the Inspector is a serialised delegate -- Unity stores the target object and method name so the wiring survives recompile and play-mode toggle. The Button calls your method without you writing any event-listener boilerplate.',
      mistake: 'Referencing scene objects directly in a Button\'s OnClick() through a Prefab. Serialised references to scene objects are lost when the Prefab is instantiated fresh. Wire buttons to their scripts at runtime in <code>Awake()</code> (<code>button.onClick.AddListener(MethodName)</code>) if the UI object lives in a Prefab, or use the Inspector for scene objects only.'
    },
    3: {
      why: '<code>Time.timeScale = 0</code> stops all Update and physics ticks instantly. The menu canvas is excluded because it uses <code>unscaledDeltaTime</code> (or no Update at all) for its own animations. Setting <code>timeScale</code> back to 1 unpauses everything atomically.',
      mistake: 'Opening the pause menu but forgetting to disable player input. With <code>timeScale = 0</code> the character freezes, but input still fires -- the player can queue up a jump that triggers the moment they unpause. Set a global <code>isPaused</code> flag and check it at the top of any input-reading Update.'
    },
    4: {
      why: 'A Slider\'s <code>onValueChanged</code> event fires every frame the user drags, passing the current float value. Connecting it directly to <code>AudioListener.volume</code> (a 0--1 float) makes the slider a live volume knob with zero extra code -- no polling loop needed.',
      mistake: 'Setting the slider\'s default value in code before wiring its listener. The assignment fires <code>onValueChanged</code> immediately with the starting value, triggering whatever action you have wired (e.g. <code>AudioListener.volume = 0</code>). Set <code>slider.SetValueWithoutNotify(savedValue)</code> when restoring settings to avoid the spurious event.'
    },
    5: {
      why: '<code>PlayerPrefs</code> stores key-value pairs (string, int, float) in the system registry (Windows) or plist (Mac/iOS). <code>PlayerPrefs.Save()</code> flushes to disk immediately; without it, data is written on graceful quit but lost on a crash. Use it for small per-user preferences -- never for large data or anything sensitive.',
      mistake: 'Loading PlayerPrefs in <code>Awake</code> before the UI elements are initialised. If another <code>Awake</code> creates the sliders and yours runs first, the references are null. Use <code>Start()</code> for loading saved values, since <code>Start</code> runs after all <code>Awake</code> calls have completed.'
    },
    6: {
      why: 'A scene-transition fade uses a full-screen black Panel with a <code>CanvasGroup</code>. <code>CanvasGroup.alpha</code> goes from 0 to 1 (fade out) or 1 to 0 (fade in) in a coroutine using <code>Lerp</code>. Loading the new scene mid-fade (while alpha is 1) hides the loading pop and makes the transition feel seamless.',
      mistake: 'Loading the next scene before the fade-out coroutine finishes. <code>SceneManager.LoadScene</code> is synchronous -- it unloads the current scene immediately, destroying the coroutine running the fade. Use <code>LoadSceneAsync</code> and <code>allowSceneActivation = false</code>; set it to true only when <code>alpha</code> reaches 1.'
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
    if (!active || active.querySelector('.ui-stuck-hint')) return;
    var el = document.createElement('div');
    el.className = 'callout tip wsi-callout-green ui-stuck-hint';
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
  var MOVES_KEY = 'jvds-5moves-unity-ui';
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
        '🎨 I just built a full UI system in Unity! Canvas, anchors, buttons, ' +
        'pause menu, sliders, PlayerPrefs and scene transitions. 6 steps, Level ' + lvl + ', ' + xpVal + ' XP.\n\n' +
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
