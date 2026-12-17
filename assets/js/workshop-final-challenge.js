/* Workshop end-of-course challenge (A2269).
   One shared final stage for a flagship course. The challenge combines ideas
   from earlier episodes, has no walkthrough, awards XP once and resets cleanly.
   Data lives in content/course-challenges.json keyed by the last step slug. */
(function () {
  'use strict';

  var DATA_URL = '/content/course-challenges.json';

  function slug() {
    return (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '');
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function readJSON(key) {
    try {
      var raw = localStorage.getItem(key);
      var data = raw ? JSON.parse(raw) : null;
      return data && typeof data === 'object' ? data : null;
    } catch (e) {
      return null;
    }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  function removeKey(key) {
    try { localStorage.removeItem(key); } catch (e) {}
  }

  function storedFlag(key) {
    try { return localStorage.getItem(key) === '1'; } catch (e) { return false; }
  }

  function storeFlag(key) {
    try { localStorage.setItem(key, '1'); } catch (e) {}
  }

  function awardOnce(check, awardKey) {
    if (storedFlag(awardKey)) return false;
    var profile = window.playerProfile;
    if (profile && typeof profile.addXP === 'function') {
      try {
        profile.addXP(check.xp || 150, 'course-challenge:' + check.courseId);
        storeFlag(awardKey);
        return true;
      } catch (e) { return false; }
    }
    return false;
  }

  function build(section, check) {
    var attemptKey = 'jvds_final_challenge_' + check.courseId;
    var awardKey = 'jvds_final_challenge_award_' + check.courseId;
    var titleId = 'ws-final-challenge-title-' + check.courseId;
    var xp = check.xp || 150;

    section.className = 'ws-final-challenge';
    section.setAttribute('data-final-challenge', check.courseId);
    section.setAttribute('aria-labelledby', titleId);

    var inner = el('div', 'ws-final-challenge-inner');

    var kicker = el('p', 'ws-final-challenge-kicker');
    var icon = document.createElement('img');
    icon.src = '/assets/mascots/ember-badge.webp';
    icon.alt = '';
    icon.width = 22;
    icon.height = 22;
    icon.loading = 'lazy';
    kicker.appendChild(icon);
    kicker.appendChild(document.createTextNode(' Ember\'s final challenge'));
    inner.appendChild(kicker);

    var title = el('h2', 'ws-final-challenge-title', check.title);
    title.id = titleId;
    inner.appendChild(title);
    inner.appendChild(el('p', 'ws-final-challenge-intro', check.intro));
    inner.appendChild(el('p', 'ws-final-challenge-meta',
      check.questions.length + ' mixed questions and 1 build task. Finish it to earn ' + xp + ' XP once.'));

    var form = el('form', 'ws-final-challenge-form');
    form.setAttribute('novalidate', '');

    var list = el('ol', 'ws-final-challenge-tasks');
    var hintNodes = {};

    check.questions.forEach(function (task, index) {
      var item = el('li', 'ws-final-challenge-task');
      item.setAttribute('data-task', task.id);

      var fieldset = el('fieldset', 'ws-final-challenge-fieldset');
      var legend = el('legend', '', '');
      legend.appendChild(el('span', 'ws-final-challenge-tag', 'From ' + task.from));
      legend.appendChild(el('span', 'ws-final-challenge-prompt', (index + 1) + '. ' + task.prompt));
      fieldset.appendChild(legend);

      var options = el('div', 'ws-final-challenge-options');
      task.options.forEach(function (option, optionIndex) {
        var label = el('label', 'ws-final-challenge-opt');
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'final-' + check.courseId + '-' + task.id;
        input.value = String(optionIndex);
        label.appendChild(input);
        label.appendChild(document.createTextNode(' ' + option));
        options.appendChild(label);
      });
      fieldset.appendChild(options);
      item.appendChild(fieldset);

      var hint = el('p', 'ws-final-challenge-hint');
      hint.hidden = true;
      item.appendChild(hint);
      hintNodes[task.id] = hint;

      list.appendChild(item);
    });
    form.appendChild(list);

    var buildBox = el('div', 'ws-final-challenge-build');
    buildBox.appendChild(el('h3', 'ws-final-challenge-build-title', 'Build task'));
    var buildTag = el('p', 'ws-final-challenge-build-from', 'From ' + check.build.from);
    buildBox.appendChild(buildTag);
    buildBox.appendChild(el('p', 'ws-final-challenge-build-prompt', check.build.prompt));
    buildBox.appendChild(el('p', 'ws-final-challenge-build-detail', check.build.detail));

    var confirmLabel = el('label', 'ws-final-challenge-confirm');
    var confirmInput = document.createElement('input');
    confirmInput.type = 'checkbox';
    confirmInput.name = 'final-' + check.courseId + '-build';
    confirmLabel.appendChild(confirmInput);
    confirmLabel.appendChild(document.createTextNode(' ' + check.build.confirm));
    buildBox.appendChild(confirmLabel);
    form.appendChild(buildBox);

    var actions = el('div', 'ws-final-challenge-actions');
    var submit = el('button', 'ws-final-challenge-submit', 'Finish challenge');
    submit.type = 'submit';
    actions.appendChild(submit);
    form.appendChild(actions);

    var result = el('div', 'ws-final-challenge-result');
    result.hidden = true;
    result.setAttribute('role', 'status');
    result.setAttribute('aria-live', 'polite');

    var footer = el('div', 'ws-final-challenge-footer');
    var reset = el('button', 'ws-final-challenge-reset', 'Reset challenge');
    reset.type = 'button';
    footer.appendChild(reset);

    function clearMarks() {
      form.querySelectorAll('.ws-final-challenge-task').forEach(function (taskEl) {
        taskEl.classList.remove('is-wrong');
      });
      Object.keys(hintNodes).forEach(function (id) {
        hintNodes[id].hidden = true;
        hintNodes[id].textContent = '';
      });
    }

    function showComplete() {
      form.hidden = true;
      clearMarks();
      result.hidden = false;
      result.className = 'ws-final-challenge-result is-complete';
      result.replaceChildren();
      result.appendChild(el('p', 'ws-final-challenge-done', 'Challenge complete! You earned ' + xp + ' XP for this course.'));
      result.appendChild(el('p', 'ws-final-challenge-done-sub',
        'You mixed the game loop, collision and platform ideas from earlier episodes. That is the same thinking every game needs.'));
      section.setAttribute('data-challenge-complete', 'true');
    }

    function resetChallenge() {
      removeKey(attemptKey);
      clearMarks();
      form.reset();
      form.hidden = false;
      result.hidden = true;
      result.replaceChildren();
      section.removeAttribute('data-challenge-complete');
      var first = form.querySelector('input[type="radio"]');
      if (first && first.focus) first.focus();
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearMarks();

      var answers = {};
      var missing = false;
      var allCorrect = true;

      check.questions.forEach(function (task) {
        var picked = form.querySelector('input[name="final-' + check.courseId + '-' + task.id + '"]:checked');
        if (!picked) { missing = true; return; }
        answers[task.id] = Number(picked.value);
        if (Number(picked.value) !== task.correct) {
          allCorrect = false;
          var taskEl = form.querySelector('[data-task="' + task.id + '"]');
          if (taskEl) taskEl.classList.add('is-wrong');
          var hint = hintNodes[task.id];
          if (hint) {
            hint.textContent = task.hint || 'Have another look at an earlier episode.';
            hint.hidden = false;
          }
        }
      });

      var buildDone = !!form.querySelector('input[name="final-' + check.courseId + '-build"]:checked');

      if (missing) {
        result.hidden = false;
        result.className = 'ws-final-challenge-result is-fail';
        result.replaceChildren(el('p', 'ws-final-challenge-fail', 'Answer every question and tick the build task before finishing.'));
        return;
      }
      if (!allCorrect) {
        result.hidden = false;
        result.className = 'ws-final-challenge-result is-fail';
        result.replaceChildren(el('p', 'ws-final-challenge-fail', 'Not quite yet. Read the hint under each marked question and try again.'));
        return;
      }
      if (!buildDone) {
        result.hidden = false;
        result.className = 'ws-final-challenge-result is-fail';
        result.replaceChildren(el('p', 'ws-final-challenge-fail', 'Your mixed answers are right. Now add the collectible to your game and tick the build task.'));
        return;
      }

      writeJSON(attemptKey, { completed: true, answers: answers, build: true, at: new Date().toISOString() });
      awardOnce(check, awardKey);
      showComplete();
    });

    reset.addEventListener('click', resetChallenge);

    inner.appendChild(form);
    inner.appendChild(result);
    inner.appendChild(footer);
    section.appendChild(inner);

    var saved = readJSON(attemptKey);
    if (saved && saved.completed === true) showComplete();
  }

  function start() {
    fetch(DATA_URL, { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) throw new Error('challenges ' + response.status);
        return response.json();
      })
      .then(function (data) {
        var list = Array.isArray(data.challenges) ? data.challenges : [];
        var page = slug();
        var check = null;
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].step === page) { check = list[i]; break; }
        }
        if (!check || document.querySelector('[data-final-challenge]')) return;
        if (!Array.isArray(check.questions) || check.questions.length < 2 || !check.build) return;

        var main = document.querySelector('main.workshop') || document.querySelector('main');
        if (!main) return;
        var section = document.createElement('section');
        build(section, check);
        main.appendChild(section);
      })
      .catch(function () { /* never block the workshop if the component cannot load */ });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
