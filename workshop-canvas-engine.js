/**
 * Workshop Canvas Engine
 *
 * Each workshop page sets window.CW_CONFIG before loading this script:
 *   {
 *     storageKey: 'jvds-snake-canvas',
 *     downloadName: 'my-snake-game.html',
 *     steps: [ { num, title, goal, points[], challenge, starter, solution, checks[], height, fills?, quiz?, minutes? } ],
 *     templates: { 1: fn(userCode) => fullHTML, 2: fn(userCode) => fullHTML, ... },
 *     hints: [ 'Step 1 hint', 'Step 2 hint', ... ]      // legacy single hint
 *       or   [ { nudge, concept, next }, ... ]        // three tiers, one per step
 *   }
 */
'use strict';
/* A1363:CANVAS_GUIDES:start */
var CANVAS_GUIDE_MAP = {
  "cpp-breakout-canvas.html": "cpp-breakout-workshop.html",
  "cpp-platformer-canvas.html": "cpp-platformer-workshop.html",
  "cpp-platformer-part2-canvas.html": "cpp-platformer-part2-workshop.html",
  "cpp-pong-canvas.html": "cpp-pong-workshop.html",
  "cpp-snake-canvas.html": "cpp-snake-workshop.html",
  "cpp-tower-part1-canvas.html": "cpp-tower-part1-workshop.html",
  "cpp-tower-part2-canvas.html": "cpp-tower-part2-workshop.html",
  "defold-dungeon-canvas.html": "defold-dungeon-workshop.html",
  "defold-platformer-canvas.html": "defold-platformer-workshop.html",
  "defold-pong-canvas.html": "defold-pong-workshop.html",
  "defold-puzzle-canvas.html": "defold-puzzle-workshop.html",
  "defold-shooter-canvas.html": "defold-shooter-workshop.html",
  "defold-snake-canvas.html": "defold-snake-workshop.html",
  "gdevelop-adventure-canvas.html": "gdevelop-adventure-workshop.html",
  "gdevelop-platformer-canvas.html": "gdevelop-platformer-workshop.html",
  "gdevelop-pointclick-canvas.html": "gdevelop-pointclick-workshop.html",
  "gdevelop-pong-canvas.html": "gdevelop-pong-workshop.html",
  "gdevelop-shooter-canvas.html": "gdevelop-shooter-workshop.html",
  "gdevelop-snake-canvas.html": "gdevelop-snake-workshop.html",
  "gml-breakout-canvas.html": "gml-breakout-workshop.html",
  "gml-platformer-canvas.html": "gml-platformer-workshop.html",
  "gml-pong-canvas.html": "gml-pong-workshop.html",
  "gml-rpg-canvas.html": "gml-rpg-workshop.html",
  "godot-autoclicker-canvas.html": "godot-autoclicker-workshop.html",
  "godot-gatekeeper-3d-part1-canvas.html": "godot-gatekeeper-3d-part1.html",
  "godot-gatekeeper-3d-part2-canvas.html": "godot-gatekeeper-3d-part2.html",
  "godot-gdscript-essentials-canvas.html": "godot-gdscript-essentials.html",
  "godot-racing-2-canvas.html": "godot-racing-workshop-2.html",
  "godot-racing-canvas.html": "godot-racing-workshop.html",
  "godot-tutorial-canvas.html": "godot_tutorial.html",
  "java-breakout-canvas.html": "java-breakout-workshop.html",
  "java-platformer-canvas.html": "java-platformer-workshop.html",
  "java-pong-canvas.html": "java-pong-workshop.html",
  "java-rpg-part1-canvas.html": "java-rpg-part1-workshop.html",
  "java-rpg-part2-canvas.html": "java-rpg-part2-workshop.html",
  "java-rpg-part3-canvas.html": "java-rpg-part3-workshop.html",
  "java-space-canvas.html": "java-space-workshop.html",
  "js-breakout-canvas.html": "js-breakout-workshop.html",
  "js-flappy-canvas.html": "js-flappy-workshop.html",
  "js-memory-canvas.html": "js-memory-workshop.html",
  "js-platformer-part2-canvas.html": "js-platformer-part2-workshop.html",
  "js-snake-canvas.html": "js-snake-workshop.html",
  "my-first-cpp-game-canvas.html": "my-first-cpp-game.html",
  "my-first-defold-game-canvas.html": "my-first-defold-game.html",
  "my-first-gdevelop-game-canvas.html": "my-first-gdevelop-game.html",
  "my-first-pico8-game-canvas.html": "my-first-pico8-game.html",
  "my-first-python-game-canvas.html": "my-first-python-game.html",
  "my-first-scratch-game-canvas.html": "my-first-scratch-game.html",
  "night-watch-canvas.html": "night-watch-workshop.html",
  "pico8-dungeon-canvas.html": "pico8-dungeon-workshop.html",
  "pico8-match3-canvas.html": "pico8-match3-workshop.html",
  "pico8-platformer-canvas.html": "pico8-platformer-workshop.html",
  "pico8-pong-canvas.html": "pico8-pong-workshop.html",
  "pico8-shooter-canvas.html": "pico8-shooter-workshop.html",
  "pico8-snake-canvas.html": "pico8-snake-workshop.html",
  "python-breakout-canvas.html": "python-breakout-workshop.html",
  "python-breakout-part2-canvas.html": "python-breakout-part2-workshop.html",
  "python-catch-canvas.html": "python-catch-workshop.html",
  "python-dodge-canvas.html": "python-dodge-workshop.html",
  "python-maze-canvas.html": "python-maze-workshop.html",
  "python-platformer-canvas.html": "python-platformer-workshop.html",
  "python-platformer-part2-canvas.html": "python-platformer-part2-workshop.html",
  "roblox-adventure-canvas.html": "roblox-adventure-workshop.html",
  "roblox-battle-canvas.html": "roblox-battle-workshop.html",
  "roblox-collapse-obby-canvas.html": "roblox-collapse-obby-workshop.html",
  "roblox-corruption-obby-canvas.html": "roblox-corruption-obby-workshop.html",
  "roblox-horror-canvas.html": "roblox-horror-workshop.html",
  "roblox-obby-canvas.html": "roblox-obby-workshop.html",
  "roblox-pirate-canvas.html": "roblox-pirate-workshop.html",
  "roblox-sim-lockdown-1-canvas.html": "roblox-sim-lockdown-1-workshop.html",
  "roblox-sim-lockdown-2-canvas.html": "roblox-sim-lockdown-2-workshop.html",
  "roblox-sim-lockdown-3-canvas.html": "roblox-sim-lockdown-3-workshop.html",
  "roblox-simulator-canvas.html": "roblox-simulator-workshop.html",
  "roblox-tycoon-canvas.html": "roblox-tycoon-workshop.html",
  "scratch-catch-canvas.html": "scratch-catch-workshop.html",
  "scratch-clicker-canvas.html": "scratch-clicker-workshop.html",
  "scratch-maze-canvas.html": "scratch-maze-workshop.html",
  "scratch-platformer-canvas.html": "scratch-platformer-workshop.html",
  "scratch-quiz-canvas.html": "scratch-quiz-workshop.html"
};
/* A1363:CANVAS_GUIDES:end */

/* A1365:CANVAS_NEXT:start */
var CANVAS_NEXT_MAP = {
  "cpp-breakout-canvas.html": {
    "href": "cpp-platformer-canvas.html",
    "label": "Redirecting to Cpp Platformer"
  },
  "cpp-platformer-canvas.html": {
    "href": "cpp-platformer-part2-canvas.html",
    "label": "Redirecting to Cpp Platformer Part2"
  },
  "cpp-platformer-part2-canvas.html": {
    "href": "cpp-tower-part1-canvas.html",
    "label": "Redirecting to Cpp Tower Part1"
  },
  "cpp-pong-canvas.html": {
    "href": "cpp-snake-canvas.html",
    "label": "Redirecting to Cpp Snake"
  },
  "cpp-snake-canvas.html": {
    "href": "cpp-breakout-canvas.html",
    "label": "Redirecting to Cpp Breakout"
  },
  "cpp-tower-part1-canvas.html": {
    "href": "cpp-tower-part2-canvas.html",
    "label": "Redirecting to Cpp Tower Part2"
  },
  "godot-gatekeeper-3d-part1-canvas.html": {
    "href": "godot-gatekeeper-3d-part2-canvas.html",
    "label": "Godot Gatekeeper 3D Part 2"
  },
  "godot-gdscript-essentials-canvas.html": {
    "href": "godot-tutorial-canvas.html",
    "label": "Godot Basics Tutorial"
  },
  "godot-platformer-canvas.html": {
    "href": "godot-puzzle-canvas.html",
    "label": "Godot Puzzle"
  },
  "godot-puzzle-canvas.html": {
    "href": "godot-racing-2-canvas.html",
    "label": "Godot Racing Part 2"
  },
  "godot-racing-2-canvas.html": {
    "href": "godot-gatekeeper-3d-part1-canvas.html",
    "label": "Godot Gatekeeper 3D Part 1"
  },
  "godot-tutorial-canvas.html": {
    "href": "godot-platformer-canvas.html",
    "label": "Godot Platformer"
  },
  "java-rpg-part1-canvas.html": {
    "href": "java-rpg-part2-canvas.html",
    "label": "Redirecting to Java Rpg Part2"
  },
  "java-rpg-part2-canvas.html": {
    "href": "java-rpg-part3-canvas.html",
    "label": "Redirecting to Java Rpg Part3"
  },
  "python-breakout-canvas.html": {
    "href": "python-breakout-part2-canvas.html",
    "label": "Redirecting to Python Breakout Part2"
  },
  "python-catch-canvas.html": {
    "href": "python-dodge-canvas.html",
    "label": "Redirecting to Python Dodge"
  },
  "python-dodge-canvas.html": {
    "href": "python-maze-canvas.html",
    "label": "Redirecting to Python Maze"
  },
  "python-maze-canvas.html": {
    "href": "python-breakout-canvas.html",
    "label": "Redirecting to Python Breakout"
  },
  "python-platformer-canvas.html": {
    "href": "python-platformer-part2-canvas.html",
    "label": "Redirecting to Python Platformer Part2"
  }
};
/* A1365:CANVAS_NEXT:end */

/* A1378:CANVAS_STUDIO:start */
var CANVAS_STUDIO_MAP = {
  "godot-autoclicker-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "godot-gatekeeper-3d-part1-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "godot-gatekeeper-3d-part2-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "godot-gdscript-essentials-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "godot-platformer-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "godot-puzzle-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "godot-racing-2-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "godot-racing-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "godot-tutorial-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "night-watch-canvas.html": { "href": "godot-lab/", "label": "Godot Lab" },
  "python-breakout-canvas.html": { "href": "python-studio.html", "label": "Python Studio" },
  "python-breakout-part2-canvas.html": { "href": "python-studio.html", "label": "Python Studio" },
  "python-catch-canvas.html": { "href": "python-studio.html", "label": "Python Studio" },
  "python-dodge-canvas.html": { "href": "python-studio.html", "label": "Python Studio" },
  "python-maze-canvas.html": { "href": "python-studio.html", "label": "Python Studio" },
  "python-platformer-canvas.html": { "href": "python-studio.html", "label": "Python Studio" },
  "python-platformer-part2-canvas.html": { "href": "python-studio.html", "label": "Python Studio" },
  "my-first-python-game-canvas.html": { "href": "python-studio.html", "label": "Python Studio" },
  "scratch-catch-canvas.html": { "href": "scratch-studio.html", "label": "Scratch Studio" },
  "scratch-clicker-canvas.html": { "href": "scratch-studio.html", "label": "Scratch Studio" },
  "scratch-maze-canvas.html": { "href": "scratch-studio.html", "label": "Scratch Studio" },
  "scratch-platformer-canvas.html": { "href": "scratch-studio.html", "label": "Scratch Studio" },
  "scratch-pong-canvas.html": { "href": "scratch-studio.html", "label": "Scratch Studio" },
  "scratch-quiz-canvas.html": { "href": "scratch-studio.html", "label": "Scratch Studio" },
  "my-first-scratch-game-canvas.html": { "href": "scratch-studio.html", "label": "Scratch Studio" },
  "pico8-dungeon-canvas.html": { "href": "pico8-studio.html", "label": "PICO-8 Studio" },
  "pico8-match3-canvas.html": { "href": "pico8-studio.html", "label": "PICO-8 Studio" },
  "pico8-platformer-canvas.html": { "href": "pico8-studio.html", "label": "PICO-8 Studio" },
  "pico8-pong-canvas.html": { "href": "pico8-studio.html", "label": "PICO-8 Studio" },
  "pico8-shooter-canvas.html": { "href": "pico8-studio.html", "label": "PICO-8 Studio" },
  "pico8-snake-canvas.html": { "href": "pico8-studio.html", "label": "PICO-8 Studio" },
  "my-first-pico8-game-canvas.html": { "href": "pico8-studio.html", "label": "PICO-8 Studio" }
};
/* A1378:CANVAS_STUDIO:end */

(function() {

var CFG = window.CW_CONFIG;
var stepImageMap = null;
if (!CFG) return;
var HAS_CANVAS = CFG.canvas !== false && !!document.getElementById('gameFrame');

var STEPS = CFG.steps;
var TEMPLATES = CFG.templates;

/* A2304: saved code and completed steps are keyed by step number, so inserting
   or renumbering a step would silently apply old work to the wrong step. A
   course can bump CFG.version (default 1) when its steps change. Older saves
   with no version are treated as the current version, so existing learners keep
   their progress. A bump either uses CFG.migrations[oldVersion](state, steps)
   to remap the save, or resets it with a clear message. */
var COURSE_VERSION = CFG.version || 1;
var versionNotice = '';

var currentStep = 0;
var completed = {};
var editors = {};
var attempts = {};
var solutionSeen = {};
var debounceTimer = null;
var codeValid = {};
var quizPassed = {};
var quizSelected = {};
/* A2282: optional predict-before-run stage. It never blocks progress. */
var predictSelected = {};
var predictText = {};
var predictPassed = {};
/* A2284: optional explain-it-back answer, kept with the step. */
var explainText = {};
/* A2292: a large paste asks one short what-does-this-line-do question. */
var pasteNudge = {};

/* A2301: count failed tries per step so My Progress can show where a learner
   gets stuck. Stored locally under jvds_step_fails, read by
   workshops/stuck-report.js and scripts/stuck-summary.js. No network. */
function recordStepFail(step, source, title) {
  try {
    var workshop = location.pathname.split('/').pop() || 'workshop';
    var key = 'jvds_step_fails';
    var all = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(all)) all = [];
    var id = String(step);
    var hit = null;
    for (var i = 0; i < all.length; i++) {
      if (all[i] && all[i].workshop === workshop && String(all[i].step) === id) { hit = all[i]; break; }
    }
    var now = new Date().toISOString();
    if (hit) {
      hit.count = (hit.count || 0) + 1;
      hit.lastAt = now;
      if (source) hit.source = source;
      if (title) hit.title = title;
    } else {
      all.push({ workshop: workshop, step: id, source: source || 'step', title: title || '', count: 1, firstAt: now, lastAt: now });
    }
    all.sort(function (a, b) { return String(a.lastAt || '').localeCompare(String(b.lastAt || '')); });
    localStorage.setItem(key, JSON.stringify(all.slice(-200)));
  } catch (e) {}
}
function stepTitle(num) {
  var step = STEPS.find(function (s) { return s.num === num; });
  return step ? step.title : '';
}
var cwXpLocal = 0;
/* A2264: steps may carry an executable test. The test runs inside the same
   sandboxed preview as the learner's code and reports pass/fail back here.
   Token checks stay as a fast prefilter; they are never the proof on their own
   when a test exists. */
var cwStepTests = {};
/* A3070: focus mode. Only the active step is open; completed steps collapse to
   a reviewable header and locked steps stay as a short "locked" row. */
var openSteps = {};
var parsonsState = {};
var parsonsDragEnded = 0;
var courseStartedAt = 0;
var soundOn = false;
try { soundOn = localStorage.getItem('jvds_canvas_sound') === '1'; } catch (e) {}
var audioCtx = null;

/* A3070: a small GDScript-to-JS transpiler for the browser lessons. It is not
   a full Godot runtime; it turns the teaching subset (var, func, if/elif/else,
   for, while, print, common helpers) into runnable JavaScript so the canvas
   preview matches the code the learner writes. */
function transpileGDScript(src, opts) {
  var keepPrint = !!(opts && opts.keepPrint);
  var tutorialVars = !!(opts && opts.tutorialVars);
  var lines = String(src == null ? '' : src).replace(/\r\n?/g, '\n').split('\n');
  var out = [];
  var stack = [];

  function indentOf(line) {
    var m = line.match(/^[ \t]*/)[0];
    var n = 0;
    for (var i = 0; i < m.length; i++) n += m.charAt(i) === '\t' ? 4 : 1;
    return Math.floor(n / 4);
  }
  function pad(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += '    ';
    return s;
  }
  function closeNormal(indent) {
    while (stack.length && stack[stack.length - 1] >= indent) {
      var at = stack.pop();
      out.push(pad(at) + '}');
    }
  }
  function closeForElse(indent) {
    while (stack.length && stack[stack.length - 1] > indent) {
      var deep = stack.pop();
      out.push(pad(deep) + '}');
    }
    if (stack.length && stack[stack.length - 1] === indent) stack.pop();
  }
  function codeBody(text) {
    var s = String(text || '').trim();
    if (!s) return '';
    s = s
      .replace(/^var\s+(\w+)\s*:\s*[A-Za-z0-9_\[\]\.]+\s*=\s*/,'let $1 = ')
      .replace(/^var\s+(\w+)\s*:\s*[A-Za-z0-9_\[\]\.]+\s*$/,'let $1')
      .replace(/\bprint_err\s*\(/g, 'printerr(')
      .replace(/\bprint\s*\(/g, keepPrint ? 'print(' : 'console.log(')
      .replace(/\bstr\s*\(/g, 'String(')
      .replace(/\babs\s*\(/g, 'Math.abs(')
      .replace(/\bmax\s*\(/g, 'Math.max(')
      .replace(/\bmin\s*\(/g, 'Math.min(')
      .replace(/\batan2\s*\(/g, 'Math.atan2(')
      .replace(/\.size\(\)/g, '.length')
      .replace(/\.pop_front\(\)/g, '.shift()')
      .replace(/\.push_back\(/g, '.push(')
      .replace(/\brandf\s*\(\)/g, 'Math.random()')
      .replace(/\brandi\s*\(\)\s*%\s*([A-Za-z0-9_]+)/g, 'Math.floor(Math.random()*$1)')
      .replace(/\bclamp\s*\(([^,]+),\s*([^,]+),\s*([^)]+)\)/g, 'Math.max($2,Math.min($3,$1))')
      .replace(/\bVector2\s*\(([^,]+),\s*([^)]+)\)/g, '{x:$1,y:$2}')
      .replace(/\bInput\.is_action_pressed\("ui_left"\)/g, 'leftHeld')
      .replace(/\bInput\.is_action_pressed\("ui_right"\)/g, 'rightHeld')
      .replace(/\bInput\.is_action_pressed\("ui_up"\)/g, 'upHeld')
      .replace(/\bInput\.is_action_pressed\("ui_down"\)/g, 'downHeld')
      .replace(/\band\b/g, '&&')
      .replace(/\bor\b/g, '||')
      .replace(/\bnot\b/g, '!')
      .replace(/\bvar\b/g, 'let');
    var isPlayerDecl = /^\s*(var|let)\s+player_(x|y)\b/.test(s);
    if (!isPlayerDecl) {
      s = s.replace(/\bplayer_x\b/g, 'px').replace(/\bplayer_y\b/g, 'py');
    }
    s = s
      .replace(/\bguard_target\b/g, 'gTarget')
      .replace(/\bguard_x\b/g, 'gx')
      .replace(/\bguard_y\b/g, 'gy')
      .replace(/\bguard_facing\b/g, 'gAngle')
      .replace(/\bvelocity_x\b/g, 'vx')
      .replace(/\bvelocity_y\b/g, 'vy')
      .replace(/\bai_cars\b/g, 'aiCars')
      .replace(/\bboost_timer\b/g, 'boostTimer')
      .replace(/\bmax_speed\b/g, 'maxSpeed')
      .replace(/\bleft_held\b/g, 'leftHeld')
      .replace(/\bright_held\b/g, 'rightHeld')
      .replace(/\bplayer_waypt\b/g, 'pWaypt')
      .replace(/\bvision_range\b/g, 'visionRange')
      .replace(/\bvision_angle\b/g, 'visionAngle')
      .replace(/\bcos\s*\(/g, 'Math.cos(')
      .replace(/\bfloor\s*\(/g, 'Math.floor(')
      .replace(/\brandi\s*\(\)/g, 'Math.floor(Math.random()*100)')
      .replace(/\bgame_won\b/g, 'gameWon')
      .replace(/\bgame_state\b/g, 'gameState')
      .replace(/\bfirst_pick\b/g, 'firstPick')
      .replace(/\bsecond_pick\b/g, 'secondPick')
      .replace(/\bsin\s*\(/g, 'Math.sin(')
      .replace(/\bstar_x\b/g, 'sx')
      .replace(/\bstar_y\b/g, 'sy')
      .replace(/\bstar_w\b/g, 'sw')
      .replace(/\bstar_h\b/g, 'sh')
      .replace(/\bfall_speed\b/g, 'fallSpeed')
      .replace(/\bmin_x\b/g, 'minX')
      .replace(/\bmax_x\b/g, 'maxX')
      .replace(/\bInput\.is_action_just_pressed\("ui_left"\)/g, 'leftJustPressed')
      .replace(/\bInput\.is_action_just_pressed\("ui_right"\)/g, 'rightJustPressed')
      .replace(/\bInput\.is_action_just_pressed\("ui_up"\)/g, 'upJustPressed')
      .replace(/\bInput\.is_action_just_pressed\("ui_down"\)/g, 'downJustPressed');
    var isExitDecl = /^\s*(var|let)\s+exit_(x|y|w|h)\b/.test(s);
    if (!isExitDecl) {
      s = s.replace(/\bexit_x\b/g, 'exitX').replace(/\bexit_y\b/g, 'exitY').replace(/\bexit_w\b/g, 'exitW').replace(/\bexit_h\b/g, 'exitH');
    }
    var isBasketDecl = /^\s*(var|let)\s+basket_(x|y|w|h)\b/.test(s);
    if (!isBasketDecl) {
      s = s.replace(/\bbasket_x\b/g, 'bx').replace(/\bbasket_y\b/g, 'by').replace(/\bbasket_w\b/g, 'bw').replace(/\bbasket_h\b/g, 'bh');
    }
    if (tutorialVars) {
      s = s
        .replace(/\bposition\.x\b/g, 'px')
        .replace(/\bposition\.y\b/g, 'py')
        .replace(/\bposition_x\b/g, 'px')
        .replace(/\bposition_y\b/g, 'py')
        .replace(/\bsprite_angle\b/g, 'pAngle')
        .replace(/\bgame_won\b/g, 'gameWon');
    }
    if (!/[;{}]$/.test(s)) s += ';';
    return s;
  }

  for (var i = 0; i < lines.length; i++) {
    var raw = lines[i];
    var indent = indentOf(raw);
    var line = raw.trim();
    if (!line) { out.push(''); continue; }
    if (line.charAt(0) === '#') continue;
    line = line.replace(/\s+#.*$/, '');

    var isElif = /^elif\b/.test(line);
    var isElse = /^else\s*:/.test(line);
    if (isElif || isElse) closeForElse(indent);
    else closeNormal(indent);

    var m;

    if (isElif) {
      m = line.match(/^elif\s+(.+?)\s*:\s*(.*)$/);
      if (m) {
        var elseCond = codeBody(m[1]).replace(/;$/, '');
        if (m[2].trim()) out.push(pad(indent) + '} else if (' + elseCond + ') { ' + codeBody(m[2]) + ' }');
        else { out.push(pad(indent) + '} else if (' + elseCond + ') {'); stack.push(indent); }
      }
      continue;
    }
    if (isElse) {
      m = line.match(/^else\s*:\s*(.*)$/);
      if (m) {
        if (m[1].trim()) out.push(pad(indent) + '} else { ' + codeBody(m[1]) + ' }');
        else { out.push(pad(indent) + '} else {'); stack.push(indent); }
      }
      continue;
    }

    m = line.match(/^func\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:->\s*[A-Za-z0-9_\[\]\.]+)?\s*:\s*(.*)$/);
    if (m) {
      var args = m[2].replace(/\s*:\s*[A-Za-z0-9_\[\]\.]+/g, '');
      if (m[3].trim()) out.push(pad(indent) + 'function ' + m[1] + '(' + args + ') { ' + codeBody(m[3]) + ' }');
      else { out.push(pad(indent) + 'function ' + m[1] + '(' + args + ') {'); stack.push(indent); }
      continue;
    }

    m = line.match(/^if\s+(.+?)\s*:\s*(.*)$/);
    if (m) {
      var cond = codeBody(m[1]).replace(/;$/, '');
      if (m[2].trim()) out.push(pad(indent) + 'if (' + cond + ') { ' + codeBody(m[2]) + ' }');
      else { out.push(pad(indent) + 'if (' + cond + ') {'); stack.push(indent); }
      continue;
    }

    m = line.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+range\s*\(([^)]+)\)\s*:\s*(.*)$/);
    if (m) {
      var rng = codeBody(m[2]).replace(/;$/, '');
      if (m[3].trim()) out.push(pad(indent) + 'for (let ' + m[1] + ' = 0; ' + m[1] + ' < ' + rng + '; ' + m[1] + '++) { ' + codeBody(m[3]) + ' }');
      else { out.push(pad(indent) + 'for (let ' + m[1] + ' = 0; ' + m[1] + ' < ' + rng + '; ' + m[1] + '++) {'); stack.push(indent); }
      continue;
    }

    m = line.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+(.+?)\s*:\s*(.*)$/);
    if (m) {
      var list = codeBody(m[2]).replace(/;$/, '');
      if (m[3].trim()) out.push(pad(indent) + 'for (let ' + m[1] + ' of ' + list + ') { ' + codeBody(m[3]) + ' }');
      else { out.push(pad(indent) + 'for (let ' + m[1] + ' of ' + list + ') {'); stack.push(indent); }
      continue;
    }

    m = line.match(/^while\s+(.+?)\s*:\s*(.*)$/);
    if (m) {
      var wcond = codeBody(m[1]).replace(/;$/, '');
      if (m[2].trim()) out.push(pad(indent) + 'while (' + wcond + ') { ' + codeBody(m[2]) + ' }');
      else { out.push(pad(indent) + 'while (' + wcond + ') {'); stack.push(indent); }
      continue;
    }

    out.push(pad(indent) + codeBody(line));
  }
  closeNormal(0);
  return out.join('\n');
}
window.CWTranspileGDScript = transpileGDScript;

/* A3202: shared Lua fixer for the PICO-8 and Defold build-alongs. Runs after
   each engine's own pre-processing: Lua tables become JS objects/arrays,
   `local` (already turned into `let`) becomes a plain assignment so a step does
   not redeclare a scaffold variable, and math.* maps to Math.*. */
function cwLuaTablesFix(code) {
  return String(code == null ? '' : code)
    .replace(/(=\s*|\(\s*|,\s*|\[\s*|return\s+)\{\s*\}/g, '$1[]')
    .replace(/\{\s*([A-Za-z_]\w*)\s*=(?!=)/g, '{$1:')
    .replace(/,\s*([A-Za-z_]\w*)\s*=(?!=)/g, ', $1:')
    .replace(/\[\s*([A-Za-z_]\w*)\s*=(?!=)/g, '[$1:');
}
function cwLuaFix(code) {
  var out = String(code == null ? '' : code)
    .replace(/\bmath\./g, 'Math.')
    .replace(/\blet\s+/g, '');
  return cwLuaTablesFix(out);
}
window.CWLuaFix = cwLuaFix;

/* ── LIVE "WHAT YOUR CODE DID" LAYER ──
   Purely additive. Names the current step over the canvas and, as the learner
   types, shows a live line under the editor naming what the step still needs.
   It never changes checkStep / quiz behaviour, so existing build-alongs keep
   working exactly as before. */
var LIVE_CSS = '<style id="cw-live-style">' +
  '.cw-what{font-family:Fredoka,cursive;font-size:.85rem;color:#ffd166;margin:0 0 12px;padding:8px 12px;' +
  'background:rgba(255,209,102,.08);border:1px solid rgba(255,209,102,.22);border-radius:9px;line-height:1.4}' +
  '.cw-live{margin-top:8px;font-size:.8rem;line-height:1.45;display:none}' +
  '.cw-live.todo{display:block;color:#ffb020}' +
  '.cw-live.ok{display:block;color:#4ade80}' +
  '.cw-live code{background:rgba(255,255,255,.08);border-radius:4px;padding:1px 5px;font-size:.78rem}' +
  '.cw-remix{margin-top:14px;padding:12px 14px;border-radius:11px;background:rgba(74,222,128,.08);' +
  'border:1px solid rgba(74,222,128,.28);font-size:.82rem;color:#e8eaf2;line-height:1.5}' +
  '.cw-remix strong{color:#4ade80}' +
  '.cw-remix a{color:#4ade80;font-weight:700}' +
  '.cw-predict{margin:0 0 14px;padding:12px 14px;border-radius:11px;background:rgba(112,163,167,.1);border:1px solid rgba(112,163,167,.34)}' +
  '.cw-predict-head{font-family:Fredoka,cursive;font-size:.95rem;color:#9ccfd2;margin-bottom:6px}' +
  '.cw-predict-q{font-size:.88rem;color:#e8eaf2;line-height:1.5;margin-bottom:9px}' +
  '.cw-predict-opts{display:grid;gap:7px;margin-bottom:9px}' +
  '.cw-predict-opt{text-align:left;padding:8px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#e8eaf2;font:600 .84rem Inter,system-ui,sans-serif;cursor:pointer}' +
  '.cw-predict-opt.selected{border-color:#9ccfd2;background:rgba(112,163,167,.22)}' +
  '.cw-predict-opt.correct{border-color:#4ade80;background:rgba(74,222,128,.16)}' +
  '.cw-predict-opt.wrong{border-color:#ff7b93;background:rgba(255,84,112,.14)}' +
  '.cw-predict-input{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.25);color:#fff;font:inherit;margin-bottom:9px}' +
  '.cw-predict-actions{margin-bottom:8px}' +
  '.cw-predict-fb{font-size:.82rem;line-height:1.4;min-height:1.2em}' +
  '.cw-predict-fb.ok{color:#4ade80}' +
  '.cw-predict-fb.no{color:#ffb020}' +
  '.cw-explain-back{margin-top:14px;padding:12px 14px;border-radius:11px;background:rgba(156,207,210,.08);border:1px solid rgba(156,207,210,.28)}' +
  '.cw-explain-back-head{font-family:Fredoka,cursive;font-size:.92rem;color:#9ccfd2;margin-bottom:5px}' +
  '.cw-explain-back-q{font-size:.84rem;color:#e8eaf2;line-height:1.45;margin:0 0 8px}' +
  '.cw-explain-back-input{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.22);color:#fff;font:inherit;resize:vertical;min-height:58px}' +
  '.cw-explain-back-actions{margin-top:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
  '.cw-explain-back-fb{font-size:.8rem;color:#4ade80}' +
  '.cw-sol-notes{margin-top:12px;padding:11px 13px;border-radius:10px;background:rgba(74,222,128,.07);border:1px solid rgba(74,222,128,.24)}' +
  '.cw-sol-notes-head{font-family:Fredoka,cursive;font-size:.9rem;color:#4ade80;margin-bottom:6px}' +
  '.cw-sol-notes ul{margin:0;padding-left:18px;font-size:.82rem;line-height:1.5;color:#e8eaf2}' +
  '.cw-sol-notes li{margin:3px 0}' +
  '.cw-node-tree-wrap{margin:14px 0 10px;padding:12px 14px;border-radius:11px;background:rgba(99,179,237,.06);border:1px solid rgba(99,179,237,.22)}' +
  '.cw-node-tree-label{font-family:Fredoka,cursive;font-size:.85rem;font-weight:700;color:#90cdf4;margin-bottom:8px;letter-spacing:.03em}' +
  '.cw-node-tree{font-family:monospace;font-size:.82rem;line-height:1.75}' +
  '.cw-nt-row{display:flex;align-items:baseline;gap:4px;white-space:pre}' +
  '.cw-nt-connector{color:rgba(144,205,244,.7);flex-shrink:0}' +
  '.cw-nt-icon{flex-shrink:0}' +
  '.cw-nt-type{color:#90cdf4;font-weight:700}' +
  '.cw-nt-name{color:rgba(240,234,214,.55);font-weight:400}' +
  '.cw-nt-name::before{content:" ("}' +
  '.cw-nt-name::after{content:")"}' +
  '.cw-nt-note{font-size:.75rem;color:rgba(240,234,214,.72);margin-left:6px;font-style:italic;white-space:normal}' +
  '.cw-report{margin-top:12px;font-size:.8rem}' +
  '.cw-report summary{cursor:pointer;color:rgba(232,234,242,.5);font-weight:600}' +
  '.cw-report summary:hover{color:#9ccfd2}' +
  '.cw-report-body{margin-top:8px}' +
  '.cw-report-label{display:block;margin-bottom:5px;color:rgba(232,234,242,.7)}' +
  '.cw-report-note{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.22);color:#fff;font:inherit;resize:vertical;min-height:46px}' +
  '.cw-report-actions{margin-top:7px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
  '.cw-report-fb{font-size:.78rem}' +
  '.cw-report-fb.ok{color:#4ade80}' +
  '.cw-expect{margin:0 0 10px;font-size:.84rem;color:rgba(232,234,242,.82);line-height:1.45}' +
  '.cw-expect strong{color:#9ccfd2}' +
  '.cw-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}' +
  '.cw-paste-nudge{padding:12px 14px;border-radius:11px;background:rgba(255,176,32,.1);border:1px solid rgba(255,176,32,.4)}' +
  '.cw-paste-nudge-head{font-family:Fredoka,cursive;font-size:.95rem;color:#ffb020;margin-bottom:6px}' +
  '.cw-paste-nudge-q{font-size:.86rem;color:#e8eaf2;line-height:1.5;margin:0 0 9px}' +
  '.cw-paste-nudge-q code{background:rgba(255,255,255,.1);border-radius:4px;padding:1px 5px;font-size:.78rem;word-break:break-word}' +
  '.cw-paste-nudge-answer{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.25);color:#fff;font:inherit;resize:vertical;min-height:52px}' +
  '.cw-paste-nudge-actions{margin-top:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
  '.cw-paste-nudge-fb{font-size:.8rem;color:#ffb020}' +
  '.cw-review{margin:0 0 16px;padding:14px 16px;border-radius:12px;background:rgba(156,207,210,.08);border:1px solid rgba(156,207,210,.3)}' +
  '.cw-review-head{font-family:Fredoka,cursive;font-size:.98rem;color:#9ccfd2;margin:0 0 4px}' +
  '.cw-review-intro{font-size:.82rem;color:rgba(232,234,242,.72);line-height:1.45;margin:0 0 12px}' +
  '.cw-review-item{padding:11px 12px;border-radius:10px;background:rgba(0,0,0,.22);border:1px solid rgba(255,255,255,.1);margin-bottom:9px}' +
  '.cw-review-item:last-child{margin-bottom:0}' +
  '.cw-review-q{font-size:.86rem;color:#e8eaf2;line-height:1.5;margin:0 0 9px;font-weight:600}' +
  '.cw-review-opts{display:grid;gap:7px;margin-bottom:6px}' +
  '.cw-review-opt{text-align:left;padding:8px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#e8eaf2;font:600 .82rem Inter,system-ui,sans-serif;cursor:pointer}' +
  '.cw-review-opt:hover{border-color:#9ccfd2}' +
  '.cw-review-opt.correct{border-color:#4ade80;background:rgba(74,222,128,.18);cursor:default}' +
  '.cw-review-opt.wrong{border-color:#ff7b93;background:rgba(255,84,112,.16)}' +
  '.cw-review-opt.good{border-color:#4ade80;color:#4ade80;background:rgba(74,222,128,.1);justify-self:start}' +
  '.cw-review-fill{font-size:.84rem;color:#e8eaf2;line-height:1.55;margin:0 0 9px}' +
  '.cw-review-ans{color:#4ade80;border-bottom:1px dashed rgba(74,222,128,.6);padding:0 2px}' +
  '.cw-review-fb{font-size:.8rem;line-height:1.4;min-height:1.1em;margin:6px 0 0}' +
  '.cw-review-fb.ok{color:#4ade80}' +
  '.cw-review-fb.no{color:#ffb020}' +
  '</style>';
function ensureLiveStyle() {
  try { if (!document.getElementById('cw-live-style') && document.head) document.head.insertAdjacentHTML('beforeend', LIVE_CSS); } catch (e) {}
}

function ensureWhat() {
  var panel = document.getElementById('canvasPanel');
  if (!panel) return null;
  var el = document.getElementById('cwWhat');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cwWhat';
    el.className = 'cw-what';
    var prog = panel.querySelector('.cw-progress');
    if (prog && prog.parentNode === panel) panel.insertBefore(el, prog.nextSibling);
    else panel.insertBefore(el, panel.firstChild);
  }
  return el;
}

function ensureCanvasDesc() {
  var panel = document.getElementById('canvasPanel');
  if (!panel) return null;
  var el = document.getElementById('cwCanvasDesc');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cwCanvasDesc';
    el.className = 'cw-sr';
    el.setAttribute('aria-live', 'polite');
    var prog = panel.querySelector('.cw-progress');
    if (prog && prog.parentNode === panel) panel.insertBefore(el, prog.nextSibling);
    else panel.insertBefore(el, panel.firstChild);
  }
  return el;
}

function updateWhat(step, preview) {
  var el = ensureWhat();
  if (el && step) el.innerHTML = preview
    ? 'Preview: ' + step.goal + ' Fill in the blanks to make it yours.'
    : 'Step ' + step.num + ': ' + step.goal;
  var desc = ensureCanvasDesc();
  if (desc && step) desc.textContent = 'What you should see: ' + stripTags(step.expect || step.goal);
}

function updateLive(num) {
  var el = document.getElementById('live-' + num);
  var step = STEPS.find(function (s) { return s.num === num; });
  var ta = editors[num];
  if (!el || !step || !ta) return;
  var checks = step.checks || [];
  if (!checks.length) { el.className = 'cw-live'; el.innerHTML = ''; return; }
  var code = (ta.value || '').toLowerCase();
  var missing = checks.filter(function (c) { return code.indexOf(String(c).toLowerCase()) === -1; });
  if (missing.length === 0) {
    el.className = 'cw-live ok';
    el.innerHTML = step.test
      ? '\u2705 Your code has the right pieces. Press Apply to prove it works.'
      : '\u2705 Everything this step needs is in your code. Watch the canvas.';
  } else {
    el.className = 'cw-live todo';
    el.innerHTML = 'Your code still needs: ' + missing.map(function (m) { return '<code>' + m + '</code>'; }).join(', ');
  }
}

/* Offered once every step is complete: a plain invitation to remix and keep
   their own version, pointing at the export buttons already on the page.
   If CFG.nextStep = { url, label } is set the box also links to the
   recommended next lesson so the learner has a clear route forward. */
function offerRemix(focusIt) {
  var panel = document.getElementById('canvasPanel');
  if (!panel) return;
  var existing = panel.querySelector('.cw-remix');
  if (existing) {
    if (focusIt) { try { existing.focus(); } catch (e) {} }
    return;
  }
  var box = document.createElement('div');
  box.className = 'cw-remix';
  // A2009/A1981: the finish card must reach a screen reader, and a keyboard
  // user finishing the last step should land on it instead of the body.
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');
  box.setAttribute('tabindex', '-1');
  var nextHtml = '';
  if (CFG.nextStep && CFG.nextStep.url && CFG.nextStep.label) {
    nextHtml = ' <a href="' + CFG.nextStep.url + '">Next: ' + CFG.nextStep.label + ' &rarr;</a>';
  }
  box.innerHTML = '<strong>Make it your own.</strong> You built the whole game. Change any number or colour, ' +
    'then use <em>Download My Game</em> (or the project export) to keep your version. Every build-along can become a different game. ' +
    '<a href="/me.html">See this in My Studio &rarr;</a>' + nextHtml;
  // Sit just above the export button so Tab from the finish card reaches it.
  var exportBtn = panel.querySelector('.cw-btn-dl');
  if (exportBtn && exportBtn.parentNode === panel) panel.insertBefore(box, exportBtn);
  else panel.appendChild(box);
  if (focusIt) { try { box.focus(); } catch (e) {} }
}
var finishFocusPending = false;

/* A1981: the live preview is a nested sandboxed frame. When it sat in the tab
   order, Tab entered it and could not leave, so "Download My Game" and the
   finish links were unreachable without a mouse. Take the frame out of the tab
   order and give it an explicit play button plus an Escape route back. */
function ensurePreviewKeyboardExit() {
  var frame = document.getElementById('gameFrame');
  if (!frame || frame.dataset.cwKb === '1') return;
  frame.dataset.cwKb = '1';
  frame.setAttribute('tabindex', '-1');
  var wrap = frame.closest('.cw-canvas-frame') || frame;
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cw-play-preview';
  btn.textContent = 'Play the preview';
  btn.setAttribute('aria-label', 'Play the preview. Press Escape to come back to the page.');
  btn.style.cssText = 'display:block;width:100%;margin:0 0 8px;padding:10px 14px;border:1.5px solid rgba(255,255,255,.28);border-radius:10px;background:rgba(255,255,255,.1);color:#fff;font:700 .9rem Inter,system-ui,sans-serif;cursor:pointer';
  btn.addEventListener('click', function () {
    try { frame.focus(); } catch (e) {}
    try { frame.contentWindow.postMessage({ cwPreviewFocus: true }, '*'); } catch (e) {}
  });
  var hint = document.createElement('p');
  hint.className = 'cw-preview-hint';
  hint.textContent = 'The preview is visual. Press Escape to come back to the page.';
  hint.style.cssText = 'margin:0 0 10px;font-size:.78rem;line-height:1.4;color:rgba(255,255,255,.75)';
  wrap.parentNode.insertBefore(btn, wrap);
  wrap.parentNode.insertBefore(hint, wrap);
}

function ensureEngineProjectLink() {
  var project = CFG.labProject
    ? { href: CFG.labProject, label: 'Build this project in the Godot Lab', lab: true }
    : CFG.engineProject;
  if (!project || !project.href) return;
  var panel = document.getElementById('canvasPanel');
  if (!panel || panel.querySelector('.cw-engine-project')) return;
  var a = document.createElement('a');
  a.className = 'cw-engine-project';
  a.href = project.href;
  if (!project.lab) a.setAttribute('download', '');
  a.textContent = project.label || (project.lab ? 'Build this project in the Godot Lab' : 'Download the engine starter project');
  var dl = panel.querySelector('.cw-btn-dl');
  if (dl && dl.parentNode === panel) panel.insertBefore(a, dl);
  else panel.appendChild(a);
}

window.addEventListener('message', function (e) {
  if (!e.data) return;
  // A3247: only accept results from our own sandboxed preview frame. That frame
  // has an opaque origin, so e.source identity is the reliable check.
  var cwFrameEl = document.getElementById('gameFrame');
  if (!cwFrameEl || e.source !== cwFrameEl.contentWindow) return;
  if (e.data.cwTestResult) { settleStepTest(e.data.cwTestResult); return; }
  if (e.data.cwCaptureResult) { cwSettleCapture(e.data.cwCaptureResult); return; }
  if (e.data.cwPreviewError) { if (CFG.studio) showPreviewError(e.data.cwPreviewError); return; }
  if (e.data.cwConsole) { if (CFG.studio) cwConsoleLine(e.data.cwConsole); return; }
  if (e.data.cwState) { if (CFG.studio && CFG.stateInspector) cwStateShow(e.data.cwState); return; }
  if (!e.data.cwPreviewEscape) return;
  var btn = document.querySelector('.cw-play-preview');
  if (btn) { try { btn.focus(); } catch (err) {} }
});

/* A2956: capture the running game for a share card. The preview host owns the
   sandboxed stage, so ask it for a PNG and settle when the answer comes back. */
var cwCapturePending = null;
function cwSettleCapture(result) {
  if (!cwCapturePending) return;
  var settle = cwCapturePending;
  cwCapturePending = null;
  settle(result || { ok: false, reason: 'empty' });
}
function cwCapturePreview(timeoutMs) {
  return new Promise(function (resolve) {
    var frame = document.getElementById('gameFrame');
    if (!frame) { resolve({ ok: false, reason: 'no-frame' }); return; }
    var done = false;
    function finish(result) {
      if (done) return;
      done = true;
      cwCapturePending = null;
      resolve(result || { ok: false, reason: 'empty' });
    }
    cwCapturePending = finish;
    try { frame.contentWindow.postMessage({ cwCapture: true }, '*'); }
    catch (err) { finish({ ok: false, reason: 'post-failed' }); return; }
    setTimeout(function () { finish({ ok: false, reason: 'timeout' }); }, timeoutMs || 1500);
  });
}


/* ── SHARED WORKSHOP ENGINE BRIDGE ──
   When the page loads workshop-engine.js, award the site-wide XP/streak
   system as each build step is completed, and mirror our own progress into
   its saveProgress() so my-progress.html and the XP bar stay in sync. */
function wsAwardXp(amount, label) {
  try {
    if (window._wsEngine && window._wsEngine.awardXp) { window._wsEngine.awardXp(amount, label); return; }
    else if (window.awardXp) { window.awardXp(amount, label); return; }
  } catch (e) {}
  /* Thin-shell build-alongs load no shared XP system, so keep a local
     ledger and mirror it into the strip (A1526). */
  cwXpLocal += amount;
  try {
    var xl = document.getElementById('xpLabel');
    if (xl) xl.textContent = cwXpLocal + ' XP';
  } catch (e) {}
}
function wsSaveShared() {
  try {
    if (window._wsEngine && window._wsEngine.saveProgress) window._wsEngine.saveProgress();
    else if (window.saveProgress) window.saveProgress();
  } catch (e) {}
}
/* A1707: report a finished build-along to the shared profile ledger. Converted
   guide pages carry a profile id (body data-profile-id) but the canvas engine
   is what completes the steps, so markWorkshopCompleted() had no caller and
   completions vanished from my-progress. Mark once, only when every step is
   done, and only on pages that actually belong to a profile. */
function wsMarkProfileComplete() {
  if (Object.keys(completed).length < STEPS.length) return;
  var pid = null;
  try {
    var bd = document.body;
    pid = (bd && bd.dataset && bd.dataset.profileId) || window.WORKSHOP_PROFILE_ID || CFG.profileId || null;
    /* Converted hub pages (for example my-first-cpp-game.html) carry a legacy
       window.WORKSHOP_KEY rather than a profile id, so map that key to the id
       the profile ledger expects. */
    if (!pid && window.WORKSHOP_KEY && window.WORKSHOP_KEY_TO_ID) {
      pid = window.WORKSHOP_KEY_TO_ID[window.WORKSHOP_KEY] || null;
    }
  } catch (e) {}
  if (!pid) return;
  try {
    if (window.playerProfile && typeof window.playerProfile.markWorkshopCompleted === 'function') {
      window.playerProfile.markWorkshopCompleted(pid);
    }
  } catch (e) {}
}
function wsXpPerStep() {
  try {
    if (window._wsEngine && window._wsEngine.XP_CODE) return window._wsEngine.XP_CODE;
  } catch (e) {}
  return 20;
}
/* Mirror our step count into the shared progress bar (#progressCount,
   #progressFill, #stepDots) so the familiar header widgets stay in sync,
   and let the shared saveProgress() see our completed steps. */
function wsSyncProgress() {
  var done = Object.keys(completed).length;
  var countEl = document.getElementById('progressCount');
  var fillEl = document.getElementById('progressFill');
  var dotsEl = document.getElementById('stepDots');
  if (countEl) countEl.textContent = done + ' / ' + STEPS.length + ' steps';
  if (fillEl) fillEl.style.width = (done / STEPS.length * 100) + '%';
  if (dotsEl) {
    dotsEl.innerHTML = '';
    STEPS.forEach(function (s, i) {
      var d = document.createElement('div');
      d.className = 'step-dot' + (completed[s.num] ? ' done' : (i === currentStep ? ' active' : ''));
      d.textContent = s.num;
      d.onclick = function () {
        var card = document.getElementById('card-' + s.num);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
      dotsEl.appendChild(d);
    });
  }
}

function migrateState(state) {
  if (!state) return null;
  var stored = state.version == null ? COURSE_VERSION : +state.version;
  if (stored === COURSE_VERSION) return state;
  var migrate = CFG.migrations && CFG.migrations[stored];
  if (typeof migrate === 'function') {
    try {
      var next = migrate(state, STEPS) || state;
      next.version = COURSE_VERSION;
      /* Persist the remapped save now so getSavedCode() reads the new shape. */
      try { localStorage.setItem(CFG.storageKey, JSON.stringify(next)); } catch(e) {}
      return next;
    } catch(e) {}
  }
  /* Numbering changed and there is no safe remap, so keep nothing that could
     land on the wrong step. The learner is told instead of being confused. */
  try {
    localStorage.removeItem(CFG.storageKey);
    localStorage.removeItem(CFG.storageKey + ':ledger');
  } catch(e) {}
  versionNotice = 'This workshop has been updated since your last visit. Your old saved work was not loaded, so you can start fresh from step 1.';
  return null;
}

function loadState() {
  try {
    var state = migrateState(JSON.parse(localStorage.getItem(CFG.storageKey)));
    if (state) {
      currentStep = state.currentStep || 0;
      completed = state.completed || {};
      attempts = state.attempts || {};
      solutionSeen = state.solutionSeen || {};
      predictSelected = state.predictSelected || {};
      predictText = state.predictText || {};
      predictPassed = state.predictPassed || {};
      explainText = state.explainText || {};
      if (state.startedAt) courseStartedAt = state.startedAt;
    }
  } catch(e) {}
}

var cwUserActed = false;
document.addEventListener('pointerdown', function () { cwUserActed = true; }, { capture: true, passive: true });
document.addEventListener('keydown', function () { cwUserActed = true; }, { capture: true });

function saveState() {
  try {
    var codes = {};
    STEPS.forEach(function(s) {
      if (editors[s.num]) codes[s.num] = editors[s.num].value;
    });
    localStorage.setItem(CFG.storageKey, JSON.stringify({
      version: COURSE_VERSION,
      currentStep: currentStep,
      completed: completed,
      codes: codes,
      attempts: attempts,
      solutionSeen: solutionSeen,
      predictSelected: predictSelected,
      predictText: predictText,
      predictPassed: predictPassed,
      explainText: explainText,
      startedAt: courseStartedAt || (courseStartedAt = Date.now())
    }));
    /* A1425: ledger fingerprint so canvas XP counts in the site totals.
       scanComponentXP only sees {xp:number, total:number, completed:[]},
       which the engine state shape is not, so mirror a tiny read-only
       ledger beside it. Same storage key family, no migration needed. */
    var doneNums = Object.keys(completed).map(function(n) { return +n; });
    localStorage.setItem(CFG.storageKey + ':ledger', JSON.stringify({
      xp: doneNums.length * wsXpPerStep(),
      total: STEPS.length,
      completed: doneNums
    }));
    savePassport(codes);
    wsMarkProfileComplete();
    if (cwUserActed && Object.keys(completed).length && window.JVDSFunnel) {
      if (window.JVDSFunnel.localOnce) window.JVDSFunnel.localOnce('first_save', { surface: 'workshops' });
      if (window.JVDSFunnel.save) window.JVDSFunnel.save({ trigger: 'autosave' });
    }
  } catch(e) {}
}

/* ── A1382: project passport ──
   A portable snapshot of the learner's project, so their own work can travel to
   the next lesson (or into an exported engine project) instead of starting blank.
   House rule: we carry what they built, we do not rewrite it. Written to
   localStorage, which the backpack already collects. */
var PASSPORT_SERIES = CFG.series || passportSeries(location.pathname);
var PASSPORT_LESSON = CFG.lesson || passportLesson(location.pathname);
// One passport per lesson, so starting a later lesson never clobbers an earlier
// one before the learner has chosen to bring it forward.
var PASSPORT_KEY = 'jvds.project.' + PASSPORT_SERIES + '.l' + PASSPORT_LESSON;
var PASSPORT_PREFIX = 'jvds.project.' + PASSPORT_SERIES + '.l';

function passportSeries(path) {
  var f = (path.split('/').pop() || '').replace(/\.html$/i, '');
  return f.replace(/-canvas$/i, '').replace(/-part\d+$/i, '').replace(/-p\d+$/i, '');
}
function passportLesson(path) {
  var f = (path.split('/').pop() || '');
  var m = f.match(/-part(\d+)-canvas\.html$/i) || f.match(/-p(\d+)-canvas\.html$/i);
  return m ? Number(m[1]) : 1;
}
function passportEngine() {
  var t = document.querySelector('.cw-lang-tag');
  var s = t ? (t.textContent || '').replace(/[^A-Za-z0-9+#]/g, '').trim() : '';
  return s || 'browser';
}
function buildPassport(codes) {
  if (!codes) {
    codes = {};
    STEPS.forEach(function(s) { if (editors[s.num]) codes[s.num] = editors[s.num].value; });
  }
  var page = (location.pathname.split('/').pop() || '').toLowerCase();
  var nxt = (window.CANVAS_NEXT_MAP || {})[page];
  return {
    format: 'jvds.project',
    version: 1,
    engine: passportEngine(),
    series: PASSPORT_SERIES,
    lesson: PASSPORT_LESSON,
    title: (document.title || '').replace(/\s*\|\s*JVDesignStudio\s*$/i, '').trim(),
    page: (location.pathname || ''),
    storageKey: CFG.storageKey,
    updated: new Date().toISOString(),
    completed: Object.keys(completed),
    code: codes,
    steps: STEPS.map(function(s) { return { num: s.num, title: s.title }; }),
    next: nxt ? nxt.href : null
  };
}
function savePassport(codes) {
  try { localStorage.setItem(PASSPORT_KEY, JSON.stringify(buildPassport(codes))); } catch(e) {}
}
// A1401: a compact, copy-pasteable project code for devices where downloads are blocked.
function encodeProject(p) {
  try { return 'JVP1:' + btoa(unescape(encodeURIComponent(JSON.stringify(p)))); } catch(e) { return ''; }
}
function decodeProject(code) {
  try {
    code = String(code || '').trim();
    if (code.indexOf('JVP1:') !== 0) return null;
    var p = JSON.parse(decodeURIComponent(escape(atob(code.slice(5)))));
    return (p && p.format === 'jvds.project') ? p : null;
  } catch(e) { return null; }
}
function passportNorm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

// Copy the learner's previous code into this lesson: match by step title first,
// then fall back to the same position, and leave anything unmatched alone.
function bringPassportForward(p) {
  var prevCode = p.code || {}, prev = p.steps || [], filled = 0;
  STEPS.forEach(function(s, i) {
    var code = null;
    var byTitle = prev.filter(function(ps) {
      return passportNorm(ps.title) && passportNorm(ps.title) === passportNorm(s.title);
    })[0];
    if (byTitle && prevCode[byTitle.num] != null) code = prevCode[byTitle.num];
    if (code == null && prev[i] && prevCode[prev[i].num] != null) code = prevCode[prev[i].num];
    if (code != null && editors[s.num]) { editors[s.num].value = code; filled++; }
  });
  if (filled) { saveState(); if (HAS_CANVAS) updateCanvas(); }
  return filled;
}

function maybeOfferContinue() {
  try {
    // Don't nag if the learner has already done real work in this lesson.
    try { var own = JSON.parse(localStorage.getItem(CFG.storageKey)); if (own && own.completed && Object.keys(own.completed).length) return; } catch(e) {}
    // Find the most recent earlier lesson of this series that has real progress.
    var best = null, bestLesson = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!k || k.indexOf(PASSPORT_PREFIX) !== 0) continue;
      var n = Number(k.slice(PASSPORT_PREFIX.length));
      if (!(n < PASSPORT_LESSON) || n <= bestLesson) continue;
      try {
        var cand = JSON.parse(localStorage.getItem(k));
        if (cand && cand.completed && cand.completed.length) { best = cand; bestLesson = n; }
      } catch(e) {}
    }
    if (!best) return;
    var p = best;
    var panel = document.querySelector('.cw-canvas-panel');
    if (!panel || panel.querySelector('.cw-continue')) return;
    var box = document.createElement('div');
    box.className = 'cw-continue';
    box.innerHTML = '<p class="cw-continue-head">Continue from your earlier project?</p>' +
      '<p class="cw-continue-sub">We found your <b>' + (p.title || p.series) + '</b> work (lesson ' + p.lesson + ').</p>' +
      '<div class="cw-continue-actions">' +
        '<button type="button" class="cw-continue-take">Bring my code forward</button>' +
        '<button type="button" class="cw-continue-skip">Start fresh</button>' +
      '</div>';
    panel.insertBefore(box, panel.firstChild);
    box.querySelector('.cw-continue-take').onclick = function() {
      var n = bringPassportForward(p);
      box.querySelector('.cw-continue-sub').textContent = n
        ? ('Brought ' + n + ' step' + (n === 1 ? '' : 's') + ' forward. Check each one and press Apply.')
        : 'Nothing matched closely enough. Your previous code is in the project file you exported.';
      box.classList.add('cw-continue-done');
    };
    box.querySelector('.cw-continue-skip').onclick = function() { box.remove(); };
  } catch(e) {}
}

/* A2287: returning to a lesson points at the last completed step. */
function maybeShowResume() {
  try {
    var state = JSON.parse(localStorage.getItem(CFG.storageKey));
    if (!state || !state.completed) return;
    var last = lastCompletedNum();
    if (!last || last >= STEPS.length) return;
    var nextNum = last + 1;
    var panel = document.querySelector('.cw-canvas-panel');
    if (!panel || panel.querySelector('.cw-resume')) return;
    var box = document.createElement('div');
    box.className = 'cw-resume';
    box.setAttribute('role', 'status');
    box.innerHTML = '<p class="cw-resume-head">Welcome back.</p>' +
      '<p class="cw-resume-sub">You finished step ' + last + '. Pick up at step ' + nextNum + '.</p>' +
      '<button type="button" class="cw-resume-go" data-cw="resumeStep" data-cw-arg="' + nextNum + '">Continue at step ' + nextNum + '</button>';
    panel.insertBefore(box, panel.firstChild);
  } catch (e) {}
}

function resumeStep(num) {
  var card = document.getElementById('card-' + num);
  if (!card) return;
  var ta = card.querySelector('textarea');
  if (ta && !ta.disabled) {
    try { ta.focus({ preventScroll: true }); } catch (e) { ta.focus(); }
  }
  try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  var box = document.querySelector('.cw-resume');
  if (box) box.remove();
}

function getSavedCode(num) {
  try {
    var state = JSON.parse(localStorage.getItem(CFG.storageKey));
    return state && state.codes && state.codes[num];
  } catch(e) { return null; }
}

function renderPredict(step, show) {
  var p = step.predict;
  if (!p || !show) return '';
  var num = step.num;
  var html = '<div class="cw-predict"><div class="cw-predict-head">🔮 Predict first</div>' +
    '<div class="cw-predict-q">' + p.question + '</div>';
  if (p.options && p.options.length) {
    html += '<div class="cw-predict-opts" id="predict-opts-' + num + '">';
    p.options.forEach(function(opt, oi) {
      var cls = 'cw-predict-opt';
      if (predictPassed[num]) {
        if (oi === p.correct) cls += ' correct';
        else if (predictSelected[num] === oi) cls += ' wrong';
      } else if (predictSelected[num] === oi) {
        cls += ' selected';
      }
      html += '<button type="button" class="' + cls + '"' +
        (predictPassed[num] ? ' disabled' : ' data-cw="selectPredict" data-cw-arg="' + num + '" data-cw-arg2="' + oi + '"') +
        '>' + opt + '</button>';
    });
    html += '</div>';
  } else {
    html += '<input class="cw-predict-input" id="predict-input-' + num + '" type="text" ' +
      'placeholder="Type your guess" value="' + String(predictText[num] || '').replace(/"/g, '&quot;') + '"' +
      (predictPassed[num] ? ' disabled' : '') + '>';
  }
  if (!predictPassed[num]) {
    html += '<div class="cw-predict-actions"><button class="cw-btn cw-btn-show" data-cw="checkPredict" data-cw-arg="' + num + '">Lock in my prediction</button></div>';
  }
  html += '<div class="cw-predict-fb" id="predict-fb-' + num + '" role="status" aria-live="polite"></div></div>';
  return html;
}

/* ── A2287: session pacing ──
   A learner should know how long a step takes and where a natural stop is.
   A step can declare minutes; otherwise we estimate from its starter code and
   reading points. Completed progress also drives the "you stopped here" mark. */
function stepMinutes(step) {
  if (step && typeof step.minutes === 'number' && step.minutes > 0) return Math.round(step.minutes);
  var points = (step && step.points) ? step.points.length : 0;
  var lines = String((step && step.starter) || '').split('\n').length;
  return Math.max(3, Math.min(20, Math.round((1.5 + lines * 0.45 + points * 0.6) * 1.4)));
}

function lastCompletedNum() {
  var nums = Object.keys(completed).map(Number).filter(function (n) { return n > 0; });
  return nums.length ? Math.max.apply(null, nums) : 0;
}

/* Render a Godot-style scene-tree diagram from a nodeTree config object.
   nodeTree = { icon?, type, name, children?: [...same] }
   Returns an HTML string. */
function renderNodeTree(node, depth, isLast, prefix) {
  if (depth === undefined) {
    return '<div class="cw-node-tree" aria-label="Scene tree diagram">' +
      renderNodeTree(node, 0, true, '') +
    '</div>';
  }
  var ICONS = {
    'Node': '⬡', 'Node2D': '⬡', 'Node3D': '⬡',
    'CharacterBody2D': '🔵', 'CharacterBody3D': '🔵',
    'RigidBody2D': '🔵', 'StaticBody2D': '⬛',
    'Area2D': '🟡', 'Area3D': '🟡',
    'Sprite2D': '🖼', 'Sprite3D': '🖼', 'AnimatedSprite2D': '🎞',
    'CollisionShape2D': '⬡', 'CollisionShape3D': '⬡',
    'Camera2D': '📷', 'Camera3D': '📷',
    'AudioStreamPlayer': '🔊', 'AudioStreamPlayer2D': '🔊',
    'Label': '🏷', 'RichTextLabel': '🏷',
    'Timer': '⏱', 'AnimationPlayer': '▶',
    'TileMap': '🗺', 'TileMapLayer': '🗺',
    'GPUParticles2D': '✨', 'CPUParticles2D': '✨',
    'PointLight2D': '💡', 'DirectionalLight3D': '💡',
    'MeshInstance3D': '🧊', 'CSGBox3D': '🧊'
  };
  var icon = node.icon || ICONS[node.type] || '⬡';
  var connector = depth === 0 ? '' : (prefix + (isLast ? '└─ ' : '├─ '));
  var childPrefix = depth === 0 ? '' : (prefix + (isLast ? '   ' : '│  '));
  var html = '<div class="cw-nt-row" style="padding-left:' + (depth * 0) + 'px">' +
    '<span class="cw-nt-connector" aria-hidden="true">' + connector + '</span>' +
    '<span class="cw-nt-icon" aria-hidden="true">' + icon + '</span>' +
    '<span class="cw-nt-type">' + node.type + '</span>' +
    (node.name ? '<span class="cw-nt-name">' + node.name + '</span>' : '') +
    (node.note ? '<span class="cw-nt-note">' + node.note + '</span>' : '') +
  '</div>';
  if (node.children && node.children.length) {
    for (var ci = 0; ci < node.children.length; ci++) {
      html += renderNodeTree(node.children[ci], depth + 1, ci === node.children.length - 1, childPrefix);
    }
  }
  return html;
}

/* A3070: engine parity  -  hidden per-step. Steps carry engine metadata but we
   do not render it inside each step card: the instructions assume the real IDE
   is open, which confuses learners who are only on the browser page. Instead,
   we show the prototype chip at the top and the full engine guide in the finish
   banner after all steps are done (see injectPrototypeChip / injectEngineGuide). */
function renderEngine(step) {
  return '';
}

function hasEngineSteps() {
  return STEPS.some(function(s) { return s.engine && s.engine.do && s.engine.do.length; });
}

function engineName() {
  for (var i = 0; i < STEPS.length; i++) {
    if (STEPS[i].engine && STEPS[i].engine.name) return STEPS[i].engine.name;
  }
  return '';
}

/* Inject a small "browser prototype" chip at the top of the steps panel.
   Called at the end of renderSteps() so it appears above step 1.
   Only shown when any step carries engine data. */
function injectPrototypeChip() {
  var panel = document.getElementById('stepsPanel');
  if (!panel || !hasEngineSteps()) return;
  var name = engineName();
  var protoChip = document.createElement('p');
  protoChip.className = 'cw-proto-chip';
  protoChip.setAttribute('role', 'note');
  protoChip.innerHTML = '🧪 <strong>Browser prototype</strong>  -  same logic as ' +
    escapeHtml(name) + ', runs in your browser. Engine guide unlocks when you finish.';
  panel.insertBefore(protoChip, panel.firstChild);
}

/* Inject a consolidated "Now build in [Engine]" guide into the finish banner
   once all canvas steps are complete. Collects the engine steps from STEPS[].engine
   and renders them as a step-by-step checklist. */
function injectEngineGuide() {
  var banner = document.getElementById('finishBanner');
  if (!banner || banner.querySelector('.cw-engine-guide')) return;
  var stepsWithEngine = STEPS.filter(function(s) { return s.engine && s.engine.do && s.engine.do.length; });
  if (!stepsWithEngine.length) return;

  var name = engineName() || 'the engine';
  var project = CFG.labProject
    ? { href: CFG.labProject, label: 'Build this project in the ' + name + ' Lab', lab: true }
    : CFG.engineProject;

  var html = '<div class="cw-engine-guide" role="region" aria-label="Engine guide">' +
    '<h3 class="cw-engine-guide-title">Now build this in ' + escapeHtml(name) + '</h3>' +
    '<p class="cw-engine-guide-intro">You\'ve finished the browser prototype  -  the logic is identical to what runs in ' +
    escapeHtml(name) + '. Follow these steps in the real engine using the reference project.</p>';

  if (project && project.href) {
    html += '<a class="cw-engine-guide-dl" href="' + escapeHtml(project.href) + '"' +
      (project.lab ? '' : ' download') + '>' +
      '⬇ ' + escapeHtml(project.label || ('Download the ' + name + ' reference project')) +
      '</a>';
  }

  html += '<ol class="cw-engine-guide-steps">';
  stepsWithEngine.forEach(function(step) {
    var e = step.engine;
    html += '<li class="cw-engine-guide-step">' +
      '<span class="cw-engine-guide-step-title">' + escapeHtml(step.title) + '</span>';
    if (e.file) {
      html += ' <code class="cw-engine-guide-file">📄 ' + escapeHtml(e.file) + '</code>';
    }
    html += '<ul class="cw-engine-guide-do">';
    (e.do || []).forEach(function(d) { html += '<li>' + escapeHtml(d) + '</li>'; });
    html += '</ul>';
    if (e.check) {
      html += '<p class="cw-engine-guide-check">✓ <em>' + escapeHtml(e.check) + '</em></p>';
    }
    html += '</li>';
  });
  html += '</ol></div>';
  banner.insertAdjacentHTML('beforeend', html);
}

function parsonsShuffle(n) {
  var arr = [];
  for (var i = 0; i < n; i++) arr.push(i);
  for (var j = arr.length - 1; j > 0; j--) {
    var k = (j * 7 + n * 3) % (j + 1);
    var t = arr[j]; arr[j] = arr[k]; arr[k] = t;
  }
  return arr;
}

function parsonsLine(step, index) {
  return '<div class="cw-parsons-line" draggable="true" data-cw-parsons-line="' + index + '" tabindex="0">' +
    '<span class="cw-parsons-grip" aria-hidden="true">⠿</span><code>' + escapeHtml(step.parsons.lines[index]) + '</code></div>';
}

function renderParsons(step) {
  var p = step.parsons;
  if (!p || !Array.isArray(p.lines) || p.lines.length < 2) return '';
  var st = parsonsState[step.num];
  if (!st || st.bank.length + st.answer.length !== p.lines.length) {
    st = parsonsState[step.num] = { bank: parsonsShuffle(p.lines.length), answer: [], passed: false };
  }
  var bank = st.bank.map(function (i) { return parsonsLine(step, i); }).join('') || '<span class="cw-parsons-empty">All lines placed.</span>';
  var answer = st.answer.map(function (i) { return parsonsLine(step, i); }).join('') || '<span class="cw-parsons-empty">Drop the lines here in order.</span>';
  return '<div class="cw-parsons' + (st.passed ? ' passed' : '') + '" data-cw-parsons="' + step.num + '">' +
    '<div class="cw-parsons-head"><strong>Drag to order</strong><span class="cw-parsons-prompt">' + escapeHtml(p.prompt || 'Drag the lines into the right order.') + '</span></div>' +
    '<div class="cw-parsons-bank" data-cw-parsons-bank>' + bank + '</div>' +
    '<div class="cw-parsons-answer" data-cw-parsons-answer>' + answer + '</div>' +
    '<div class="cw-parsons-actions"><button type="button" class="cw-btn cw-btn-check" data-cw="checkParsons" data-cw-arg="' + step.num + '">Check order</button>' +
    '<button type="button" class="cw-btn cw-btn-reset" data-cw="resetParsons" data-cw-arg="' + step.num + '">Reset</button>' +
    '<span class="cw-parsons-fb" id="parsons-fb-' + step.num + '" role="status" aria-live="polite"></span></div>' +
  '</div>';
}

function renderSteps() {
  var panel = document.getElementById('stepsPanel');
  panel.innerHTML = '';
  var lastDone = lastCompletedNum();
  var allDone = lastDone >= STEPS.length;
  STEPS.forEach(function(step, i) {
    var card = document.createElement('div');
    card.className = 'cw-step';
    card.id = 'card-' + step.num;
    if (i === currentStep) card.classList.add('active');
    else if (completed[step.num]) card.classList.add('completed');
    else if (i > currentStep && !completed[step.num]) card.classList.add('locked');
    if (openSteps[step.num]) card.classList.add('cw-open');

    var isDone = !!completed[step.num];
    var isActive = (i === currentStep);
    var predictHtml = renderPredict(step, isActive);

    card.innerHTML =
      '<div class="cw-step-head">' +
        '<span class="cw-step-num">' + step.num + '</span>' +
        '<h3>' + step.title + '</h3>' +
        (step.activity ? '<span class="cw-activity">' + step.activity + '</span>' : '') +
        (isDone && !attempts[step.num] && !solutionSeen[step.num] ? '<span class="cw-star" title="Completed without a hint">★</span>' : '') +
        (isActive ? '' : (isDone
          ? '<button type="button" class="cw-step-toggle" data-cw="toggleStep" data-cw-arg="' + step.num + '" aria-expanded="' + (openSteps[step.num] ? 'true' : 'false') + '">' + (openSteps[step.num] ? 'Hide' : 'Review') + '</button>'
          : '<span class="cw-step-locked">Locked</span>')) +
      '</div>' +
      '<p class="cw-goal">' + step.goal + ' <span class="cw-step-time" title="Estimated time for this step">~' + stepMinutes(step) + ' min</span></p>' +
      (step.num === lastDone && !allDone && i < STEPS.length - 1 ? '<p class="cw-last-done-tag">You stopped here. Pick up again any time.</p>' : '') +
      (step.checkpoint ? '<p class="cw-checkpoint"><strong>Checkpoint:</strong> ' + step.checkpoint + '</p>' : '') +
      ((isActive || isDone) ? '<p class="cw-expect"><strong>What you should see:</strong> ' + (step.expect || step.goal) + '</p>' : '') +
      predictHtml +
      '<ul class="cw-explain">' + step.points.map(function(p) { return '<li>' + p + '</li>'; }).join('') + '</ul>' +
      (step.solution && String(step.solution).trim() && !step.debugClues ?
        '<details class="cw-example"><summary>See a worked example</summary>' +
          '<p class="cw-example-note">One way to finish this step. Try your own first, then compare.</p>' +
          '<pre class="cw-example-code">' + escapeHtml(String(step.solution)) + '</pre></details>' : '') +
      (step.nodeTree ? '<div class="cw-node-tree-wrap"><div class="cw-node-tree-label">📄 Godot Scene Tree</div>' + renderNodeTree(step.nodeTree) + '</div>' : '') +
      '<div class="cw-challenge">' + step.challenge + '</div>' +
      (CFG.studio ? '<div class="cw-studio"><div class="cw-gutter" id="gutter-' + step.num + '" aria-hidden="true"></div>' : '') +
      '<textarea class="cw-editor" id="editor-' + step.num + '"' +
        ' aria-label="Code editor for step ' + step.num + '"' +
        ' spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"' +
        ' style="min-height:' + (step.height || 100) + 'px"' +
        (isDone ? ' readonly' : '') +
        (!isActive && !isDone ? ' disabled' : '') +
      '></textarea>' +
      (CFG.studio ? '</div>' : '') +
      '<div class="cw-actions">' +
        (CFG.studio && (isActive || isDone) ? '<button class="cw-btn cw-btn-run" data-cw="runStep" data-cw-arg="' + step.num + '" title="Run this code in the canvas">&#9654; Run</button>' : '') +
        '<button class="cw-btn cw-btn-check' + (isDone ? ' done' : '') + '"' +
          ' data-cw="checkStep" data-cw-arg="' + step.num + '"' +
          (isDone ? ' disabled' : '') + '>' +
          (isDone ? '✓ Done' : 'Check my code ▶') +
        '</button>' +
        (isDone ? '' :
          (step.debugClues ? '' :
            ((attempts[step.num] || 0) >= 2 ?
              '<button class="cw-btn cw-btn-show" data-cw="showSolution" data-cw-arg="' + step.num + '">' +
                (solutionSeen[step.num] ? 'Show Solution Again' : 'Show Solution') +
              '</button>' : '')) +
          '<button class="cw-btn cw-btn-reset" data-cw="resetStep" data-cw-arg="' + step.num + '">Reset</button>'
        ) +
      '</div>' +
      '<div class="cw-feedback" id="feedback-' + step.num + '" role="status" aria-live="polite"></div>' +
      ((isActive || isDone) ? renderEngine(step) + renderParsons(step) : '') +
      (step.debugClues && (isActive || isDone) ?
        '<div class="cw-debug-clues">' +
          '<div class="cw-debug-clues-head"><img src="/assets/mascots/echo-badge.webp" alt="" width="18" height="18" loading="lazy"> Echo\'s clues</div>' +
          '<details class="cw-debug-clue"><summary>Clue 1 - a nudge</summary><p>' + step.debugClues.clue1 + '</p></details>' +
          '<details class="cw-debug-clue"><summary>Clue 2 - what to look for</summary><p>' + step.debugClues.clue2 + '</p></details>' +
          '<details class="cw-debug-clue cw-debug-answer"><summary>Full answer</summary><p>' + step.debugClues.answer + '</p></details>' +
          '<p class="cw-debug-note">Try the clues before the answer. Finding the bug is the skill.</p>' +
        '</div>'
        : '');

    if (step.fills && (isActive || isDone)) {
      var parts = step.fills.text.split('___');
      var fillHtml = '<div class="cw-fills"><div class="cw-fills-head">✏️ Fill in the Blanks</div><div class="cw-fills-sentence">';
      for (var fi = 0; fi < parts.length; fi++) {
        fillHtml += parts[fi];
        if (fi < step.fills.answers.length) {
          fillHtml += '<input class="cw-fill-blank" id="fill-' + step.num + '-' + fi + '"' +
            ' aria-label="Fill blank ' + (fi + 1) + ' for step ' + step.num + '"' +
            ' data-answer="' + step.fills.answers[fi] + '"' +
            ' placeholder="···"' +
            (isDone ? ' disabled' : '') + '>';
        }
      }
      fillHtml += '</div>';
      if (!isDone) {
        fillHtml += '<div class="cw-fills-actions">' +
          '<button class="cw-btn cw-btn-show" data-cw="checkFills" data-cw-arg="' + step.num + '">Check Blanks</button>' +
          '<span class="cw-fills-fb" id="fills-fb-' + step.num + '" role="status" aria-live="polite"></span>' +
          '</div>';
      }
      fillHtml += '</div>';
      card.innerHTML += fillHtml;
    }

    if (step.quiz && (isActive || isDone)) {
      var letters = ['A', 'B', 'C', 'D'];
      var qHtml = '<div class="cw-quiz"><div class="cw-quiz-head">❓ Knowledge Check</div>' +
        '<div class="cw-quiz-question">' + step.quiz.question + '</div>' +
        '<div class="cw-quiz-opts" id="quiz-opts-' + step.num + '">';
      step.quiz.options.forEach(function(opt, oi) {
        var cls = 'cw-quiz-opt';
        if (isDone || quizPassed[step.num]) {
          if (oi === step.quiz.correct) cls += ' correct';
          else if (quizSelected[step.num] === oi) cls += ' wrong';
        } else if (quizSelected[step.num] === oi) {
          cls += ' selected';
        }
        qHtml += '<button type="button" class="' + cls + '"' +
          ' aria-pressed="' + (quizSelected[step.num] === oi ? 'true' : 'false') + '"' +
          (isDone || quizPassed[step.num] ? ' disabled' : ' data-cw="selectQuiz" data-cw-arg="' + step.num + '" data-cw-arg2="' + oi + '"') +
          '><span class="cw-quiz-letter">' + letters[oi] + '</span>' + opt + '</button>';
      });
      qHtml += '</div>';
      if (!isDone && !quizPassed[step.num]) {
        qHtml += '<div class="cw-quiz-actions">' +
          '<button class="cw-btn cw-btn-check" data-cw="checkQuiz" data-cw-arg="' + step.num + '">Check Answer</button>' +
          '</div>';
      }
      qHtml += '<div class="cw-quiz-fb" id="quiz-fb-' + step.num + '" role="status" aria-live="polite"></div>';
      if (codeValid[step.num] && !quizPassed[step.num] && !isDone) {
        qHtml += '<div class="cw-gate-msg">Code looks good! Answer the quiz to complete this step.</div>';
      }
      qHtml += '</div>';
      card.innerHTML += qHtml;
    }

    if (step.makeItYours && (isActive || isDone)) {
      card.innerHTML += '<div class="cw-miy"><div class="cw-miy-head">🎨 Make it yours</div>' +
        '<p class="cw-miy-body">' + step.makeItYours + '</p></div>';
    }

    if (step.solutionNotes && solutionSeen[step.num] && (isActive || isDone)) {
      card.innerHTML += '<div class="cw-sol-notes"><div class="cw-sol-notes-head">Why each line is there</div><ul>' +
        step.solutionNotes.map(function(n) { return '<li>' + n + '</li>'; }).join('') + '</ul></div>';
    }

    if (step.explain && (isActive || isDone)) {
      card.innerHTML += '<div class="cw-explain-back">' +
        '<div class="cw-explain-back-head">🗣️ Explain it back</div>' +
        '<p class="cw-explain-back-q">' + step.explain + '</p>' +
        '<textarea class="cw-explain-back-input" id="cw-explain-' + step.num + '" rows="2" ' +
          'placeholder="In your own words...">' + escapeHtml(explainText[step.num] || '') + '</textarea>' +
        '<div class="cw-explain-back-actions">' +
          '<button class="cw-btn cw-btn-show" data-cw="saveExplain" data-cw-arg="' + step.num + '">Save my answer</button>' +
          '<span class="cw-explain-back-fb" id="cw-explain-fb-' + step.num + '" role="status" aria-live="polite"></span>' +
        '</div></div>';
    }

    card.innerHTML += '<details class="cw-report">' +
      '<summary>Something wrong with this step?</summary>' +
      '<div class="cw-report-body">' +
        '<label class="cw-report-label" for="report-note-' + step.num + '">What went wrong? One line is enough.</label>' +
        '<textarea class="cw-report-note" id="report-note-' + step.num + '" rows="2" ' +
          'placeholder="The canvas stays blank when I press Check..."></textarea>' +
        '<div class="cw-report-actions">' +
          '<button class="cw-btn cw-btn-show" data-cw="reportStep" data-cw-arg="' + step.num + '">Send report</button>' +
          '<span class="cw-report-fb" id="report-fb-' + step.num + '" role="status" aria-live="polite"></span>' +
        '</div>' +
      '</div></details>';

    panel.appendChild(card);

    // Every three steps, mark a natural place to pause for a real lesson.
    if ((i + 1) % 3 === 0 && i < STEPS.length - 1) {
      var minsSoFar = 0;
      for (var mi = 0; mi <= i; mi++) minsSoFar += stepMinutes(STEPS[mi]);
      var brk = document.createElement('div');
      brk.className = 'cw-break';
      brk.setAttribute('role', 'note');
      brk.innerHTML = '<span class="cw-break-line" aria-hidden="true"></span>' +
        '<span class="cw-break-text">Good place to stop. About ' + minsSoFar + ' min so far. Come back whenever you like.</span>' +
        '<span class="cw-break-line" aria-hidden="true"></span>';
      panel.appendChild(brk);
    }

    var ta = document.getElementById('editor-' + step.num);
    var saved = getSavedCode(step.num);
    if (isDone) {
      ta.value = completed[step.num];
    } else {
      ta.value = saved || step.starter;
    }
    editors[step.num] = ta;

    if (isActive) {
      var live = document.createElement('div');
      live.className = 'cw-live';
      live.id = 'live-' + step.num;
      var actions = card.querySelector('.cw-actions');
      (actions || ta).insertAdjacentElement('afterend', live);
      ta.addEventListener('input', function() {
        if (CFG.studio) syncStudioGutters();
        if (HAS_CANVAS) {
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(updateCanvas, 350);
        }
      });
      if (CFG.studio) ta.addEventListener('scroll', syncStudioGutters);
      // A2292: a big paste is allowed, but it asks one short question before
      // the step can be marked done. Small edits and typing never trigger it.
      ta.addEventListener('paste', function(e) {
        var text = '';
        try { text = (e.clipboardData || window.clipboardData).getData('text') || ''; } catch (err) {}
        var lines = text.split(/\r?\n/).filter(function(l) { return l.trim(); }).length;
        if (text.length >= 160 || lines >= 5) {
          pasteNudge[step.num] = { line: firstPastedLine(text), answered: false };
        }
      });
      // A2009: this editor used to swallow Tab to insert two spaces, which
      // trapped keyboard users inside the textarea. Check my code, Show
      // Solution and the Knowledge Check were then unreachable, so Tab now moves
      // focus as it does everywhere else on the page. Indentation uses spaces.
    }
  });
  if (stepImageMap) injectStepImages(stepImageMap);
  injectPrototypeChip();
  mountReviewBlock();
  if (CFG.studio) syncStudioGutters();
}

var BLANK_PLACEHOLDER = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' +
  'body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;' +
  'background:#0a0e14;color:#8b96a5;font-family:system-ui,sans-serif;text-align:center;padding:24px}' +
  'strong{color:#ffc078;display:block;font-size:1.05rem;margin-bottom:6px}</style></head><body>' +
  '<div><strong>Fill in the blanks to see your game</strong>' +
  'Replace the ___ with real code, then watch this panel come alive.</div></body></html>';

/* ── Shared preview visual layer ──
   Injected into every generated preview so all build-along pages share one
   richer look: a fitted rounded canvas, a glow/vignette frame, and an optional
   drawing helper (window.CWArt) for gradients, glow and rounded shapes.
   Everything is inline (no network requests) to keep the school-computer rule. */
var ART_KIT_CODE = '(function(){' +
  'var A={};' +
  'A.bg=function(c,w,h,top,bot){var g=c.createLinearGradient(0,0,0,h);' +
    'g.addColorStop(0,top||"#16203c");g.addColorStop(1,bot||"#0a0d18");' +
    'c.fillStyle=g;c.fillRect(0,0,w,h);};' +
  'A.grid=function(c,w,h,step,col){step=step||40;c.save();c.strokeStyle=col||"rgba(255,255,255,.05)";' +
    'c.lineWidth=1;for(var x=step;x<w;x+=step){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}' +
    'for(var y=step;y<h;y+=step){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}c.restore();};' +
  'A.glow=function(c,col,blur,fn){c.save();c.shadowColor=col||"rgba(255,119,0,.9)";c.shadowBlur=blur||14;' +
    'try{fn(c);}finally{c.restore();}};' +
  'A.roundRect=function(c,x,y,w,h,r){if(c.roundRect){c.beginPath();c.roundRect(x,y,w,h,r);return;}' +
    'r=Math.min(r||6,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);' +
    'c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();};' +
  'A.spark=function(c,x,y,col,size){c.save();c.globalAlpha=.9;c.fillStyle=col||"#ffd166";' +
    'c.beginPath();c.arc(x,y,size||2,0,Math.PI*2);c.fill();c.restore();};' +
  'window.CWArt=A;})()';
var ART_KIT = '<script id="cw-art">' + ART_KIT_CODE + '<\/script>';

var PREVIEW_CSS = '<style id="cw-polish">' +
  'html,body{height:100%;background:radial-gradient(1200px 640px at 50% -10%,rgba(255,119,0,.12),transparent 60%),' +
  'radial-gradient(1000px 560px at 50% 120%,rgba(96,165,250,.12),transparent 60%),#0f1220!important;}' +
  'body{position:relative;justify-content:center;}' +
  'canvas{max-width:100%;max-height:100%;width:auto;height:auto;border-radius:14px;' +
  'box-shadow:0 12px 34px rgba(0,0,0,.55),0 0 0 2px rgba(255,255,255,.06),0 0 46px rgba(255,119,0,.14);' +
  'filter:saturate(1.14) contrast(1.05);}' +
  '#cw-fx{position:fixed;inset:0;pointer-events:none;z-index:2147483646;' +
  'background:repeating-linear-gradient(0deg,rgba(255,255,255,.022) 0 1px,transparent 1px 3px),' +
  'radial-gradient(125% 125% at 50% 50%,transparent 52%,rgba(0,0,0,.5) 100%);}' +
  '#cw-fx::after{content:"";position:absolute;inset:0;border-radius:16px;' +
  'box-shadow:inset 0 0 0 2px rgba(255,119,0,.14);}' +
  '</style>';

var FX_OVERLAY = '<div id="cw-fx" aria-hidden="true"></div>';

function injectHead(html, markup) {
  return html.indexOf('</head>') !== -1 ? html.replace('</head>', markup + '</head>') : markup + html;
}
function injectBody(html, markup) {
  return html.indexOf('<body>') !== -1 ? html.replace('<body>', '<body>' + markup) : markup + html;
}
function withArtKit(html) {
  return html.indexOf('CWArt') !== -1 ? injectBody(html, ART_KIT) : html;
}
function polishPreview(val) {
  if (val && val.cwParts) {
    var p = val.cwParts;
    var needsArt = (p.presetup + p.blobSrc + p.afterBlob).indexOf('CWArt') !== -1;
    return {
      cwParts: {
        css: PREVIEW_CSS + p.css,
        canvas: p.canvas,
        fxOverlay: FX_OVERLAY,
        artKit: needsArt ? ART_KIT_CODE : '',
        presetup: p.presetup,
        blobSrc: p.blobSrc,
        afterBlob: p.afterBlob
      }
    };
  }
  return injectHead(withArtKit(injectBody(val, FX_OVERLAY)), PREVIEW_CSS + '<script>' + CW_LANG_HELPERS + '<\/script>');
}
// Exposed so build-along audits render through the same polish/art-kit path the
// learner sees (A3202).
window.polishPreview = polishPreview;

function hasUnfilled(code) {
  return /\?{2,}|_{3,}/.test(code);
}

/* ── CSP-safe learner-code execution (A1786) ────────────────────────────────
 * cwBlobWrap(presetup, blobSrc, afterBlob) builds a complete srcdoc HTML page
 * that runs learner code as a blob: <script> instead of eval().
 *
 * WHY blob instead of eval:
 *   eval() requires unsafe-eval in CSP. The existing canvas-preview.html
 *   sidesteps this by having no CSP at all. That works on GitHub Pages (which
 *   ignores _headers) but breaks on any host that sends a strict CSP, because
 *   a srcdoc/blob frame inherits the parent page's policy.
 *
 *   blob: URLs are already allowed by  script-src 'self' blob:  (the global
 *   CSP). Delivering learner code as a <script src="blob:..."> is therefore
 *   both CSP-safe and host-portable.
 *
 * HOW it works:
 *   presetup  - plain JS string: global vars, canvas/ctx setup. Runs first in
 *               a <script> block (part of the template, not learner-authored).
 *   blobSrc   - learner code string: delivered as a separate blob script that
 *               runs in the iframe's global scope (can read/write all vars
 *               declared with var in presetup).
 *               For steps where the learner fills in an in-loop update, wrap
 *               the code as: 'window.cwStep=function(){' + userCode + '};'
 *               and call cwStep() in afterBlob's game loop.
 *   afterBlob - plain JS string: game loop + requestAnimationFrame. Runs after
 *               the blob loads (or after a syntax-error in blobSrc is caught).
 *
 * Syntax errors in blobSrc surface via the script's onerror event; the
 * surrounding template code is never affected and the game loop still starts.
 * This is the key improvement over the splice-based approach (A1722 probe):
 * splicing user code inline makes a syntax error a parse-time failure of the
 * entire template script, which the surrounding try/catch cannot handle.
 *
 * Migration: replace every  try{eval(JSON.stringify(cppToJs(u)))}catch(e){}
 * occurrence in the per-workshop canvas JS files with the cwBlobWrap pattern.
 * See workshops-cpp-breakout-canvas-1.js for the reference implementation.
 * ─────────────────────────────────────────────────────────────────────────── */
var CW_LANG_HELPERS = 'window.math=Math;window.abs=Math.abs;window.min=Math.min;window.max=Math.max;'
  + 'window.len=function(a){return (a&&a.length!=null)?a.length:0;};'
  + 'window.range=function(a,b,c){var o=[];if(b==null){b=a;a=0;}c=c||1;for(var i=a;i<b;i+=c)o.push(i);return o;};'
  + 'window.random={randint:function(a,b){return Math.floor(Math.random()*(b-a+1))+a;},randrange:function(a,b){return Math.floor(Math.random()*(b-a))+a;},random:function(){return Math.random();},uniform:function(a,b){return a+Math.random()*(b-a);},choice:function(a){return a[Math.floor(Math.random()*a.length)];}};';
window.cwBlobWrap = function cwBlobWrap(CSS_GAME, CANVAS_TAG, presetup, blobSrc, afterBlob) {
  // JSON.stringify gives a valid JS string literal (escaped newlines, quotes, etc.)
  // Replace </ to avoid premature </script> tag matching in the HTML parser.
  var blobLiteral = JSON.stringify(blobSrc).replace(/<\//g, '<\\/');
  // A wrong answer is normal in a lesson. Keep a runtime error inside the
  // preview from surfacing as an uncaught page error, and keep it out of the
  // console error channel so the page stays quiet while the step feedback
  // explains what to fix.
  var guard = '<script>window.addEventListener("error",function(e){e.preventDefault();});<\/script>';
  var loader =
    'var _cb=new Blob([' + blobLiteral + '],{type:"text/javascript"});' +
    'var _cu=URL.createObjectURL(_cb);' +
    'var _cs=document.createElement("script");_cs.src=_cu;' +
    '_cs.onload=function(){URL.revokeObjectURL(_cu);(function(){' + afterBlob + '})();};' +
    '_cs.onerror=function(){URL.revokeObjectURL(_cu);console.warn("cwBlobWrap: user code error");(function(){' + afterBlob + '})();};' +
    'document.head.appendChild(_cs);';
  // A3202: shared language helpers so a step written in the real language's
  // style (range(), random.randint(), math.floor(), min/max/abs/len) still runs
  // in the preview even when the engine's transpiler leaves the name intact.
  var setup = CW_LANG_HELPERS + presetup;
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8">' + CSS_GAME + guard +
    '</head><body>' + CANVAS_TAG + '<script>' + setup + loader + '</script></body></html>';
  return { html: html, cwParts: { css: CSS_GAME, canvas: CANVAS_TAG, presetup: setup, blobSrc: blobSrc, afterBlob: afterBlob } };
}

/* The live preview runs inside assets/canvas-preview.html, a separate host
   with no Content-Security-Policy of its own. A srcdoc (or blob) frame inherits
   the workshop page CSP, which blocks the inline game scripts and shows a blank
   canvas; the host sidesteps that while keeping the sandboxed stage.
   The stage is sandboxed with allow-scripts only (opaque origin), so the host
   cannot read its contentDocument. The host builds a bootstrap inside the stage
   that loads each code part as a blob: script (A2122), which keeps learner code
   away from the workshop page storage and cookies.
   Workshops migrated to cwBlobWrap no longer need unsafe-eval; once all
   workshops are migrated, canvas-preview.html can be served with a strict CSP
   (script-src 'self' blob:) making previews host-portable (A1722). */
var PREVIEW_RUNNER = '/assets/canvas-preview.html';
var previewReady = false;
var previewSeq = 0;

/* A3502: show the first learner-code error under the canvas, like an editor. */
function showPreviewError(err) {
  var hint = document.getElementById('canvasHint');
  if (!hint) return;
  hint.hidden = false;
  hint.classList.add('cw-hint-error');
  var msg = (err && err.message) ? String(err.message).replace(/^Uncaught\s+/, '') : 'Your code stopped with an error.';
  var line = (err && err.line) ? ' (line ' + err.line + ')' : '';
  hint.textContent = 'Error' + line + ': ' + msg;
}

/* A3531: console and live-state pane for studio pages. */
function ensureDebugPanel() {
  if (!CFG.studio) return;
  var panel = document.getElementById('canvasPanel');
  if (!panel || document.getElementById('cwDebug')) return;
  var box = document.createElement('div');
  box.className = 'cw-debug';
  box.id = 'cwDebug';
  box.innerHTML = '<div class="cw-debug-head">Console and live state</div>' +
    (CFG.stateInspector ? '<div class="cw-debug-state" id="cwState" aria-live="polite">Waiting for the game...</div>' : '') +
    '<pre class="cw-debug-console" id="cwConsole" aria-live="polite"></pre>';
  panel.appendChild(box);
}

function cwConsoleLine(entry) {
  var box = document.getElementById('cwConsole');
  if (!box || !entry) return;
  var line = document.createElement('div');
  line.className = 'cw-debug-line cw-log-' + String(entry.level || 'log').replace(/[^a-z]/g, '');
  line.textContent = String(entry.text == null ? '' : entry.text);
  box.appendChild(line);
  while (box.childElementCount > 60) box.removeChild(box.firstChild);
  box.scrollTop = box.scrollHeight;
}

function cwStateShow(s) {
  var el = document.getElementById('cwState');
  if (!el || !s) return;
  var parts = [];
  if (s.paddle != null) parts.push('Paddle ' + s.paddle);
  if (s.ballX != null) parts.push('Ball ' + s.ballX + ',' + s.ballY);
  if (s.vx != null) parts.push('vx ' + Number(s.vx).toFixed(1) + ' vy ' + Number(s.vy).toFixed(1));
  if (s.score != null) parts.push('Score ' + s.score);
  if (s.lives != null) parts.push('Lives ' + s.lives);
  if (s.level != null) parts.push('Level ' + s.level);
  el.textContent = parts.length ? parts.join(' | ') : 'Waiting for the game...';
}

function showPreview(val, test) {
  var frame = document.getElementById('gameFrame');
  if (!frame) return;
  if (CFG.studio) {
    var hintEl = document.getElementById('canvasHint');
    if (hintEl) hintEl.classList.remove('cw-hint-error');
    var conEl = document.getElementById('cwConsole');
    if (conEl) conEl.innerHTML = '';
    var stateEl = document.getElementById('cwState');
    if (stateEl) stateEl.textContent = 'Waiting for the game...';
  }
  var msg = (val && val.cwParts) ? { cwParts: val.cwParts } : { cwPreview: val };
  if (test) msg.cwTest = test;
  if (CFG.studio) { msg.reportErrors = true; msg.debugPane = true; }
  var seq = ++previewSeq;
  if (previewReady) {
    try { frame.contentWindow.postMessage(msg, '*'); } catch (e) {}
    return;
  }
  var onLoad = function () {
    frame.removeEventListener('load', onLoad);
    previewReady = true;
    // A newer preview (for example the test page) may have been requested
    // while this frame was loading. Never let the older one overwrite it.
    if (seq !== previewSeq) return;
    try { frame.contentWindow.postMessage(msg, '*'); } catch (e) {}
  };
  frame.addEventListener('load', onLoad);
  frame.src = PREVIEW_RUNNER;
}

function updateCanvas() {
  // A test owns the preview until it reports back; a late typing debounce must
  // not replace the page the test is running in.
  if (Object.keys(cwStepTests).length) return;
  var step = STEPS[currentStep];
  var code = editors[step.num] ? editors[step.num].value : step.starter;
  var unfilled = hasUnfilled(code);
  /* A3070: a lesson can show the finished step as a playable preview while the
     starter still has blanks. The learner sees the game first, then fills the
     code in to make it theirs. */
  var previewSolution = !!(unfilled && CFG.previewSolutionWhenBlank && step.solution && !hasUnfilled(step.solution));
  showPreview(previewSolution
    ? polishPreview(TEMPLATES[step.num](step.solution))
    : (unfilled ? polishPreview(BLANK_PLACEHOLDER) : polishPreview(TEMPLATES[step.num](code))));
  saveState();

  renderCanvasHint();
  updateWhat(step, previewSolution);
  updateLive(step.num);
}

/* ── A2271: progressive three-tier hints ──
   A hint is either a plain string (rendered as before) or up to three tiers
   revealed one at a time: a nudge, the idea, then the next line. Each step
   starts collapsed, and a step with fewer than three tiers never shows an
   empty button for the missing one. Tier state is per step and is not saved,
   so hints reset when the learner moves to a new step. */
var hintTierState = {};
var hintTierStep = -1;

function hintTiers(raw) {
  if (raw == null) return [];
  if (typeof raw === 'string') return raw.trim() ? [raw] : [];
  var list = Array.isArray(raw) ? raw :
    (typeof raw === 'object' ? [raw.nudge, raw.concept, raw.next] : []);
  return list.filter(function (t) { return typeof t === 'string' && t.trim(); });
}

function hintTierLabel(index) {
  return ['Need a nudge?', 'Show the idea', 'Show the next line'][index] || 'Show the next hint';
}

function renderCanvasHint() {
  var box = document.getElementById('canvasHint');
  if (!box) return;
  var raw = CFG.hints ? CFG.hints[currentStep] : undefined;
  var tiers = hintTiers(raw);
  if (!tiers.length) { box.innerHTML = ''; box.hidden = true; return; }
  box.hidden = false;
  box.setAttribute('aria-live', 'polite');

  // Legacy flat strings keep the original single-hint behaviour, no button.
  if (typeof raw === 'string') {
    box.textContent = tiers[0];
    return;
  }

  if (hintTierStep !== currentStep) {
    hintTierStep = currentStep;
    hintTierState[currentStep] = 0;
  }
  var shown = Math.min(hintTierState[currentStep] || 0, tiers.length);

  box.innerHTML = '';
  for (var i = 0; i < shown; i++) {
    var line = document.createElement('p');
    line.className = 'cw-hint-tier';
    line.textContent = tiers[i];
    box.appendChild(line);
  }
  if (shown < tiers.length) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cw-btn cw-btn-show cw-hint-next';
    btn.setAttribute('data-cw', 'revealHint');
    btn.setAttribute('data-cw-arg', String(currentStep));
    btn.textContent = hintTierLabel(shown);
    box.appendChild(btn);
  }
}

function revealHint(index) {
  var raw = CFG.hints ? CFG.hints[index] : undefined;
  var tiers = hintTiers(raw);
  if (typeof raw === 'string' || !tiers.length) return;
  var shown = hintTierState[index] || 0;
  if (shown < tiers.length) hintTierState[index] = shown + 1;
  renderCanvasHint();
}

function updateProgress() {
  var count = Object.keys(completed).length;
  var fillEl = document.getElementById('cwProgressFill');
  var textEl = document.getElementById('cwProgressText');
  if (fillEl) fillEl.style.width = (count / STEPS.length * 100) + '%';
  if (textEl) textEl.textContent =
    count === STEPS.length ? 'Complete!' : 'Step ' + (currentStep + 1) + ' / ' + STEPS.length;
  var chip = ensureCleanChip();
  if (chip) chip.textContent = '★ ' + cleanCount() + ' clean';
  if (count === STEPS.length) {
    offerRemix(finishFocusPending);
    finishFocusPending = false;
    injectEngineGuide();
  }
  wsSyncProgress();
}

/* ── Error feedback (A2266) ──
   A failed check should tell the learner what to fix, not just which
   token is missing. Diagnose syntax first, then name the behaviour from
   the step's own explanation, and show expected vs actual. */
var CHECK_LABELS = {
  'addeventlistener': 'an event listener',
  'mousedown': 'a click handler',
  'keydown': 'a keyboard handler',
  'fillrect': 'a fillRect call',
  'fillstyle': 'a fillStyle colour',
  'requestanimationframe': 'requestAnimationFrame',
  'localstorage': 'localStorage',
  'setitem': 'saving with localStorage',
  'gravity': 'gravity',
  'vy': 'a velocity value',
  'vx': 'a velocity value',
  'dead': 'the dead flag',
  'score': 'the score',
  'passed': 'the passed flag',
  'push': 'adding an item to a list',
  'filter': 'removing items with filter',
  'classlist': 'a class change',
  'settimeout': 'setTimeout',
  'math.random': 'a random value'
};

function stripTags(s) {
  return String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function shortText(s, max) {
  s = stripTags(s);
  max = max || 96;
  return s.length > max ? s.slice(0, max - 1).replace(/[,;:]?$/, '') + '...' : s;
}

function endSentence(s) {
  s = String(s || '').trim();
  return /[.!?]$/.test(s) ? s : s + '.';
}

/* Light syntax scan: catch the common typo before we blame the logic. */
function codeScan(code) {
  var stack = [];
  var pairs = { ')': '(', ']': '[', '}': '{' };
  var inString = null, escaped = false, lineComment = false, blockComment = false;
  for (var i = 0; i < code.length; i++) {
    var ch = code.charAt(i), next = code.charAt(i + 1);
    if (lineComment) { if (ch === '\n') lineComment = false; continue; }
    if (blockComment) { if (ch === '*' && next === '/') { blockComment = false; i++; } continue; }
    if (inString) {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === inString) inString = null;
      continue;
    }
    if (ch === '/' && next === '/') { lineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { blockComment = true; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { inString = ch; continue; }
    if (ch === '(' || ch === '[' || ch === '{') { stack.push(ch); continue; }
    if (ch === ')' || ch === ']' || ch === '}') {
      if (stack[stack.length - 1] !== pairs[ch]) return 'mismatch';
      stack.pop();
    }
  }
  if (inString) return 'quote';
  if (blockComment) return 'comment';
  if (stack.length) return 'open';
  return '';
}

/* Name the behaviour using the step's own explanation, so a missing
   token becomes a missing idea. */
function behaviourFor(token, step) {
  var key = String(token).toLowerCase();
  if (step.checkHelp && step.checkHelp[key]) return step.checkHelp[key];
  if (CHECK_LABELS[key]) return CHECK_LABELS[key];
  var points = step.points || [];
  for (var i = 0; i < points.length; i++) {
    if (String(points[i]).toLowerCase().indexOf(key) !== -1) return shortText(points[i]);
  }
  return '`' + token + '`';
}

function attemptsHint(num) {
  var left = Math.max(0, 2 - (attempts[num] || 0));
  return left > 0 ? ' (' + left + ' more ' + (left === 1 ? 'try' : 'tries') + ' before the hint unlocks)' : '';
}

function syntaxError(raw) {
  var scan = codeScan(raw);
  if (scan === 'quote') return 'Syntax error: a quote is not closed. Check the last line you changed.';
  if (scan === 'comment') return 'Syntax error: a comment is not closed. Add the missing */.';
  if (scan === 'mismatch') return 'Syntax error: a bracket does not match. Check your ( ) [ ] { } pairs.';
  if (scan === 'open') return 'Syntax error: a bracket is not closed. Check the last line you changed.';
  return '';
}

function contentError(raw) {
  var stripped = raw.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
  if (!stripped) return 'Your editor is empty. Add the code from the challenge first.';
  if (/\?{2,}|_{3,}/.test(raw)) return 'You still have a blank to fill. Replace ___ with real code, then check again.';
  return '';
}

/* A3275: point a failed step at the matching fix in the Bug Hunter Guide. */
function guideHrefFor(message) {
  var text = String(message || '');
  if (/syntax error|bracket|quote|comment/i.test(text)) {
    return '/tools/error-guide.html?error=javascript-syntaxerror-unexpected-token';
  }
  var match = text.match(/(cannot read propert(?:y|ies) of undefined|is not defined|is not a function|maximum call stack|null|undefined|nil)/i);
  if (match) return '/tools/error-guide.html?q=' + encodeURIComponent(match[1]);
  return '/tools/error-guide.html';
}

function appendGuideLink(fb, message) {
  if (!fb) return;
  var wrap = document.createElement('div');
  wrap.className = 'cw-guide-link';
  var link = document.createElement('a');
  link.href = guideHrefFor(message);
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Look it up in the Bug Hunter Guide';
  wrap.appendChild(link);
  fb.appendChild(wrap);
}

function failStep(num, message) {
  attempts[num] = (attempts[num] || 0) + 1;
  recordStepFail(num, 'apply', stepTitle(num));
  saveState();
  renderSteps();
  var fb = document.getElementById('feedback-' + num);
  if (fb) {
    fb.className = 'cw-feedback error';
    fb.textContent = message + attemptsHint(num);
    appendGuideLink(fb, message);
  }
}

/* A2292: the first useful line from a pasted chunk, for the nudge question. */
function firstPastedLine(text) {
  var lines = String(text || '').split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;
    if (/^(\/\/|#|\*|\/\*|<!--)/.test(line)) continue;
    return shortText(line, 90);
  }
  return '';
}

function showPasteNudge(num) {
  var fb = document.getElementById('feedback-' + num);
  if (!fb) return;
  var nudge = pasteNudge[num] || {};
  var line = nudge.line ? '<code>' + escapeHtml(nudge.line) + '</code>' : 'the code you pasted';
  fb.className = 'cw-feedback cw-paste-nudge';
  fb.innerHTML = '<div class="cw-paste-nudge-head">Quick check before we mark this done</div>' +
    '<p class="cw-paste-nudge-q">You pasted a big chunk of code. In your own words, what does this line do? ' + line + '</p>' +
    '<textarea class="cw-paste-nudge-answer" id="paste-answer-' + num + '" rows="2" placeholder="One short sentence is enough..."></textarea>' +
    '<div class="cw-paste-nudge-actions">' +
      '<button type="button" class="cw-btn cw-btn-check" data-cw="answerPaste" data-cw-arg="' + num + '">Continue</button>' +
      '<span class="cw-paste-nudge-fb" id="paste-fb-' + num + '" role="status" aria-live="polite"></span>' +
    '</div>';
  var answer = document.getElementById('paste-answer-' + num);
  if (answer) { try { answer.focus({ preventScroll: true }); } catch (e) { answer.focus(); } }
}

function answerPaste(num) {
  var answer = document.getElementById('paste-answer-' + num);
  var fb = document.getElementById('paste-fb-' + num);
  var words = answer ? answer.value.trim().split(/\s+/).filter(Boolean) : [];
  if (words.length < 3) {
    if (fb) fb.textContent = 'Add a few words so we know you read it. Nothing is blocked.';
    if (answer) answer.focus();
    return;
  }
  if (pasteNudge[num]) pasteNudge[num].answered = true;
  var box = document.getElementById('feedback-' + num);
  if (box) { box.className = 'cw-feedback'; box.textContent = ''; }
  checkStep(num);
}

/* A3498: studio editor helpers. Only pages that set CFG.studio get line numbers
   and a Run button, so the rest of the canvas workshops keep their layout. */
function syncStudioGutters() {
  if (!CFG.studio) return;
  STEPS.forEach(function(s) {
    var ta = editors[s.num];
    var g = document.getElementById('gutter-' + s.num);
    if (!ta || !g) return;
    var lines = (ta.value.match(/\n/g) || []).length + 1;
    if (g.childElementCount !== lines) {
      var out = '';
      for (var i = 1; i <= lines; i++) out += '<span>' + i + '</span>';
      g.innerHTML = out;
    }
    g.scrollTop = ta.scrollTop;
  });
}

function runStep(num) {
  var step = STEPS.find(function(s) { return s.num === num; });
  var ta = editors[num];
  if (!step || !ta) return;
  var code = ta.value;
  var blanks = hasUnfilled(code);
  var target = code;
  var note = 'Running your code. Fix any errors before you press Check my code.';
  if (blanks && step.solution && !hasUnfilled(step.solution)) {
    target = step.solution;
    note = 'That is the finished step. Fill the blanks, then press Run to try yours.';
  }
  try {
    showPreview(polishPreview(TEMPLATES[num](target)));
    updateLive(num);
  } catch (e) {
    note = 'That code did not run yet. Check the brackets and blanks, then press Run again.';
  }
  var hint = document.getElementById('canvasHint');
  if (hint) { hint.hidden = false; hint.textContent = note; }
}

function checkStep(num) {
  if (completed[num] || cwStepTests[num]) return;
  if (pasteNudge[num] && !pasteNudge[num].answered) { showPasteNudge(num); return; }
  var step = STEPS.find(function(s) { return s.num === num; });
  var raw = editors[num].value;
  var code = raw.toLowerCase();

  var syntax = syntaxError(raw);
  if (syntax) { failStep(num, syntax); return; }

  if (step.debugWrong) {
    for (var wi = 0; wi < step.debugWrong.length; wi++) {
      var dw = step.debugWrong[wi];
      if (code.indexOf(String(dw.pattern).toLowerCase()) !== -1) {
        failStep(num, dw.feedback);
        return;
      }
    }
  }

  var missing = step.checks.filter(function(c) { return code.indexOf(String(c).toLowerCase()) === -1; });
  if (missing.length !== 0) {
    var content = contentError(raw);
    if (content) { failStep(num, content); return; }
    var labels = missing.map(function(m) { return behaviourFor(m, step); });
    var list = labels.length === 1 ? labels[0]
      : labels.slice(0, -1).join(', ') + ' and ' + labels[labels.length - 1];
    failStep(num, 'Not yet. Expected ' + list + '. Actual: not found in your code.');
    return;
  }

  if (step.test && HAS_CANVAS) { runStepTest(num, step); return; }
  passStep(num, step);
}

/* The code contains the right words. Prove it does the right thing. */
function runStepTest(num, step) {
  clearTimeout(debounceTimer);
  debounceTimer = null;
  var fb = document.getElementById('feedback-' + num);
  var delay = Number(step.testDelay) || 350;
  var timeout = Number(step.testTimeout) || 3000;
  cwStepTests[num] = { timer: null };
  if (fb) {
    fb.className = 'cw-feedback';
    fb.textContent = 'Checking that your code really works...';
  }
  var test = { num: num, src: step.test, delay: delay, timeout: timeout };
  var preview;
  try {
    preview = polishPreview(TEMPLATES[num](editors[num].value));
  } catch (e) {
    // A wrong answer that is not valid code should be a normal step failure,
    // not an uncaught page error.
    failStep(num, 'That code has an error: ' + ((e && e.message) ? e.message : 'check it and try again.'));
    return;
  }
  showPreview(preview, test);
  cwStepTests[num].timer = setTimeout(function() {
    if (!cwStepTests[num]) return;
    delete cwStepTests[num];
    failStepTest(num, 'the preview did not finish checking');
  }, timeout + 1500);
}

function settleStepTest(result) {
  var num = result && result.num;
  if (!cwStepTests[num]) return;
  clearTimeout(cwStepTests[num].timer);
  delete cwStepTests[num];
  var step = STEPS.find(function(s) { return s.num === num; });
  if (!step) return;
  if (result.pass) {
    passStep(num, step);
  } else {
    failStepTest(num, result.detail || 'the game did not behave the way this step needs.');
  }
}

function passStep(num, step) {
  codeValid[num] = true;
  var fb = document.getElementById('feedback-' + num);
  if (fb) fb.className = 'cw-feedback success';
  if (!step.quiz || quizPassed[num]) {
    if (fb) fb.textContent = '✓ Step ' + num + ' complete: ' + step.title + ' now works in your game.';
    advanceStep(num);
  } else {
    renderSteps();
    var gateFb = document.getElementById('feedback-' + num);
    if (gateFb) {
      gateFb.className = 'cw-feedback success';
      gateFb.textContent = '✓ Code is correct! Now answer the Knowledge Check below.';
    }
    var quizEl = document.getElementById('quiz-opts-' + num);
    if (quizEl) quizEl.closest('.cw-quiz').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function failStepTest(num, detail) {
  attempts[num] = (attempts[num] || 0) + 1;
  recordStepFail(num, 'apply', stepTitle(num));
  saveState();
  renderSteps();
  var fb = document.getElementById('feedback-' + num);
  if (fb) {
    fb.className = 'cw-feedback error';
    var step = STEPS.find(function(s) { return s.num === num; });
    var name = (step && (step.testName || step.title)) || ('Step ' + num);
    fb.textContent = 'Not yet. Test "' + name + '" failed. Expected: ' +
      endSentence(shortText(step && step.goal ? step.goal : 'the behaviour in this step', 120)) +
      ' Actual: ' + endSentence(shortText(detail || 'the game did not behave that way', 120)) +
      attemptsHint(num);
    appendGuideLink(fb, detail || '');
  }
}

function advanceStep(num) {
  var firstTime = !completed[num];
  completed[num] = editors[num].value;
  var allDone = Object.keys(completed).length === STEPS.length;
  if (allDone) finishFocusPending = true;
  if (currentStep < STEPS.length - 1) currentStep++;
  updateProgress();
  renderSteps();
  if (HAS_CANVAS) updateCanvas();
  if (firstTime) {
    wsAwardXp(wsXpPerStep(), 'Build step ' + num);
    wsSaveShared();
    cwCelebrate(num);
  }
  // The finish card already took focus (A1981); do not drag it back to a step.
  var next = allDone ? null : document.getElementById('card-' + STEPS[currentStep].num);
  if (next) {
    next.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Re-rendering replaces the button the learner just pressed, so focus would
    // drop to the body and a keyboard user would have to start tabbing from the
    // top again. Carry focus into the next step's editor instead.
    var nextEditor = next.querySelector('textarea');
    if (nextEditor && !nextEditor.disabled) {
      setTimeout(function() { try { nextEditor.focus({ preventScroll: true }); } catch (e) { nextEditor.focus(); } }, 60);
    }
  }
}

/* ── Celebrations ── */
function cwCelebrate(num) {
  var card = document.getElementById('card-' + num);
  if (card) card.classList.add('cw-just-done');

  var frame = document.querySelector('.cw-canvas-frame');
  if (frame) {
    frame.classList.add('cw-frame-glow');
    setTimeout(function() { frame.classList.remove('cw-frame-glow'); }, 1500);
  }

  cwShowXpPopup(card);
  cwConfetti(card);
  playTone('step');

  var doneCount = Object.keys(completed).length;
  if (doneCount === STEPS.length) {
    playTone('win');
    var mins = courseStartedAt ? Math.max(1, Math.round((Date.now() - courseStartedAt) / 60000)) : 0;
    cwMilestone('All Steps Complete!', 'You built the whole game. Clean steps: ' + cleanCount() + '/' + STEPS.length + (mins ? ' · ' + mins + ' min' : ''));
  } else if (doneCount === Math.floor(STEPS.length / 2)) {
    cwMilestone('Halfway There!', doneCount + ' of ' + STEPS.length + ' steps done');
  }
}

function cwShowXpPopup(anchor) {
  var xp = wsXpPerStep();
  var el = document.createElement('div');
  el.className = 'cw-xp-popup';
  el.textContent = '+' + xp + ' XP';
  if (anchor) {
    var r = anchor.getBoundingClientRect();
    el.style.left = (r.left + r.width / 2 - 30) + 'px';
    el.style.top = (r.top - 10) + 'px';
  } else {
    el.style.left = '50%'; el.style.top = '40%';
  }
  document.body.appendChild(el);
  setTimeout(function() { el.remove(); }, 1300);
}

function cwConfetti(anchor) {
  var container = document.createElement('div');
  container.className = 'cw-confetti';
  var colors = ['#ff7700','#ffd166','#4ade80','#60a5fa','#a78bfa','#ff5470','#22d3ee'];
  var r = anchor ? anchor.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0 };
  var cx = r.left + r.width / 2;
  var cy = r.top;
  for (var i = 0; i < 30; i++) {
    var p = document.createElement('div');
    p.className = 'cw-confetti-piece';
    p.style.background = colors[i % colors.length];
    p.style.left = (cx + (Math.random() - .5) * 200) + 'px';
    p.style.top = (cy + (Math.random() - .5) * 40) + 'px';
    p.style.width = (5 + Math.random() * 6) + 'px';
    p.style.height = (5 + Math.random() * 6) + 'px';
    p.style.animationDuration = (1 + Math.random() * .8) + 's';
    p.style.animationDelay = (Math.random() * .15) + 's';
    container.appendChild(p);
  }
  document.body.appendChild(container);
  setTimeout(function() { container.remove(); }, 2200);
}

function cwMilestone(title, sub) {
  var el = document.createElement('div');
  el.className = 'cw-milestone';
  el.innerHTML = '<div class="cw-milestone-icon">' +
    (title.indexOf('All') === 0 ? '🎉' : '🚀') +
    '</div><div class="cw-milestone-text">' + title +
    '</div><div class="cw-milestone-sub">' + sub + '</div>';
  document.body.appendChild(el);
  setTimeout(function() {
    el.style.animation = 'cwMilestoneOut .4s ease forwards';
    setTimeout(function() { el.remove(); }, 500);
  }, 2200);
}

function selectPredict(num, idx) {
  if (predictPassed[num]) return;
  predictSelected[num] = idx;
  var opts = document.querySelectorAll('#predict-opts-' + num + ' .cw-predict-opt');
  for (var i = 0; i < opts.length; i++) {
    opts[i].className = 'cw-predict-opt' + (i === idx ? ' selected' : '');
    opts[i].setAttribute('aria-pressed', i === idx ? 'true' : 'false');
  }
  saveState();
}

function checkPredict(num) {
  var step = STEPS.find(function(s) { return s.num === num; });
  if (!step || !step.predict) return;
  var p = step.predict;
  var fb = document.getElementById('predict-fb-' + num);
  var ok = false, answer = '';
  if (p.options && p.options.length) {
    if (predictSelected[num] === undefined) {
      if (fb) { fb.className = 'cw-predict-fb no'; fb.textContent = 'Pick an answer first.'; }
      return;
    }
    ok = predictSelected[num] === p.correct;
    answer = p.options[p.correct];
  } else {
    var input = document.getElementById('predict-input-' + num);
    var val = input ? input.value.trim() : '';
    if (!val) { if (fb) { fb.className = 'cw-predict-fb no'; fb.textContent = 'Type your guess first.'; } return; }
    predictText[num] = val;
    var accepted = String(p.answer || '').toLowerCase().split('|');
    ok = accepted.some(function(a) { return a.trim() && val.toLowerCase().indexOf(a.trim()) !== -1; });
    answer = String(p.answer || '').split('|')[0];
  }
  predictPassed[num] = true;
  if (!ok) recordStepFail(num, 'predict', step.title);
  saveState();
  renderSteps();
  var newFb = document.getElementById('predict-fb-' + num);
  if (newFb) {
    newFb.className = 'cw-predict-fb ' + (ok ? 'ok' : 'no');
    newFb.textContent = ok ? 'You predicted it. Now check your code.' : 'Not quite. The answer is: ' + answer + '.';
  }
}

function saveExplain(num) {
  var input = document.getElementById('cw-explain-' + num);
  var fb = document.getElementById('cw-explain-fb-' + num);
  if (!input) return;
  explainText[num] = input.value.trim();
  saveState();
  if (fb) fb.textContent = explainText[num] ? 'Saved with this step.' : 'Cleared.';
}

function reportStep(num) {
  var step = STEPS.find(function(s) { return s.num === num; });
  var input = document.getElementById('report-note-' + num);
  var fb = document.getElementById('report-fb-' + num);
  var note = input ? input.value.trim() : '';
  var workshop = location.pathname.split('/').pop() || CFG.storageKey || 'workshop';
  var all = [];
  try {
    all = JSON.parse(localStorage.getItem('jvds_stuck_reports') || '[]');
    if (!Array.isArray(all)) all = [];
  } catch (e) { all = []; }
  all.push({
    workshop: workshop,
    step: num,
    title: step ? step.title : '',
    note: note || 'No note',
    at: new Date().toISOString()
  });
  try { localStorage.setItem('jvds_stuck_reports', JSON.stringify(all.slice(-100))); } catch (e) {}
  if (fb) { fb.className = 'cw-report-fb ok'; fb.textContent = 'Reported. It stays on this device.'; }
  if (input) input.value = '';
}

function selectQuiz(num, idx) {
  quizSelected[num] = idx;
  var opts = document.querySelectorAll('#quiz-opts-' + num + ' .cw-quiz-opt');
  opts.forEach(function(el, i) {
    el.className = 'cw-quiz-opt' + (i === idx ? ' selected' : '');
    el.setAttribute('aria-pressed', i === idx ? 'true' : 'false');
  });
}

function checkQuiz(num) {
  var step = STEPS.find(function(s) { return s.num === num; });
  if (quizSelected[num] === undefined) return;
  var fb = document.getElementById('quiz-fb-' + num);
  if (quizSelected[num] === step.quiz.correct) {
    quizPassed[num] = true;
    fb.className = 'cw-quiz-fb pass';
    fb.textContent = '✓ Correct!';
    var opts = document.querySelectorAll('#quiz-opts-' + num + ' .cw-quiz-opt');
    opts.forEach(function(el, i) {
      el.onclick = null;
      el.style.cursor = 'default';
      if (i === step.quiz.correct) el.className = 'cw-quiz-opt correct';
      else if (i === quizSelected[num]) el.className = 'cw-quiz-opt wrong';
      else el.className = 'cw-quiz-opt';
    });
    if (codeValid[num]) {
      var mainFb = document.getElementById('feedback-' + num);
      mainFb.className = 'cw-feedback success';
      mainFb.textContent = '✓ Step ' + num + ' complete: ' + step.title + ' now works in your game.';
      advanceStep(num);
    }
  } else {
    fb.className = 'cw-quiz-fb fail';
    fb.textContent = 'Not quite - try again!';
    recordStepFail(num, 'quiz', step.title);
    cwReviewRecordQuiz(step, quizSelected[num]);
    var opts = document.querySelectorAll('#quiz-opts-' + num + ' .cw-quiz-opt');
    opts.forEach(function(el, i) {
      if (i === quizSelected[num]) el.className = 'cw-quiz-opt wrong';
    });
  }
}

function checkFills(num) {
  var step = STEPS.find(function(s) { return s.num === num; });
  var allCorrect = true;
  var wrongAnswers = [];
  step.fills.answers.forEach(function(ans, i) {
    var input = document.getElementById('fill-' + num + '-' + i);
    if (input.value.trim().toLowerCase() === ans.toLowerCase()) {
      input.className = 'cw-fill-blank correct';
    } else {
      input.className = 'cw-fill-blank wrong';
      wrongAnswers.push(input.value.trim() || '(blank)');
      allCorrect = false;
    }
  });
  var fb = document.getElementById('fills-fb-' + num);
  if (!allCorrect) {
    recordStepFail(num, 'fill', step.title);
    cwReviewRecordFill(step, wrongAnswers);
  }
  fb.textContent = allCorrect ? '✓ All correct!' : 'Some blanks need fixing.';
  fb.style.color = allCorrect ? '#4ade80' : '#ff7b93';
}

function showSolution(num) {
  var step = STEPS.find(function(s) { return s.num === num; });
  editors[num].value = step.solution;
  solutionSeen[num] = true;
  saveState();
  if (HAS_CANVAS) updateCanvas();
  renderSteps();
  var fb = document.getElementById('feedback-' + num);
  if (fb) {
    fb.className = 'cw-feedback success';
    fb.textContent = 'Solution filled in - study the notes, then click "Check my code" when ready.';
  }
}

function resetStep(num) {
  var step = STEPS.find(function(s) { return s.num === num; });
  editors[num].value = step.starter;
  delete pasteNudge[num];
  if (HAS_CANVAS) updateCanvas();
  var fb = document.getElementById('feedback-' + num);
  fb.className = 'cw-feedback';
  fb.style.display = 'none';
}

function gameHtml() {
  var lastDone = 0;
  STEPS.forEach(function(s) { if (completed[s.num]) lastDone = s.num; });
  var target = lastDone || STEPS[currentStep].num;
  var code = completed[target] || editors[target].value;
  var result = TEMPLATES[target](code);
  return withArtKit((result && result.html) ? result.html : result);
}

function downloadGame() {
  var html = gameHtml();
  var blob = new Blob([html], { type: 'text/html' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = CFG.downloadName || 'my-game.html';
  a.click();
  URL.revokeObjectURL(a.href);
  try { window.dispatchEvent(new CustomEvent('jvds:standalone-exported', { detail: { trigger: 'canvas-download' } })); } catch (e) {}
}

/* Focus iframe on click so keyboard input works */
if (HAS_CANVAS) {
  var _cpEl = document.getElementById('canvasPanel');
  if (_cpEl) _cpEl.addEventListener('click', function(e) {
    if (e.target.tagName !== 'BUTTON') {
      var f = document.getElementById('gameFrame');
      if (f) f.focus();
    }
  });
}

/* Expose public API for onclick handlers */
var cwNoop = function() {};
window.CW = {
  checkStep: checkStep,
  answerPaste: answerPaste,
  showSolution: showSolution,
  refresh: HAS_CANVAS ? updateCanvas : cwNoop,
  previewStep: HAS_CANVAS ? function(num) {
    var step = STEPS.find(function(s) { return s.num === num; });
    if (!step || !editors[num]) return false;
    showPreview(polishPreview(TEMPLATES[num](editors[num].value)));
    updateWhat(step);
    return true;
  } : cwNoop,
  resetStep: resetStep,
  selectQuiz: selectQuiz,
  checkQuiz: checkQuiz,
  checkFills: checkFills,
  downloadGame: HAS_CANVAS ? downloadGame : cwNoop,
  gameHtml: HAS_CANVAS ? gameHtml : cwNoop,
  capturePreview: HAS_CANVAS ? cwCapturePreview : cwNoop,
  shareInfo: function () { return { done: Object.keys(completed).length, total: (STEPS || []).length }; },
  goToStep: function (num) {
    var index = -1;
    for (var i = 0; i < STEPS.length; i++) {
      if (STEPS[i] && STEPS[i].num === num) { index = i; break; }
    }
    if (index < 0) return false;
    currentStep = index;
    renderSteps();
    if (HAS_CANVAS) { try { updateCanvas(); } catch (e) {} }
    var card = document.getElementById('card-' + num);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return true;
  },
  getPassport: buildPassport,
  importPassport: function(p) { try { return bringPassportForward(p); } catch(e) { return 0; } },
  projectCode: function() { try { return encodeProject(buildPassport()); } catch(e) { return ''; } },
  importCode: function(code) { var p = decodeProject(code); return p ? bringPassportForward(p) : -1; },
  reviewInfo: function() { return { series: CW_REVIEW_SERIES, lesson: CW_REVIEW_LESSON, key: CW_REVIEW_KEY }; }
};

/* A1526:canvas-progress: thin-shell build-alongs carry no shared header, so
   inject a slim XP + progress strip (skipped when #progressCount exists).
   wsSyncProgress then keeps it live with no per-page changes. */
function ensureProgressStrip() {
  try {
    if (document.getElementById('progressCount')) return;
    if (!document.head || !document.body) return;
    if (!document.getElementById('cw-progress-style')) {
      var css = document.createElement('style');
      css.id = 'cw-progress-style';
      css.textContent = '.cw-progress-strip{display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;max-width:100%;box-sizing:border-box;padding:6px 10px;font-size:.72rem;color:#e8eaf2;background:rgba(0,0,0,.25);border-bottom:1px solid rgba(255,255,255,.08)}#xpLabel{font-weight:800;color:#ffd166}#progressCount{opacity:.85}#cwProgressTrack{width:80px;height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden}#progressFill{display:block;height:100%;width:0;background:#4ade80}#stepDots{display:flex;gap:4px;flex-wrap:wrap;justify-content:center}.step-dot{width:16px;height:16px;border-radius:50%;background:rgba(255,255,255,.12);font-size:.55rem;line-height:16px;text-align:center;cursor:pointer;color:#e8eaf2}.step-dot.done{background:#4ade80;color:#06281a}.step-dot.active{outline:1px solid #ffd166}';
      document.head.appendChild(css);
    }
    var strip = document.createElement('div');
    strip.className = 'cw-progress-strip';
    var n = (CFG.steps && CFG.steps.length) || 6;
    strip.innerHTML = '<span id="xpLabel">0 XP</span><span id="progressCount">0 / ' + n + ' steps</span>' +
      '<span id="cwProgressTrack"><span id="progressFill"></span></span><span id="stepDots"></span>';
    var anchor = document.querySelector('.cw-header');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(strip, anchor);
    else document.body.insertBefore(strip, document.body.firstChild);
    cwXpLocal = Object.keys(completed).length * wsXpPerStep();
    var xl = document.getElementById('xpLabel');
    if (xl) xl.textContent = cwXpLocal + ' XP';
  } catch (e) {}
}

/* A3070: focus mode, stage tools, sound and simple records. */
function toggleStep(num) {
  openSteps[num] = !openSteps[num];
  var card = document.getElementById('card-' + num);
  if (card) card.classList.toggle('cw-open', !!openSteps[num]);
  var btn = card ? card.querySelector('.cw-step-toggle') : null;
  if (btn) {
    btn.textContent = openSteps[num] ? 'Hide' : 'Review';
    btn.setAttribute('aria-expanded', openSteps[num] ? 'true' : 'false');
  }
}

function cleanCount() {
  var n = 0;
  STEPS.forEach(function (s) {
    if (completed[s.num] && !attempts[s.num] && !solutionSeen[s.num]) n++;
  });
  return n;
}

function ensureCleanChip() {
  var prog = document.querySelector('#canvasPanel .cw-progress');
  if (!prog) return null;
  var chip = document.getElementById('cwCleanChip');
  if (!chip) {
    chip = document.createElement('span');
    chip.id = 'cwCleanChip';
    chip.className = 'cw-clean-chip';
    chip.title = 'Steps completed without a hint or the solution';
    prog.appendChild(chip);
  }
  return chip;
}

function ensureStageTools() {
  var panel = document.getElementById('canvasPanel');
  if (!panel || panel.querySelector('.cw-stage-tools')) return;
  var tools = document.createElement('div');
  tools.className = 'cw-stage-tools';
  tools.innerHTML =
    '<button type="button" class="cw-stage-btn cw-stage-btn--run" data-cw="runStage">▶ Run</button>' +
    '<button type="button" class="cw-stage-btn" data-cw="expandStage">⛶ Expand</button>' +
    '<button type="button" class="cw-stage-btn" data-cw="takeHome">Take it home</button>' +
    '<button type="button" class="cw-stage-btn cw-btn-dl" data-on="CW.downloadGame" data-on-plain>Download game</button>' +
    '<button type="button" class="cw-stage-btn cw-stage-btn--sound" data-cw="toggleSound" aria-pressed="' + (soundOn ? 'true' : 'false') + '">' + (soundOn ? 'Sound on' : 'Sound off') + '</button>';
  var frame = panel.querySelector('.cw-canvas-frame');
  if (frame && frame.parentNode === panel) panel.insertBefore(tools, frame);
  else panel.insertBefore(tools, panel.firstChild);
  ensureGrownup();
}

/* A3070: one shared note for the grown-up sitting alongside the learner. */
function ensureGrownup() {
  var panel = document.getElementById('canvasPanel');
  if (!panel || panel.querySelector('.cw-grownup')) return;
  var box = document.createElement('details');
  box.className = 'cw-grownup';
  box.innerHTML = '<summary>For grown-ups</summary>' +
    '<p>Work through one step at a time. Ask your child to predict what will happen before they press Check. If the code fails, read the message together and fix one thing. Finish by changing one thing of their own.</p>';
  var tools = panel.querySelector('.cw-stage-tools');
  if (tools && tools.parentNode === panel) panel.insertBefore(box, tools.nextSibling);
  else panel.insertBefore(box, panel.firstChild);
}

function runStage() {
  updateCanvas();
  playTone('run');
}

function expandStage() {
  var frame = document.querySelector('.cw-canvas-frame');
  if (!frame) return;
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (frame.requestFullscreen) frame.requestFullscreen();
  } catch (e) {}
}

function takeHome() {
  var box = document.querySelector('.cw-next');
  if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  var guide = (window.CANVAS_GUIDE_MAP || {})[(location.pathname.split('/').pop() || '').toLowerCase()];
  if (guide) location.href = '/workshops/' + guide;
}

function toggleSound() {
  soundOn = !soundOn;
  try { localStorage.setItem('jvds_canvas_sound', soundOn ? '1' : '0'); } catch (e) {}
  var btn = document.querySelector('[data-cw="toggleSound"]');
  if (btn) {
    btn.textContent = soundOn ? 'Sound on' : 'Sound off';
    btn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    btn.classList.toggle('is-on', soundOn);
  }
  if (soundOn) playTone('run');
}

function playTone(kind) {
  if (!soundOn) return;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    var notes = kind === 'win' ? [523, 659, 784, 1046] : kind === 'step' ? [660, 880] : [330, 392];
    notes.forEach(function (f, i) {
      var t = audioCtx.currentTime + i * 0.08;
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + 0.2);
    });
  } catch (e) {}
}

/* A3070: drag-to-order code. Desktop drag, tap to move for touch and keyboard. */
function parsonsAfter(zone, y) {
  var lines = Array.prototype.slice.call(zone.querySelectorAll('.cw-parsons-line:not(.cw-parsons-dragging)'));
  var closest = null, closestOffset = Number.NEGATIVE_INFINITY;
  lines.forEach(function (el) {
    var r = el.getBoundingClientRect();
    var offset = y - r.top - r.height / 2;
    if (offset < 0 && offset > closestOffset) { closestOffset = offset; closest = el; }
  });
  return closest;
}

function syncParsonsState() {
  Array.prototype.forEach.call(document.querySelectorAll('.cw-parsons'), function (pp) {
    var num = Number(pp.getAttribute('data-cw-parsons'));
    var st = parsonsState[num];
    if (!st) return;
    var bank = pp.querySelector('[data-cw-parsons-bank]');
    var answer = pp.querySelector('[data-cw-parsons-answer]');
    st.bank = Array.prototype.map.call(bank ? bank.querySelectorAll('.cw-parsons-line') : [], function (el) { return Number(el.getAttribute('data-cw-parsons-line')); });
    st.answer = Array.prototype.map.call(answer ? answer.querySelectorAll('.cw-parsons-line') : [], function (el) { return Number(el.getAttribute('data-cw-parsons-line')); });
  });
}

function moveParsonsLine(line, zone) {
  if (!line || !zone) return;
  var empty = zone.querySelector('.cw-parsons-empty');
  if (empty) empty.remove();
  zone.appendChild(line);
  syncParsonsState();
}

function checkParsons(num) {
  var st = parsonsState[num];
  var pp = document.querySelector('[data-cw-parsons="' + num + '"]');
  var fb = document.getElementById('parsons-fb-' + num);
  if (!st || !pp || !fb) return;
  if (st.bank.length) {
    fb.className = 'cw-parsons-fb no';
    fb.textContent = 'Move all the lines into the answer first.';
    return;
  }
  var ok = st.answer.every(function (value, index) { return value === index; });
  if (ok) {
    st.passed = true;
    pp.classList.add('passed');
    fb.className = 'cw-parsons-fb ok';
    fb.textContent = 'Right order. That is the shape of the code.';
    playTone('step');
  } else {
    fb.className = 'cw-parsons-fb no';
    fb.textContent = 'Not yet. The first line should read the input.';
  }
}

function resetParsons(num) {
  var step = null;
  STEPS.forEach(function (s) { if (s.num === num) step = s; });
  if (!step || !step.parsons) return;
  parsonsState[num] = { bank: parsonsShuffle(step.parsons.lines.length), answer: [], passed: false };
  renderSteps();
}

document.addEventListener('dragstart', function (e) {
  var line = e.target.closest ? e.target.closest('.cw-parsons-line') : null;
  if (!line) return;
  var pp = line.closest('.cw-parsons');
  if (!pp || pp.classList.contains('passed')) { e.preventDefault(); return; }
  line.classList.add('cw-parsons-dragging');
  try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } catch (err) {}
});
document.addEventListener('dragend', function (e) {
  var line = e.target.closest ? e.target.closest('.cw-parsons-line') : null;
  if (line) line.classList.remove('cw-parsons-dragging');
  parsonsDragEnded = Date.now();
  syncParsonsState();
});
document.addEventListener('dragover', function (e) {
  var zone = e.target.closest ? e.target.closest('[data-cw-parsons-bank],[data-cw-parsons-answer]') : null;
  var line = document.querySelector('.cw-parsons-dragging');
  if (!zone || !line) return;
  e.preventDefault();
  var empty = zone.querySelector('.cw-parsons-empty');
  if (empty) empty.remove();
  var after = parsonsAfter(zone, e.clientY);
  if (after) zone.insertBefore(line, after);
  else zone.appendChild(line);
});
document.addEventListener('click', function (e) {
  if (Date.now() - parsonsDragEnded < 250) return;
  var line = e.target.closest ? e.target.closest('.cw-parsons-line') : null;
  if (!line || (e.target.closest && e.target.closest('button'))) return;
  var pp = line.closest('.cw-parsons');
  if (!pp || pp.classList.contains('passed')) return;
  var bank = pp.querySelector('[data-cw-parsons-bank]');
  var answer = pp.querySelector('[data-cw-parsons-answer]');
  if (line.parentNode === bank) moveParsonsLine(line, answer);
  else moveParsonsLine(line, bank);
});
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  var line = e.target.closest ? e.target.closest('.cw-parsons-line') : null;
  if (!line) return;
  e.preventDefault();
  var pp = line.closest('.cw-parsons');
  if (!pp || pp.classList.contains('passed')) return;
  var bank = pp.querySelector('[data-cw-parsons-bank]');
  var answer = pp.querySelector('[data-cw-parsons-answer]');
  if (line.parentNode === bank) moveParsonsLine(line, answer);
  else moveParsonsLine(line, bank);
});

/* Delegated click handler for data-cw actions (CSP-safe, no inline handlers) */
document.addEventListener('click', function(e) {
  var el = e.target.closest('[data-cw]');
  if (!el) return;
  var action = el.getAttribute('data-cw');
  var arg = Number(el.getAttribute('data-cw-arg'));
  if (action === 'checkStep') checkStep(arg);
  else if (action === 'answerPaste') answerPaste(arg);
  else if (action === 'showSolution') showSolution(arg);
  else if (action === 'resetStep') resetStep(arg);
  else if (action === 'checkFills') checkFills(arg);
  else if (action === 'selectQuiz') selectQuiz(arg, Number(el.getAttribute('data-cw-arg2')));
  else if (action === 'checkQuiz') checkQuiz(arg);
  else if (action === 'selectPredict') selectPredict(arg, Number(el.getAttribute('data-cw-arg2')));
  else if (action === 'checkPredict') checkPredict(arg);
  else if (action === 'saveExplain') saveExplain(arg);
  else if (action === 'reportStep') reportStep(arg);
  else if (action === 'revealHint') revealHint(arg);
  else if (action === 'resumeStep') resumeStep(arg);
  else if (action === 'toggleStep') toggleStep(arg);
  else if (action === 'runStage') runStage();
  else if (action === 'expandStage') expandStage();
  else if (action === 'takeHome') takeHome();
  else if (action === 'toggleSound') toggleSound();
  else if (action === 'runStep') runStep(arg);
  else if (action === 'checkParsons') checkParsons(arg);
  else if (action === 'resetParsons') resetParsons(arg);
});

function mountVersionNotice() {
  if (!versionNotice) return;
  var panel = document.getElementById('stepsPanel');
  if (!panel || panel.querySelector('.cw-version-note')) return;
  var note = document.createElement('p');
  note.className = 'cw-version-note';
  note.setAttribute('role', 'status');
  note.textContent = versionNotice;
  panel.insertBefore(note, panel.firstChild);
}

/* ── A2286: spaced review of missed questions ──
   Quizzes and fills are one-shot, so a learner who got a question wrong never
   meets it again. We keep every wrong answer for this series on the device and,
   at the start of the next lesson in the same series, resurface up to two of
   them as gentle recall cards. Quiz cards clear when re-answered correctly; a
   fill card shows the answer and clears when the learner says they have it.
   localStorage only, keyed by series, so nothing crosses into other courses. */

/* Derive the review series and lesson from the page name without touching the
   passport keys. Real build-alongs are named like cpp-tower-part2-workshop or
   godot-racing-workshop-2, so strip the page suffixes first, then read a
   trailing -partN, -pN or -N as the lesson number. */
var CW_REVIEW_SERIES = (function () {
  var f = (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '').toLowerCase();
  f = f.replace(/-canvas/ig, '').replace(/-workshop/ig, '');
  var m = f.match(/-part(\d+)$/i) || f.match(/-p(\d+)$/i) || f.match(/-(\d+)$/i);
  return m ? f.slice(0, m.index) : f;
})();
var CW_REVIEW_LESSON = (function () {
  var f = (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '').toLowerCase();
  f = f.replace(/-canvas/ig, '').replace(/-workshop/ig, '');
  var m = f.match(/-part(\d+)$/i) || f.match(/-p(\d+)$/i) || f.match(/-(\d+)$/i);
  return m ? Number(m[1]) : 1;
})();
var CW_REVIEW_KEY = 'jvds.review.' + CW_REVIEW_SERIES;
var CW_REVIEW_MAX = 20;

function cwReadReview() {
  try {
    var arr = JSON.parse(localStorage.getItem(CW_REVIEW_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}

function cwWriteReview(arr) {
  try { localStorage.setItem(CW_REVIEW_KEY, JSON.stringify(arr.slice(-CW_REVIEW_MAX))); } catch (e) {}
}

function cwAddReview(item) {
  if (!item || !item.id) return;
  var arr = cwReadReview().filter(function (x) { return x && x.id !== item.id; });
  arr.push(item);
  cwWriteReview(arr);
}

function cwClearReview(id) {
  var arr = cwReadReview().filter(function (x) { return x && x.id !== id; });
  cwWriteReview(arr);
}

function cwReviewRecordQuiz(step, chosen) {
  if (!step || !step.quiz || !step.quiz.options) return;
  cwAddReview({
    id: 'q' + step.num + '-l' + CW_REVIEW_LESSON,
    type: 'quiz',
    lesson: CW_REVIEW_LESSON,
    step: step.num,
    question: step.quiz.question,
    options: step.quiz.options.slice(),
    correct: step.quiz.correct,
    chosen: chosen,
    ts: Date.now()
  });
}

function cwReviewRecordFill(step, wrongAnswers) {
  if (!step || !step.fills || !wrongAnswers || !wrongAnswers.length) return;
  cwAddReview({
    id: 'f' + step.num + '-l' + CW_REVIEW_LESSON,
    type: 'fill',
    lesson: CW_REVIEW_LESSON,
    step: step.num,
    question: step.fills.text || 'Fill in the blanks.',
    options: [],
    correct: (step.fills.answers || []).slice(),
    chosen: wrongAnswers.slice(),
    ts: Date.now()
  });
}

function cwReviewDue() {
  return cwReadReview()
    .filter(function (x) { return x && x.lesson < CW_REVIEW_LESSON; })
    .sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); })
    .slice(0, 2);
}

function cwReviewFillHtml(item) {
  var answers = Array.isArray(item.correct) ? item.correct : [];
  var parts = String(item.question || '').split('___');
  var html = '';
  var ai = 0;
  for (var i = 0; i < parts.length; i++) {
    html += escapeHtml(parts[i]);
    if (i < parts.length - 1) {
      html += '<strong class="cw-review-ans">' + escapeHtml(answers[ai++] || '') + '</strong>';
    }
  }
  return html;
}

function cwReviewCard(item, wrap) {
  var card = document.createElement('div');
  card.className = 'cw-review-item';

  var q = document.createElement('p');
  q.className = 'cw-review-q';
  q.textContent = item.question;
  card.appendChild(q);

  var fb = document.createElement('p');
  fb.className = 'cw-review-fb';
  fb.setAttribute('role', 'status');
  fb.setAttribute('aria-live', 'polite');

  function clearCard(msg) {
    fb.className = 'cw-review-fb ok';
    fb.textContent = msg;
    cwClearReview(item.id);
    setTimeout(function () {
      if (card.parentNode) card.parentNode.removeChild(card);
      if (wrap && !wrap.querySelector('.cw-review-item')) wrap.remove();
    }, 750);
  }

  if (item.type === 'quiz' && item.options && item.options.length) {
    var opts = document.createElement('div');
    opts.className = 'cw-review-opts';
    item.options.forEach(function (text, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cw-review-opt';
      b.textContent = text;
      b.addEventListener('click', function () {
        if (i === item.correct) {
          b.className = 'cw-review-opt correct';
          opts.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
          clearCard('✓ That is it. Remembered.');
        } else {
          b.className = 'cw-review-opt wrong';
          fb.className = 'cw-review-fb no';
          fb.textContent = 'Not quite, try once more.';
        }
      });
      opts.appendChild(b);
    });
    card.appendChild(opts);
  } else {
    var sent = document.createElement('p');
    sent.className = 'cw-review-fill';
    sent.innerHTML = cwReviewFillHtml(item);
    card.appendChild(sent);
    var got = document.createElement('button');
    got.type = 'button';
    got.className = 'cw-review-opt good';
    got.textContent = 'I have got it';
    got.addEventListener('click', function () {
      got.disabled = true;
      clearCard('Nice. On you go.');
    });
    card.appendChild(got);
  }

  card.appendChild(fb);
  return card;
}

function mountReviewBlock() {
  var panel = document.getElementById('stepsPanel');
  if (!panel) return;
  var existing = panel.querySelector('.cw-review');
  if (existing) existing.remove();
  var due = cwReviewDue();
  if (!due.length) return;

  var wrap = document.createElement('section');
  wrap.className = 'cw-review';
  wrap.setAttribute('aria-label', 'Remember this from last lesson');

  var head = document.createElement('p');
  head.className = 'cw-review-head';
  head.innerHTML = '🧠 <strong>Remember this?</strong>';
  wrap.appendChild(head);

  var intro = document.createElement('p');
  intro.className = 'cw-review-intro';
  intro.textContent = 'A couple of questions caught you last lesson. Try them again, then carry on.';
  wrap.appendChild(intro);

  due.forEach(function (item) { wrap.appendChild(cwReviewCard(item, wrap)); });
  panel.insertBefore(wrap, panel.firstChild);
}

/* A3103: expected-result images captured by scripts/capture-workshop-steps.js.
   The engine fetches the manifest once and drops the picture beside the step
   description, so a learner can compare their own screen without leaving. */
function cwPageSlug() {
  return (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '');
}

function injectStepImages(map) {
  Object.keys(map).forEach(function (num) {
    var card = document.getElementById('card-' + num);
    if (!card || card.querySelector('.cw-expect-img')) return;
    var fig = document.createElement('figure');
    fig.className = 'cw-expect-img';
    var img = document.createElement('img');
    img.src = map[num];
    img.alt = 'What your game should look like after step ' + num;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 480;
    img.height = 320;
    var cap = document.createElement('figcaption');
    cap.textContent = 'What your game should look like after step ' + num;
    fig.appendChild(img);
    fig.appendChild(cap);
    var anchor = card.querySelector('.cw-expect');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(fig, anchor.nextSibling);
    else card.appendChild(fig);
  });
}

function loadStepImages() {
  if (typeof fetch !== 'function') return;
  var slug = cwPageSlug();
  fetch('/content/workshop-step-images.json', { cache: 'force-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      var map = data && data.series && data.series[slug];
      if (!map) return;
      stepImageMap = map;
      injectStepImages(map);
    })
    .catch(function () {});
}

/* Init */
ensureLiveStyle();
loadState();
courseStartedAt = Date.now();
ensureProgressStrip();
if (HAS_CANVAS) ensureStageTools();
if (HAS_CANVAS) ensureDebugPanel();
renderSteps();
loadStepImages();
mountVersionNotice();
if (HAS_CANVAS) {
  updateCanvas();
  /* A3260:demo-preview: ?demo=1 opens the finished build so a learner can play
     the game before starting step 1. It never changes saved progress. */
  (function cwDemoPreview() {
    try {
      var wantDemo = (new URLSearchParams(location.search)).get('demo');
      if (!wantDemo || !STEPS || !STEPS.length) return;
      var last = STEPS[STEPS.length - 1];
      if (!last || !TEMPLATES[last.num] || !last.solution || hasUnfilled(last.solution)) return;
      showPreview(polishPreview(TEMPLATES[last.num](last.solution)));
      var hint = document.getElementById('canvasHint');
      if (hint) {
        hint.hidden = false;
        hint.textContent = 'Preview of the finished game. Open step 1 to build it yourself.';
      }
    } catch (e) {}
  })();
  var cwFrame = document.getElementById('gameFrame');
  if (cwFrame) {
    cwFrame.setAttribute('aria-label', 'Your game canvas');
    cwFrame.setAttribute('aria-describedby', 'cwCanvasDesc');
  }
  ensureCanvasDesc();
  ensurePreviewKeyboardExit();
  ensureEngineProjectLink();
}
updateProgress();
maybeOfferContinue();
maybeShowResume();

})();

/* A1363:canvas-back-link: one shared canvas -> step-by-step guide back-link */
(function(){
  try{
    if(!window.CANVAS_GUIDE_MAP) return;
    var here=(location.pathname.split('/').pop()||'').toLowerCase();
    var guide=CANVAS_GUIDE_MAP[here];
    if(!guide) return;
    var header=document.querySelector('.cw-header');
    if(!header) return;
    var a=document.createElement('a');
    a.className='cw-guide-link';
    a.href='/workshops/'+guide;
    a.textContent='\u2190 Read the step-by-step guide';
    header.appendChild(a);
  }catch(e){}
})();

/* A1364:canvas-topbar: slim branded bar so every build-along feels part of JVDS
   and always has a way back to the workshop hub. Injected once here so all
   canvas pages (and any future one) inherit it. */
(function(){
  try{
    if(document.querySelector('.cw-topbar')) return;
    var bar=document.createElement('header');
    bar.className='cw-topbar';
    bar.setAttribute('role','banner');
    var brand=document.createElement('a');
    brand.className='cw-topbar-brand';
    brand.href='/';
    brand.innerHTML='<img src="/logo.png" alt="" width="26" height="26"><span>JVDesignStudio</span>';
    var chip=document.createElement('span');
    chip.className='cw-topbar-char';
    chip.innerHTML='<img src="/assets/mascots/lumo-badge.webp" alt="" width="20" height="20">Build it with Lumo';
    var back=document.createElement('a');
    back.className='cw-topbar-back';
    back.href='/workshop';
    back.textContent='\u2190 All workshops';
    var prog=document.createElement('a');
    prog.className='cw-topbar-prog';
    prog.href='/workshops/my-progress.html';
    prog.textContent='My progress';
    bar.appendChild(brand); bar.appendChild(chip); bar.appendChild(prog); bar.appendChild(back);
    // Keep "Skip to main content" first in the tab order: drop the bar in after
    // it instead of becoming the very first focusable thing on the page.
    var skip = document.querySelector('.skip-link');
    if (skip && skip.parentNode) skip.parentNode.insertBefore(bar, skip.nextSibling);
    else document.body.insertBefore(bar, document.body.firstChild);
  }catch(e){}
})();

/* A3202: install-engine canvases are simulations, not the real engine. Say so
   plainly and point at the real steps instead of implying the learner's engine
   code runs here. Browser-native engines (JS/Python/Scratch/Roblox) are exempt. */
(function(){
  try{
    if(document.querySelector('.cw-sim-notice')) return;
    var cfgSteps = (window.CW_CONFIG && window.CW_CONFIG.steps) || [];
    var name = '';
    for (var i = 0; i < cfgSteps.length; i++) {
      if (cfgSteps[i].engine && cfgSteps[i].engine.name) { name = cfgSteps[i].engine.name; break; }
    }
    if (!name || /javascript|python|scratch|roblox|browser|html|canvas/i.test(name)) return;
    var here = (location.pathname.split('/').pop() || '').toLowerCase();
    var guide = (window.CANVAS_GUIDE_MAP || {})[here];
    var box = document.createElement('div');
    box.className = 'cw-sim-notice';
    box.setAttribute('role', 'note');
    box.style.cssText = 'max-width:820px;margin:0 auto 14px;padding:10px 14px;border-radius:10px;'
      + 'background:var(--gold-lt,#faf1e0);border:1.5px solid var(--gold,#c98a2e);'
      + 'color:var(--charcoal,#1a1208);font-size:.88rem;line-height:1.5';
    box.innerHTML = '<strong>Simulation preview.</strong> This canvas is a simplified preview, not '
      + name + '. Build the real project in ' + name + ' by following the workshop steps.'
      + (guide ? ' <a href="/workshops/' + guide + '">Open the full workshop</a>.' : ' <a href="/workshop">Browse the workshops</a>.');
    var host = document.querySelector('.cw-header') || document.querySelector('.cw-layout') || document.getElementById('stepsPanel');
    if (host && host.parentNode) host.parentNode.insertBefore(box, host);
    // Link the generated finished build when one exists for this canvas or its
    // workshop (demos are named <canvas>.html or <workshop>.html under /workshops/demos/).
    (function(){
      var cands = [];
      if (here) cands.push(here);
      if (guide && guide !== here) cands.push(guide);
      function next(){
        if (!cands.length) return;
        var url = '/workshops/demos/' + cands.shift();
        fetch(url, { method: 'HEAD' }).then(function(r){
          if (r && r.ok) {
            var a = document.createElement('a');
            a.href = url;
            a.textContent = ' Play the finished build \u2192';
            a.style.fontWeight = '700';
            box.appendChild(a);
          } else { next(); }
        }).catch(next);
      }
      next();
    })();
  }catch(e){}
})();

/* A1365:canvas-next: export hand-off to the engine guide and the next project */
(function(){
  try{
    if(!window.CANVAS_GUIDE_MAP) return;
    var here=(location.pathname.split('/').pop()||'').toLowerCase();
    var guide=CANVAS_GUIDE_MAP[here];
    var next=(window.CANVAS_NEXT_MAP||{})[here];
    var studio=(window.CANVAS_STUDIO_MAP||{})[here];
    if(!guide && !next && !studio) return;
    var panel=document.querySelector('.cw-canvas-panel');
    if(!panel) return;
    var tagEl=document.querySelector('.cw-lang-tag');
    var engineName=tagEl?((tagEl.textContent||'').replace(/[^A-Za-z0-9+#]/g,'').trim()||'your engine'):'your engine';
    var box=document.createElement('div');
    box.className='cw-next';
    var html='<p class="cw-next-head">Kept your work? Keep going</p>';
    var isGodot=/godot/i.test(engineName);
    if(studio && !isGodot) html+='<a class="cw-next-btn cw-next-btn--studio" href="/workshops/'+studio.href+'">Open the full '+studio.label+' \u2192</a>';
    if(isGodot) html+='<a class="cw-next-btn cw-next-btn--main" href="/workshops/godot-lab/index.html">Open the Godot Lab \u2192</a>';
    if(guide) html+='<a class="cw-next-btn cw-next-btn--main" href="/workshops/'+guide+'">Keep building in '+engineName+' \u2192</a>';
    if(next) html+='<a class="cw-next-btn" href="/workshops/'+next.href+'">What to add next: '+next.label+' \u2192</a>';
    html+='<p class="cw-next-challenge"><strong>Rainy day challenge:</strong> change one thing in your game, press Check, and show someone.</p>';
    html+='<a class="cw-next-btn" href="/workshop">Browse all workshops</a>';
    box.innerHTML=html;
    panel.appendChild(box);
  }catch(e){}
})();

/* A1383:canvas-project-export - give every text engine a real project export so
   the learner owns their code in the engine's language, plus the passport and a
   CONTINUE.md. Pages that already ship their own export (C++) are left alone. */
(function(){
  try{
    if(!window.CW || typeof window.CW.getPassport!=='function') return;
    var panel=document.querySelector('.cw-canvas-panel');
    if(!panel) return;
    if(typeof window.PC_projectFiles==='function') return;
    if(panel.querySelector('.cw-project-dl')) return;

    var CRC=(function(){var t=[],n,k,c;for(n=0;n<256;n++){c=n;for(k=0;k<8;k++){c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);}t[n]=c>>>0;}return t;})();
    function crc32(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++){c=CRC[(c^b[i])&0xFF]^(c>>>8);}return (c^0xFFFFFFFF)>>>0;}
    function u16(v){return [v&0xFF,(v>>8)&0xFF];}
    function u32(v){return [v&0xFF,(v>>8)&0xFF,(v>>16)&0xFF,(v>>>24)&0xFF];}
    function zip(files){
      var enc=new TextEncoder(),chunks=[],central=[],off=0;
      files.forEach(function(f){
        var nb=enc.encode(f.name),data=f.data,crc=crc32(data);
        var loc=[].concat(u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(nb.length),u16(0));
        var h=new Uint8Array(loc.length+nb.length);h.set(loc,0);h.set(nb,loc.length);chunks.push(h);chunks.push(data);
        var cd=[].concat(u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(nb.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off));
        var cdh=new Uint8Array(cd.length+nb.length);cdh.set(cd,0);cdh.set(nb,cd.length);central.push(cdh);off+=h.length+data.length;
      });
      var cdSize=central.reduce(function(s,c){return s+c.length;},0);
      var eocd=new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(cdSize),u32(off),u16(0)));
      var total=chunks.reduce(function(s,c){return s+c.length;},0)+cdSize+eocd.length,out=new Uint8Array(total),p=0;
      chunks.forEach(function(c){out.set(c,p);p+=c.length;});
      central.forEach(function(c){out.set(c,p);p+=c.length;});
      out.set(eocd,p);return out;
    }
    function extFor(engine){
      var e=(engine||'').toLowerCase();
      if(e.indexOf('c++')>=0||e.indexOf('cpp')>=0)return 'cpp';
      if(e.indexOf('python')>=0)return 'py';
      if(e.indexOf('javascript')>=0||e.indexOf('js')>=0)return 'js';
      if(e.indexOf('gdscript')>=0||e.indexOf('godot')>=0)return 'gd';
      if(e.indexOf('gml')>=0||e.indexOf('gamemaker')>=0)return 'gml';
      if(e.indexOf('lua')>=0||e.indexOf('defold')>=0||e.indexOf('pico')>=0||e.indexOf('mugen')>=0||e.indexOf('roblox')>=0)return 'lua';
      return 'txt';
    }
    function commentFor(ext){return (ext==='py'||ext==='gd')?'#':(ext==='lua'?'--':'//');}
    function continueDoc(p,guide){
      var out='# Keep building: '+(p.title||'your project')+'\n\nYou made this in the browser. Continue where you left off:\n';
      if(p.next)out+='  Next project: https://jvdesignstudio.co.uk/workshops/'+p.next+'\n';
      if(guide)out+='  Step-by-step guide: https://jvdesignstudio.co.uk/workshops/'+guide+'\n';
      out+='\njvds.project.json carries your work. Open a JVDesignStudio build canvas and press\n"Bring my code forward" to pick it up again.\n';
      return out;
    }
    function readmeDoc(p,ext,guide){
      var out='# '+(p.title||'My project')+'\n\nYou built this in the JVDesignStudio browser build canvas.\n\n' +
        '## What is here\n' +
        '- game.html - your game, ready to play now (open it in any browser)\n' +
        '- main.'+ext+' - your lesson code, step by step\n' +
        '- jvds.project.json - your project passport\n' +
        '- CONTINUE.md - where to go next\n';
      if(ext==='py') out+='- requirements.txt - the Python library you need (pygame)\n';
      out+='\n## Play it now\nOpen game.html in a browser. That is your finished game.\n';
      if(ext==='py') out+='\n## Run it in Python\n1. Install Python 3.\n2. pip install -r requirements.txt\n' +
        '3. main.py holds your lesson code. When it holds the full program (the step-by-step guide shows it), run: python main.py\n';
      out+='\n## Keep building\n' +
        (guide?('Guide: https://jvdesignstudio.co.uk/workshops/'+guide+'\n'):'') +
        (p.next?('Next project: https://jvdesignstudio.co.uk/workshops/'+p.next+'\n'):'') +
        '\nYour code travels in jvds.project.json. On any build canvas press "Bring my code forward".\n';
      return out;
    }
    function projectFiles(){
      var p=window.CW.getPassport()||{},ext=extFor(p.engine),cmt=commentFor(ext);
      var slug=(p.series||'my-project');
      var lines=[cmt+' '+(p.title||'My project')+' - made in the JVDesignStudio build canvas.',
        cmt+' Engine: '+(p.engine||'browser')+' | Lesson '+(p.lesson||1),
        cmt+' Your work travels in jvds.project.json. See CONTINUE.md.',''];
      (p.steps||[]).forEach(function(s){
        lines.push(cmt+' --- Step '+s.num+': '+s.title+' ---');
        lines.push((p.code&&p.code[s.num])||'');
        lines.push('');
      });
      var page=(location.pathname.split('/').pop()||'').toLowerCase();
      var guide=(window.CANVAS_GUIDE_MAP||{})[page];
      var out=[
        {name:slug+'/game.html', text:(window.CW.gameHtml ? window.CW.gameHtml() : '')},
        {name:slug+'/main.'+ext, text:lines.join('\n')},
        {name:slug+'/jvds.project.json', text:JSON.stringify(p,null,2)+'\n'},
        {name:slug+'/CONTINUE.md', text:continueDoc(p,guide)},
        {name:slug+'/README.md', text:readmeDoc(p,ext,guide)}
      ];
      if(ext==='py') out.push({name:slug+'/requirements.txt', text:'pygame>=2.5\n'});
      return out;
    }
    function download(){
      try{
        var enc=new TextEncoder();
        var files=projectFiles().map(function(f){return {name:f.name,data:enc.encode(f.text)};});
        var blob=new Blob([zip(files)],{type:'application/zip'});
        var a=document.createElement('a');a.href=URL.createObjectURL(blob);
        a.download='my-'+(window.CW.getPassport().series||'project')+'.zip';
        document.body.appendChild(a);a.click();a.remove();
        try { window.dispatchEvent(new CustomEvent('jvds:standalone-exported', { detail: { trigger: 'project-zip' } })); } catch (e) {}
        setTimeout(function(){URL.revokeObjectURL(a.href);},1500);
      }catch(e){}
    }
    window.CW.projectFiles=projectFiles;
    window.CW.downloadProject=download;
    var btn=document.createElement('button');
    btn.type='button';btn.className='cw-btn-dl cw-project-dl';
    btn.textContent='Download my project (.zip)';btn.onclick=download;
    var codeBtn=document.createElement('button');
    codeBtn.type='button';codeBtn.className='cw-btn-dl cw-project-code';
    codeBtn.textContent='Copy my project code';
    codeBtn.onclick=function(){
      try{
        var code=window.CW.projectCode();
        if(!code) return;
        if(navigator.clipboard&&navigator.clipboard.writeText){
          navigator.clipboard.writeText(code).then(function(){codeBtn.textContent='Copied!';setTimeout(function(){codeBtn.textContent='Copy my project code';},1500);},
            function(){prompt('Copy your project code:',code);});
        } else { prompt('Copy your project code:',code); }
      }catch(e){ try{ prompt('Copy your project code:',window.CW.projectCode()); }catch(e2){} }
    };
    var dls=panel.querySelectorAll('.cw-btn-dl');
    if(dls.length){ dls[dls.length-1].insertAdjacentElement('afterend',btn); btn.insertAdjacentElement('afterend',codeBtn); }
    else { panel.appendChild(btn); panel.appendChild(codeBtn); }
  }catch(e){}
})();

/* A1386:canvas-project-import - open an exported project (jvds.project.json or
   the exported .zip) on any canvas, so a learner's work survives a different
   device or a wiped school PC. This is the hook the paid "Finish it" packs use. */
(function(){
  try{
    if(!window.CW || typeof window.CW.importPassport!=='function') return;
    var panel=document.querySelector('.cw-canvas-panel');
    if(!panel || panel.querySelector('.cw-import-btn')) return;
    var input=document.createElement('input');
    input.type='file';input.accept='.json,.zip,application/json,application/zip';
    input.className='cw-import-input';input.style.display='none';
    var btn=document.createElement('button');
    btn.type='button';btn.className='cw-btn-dl cw-import-btn';btn.textContent='Open a saved project';
    var note=document.createElement('p');note.className='cw-import-note';note.setAttribute('role','status');
    // Our exports are STORE zips; read the jvds.project.json entry directly.
    function zipPassport(bytes){
      var dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),i=0,n=bytes.length;
      while(i+30<=n){
        if(dv.getUint32(i,true)!==0x04034b50) break;
        var method=dv.getUint16(i+8,true),comp=dv.getUint32(i+18,true),nameLen=dv.getUint16(i+26,true),extraLen=dv.getUint16(i+28,true);
        var ns=i+30,name=new TextDecoder().decode(bytes.subarray(ns,ns+nameLen)),ds=ns+nameLen+extraLen;
        if(method!==0) return null;
        if(/jvds\.project\.json$/i.test(name)) return new TextDecoder().decode(bytes.subarray(ds,ds+comp));
        i=ds+comp;
      }
      return null;
    }
    function readPassportText(name,bytes){
      if(/\.json$/i.test(name)) return new TextDecoder().decode(bytes);
      if(/\.zip$/i.test(name)) return zipPassport(bytes);
      return null;
    }
    function handleFile(file){
      if(!file) return;
      var reader=new FileReader();
      reader.onload=function(){
        try{
          var txt=readPassportText(file.name,new Uint8Array(reader.result));
          if(!txt) throw new Error('no passport');
          var p=JSON.parse(txt);
          if(!p||p.format!=='jvds.project') throw new Error('not a JVDS project');
          var n=window.CW.importPassport(p);
          note.textContent=n ? ('Opened '+(p.title||'your project')+'. Brought '+n+' step'+(n===1?'':'s')+' forward. Check each one and press Apply.') : 'Opened the project, but nothing matched this canvas closely enough to fill in.';
        }catch(e){ note.textContent='That file is not a JVDS project. Use the .zip or jvds.project.json you exported.'; }
      };
      reader.readAsArrayBuffer(file);
    }
    input.onchange=function(){ handleFile(input.files&&input.files[0]); input.value=''; };
    btn.onclick=function(){ input.click(); };
    var pasteBtn=document.createElement('button');
    pasteBtn.type='button';pasteBtn.className='cw-btn-dl cw-import-code';pasteBtn.textContent='Paste a project code';
    pasteBtn.onclick=function(){
      var code=prompt('Paste your project code:');
      if(!code) return;
      var n=window.CW.importCode(code);
      note.textContent = n>0 ? ('Opened your project. Brought '+n+' step'+(n===1?'':'s')+' forward. Check each one and press Apply.')
        : (n===0 ? 'Opened the project, but nothing matched this canvas closely enough to fill in.' : 'That is not a JVDS project code.');
    };
    var dls=panel.querySelectorAll('.cw-btn-dl');
    if(dls.length){ dls[dls.length-1].insertAdjacentElement('afterend',btn); btn.insertAdjacentElement('afterend',pasteBtn); }
    else { panel.appendChild(btn); panel.appendChild(pasteBtn); }
    pasteBtn.insertAdjacentElement('afterend',note);
    panel.appendChild(input);
    panel.addEventListener('dragover',function(e){e.preventDefault();panel.classList.add('cw-drop');});
    panel.addEventListener('dragleave',function(){panel.classList.remove('cw-drop');});
    panel.addEventListener('drop',function(e){e.preventDefault();panel.classList.remove('cw-drop');handleFile(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0]);});
    window.CW.openProject=handleFile;
  }catch(e){}
})();

/* A2956: one Share-it sheet for every canvas build-along.
   The old finish share only sent someone the workshop link. This saves a
   branded card of the game the learner actually made, plus the game file, the
   project code and the invite link. Everything runs locally, so it still works
   on a locked-down school device with no account. */
(function () {
  try {
    if (window.__cwShareReady) return;
    window.__cwShareReady = true;
    var panel = document.querySelector('.cw-canvas-panel');
    if (!panel) return;

    var layer = null, sheet = null, statusEl = null, lastFocus = null;

    function workshopTitle() {
      var t = (document.title || '').split('|')[0].trim();
      return t || 'My workshop game';
    }
    function workshopSlug() {
      return (location.pathname.split('/').pop() || 'workshop').replace(/\.html?$/i, '') || 'workshop';
    }
    function doneCount() { try { return window.CW.shareInfo().done; } catch (e) { return 0; } }
    function totalSteps() { try { return window.CW.shareInfo().total; } catch (e) { return 0; } }
    function setStatus(msg) { if (statusEl) statusEl.textContent = msg || ''; }

    function loadImage(src) {
      return new Promise(function (resolve) {
        if (!src) { resolve(null); return; }
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = src;
      });
    }
    function imageHasPixels(img) {
      try {
        var t = document.createElement('canvas');
        t.width = 40; t.height = 40;
        var tx = t.getContext('2d');
        tx.drawImage(img, 0, 0, 40, 40);
        var d = tx.getImageData(0, 0, 40, 40).data, n = 0;
        for (var i = 3; i < d.length; i += 4) { if (d[i] > 8) n++; }
        return n > 8;
      } catch (e) { return false; }
    }
    function wrapText(ctx, text, maxWidth) {
      var words = String(text || '').split(/\s+/), lines = [], line = '';
      for (var i = 0; i < words.length; i++) {
        var test = line ? line + ' ' + words[i] : words[i];
        if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = words[i]; }
        else { line = test; }
      }
      if (line) lines.push(line);
      return lines;
    }
    function roundRect(ctx, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
    function drawCover(ctx, img, x, y, w, h, r) {
      var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      if (!iw || !ih) return;
      ctx.save();
      roundRect(ctx, x, y, w, h, r);
      ctx.clip();
      var scale = Math.max(w / iw, h / ih);
      var sw = w / scale, sh = h / scale;
      ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
      ctx.restore();
    }

    function buildCard(shot, mascot) {
      var W = 1200, H = 630;
      var c = document.createElement('canvas');
      c.width = W; c.height = H;
      var x = c.getContext('2d');
      var bg = x.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#1e1c18');
      bg.addColorStop(1, '#312a20');
      x.fillStyle = bg;
      x.fillRect(0, 0, W, H);
      x.globalAlpha = 0.16;
      x.fillStyle = '#70A3A7';
      x.beginPath(); x.arc(90, 60, 190, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#c98a2e';
      x.beginPath(); x.arc(1130, 600, 230, 0, Math.PI * 2); x.fill();
      x.globalAlpha = 1;

      x.fillStyle = '#9CCFD2';
      x.font = '800 18px Inter, system-ui, sans-serif';
      x.fillText('JVDesignStudio', 64, 92);

      var title = workshopTitle();
      var size = 54;
      x.font = '700 ' + size + 'px Fredoka, Inter, system-ui, sans-serif';
      var lines = wrapText(x, title, 548);
      while (lines.length > 3 && size > 32) {
        size -= 4;
        x.font = '700 ' + size + 'px Fredoka, Inter, system-ui, sans-serif';
        lines = wrapText(x, title, 548);
      }
      var y = 154;
      x.fillStyle = '#f5efe0';
      lines.forEach(function (line) {
        x.fillText(line, 64, y);
        y += Math.round(size * 1.14);
      });
      y += 4;
      x.fillStyle = 'rgba(245,239,224,.82)';
      x.font = '400 22px Inter, system-ui, sans-serif';
      x.fillText('I built this in the browser.', 64, y);
      y += 30;

      var done = doneCount(), total = totalSteps();
      var pill = total ? ('Step ' + done + ' of ' + total + ' done') : 'Built in the browser';
      x.font = '700 18px Inter, system-ui, sans-serif';
      var pillW = x.measureText(pill).width + 36;
      x.fillStyle = 'rgba(112,163,167,.18)';
      roundRect(x, 64, y, pillW, 42, 21); x.fill();
      x.strokeStyle = 'rgba(112,163,167,.6)';
      x.lineWidth = 2;
      roundRect(x, 64, y, pillW, 42, 21); x.stroke();
      x.fillStyle = '#9CCFD2';
      x.fillText(pill, 82, y + 27);

      var px = 652, py = 96, pw = 484, ph = 438;
      if (shot) {
        drawCover(x, shot, px, py, pw, ph, 20);
      } else {
        x.save();
        roundRect(x, px, py, pw, ph, 20); x.clip();
        var pg = x.createLinearGradient(px, py, px + pw, py + ph);
        pg.addColorStop(0, '#1b2540');
        pg.addColorStop(1, '#2a1f3a');
        x.fillStyle = pg;
        x.fillRect(px, py, pw, ph);
        x.strokeStyle = 'rgba(255,255,255,.08)';
        x.lineWidth = 1;
        var gx, gy;
        for (gx = px; gx < px + pw; gx += 32) { x.beginPath(); x.moveTo(gx, py); x.lineTo(gx, py + ph); x.stroke(); }
        for (gy = py; gy < py + ph; gy += 32) { x.beginPath(); x.moveTo(px, gy); x.lineTo(px + pw, gy); x.stroke(); }
        x.restore();
        if (mascot) x.drawImage(mascot, px + pw / 2 - 56, py + ph / 2 - 92, 112, 112);
        x.fillStyle = '#f5efe0';
        x.font = '700 20px Inter, system-ui, sans-serif';
        x.textAlign = 'center';
        x.fillText('Your game runs here', px + pw / 2, py + ph / 2 + 56);
        x.textAlign = 'left';
      }
      x.strokeStyle = 'rgba(240,234,214,.22)';
      x.lineWidth = 3;
      roundRect(x, px, py, pw, ph, 20); x.stroke();

      if (mascot) {
        x.save();
        x.beginPath(); x.arc(96, H - 96, 32, 0, Math.PI * 2); x.clip();
        x.drawImage(mascot, 64, H - 128, 64, 64);
        x.restore();
      } else {
        x.fillStyle = '#70A3A7';
        x.beginPath(); x.arc(96, H - 96, 32, 0, Math.PI * 2); x.fill();
      }
      x.fillStyle = '#f5efe0';
      x.font = '700 20px Inter, system-ui, sans-serif';
      x.fillText('Made in the browser with Lumo', 144, H - 104);
      x.fillStyle = 'rgba(245,239,224,.66)';
      x.font = '600 18px Inter, system-ui, sans-serif';
      x.fillText('jvdesignstudio.co.uk', 144, H - 76);
      return c;
    }

    function shareCardDataUrl() {
      return window.CW.capturePreview(1600).then(function (cap) {
        var src = (cap && cap.ok && cap.data) ? cap.data : null;
        return loadImage(src).then(function (shot) {
          if (shot && !imageHasPixels(shot)) shot = null;
          return loadImage('/assets/mascots/lumo-badge.webp').then(function (mascot) {
            return buildCard(shot, mascot).toDataURL('image/png');
          });
        });
      });
    }

    function downloadShareCard() {
      setStatus('Making your card...');
      shareCardDataUrl().then(function (url) {
        var a = document.createElement('a');
        a.href = url;
        a.download = 'my-' + workshopSlug() + '-card.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        try { window.dispatchEvent(new CustomEvent('jvds:backpack-downloaded')); } catch (e) {}
        setStatus('Card saved. Send it to someone to show what you made.');
      }).catch(function () {
        setStatus('Could not make the card. You can still download the game.');
      });
    }

    function copyText(text, okMsg, emptyMsg) {
      if (!text) { setStatus(emptyMsg || 'Nothing to copy yet.'); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { setStatus(okMsg); }, function () { prompt('Copy this:', text); });
      } else { prompt('Copy this:', text); }
    }
    function copyProjectCode() {
      try {
        copyText(window.CW.projectCode(), 'Project code copied. Paste it on any build canvas to keep going.', 'Finish a step first, then copy your code.');
      } catch (e) { setStatus('Could not copy the code. Use Download my game instead.'); }
    }
    function shareWorkshopLink() {
      var url = location.origin + location.pathname;
      var title = workshopTitle();
      var text = 'I built ' + title + ' at JVDesignStudio. Try it free: ' + url;
      try { window.dispatchEvent(new CustomEvent('jvds:shared', { detail: { workshop: workshopSlug() } })); } catch (e) {}
      if (navigator.share) {
        try { navigator.share({ title: title, text: text, url: url }).catch(function () {}); return; } catch (e) {}
      }
      copyText(text, 'Link copied. Send it to someone.', 'Share this link: ' + url);
    }

    function ensureSheet() {
      if (layer) return;
      if (!document.getElementById('cw-share-style')) {
        var st = document.createElement('style');
        st.id = 'cw-share-style';
        st.textContent =
          '.cw-share-layer{position:fixed;inset:0;z-index:9600;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,10,18,.74)}' +
          '.cw-share-layer[hidden]{display:none}' +
          '.cw-share-sheet{position:relative;width:min(520px,100%);max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;background:#28241e;color:#f5efe0;border:1.5px solid rgba(240,234,214,.18);border-radius:16px;padding:24px 24px 20px;box-shadow:0 24px 70px rgba(0,0,0,.55);font-family:Inter,system-ui,sans-serif}' +
          '.cw-share-sheet h2{font-family:Fredoka,Inter,sans-serif;font-size:1.5rem;line-height:1.2;margin:0 0 6px;color:#f5efe0}' +
          '.cw-share-kicker{margin:0 0 4px;font-size:.72rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#9CCFD2}' +
          '.cw-share-intro{margin:0 0 16px;font-size:.9rem;line-height:1.5;color:rgba(245,239,224,.8)}' +
          '.cw-share-actions{display:grid;gap:10px}' +
          '.cw-share-do,.cw-share-studio{display:block;width:100%;box-sizing:border-box;text-align:center;text-decoration:none;font:700 .92rem Inter,system-ui,sans-serif;padding:12px 16px;border-radius:10px;cursor:pointer}' +
          '.cw-share-do{border:1.5px solid rgba(240,234,214,.22);background:rgba(255,255,255,.06);color:#f5efe0}' +
          '.cw-share-do:hover,.cw-share-do:focus-visible{border-color:#70A3A7;outline:none}' +
          '.cw-share-do--card{background:#4e7d80;border-color:#4e7d80;color:#fff}' +
          '.cw-share-do--card:hover,.cw-share-do--card:focus-visible{background:#3d6366;border-color:#3d6366}' +
          '.cw-share-studio{border:1.5px solid rgba(112,163,167,.5);color:#9CCFD2;background:transparent}' +
          '.cw-share-studio:hover,.cw-share-studio:focus-visible{border-color:#9CCFD2;outline:none}' +
          '.cw-share-close{position:absolute;top:10px;right:10px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(240,234,214,.2);background:rgba(255,255,255,.06);color:#f5efe0;font-size:1.15rem;line-height:1;cursor:pointer}' +
          '.cw-share-close:hover,.cw-share-close:focus-visible{border-color:#9CCFD2;outline:none}' +
          '.cw-share-status{margin:14px 0 0;font-size:.8rem;line-height:1.45;color:#9CCFD2;min-height:1.2em}' +
          '.cw-share-open{background:#4e7d80!important;border-color:#4e7d80!important;color:#fff!important}' +
          '@media (max-width:480px){.cw-share-sheet{padding:18px 16px 16px}.cw-share-sheet h2{font-size:1.25rem}.cw-share-do,.cw-share-studio{font-size:.88rem;padding:11px 14px}}';
        document.head.appendChild(st);
      }
      layer = document.createElement('div');
      layer.className = 'cw-share-layer';
      layer.hidden = true;
      layer.innerHTML =
        '<div class="cw-share-sheet" role="dialog" aria-modal="true" aria-labelledby="cw-share-title">' +
          '<button type="button" class="cw-share-close" aria-label="Close share options">&times;</button>' +
          '<p class="cw-share-kicker">Stardust says</p>' +
          '<h2 id="cw-share-title">Show what you made</h2>' +
          '<p class="cw-share-intro">Save a card of your game, download it, or send a friend the workshop.</p>' +
          '<div class="cw-share-actions">' +
            '<button type="button" class="cw-share-do cw-share-do--card" data-cw-share="card">Save my share card</button>' +
            '<button type="button" class="cw-share-do" data-cw-share="game">Download my game</button>' +
            '<button type="button" class="cw-share-do" data-cw-share="code">Copy my project code</button>' +
            '<button type="button" class="cw-share-do" data-cw-share="link">Share the workshop link</button>' +
            '<a class="cw-share-studio" href="/me.html">Open My Studio</a>' +
          '</div>' +
          '<p class="cw-share-status" role="status" aria-live="polite"></p>' +
        '</div>';
      document.body.appendChild(layer);
      sheet = layer.querySelector('.cw-share-sheet');
      statusEl = layer.querySelector('.cw-share-status');

      layer.addEventListener('click', function (e) {
        if (e.target === layer || (e.target.closest && e.target.closest('.cw-share-close'))) { closeSheet(); return; }
        var btn = e.target.closest ? e.target.closest('[data-cw-share]') : null;
        if (!btn) return;
        var action = btn.getAttribute('data-cw-share');
        if (action === 'card') { downloadShareCard(); }
        else if (action === 'game') {
          try { window.CW.downloadGame(); } catch (err) {}
          setStatus('Game downloaded. Open it in any browser.');
        }
        else if (action === 'code') { copyProjectCode(); }
        else if (action === 'link') { shareWorkshopLink(); }
      });
      layer.addEventListener('keydown', trapFocus);
    }

    function trapFocus(e) {
      if (e.key !== 'Tab' || !sheet) return;
      var f = sheet.querySelectorAll('button, a[href]');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); closeSheet(); } }
    function openSheet() {
      ensureSheet();
      lastFocus = document.activeElement;
      setStatus('');
      layer.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      document.addEventListener('keydown', onKey);
      var first = layer.querySelector('.cw-share-do--card') || layer.querySelector('button');
      if (first) { try { first.focus(); } catch (e) {} }
    }
    function closeSheet() {
      if (!layer) return;
      layer.hidden = true;
      document.documentElement.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    }

    var openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'cw-btn-dl cw-share-open';
    openBtn.textContent = 'Share it';
    openBtn.addEventListener('click', openSheet);
    var hint = panel.querySelector('.cw-canvas-hint');
    if (hint && hint.parentNode === panel) { hint.insertAdjacentElement('afterend', openBtn); }
    else {
      var firstDl = panel.querySelector('.cw-btn-dl');
      if (firstDl) { firstDl.insertAdjacentElement('beforebegin', openBtn); }
      else { panel.appendChild(openBtn); }
    }

    window.CW.shareCardDataUrl = shareCardDataUrl;
    window.CW.openShare = openSheet;
  } catch (e) {}
})();

/* A2194: canvas pages do not load tool-kit.js, so load the shared workshop path block here too. */
(function () {
  if (!/^\/workshops\/[^/]+\.html$/.test(location.pathname)) return;
  if (document.querySelector('script[src*="workshop-path"]')) return;
  function add(src) {
    var s = document.createElement('script');
    s.src = src;
    s.defer = true;
    document.head.appendChild(s);
  }
  add('/assets/js/workshop-path-data.js');
  add('/assets/js/workshop-path.js');
})();
