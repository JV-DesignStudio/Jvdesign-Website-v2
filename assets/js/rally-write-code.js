(function () {
  'use strict';

  var source = document.getElementById('write-source');
  var checkBtn = document.getElementById('write-check');
  var refBtn = document.getElementById('write-reference');
  var ref = document.getElementById('write-ref');
  var list = document.getElementById('write-checklist');
  var feedback = document.getElementById('write-feedback');
  if (!source || !checkBtn || !refBtn || !ref || !list || !feedback) return;

  function codeOnly(text) {
    return String(text || '').split(/\r?\n/).filter(function (line) {
      return !/^\s*#/.test(line);
    }).join('\n');
  }

  var CHECKS = {
    throttle: function (t) { return /(get_action_strength|is_action_pressed)\s*\(\s*["']accelerate["']/i.test(t); },
    brake: function (t) { return /(get_action_strength|is_action_pressed)\s*\(\s*["']brake["']/i.test(t) || /brake\s*=/i.test(t); },
    steer: function (t) { return /move_toward/i.test(t) && /steer/i.test(t); },
    force: function (t) { return /engine_force\s*=/i.test(t); },
    speed: function (t) { return /linear_velocity/i.test(t) || /\bvar\s+speed\b|\bspeed\s*=/i.test(t); }
  };

  function setFeedback(text, kind) {
    feedback.textContent = text;
    feedback.className = 'garage-feedback' + (kind ? ' ' + kind : '');
  }

  checkBtn.addEventListener('click', function () {
    var code = codeOnly(source.value);
    var all = true;
    Object.keys(CHECKS).forEach(function (key) {
      var item = list.querySelector('[data-check="' + key + '"]');
      var ok = CHECKS[key](code);
      if (item) {
        item.classList.toggle('ok', ok);
        item.classList.toggle('no', !ok);
      }
      if (!ok) all = false;
    });
    if (all) {
      setFeedback('That is a real driving loop. Try it in the Tuning Bay, then compare with the reference.', 'good');
    } else {
      setFeedback('Not yet. Add the items marked in gold and check again. You can do it.', 'bad');
    }
  });

  refBtn.addEventListener('click', function () {
    var show = ref.hasAttribute('hidden');
    if (show) ref.removeAttribute('hidden');
    else ref.setAttribute('hidden', '');
    refBtn.setAttribute('aria-expanded', show ? 'true' : 'false');
    refBtn.textContent = show ? 'Hide reference' : 'Show reference';
  });
})();
