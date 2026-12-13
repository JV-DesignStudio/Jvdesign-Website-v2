/* A3497: the Create hub's 15-minute project is a small quest.
 *
 * Each step can be ticked, the ticks survive a reload in localStorage, and a
 * finish panel appears when all three are done. The same script powers the
 * "Surprise me" button, which opens a random tool with a working starter.
 * Everything is first-party and runs offline once the page is loaded.
 */
(function () {
  'use strict';

  var KEY = 'jvds_create_quest_v1';
  var steps = [].slice.call(document.querySelectorAll('[data-quest-tick]'));
  var progress = document.getElementById('projectProgress');
  var finish = document.getElementById('projectFinish');
  var reset = document.getElementById('projectReset');

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      var data = raw ? JSON.parse(raw) : {};
      return data && typeof data === 'object' ? data : {};
    } catch (e) {
      return {};
    }
  }

  function write(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  function doneCount(data) {
    return steps.filter(function (btn) { return !!data[btn.getAttribute('data-quest-tick')]; }).length;
  }

  function paint(data) {
    steps.forEach(function (btn) {
      var id = btn.getAttribute('data-quest-tick');
      var done = !!data[id];
      btn.setAttribute('aria-pressed', String(done));
      var label = btn.querySelector('.hub-project-tick-label');
      var mark = btn.querySelector('.hub-project-tick-mark');
      if (label) label.textContent = done ? 'Done' : 'Mark done';
      if (mark) mark.textContent = done ? '\u2713' : '\u25cb';
      var li = btn.closest('.hub-project-step');
      if (li) li.classList.toggle('is-done', done);
    });
    var n = doneCount(data);
    if (progress) {
      progress.textContent = n === steps.length
        ? steps.length + ' of ' + steps.length + ' steps done. Nice work.'
        : n + ' of ' + steps.length + ' steps done';
    }
    if (finish) finish.hidden = n !== steps.length || steps.length === 0;
  }

  steps.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var data = read();
      var id = btn.getAttribute('data-quest-tick');
      if (data[id]) delete data[id]; else data[id] = true;
      write(data);
      paint(data);
    });
  });

  if (reset) {
    reset.addEventListener('click', function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      paint({});
      var first = document.querySelector('[data-quest-tick]');
      if (first) first.focus();
    });
  }

  paint(read());

  // "Surprise me" opens a random tool with a starter that already works.
  var surprise = document.getElementById('surpriseMe');
  if (surprise) {
    var STARTERS = [
      '../tools/pixel-studio.html?starter=random',
      '../tools/sound-studio.html?starter=random',
      '../tools/level-designer.html?starter=random',
      '../tools/arcade-game-maker.html?template=random',
      '../tools/code-snippet-generator.html?starter=random'
    ];
    surprise.addEventListener('click', function () {
      var pick = STARTERS[Math.floor(Math.random() * STARTERS.length)];
      try {
        if (sessionStorage.getItem('jvds_surprise_last') === pick) {
          pick = STARTERS[(STARTERS.indexOf(pick) + 1) % STARTERS.length];
        }
        sessionStorage.setItem('jvds_surprise_last', pick);
      } catch (e) {}
      window.location.href = pick;
    });
  }
})();
