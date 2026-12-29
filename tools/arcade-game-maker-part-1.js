/* A3280: some managed school devices block Web Storage. Install a no-op shim so
   the studio still runs (nothing is saved) instead of throwing on every read.
   Run before any other script touches localStorage. */
(function () {
  try { window.localStorage.getItem('__jv_storage_probe__'); return; } catch (e) {}
  try {
    var _mem = {};
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(_mem, k) ? _mem[k] : null; },
        setItem: function (k, v) { _mem[k] = String(v); },
        removeItem: function (k) { delete _mem[k]; },
        clear: function () { _mem = {}; },
        key: function (i) { return Object.keys(_mem)[i] || null; },
        get length() { return Object.keys(_mem).length; }
      }
    });
  } catch (e2) {}
})();
/* A2705: inline fallbacks for the maker chrome images. The real file loads first;
   if it fails, swap in a tiny SVG data URI. This capture-phase listener runs
   before the shared ui-delegate poller and stops the error reaching inline
   onerror handlers, so a blocked school network never reaches an external
   placeholder or hides the character. */
(function () {
  var S = 'data:image/svg+xml,';
  function circle(color, letter) {
    return S + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 38 38"><circle cx="19" cy="19" r="18" fill="' + color + '"/><text x="19" y="26" font-family="sans-serif" font-size="17" font-weight="700" text-anchor="middle" fill="#fff">' + letter + '</text></svg>');
  }
  window.__arcadeInlineFallbacks = {
    logo: S + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 38 38"><rect width="38" height="38" rx="9" fill="#403B33"/><text x="19" y="26" font-family="sans-serif" font-size="17" font-weight="700" text-anchor="middle" fill="#F0EAD6">JV</text></svg>'),
    stardust: circle('#C9933A', 'S'),
    lumo: circle('#7C3AED', 'L'),
    ember: circle('#F2637A', 'E'),
    pip: circle('#10B981', 'P'),
    echo: circle('#0F766E', 'E')
  };
  function keyFor(src) {
    if (/\/logo\.png(\?|$)/.test(src)) return 'logo';
    var m = /\/assets\/mascots\/([a-z]+)-(?:badge|hero)\.webp/.exec(src);
    return m && window.__arcadeInlineFallbacks[m[1]] ? m[1] : null;
  }
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG') return;
    var k = keyFor(t.getAttribute('src') || '');
    if (!k) return;
    e.stopPropagation();
    t.removeAttribute('data-fallback');
    t.setAttribute('data-inline-fallback', k);
    if (t.getAttribute('src') !== window.__arcadeInlineFallbacks[k]) t.src = window.__arcadeInlineFallbacks[k];
  }, true);
})();
