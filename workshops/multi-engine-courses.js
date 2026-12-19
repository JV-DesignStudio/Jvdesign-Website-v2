/* Multi-engine course engine tabs (A3155). No dependencies, CSP-safe. */
(function () {
  'use strict';

  function setup(list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;
    var panels = tabs.map(function (tab) {
      return document.getElementById(tab.getAttribute('aria-controls'));
    });

    function select(index, focus) {
      tabs.forEach(function (tab, i) {
        var on = i === index;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.setAttribute('tabindex', on ? '0' : '-1');
        if (panels[i]) panels[i].hidden = !on;
        if (on && focus) tab.focus();
      });
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(i, false); });
      tab.addEventListener('keydown', function (ev) {
        var next = -1;
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (i + 1) % tabs.length;
        else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
        else if (ev.key === 'Home') next = 0;
        else if (ev.key === 'End') next = tabs.length - 1;
        if (next >= 0) {
          ev.preventDefault();
          select(next, true);
        }
      });
    });

    var wanted = '';
    try {
      wanted = new URLSearchParams(window.location.search).get('engine') || '';
    } catch (e) { wanted = ''; }
    if (!wanted && window.location.hash && window.location.hash.indexOf('#engine-') === 0) {
      wanted = window.location.hash.slice('#engine-'.length);
    }
    if (wanted) {
      var found = tabs.findIndex(function (tab) { return tab.getAttribute('data-engine-tab') === wanted; });
      if (found >= 0) select(found, false);
    }
  }

  function boot() {
    Array.prototype.slice.call(document.querySelectorAll('.mc-tablist[role="tablist"]')).forEach(setup);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
