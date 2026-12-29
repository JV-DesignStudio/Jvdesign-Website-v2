/* godot-fix-it.js (A3936)
 * Godot 4 Fix-It debugging arc: three short GDScript challenges with real
 * code analysis. Vanilla JS, no network, no dependencies.
 *
 * Exposes window.JVDSGodotFixIt = { challenges, analyse, state, storageKey }
 * and mounts into any [data-fixit-app] element.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'jvds_godot_fixit_v1';

  var REAL_SIGNALS = [
    'pressed', 'toggled', 'button_up', 'button_down', 'value_changed',
    'text_changed', 'timeout', 'body_entered', 'body_exited',
    'area_entered', 'area_exited', 'gui_input', 'item_selected', 'finished'
  ];

  function editDistance(a, b) {
    var m = a.length;
    var n = b.length;
    if (!m) return n;
    if (!n) return m;
    var prev = [];
    var cur = [];
    var i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = cur.slice();
    }
    return prev[n];
  }

  /* Challenge 1: a member var points at a child node without @onready,
   * or two near-identical $Node names disagree (a typo). */
  function detectNullInstance(code) {
    var failures = [];
    var src = String(code || '').replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var i;

    for (i = 0; i < lines.length; i++) {
      var raw = lines[i].replace(/#.*$/, '');
      var m = raw.match(/^([ \t]*)var\s+([A-Za-z_]\w*)(?:\s*:\s*[A-Za-z_][\w\[\]]*)?\s*(?::=|=)\s*(\$[A-Za-z_][\w\/]*|get_node\s*\([^)]*\))\s*$/);
      if (!m) continue;
      if (m[1].length) continue;
      failures.push({
        type: 'null-instance',
        title: 'Null instance: node reference runs before the node is ready',
        explain: 'The member variable ' + m[2] + ' is set to ' + m[3] + ' without @onready. Member initialisers run before child nodes exist, so the reference is null when _ready() uses it. Add @onready so Godot waits until the node tree is ready.'
      });
    }

    var refs = [];
    var reRef = /\$([A-Za-z_]\w*)/g;
    var rm;
    while ((rm = reRef.exec(src))) {
      if (refs.indexOf(rm[1]) === -1) refs.push(rm[1]);
    }
    var a, b;
    for (a = 0; a < refs.length; a++) {
      for (b = a + 1; b < refs.length; b++) {
        if (refs[a] === refs[b]) continue;
        if (refs[a].length < 4 || refs[b].length < 4) continue;
        if (Math.abs(refs[a].length - refs[b].length) > 2) continue;
        var d = editDistance(refs[a].toLowerCase(), refs[b].toLowerCase());
        if (d > 0 && d <= 2) {
          failures.push({
            type: 'null-instance',
            title: 'Null instance: node name mismatch',
            explain: 'The code refers to both $' + refs[a] + ' and $' + refs[b] + '. One name is probably a typo, so Godot looks for a node that is not there and gets null. Check the scene tree and use the exact spelling in every $ reference.'
          });
          return failures;
        }
      }
    }

    return failures;
  }

  /* Challenge 2: .connect() uses a signal name that Godot does not have on
   * controls and common nodes, or the connected function is missing. */
  function detectBadSignal(code) {
    var failures = [];
    var src = String(code || '').replace(/\r\n?/g, '\n');
    var funcs = {};
    var fre = /^[ \t]*func\s+([A-Za-z_]\w*)\s*\(/gm;
    var fm;
    while ((fm = fre.exec(src))) funcs[fm[1]] = true;

    var cre = /\.([A-Za-z_]\w*)\s*\.connect\s*\(\s*([A-Za-z_]\w*)/g;
    var cm;
    var seen = {};
    while ((cm = cre.exec(src))) {
      var sig = cm[1];
      var fn = cm[2];
      if (REAL_SIGNALS.indexOf(sig) === -1) {
        var sigKey = 'sig:' + sig;
        if (!seen[sigKey]) {
          seen[sigKey] = true;
          failures.push({
            type: 'bad-signal',
            title: 'Bad signal connection: ' + sig + ' is not a real signal here',
            explain: 'Nothing called .' + sig + ' exists on a Button or Control in Godot 4, so the connection fails. Use a real signal such as pressed, toggled, text_changed or timeout: for example $StartButton.pressed.connect(_on_start).'
          });
        }
      } else if (!funcs[fn]) {
        var fnKey = 'fn:' + fn;
        if (!seen[fnKey]) {
          seen[fnKey] = true;
          failures.push({
            type: 'bad-signal',
            title: 'Bad signal connection: func ' + fn + ' is missing',
            explain: 'The connection points at ' + fn + ', but no func ' + fn + '() exists in this script. Add the function with that exact name, or fix the spelling in the .connect() call.'
          });
        }
      }
    }

    return failures;
  }

  /* Challenge 3: gravity added as a raw number in _physics_process without
   * multiplying by delta, or move_and_slide() given velocity * delta. */
  function detectPhysicsGlitch(code) {
    var failures = [];
    var src = String(code || '').replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var inPhysics = false;
    var physicsIndent = 0;

    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i].replace(/#.*$/, '');
      if (!raw.trim()) continue;
      var indent = (raw.match(/^[ \t]*/) || [''])[0].length;
      var text = raw.trim();

      if (/^func\s+_physics_process\s*\(/.test(text)) {
        inPhysics = true;
        physicsIndent = indent;
        continue;
      }

      if (inPhysics) {
        if (indent <= physicsIndent) inPhysics = false;
      }

      if (/move_and_slide\s*\(\s*velocity\s*\*\s*delta\s*\)/.test(text)) {
        failures.push({
          type: 'physics-glitch',
          title: 'Physics glitch: move_and_slide() is getting delta twice',
          explain: 'Godot 4 move_and_slide() takes no arguments and already uses delta inside the physics step. Passing velocity * delta doubles the time step. Call move_and_slide() on its own after setting velocity.'
        });
        continue;
      }

      if (inPhysics) {
        var vm = text.match(/velocity\.(x|y|z)\s*\+=\s*(.+?)\s*$/);
        if (vm) {
          var rhs = vm[2];
          if (/^-?\d+(?:\.\d+)?$/.test(rhs) && !/\bdelta\b/.test(rhs)) {
            failures.push({
              type: 'physics-glitch',
              title: 'Physics glitch: gravity ignores delta',
              explain: 'velocity.' + vm[1] + ' += ' + rhs + ' adds the same jump every physics frame, so the fall speed depends on the frame rate. Multiply by delta so gravity is smooth on every machine: velocity.' + vm[1] + ' += ' + rhs + ' * delta.'
            });
          }
        }
      }
    }

    return failures;
  }

  function analyse(code) {
    var failures = [];
    failures = failures.concat(detectNullInstance(code));
    failures = failures.concat(detectBadSignal(code));
    failures = failures.concat(detectPhysicsGlitch(code));
    return { ok: failures.length === 0, failures: failures };
  }

  var CHALLENGES = [
    {
      id: 'null-instance',
      title: 'Null instance (missing @onready)',
      failure: 'null-instance',
      broken: 'extends Node2D\nvar score_label = $ScoreLabel\nfunc _ready():\n    score_label.text = "0"',
      fixes: [
        'extends Node2D\n@onready var score_label = $ScoreLabel\nfunc _ready():\n    score_label.text = "0"',
        'extends Node2D\nvar score_label := $ScoreLabel\nfunc _ready():\n    score_label.text = "0"',
        'extends Node2D\nvar score_label = $ScoreLable\nfunc _ready():\n    score_label.text = "0"'
      ],
      answer: 0,
      explain: '@onready tells Godot to wait until the node and its children are in the scene tree before it runs the assignment. Now score_label points at the real ScoreLabel when _ready() sets its text.'
    },
    {
      id: 'bad-signal',
      title: 'Bad signal connection',
      failure: 'bad-signal',
      broken: 'func _ready():\n    $StartButton.clicked.connect(_on_start)\nfunc _on_start():\n    print("go")',
      fixes: [
        'func _ready():\n    $StartButton.pressed.connect(on_start)\nfunc _on_start():\n    print("go")',
        'func _ready():\n    $StartButton.pressed.connect(_on_start)\nfunc _on_start():\n    print("go")',
        'func _ready():\n    $StartButton.pressed.connect(_on_pressed)\nfunc _on_start():\n    print("go")'
      ],
      answer: 1,
      explain: 'A Button fires the pressed signal, and _on_start() is defined in the same script. The signal name and the function name both exist, so Godot can connect them.'
    },
    {
      id: 'physics-glitch',
      title: 'Physics glitch (gravity without delta)',
      failure: 'physics-glitch',
      broken: 'extends CharacterBody2D\nfunc _physics_process(delta):\n    velocity.y += 980\n    move_and_slide()',
      fixes: [
        'extends CharacterBody2D\nfunc _physics_process(delta):\n    velocity.y += 980 * delta\n    move_and_slide(velocity * delta)',
        'extends CharacterBody2D\nfunc _physics_process(delta):\n    velocity.y += 980\n    move_and_slide(velocity * delta)',
        'extends CharacterBody2D\nfunc _physics_process(delta):\n    velocity.y += 980 * delta\n    move_and_slide()'
      ],
      answer: 2,
      explain: 'Gravity is multiplied by delta so the fall speed stays the same on every computer, and move_and_slide() runs on its own without a second delta.'
    }
  ];

  var state = { solved: [] };

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      var list = Array.isArray(data) ? data : (data && Array.isArray(data.solved) ? data.solved : []);
      state.solved = list.filter(function (id) {
        return CHALLENGES.some(function (c) { return c.id === id; });
      });
    } catch (e) {
      state.solved = [];
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.solved)); } catch (e) {}
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function mount(root) {
    if (!root || root.getAttribute('data-fixit-ready') === '1') return;
    root.setAttribute('data-fixit-ready', '1');
    while (root.firstChild) root.removeChild(root.firstChild);

    var progress = el('p', 'fixit-progress');
    progress.id = 'fixitProgress';
    progress.setAttribute('role', 'status');
    progress.setAttribute('aria-live', 'polite');

    var grid = el('div', 'fixit-grid');
    root.appendChild(progress);
    root.appendChild(grid);

    function updateProgress() {
      var fixed = CHALLENGES.filter(function (c) {
        return state.solved.indexOf(c.id) !== -1;
      }).length;
      progress.textContent = fixed + ' of ' + CHALLENGES.length + ' fixed';
      progress.className = 'fixit-progress' + (fixed === CHALLENGES.length ? ' is-complete' : '');
    }

    function showFailure(result, report, notify) {
      if (report.ok) {
        result.className = 'fixit-result fixit-result--ok';
        result.textContent = 'No failure found in this snippet. Press a fix to finish the card.';
        return;
      }
      var first = report.failures[0];
      result.className = 'fixit-result fixit-result--warn';
      result.textContent = (notify ? 'Detected [' + first.type + ']: ' : 'This fix still fails [' + first.type + ']: ') + first.title + '. ' + first.explain;
    }

    CHALLENGES.forEach(function (ch, ci) {
      var card = el('article', 'fixit-card');
      card.setAttribute('data-fixit-card', ch.id);

      var head = el('div', 'fixit-card-head');
      head.appendChild(el('span', 'fixit-pill', 'Bug ' + (ci + 1)));
      head.appendChild(el('h3', 'fixit-title', ch.title));
      card.appendChild(head);

      var pre = el('pre', 'fixit-code');
      pre.setAttribute('tabindex', '0');
      var codeEl = el('code');
      codeEl.textContent = ch.broken;
      pre.appendChild(codeEl);
      card.appendChild(pre);

      var result = el('p', 'fixit-result');
      result.setAttribute('aria-live', 'polite');
      card.appendChild(result);

      var checkBtn = el('button', 'fixit-check', 'Check the bug');
      checkBtn.type = 'button';
      checkBtn.setAttribute('data-fixit-id', ch.id);
      checkBtn.setAttribute('data-fix-id', ch.id);
      card.appendChild(checkBtn);

      checkBtn.addEventListener('click', function () {
        var report = analyse(codeEl.textContent);
        if (state.solved.indexOf(ch.id) !== -1) {
          result.className = 'fixit-result fixit-result--ok';
          result.textContent = 'Fixed. Zero failures found. ' + ch.explain;
          return;
        }
        showFailure(result, report, true);
      });

      var fixesWrap = el('div', 'fixit-fixes');
      fixesWrap.setAttribute('role', 'group');
      fixesWrap.setAttribute('aria-label', 'Fix options for ' + ch.title);
      var fixButtons = [];

      ch.fixes.forEach(function (fix, fi) {
        var btn = el('button', 'fixit-fix');
        btn.type = 'button';
        btn.setAttribute('data-fixit-id', ch.id);
        btn.setAttribute('data-fix-id', ch.id);
        btn.setAttribute('data-fix-index', String(fi));
        btn.textContent = 'Fix ' + (fi + 1) + '\n' + fix;
        btn.addEventListener('click', function () {
          if (state.solved.indexOf(ch.id) !== -1) return;
          if (fi === ch.answer) {
            codeEl.textContent = fix;
            var report = analyse(fix);
            if (report.ok) {
              result.className = 'fixit-result fixit-result--ok';
              result.textContent = 'Fixed. Zero failures found. ' + ch.explain;
            } else {
              showFailure(result, report, false);
            }
            card.classList.add('is-fixed');
            if (state.solved.indexOf(ch.id) === -1) state.solved.push(ch.id);
            saveState();
            fixButtons.forEach(function (b) {
              b.disabled = true;
              b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
            });
            btn.classList.add('is-answer');
            updateProgress();
          } else {
            var wrong = analyse(ch.fixes[fi]);
            if (wrong.ok) {
              result.className = 'fixit-result fixit-result--warn';
              result.textContent = 'Not quite yet. That code runs, but it does not repair the failure Echo found. Re-read the clue and try another fix.';
            } else {
              var first = wrong.failures[0];
              result.className = 'fixit-result fixit-result--warn';
              result.textContent = 'Not quite yet. This fix still fails [' + first.type + ']: ' + first.title + '. Try another option.';
            }
          }
        });
        fixButtons.push(btn);
        fixesWrap.appendChild(btn);
      });
      card.appendChild(fixesWrap);

      if (state.solved.indexOf(ch.id) !== -1) {
        codeEl.textContent = ch.fixes[ch.answer];
        card.classList.add('is-fixed');
        result.className = 'fixit-result fixit-result--ok';
        result.textContent = 'Fixed. Zero failures found. ' + ch.explain;
        fixButtons.forEach(function (b, bi) {
          b.disabled = true;
          if (bi === ch.answer) {
            b.classList.add('is-answer');
            b.setAttribute('aria-pressed', 'true');
          }
        });
      }

      grid.appendChild(card);
    });

    updateProgress();
  }

  function boot() {
    var nodes = document.querySelectorAll('[data-fixit-app]');
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
  }

  loadState();

  window.JVDSGodotFixIt = {
    challenges: CHALLENGES,
    analyse: analyse,
    state: state,
    storageKey: STORAGE_KEY,
    detectNullInstance: detectNullInstance,
    detectBadSignal: detectBadSignal,
    detectPhysicsGlitch: detectPhysicsGlitch,
    mount: mount
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
