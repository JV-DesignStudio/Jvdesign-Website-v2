/* JVDS shared modal accessibility helper.
 * Loaded by game-shell.js so every arcade game gets dialog semantics, focus in,
 * focus return, Escape close and a single Tab trap for .modal-backdrop layers.
 * Pages that already set role=dialog / aria-modal / aria-labelledby keep them.
 */
(function () {
  'use strict';
  if (window.JVDSModalA11y) return;

  var openStack = [];
  var syncQueued = false;
  var seq = 0;

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.hidden) return false;
    var st;
    try { st = getComputedStyle(el); } catch (e) { return false; }
    if (st.display === 'none' || st.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  function focusables(root) {
    if (!root) return [];
    var list = root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.disabled || el.getAttribute('aria-hidden') === 'true') continue;
      if (el.tabIndex < 0 && el.getAttribute('tabindex') !== '0') continue;
      if (!isVisible(el)) continue;
      out.push(el);
    }
    return out;
  }

  function upgrade(bd) {
    if (!bd || !bd.classList || !bd.classList.contains('modal-backdrop')) return;
    if (!bd.hasAttribute('role')) bd.setAttribute('role', 'dialog');
    if (!bd.hasAttribute('aria-modal')) bd.setAttribute('aria-modal', 'true');
    if (!bd.hasAttribute('aria-labelledby') && !bd.hasAttribute('aria-label')) {
      var title = bd.querySelector('.modal-title, h2, h3');
      if (title) {
        if (!title.id) title.id = 'jvds-modal-title-' + (++seq);
        bd.setAttribute('aria-labelledby', title.id);
      } else {
        bd.setAttribute('aria-label', 'Dialog');
      }
    }
    if (!bd.hasAttribute('tabindex')) bd.setAttribute('tabindex', '-1');
    if (!bd.__jvdsModalObserved) {
      bd.__jvdsModalObserved = true;
      try {
        var mo = new MutationObserver(scheduleSync);
        mo.observe(bd, { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] });
        bd.__jvdsModalMo = mo;
      } catch (e) {}
    }
  }

  function onOpen(bd) {
    var active = document.activeElement;
    if (active && active !== document.body && !bd.contains(active)) bd.__jvdsOpener = active;
    var items = focusables(bd);
    if (items.length) {
      if (!bd.contains(document.activeElement)) {
        try { items[0].focus(); } catch (e) {}
      }
    } else {
      try { bd.focus(); } catch (e) {}
    }
  }

  function onClose(bd) {
    var opener = bd.__jvdsOpener;
    bd.__jvdsOpener = null;
    if (opener && opener.isConnected && typeof opener.focus === 'function') {
      try { opener.focus(); } catch (e) {}
    }
  }

  function sync() {
    if (!document || !document.querySelectorAll) return;
    var all = document.querySelectorAll('.modal-backdrop');
    for (var i = 0; i < all.length; i++) upgrade(all[i]);
    var visible = [];
    for (var j = 0; j < all.length; j++) if (isVisible(all[j])) visible.push(all[j]);
    for (var k = openStack.length - 1; k >= 0; k--) {
      if (visible.indexOf(openStack[k]) === -1) {
        var closed = openStack.splice(k, 1)[0];
        onClose(closed);
      }
    }
    for (var v = 0; v < visible.length; v++) {
      if (openStack.indexOf(visible[v]) === -1) {
        openStack.push(visible[v]);
        onOpen(visible[v]);
      }
    }
  }

  function scheduleSync() {
    // Synchronous sync keeps focus and the Tab trap in step with class-based
    // show/hide changes, including on headless browsers that throttle rAF.
    syncQueued = false;
    sync();
  }

  function closeModal(bd) {
    if (!bd) return;
    var hadShow = bd.classList.contains('show') || bd.classList.contains('open') || bd.classList.contains('active') || bd.classList.contains('is-open');
    bd.classList.remove('show', 'open', 'active', 'is-open');
    if (bd.getAttribute('aria-hidden') === 'false') bd.setAttribute('aria-hidden', 'true');
    if (bd.style && bd.style.display && bd.style.display !== 'none') {
      bd.setAttribute('data-jvds-modal-display', bd.style.display);
      bd.style.display = 'none';
    }
    if (!hadShow && isVisible(bd)) bd.style.display = 'none';
    scheduleSync();
  }

  function topOpen() {
    if (!openStack.length) return null;
    var bd = openStack[openStack.length - 1];
    if (!isVisible(bd)) { scheduleSync(); return null; }
    return bd;
  }

  document.addEventListener('keydown', function (e) {
    var bd = topOpen();
    if (!bd) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeModal(bd);
      return;
    }
    if (e.key !== 'Tab') return;
    var items = focusables(bd);
    if (!items.length) {
      e.preventDefault();
      try { bd.focus(); } catch (err) {}
      return;
    }
    var first = items[0];
    var last = items[items.length - 1];
    var active = document.activeElement;
    if (!bd.contains(active)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }, true);

  try {
    var docObs = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (!n || n.nodeType !== 1) continue;
          if (n.classList && n.classList.contains('modal-backdrop')) upgrade(n);
          else if (n.querySelectorAll) {
            var found = n.querySelectorAll('.modal-backdrop');
            for (var k = 0; k < found.length; k++) upgrade(found[k]);
          }
        }
      }
      scheduleSync();
    });
    docObs.observe(document.documentElement || document, { childList: true, subtree: true });
  } catch (e) {}

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scheduleSync);
  else scheduleSync();
  window.addEventListener('load', scheduleSync);
  document.addEventListener('transitionend', scheduleSync, true);

  window.JVDSModalA11y = {
    sync: sync,
    upgradeAll: function () { var all = document.querySelectorAll('.modal-backdrop'); for (var i = 0; i < all.length; i++) upgrade(all[i]); },
    openCount: function () { return openStack.length; },
    topDialog: function () { return topOpen(); },
    closeTop: function () { var bd = topOpen(); if (bd) closeModal(bd); return !!bd; }
  };
})();
