(function () {
  'use strict';

  var MAPPING = {
    countdown_updated: 'countdown',
    race_started: 'race_started',
    split_taken: 'split',
    time_updated: 'time',
    stage_finished: 'finish'
  };
  var TOTAL = Object.keys(MAPPING).length;
  var boards = document.querySelectorAll('.garage-signals');
  if (!boards.length) return;

  function updateProgress() {
    var el = document.getElementById('garage-progress');
    if (!el) return;
    var total = document.querySelectorAll('.garage-card[data-challenge], .garage-card[data-fill], .garage-card[data-signals]').length;
    var solved = document.querySelectorAll('.garage-card.solved').length;
    el.textContent = solved + ' of ' + total + ' cleared';
  }

  Array.prototype.forEach.call(boards, function (card) {
    var sources = card.querySelectorAll('[data-signal]');
    var targets = card.querySelectorAll('[data-target]');
    var feedback = card.querySelector('.garage-feedback');
    var svg = card.querySelector('.signal-wires');
    var board = card.querySelector('.signal-board');
    var selected = null;
    var connected = {};

    function say(text, kind) {
      if (!feedback) return;
      feedback.textContent = text;
      feedback.className = 'garage-feedback' + (kind ? ' ' + kind : '');
    }

    function setSelected(source) {
      Array.prototype.forEach.call(sources, function (node) {
        node.classList.toggle('selected', node === source);
        node.setAttribute('aria-pressed', node === source ? 'true' : 'false');
      });
      selected = source;
    }

    function draw() {
      if (!svg || !board) return;
      svg.innerHTML = '';
      var boardRect = board.getBoundingClientRect();
      Object.keys(connected).forEach(function (key) {
        var source = card.querySelector('[data-signal="' + key + '"]');
        var target = connected[key];
        if (!source || !target) return;
        var s = source.getBoundingClientRect();
        var t = target.getBoundingClientRect();
        var x1 = s.right - boardRect.left;
        var y1 = s.top + s.height / 2 - boardRect.top;
        var x2 = t.left - boardRect.left;
        var y2 = t.top + t.height / 2 - boardRect.top;
        var mid = (x1 + x2) / 2;
        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + mid + ' ' + y1 + ' ' + mid + ' ' + y2 + ' ' + x2 + ' ' + y2);
        path.setAttribute('class', 'signal-wire');
        svg.appendChild(path);
      });
    }

    function wire(source, target) {
      var key = source.getAttribute('data-signal');
      connected[key] = target;
      source.classList.add('wired');
      target.classList.add('wired');
      source.disabled = true;
      target.disabled = true;
      draw();
      if (Object.keys(connected).length === TOTAL) {
        card.classList.add('solved');
        say('All five wired. The HUD now hears the timer.', 'good');
        updateProgress();
      } else {
        say('Wired: ' + key + ' calls ' + target.textContent + '.', 'good');
      }
    }

    Array.prototype.forEach.call(sources, function (source) {
      source.setAttribute('aria-pressed', 'false');
      source.addEventListener('click', function () {
        if (source.disabled) return;
        setSelected(source);
        say('Now pick the HUD function that ' + source.getAttribute('data-signal') + ' should call.');
      });
    });

    Array.prototype.forEach.call(targets, function (target) {
      target.addEventListener('click', function () {
        if (target.disabled) return;
        if (!selected) {
          say('Pick a signal on the left first.');
          return;
        }
        if (MAPPING[selected.getAttribute('data-signal')] === target.getAttribute('data-target')) {
          var source = selected;
          setSelected(null);
          wire(source, target);
        } else {
          target.classList.add('wrong');
          say('Not that one. Think about what this signal tells the HUD.', 'bad');
          setTimeout(function () { target.classList.remove('wrong'); }, 1000);
        }
      });
    });

    window.addEventListener('resize', draw);
    if (document.readyState === 'complete') draw();
    else window.addEventListener('load', draw);
  });
})();
