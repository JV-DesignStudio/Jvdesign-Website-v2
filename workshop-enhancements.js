/**
 * workshop-enhancements.js
 * Shared enhancements for all My First Minecraft Mod workshop pages.
 * Features: copy buttons, localStorage progress, grown-up mode, sticky progress, Stuck? collapsibles, reset.
 */
(function () {
  'use strict';

  function siteChrome() {
    return !!(document.body && document.body.hasAttribute('data-site-chrome'));
  }

  // ── INJECTED STYLES ──────────────────────────────────────────────────────────
  const css = `
    /* Copy button */
    .code-label { justify-content: space-between !important; align-items: center; }
    .copy-btn {
      background: rgba(255,255,255,.07);
      border: 1px solid rgba(255,255,255,.14);
      color: rgba(232,234,242,.55);
      font-size: .63rem;
      font-weight: 800;
      letter-spacing: .07em;
      text-transform: uppercase;
      padding: 3px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: all .15s;
      font-family: 'Inter',sans-serif;
      flex-shrink: 0;
      line-height: 1;
    }
    .copy-btn:hover { background: rgba(255,255,255,.14); color: #fff; }
    .copy-btn.copied { background: rgba(6,214,160,.18); border-color: rgba(6,214,160,.35); color: #06d6a0; }

    /* Grown-up mode toggle */
    .grownup-toggle-btn {
      background: rgba(255,209,102,.08);
      border: 1px solid rgba(255,209,102,.22);
      color: rgba(255,209,102,.7);
      font-size: .73rem;
      font-weight: 700;
      padding: 5px 11px;
      border-radius: 8px;
      cursor: pointer;
      transition: all .15s;
      white-space: nowrap;
      font-family: 'Inter',sans-serif;
    }
    .grownup-toggle-btn:hover,
    .grownup-toggle-btn.active { background: rgba(255,209,102,.16); border-color: rgba(255,209,102,.45); color: #ffd166; }
    @media(max-width:860px){ .grownup-toggle-btn { display: none !important; } }
    /* A802 lesson plan link stays visible on small screens (it is a link, not a toggle) */
    a.grownup-toggle-btn.lesson-plan-btn { text-decoration: none; }
    @media(max-width:860px){ a.grownup-toggle-btn.lesson-plan-btn { display: inline-block !important; } }

    /* Grown-up notes */
    .grownup-note {
      display: none;
      background: rgba(255,209,102,.05);
      border: 1px solid rgba(255,209,102,.18);
      border-left: 3px solid #ffd166;
      border-radius: 10px;
      padding: 12px 15px;
      margin: 14px 0;
      font-size: .82rem;
      line-height: 1.65;
      color: rgba(255,230,150,.85);
    }
    .grownup-note > strong {
      display: block;
      font-size: .7rem;
      letter-spacing: .09em;
      text-transform: uppercase;
      color: #ffd166;
      margin-bottom: 5px;
    }
    body.grownup-mode .grownup-note { display: block; }

    /* Stuck? collapsible */
    .stuck-section {
      margin: 14px 0;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(248,113,113,.22);
    }
    .stuck-title {
      background: rgba(248,113,113,.07);
      padding: 10px 14px;
      font-size: .82rem;
      font-weight: 700;
      color: rgba(248,113,113,.85);
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      user-select: none;
      transition: background .15s;
      list-style: none;
    }
    .stuck-title:hover { background: rgba(248,113,113,.12); }
    .stuck-arrow { margin-left: auto; font-size: .72rem; color: rgba(248,113,113,.55); }
    .stuck-body {
      background: rgba(248,113,113,.04);
      padding: 13px 15px;
      font-size: .83rem;
      line-height: 1.65;
      color: rgba(232,234,242,.75);
      border-top: 1px solid rgba(248,113,113,.12);
    }
    .stuck-body ul { padding-left: 18px; margin: 6px 0; }
    .stuck-body li { margin-bottom: 6px; }
    .stuck-body strong { color: #fff; }
    .stuck-body code {
      background: #2a2d3a;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: .78rem;
      font-family: 'JetBrains Mono','Courier New',monospace;
      color: #c9d1e0;
    }

    /* Sticky progress bar */
    .progress-wrap.progress-sticky {
      position: sticky;
      top: 68px;
      z-index: 89;
      background: rgba(10,11,16,.96);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid rgba(255,255,255,.06);
      padding-bottom: 14px;
      margin-left: 0;
      margin-right: 0;
      max-width: 100%;
    }
    .progress-wrap.progress-sticky .progress-header,
    .progress-wrap.progress-sticky .progress-track,
    .progress-wrap.progress-sticky .step-dots {
      max-width: 1100px;
      margin-left: auto;
      margin-right: auto;
    }

    /* Reset button (A1457: raised from white .2 for contrast) */
    .reset-progress-btn {
      background: none;
      border: 1px solid rgba(255,255,255,.08);
      color: rgba(255,255,255,.65);
      font-size: .68rem;
      padding: 4px 11px;
      border-radius: 6px;
      cursor: pointer;
      transition: all .15s;
      font-family: 'Inter',sans-serif;
      margin-top: 6px;
    }
    .reset-progress-btn:hover { border-color: rgba(248,113,113,.5); color: #f87171; }

    /* Report issue button */
    .report-issue-fab {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 900;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      background: rgba(26,29,42,.92);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(255,255,255,.12);
      color: rgba(232,234,242,.6);
      font-family: 'Fredoka',cursive;
      font-size: .78rem;
      font-weight: 600;
      padding: 9px 16px;
      border-radius: 12px;
      cursor: pointer;
      text-decoration: none;
      transition: all .2s;
      box-shadow: 0 4px 16px rgba(0,0,0,.25);
    }
    .report-issue-fab:hover {
      background: rgba(248,113,113,.12);
      border-color: rgba(248,113,113,.35);
      color: #f87171;
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(0,0,0,.3);
    }
    .report-issue-fab .report-icon { font-size: 1rem; line-height: 1; }
    @media(max-width:480px) {
      .report-issue-fab { bottom: 16px; right: 16px; font-size: .72rem; padding: 8px 12px; }
    }

    /* Per-step stuck help */
    .step-stuck-inject { margin: 14px 0 0; }
    .step-stuck-toggle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(248,113,113,.06);
      border: 1px solid rgba(248,113,113,.2);
      color: #FCA5A5;
      font-size: .78rem;
      font-weight: 700;
      padding: 7px 13px;
      border-radius: 8px;
      cursor: pointer;
      transition: all .15s;
      font-family: 'Inter',sans-serif;
      width: 100%;
      justify-content: flex-start;
    }
    .step-stuck-toggle:hover, .step-stuck-toggle.open {
      background: rgba(248,113,113,.12);
      border-color: rgba(248,113,113,.35);
      color: #f87171;
    }
    .step-stuck-toggle.open::after { content: ' ▲'; font-size: .65rem; margin-left: auto; }
    .step-stuck-toggle:not(.open)::after { content: ' ▼'; font-size: .65rem; margin-left: auto; }
    .step-stuck-panel {
      background: rgba(248,113,113,.04);
      border: 1px solid rgba(248,113,113,.14);
      border-top: none;
      border-radius: 0 0 8px 8px;
      padding: 14px 15px;
      margin-top: -1px;
    }
    .step-stuck-panel-title {
      font-size: .75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: .07em;
      color: rgba(248,113,113,.7);
      margin: 0 0 8px;
    }
    .step-stuck-steps {
      margin: 0 0 10px;
      padding-left: 1.3em;
      font-size: .83rem;
      line-height: 1.65;
      color: rgba(232,234,242,.78);
    }
    .step-stuck-steps li { margin-bottom: 6px; }
    .step-stuck-steps strong { color: #fff; }
    .step-stuck-link {
      display: block;
      font-size: .8rem;
      color: rgba(248,113,113,.8);
      text-decoration: none;
      margin-top: 7px;
      transition: color .15s;
    }
    .step-stuck-link:hover { color: #f87171; text-decoration: underline; }

    /* Interactive improvements */
    .quiz-feedback.show, .cc-feedback.show, .cf-feedback.show, .tf-feedback.show {
      animation: feedbackSlide .3s ease-out;
    }
    @keyframes feedbackSlide {
      from { opacity: 0; transform: translateY(-8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .quiz-opt.disabled {
      opacity: 0.35 !important;
      pointer-events: none !important;
      text-decoration: line-through;
    }
    .quiz-opt:not(.disabled):not(.correct):not(.wrong):hover {
      transform: translateX(4px);
      transition: transform .15s ease;
    }
    .quiz-next-btn.show {
      animation: btnPulse .6s ease-out;
    }
    @keyframes btnPulse {
      0% { transform: scale(0.9); opacity: 0; }
      50% { transform: scale(1.05); }
      100% { transform: scale(1); opacity: 1; }
    }
    .cc-blank:focus, .cf-blank:focus {
      outline: 2px solid rgba(124,108,240,.5);
      outline-offset: 2px;
      box-shadow: 0 0 0 4px rgba(124,108,240,.15);
    }
    .cc-blank.correct, .cf-blank.correct {
      background: rgba(6,214,160,.12) !important;
      border-color: rgba(6,214,160,.5) !important;
    }
    .cc-blank.wrong, .cf-blank.wrong {
      background: rgba(248,113,113,.12) !important;
      border-color: rgba(248,113,113,.5) !important;
      animation: shake .4s ease;
    }
    @keyframes shake {
      0%,100% { transform: translateX(0); }
      20% { transform: translateX(-4px); }
      40% { transform: translateX(4px); }
      60% { transform: translateX(-3px); }
      80% { transform: translateX(3px); }
    }
    .quiz-opt.wrong {
      animation: shake .4s ease;
    }
    .order-item {
      transition: border-color .3s ease, transform .15s ease;
    }
    .order-item:hover:not(.locked) {
      transform: translateX(4px);
    }

    /* Fast-track mode toggle */
    .fast-track-btn {
      background: rgba(56,189,248,.07);
      border: 1px solid rgba(56,189,248,.2);
      color: #7DD3FC;
      font-size: .73rem;
      font-weight: 700;
      padding: 5px 11px;
      border-radius: 8px;
      cursor: pointer;
      transition: all .15s;
      white-space: nowrap;
      font-family: 'Inter',sans-serif;
    }
    .fast-track-btn:hover,
    .fast-track-btn.active { background: rgba(56,189,248,.14); border-color: rgba(56,189,248,.4); color: #38bdf8; }
    @media(max-width:860px){ .fast-track-btn { display: none !important; } }

    /* Elements hidden in fast-track mode */
    body.fast-track-mode .box,
    body.fast-track-mode .callout,
    body.fast-track-mode .callout-box,
    body.fast-track-mode .info-box,
    body.fast-track-mode .tip-box,
    body.fast-track-mode .note-box,
    body.fast-track-mode .explain-box,
    body.fast-track-mode .lesson-map,
    body.fast-track-mode .blueprint-coach,
    body.fast-track-mode .step-stuck-inject {
      display: none !important;
    }
    body.fast-track-mode .step-nav {
      margin-top: 10px !important;
    }
  `;

  const styleEl = document.createElement('style');
  styleEl.id = 'workshop-enhancements-css';
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  // ── STORAGE KEY ─────────────────────────────────────────────────────────────
  const storageKey = 'wkp_' + location.pathname.replace(/\W+/g, '_').replace(/^_|_$/g, '');

  // ── COPY BUTTONS ────────────────────────────────────────────────────────────
  function makeCopyBtn(getTextFn) {
    var btn = document.createElement('button');
    btn.className = 'copy-btn';
    btn.textContent = 'Copy';
    btn.setAttribute('aria-label', 'Copy code to clipboard');
    btn.onclick = function (e) {
      e.stopPropagation();
      var text = getTextFn();
      var done = function () {
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(function () { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
      } else {
        fallbackCopy(text, done);
      }
    };
    return btn;
  }

  function attachCopyButtons(root) {
    root = root || document;
    // Pattern 1: .code-wrap (Minecraft / Roblox / Godot workshops)
    root.querySelectorAll('.code-wrap').forEach(function (wrap) {
      var label = wrap.querySelector('.code-label');
      var body = wrap.querySelector('.code-body');
      if (!label || !body) return;
      if (label.querySelector('.copy-btn')) return;
      label.appendChild(makeCopyBtn(function () { return body.innerText || body.textContent || ''; }));
    });

    // Pattern 2: .code-block (Unity / Unreal / Stardew / OpenRCT2 workshops)
    root.querySelectorAll('.code-block').forEach(function (block) {
      var header = block.querySelector('.code-block-header');
      var pre = block.querySelector('.code-pre');
      if (!header || !pre) return;
      if (header.querySelector('.copy-btn')) return;
      header.style.justifyContent = 'space-between';
      header.appendChild(makeCopyBtn(function () { return pre.innerText || pre.textContent || ''; }));
    });
  }

  // ── PER-STEP STUCK HELP ──────────────────────────────────────────────────────
  function makeStuckEl() {
    var stuckAnchor = document.getElementById('ws-stuck-title');
    var cheatsheet = document.querySelector('a[href*="cheatsheet"]');

    var wrap = document.createElement('div');
    wrap.className = 'step-stuck-inject';

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'step-stuck-toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<span aria-hidden="true">❓</span> Stuck on this step?';

    var panel = document.createElement('div');
    panel.className = 'step-stuck-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'region');

    var html =
      '<p class="step-stuck-panel-title">Try this before giving up</p>' +
      '<ol class="step-stuck-steps">' +
        '<li>Read any error message in the console exactly. The first line is the clue.</li>' +
        '<li>Compare your code with the block above character by character. One wrong capital or missing bracket breaks it.</li>' +
        '<li>Click <strong>Apply</strong> again after re-reading the step from the top.</li>' +
      '</ol>';

    if (stuckAnchor) {
      html += '<a class="step-stuck-link" href="#ws-stuck-title">→ Full troubleshooting for this workshop</a>';
    }
    if (cheatsheet) {
      html += '<a class="step-stuck-link" href="' + cheatsheet.href + '" target="_blank" rel="noopener noreferrer">→ Open the cheatsheet in a new tab</a>';
    }

    panel.innerHTML = html;

    toggle.onclick = function () {
      var nowOpen = panel.hidden;
      panel.hidden = !nowOpen;
      toggle.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      toggle.classList.toggle('open', nowOpen);
      if (nowOpen) panel.querySelector('a, li') && panel.querySelector('a, li').focus && panel.focus();
    };

    wrap.appendChild(toggle);
    wrap.appendChild(panel);
    return wrap;
  }

  function attachStuckHelp(root) {
    root = root || document;

    // Pattern A: dynamic #stepBody
    var dynamicBody = (root && root.id === 'stepBody') ? root
      : (root === document ? document.getElementById('stepBody') : null);
    if (dynamicBody && !dynamicBody.querySelector('.step-stuck-inject')) {
      var nav = dynamicBody.querySelector('.step-nav');
      var el = makeStuckEl();
      if (nav && nav.parentElement) {
        // Insert before nav using its actual parent (may be nested due to unclosed tags)
        nav.parentElement.insertBefore(el, nav);
      } else {
        dynamicBody.appendChild(el);
      }
    }

    // Pattern B: static .step-card pages
    if (root.querySelectorAll) {
      root.querySelectorAll('.step-card .step-body').forEach(function (body) {
        if (body.querySelector('.step-stuck-inject')) return;
        var quizGate = body.querySelector('.quiz-gate');
        var el = makeStuckEl();
        if (quizGate) body.insertBefore(el, quizGate);
        else body.appendChild(el);
      });
    }
  }

  // ── COMBINED STEP ENHANCEMENTS (copy + stuck help) ────────────────────────
  function attachStepEnhancements(root) {
    attachCopyButtons(root);
    attachStuckHelp(root);
  }

  function initCopyButtons() {
    attachStepEnhancements(document);

    // Re-run whenever step content is swapped in (dynamic step builders)
    var stepBody = document.getElementById('stepBody');
    if (stepBody && typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(function () { attachStepEnhancements(stepBody); });
      obs.observe(stepBody, { childList: true, subtree: true });
    }
  }

  function fallbackCopy(text, cb) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { document.execCommand('copy'); cb(); } catch (e) { /* silent */ }
    document.body.removeChild(ta);
  }

  // ── GROWN-UP MODE ─────────────────────────────────────────────────────────────
  function initTeacherMode() {
    // No header button, grown-up notes are opt-in via body.grownup-mode only
    if (siteChrome()) return;
    var active = localStorage.getItem('grownup_mode') === '1';
    if (active) document.body.classList.add('grownup-mode');
  }


  // ── STUCK? COLLAPSIBLES ──────────────────────────────────────────────────────
  function initStuckSections() {
    document.querySelectorAll('.stuck-section').forEach(function (section) {
      var title = section.querySelector('.stuck-title');
      var body = section.querySelector('.stuck-body');
      if (!title || !body) return;

      var arrow = document.createElement('span');
      arrow.className = 'stuck-arrow';
      arrow.textContent = '▶';
      title.appendChild(arrow);

      body.style.display = 'none';

      title.onclick = function () {
        var open = body.style.display !== 'none';
        body.style.display = open ? 'none' : 'block';
        arrow.textContent = open ? '▶' : '▼';
      };
    });
  }

  // ── STICKY PROGRESS ──────────────────────────────────────────────────────────
  function initStickyProgress() {
    var prog = document.querySelector('.progress-wrap');
    var hero = document.querySelector('.hero');
    if (!prog || !hero || typeof IntersectionObserver === 'undefined') return;

    var obs = new IntersectionObserver(function (entries) {
      prog.classList.toggle('progress-sticky', !entries[0].isIntersecting);
    }, { threshold: 0 });
    obs.observe(hero);
  }

  // ── LEARNING MAP ────────────────────────────────────────────────────────────
  function initLearningMap() {
    if (document.querySelector('.lesson-map')) return;

    var stepCards = document.querySelectorAll('.step-card[id^="step-"]');
    var builder = document.querySelector('.main-layout .steps-panel, .main-layout .game-panel, .layout .steps-col, .layout .game-col');
    var progress = document.querySelector('.progress-wrap');
    var xp = document.querySelector('.xp-wrap');
    if (!stepCards.length && !builder) return;

    var total = window.WORKSHOP_TOTAL || stepCards.length || 0;
    var active = 1;
    stepCards.forEach(function (card, idx) {
      if (card.classList.contains('active-step') || card.classList.contains('open')) active = idx + 1;
    });

    var title = document.querySelector('h1');
    var cleanTitle = title ? title.textContent.replace(/\s+/g, ' ').trim() : 'this workshop';
    var map = document.createElement('section');
    map.className = 'lesson-map';
    map.setAttribute('aria-label', 'Workshop learning path');

    var totalText = total ? total + ' guided steps' : 'guided build';
    var mode = builder ? 'Interactive builder' : 'Step-by-step workshop';
    map.innerHTML =
      '<div class="lesson-map-card">' +
        '<div class="lesson-map-kicker">' + mode + '</div>' +
        '<div class="lesson-map-title">Build, test, then unlock the next piece.</div>' +
        '<div class="lesson-map-text">' + cleanTitle + ' is designed as a visible path: make one working part, prove you understand it, then keep moving.</div>' +
      '</div>' +
      '<div class="lesson-map-card lesson-map-step">' +
        '<div class="lesson-map-num">1</div><div class="lesson-map-small">Build<span>Follow the action list</span></div>' +
      '</div>' +
      '<div class="lesson-map-card lesson-map-step">' +
        '<div class="lesson-map-num">2</div><div class="lesson-map-small">Check<span>Answer or test it</span></div>' +
      '</div>' +
      '<div class="lesson-map-card lesson-map-step">' +
        '<div class="lesson-map-num">3</div><div class="lesson-map-small">Unlock<span>' + totalText + '</span></div>' +
      '</div>';

    var anchor = progress || xp || document.querySelector('.hero');
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(map, anchor.nextSibling);
    }

    if (stepCards.length) {
      stepCards.forEach(function (card, idx) {
        var header = card.querySelector('.step-header');
        if (!header) return;
        header.setAttribute('aria-label', 'Step ' + (idx + 1) + ' of ' + total + '. Open this step.');
      });
    }

    document.documentElement.style.setProperty('--workshop-active-step', active);
  }

  // ── BLUEPRINT COACH ─────────────────────────────────────────────────────────
  function initBlueprintCoach() {
    if (document.querySelector('.blueprint-coach')) return;

    var hasBlueprintSurface = document.querySelector('.bp-outer, .bp-canvas-wrap');
    var hasBuilderShell = document.querySelector('.main-layout, .layout');
    if (!hasBlueprintSurface || !hasBuilderShell) return;

    var coach = document.createElement('section');
    coach.className = 'blueprint-coach';
    coach.setAttribute('aria-label', 'Blueprint workshop guide');
    coach.innerHTML =
      '<div class="blueprint-coach-card blueprint-coach-lead">' +
        '<div class="blueprint-coach-kicker">Blueprint build loop</div>' +
        '<strong>Wire the graph, apply the feature, then test the game.</strong>' +
        '<span>Each step should feel like Unreal: connect the nodes, apply the change and check the live preview before moving on.</span>' +
      '</div>' +
      '<div class="blueprint-coach-card"><b>Read pins</b><span>Outputs on the right connect to inputs on the left.</span></div>' +
      '<div class="blueprint-coach-card"><b>Type values</b><span>Click value fields and enter the exact number or label asked for.</span></div>' +
      '<div class="blueprint-coach-card"><b>Test preview</b><span>After applying a step, look for the visible change in the game.</span></div>';

    var anchor = document.querySelector('.lesson-map') || document.querySelector('.xp-wrap') || document.querySelector('.hero');
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(coach, anchor.nextSibling);
    }

    document.querySelectorAll('.task-list').forEach(function (list) {
      list.setAttribute('aria-label', 'Blueprint wiring checklist');
    });

    document.querySelectorAll('.bp-canvas-wrap, .bp-outer').forEach(function (wrap) {
      if (!wrap.hasAttribute('tabindex')) wrap.setAttribute('tabindex', '0');
    });
  }

  // ── PROGRESS PERSISTENCE ─────────────────────────────────────────────────────
  function saveStep(n) {
    try {
      var saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (saved.indexOf(n) === -1) { saved.push(n); localStorage.setItem(storageKey, JSON.stringify(saved)); }
    } catch (e) { /* silent */ }
  }

  function restoreProgress() {
    try {
      var saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!saved.length) return;

      var TOTAL = window.TOTAL || 12;
      // dedupe + sort
      var sorted = saved.map(Number).filter(function (n, i, a) { return a.indexOf(n) === i; }).sort(function (a, b) { return a - b; });

      sorted.forEach(function (n) {
        // Sync internal Set if accessible (requires var completed in page)
        if (window.completed) window.completed.add(n);

        var card = document.getElementById('step-' + n);
        if (!card) return;
        card.classList.remove('open', 'active-step', 'locked');
        card.classList.add('completed');

        var statusEl = document.getElementById('status-' + n);
        if (statusEl) { statusEl.textContent = 'Done ✓'; statusEl.className = 'step-status ss-done'; }

        var dot = document.getElementById('dot-' + n);
        if (dot) { dot.classList.remove('active'); dot.classList.add('done'); dot.textContent = '✓'; }
      });

      var lastDone = sorted[sorted.length - 1];

      // Unlock the next incomplete step
      if (lastDone < TOTAL) {
        var nextCard = document.getElementById('step-' + (lastDone + 1));
        if (nextCard && !nextCard.classList.contains('completed')) {
          nextCard.classList.remove('locked');
          nextCard.classList.add('open', 'active-step');
          var ns = document.getElementById('status-' + (lastDone + 1));
          if (ns) { ns.textContent = 'In Progress'; ns.className = 'step-status ss-active'; }
          var nd = document.getElementById('dot-' + (lastDone + 1));
          if (nd) nd.classList.add('active');
        }
      }

      // Update progress bar
      var count = window.completed ? window.completed.size : sorted.length;
      var pct = Math.round((count / TOTAL) * 100);
      var fill = document.getElementById('progressFill');
      if (fill) fill.style.width = pct + '%';
      var countEl = document.getElementById('progressCount');
      if (countEl) countEl.textContent = count + ' / ' + TOTAL + ' Steps';

      if (count >= TOTAL) {
        var banner = document.getElementById('finishBanner');
        if (banner) banner.classList.add('show');
      }
    } catch (e) {
      console.warn('[Workshop] Progress restore error:', e);
    }
  }

  function patchCompleteStep() {
    var orig = window.completeStep;
    if (typeof orig !== 'function') return;
    window.completeStep = function (n) {
      saveStep(n);
      orig(n);
    };
  }

  // ── RESET BUTTON (footer) ────────────────────────────────────────────────────
  function initResetButton() {
    if (siteChrome()) return;
    var footer = document.querySelector('.footer-inner');
    if (!footer) return;
    var btn = document.createElement('button');
    btn.className = 'reset-progress-btn';
    btn.textContent = '↺ Reset my progress';
    btn.onclick = function () {
      if (confirm('Reset all progress for this workshop? This cannot be undone.')) {
        localStorage.removeItem(storageKey);
        location.reload();
      }
    };
    footer.appendChild(btn);
  }

  // ── NEXT-WORKSHOP SIGNPOST (A350) ─────────────────────────────────────
  function initNextSignpost(){
    var banner=document.getElementById('finishBanner');
    if(!banner || banner.querySelector('.next-ep-btn, .jvds-next')) return;
    var slug=(location.pathname.split('/').pop()||'').replace('.html','');
    var isLocal=location.protocol==='file:';
    function injectNext(nextUrl, label, overviewUrl){
      if(!nextUrl && !overviewUrl) return;
      var wrap=document.createElement('div');
      wrap.className='jvds-next';
      wrap.style.cssText='margin-top:18px;display:flex;flex-wrap:wrap;gap:10px;justify-content:center';
      if(nextUrl){
        var a=document.createElement('a');
        a.href=nextUrl; a.className='next-ep-btn'; a.textContent=label||'Next Workshop →';
        a.style.cssText='display:inline-flex;align-items:center;gap:8px;background:#f5c842;color:#2a1e05;padding:10px 18px;border-radius:999px;font:800 .9rem Fredoka,sans-serif;text-decoration:none';
        wrap.appendChild(a);
      }
      if(overviewUrl){
        var o=document.createElement('a');
        o.href=overviewUrl; o.textContent='← Back to track';
        o.style.cssText='display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#fff;padding:10px 16px;border-radius:999px;font:700 .8rem Inter,sans-serif;text-decoration:none';
        wrap.appendChild(o);
      }
      // place after final-stats but before gallery if exists
      var anchor=banner.querySelector('.final-stats');
      if(anchor && anchor.nextSibling) anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
      else banner.insertBefore(wrap, banner.firstChild.nextSibling || null);
    }
    function fallback(){
      // generic fallback: link to workshop hub
      injectNext(null, null, '/workshop');
    }
    if(isLocal){ fallback(); return; }
    fetch('/content/paths.json', {cache:'no-store'}).then(function(r){ return r.json(); }).then(function(paths){
      for(var i=0;i<paths.length;i++){
        var p=paths[i];
        for(var lv=0; lv<p.levels.length; lv++){
          var ws=p.levels[lv].workshops;
          var idx=ws.indexOf(slug);
          if(idx!==-1){
            var next= idx+1<ws.length ? ws[idx+1] : (p.levels[lv+1] ? p.levels[lv+1].workshops[0] : null);
            if(next) injectNext('/workshops/'+next+'.html','Next: '+next.replace(/-/g,' ')+' →', '/workshop#'+p.id);
            else injectNext(null, null, '/workshop#'+p.id);
            return;
          }
        }
      }
      // not in any track: try workshops.json order as generic next
      return fetch('/content/workshops.json', {cache:'no-store'}).then(function(r){ return r.json(); }).then(function(all){
        var idx2=-1; for(var j=0;j<all.length;j++){ if(all[j].id===slug){ idx2=j; break; } }
        if(idx2!==-1 && idx2+1<all.length) injectNext(all[idx2+1].url, 'Next Workshop →', '/workshop');
        else fallback();
      }).catch(fallback);
    }).catch(fallback);
  }

  // ── REPORT ISSUE BUTTON ──────────────────────────────────────────────────────
  function initReportButton() {
    var title = document.title || 'Workshop page';
    var page = location.pathname.split('/').pop() || location.pathname;
    var subject = encodeURIComponent('Issue: ' + title);
    var body = encodeURIComponent(
      'Hi! I found an issue on this workshop:\n\n' +
      'Page: ' + title + '\n' +
      'URL: ' + location.href + '\n' +
      'Browser: ' + navigator.userAgent + '\n\n' +
      'What went wrong:\n(describe what happened)\n\n' +
      'What step were you on:\n(e.g. Step 3)\n'
    );
    var href = 'mailto:jvdesignstudiomail@gmail.com?subject=' + subject + '&body=' + body;
    var btn = document.createElement('a');
    btn.className = 'report-issue-fab';
    btn.href = href;
    btn.innerHTML = '<span class="report-icon">🐛</span> Report Issue';
    btn.title = 'Something not working? Let us know!';
    document.body.appendChild(btn);
  }

  // ── INTERACTIVE IMPROVEMENTS ──────────────────────────────────────────────────
  function patchInteractives() {
    // Track wrong attempts per quiz gate for progressive hints
    var quizAttempts = {};

    // Enhance quiz wrong-answer feedback using event delegation
    // This catches the quiz-opt.wrong class being added and improves feedback
    document.addEventListener('click', function (e) {
      var submitBtn = e.target.closest('.quiz-submit');
      if (!submitBtn) return;
      var gate = submitBtn.closest('.quiz-gate');
      if (!gate || gate.classList.contains('passed')) return;

      var id = gate.id || 'q';
      // Wait a tick for the original checkQuiz to run and set classes
      setTimeout(function () {
        var fb = gate.querySelector('.quiz-feedback');
        if (!fb) return;

        if (fb.classList.contains('wrong')) {
          quizAttempts[id] = (quizAttempts[id] || 0) + 1;
          var attempts = quizAttempts[id];

          if (attempts === 1) {
            fb.innerHTML = '<span class="fb-icon">❌</span><span>Not quite! Read the question again carefully and try another option.</span>';
          } else if (attempts >= 2) {
            // After 2 wrong tries, eliminate one wrong option
            var keyRaw = gate.dataset.k || gate.dataset.a || '';
            var correct;
            try { correct = parseInt(decodeURIComponent(atob(keyRaw))); } catch (err) { correct = -1; }
            var opts = gate.querySelectorAll('.quiz-opt');
            var eliminated = false;
            for (var i = 0; i < opts.length; i++) {
              var o = opts[i];
              if (parseInt(o.dataset.idx) !== correct && !o.classList.contains('disabled')) {
                o.classList.add('disabled');
                eliminated = true;
                break;
              }
            }
            if (eliminated) {
              fb.innerHTML = '<span class="fb-icon">💡</span><span>Here\'s a hint: one wrong answer has been crossed out. Try again!</span>';
            } else {
              fb.innerHTML = '<span class="fb-icon">💡</span><span>Almost there! Look carefully at the remaining option.</span>';
            }
          }
        }

        // A1433: quiz feedback is visual only, so announce the outcome (correct
        // or wrong) through the shared polite live region. Without this, screen
        // reader users got no response when they answered.
        var msg = (fb.textContent || '').replace(/\s+/g, ' ').trim();
        if (msg && window.JVDS && typeof window.JVDS.announce === 'function') window.JVDS.announce(msg);
      }, 50);
    }, true);

    // Patch checkOrderChallenge to show which items are misplaced
    if (typeof window.checkOrder === 'function') {
      var origCheckOrder = window.checkOrder;
      window.checkOrder = function (btn) {
        origCheckOrder(btn);
        var challenge = btn.closest('.order-challenge');
        if (!challenge || challenge.classList.contains('passed')) return;
        var items = challenge.querySelectorAll('.order-item');
        items.forEach(function (item) {
          var num = item.querySelector('.order-num');
          if (!num) return;
          var picked = parseInt(num.textContent);
          var expected = parseInt(item.dataset.pos);
          if (picked && expected && picked !== expected) {
            item.style.borderColor = 'rgba(248,113,113,.5)';
          } else if (picked && expected && picked === expected) {
            item.style.borderColor = 'rgba(6,214,160,.5)';
          }
        });
      };
    }

    // Add keyboard support: Enter key submits the active quiz/challenge
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var active = document.activeElement;
      if (!active) return;

      // Enter in a fill-in-the-blank input triggers its check button
      if (active.classList.contains('cf-blank') || active.classList.contains('cc-blank')) {
        var wrap = active.closest('.concept-fill, .code-challenge');
        if (wrap) {
          var checkBtn = wrap.querySelector('.cf-check-btn, .cc-check-btn');
          if (checkBtn && !checkBtn.disabled) checkBtn.click();
        }
        e.preventDefault();
      }
    });

    // Add animated confetti burst on step completion
    if (typeof window.completeStep === 'function') {
      var origComplete = window.completeStep;
      window.completeStep = function (n) {
        origComplete(n);
        showStepConfetti();
      };
    }
  }

  function showStepConfetti() {
    var colors = ['#06d6a0', '#ffd166', '#7c6cf0', '#f87171', '#38bdf8'];
    var container = document.createElement('div');
    container.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;overflow:hidden';
    document.body.appendChild(container);

    for (var i = 0; i < 30; i++) {
      var particle = document.createElement('div');
      var size = Math.random() * 8 + 4;
      var x = Math.random() * 100;
      var color = colors[Math.floor(Math.random() * colors.length)];
      particle.style.cssText = 'position:absolute;top:-10px;left:' + x + '%;width:' + size + 'px;height:' + size + 'px;background:' + color + ';border-radius:' + (Math.random() > 0.5 ? '50%' : '2px') + ';opacity:0.9';
      container.appendChild(particle);

      var duration = Math.random() * 1200 + 800;
      var drift = (Math.random() - 0.5) * 200;
      particle.animate([
        { transform: 'translateY(0) translateX(0) rotate(0deg)', opacity: 1 },
        { transform: 'translateY(' + (window.innerHeight + 20) + 'px) translateX(' + drift + 'px) rotate(' + (Math.random() * 720) + 'deg)', opacity: 0 }
      ], { duration: duration, easing: 'cubic-bezier(.25,.46,.45,.94)' });
    }

    setTimeout(function () { container.remove(); }, 2200);
  }

  // ── FAST-TRACK MODE ──────────────────────────────────────────────────────────
  function initFastTrackMode() {
    if (siteChrome()) return;
    // Only show on pages that have a step-based layout
    var hasSteps = !!(document.getElementById('stepsTabs') || document.getElementById('stepBody') || document.querySelector('.step-card'));
    if (!hasSteps) return;

    var active = localStorage.getItem('fast_track_mode') === '1';
    if (active) document.body.classList.add('fast-track-mode');

    var btn = document.createElement('button');
    btn.className = 'fast-track-btn' + (active ? ' active' : '');
    btn.textContent = active ? '⚡ Code Only ON' : '⚡ Code Only';
    btn.title = 'Hide explanations and show just code blocks';

    btn.onclick = function () {
      var on = document.body.classList.toggle('fast-track-mode');
      localStorage.setItem('fast_track_mode', on ? '1' : '0');
      btn.textContent = on ? '⚡ Code Only ON' : '⚡ Code Only';
      btn.classList.toggle('active', on);
    };

    var header = document.querySelector('.header-inner');
    var navToggle = document.getElementById('navToggle');
    if (header && navToggle) header.insertBefore(btn, navToggle);
    else if (header) header.appendChild(btn);
  }

  // ── KEYBOARD NAVIGATION ──────────────────────────────────────────────────────
  function initKeyboardNav() {
    var stepsTabs = document.getElementById('stepsTabs');
    if (!stepsTabs) return;

    document.addEventListener('keydown', function (e) {
      // Skip if focus is inside a text input, textarea, or interactive element
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.activeElement && document.activeElement.isContentEditable) return;

      var active = stepsTabs.querySelector('.tab-btn.active');
      if (!active) return;

      var allTabs = Array.prototype.slice.call(stepsTabs.querySelectorAll('.tab-btn'));
      var idx = allTabs.indexOf(active);

      if ((e.key === 'ArrowRight' || e.key === 'ArrowDown') && !e.ctrlKey && !e.metaKey) {
        var next = allTabs[idx + 1];
        if (next) { e.preventDefault(); next.click(); next.scrollIntoView({inline:'nearest',behavior:'smooth'}); }
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && !e.ctrlKey && !e.metaKey) {
        var prev = allTabs[idx - 1];
        if (prev) { e.preventDefault(); prev.click(); prev.scrollIntoView({inline:'nearest',behavior:'smooth'}); }
      }
    });
  }

  // ── INIT ─────────────────────────────────────────────────────────────────────
  function init() {
    initCopyButtons();
    initTeacherMode();
    initStuckSections();
    initStickyProgress();
    initLearningMap();
    initBlueprintCoach();
    initResetButton();
    initNextSignpost();
    patchCompleteStep();
    initReportButton();
    patchInteractives();
    initKeyboardNav();
    initFastTrackMode();
    // Restore after buildDots() has run (it's called at DOMContentLoaded inline)
    setTimeout(restoreProgress, 80);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 0);
  }

})();

/* Workshop brief (A954). The 3D builder workshops opened straight into the
   builder with no "what you'll make / before you start / what you'll learn"
   intro. Add a consistent brief from this map, only when the page has no intro
   of its own. Scoped by page id so it never touches workshops that already
   explain themselves. */
(function () {
  'use strict';

  var BRIEFS = {
    'robot-builder': { build: "Design and build your own 3D robot step by step, then export it as a 3D model.", before: "Best for ages 7-9 with a grown-up. No install and no account, it runs in your browser.", learn: "3D shape building, colour and proportion, and how the parts fit together." },
    'rocket-builder': { build: "Design and build your own 3D rocket with nose cones, fins and boosters.", before: "Ages 10-14. No install and no account, it runs in your browser.", learn: "3D modelling, symmetry and balancing a design." },
    'space-station-builder': { build: "Design and build your own 3D space station from modules and solar panels.", before: "Ages 10-14. No install and no account, it runs in your browser.", learn: "Modular 3D building, scale and layout planning." },
    'submarine-builder': { build: "Design and build your own 3D submarine with a hull, fins and a propeller.", before: "Ages 10-14. No install and no account, it runs in your browser.", learn: "3D modelling, curves and balance." },
    'castle-builder': { build: "Design and build your own 3D medieval castle with towers, walls and a gate.", before: "Ages 10-14. No install and no account, it runs in your browser.", learn: "3D building, structure and layout planning." },
    'pirate-ship-builder': { build: "Build and sail a pirate ship in your browser.", before: "Ages 10+. No install and no account, it runs in your browser.", learn: "3D modelling, ship parts and how a build moves." },
    'pirate-cannon-builder': { build: "Build a pirate cannon game in your browser.", before: "Ages 10+. No install and no account, it runs in your browser.", learn: "Aiming, angles and simple game logic." },
    'race-car-builder': { build: "Design and build your own 3D race car with a body, wheels and a spoiler.", before: "Ages 10-14. No install and no account, it runs in your browser.", learn: "3D modelling, symmetry and how design affects speed." },
    'steampunk-airship-builder': { build: "Build and fly a steampunk airship in your browser.", before: "Ages 10+. No install and no account, it runs in your browser.", learn: "3D building, balloon and propeller design." },
    'phone-stand-builder': { build: "Design and build your own 3D printable phone stand.", before: "Ages 10+. No install and no account, it runs in your browser.", learn: "3D modelling for printing, scale and stability." },
    'fairy-tale-builder': { build: "Design and build your own 3D fairy tale cottage.", before: "Best for ages 7-9 with a grown-up. No install and no account, it runs in your browser.", learn: "3D shape building, colour and decoration." },
    'mugen-ai-workshop': { build: "Build a fighting game character for MUGEN with AI opponents.", before: "Ages 10+. You will need MUGEN (free) on your computer.", learn: "Character setup, states and simple AI." }
  };

  function pageId() {
    return (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  }

  function hasIntro() {
    return !!document.querySelector('.workshop-brief, .hero-sub, .hero-desc, .lead, .badge-row, .hero-pills, .hero-tags, .intro-brief');
  }

  function makeBrief(b) {
    var sec = document.createElement('section');
    sec.className = 'workshop-brief';
    sec.setAttribute('aria-label', 'Workshop overview');
    sec.style.cssText = 'max-width:900px;margin:16px auto;padding:16px 18px;background:var(--beige,#F0EAD6);border:1.5px solid rgba(64,59,51,.16);border-radius:12px;color:var(--charcoal,#1a1208);font-size:.92rem;line-height:1.6;';
    sec.innerHTML =
      '<h2 style="font-family:Fredoka,Inter,sans-serif;font-size:1.1rem;margin:0 0 8px;">What you\'ll make</h2>' +
      '<p style="margin:0 0 12px;">' + b.build + '</p>' +
      '<div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">' +
        '<div><h3 style="font-size:.86rem;margin:0 0 4px;color:var(--charcoal,#1a1208);">Before you start</h3><p style="margin:0;">' + b.before + '</p></div>' +
        '<div><h3 style="font-size:.86rem;margin:0 0 4px;color:var(--charcoal,#1a1208);">What you\'ll learn</h3><p style="margin:0;">' + b.learn + '</p></div>' +
      '</div>';
    return sec;
  }

  function place(sec) {
    var hdr = document.querySelector('header.hdr');
    if (hdr && hdr.parentNode) { hdr.parentNode.insertBefore(sec, hdr.nextSibling); return true; }
    var app = document.getElementById('app');
    if (app) { app.insertBefore(sec, app.firstChild); return true; }
    var main = document.querySelector('main') || document.body;
    if (main) { main.insertBefore(sec, main.firstChild); return true; }
    return false;
  }

  function run() {
    var b = BRIEFS[pageId()];
    if (!b || hasIntro()) return;
    place(makeBrief(b));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();

/* ── Workshop HUD + Reader auto-loader ─────────────────────────────────────
   Injects the persistent player card HUD on all workshop pages.
   On individual article pages (body[data-workshop-key]) also loads the
   floating TOC and Next Quest recommender. */
(function () {
  function loadScript(src) {
    if (document.querySelector('script[src="' + src + '"]')) return;
    var s = document.createElement('script');
    s.src = src;
    s.defer = true;
    document.head.appendChild(s);
  }

  var isWorkshopArea = /\/workshops?[\/?#]|\/workshop$/i.test(window.location.pathname);
  if (!isWorkshopArea) return;

  loadScript('/assets/js/workshop-hud.js');
  loadScript('/workshops/keep-progress.js');
  loadScript('/assets/js/workshop-course-nav.js');
  if (/\/workshops\/[^/]+\.html$/i.test(window.location.pathname)) {
    loadScript('/assets/js/workshop-readiness.js');
    loadScript('/assets/js/workshop-final-challenge.js');
  }
  loadScript('/assets/js/workshop-coach.js');
  loadScript('/assets/js/workshop-recommend.js');
  loadScript('/assets/js/workshop-kit.js');
  if (/\/workshops\/[^/]+\.html$/i.test(window.location.pathname)) {
    loadScript('/assets/js/workshop-lanes.js');
  }

  var isArticlePage = !!(document.body && (document.body.dataset.workshopKey || document.body.dataset.profileId));
  if (isArticlePage) loadScript('/assets/js/workshop-reader.js');
  var isWorkshopFile = /\/workshops\/[^/]+\.html$/i.test(window.location.pathname);
  if (isArticlePage || isWorkshopFile) loadScript('/assets/js/workshop-grownup.js');

  var isBuilderPage = !!(document.querySelector('#bsHost, [data-bs-css]') ||
    /\b(rocket|robot|race|pirate|castle|submarine|airship|station|fairy|cannon|phone)\b.*builder/i.test(document.title));
  if (isBuilderPage) loadScript('/assets/js/builder-test-btn.js');
})();

/* ── MAKE IT YOURS CHALLENGE CARDS ─────────────────────────────────────────
   Injected into the finish banner when the workshop is complete.
   Challenges are keyed by data-profile-id on <body>. */
(function () {
  'use strict';

  var STORAGE_KEY = 'jvds_make_yours';
  var CHALLENGES = {
    'scratch-catch-workshop': [
      { emoji: '⏱️', name: 'Add a Timer', desc: 'Give the player 60 seconds. Show the countdown on stage and end the game when it hits zero.', diff: 'easy' },
      { emoji: '⭐', name: 'Bonus Star', desc: 'Spawn a rare golden star worth 5 points. Make it smaller and faster than the fruit.', diff: 'medium' },
      { emoji: '🌈', name: 'Power-Up Basket', desc: 'Catch a special item that makes the basket wider for 5 seconds, then shrink it back.', diff: 'stretch' }
    ],
    'scratch-platformer-workshop': [
      { emoji: '🪙', name: 'Collectible Coins', desc: 'Place coins around the level. Add a counter that goes up when the player touches one.', diff: 'easy' },
      { emoji: '👾', name: 'Moving Enemy', desc: 'Add a sprite that patrols left and right. If the player touches it, restart the level.', diff: 'medium' },
      { emoji: '🚪', name: 'Second Level', desc: 'When the player reaches the door, switch to a new backdrop with a harder layout.', diff: 'stretch' }
    ],
    'scratch-maze-workshop': [
      { emoji: '🔑', name: 'Key & Lock', desc: 'Add a key the player must collect before the exit door opens.', diff: 'easy' },
      { emoji: '👻', name: 'Patrol Guard', desc: 'Create a sprite that moves along a fixed path. Touch it and you restart.', diff: 'medium' },
      { emoji: '🗺️', name: 'Three Rooms', desc: 'Design three maze backdrops. Each door leads to the next room.', diff: 'stretch' }
    ],
    'scratch-clicker-workshop': [
      { emoji: '🎁', name: 'Double Points', desc: 'Every 10 clicks, give a bonus burst of 5 extra points with a sound effect.', diff: 'easy' },
      { emoji: '🏪', name: 'Simple Shop', desc: 'Let the player spend points to buy an auto-clicker that adds 1 point every second.', diff: 'medium' },
      { emoji: '🎨', name: 'Costume Swap', desc: 'Change the sprite\'s costume at every 10-point milestone so it evolves as you click.', diff: 'stretch' }
    ],
    'scratch-quiz-workshop': [
      { emoji: '📝', name: 'More Questions', desc: 'Add 3 new questions on a topic you like. Use the same ask-and-check pattern.', diff: 'easy' },
      { emoji: '🏆', name: 'High Score', desc: 'Save the best score in a variable and show "New record!" when the player beats it.', diff: 'medium' },
      { emoji: '⏳', name: 'Speed Round', desc: 'Add a 10-second timer per question. If time runs out, skip to the next one.', diff: 'stretch' }
    ],
    'python-catch-workshop': [
      { emoji: '💣', name: 'Avoid the Bomb', desc: 'Spawn a red circle that costs a life if you catch it. Make the player choose carefully.', diff: 'easy' },
      { emoji: '🌟', name: 'Combo Streak', desc: 'Track consecutive catches. Show a "x3 combo!" message and award bonus points.', diff: 'medium' },
      { emoji: '🎵', name: 'Sound Effects', desc: 'Play a sound on catch, miss, and game over using pygame.mixer.', diff: 'stretch' }
    ],
    'python-maze-workshop': [
      { emoji: '🔦', name: 'Fog of War', desc: 'Only show a small circle of light around the player. The rest of the maze is dark.', diff: 'medium' },
      { emoji: '🗝️', name: 'Collect & Escape', desc: 'Place 3 keys in the maze. The exit only opens once all keys are collected.', diff: 'easy' },
      { emoji: '⏱️', name: 'Best Time', desc: 'Show a timer and save the fastest completion to a file. Display "New record!" when beaten.', diff: 'stretch' }
    ],
    'python-dodge-workshop': [
      { emoji: '🛡️', name: 'Shield Power-Up', desc: 'Spawn a blue circle. Catch it to become invincible for 3 seconds.', diff: 'easy' },
      { emoji: '📈', name: 'Difficulty Curve', desc: 'Make enemies spawn faster every 10 seconds. Show the current wave number.', diff: 'medium' },
      { emoji: '🏅', name: 'Leaderboard', desc: 'Write the top 5 scores to a text file and display them on the game over screen.', diff: 'stretch' }
    ],
    'godot-autoclicker-workshop': [
      { emoji: '🏪', name: 'Upgrade Shop', desc: 'Add a button that spends coins to increase coins-per-click by 1.', diff: 'easy' },
      { emoji: '🤖', name: 'Auto-Clicker', desc: 'Buy a helper that adds 1 coin per second automatically using a Timer node.', diff: 'medium' },
      { emoji: '🎨', name: 'Prestige Reset', desc: 'At 1000 coins, let the player reset for a permanent 2x multiplier.', diff: 'stretch' }
    ],
    'unity-pong-workshop': [
      { emoji: '🎯', name: 'Score Limit', desc: 'End the match when a player reaches 5 points. Show a "Player 1 Wins!" message.', diff: 'easy' },
      { emoji: '⚡', name: 'Speed Up', desc: 'Increase the ball speed by 10% every 3 rallies so games get intense.', diff: 'medium' },
      { emoji: '🧊', name: 'Power-Up Spawner', desc: 'Spawn a pickup that freezes the opponent\'s paddle for 2 seconds when collected.', diff: 'stretch' }
    ],
    'unity-breakout-workshop': [
      { emoji: '🌈', name: 'Colour Rows', desc: 'Give each row of bricks a different colour and point value.', diff: 'easy' },
      { emoji: '💥', name: 'Exploding Brick', desc: 'One brick destroys its neighbours when hit. Mark it with a special sprite.', diff: 'medium' },
      { emoji: '🔥', name: 'Fire Ball', desc: 'Catch a power-up that lets the ball smash through bricks without bouncing for 5 seconds.', diff: 'stretch' }
    ]
  };

  function getChecked() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch (e) { return {}; }
  }
  function setChecked(map) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function inject(banner) {
    if (banner.querySelector('.make-yours')) return;
    var pid = (document.body.dataset.profileId || '').replace(/-canvas$/, '');
    var list = CHALLENGES[pid];
    if (!list || !list.length) return;

    var wrap = document.createElement('div');
    wrap.className = 'make-yours';
    wrap.innerHTML =
      '<div class="make-yours-head">' +
        '<img src="/assets/mascots/stardust-badge.webp" alt="" width="28" height="28" loading="lazy">' +
        '<h3 class="make-yours-title">Make It Yours</h3>' +
      '</div>' +
      '<p class="make-yours-sub">You built it. Now change it. Pick a challenge and make something nobody else has.</p>' +
      '<div class="make-yours-grid"></div>';

    var grid = wrap.querySelector('.make-yours-grid');
    var saved = getChecked();
    var key = pid;

    list.forEach(function (c, i) {
      var id = key + '-' + i;
      var done = !!saved[id];
      var card = document.createElement('div');
      card.className = 'my-card' + (done ? ' checked' : '');
      card.innerHTML =
        '<span class="my-card-emoji">' + c.emoji + '</span>' +
        '<p class="my-card-name">' + c.name + '</p>' +
        '<p class="my-card-desc">' + c.desc + '</p>' +
        '<span class="my-card-diff" data-diff="' + c.diff + '">' + c.diff + '</span>' +
        (done ? '' : '<button class="my-card-check" aria-label="Mark done" title="I did this!">✓</button>');

      var btn = card.querySelector('.my-card-check');
      if (btn) {
        btn.addEventListener('click', function () {
          card.classList.add('checked');
          btn.style.display = 'none';
          saved[id] = true;
          setChecked(saved);
        });
      }
      grid.appendChild(card);
    });

    var stats = banner.querySelector('.final-stats');
    var nextBtn = banner.querySelector('.next-ep-btn, .ws-finish-next, [class*="next-ep"]');
    if (nextBtn) {
      nextBtn.parentNode.insertBefore(wrap, nextBtn);
    } else if (stats && stats.nextSibling) {
      stats.parentNode.insertBefore(wrap, stats.nextSibling);
    } else {
      banner.appendChild(wrap);
    }
  }

  function init() {
    var banner = document.getElementById('finishBanner');
    if (!banner) return;
    if (banner.classList.contains('show')) { inject(banner); return; }
    var obs = new MutationObserver(function (muts) {
      if (banner.classList.contains('show')) { obs.disconnect(); inject(banner); }
    });
    obs.observe(banner, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
