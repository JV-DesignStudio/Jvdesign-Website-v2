// rally-precache.js - cache the Low Poly Rally demo after the workshop page
// has settled, so "Play the finished game" starts fast on repeat visits and
// keeps working on a flaky school network. The 10 MB engine download is the
// only slow part; this fetches it once, in the background, after the page is
// idle. It respects Save-Data and very slow connections.
(function () {
  if (!('serviceWorker' in navigator)) return;

  var DEMO = '/workshops/demos/low-poly-rally/';
  var started = false;

  function idle(fn) {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(fn, { timeout: 6000 });
    } else {
      setTimeout(fn, 3500);
    }
  }

  function connectionOkay() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!c) return true;
    if (c.saveData) return false;
    if (c.effectiveType && /^(slow-2g|2g)$/.test(c.effectiveType)) return false;
    return true;
  }

  // Read the demo shell so the versioned mainPack and engine filename stay in
  // sync automatically when the game is rebuilt with a new version string.
  function demoUrls() {
    return fetch(DEMO + 'index.html', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) return null;
        return res.text();
      })
      .then(function (html) {
        if (!html) return null;
        var pack = /"mainPack"\s*:\s*"([^"]+)"/.exec(html);
        var exe = /"executable"\s*:\s*"([^"]+)"/.exec(html);
        if (!pack || !exe) return null;
        return [DEMO + pack[1], DEMO + exe[1] + '.wasm', DEMO + exe[1] + '.js'];
      })
      .catch(function () { return null; });
  }

  function run() {
    if (started || !connectionOkay()) return;
    started = true;
    demoUrls().then(function (urls) {
      if (!urls) return;
      return navigator.serviceWorker.register('/sw.js')
        .then(function () { return navigator.serviceWorker.ready; })
        .then(function (reg) {
          var worker = reg.active;
          if (worker) {
            worker.postMessage({ type: 'precache-rally', urls: urls });
          }
        });
    }).catch(function () {});
  }

  idle(run);

  // Also warm the cache as soon as someone shows intent to play.
  var playLinks = document.querySelectorAll('a[href*="demos/low-poly-rally/"]');
  for (var i = 0; i < playLinks.length; i++) {
    playLinks[i].addEventListener('pointerenter', run, { once: true });
    playLinks[i].addEventListener('focus', run, { once: true });
  }
}());
