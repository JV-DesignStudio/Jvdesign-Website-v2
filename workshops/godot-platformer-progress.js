'use strict';
(function () {
  var KEY = 'jvds-godot-platformer-v1';
  var TOTAL = 6;

  function $(s) { return document.querySelector(s); }
  function $$(s) { return document.querySelectorAll(s); }

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private */ } }

  function refresh() {
    var d = load(), done = 0;
    $$('[data-step-check]').forEach(function (cb) {
      var s = cb.getAttribute('data-step-check');
      cb.checked = !!d['step' + s];
      if (cb.checked) done++;
    });
    var count = $('#gsProgressCount');
    if (count) count.textContent = done + ' / ' + TOTAL + ' steps done';
    var fill = $('#gsProgressFill');
    if (fill) fill.style.width = (done / TOTAL * 100) + '%';
    var bar = $('.gs-progress-track');
    if (bar) bar.setAttribute('aria-valuenow', done);
  }

  document.addEventListener('change', function (e) {
    var cb = e.target;
    if (!cb.matches('[data-step-check]')) return;
    var d = load();
    d['step' + cb.getAttribute('data-step-check')] = cb.checked;
    save(d);
    refresh();
  });

  document.addEventListener('click', function (e) {
    if (e.target.id === 'gsProgressReset') {
      localStorage.removeItem(KEY);
      refresh();
    }
  });

  document.addEventListener('change', function (e) {
    var radio = e.target;
    if (!radio.matches('.gs-quiz-options input[type="radio"]')) return;
    var cp = radio.closest('.gs-checkpoint');
    if (!cp) return;
    var answer = cp.getAttribute('data-answer');
    var fb = cp.querySelector('.gs-quiz-fb');
    if (!fb) return;
    if (radio.value === answer) {
      fb.textContent = 'Correct!';
      fb.className = 'gs-quiz-fb correct';
    } else {
      fb.textContent = 'Not quite  -  try again.';
      fb.className = 'gs-quiz-fb wrong';
    }
  });

  refresh();
})();
