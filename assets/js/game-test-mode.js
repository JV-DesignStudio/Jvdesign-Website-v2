/* A3510: opt-in deterministic mode for browser tests.
 *
 * Add ?test=1 to a game URL to set window.__jvdsTest. Games use it to skip
 * ambient decorations and random timed pop-ups, which are the usual source of
 * flaky screenshots and keyboard checks. It changes nothing without the flag.
 */
(function () {
  'use strict';
  try {
    if (new URLSearchParams(location.search).get('test') !== '1') return;
    window.__jvdsTest = true;
    document.documentElement.setAttribute('data-jvds-test', '1');
  } catch (e) { /* very old browser: leave the game in normal mode */ }
})();
