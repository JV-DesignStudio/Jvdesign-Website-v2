/* JVDS Kiosk mode: one button hides site chrome and fits the game canvas (or
 * game shell) to a 16:9 letterboxed view. Esc or the same button exits.
 * Loaded from tool-kit.js (tools) and game-shell.js (games).
 */
(function () {
  'use strict';
  if (window.JVDSKiosk) return;

  var KIOSK_CSS = [
    '#jvds-kiosk-btn{position:fixed;left:12px;bottom:12px;z-index:2147483200;min-height:44px;min-width:44px;padding:9px 14px;border-radius:999px;border:2px solid #fff;background:#000;color:#fff;font:800 13px/1.1 system-ui,sans-serif;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.45)}',
    '#jvds-kiosk-btn:hover,#jvds-kiosk-btn:focus-visible{background:#ffd24a;color:#111;border-color:#111;outline:3px solid #fff;outline-offset:2px}',
    'html.jvds-kiosk,html.jvds-kiosk body{overflow:hidden!important;background:#000!important}',
    'html.jvds-kiosk .site-header,html.jvds-kiosk #siteHeader,html.jvds-kiosk .site-footer,html.jvds-kiosk #jvds-announce,html.jvds-kiosk .skip-link,html.jvds-kiosk .jvds-tab,html.jvds-kiosk .nav-strip,html.jvds-kiosk .jvds-hide-on-play,html.jvds-kiosk nav[aria-label*="Main"],html.jvds-kiosk .br-course-nav,html.jvds-kiosk .breadcrumb,html.jvds-kiosk .cookie-banner,html.jvds-kiosk #cookie-banner{display:none!important}',
    '#jvds-kiosk-backdrop{position:fixed;inset:0;z-index:2147482400;background:#000}',
    'html.jvds-kiosk .jvds-kiosk-target{position:fixed!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%)!important;margin:0!important;width:var(--jvds-kiosk-w)!important;height:var(--jvds-kiosk-h)!important;max-width:none!important;max-height:none!important;z-index:2147482500!important;background:#000!important;outline:2px solid rgba(255,255,255,.85);box-sizing:border-box!important;filter:contrast(1.06) saturate(1.04)}'
  ].join('');

  var state = { active: false, target: null, prevStyle: null, prevOverflow: null };

  function injectCss() {
    if (document.getElementById('jvds-kiosk-css')) return;
    var st = document.createElement('style');
    st.id = 'jvds-kiosk-css';
    st.textContent = KIOSK_CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    var st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  }

  function largest(elements) {
    var best = null, area = 0;
    for (var i = 0; i < elements.length; i++) {
      var el = elements[i];
      if (!isVisible(el)) continue;
      var r = el.getBoundingClientRect();
      var a = r.width * r.height;
      if (a > area) { area = a; best = el; }
    }
    return best;
  }

  function pickTarget() {
    var explicit = document.querySelector('[data-jvds-kiosk-target]');
    if (explicit) return explicit;
    var shells = document.querySelectorAll('.game-shell, .game-frame-wrap, .play-layout, [data-jvds-root]');
    var shell = largest(shells);
    if (shell) return shell;
    var canvas = largest(document.querySelectorAll('canvas'));
    if (canvas) return canvas;
    var wrappers = document.querySelectorAll('.board-wrap, .game-shell, .shell, .app, #app, main');
    return largest(wrappers) || document.body;
  }

  function setSize() {
    if (!state.active || !state.target) return;
    var vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    var vh = window.innerHeight || document.documentElement.clientHeight || 720;
    var w = vw;
    var h = w * 9 / 16;
    if (h > vh) { h = vh; w = h * 16 / 9; }
    var el = state.target;
    el.style.setProperty('--jvds-kiosk-w', Math.max(1, Math.floor(w)) + 'px');
    el.style.setProperty('--jvds-kiosk-h', Math.max(1, Math.floor(h)) + 'px');
    if (el.tagName === 'CANVAS') {
      el.style.objectFit = 'contain';
      el.style.imageRendering = 'auto';
    }
  }

  function ensureButton() {
    var btn = document.getElementById('jvds-kiosk-btn');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.id = 'jvds-kiosk-btn';
    btn.type = 'button';
    btn.textContent = 'Kiosk';
    btn.setAttribute('aria-label', 'Enter kiosk mode');
    btn.setAttribute('aria-pressed', 'false');
    btn.title = 'Kiosk mode (16:9, Esc to exit)';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (state.active) exit(); else enter();
    });
    (document.body || document.documentElement).appendChild(btn);
    return btn;
  }

  function enter() {
    if (state.active) return true;
    injectCss();
    ensureButton();
    var target = pickTarget();
    if (!target) return false;
    state.target = target;
    state.prevStyle = target.getAttribute('style');
    state.active = true;
    target.classList.add('jvds-kiosk-target');
    var backdrop = document.getElementById('jvds-kiosk-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'jvds-kiosk-backdrop';
      backdrop.setAttribute('aria-hidden', 'true');
      document.body.appendChild(backdrop);
    }
    document.documentElement.classList.add('jvds-kiosk');
    setSize();
    window.addEventListener('resize', setSize);
    var btn = document.getElementById('jvds-kiosk-btn');
    if (btn) {
      btn.textContent = 'Exit kiosk';
      btn.setAttribute('aria-label', 'Exit kiosk mode');
      btn.setAttribute('aria-pressed', 'true');
    }
    document.dispatchEvent(new CustomEvent('jvds:kiosk', { detail: { active: true } }));
    return true;
  }

  function exit() {
    if (!state.active) return;
    state.active = false;
    window.removeEventListener('resize', setSize);
    var docEl = document.documentElement;
    docEl.classList.remove('jvds-kiosk');
    var backdrop = document.getElementById('jvds-kiosk-backdrop');
    if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    var target = state.target;
    if (target && target.isConnected) {
      target.classList.remove('jvds-kiosk-target');
      if (state.prevStyle === null) target.removeAttribute('style');
      else target.setAttribute('style', state.prevStyle);
    }
    state.target = null;
    state.prevStyle = null;
    var btn = document.getElementById('jvds-kiosk-btn');
    if (btn) {
      btn.textContent = 'Kiosk';
      btn.setAttribute('aria-label', 'Enter kiosk mode');
      btn.setAttribute('aria-pressed', 'false');
    }
    document.dispatchEvent(new CustomEvent('jvds:kiosk', { detail: { active: false } }));
  }

  function toggle() {
    if (state.active) { exit(); return false; }
    enter();
    return state.active;
  }

  document.addEventListener('keydown', function (e) {
    if (!state.active || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
    exit();
  }, true);

  injectCss();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { ensureButton(); });
  } else {
    ensureButton();
  }
  window.addEventListener('load', function () { ensureButton(); });

  window.JVDSKiosk = {
    enter: enter,
    exit: exit,
    toggle: toggle,
    isActive: function () { return state.active; },
    getTarget: function () { return state.target; }
  };
})();
