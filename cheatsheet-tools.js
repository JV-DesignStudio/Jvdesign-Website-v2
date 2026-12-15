/* cheatsheet-tools.js - A1593, A3825
   Shared enhancements for the JVDS engine cheat sheets:
   - renders the pinned engine version from <meta name="engine-version">
   - adds a difficulty label and last-checked date
   - adds a search box that filters the sheet cards
   - adds a Copy button to every code block
   - adds a Print button for a clean printable sheet
   Loaded as an external script so the pages keep a strict CSP. */
(function () {
  'use strict';

  var SHEET_INFO = {
    godot: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    gamemaker: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    gdevelop: { difficulty: 'Beginner', verified: '15 Dec 2026' },
    pico8: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    defold: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    roblox: { difficulty: 'Beginner', verified: '15 Dec 2026' },
    scratch: { difficulty: 'Beginner', verified: '15 Dec 2026' },
    minecraft: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    javascript: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    python: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    java: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    cpp: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    unity: { difficulty: 'Intermediate', verified: '15 Dec 2026' },
    unreal: { difficulty: 'Advanced', verified: '15 Dec 2026' }
  };

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    var grid = document.querySelector('.sheet-grid');
    if (!grid) return;
    var wrap = document.querySelector('.sheet-wrap') || grid.parentNode;
    var hero = document.querySelector('.cheat-hero');

    // 1. Pinned engine version badge
    var meta = document.querySelector('meta[name="engine-version"]');
    if (meta && meta.content && hero && !hero.querySelector('.cheat-version')) {
      var badge = document.createElement('span');
      badge.className = 'cheat-version';
      badge.textContent = 'Pinned: ' + meta.content;
      var tag = hero.querySelector('.cheat-tag');
      if (tag && tag.parentNode) tag.parentNode.insertBefore(badge, tag.nextSibling);
      else hero.insertBefore(badge, hero.firstChild);
    }

    // 1b. Shared difficulty and last-checked labels
    var slugMatch = (location.pathname || '').match(/([a-z0-9]+)-cheatsheet\.html/i);
    var info = (slugMatch && SHEET_INFO[slugMatch[1].toLowerCase()]) || { difficulty: 'Beginner', verified: '15 Dec 2026' };
    if (hero) {
      var anchor = hero.querySelector('.cheat-version') || hero.querySelector('.cheat-tag');
      var addBadge = function (cls, text) {
        if (hero.querySelector('.' + cls)) return;
        var el = document.createElement('span');
        el.className = 'cheat-badge ' + cls;
        el.textContent = text;
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(el, anchor.nextSibling);
        else hero.insertBefore(el, hero.firstChild);
        anchor = el;
      };
      addBadge('cheat-difficulty', info.difficulty);
      addBadge('cheat-verified', 'Last checked: ' + info.verified);
    }

    var cards = Array.prototype.slice.call(grid.querySelectorAll('.sheet-card'));

    // 2. Search toolbar
    var bar = document.createElement('div');
    bar.className = 'cheat-toolbar no-print';
    var input = document.createElement('input');
    input.type = 'search';
    input.className = 'cheat-search';
    input.setAttribute('aria-label', 'Search this cheat sheet');
    input.placeholder = 'Search this sheet';
    var count = document.createElement('span');
    count.className = 'cheat-count';
    var note = document.createElement('span');
    note.className = 'cheat-note';
    note.textContent = 'Search, copy a card, or print the sheet.';
    var printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'cheat-print no-print';
    printBtn.textContent = 'Print';
    printBtn.setAttribute('aria-label', 'Print this cheat sheet');
    printBtn.addEventListener('click', function () { try { window.print(); } catch (e) {} });
    bar.appendChild(input);
    bar.appendChild(count);
    bar.appendChild(note);
    bar.appendChild(printBtn);
    if (wrap && wrap.insertBefore) wrap.insertBefore(bar, grid);

    function apply() {
      var q = input.value.trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (c) {
        var hit = !q || c.textContent.toLowerCase().indexOf(q) >= 0;
        c.hidden = !hit;
        if (hit) shown++;
      });
      count.textContent = shown + ' / ' + cards.length + ' cards';
    }
    input.addEventListener('input', apply);
    apply();

    function copyFallback(text, done) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        done();
      } catch (e) { /* clipboard unavailable */ }
    }

    // 3. Copy button per code block
    cards.forEach(function (card) {
      var pre = card.querySelector('pre');
      var h2 = card.querySelector('h2');
      if (!pre || !h2 || h2.querySelector('.cheat-copy')) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cheat-copy no-print';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', 'Copy the ' + (h2.textContent || 'code').trim() + ' code');
      btn.addEventListener('click', function () {
        var text = pre.innerText;
        var done = function () {
          btn.textContent = 'Copied';
          setTimeout(function () { btn.textContent = 'Copy'; }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { copyFallback(text, done); });
        } else {
          copyFallback(text, done);
        }
      });
      h2.appendChild(btn);
    });
  });
})();
