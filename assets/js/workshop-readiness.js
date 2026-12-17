/* Workshop readiness check (A2288).
   A reusable three-question start check for flagship courses. The questions
   and the earlier-course link live in content/readiness-checks.json, so one
   component covers every configured course without a new page per workshop.
   Passing is remembered in sessionStorage for the rest of the session. */
(function () {
  'use strict';

  var DATA_URL = '/content/readiness-checks.json';
  var PREFIX = 'jvds_readiness_';

  function slug() {
    return (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '');
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function sessionGet(key) {
    try { return sessionStorage.getItem(key); } catch (e) { return null; }
  }

  function sessionSet(key, value) {
    try { sessionStorage.setItem(key, value); } catch (e) {}
  }

  function sessionRemove(key) {
    try { sessionStorage.removeItem(key); } catch (e) {}
  }

  function anchor() {
    var outcome = document.querySelector('.ws-outcome');
    if (outcome && outcome.parentNode) return { parent: outcome.parentNode, before: outcome };
    var main = document.querySelector('main');
    if (main) return { parent: main, before: main.firstChild };
    return { parent: document.body, before: document.body.firstChild };
  }

  function renderPassed(section, check, key) {
    var inner = section.querySelector('.ws-readiness-inner');
    var title = inner.querySelector('.ws-readiness-title');
    if (title) title.textContent = 'You are ready for ' + check.course;

    var form = inner.querySelector('.ws-readiness-form');
    if (form) form.hidden = true;

    var result = inner.querySelector('.ws-readiness-result');
    result.hidden = false;
    result.className = 'ws-readiness-result is-pass';
    result.replaceChildren();

    var badge = el('p', 'ws-readiness-ready');
    badge.appendChild(el('strong', '', 'Ready to start. '));
    badge.appendChild(document.createTextNode('Lumo will remember this for this session.'));
    result.appendChild(badge);

    var again = el('button', 'ws-readiness-again', 'Check again');
    again.type = 'button';
    again.addEventListener('click', function () {
      sessionRemove(key);
      result.hidden = true;
      result.replaceChildren();
      if (title) title.textContent = 'Ready for ' + check.course + '?';
      var f = inner.querySelector('.ws-readiness-form');
      if (f) {
        f.hidden = false;
        if (f.reset) f.reset();
      }
      var first = inner.querySelector('input[type="radio"]');
      if (first && first.focus) first.focus();
    });
    result.appendChild(again);
  }

  function renderFail(result, check) {
    result.hidden = false;
    result.className = 'ws-readiness-result is-fail';
    result.replaceChildren();

    var lead = el('p', 'ws-readiness-fail-text', 'Not sure yet? An earlier course is a good place to start.');
    result.appendChild(lead);

    var link = el('a', 'ws-readiness-link', check.earlier.label);
    link.href = check.earlier.href;
    result.appendChild(link);

    if (check.earlier.note) {
      result.appendChild(el('p', 'ws-readiness-note', check.earlier.note));
    }
    result.appendChild(el('p', 'ws-readiness-note', 'You can still scroll down and start this course whenever you like.'));
  }

  function build(section, check, key) {
    var titleId = 'ws-readiness-title-' + check.courseId;
    section.className = 'ws-readiness';
    section.setAttribute('data-readiness', check.courseId);
    section.setAttribute('aria-labelledby', titleId);

    var inner = el('div', 'ws-readiness-inner');
    var kicker = el('p', 'ws-readiness-kicker');
    var icon = document.createElement('img');
    icon.src = '/assets/mascots/lumo-badge.webp';
    icon.alt = '';
    icon.width = 22;
    icon.height = 22;
    icon.loading = 'lazy';
    kicker.appendChild(icon);
    kicker.appendChild(document.createTextNode(' Lumo\'s quick start check'));
    inner.appendChild(kicker);

    var title = el('h2', 'ws-readiness-title', 'Ready for ' + check.course + '?');
    title.id = titleId;
    inner.appendChild(title);

    inner.appendChild(el('p', 'ws-readiness-intro',
      'Three quick questions before you start. It takes under a minute, and there is no wrong answer. This just helps you pick the right starting point.'));

    var form = el('form', 'ws-readiness-form');
    form.setAttribute('novalidate', '');

    check.questions.forEach(function (question, index) {
      var fieldset = el('fieldset', 'ws-readiness-question');
      var legend = el('legend', '', (index + 1) + '. ' + question);
      fieldset.appendChild(legend);

      var options = el('div', 'ws-readiness-options');
      [
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'Not sure yet' }
      ].forEach(function (opt) {
        var label = el('label', 'ws-readiness-opt');
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'readiness-' + check.courseId + '-' + index;
        input.value = opt.value;
        label.appendChild(input);
        label.appendChild(document.createTextNode(' ' + opt.label));
        options.appendChild(label);
      });
      fieldset.appendChild(options);
      form.appendChild(fieldset);
    });

    var submitWrap = el('div', 'ws-readiness-actions');
    var submit = el('button', 'ws-readiness-submit', 'Check my start');
    submit.type = 'submit';
    submitWrap.appendChild(submit);
    form.appendChild(submitWrap);

    var result = el('div', 'ws-readiness-result');
    result.hidden = true;
    result.setAttribute('role', 'status');
    result.setAttribute('aria-live', 'polite');

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var allYes = true;
      var answered = 0;

      check.questions.forEach(function (q, index) {
        var picked = form.querySelector('input[name="readiness-' + check.courseId + '-' + index + '"]:checked');
        if (picked) answered++;
        if (!picked || picked.value !== 'yes') allYes = false;
      });

      if (answered < check.questions.length) {
        result.hidden = false;
        result.className = 'ws-readiness-result is-fail';
        result.replaceChildren(el('p', 'ws-readiness-fail-text', 'Answer all three questions first, then check your start again.'));
        return;
      }

      if (allYes) {
        sessionSet(key, 'pass');
        renderPassed(section, check, key);
      } else {
        sessionRemove(key);
        renderFail(result, check);
      }
    });

    inner.appendChild(form);
    inner.appendChild(result);
    section.appendChild(inner);

    if (sessionGet(key) === 'pass') renderPassed(section, check, key);
  }

  function start() {
    fetch(DATA_URL, { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) throw new Error('readiness ' + response.status);
        return response.json();
      })
      .then(function (data) {
        var list = Array.isArray(data.checks) ? data.checks : [];
        var page = slug();
        var check = null;
        for (var i = 0; i < list.length; i++) {
          if (list[i] && (list[i].step === page || list[i].courseId === page)) { check = list[i]; break; }
        }
        if (!check || document.querySelector('[data-readiness]')) return;
        if (!check.earlier || !check.earlier.href || !Array.isArray(check.questions) || check.questions.length !== 3) return;

        var section = document.createElement('section');
        build(section, check, PREFIX + check.courseId);
        var spot = anchor();
        spot.parent.insertBefore(section, spot.before);
      })
      .catch(function () { /* never block the workshop if the component cannot load */ });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
