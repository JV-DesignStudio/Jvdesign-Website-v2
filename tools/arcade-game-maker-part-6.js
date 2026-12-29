// A1475: ask the service worker to precache this engine (HTML + Phaser + its
// modules) on first visit so it opens offline on a school network. Only people
// who open the maker download the extra size; it is not in the global precache.
(function () {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready.then(function (reg) {
    var sw = navigator.serviceWorker.controller || reg.active;
    if (sw) sw.postMessage({ type: 'precache-maker' });
  }).catch(function () {});
})();
