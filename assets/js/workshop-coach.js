/* Workshop coach: Lumo's hint ladder and end-of-lesson recall check.
   Loaded on workshop pages by workshop-enhancements.js. No account, no network.

   Hints: after a wrong quiz answer, Lumo nudges first, then removes one wrong
   option, then narrows the choice to two. The tier is tracked per quiz gate.

   Recall: on a lesson with a finish banner and quiz gates, build a short
   three-question check from the lesson's own quizzes. It runs inside the
   finish banner, so it only appears when the lesson is done. Best score is
   stored in localStorage under jvds_recall. */
(function () {
  'use strict';

  var STYLE_ID = 'ws-coach-css';
  var RECALL_KEY = 'jvds_recall';
  var MAX_QUESTIONS = 3;

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function injectCss() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.ws-coach-hint{margin:8px 0 0;padding:9px 12px;border-radius:10px;background:var(--gold-lt,#faf1e0);border:1px solid rgba(201,138,46,.45);color:var(--charcoal,#1a1208);font-size:.86rem;line-height:1.45}',
      '.ws-coach-hint b{font-weight:800}',
      '.quiz-opt.ws-coach-eliminated{opacity:.45;text-decoration:line-through;cursor:not-allowed;filter:grayscale(1)}',
      '.ws-coach-recall{margin:20px 0 6px;padding:16px 18px;border-radius:14px;background:var(--card,#fff);border:1.5px solid var(--border,rgba(64,59,51,.14));text-align:left}',
      '.ws-coach-recall-head{display:flex;align-items:center;gap:8px;margin:0 0 4px}',
      '.ws-coach-recall-head img{width:26px;height:26px;border-radius:50%;object-fit:cover}',
      '.ws-coach-recall h3{margin:0;font-family:Fredoka,Inter,sans-serif;font-size:1.05rem;color:var(--charcoal,#1a1208)}',
      '.ws-coach-recall-sub{margin:0 0 12px;font-size:.84rem;color:var(--charcoal-lt,#3d3224);line-height:1.45}',
      '.ws-coach-q{border:0;margin:0 0 12px;padding:0;min-width:0}',
      '.ws-coach-q legend{font-weight:800;font-size:.9rem;line-height:1.35;margin-bottom:6px;color:var(--charcoal,#1a1208)}',
      '.ws-coach-opt{display:flex;gap:8px;align-items:flex-start;padding:7px 10px;border:1px solid var(--border,rgba(64,59,51,.16));border-radius:9px;margin:4px 0;cursor:pointer;font-size:.85rem;line-height:1.4}',
      '.ws-coach-opt input{margin:2px 0 0;flex:0 0 auto}',
      '.ws-coach-opt span{min-width:0}',
      '.ws-coach-q.is-right .ws-coach-opt.is-picked{border-color:#16a34a;background:rgba(34,197,94,.1)}',
      '.ws-coach-q.is-wrong .ws-coach-opt.is-picked{border-color:#dc2626;background:rgba(239,68,68,.08)}',
      '.ws-coach-fix{margin:4px 0 0;font-size:.8rem;color:#b45309;line-height:1.4}',
      '.ws-coach-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}',
      '.ws-coach-btn{font:inherit;font-size:.86rem;font-weight:800;padding:9px 15px;border-radius:9px;border:1.5px solid var(--border,rgba(64,59,51,.18));background:var(--card,#fff);color:var(--charcoal,#1a1208);cursor:pointer}',
      '.ws-coach-btn.primary{background:var(--teal-dk,#4e7d80);border-color:var(--teal-dk,#4e7d80);color:#fff}',
      '.ws-coach-result{min-height:1.4em;margin:8px 0 0;font-size:.86rem;font-weight:700;line-height:1.45}',
      '.ws-coach-result.good{color:#15803d}',
      '.ws-coach-result.try{color:#b45309}',
      '@media(max-width:560px){.ws-coach-recall{padding:13px 14px}.ws-coach-opt{padding:8px}.ws-coach-btn{min-height:44px}}'
    ].join('');
    (document.head || document.documentElement).appendChild(style);
  }

  function text(el) {
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function optionLabel(opt) {
    var spans = opt.querySelectorAll('span');
    var last = spans[spans.length - 1];
    return text(last) || text(opt);
  }

  function correctIndex(gate) {
    if (gate.dataset && gate.dataset.k) {
      try { return parseInt(decodeURIComponent(atob(gate.dataset.k)), 10); } catch (e) {}
    }
    var plain = parseInt(gate.dataset ? gate.dataset.correct : '', 10);
    return isNaN(plain) ? -1 : plain;
  }

  function quizData(gate) {
    var question = text(gate.querySelector('.quiz-question, .quiz-q, .quiz-prompt'));
    var correct = correctIndex(gate);
    var opts = Array.prototype.slice.call(gate.querySelectorAll('.quiz-opt'));
    var options = [];
    opts.forEach(function (opt) {
      var idx = parseInt(opt.dataset ? opt.dataset.idx : '', 10);
      var label = optionLabel(opt);
      if (!isNaN(idx) && label) options.push({ idx: idx, label: label });
    });
    return {
      id: gate.id || '',
      question: question,
      options: options,
      correct: correct,
      valid: !!question && options.length >= 2 && correct >= 0 &&
        options.some(function (o) { return o.idx === correct; })
    };
  }

  /* ---------- hint ladder ---------- */

  function isWrong(gate) {
    var fb = gate.querySelector('.quiz-feedback');
    return !!fb && fb.classList.contains('wrong') && !fb.classList.contains('correct');
  }

  function activeOptions(gate) {
    return Array.prototype.slice.call(gate.querySelectorAll('.quiz-opt')).filter(function (opt) {
      return !opt.classList.contains('ws-coach-eliminated') && !opt.classList.contains('correct');
    });
  }

  function eliminateOne(gate) {
    var correct = correctIndex(gate);
    var all = Array.prototype.slice.call(gate.querySelectorAll('.quiz-opt')).filter(function (opt) {
      return !opt.classList.contains('ws-coach-eliminated');
    });
    if (all.length <= 2) return;
    var wrong = activeOptions(gate).filter(function (opt) {
      return parseInt(opt.dataset.idx, 10) !== correct;
    });
    var target = wrong[wrong.length - 1];
    if (!target) return;
    target.classList.add('ws-coach-eliminated');
    target.setAttribute('aria-disabled', 'true');
  }

  function narrowToTwo(gate) {
    var correct = correctIndex(gate);
    var keptWrong = false;
    activeOptions(gate).forEach(function (opt) {
      if (parseInt(opt.dataset.idx, 10) === correct) return;
      if (!keptWrong) { keptWrong = true; return; }
      opt.classList.add('ws-coach-eliminated');
      opt.setAttribute('aria-disabled', 'true');
    });
  }

  function clearHint(gate) {
    gate.removeAttribute('data-coach-attempts');
    var hint = gate.querySelector('.ws-coach-hint');
    if (hint) hint.remove();
    Array.prototype.forEach.call(gate.querySelectorAll('.ws-coach-eliminated'), function (opt) {
      opt.classList.remove('ws-coach-eliminated');
      opt.removeAttribute('aria-disabled');
    });
  }

  function hint(gate, tier) {
    var box = gate.querySelector('.ws-coach-hint');
    if (!box) {
      box = document.createElement('div');
      box.className = 'ws-coach-hint';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      var fb = gate.querySelector('.quiz-feedback');
      if (fb && fb.parentNode) fb.parentNode.insertBefore(box, fb.nextSibling);
      else gate.appendChild(box);
    }
    var message;
    if (tier <= 1) {
      message = 'Lumo: read the step above again, then pick the answer that matches what you just built.';
    } else if (tier === 2) {
      eliminateOne(gate);
      message = 'Lumo: I crossed out one answer that is not it. Try the rest.';
    } else {
      narrowToTwo(gate);
      message = 'Lumo: it is one of these two now. Compare them word by word.';
    }
    box.textContent = message;
  }

  function watchQuizzes() {
    document.addEventListener('click', function (e) {
      var opt = e.target && e.target.closest ? e.target.closest('.quiz-opt.ws-coach-eliminated') : null;
      if (opt) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.quiz-submit') : null;
      if (!btn) return;
      var gate = btn.closest('.quiz-gate');
      if (!gate) return;
      setTimeout(function () {
        if (gate.classList.contains('passed')) {
          clearHint(gate);
          return;
        }
        if (!isWrong(gate)) return;
        var tier = (parseInt(gate.getAttribute('data-coach-attempts'), 10) || 0) + 1;
        gate.setAttribute('data-coach-attempts', tier);
        hint(gate, tier);
      }, 250);
    }, true);
  }

  /* ---------- recall check ---------- */

  function workshopId() {
    try {
      if (document.body && document.body.dataset && document.body.dataset.workshopKey) {
        return document.body.dataset.workshopKey;
      }
    } catch (e) {}
    return (location.pathname.split('/').pop() || 'workshop').replace(/\.html?$/i, '');
  }

  function shuffled(list) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function pickQuestions() {
    var gates = Array.prototype.slice.call(document.querySelectorAll('.quiz-gate'));
    var byStep = {};
    gates.forEach(function (gate) {
      var data = quizData(gate);
      if (!data.valid) return;
      var step = gate.getAttribute('data-step') || gate.id || data.question;
      if (!byStep[step]) byStep[step] = data;
    });
    var unique = Object.keys(byStep).map(function (k) { return byStep[k]; });
    return shuffled(unique).slice(0, MAX_QUESTIONS);
  }

  function saveScore(score, total) {
    try {
      var all = JSON.parse(localStorage.getItem(RECALL_KEY) || '{}');
      if (!all || typeof all !== 'object' || Array.isArray(all)) all = {};
      var id = workshopId();
      var prev = all[id] || {};
      all[id] = {
        best: Math.max(score, parseInt(prev.best, 10) || 0),
        total: total,
        at: new Date().toISOString()
      };
      localStorage.setItem(RECALL_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  function buildRecall() {
    var finish = document.querySelector('#finishBanner, #finish-banner, .finish-banner');
    if (!finish || finish.querySelector('.ws-coach-recall')) return;
    var questions = pickQuestions();
    if (!questions.length) return;

    var section = document.createElement('section');
    section.className = 'ws-coach-recall';
    section.setAttribute('aria-labelledby', 'ws-coach-recall-title');

    var head = document.createElement('div');
    head.className = 'ws-coach-recall-head';
    var badge = document.createElement('img');
    badge.src = '/assets/mascots/lumo-badge.webp';
    badge.alt = '';
    badge.width = 26;
    badge.height = 26;
    var title = document.createElement('h3');
    title.id = 'ws-coach-recall-title';
    title.textContent = "Lumo's recall check";
    head.appendChild(badge);
    head.appendChild(title);

    var sub = document.createElement('p');
    sub.className = 'ws-coach-recall-sub';
    sub.textContent = 'Three quick questions from this workshop. No peeking. This is just to help it stick.';

    var form = document.createElement('form');
    form.noValidate = true;
    var fields = [];

    questions.forEach(function (q, qi) {
      var fieldset = document.createElement('fieldset');
      fieldset.className = 'ws-coach-q';
      var legend = document.createElement('legend');
      legend.textContent = (qi + 1) + '. ' + q.question;
      fieldset.appendChild(legend);

      q.options.forEach(function (opt) {
        var label = document.createElement('label');
        label.className = 'ws-coach-opt';
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'ws-recall-' + qi;
        input.value = String(opt.idx);
        var span = document.createElement('span');
        span.textContent = opt.label;
        label.appendChild(input);
        label.appendChild(span);
        fieldset.appendChild(label);
      });

      fields.push({ data: q, fieldset: fieldset });
      form.appendChild(fieldset);
    });

    var actions = document.createElement('div');
    actions.className = 'ws-coach-actions';
    var check = document.createElement('button');
    check.type = 'submit';
    check.className = 'ws-coach-btn primary';
    check.textContent = 'Check my recall';
    var again = document.createElement('button');
    again.type = 'button';
    again.className = 'ws-coach-btn';
    again.textContent = 'Try again';
    again.hidden = true;
    actions.appendChild(check);
    actions.appendChild(again);

    var result = document.createElement('p');
    result.className = 'ws-coach-result';
    result.setAttribute('role', 'status');
    result.setAttribute('aria-live', 'polite');

    form.appendChild(actions);
    form.appendChild(result);

    again.addEventListener('click', function () {
      form.reset();
      result.textContent = '';
      result.className = 'ws-coach-result';
      fields.forEach(function (f) {
        f.fieldset.classList.remove('is-right', 'is-wrong');
        Array.prototype.forEach.call(f.fieldset.querySelectorAll('.ws-coach-opt'), function (opt) {
          opt.classList.remove('is-picked');
          opt.style.pointerEvents = '';
        });
        var fix = f.fieldset.querySelector('.ws-coach-fix');
        if (fix) fix.remove();
      });
      again.hidden = true;
      check.disabled = false;
      Array.prototype.forEach.call(form.querySelectorAll('input'), function (input) { input.disabled = false; });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var score = 0;
      fields.forEach(function (f) {
        var picked = f.fieldset.querySelector('input:checked');
        var fix = f.fieldset.querySelector('.ws-coach-fix');
        if (fix) fix.remove();
        f.fieldset.classList.remove('is-right', 'is-wrong');
        Array.prototype.forEach.call(f.fieldset.querySelectorAll('.ws-coach-opt'), function (opt) {
          opt.classList.remove('is-picked');
        });
        if (picked) {
          picked.closest('.ws-coach-opt').classList.add('is-picked');
        }
        var isRight = picked && parseInt(picked.value, 10) === f.data.correct;
        if (isRight) {
          score++;
          f.fieldset.classList.add('is-right');
        } else {
          f.fieldset.classList.add('is-wrong');
          var answer = f.data.options.filter(function (o) { return o.idx === f.data.correct; })[0];
          if (answer) {
            var note = document.createElement('p');
            note.className = 'ws-coach-fix';
            note.textContent = 'Answer: ' + answer.label;
            f.fieldset.appendChild(note);
          }
        }
      });
      var total = fields.length;
      result.textContent = score === total
        ? 'You got all ' + total + '. That one stuck.'
        : 'You got ' + score + ' of ' + total + '. The ones marked red are worth another look.';
      result.className = 'ws-coach-result ' + (score === total ? 'good' : 'try');
      saveScore(score, total);
      Array.prototype.forEach.call(form.querySelectorAll('input'), function (input) { input.disabled = true; });
      check.disabled = true;
      again.hidden = false;
    });

    section.appendChild(head);
    section.appendChild(sub);
    section.appendChild(form);

    var support = finish.querySelector('.support-prompt');
    if (support && support.parentNode === finish) finish.insertBefore(section, support);
    else finish.appendChild(section);
  }

  ready(function () {
    injectCss();
    watchQuizzes();
    buildRecall();
  });
})();
