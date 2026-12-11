/* workshops/builder-quality.js (A1920 / A3468)
 *
 * One quality profile for every browser 3D builder. The modules read
 * window.JVBuilderQuality at mount time, so a low-power device gets a 1x
 * pixel ratio, no antialiasing and no shadow maps, while a capable machine
 * keeps the full look. A learner can force either mode with the shell's
 * quality button; the choice is remembered on this device.
 *
 * Loaded before the builder modules in workshops/3d-builder.html.
 */
(function () {
  'use strict';

  var KEY = 'jvds-builder-quality';

  function storedPref() {
    try {
      var v = localStorage.getItem(KEY);
      return v === 'low' || v === 'high' ? v : 'auto';
    } catch (e) { return 'auto'; }
  }

  function detectLow() {
    try {
      if (navigator.connection && navigator.connection.saveData) return true;
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return true;
      if (navigator.deviceMemory && navigator.deviceMemory <= 4) return true;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
      var dpr = window.devicePixelRatio || 1;
      var mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
      if (mobile && dpr >= 2) return true;
    } catch (e) {}
    return false;
  }

  var pref = storedPref();
  var low = pref === 'low' || (pref === 'auto' && detectLow());

  var Q = {
    pref: pref,
    low: low,
    pixelRatio: low ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    antialias: !low,
    shadows: !low,
    stars: low ? 300 : 1500
  };

  Q.apply = function () {
    pref = storedPref();
    low = pref === 'low' || (pref === 'auto' && detectLow());
    Q.pref = pref;
    Q.low = low;
    Q.pixelRatio = low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    Q.antialias = !low;
    Q.shadows = !low;
    Q.stars = low ? 300 : 1500;
    return low;
  };

  // level: 'auto' | 'low' | 'high'. The shell remounts the preset afterwards.
  Q.set = function (level) {
    try { localStorage.setItem(KEY, level === 'low' || level === 'high' ? level : 'auto'); } catch (e) {}
    return Q.apply();
  };

  window.JVBuilderQuality = Q;
})();
