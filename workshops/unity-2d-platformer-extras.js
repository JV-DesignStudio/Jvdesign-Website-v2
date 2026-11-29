/* unity-2d-platformer-extras.js
   Boot.dev-beaters: stuck timer, 5 moves ticks, share card.
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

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
      li.style.opacity = moveDone[stage] ? '0.6' : '1';
      try { localStorage.setItem(MOVES_KEY, JSON.stringify(moveDone)); } catch (e) {}
    };
    li.style.opacity = moveDone[stage] ? '0.6' : '1';
    li.style.position = 'relative';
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
