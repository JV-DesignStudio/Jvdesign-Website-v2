/* Workshop course nav (A2268).
   Adds a "Step 3 of 8" bar with a real Back and Next link on every workshop
   that belongs to an ordered course, plus a Continue card and a course map on
   the learn hub. The order lives in content/courses.json, built by
   scripts/build-course-map.js from the WS-NEXT blocks the pages already carry. */
(function () {
  'use strict';

  var COURSES_URL = '/content/courses.json';
  var LAST_KEY = 'jvds_last_workshop';
  var LAST_KEY_ALT = 'jvds-last-workshop';
  var COURSE_KEY = 'jvds_last_course_step';
  var HUB_SLUGS = { learn: 1, index: 1, workshop: 1, 'start-here': 1, 'learning-lab': 1, 'tiny-learners': 1, 'my-progress': 1, 'my-first-series': 1, 'my-first-3d-prints-fidget-toy': 1 };
  var coursesPromise = null;

  function slug() {
    return (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '');
  }

  function fetchCourses() {
    if (coursesPromise) return coursesPromise;
    coursesPromise = fetch(COURSES_URL, { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('courses ' + r.status);
        return r.json();
      })
      .then(function (data) {
        return Array.isArray(data.courses) ? data.courses : [];
      })
      .catch(function () {
        return [];
      });
    return coursesPromise;
  }

  function findStep(courses, id) {
    for (var i = 0; i < courses.length; i++) {
      var steps = courses[i].steps || [];
      for (var j = 0; j < steps.length; j++) {
        if (steps[j].slug === id) return { course: courses[i], index: j, steps: steps };
      }
    }
    return null;
  }

  function hrefFor(id) {
    return '/workshops/' + id + '.html';
  }

  function idFromHref(href) {
    var clean = String(href || '').split('#')[0].split('?')[0];
    var last = clean.split('/').pop() || '';
    return last.replace(/\.html?$/i, '');
  }

  /* One progress read for the whole hub. playerProfile is authoritative for
     finished workshops; per-workshop keys carry partial step progress. */
  var progressCache = null;
  function progressMap() {
    if (progressCache) return progressCache;
    var done = {}, started = {};
    try {
      if (window.playerProfile && window.playerProfile.state &&
          Array.isArray(window.playerProfile.state.completedWorkshops)) {
        window.playerProfile.state.completedWorkshops.forEach(function (id) { done[id] = true; });
      }
      var keyMap = window.WORKSHOP_KEY_TO_ID || {};
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || key.indexOf('jvds-') !== 0) continue;
        if (key === 'jvds_profile' || key === 'jvds_last_workshop' ||
            key === 'jvds_last_course_step' || key === 'jvds_daily_streak' ||
            key === 'jvds_step_fails' || key === 'jvds_last_activity') continue;
        if (key.indexOf('jvds_game') === 0 || /-canvas$/.test(key)) continue;
        var rec = null;
        try { rec = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { rec = null; }
        if (!rec || !Array.isArray(rec.completed) || typeof rec.total !== 'number' || rec.total <= 0) continue;
        var id = keyMap[key] || key.replace(/^jvds-/, '').replace(/-v\d+$/, '');
        if (!id) continue;
        if (rec.completed.length >= rec.total) {
          done[id] = true;
          delete started[id];
        } else if (rec.completed.length > 0) {
          var prev = started[id];
          if (!prev || rec.completed.length > prev.steps) {
            started[id] = { steps: rec.completed.length, total: rec.total };
          }
        }
      }
    } catch (e) { /* private mode: fall back to the empty map */ }
    progressCache = { done: done, started: started };
    return progressCache;
  }

  function stateFor(id) {
    var map = progressMap();
    if (map.done[id]) return { state: 'done' };
    if (map.started[id]) {
      return { state: 'progress', steps: map.started[id].steps, total: map.started[id].total };
    }
    return { state: 'new' };
  }

  function courseStatus(course) {
    var map = progressMap();
    var doneCount = 0, nextSlug = null;
    (course.steps || []).forEach(function (step) {
      if (map.done[step.slug]) doneCount++;
      else if (!nextSlug) nextSlug = step.slug;
    });
    return { done: doneCount, total: (course.steps || []).length, next: nextSlug };
  }

  function safeResume() {
    var raw;
    try {
      raw = localStorage.getItem(COURSE_KEY) || localStorage.getItem(LAST_KEY) || localStorage.getItem(LAST_KEY_ALT);
    } catch (e) {
      return null;
    }
    if (!raw) return null;
    if (/["'<>]/.test(raw) || /^\s*(javascript|data):/i.test(raw)) return null;
    try {
      var url = new URL(raw, location.href);
      if (url.origin !== location.origin) return null;
      if (!/^\/workshops\/[^/]+\.html$/.test(url.pathname)) return null;
      var id = url.pathname.split('/').pop().replace(/\.html?$/i, '');
      if (HUB_SLUGS[id]) return null;
      return url.pathname;
    } catch (e) {
      return null;
    }
  }

  function remember() {
    try {
      localStorage.setItem(COURSE_KEY, location.pathname);
    } catch (e) {}
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function shortLabel(title) {
    var text = String(title || '').replace(/\s+/g, ' ').trim();
    var match = text.match(/^(Episode\s+\d+|Part\s+\d+|Who Goes There\?\s+Part\s+\d+)\s*[:.]?\s*(.*)$/i);
    if (match) {
      text = match[1] + (match[2] ? ': ' + match[2] : '');
    }
    if (text.length > 40) text = text.slice(0, 37).trim() + '\u2026';
    return text;
  }

  function insertNav(nav) {
    if (document.querySelector('[data-course-nav]')) return;
    var anchor = document.getElementById('main-content') || document.querySelector('main');
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(nav, anchor);
    } else {
      document.body.insertBefore(nav, document.body.firstChild);
    }
  }

  function renderNav(courses) {
    var match = findStep(courses, slug());
    if (!match) return;
    var steps = match.steps;
    var index = match.index;
    var course = match.course;
    var prev = index > 0 ? steps[index - 1] : null;
    var next = index < steps.length - 1 ? steps[index + 1] : null;

    var nav = el('nav', 'ws-course-nav');
    nav.setAttribute('data-course-nav', course.id);
    nav.setAttribute('aria-label', course.name + ' course progress');

    var inner = el('div', 'ws-course-nav-inner');
    var top = el('div', 'ws-course-nav-top');
    top.appendChild(el('span', 'ws-course-nav-course', course.name));
    top.appendChild(el('span', 'ws-course-nav-count', 'Step ' + (index + 1) + ' of ' + steps.length));
    inner.appendChild(top);

    var links = el('div', 'ws-course-nav-links');
    var back = el('a', 'ws-course-nav-link ws-course-nav-prev');
    back.href = prev ? hrefFor(prev.slug) : (course.hub || '/workshop');
    back.textContent = prev ? '\u2190 ' + shortLabel(prev.title) : '\u2190 Course map';
    links.appendChild(back);

    var map = el('a', 'ws-course-nav-link ws-course-nav-hub', 'Course map');
    map.href = course.hub || '/workshop';
    links.appendChild(map);

    var forward = el('a', 'ws-course-nav-link ws-course-nav-next');
    forward.href = next ? hrefFor(next.slug) : (course.hub || '/workshop');
    forward.textContent = next ? shortLabel(next.title) + ' \u2192' : 'Course map \u2192';
    links.appendChild(forward);

    inner.appendChild(links);
    nav.appendChild(inner);
    insertNav(nav);
  }

  function renderResume(container, courses) {
    var section = container.closest('[data-learn-resume-section]') || container;
    var path = safeResume();
    if (!path) {
      container.hidden = true;
      if (section !== container) section.hidden = true;
      return;
    }
    var id = path.split('/').pop().replace(/\.html?$/i, '');
    var match = findStep(courses, id);
    var title = match ? match.steps[match.index].title : id.replace(/[-_]/g, ' ');
    var courseName = match ? match.course.name : 'Your last workshop';

    var card = el('a', 'learn-resume-card');
    card.href = path;
    var icon = el('span', 'learn-resume-icon', '\u25B6');
    icon.setAttribute('aria-hidden', 'true');
    card.appendChild(icon);
    var body = el('span', 'learn-resume-body');
    body.appendChild(el('strong', 'learn-resume-title', 'Continue where you left off'));
    body.appendChild(el('span', 'learn-resume-sub', title));
    body.appendChild(el('span', 'learn-resume-meta', courseName + (match ? ' \u00b7 Step ' + (match.index + 1) + ' of ' + match.steps.length : '')));
    card.appendChild(body);
    var cta = el('span', 'learn-resume-cta', 'Resume \u2192');
    card.appendChild(cta);
    container.replaceChildren(card);
  }

  function renderMap(container, courses, resumePath) {
    if (!courses.length) {
      container.replaceChildren();
      return;
    }
    var resumeId = resumePath ? idFromHref(resumePath) : '';
    var frag = document.createDocumentFragment();
    courses.forEach(function (course) {
      var match = findStep([course], resumeId);
      var status = courseStatus(course);
      var card = el('a', 'learn-course-card');
      card.href = match ? resumePath : (status.next ? hrefFor(status.next) : hrefFor(course.steps[0].slug));
      card.appendChild(el('span', 'learn-course-name', course.name));
      var meta;
      if (status.total && status.done === status.total) {
        meta = '\u2713 Done \u00b7 ' + status.total + ' step' + (status.total === 1 ? '' : 's');
      } else if (status.done) {
        meta = status.done + ' of ' + status.total + ' done';
      } else {
        meta = status.total + ' step' + (status.total === 1 ? '' : 's');
      }
      if (match) meta = 'Step ' + (match.index + 1) + ' of ' + status.total + ' \u00b7 continue';
      card.appendChild(el('span', 'learn-course-meta', meta));
      if (match) card.classList.add('is-current');
      else if (status.done === status.total) card.classList.add('is-done');
      frag.appendChild(card);
    });
    container.replaceChildren(frag);
  }

  function courseByHubId(courses, id) {
    for (var i = 0; i < courses.length; i++) {
      var course = courses[i];
      if (idFromHref(course.hub || '') === id) return course;
    }
    return null;
  }

  function decorateCatalogue(courses) {
    var cards = document.querySelectorAll('.course-card, .ep-card');
    Array.prototype.forEach.call(cards, function (card) {
      if (card.querySelector('.ws-progress-badge')) return;
      var id = idFromHref(card.getAttribute('href'));
      var kind = '';
      var text = '';

      if (card.querySelector('.course-series')) {
        // Collapsed long series: show how many episodes are done, not just
        // whether the series hub page itself was finished.
        var course = courseByHubId(courses || [], id);
        if (course) {
          var status = courseStatus(course);
          if (status.total && status.done >= status.total) { kind = 'done'; text = '\u2713 Series done'; }
          else if (status.done > 0) { kind = 'doing'; text = status.done + ' of ' + status.total + ' done'; }
        }
      } else {
        var state = stateFor(id);
        if (state.state === 'done') { kind = 'done'; text = '\u2713 Done'; }
        else if (state.state === 'progress') { kind = 'doing'; text = '\u25B6 In progress'; }
      }

      if (!kind) return;
      card.classList.add(kind === 'done' ? 'ws-done' : 'ws-inprogress');
      card.style.position = 'relative';
      card.appendChild(el('span', 'ws-progress-badge ws-progress-badge--' + kind, text));
    });
  }

  function updateHero(courses) {
    var cta = document.getElementById('wlPrimaryCta');
    if (!cta) return;
    var label = cta.querySelector('[data-wl-cta-label]') || cta.querySelector('span');
    var path = safeResume();
    if (path) {
      var match = findStep(courses, idFromHref(path));
      var title = match ? match.steps[match.index].title : idFromHref(path).replace(/[-_]/g, ' ');
      var prefix = 'Continue: ';
      // Finished the saved step? Point at the next one instead of sending the
      // learner back to work they have already done.
      if (match && stateFor(idFromHref(path)).state === 'done' && match.index < match.steps.length - 1) {
        var next = match.steps[match.index + 1];
        path = hrefFor(next.slug);
        title = next.title;
        prefix = 'Up next: ';
      }
      cta.href = path;
      if (label) label.textContent = prefix + shortLabel(title);
      cta.setAttribute('aria-label', prefix + title);
      return;
    }
    if (Object.keys(progressMap().done).length) {
      cta.href = '#workshop-finder';
      if (label) label.textContent = 'Pick your next workshop';
      cta.setAttribute('aria-label', 'Pick your next workshop');
    }
  }

  function initHub(courses) {
    var resumeMount = document.querySelector('[data-learn-resume]');
    var mapMount = document.querySelector('[data-learn-course-map]');
    if (!resumeMount && !mapMount) return;
    var resumePath = safeResume();
    if (resumeMount) renderResume(resumeMount, courses);
    if (mapMount) renderMap(mapMount, courses, resumePath);
  }

  function start() {
    fetchCourses().then(function (courses) {
      if (findStep(courses, slug())) remember();
      renderNav(courses);
      initHub(courses);
      if (HUB_SLUGS[slug()]) {
        decorateCatalogue(courses);
        updateHero(courses);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
