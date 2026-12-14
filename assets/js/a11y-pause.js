/* A3502: a small, shared accessibility shell for arcade games that are not
 * endless runners. It adds a keyboard-accessible Pause button, a polite live
 * region for state changes, and a real full-screen pause overlay.
 *
 * If the page already loads game-system.js, it uses GameUI.autoPause so the
 * pause also fires on tab switch. Otherwise it runs the overlay itself.
 * No network, no account, nothing stored.
 */
(function () {
  'use strict';

  var live = document.getElementById('live');
  if (!live) {
    live = document.createElement('p');
    live.id = 'live';
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('aria-atomic', 'true');
    live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
    document.body.appendChild(live);
  }
  function announce(text) {
    try { live.textContent = ''; setTimeout(function () { live.textContent = text; }, 30); } catch (e) {}
  }

  var btn = document.getElementById('pauseBtn');
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'pauseBtn';
    btn.textContent = 'Pause';
    btn.style.cssText = 'position:fixed;top:10px;right:10px;z-index:120;min-height:40px;padding:8px 14px;border:1.5px solid rgba(0,0,0,.25);border-radius:999px;background:#fff;color:#1a1208;font:inherit;font-size:.8rem;font-weight:800;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.18)';
    document.body.appendChild(btn);
  }
  btn.setAttribute('aria-pressed', 'false');
  btn.setAttribute('aria-label', 'Pause game');

  var overlay = null;
  var paused = false;

  function paint() {
    btn.textContent = paused ? 'Resume' : 'Pause';
    btn.setAttribute('aria-pressed', String(paused));
    btn.setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
    document.documentElement.classList.toggle('jvds-game-paused', paused);
    try {
      window.dispatchEvent(new CustomEvent(paused ? 'jvds:pause' : 'jvds:resume'));
    } catch (e) {}
  }

  function showOverlay() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Game paused');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:130;display:flex;align-items:center;justify-content:center;background:rgba(17,24,39,.82);padding:20px;text-align:center';
    overlay.innerHTML = '<div style="background:#fff;color:#1a1208;border-radius:20px;padding:22px 24px;max-width:320px"><b style="display:block;font-size:1.15rem;margin-bottom:6px">Paused</b><span style="display:block;font-size:.9rem;color:#3d3224;margin-bottom:14px">Take your time. The game will wait.</span><button type="button" id="a11yResume" style="min-height:44px;padding:10px 22px;border:0;border-radius:999px;background:#1a1208;color:#fff;font:inherit;font-weight:800;cursor:pointer">Resume</button></div>';
    document.body.appendChild(overlay);
    var resumeBtn = overlay.querySelector('#a11yResume');
    overlay.addEventListener('click', function (e) { if (e.target === overlay) resume(); });
    if (resumeBtn) {
      resumeBtn.addEventListener('click', resume);
      setTimeout(function () { try { resumeBtn.focus(); } catch (e) {} }, 30);
    }
    document.addEventListener('keydown', onKey);
  }

  function hideOverlay() {
    if (overlay) { overlay.remove(); overlay = null; }
    document.removeEventListener('keydown', onKey);
  }

  function onKey(e) {
    if (e.key === 'Escape' && paused) { e.preventDefault(); resume(); }
  }

  var controller = null;

  function pause() {
    if (paused) return;
    paused = true;
    showOverlay();
    paint();
    announce('Game paused.');
  }

  function resume() {
    if (!paused) return;
    paused = false;
    hideOverlay();
    paint();
    announce('Playing again.');
    try { btn.focus(); } catch (e) {}
  }

  // Use the shared engine when it is on the page so a tab switch pauses too.
  if (window.GameUI && typeof window.GameUI.autoPause === 'function') {
    try {
      window.GameUI.autoPause({
        pause: function () { paused = true; paint(); announce('Game paused.'); return true; },
        resume: function () { paused = false; paint(); announce('Playing again.'); }
      });
      controller = window.GameUI._autoPauseController || null;
    } catch (e) { controller = null; }
  }

  btn.addEventListener('click', function () {
    if (controller && typeof controller.toggle === 'function') {
      controller.toggle();
      paused = !!controller.paused;
      paint();
      announce(paused ? 'Game paused.' : 'Playing again.');
      return;
    }
    if (paused) resume(); else pause();
  });

  document.addEventListener('visibilitychange', function () {
    if (!controller && document.visibilityState === 'hidden' && !paused) pause();
  });
})();
