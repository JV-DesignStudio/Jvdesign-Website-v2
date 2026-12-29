// A2690: Blueprint sliders announce their setting name and value once the drag
// settles, so a screen reader hears one useful message instead of a stream of
// numbers. The shared #jvds-announce region is role=status, aria-live=polite,
// aria-atomic=true, so the whole message is read as one unit.
(function () {
  var timer = null;
  function clean(text) {
    return String(text || '')
      .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u{2B00}-\u{2BFF}\uFE0F]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function announceTweak(input) {
    var row = input.closest('.tweak-row');
    if (!row) return;
    var region = document.getElementById('jvds-announce');
    if (!region) return;
    clearTimeout(timer);
    timer = setTimeout(function () {
      var labelEl = row.querySelector('.tweak-label');
      var valEl = row.querySelector('.tweak-val');
      var name = clean(labelEl ? labelEl.textContent : '') || clean(input.getAttribute('aria-label')) || 'Setting';
      var value = clean(valEl ? valEl.textContent : input.value);
      var unit = '';
      if (/\(ms\)/i.test(name) && !/\bms\b/i.test(value)) unit = ' milliseconds';
      region.textContent = name + ' ' + value + unit;
    }, 400);
  }
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'INPUT' || t.type !== 'range') return;
    if (!t.closest('.bp-card')) return;
    announceTweak(t);
  });
})();
