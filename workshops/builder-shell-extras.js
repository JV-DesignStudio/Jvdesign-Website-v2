/* workshops/builder-shell-extras.js (A3468)
 *
 * The 3D Builder shell (workshops/3d-builder.html) mounts each builder as a
 * module and tears it down on preset switch. The legacy builder-extras.js was
 * written for the old standalone pages (global renderer/scene, old save keys,
 * a blocking welcome modal, old page filenames) and is unsafe to load here.
 *
 * This file gives the modules the globals they actually call, scoped to the
 * active preset:
 *   builderPushUndo / builderUndo / builderRedo
 *   builderScheduleAutoSave / builderLoadAutoSave / builderFlushAutoSave
 *   builderTrack / builderGetAnalytics
 *
 * It also adds Ctrl+Z / Ctrl+Shift+Z, F for fullscreen and ? for the keyboard
 * shortcut sheet, and saves as the learner edits (not only on Apply).
 */
(function () {
  'use strict';

  var PRESET = 'builder';
  var undoStack = [];
  var redoStack = [];
  var saveTimer = null;
  var restoring = false;

  function key(kind) { return 'jvds-' + kind + '-' + PRESET; }

  function getState() {
    try { return window._builderGetState ? window._builderGetState() : null; } catch (e) { return null; }
  }

  function applyState(state) {
    var fn = window._builderSetState || window._builderApplyState;
    if (!fn || !state) return false;
    restoring = true;
    try { fn(state); return true; }
    catch (e) { return false; }
    finally { setTimeout(function () { restoring = false; }, 0); }
  }

  function writeAutoSave(kind) {
    var state = getState();
    if (!state) return false;
    state._autosaveTime = Date.now();
    try { localStorage.setItem(kind, JSON.stringify(state)); return true; }
    catch (e) { return false; }
  }

  function toast(message) {
    try {
      if (window.jvHUD && typeof window.jvHUD.showToast === 'function') {
        window.jvHUD.showToast('💾', message);
        return;
      }
    } catch (e) { /* fall through */ }
    var el = document.getElementById('bsToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'bsToast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(el._hide);
    el._hide = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* ----- Auto-save ----- */
  window.builderScheduleAutoSave = function () {
    if (restoring) return;
    var target = key('autosave');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { writeAutoSave(target); }, 1200);
  };

  window.builderFlushAutoSave = function () {
    clearTimeout(saveTimer);
    saveTimer = null;
    return writeAutoSave(key('autosave'));
  };

  window.builderLoadAutoSave = function () {
    try {
      var raw = localStorage.getItem(key('autosave'));
      if (!raw) return false;
      var state = JSON.parse(raw);
      if (!state || !state._autosaveTime) return false;
      if (Date.now() - state._autosaveTime > 86400000) return false;
      return applyState(state);
    } catch (e) { return false; }
  };

  window.builderClearAutoSave = function () {
    try { localStorage.removeItem(key('autosave')); } catch (e) {}
  };

  /* ----- Undo / redo ----- */
  window.builderPushUndo = function () {
    var state = getState();
    if (!state) return;
    try {
      undoStack.push(JSON.stringify(state));
      if (undoStack.length > 60) undoStack.shift();
      redoStack.length = 0;
    } catch (e) {}
  };

  window.builderUndo = function () {
    if (!undoStack.length) return false;
    var current = getState();
    if (current) redoStack.push(JSON.stringify(current));
    return applyState(JSON.parse(undoStack.pop()));
  };

  window.builderRedo = function () {
    if (!redoStack.length) return false;
    var current = getState();
    if (current) undoStack.push(JSON.stringify(current));
    return applyState(JSON.parse(redoStack.pop()));
  };

  /* ----- Local event tracking (was builderTrack in the legacy extras) ----- */
  window.builderTrack = function (event, data) {
    try {
      var list = JSON.parse(localStorage.getItem('jvds-builder-analytics') || '[]');
      list.push({ event: event, data: data || {}, preset: PRESET, time: Date.now() });
      if (list.length > 200) list = list.slice(-200);
      localStorage.setItem('jvds-builder-analytics', JSON.stringify(list));
    } catch (e) {}
  };

  window.builderGetAnalytics = function () {
    try { return JSON.parse(localStorage.getItem('jvds-builder-analytics') || '[]'); } catch (e) { return []; }
  };

  /* ----- Shell hooks ----- */
  window.builderShellSetPreset = function (id) {
    PRESET = String(id || 'builder');
    undoStack.length = 0;
    redoStack.length = 0;
    clearTimeout(saveTimer);
    saveTimer = null;
  };

  window.builderShellResume = function () {
    if (window.builderLoadAutoSave()) { toast('Restored your last build'); return true; }
    return false;
  };

  /* ----- Fullscreen ----- */
  window.builderToggleFullscreen = function () {
    var vp = document.getElementById('viewport');
    if (!vp) return;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      var req = vp.requestFullscreen || vp.webkitRequestFullscreen;
      if (req) req.call(vp);
    } else {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
  };

  /* ----- Shortcuts sheet ----- */
  window.builderShowShortcuts = function () {
    var existing = document.getElementById('shortcutsOverlay');
    if (existing) { existing.remove(); return; }
    var rows = [
      ['← →  ↑ ↓', 'Previous / next step'],
      ['Ctrl+Z', 'Undo'],
      ['Ctrl+Shift+Z', 'Redo'],
      ['F', 'Fullscreen the preview'],
      ['?', 'This help'],
      ['Esc', 'Close dialogs']
    ];
    var overlay = document.createElement('div');
    overlay.id = 'shortcutsOverlay';
    overlay.className = 'bs-shortcuts';
    overlay.innerHTML = '<div class="bs-shortcuts-card" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">' +
      '<h3>Keyboard shortcuts</h3>' +
      rows.map(function (r) {
        return '<div class="bs-shortcuts-row"><kbd>' + r[0] + '</kbd><span>' + r[1] + '</span></div>';
      }).join('') +
      '<button type="button" class="bs-shortcuts-close">Close</button></div>';
    document.body.appendChild(overlay);

    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    var closeBtn = overlay.querySelector('.bs-shortcuts-close');
    if (closeBtn) closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    if (closeBtn) closeBtn.focus();
  };

  /* ----- Save as the learner edits, not only on Apply ----- */
  function onEdit(e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest('#bsHost #app')) return;
    window.builderScheduleAutoSave();
  }
  document.addEventListener('input', onEdit, true);
  document.addEventListener('change', onEdit, true);
  document.addEventListener('click', onEdit, true);

  /* ----- Keyboard ----- */
  document.addEventListener('keydown', function (e) {
    var t = e.target || {};
    var tag = (t.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable) return;
    if (e.altKey) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      if (e.shiftKey) window.builderRedo(); else window.builderUndo();
    } else if (!e.ctrlKey && !e.metaKey && e.key === '?') {
      e.preventDefault();
      window.builderShowShortcuts();
    } else if (!e.ctrlKey && !e.metaKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      window.builderToggleFullscreen();
    }
  });

  /* ----- First-creation funnel -----
     jvds-funnel.js already counts a[download] clicks and the first pointer
     interaction. Add the builder controls it does not know about: Save,
     Copy share code and the module PNG/export buttons. */
  function funnel() { return window.JVDSFunnel || null; }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var F = funnel();
    if (!F) return;
    if (t.closest('[data-on="openSaveModal"], [data-on$="Save"], [data-on$="SaveModal"], .mbs, .btn-save-confirm')) {
      if (F.save) F.save({ trigger: 'save' });
      if (F.localOnce) F.localOnce('first_save', { surface: 'workshops' });
      return;
    }
    if (t.closest('#jvShareCode, [data-on*="hare"]')) {
      if (F.share) F.share({ trigger: 'sharecode' });
      if (F.localOnce) F.localOnce('first_share', { surface: 'workshops' });
      return;
    }
    if (t.closest('.save-pic-btn, [data-on^="download"], [data-on^="export"], [data-on*="Export"], [data-on*="Download"]')) {
      if (F.export) F.export({ trigger: 'control' });
      if (F.localOnce) F.localOnce('first_export', { surface: 'workshops' });
    }
  }, true);

  /* ----- Accessible 3D canvas ----- */
  function labelCanvas() {
    var canvas = document.querySelector('#bsHost #viewport canvas, #bsHost #app canvas');
    if (!canvas) return;
    if (!canvas.getAttribute('aria-label')) {
      canvas.setAttribute('aria-label', '3D preview. Drag to rotate, scroll or pinch to zoom.');
    }
    if (!canvas.hasAttribute('tabindex')) canvas.setAttribute('tabindex', '0');
  }
  function watchCanvas() {
    var host = document.getElementById('bsHost');
    if (!host) { document.addEventListener('DOMContentLoaded', watchCanvas, { once: true }); return; }
    try { new MutationObserver(labelCanvas).observe(host, { childList: true, subtree: true }); } catch (e) {}
    labelCanvas();
  }
  watchCanvas();
})();
