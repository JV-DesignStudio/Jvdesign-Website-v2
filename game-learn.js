/* game-learn.js - the Play -> Create bridge on a game page.
 *
 * Shows a small "Learn how: ..." link that points at the workshop or tool that
 * teaches how to make a game like this one. The target comes from the same
 * learnHref/learnLabel the Arcade cards use (games-registry.js /
 * games-extras.js), so a game never drifts from its cabinet.
 *
 * The link is a fixed pill (no layout or overflow impact) and is hidden while a
 * game is in the immersive fullscreen shell. Include with:
 *   <script defer src="../game-learn.js"></script>
 * or let game-system.js load it automatically.
 */
(function () {
  'use strict';
  if (window.__JVDS_GAME_LEARN__) return;
  window.__JVDS_GAME_LEARN__ = true;

  function currentFile() {
    var parts = location.pathname.split('/');
    return parts[parts.length - 1] || '';
  }

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function ensureCss() {
    if (document.getElementById('jvds-learn-css')) return;
    var style = document.createElement('style');
    style.id = 'jvds-learn-css';
    style.textContent =
      '.jvds-learn{position:fixed;left:12px;bottom:12px;z-index:2147482800;display:inline-flex;gap:6px;align-items:center;max-width:min(72vw,320px);' +
      'background:rgba(10,20,32,.94);color:#eaf7ff;border:1px solid rgba(126,240,255,.45);border-radius:999px;padding:8px 13px;' +
      'font:700 13px/1.25 Inter,system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.35);' +
      'backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}' +
      '.jvds-learn:hover,.jvds-learn:focus{background:rgba(22,52,74,.98);color:#fff}' +
      'html.jvds-immersive .jvds-learn{display:none!important}' +
      '@media (max-width:420px){.jvds-learn{left:8px;bottom:8px;font-size:12px;padding:7px 10px}}';
    (document.head || document.documentElement).appendChild(style);
  }

  function findGame(file) {
    var games = [].concat(window.JVDS_GAMES || [], window.JVDS_EXTRA_GAMES || []);
    for (var i = 0; i < games.length; i++) {
      if (games[i] && games[i].file === file) return games[i];
    }
    return null;
  }

  function show(game) {
    if (!game || !game.learnHref || !game.learnLabel) return;
    if (document.getElementById('jvds-learn-link')) return;
    var link = document.createElement('a');
    link.id = 'jvds-learn-link';
    link.className = 'jvds-learn';
    link.href = game.learnHref;
    link.setAttribute('aria-label', 'Learn how: ' + game.learnLabel);
    link.innerHTML = '&#127891; Learn how: ' + escapeHtml(game.learnLabel) + ' <span aria-hidden="true">&#8594;</span>';
    ensureCss();
    (document.body || document.documentElement).appendChild(link);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function loadScript(src, done) {
    var s = document.createElement('script');
    s.src = src;
    s.onload = done;
    s.onerror = done;
    (document.head || document.documentElement).appendChild(s);
  }

  ready(function () {
    var file = currentFile();
    var game = findGame(file);
    if (game) { show(game); return; }

    // Game pages do not load the Arcade registry by default. Pull it once, then
    // show the bridge. Anything that fails just means no pill, never an error.
    var pending = 2;
    var step = function () { if (--pending === 0) show(findGame(file)); };
    loadScript('/games-registry.js', step);
    loadScript('/games-extras.js', step);
  });
})();
