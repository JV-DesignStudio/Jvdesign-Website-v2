/* assets/js/engine-hub.js (A1540)
   Filters the engine hub cards. Progressive enhancement: with no JS every
   card stays visible and the buttons simply do nothing. */
(function () {
  window.hubCopy = function (btn) {
    var sel = btn && btn.getAttribute('data-copy-target');
    var code = sel ? document.querySelector(sel) : null;
    if (!code) return;
    var label = btn.textContent;
    var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = label; }, 1500); };
    var fallback = function () {
      var range = document.createRange();
      range.selectNodeContents(code);
      var selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      btn.textContent = 'Press Ctrl+C';
      setTimeout(function () { btn.textContent = label; }, 2500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code.textContent).then(done, fallback);
    } else {
      fallback();
    }
  };

  var bar = document.getElementById('hubFilter');
  if (!bar) return;

  var buttons = bar.querySelectorAll('button[data-filter]');
  var cards = document.querySelectorAll('[data-hub-grid] .course-card');
  var sections = document.querySelectorAll('[data-hub-section]');
  var countEl = document.getElementById('hubFilterCount');
  var active = 'all';

  function visible(card) {
    if (active === 'install') return card.getAttribute('data-install') === 'false';
    if (active === 'level') return card.getAttribute('data-level') === 'beginner';
    return true;
  }

  function apply() {
    var shown = 0;
    for (var i = 0; i < cards.length; i++) {
      var ok = visible(cards[i]);
      cards[i].hidden = !ok;
      if (ok) shown++;
    }
    for (var j = 0; j < sections.length; j++) {
      sections[j].hidden = !sections[j].querySelector('.course-card:not([hidden])');
    }
    if (countEl) countEl.textContent = shown + (shown === 1 ? ' workshop shown' : ' workshops shown');
  }

  for (var k = 0; k < buttons.length; k++) {
    buttons[k].addEventListener('click', function () {
      active = this.getAttribute('data-filter');
      for (var b = 0; b < buttons.length; b++) {
        buttons[b].setAttribute('aria-pressed', buttons[b] === this ? 'true' : 'false');
      }
      apply();
    });
  }

  apply();
})();

/* A3395: surface the Download door on the catalogue cards. A card that points
   at a workshop with a starter/reference package in content/workshop-downloads
   gets a Download chip. The chip downloads the zip in place; the card itself
   still opens the workshop. Progressive enhancement: no data, no chip. */
(function () {
  var style = document.createElement('style');
  style.textContent = [
    '.engine-dl{display:inline-flex;align-items:center;gap:5px;margin-top:8px;font-size:.72rem;font-weight:800;padding:4px 9px;border-radius:999px;border:1px solid rgba(112,163,167,.5);background:rgba(112,163,167,.12);color:var(--teal-dk,#4e7d80);cursor:pointer;width:max-content;line-height:1.2}',
    '[data-theme="dark"] .engine-dl{color:#bfe3e4}',
    '.engine-dl:hover{background:rgba(112,163,167,.24)}',
    '.engine-dl--notes{color:var(--charcoal-lt,#5a5449);border-color:rgba(90,84,73,.3);background:rgba(0,0,0,.04)}'
  ].join('');
  document.head.appendChild(style);

  function baseOf(href) {
    return String(href || '').split('#')[0].split('?')[0].split('/').pop().replace(/\.html$/i, '').toLowerCase();
  }

  function variants(b) {
    var out = [b, b.replace(/-canvas$/, ''), b.replace(/-game$/, ''), b.replace(/-builder$/, '')];
    for (var i = 0; i < 4; i++) out.push(out[i] + '-workshop');
    return out;
  }

  fetch('/content/workshop-downloads.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !Array.isArray(data.downloads)) return;
      var byKey = {};
      data.downloads.forEach(function (d) {
        var idKey = String(d.id || '').toLowerCase();
        var pageKey = baseOf(d.page);
        if (idKey && !byKey[idKey]) byKey[idKey] = d;
        if (pageKey && !byKey[pageKey]) byKey[pageKey] = d;
      });
      var cards = document.querySelectorAll('a.course-card[href]');
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (card.querySelector('.engine-dl')) continue;
        var vs = variants(baseOf(card.getAttribute('href')));
        var dl = null;
        for (var j = 0; j < vs.length; j++) {
          if (byKey[vs[j]]) { dl = byKey[vs[j]]; break; }
        }
        if (!dl) continue;
        var chip = document.createElement('span');
        chip.className = 'engine-dl' + (dl.kind === 'notes' ? ' engine-dl--notes' : '');
        chip.textContent = dl.kind === 'notes' ? '\u2193 Reference guide' : '\u2193 Starter project';
        chip.title = dl.kind === 'notes' ? 'Download the reference guide' : 'Download the starter project';
        chip.addEventListener('click', (function (entry) {
          return function (e) {
            e.preventDefault();
            e.stopPropagation();
            var a = document.createElement('a');
            a.href = entry.url;
            if (entry.filename) a.download = entry.filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
          };
        })(dl));
        var body = card.querySelector('.course-body') || card;
        body.appendChild(chip);
      }
    })
    .catch(function () {});
})();
