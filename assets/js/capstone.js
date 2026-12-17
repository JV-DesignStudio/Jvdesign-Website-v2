/* My Capstone (A2291).
   A local, account-free show-what-you-made page. Reads finished courses from
   content/courses.json and the learner's on-device progress, then lets them
   add a note, an optional screenshot and one thing they would improve next.
   Everything stays in localStorage and the page prints or downloads as one file. */
(function () {
  'use strict';

  var COURSES_URL = '/content/courses.json';
  var DOWNLOADS_URL = '/content/workshop-downloads.json';
  var CAPSTONE_PREFIX = 'jvds_capstone_';
  var TOOL_SAVES = [
    { key: 'jvds_sprite_anim', label: 'Sprite Animator', href: '/tools/sprite-animator.html', array: true },
    { key: 'jvds_palettes', label: 'Colour Palette', href: '/tools/colour-palette.html', array: true },
    { key: 'jvds_trading_card_library', label: 'Trading Card Designer', href: '/tools/trading-card-designer.html', array: true },
    { key: 'jvds_story_slots', label: 'Story Editor', href: '/tools/story-editor.html', array: true },
    { key: 'jvds_sound_auto', label: 'Sound Studio', href: '/tools/sound-studio.html' },
    { key: 'jvds_bitmapfont', label: 'Bitmap Font Maker', href: '/tools/bitmap-font-maker.html' },
    { key: 'jvds_gdd', label: 'GDD Builder', href: '/tools/gdd-builder.html' },
    { key: 'jvds_level_slots_v2', label: 'Level Designer', href: '/tools/level-designer.html', array: true },
    { key: 'jv_arcade_slot_0', label: 'Arcade Game Maker', href: '/tools/arcade-game-maker.html' },
    { key: 'jvds_icon_gen', label: 'Icon Generator', href: '/tools/icon-generator.html' },
    { key: 'jvds_gamelogo_saved', label: 'Game Logo Maker', href: '/tools/game-logo-maker.html' },
    { key: 'jvds_screenshot', label: 'Screenshot Generator', href: '/tools/screenshot-generator.html' },
    { key: 'jvds_store_page', label: 'Store Page Builder', href: '/tools/store-page-builder.html' },
    { key: 'jvds_pd_saves_v1', label: 'Particle Designer', href: '/tools/particle-designer.html', array: true },
    { key: 'jvds_gameidea_history', label: 'Game Idea Generator', href: '/tools/game-idea-generator.html', array: true },
    { key: 'jvds_builder_saves', label: 'BuildLab', href: '/tools/buildlab.html', array: true }
  ];

  var state = { courses: [], downloads: {}, finished: [], exports: [] };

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

  function safeHref(value) {
    if (typeof value !== 'string') return '';
    var href = value.trim();
    if (!href || href.charAt(0) !== '/' || /^\/\//.test(href)) return '';
    if (/[a-z][a-z0-9+.-]*:/i.test(href) || /[\s"'<>\\]/.test(href)) return '';
    return href;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function status(message) {
    var node = document.getElementById('capstoneStatus');
    if (node) node.textContent = message || '';
  }

  function doneSet() {
    var done = {};
    try {
      var profile = readJSON('jvds_profile');
      if (profile && Array.isArray(profile.completedWorkshops)) {
        profile.completedWorkshops.forEach(function (id) { if (id) done[id] = true; });
      }
    } catch (e) {}
    try {
      var map = window.WORKSHOP_KEY_TO_ID || {};
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || key.indexOf('jvds-') !== 0) continue;
        if (key === 'jvds_profile' || key === 'jvds_last_workshop' || key === 'jvds_last_course_step' ||
            key === 'jvds_daily_streak' || key === 'jvds_step_fails' || key === 'jvds_last_activity') continue;
        if (key.indexOf('jvds_game') === 0) continue;
        var rec = null;
        try { rec = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { rec = null; }
        if (!rec || !Array.isArray(rec.completed) || typeof rec.total !== 'number' || rec.total <= 0) continue;
        if (rec.completed.length >= rec.total) {
          var id = map[key] || key.replace(/^jvds-/, '').replace(/-v\d+$/, '');
          if (id) done[id] = true;
        }
      }
    } catch (e) {}
    return done;
  }

  function capstoneKey(courseId) {
    return CAPSTONE_PREFIX + courseId;
  }

  function readEntry(courseId) {
    var saved = readJSON(capstoneKey(courseId));
    if (!saved) return { made: '', improve: '', note: '', shot: '' };
    return {
      made: typeof saved.made === 'string' ? saved.made : '',
      improve: typeof saved.improve === 'string' ? saved.improve : '',
      note: typeof saved.note === 'string' ? saved.note : '',
      shot: typeof saved.shot === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(saved.shot) ? saved.shot : ''
    };
  }

  function writeEntry(courseId, entry) {
    try {
      localStorage.setItem(capstoneKey(courseId), JSON.stringify(entry));
      return true;
    } catch (e) {
      return false;
    }
  }

  function keepDefaults(course) {
    var last = course.steps[course.steps.length - 1];
    if (!last) return { made: '', note: '' };
    var keep = readJSON('jvds_workshop_card_' + last.slug);
    if (!keep || typeof keep !== 'object') return { made: '', note: '' };
    return {
      made: typeof keep.made === 'string' ? keep.made : '',
      note: typeof keep.learned === 'string' ? keep.learned : ''
    };
  }

  function findFinalDownload(course) {
    var last = course.steps[course.steps.length - 1];
    if (!last) return null;
    return state.downloads[last.slug] || null;
  }

  function scanExports() {
    var out = { projects: [], tools: [] };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || key.indexOf('jvds.project.') !== 0) continue;
        var project = readJSON(key);
        if (!project) continue;
        var href = safeHref(project.page);
        if (!href) continue;
        out.projects.push({
          key: key,
          title: typeof project.title === 'string' && project.title.trim() ? project.title.trim() : 'Saved project',
          href: href,
          updated: typeof project.updated === 'string' ? project.updated : ''
        });
      }
    } catch (e) {}
    out.projects.sort(function (a, b) {
      return (Date.parse(b.updated) || 0) - (Date.parse(a.updated) || 0);
    });

    TOOL_SAVES.forEach(function (tool) {
      var raw = null;
      try { raw = localStorage.getItem(tool.key); } catch (e) {}
      if (!raw) return;
      var count = 1;
      if (tool.array) {
        var list = readJSON(tool.key);
        if (!Array.isArray(list)) return;
        count = list.filter(Boolean).length;
        if (!count) return;
      }
      out.tools.push({ key: tool.key, label: tool.label, href: tool.href, count: count });
    });
    return out;
  }

  function downloadBlob(filename, mime, content) {
    try {
      var blob = new Blob([content], { type: mime });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      status('Downloaded ' + filename);
      return true;
    } catch (e) {
      status('Could not start the download in this browser.');
      return false;
    }
  }

  function makeDownloadButton(label, filename, mime, getContent, extraClass) {
    var btn = el('button', 'capstone-btn' + (extraClass ? ' ' + extraClass : ''), label);
    btn.type = 'button';
    btn.addEventListener('click', function () { downloadBlob(filename, mime, getContent()); });
    return btn;
  }

  function updatePrintSummary(card, entry) {
    var made = card.querySelector('.capstone-print-made');
    var improve = card.querySelector('.capstone-print-improve');
    var note = card.querySelector('.capstone-print-note');
    if (made) made.textContent = entry.made || '(what I made will appear here)';
    if (improve) improve.textContent = entry.improve || '(one improvement will appear here)';
    if (note) note.textContent = entry.note || '';
  }

  function renderShot(container, course, entry, onChange) {
    container.replaceChildren();
    if (!entry.shot) {
      container.appendChild(el('p', 'capstone-shot-empty', 'No screenshot yet. You can add one, or just keep a note.'));
      return;
    }
    var img = document.createElement('img');
    img.src = entry.shot;
    img.alt = 'Screenshot for ' + course.name;
    img.className = 'capstone-shot-img';
    container.appendChild(img);
    var remove = el('button', 'capstone-btn capstone-shot-remove', 'Remove screenshot');
    remove.type = 'button';
    remove.addEventListener('click', function () {
      entry.shot = '';
      writeEntry(course.id, entry);
      onChange(entry);
      renderShot(container, course, entry, onChange);
      status('Screenshot removed.');
    });
    container.appendChild(remove);
  }

  function readShotFile(file, done, fail) {
    if (!file || !/^image\//i.test(file.type || '')) { fail('Choose an image file for the screenshot.'); return; }
    if (file.size > 6 * 1024 * 1024) { fail('That image is over 6 MB. Choose a smaller screenshot.'); return; }
    var reader = new FileReader();
    reader.onerror = function () { fail('That image could not be read.'); };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { fail('That image could not be opened.'); };
      img.onload = function () {
        try {
          var maxWidth = 560;
          var scale = Math.min(1, maxWidth / (img.naturalWidth || maxWidth));
          var w = Math.max(1, Math.round((img.naturalWidth || maxWidth) * scale));
          var h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          done(canvas.toDataURL('image/jpeg', 0.78));
        } catch (e) {
          fail('That image could not be prepared.');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function buildCourseCard(course) {
    var entry = readEntry(course.id);
    var defaults = keepDefaults(course);
    if (!entry.made && defaults.made) entry.made = defaults.made;
    if (!entry.note && defaults.note) entry.note = defaults.note;

    var card = el('article', 'capstone-card');
    card.setAttribute('data-capstone-course', course.id);

    var head = el('div', 'capstone-card-head');
    var titles = el('div', 'capstone-card-titles');
    titles.appendChild(el('h3', 'capstone-course-name', course.name));
    titles.appendChild(el('p', 'capstone-course-meta', course.steps.length + ' of ' + course.steps.length + ' steps done'));
    head.appendChild(titles);

    var firstHref = course.hub && safeHref(course.hub) ? course.hub : '/workshop';
    var reopen = el('a', 'capstone-card-link', 'Open course');
    reopen.href = firstHref;
    head.appendChild(reopen);
    card.appendChild(head);

    var controls = el('div', 'capstone-controls');
    var madeId = 'capstone-made-' + course.id;
    var improveId = 'capstone-improve-' + course.id;
    var noteId = 'capstone-note-' + course.id;
    var shotId = 'capstone-shot-' + course.id;

    function field(labelText, id, field, value, multiline, placeholder, maxLength) {
      var wrap = el('div', 'capstone-field');
      var label = el('label', 'capstone-label', labelText);
      label.htmlFor = id;
      wrap.appendChild(label);
      var control = document.createElement(multiline ? 'textarea' : 'input');
      if (!multiline) control.type = 'text';
      if (multiline) control.rows = 2;
      control.id = id;
      control.className = 'capstone-input';
      control.maxLength = maxLength;
      control.placeholder = placeholder;
      control.value = value;
      control.setAttribute('data-field', field);
      control.addEventListener('input', function () {
        entry[field] = control.value;
        updatePrintSummary(card, entry);
        if (writeEntry(course.id, entry)) status('Saved on this device.');
        else status('This browser could not save that change. Check your storage space.');
      });
      wrap.appendChild(control);
      return wrap;
    }

    controls.appendChild(field('What I made', madeId, 'made', entry.made, false, 'A playable platformer with coins...', 100));
    controls.appendChild(field('One thing I would improve next', improveId, 'improve', entry.improve, false, 'I would add a timer and a second level.', 160));
    controls.appendChild(field('Note or screenshot caption', noteId, 'note', entry.note, true, 'What I learned, what was tricky, how to play it.', 320));

    var shotWrap = el('div', 'capstone-field');
    var shotLabel = el('label', 'capstone-label', 'A screenshot of your project');
    shotLabel.htmlFor = shotId;
    shotWrap.appendChild(shotLabel);
    var shotInput = document.createElement('input');
    shotInput.type = 'file';
    shotInput.accept = 'image/*';
    shotInput.id = shotId;
    shotInput.className = 'capstone-file';
    shotInput.setAttribute('data-field', 'shot');
    var shotPreview = el('div', 'capstone-shot-preview');
    var printShotHost = null;
    var syncPrintShot = function (next) {
      if (!printShotHost) return;
      printShotHost.replaceChildren();
      if (next.shot) {
        var img = document.createElement('img');
        img.src = next.shot;
        img.alt = 'Screenshot for ' + course.name;
        img.className = 'capstone-shot-img';
        printShotHost.appendChild(img);
      }
    };
    var onChange = function (next) { updatePrintSummary(card, next); syncPrintShot(next); };
    renderShot(shotPreview, course, entry, onChange);
    shotInput.addEventListener('change', function () {
      var file = shotInput.files && shotInput.files[0];
      if (!file) return;
      readShotFile(file, function (dataUrl) {
        entry.shot = dataUrl;
        if (!writeEntry(course.id, entry)) {
          entry.shot = '';
          status('That screenshot was too big to save. Try a smaller image or use a note.');
        } else {
          status('Screenshot saved on this device.');
        }
        renderShot(shotPreview, course, entry, onChange);
        shotInput.value = '';
      }, function (message) {
        status(message);
        shotInput.value = '';
      });
    });
    shotWrap.appendChild(shotInput);
    shotWrap.appendChild(shotPreview);
    controls.appendChild(shotWrap);
    card.appendChild(controls);

    var printOnly = el('div', 'capstone-print-only');
    printOnly.appendChild(el('p', 'capstone-print-line', 'What I made:'));
    printOnly.appendChild(el('p', 'capstone-print-made'));
    printOnly.appendChild(el('p', 'capstone-print-line', 'I would improve next:'));
    printOnly.appendChild(el('p', 'capstone-print-improve'));
    var printNote = el('p', 'capstone-print-note');
    printOnly.appendChild(printNote);
    printShotHost = el('div', 'capstone-print-shot');
    printOnly.appendChild(printShotHost);
    card.appendChild(printOnly);
    updatePrintSummary(card, entry);
    syncPrintShot(entry);

    var downloads = el('div', 'capstone-downloads no-print');
    downloads.appendChild(el('strong', 'capstone-downloads-title', 'Downloads'));
    var dl = findFinalDownload(course);
    if (dl) {
      var dlLink = el('a', 'capstone-btn capstone-dl', dl.label || 'Download project');
      dlLink.href = safeHref(dl.url) ? dl.url : '#';
      if (dlLink.href !== '#') dlLink.setAttribute('download', '');
      downloads.appendChild(dlLink);
    }
    var finalStep = course.steps[course.steps.length - 1];
    if (finalStep) {
      var stepLink = el('a', 'capstone-btn', 'Open final step');
      stepLink.href = '/workshops/' + finalStep.slug + '.html';
      downloads.appendChild(stepLink);
    }
    downloads.appendChild(makeDownloadButton(
      'Download my project note',
      course.id + '-capstone-note.txt',
      'text/plain;charset=utf-8',
      function () {
        var now = readEntry(course.id);
        return [
          course.name,
          'Steps: ' + course.steps.length + ' of ' + course.steps.length + ' done',
          'What I made: ' + (now.made || '(not written yet)'),
          'I would improve next: ' + (now.improve || '(not written yet)'),
          now.note ? 'Note: ' + now.note : ''
        ].filter(Boolean).join('\n') + '\n';
      }
    ));
    card.appendChild(downloads);

    return card;
  }

  function renderCourses(finished) {
    var mount = document.getElementById('capstoneCourses');
    if (!mount) return;
    mount.replaceChildren();
    if (!finished.length) {
      var empty = el('div', 'capstone-empty');
      empty.appendChild(el('p', 'capstone-empty-title', 'No finished courses yet.'));
      empty.appendChild(el('p', 'capstone-empty-text',
        'When you complete every step in a course, it appears here with room for a note, a screenshot and your next improvement.'));
      var cta = el('a', 'capstone-btn capstone-btn-primary', 'Find a course');
      cta.href = '/workshop';
      empty.appendChild(cta);
      mount.appendChild(empty);
      return;
    }
    var fragment = document.createDocumentFragment();
    finished.forEach(function (course) { fragment.appendChild(buildCourseCard(course)); });
    mount.appendChild(fragment);
  }

  function renderExports(exports) {
    var mount = document.getElementById('capstoneExports');
    if (!mount) return;
    mount.replaceChildren();
    var total = exports.projects.length + exports.tools.length;
    if (!total) {
      mount.appendChild(el('p', 'capstone-empty-note',
        'No saved projects or tool exports found on this device yet. Save something in a tool or build-along and it will be listed here.'));
      return;
    }
    if (exports.projects.length) {
      var list = el('ul', 'capstone-export-list');
      exports.projects.forEach(function (project) {
        var item = el('li', 'capstone-export-item');
        item.appendChild(el('span', 'capstone-export-name', project.title));
        var open = el('a', 'capstone-btn', 'Open project');
        open.href = project.href;
        item.appendChild(open);
        item.appendChild(makeDownloadButton('Download project file', 'jvds-project-' + project.key.replace(/[^a-z0-9.-]+/gi, '-') + '.json',
          'application/json',
          function () {
            var raw = localStorage.getItem(project.key);
            try { return JSON.stringify(JSON.parse(raw || '{}'), null, 2) + '\n'; } catch (e) { return (raw || '') + '\n'; }
          }));
        list.appendChild(item);
      });
      mount.appendChild(list);
    }
    if (exports.tools.length) {
      var toolList = el('ul', 'capstone-export-list');
      exports.tools.forEach(function (tool) {
        var item = el('li', 'capstone-export-item');
        item.appendChild(el('span', 'capstone-export-name', tool.label + (tool.count > 1 ? ' (' + tool.count + ' saves)' : '')));
        var open = el('a', 'capstone-btn', 'Open tool');
        open.href = tool.href;
        item.appendChild(open);
        item.appendChild(makeDownloadButton('Download save file', 'jvds-' + tool.key.replace(/[^a-z0-9.-]+/gi, '-') + '.json',
          'application/json',
          function () { return (localStorage.getItem(tool.key) || '') + '\n'; }));
        toolList.appendChild(item);
      });
      mount.appendChild(toolList);
    }
  }

  function buildPageHtml() {
    var done = doneSet();
    var finished = state.courses.filter(function (course) {
      return course.steps && course.steps.length && course.steps.every(function (step) { return done[step.slug]; });
    });
    var parts = [];
    parts.push('<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">');
    parts.push('<title>My Capstone | JVDesignStudio</title>');
    parts.push('<style>body{font-family:Inter,system-ui,sans-serif;line-height:1.6;color:#1a1208;background:#fbf8f2;max-width:820px;margin:0 auto;padding:28px 20px}h1{font-family:Fredoka,cursive}h2{font-family:Fredoka,cursive;margin-top:28px}article{border:1.5px solid #ddd4c4;border-radius:12px;padding:16px;margin:14px 0;break-inside:avoid}p{margin:0 0 8px}.label{font-weight:800}img{max-width:100%;border-radius:8px;margin-top:8px}li{margin:6px 0}</style>');
    parts.push('</head><body><h1>My Capstone</h1>');
    parts.push('<p>Saved from JVDesignStudio on ' + escapeHtml(new Date().toLocaleDateString()) + '. This page stays on this device.</p>');
    parts.push('<h2>Finished courses</h2>');
    if (!finished.length) parts.push('<p>No finished courses yet.</p>');
    finished.forEach(function (course) {
      var entry = readEntry(course.id);
      parts.push('<article data-course="' + escapeHtml(course.id) + '">');
      parts.push('<h3>' + escapeHtml(course.name) + '</h3>');
      parts.push('<p class="label">What I made</p><p>' + escapeHtml(entry.made || '(not written yet)') + '</p>');
      parts.push('<p class="label">One thing I would improve next</p><p>' + escapeHtml(entry.improve || '(not written yet)') + '</p>');
      if (entry.note) parts.push('<p class="label">Note</p><p>' + escapeHtml(entry.note) + '</p>');
      if (entry.shot) parts.push('<img alt="Screenshot for ' + escapeHtml(course.name) + '" src="' + escapeHtml(entry.shot) + '">');
      parts.push('</article>');
    });
    var exportsNow = scanExports();
    parts.push('<h2>Saved projects and exports</h2>');
    if (!exportsNow.projects.length && !exportsNow.tools.length) parts.push('<p>No saved projects or tool exports yet.</p>');
    if (exportsNow.projects.length || exportsNow.tools.length) {
      parts.push('<ul>');
      exportsNow.projects.forEach(function (p) { parts.push('<li>Project: ' + escapeHtml(p.title) + '</li>'); });
      exportsNow.tools.forEach(function (t) { parts.push('<li>Tool: ' + escapeHtml(t.label) + (t.count > 1 ? ' (' + t.count + ' saves)' : '') + '</li>'); });
      parts.push('</ul>');
    }
    parts.push('</body></html>\n');
    return parts.join('');
  }

  async function fetchJson(url) {
    try {
      var response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) return null;
      return await response.json();
    } catch (e) {
      return null;
    }
  }

  async function loadAndRender() {
    var coursesData = await fetchJson(COURSES_URL);
    if (!state.courses.length) {
      state.courses = coursesData && Array.isArray(coursesData.courses) ? coursesData.courses : [];
    }
    if (!Object.keys(state.downloads).length) {
      var downloadsData = await fetchJson(DOWNLOADS_URL);
      var list = downloadsData && Array.isArray(downloadsData.downloads) ? downloadsData.downloads : [];
      list.forEach(function (item) { if (item && item.id) state.downloads[item.id] = item; });
    }

    var done = doneSet();
    state.finished = state.courses.filter(function (course) {
      return course.steps && course.steps.length && course.steps.every(function (step) { return done[step.slug]; });
    });
    state.exports = scanExports();
    renderCourses(state.finished);
    renderExports(state.exports);
  }

  function init() {
    var printBtn = document.getElementById('capstonePrint');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

    var downloadBtn = document.getElementById('capstoneDownload');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', function () {
        downloadBlob('my-capstone-' + new Date().toISOString().slice(0, 10) + '.html', 'text/html;charset=utf-8', buildPageHtml());
      });
    }

    window.JVDSCapstone = { refresh: loadAndRender };
    window.addEventListener('storage', function () { loadAndRender(); });
    loadAndRender();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
