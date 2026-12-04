/* godot-visual-step.js - A2522: copy button for GDScript template */
(function () {
  'use strict';
  document.querySelectorAll('.gvs-copy-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var el = document.getElementById(btn.dataset.copyTarget);
      if (!el) return;
      var txt = el.textContent;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(txt).then(function () {
          btn.textContent = 'Copied!';
          setTimeout(function () { btn.textContent = 'Copy'; }, 2000);
        }).catch(function () { fallback(btn, txt); });
      } else {
        fallback(btn, txt);
      }
    });
  });
  function fallback(btn, txt) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); btn.textContent = 'Copied!'; } catch (e) {}
    document.body.removeChild(ta);
    setTimeout(function () { btn.textContent = 'Copy'; }, 2000);
  }
})();
