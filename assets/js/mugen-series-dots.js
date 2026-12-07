/* MUGEN World Workshop series tracker (A-series nav polish).
   Builds a 10-dot map under the series bar on every episode page and marks
   finished episodes green using the same localStorage keys the hub reads.
   No inline script, so the page CSP is unchanged. */
(function () {
  'use strict';
  var EPISODES = [
    { n: 1, file: 'mugen-world-ep1-setup.html', title: 'Get Set Up', key: 'jvds-mugen-world-ep1-setup-v2' },
    { n: 2, file: 'mugen-world-ep2-fighter-files.html', title: 'Fighter Files', key: 'jvds-mugen-world-ep2-fighter-files-v2' },
    { n: 3, file: 'mugen-world-ep3-sprites-palette.html', title: 'Sprites and Palette', key: 'jvds-mugen-world-ep3-sprites-palette-v2' },
    { n: 4, file: 'mugen-world-ep4-animations.html', title: 'Animations', key: 'jvds-mugen-world-ep4-animations-v2' },
    { n: 5, file: 'mugen-world-ep5-commands.html', title: 'Commands', key: 'jvds-mugen-world-ep5-commands-v2' },
    { n: 6, file: 'mugen-world-ep6-states.html', title: 'States and Constants', key: 'jvds-mugen-world-ep6-states-v2' },
    { n: 7, file: 'mugen-world-ep7-hitboxes.html', title: 'Hitboxes', key: 'jvds-mugen-world-ep7-hitboxes-v2' },
    { n: 8, file: 'mugen-world-ep8-stage.html', title: 'Make a Stage', key: 'jvds-mugen-world-ep8-stage-v2' },
    { n: 9, file: 'mugen-world-ep9-ai.html', title: 'Teach It AI', key: 'jvds-mugen-world-ep9-ai-v2' },
    { n: 10, file: 'mugen-world-ep10-game.html', title: 'Build the Whole Game', key: 'jvds-mugen-world-ep10-game-v2' }
  ];

  var host = document.querySelector('.mugen-series');
  if (!host) return;

  var match = location.pathname.match(/mugen-world-ep(\d+)-/);
  var current = match ? parseInt(match[1], 10) : 0;

  var wrap = document.createElement('div');
  wrap.className = 'mugen-series-dots';
  wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px;background:var(--card,#fff);border:1.5px solid var(--border,rgba(64,59,51,.14));border-radius:12px;padding:8px 12px';
  wrap.setAttribute('aria-label', 'Series progress');

  var label = document.createElement('span');
  label.textContent = 'Series';
  label.style.cssText = 'font-size:.68rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#3d3224);margin-right:2px';
  wrap.appendChild(label);

  EPISODES.forEach(function (ep) {
    var a = document.createElement('a');
    a.href = ep.file;
    a.textContent = String(ep.n);
    a.setAttribute('aria-label', 'Episode ' + ep.n + ': ' + ep.title);

    var done = false;
    try {
      var d = JSON.parse(localStorage.getItem(ep.key) || 'null');
      done = !!(d && d.total && Array.isArray(d.completed) && d.completed.length >= d.total);
    } catch (e) {}

    var css = 'display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border,rgba(64,59,51,.14));background:var(--bg,#fbf8f2);color:var(--text,#1a1208);font-size:.78rem;font-weight:800;text-decoration:none;line-height:1';
    if (done && ep.n !== current) {
      css += ';background:#2f7a2f;border-color:#2f7a2f;color:#fff';
    }
    if (ep.n === current) {
      css += ';background:var(--mgn-red,#d32f2f);border-color:var(--mgn-red,#d32f2f);color:#fff';
      a.setAttribute('aria-current', 'page');
    }
    a.style.cssText = css;
    wrap.appendChild(a);
  });

  host.appendChild(wrap);
})();
