#!/usr/bin/env node
/**
 * build-workshop-demos.js (A3101)
 *
 * Turns each canvas build-along's final step solution into a real, playable
 * demo page in workshops/demos/<id>.html. Every demo gets the full shell:
 * engine-coloured gradient, loading overlay, hint, fullscreen, touch pad,
 * score pop, confetti, high-score badge, and a code-reveal panel.
 *
 * A monitoring snippet is injected into each game script to automatically
 * fire score pop, confetti and NEW BEST based on common variable patterns.
 *
 * Run: node scripts/build-workshop-demos.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const WORKSHOPS = path.join(ROOT, 'content', 'workshops.json');
const INLINE = path.join(ROOT, 'assets', 'js', 'inline');
const OUT = path.join(ROOT, 'workshops', 'demos');
const CHECK = process.argv.includes('--check');

const SHELL_CSS = fs.readFileSync(path.join(OUT, 'demo-shell.css'), 'utf8');
const SHELL_JS = fs.readFileSync(path.join(OUT, 'demo-shell.js'), 'utf8');

/* ---- Engine ID normalisation ---- */
const ENGINE_MAP = {
  'scratch': 'scratch', 'python': 'python', 'javascript': 'javascript',
  'js': 'javascript', 'gdevelop': 'gdevelop', 'godot': 'godot',
  'c++': 'cpp', 'cpp': 'cpp', 'java': 'java', 'defold': 'defold',
  'gml/gamemaker': 'gml', 'gml': 'gml', 'gamemaker': 'gml',
  'pico-8': 'pico8', 'pico8': 'pico8', 'roblox': 'roblox',
  'unity': 'unity', 'unreal': 'unreal', 'mugen': 'mugen'
};

function engineKey(kit) {
  if (kit.engine) {
    const k = ENGINE_MAP[kit.engine.toLowerCase()];
    if (k) return k;
  }
  if (/^scratch-|^my-first-scratch/.test(kit.id)) return 'scratch';
  if (/^python-|^my-first-python/.test(kit.id)) return 'python';
  if (/^js-|^my-first-browser/.test(kit.id)) return 'javascript';
  if (/^gdevelop-|^my-first-gdevelop/.test(kit.id)) return 'gdevelop';
  if (/^godot-|^my-first-godot/.test(kit.id)) return 'godot';
  if (/^cpp-|^my-first-cpp/.test(kit.id)) return 'cpp';
  if (/^java-/.test(kit.id)) return 'java';
  if (/^defold-|^my-first-defold/.test(kit.id)) return 'defold';
  if (/^gml-/.test(kit.id)) return 'gml';
  if (/^pico8-|^my-first-pico8/.test(kit.id)) return 'pico8';
  if (/^roblox-/.test(kit.id)) return 'roblox';
  return '';
}

/* ---- Code-reveal button label per engine ---- */
const CODE_LABEL = {
  scratch: 'See the blocks', python: 'See the code', javascript: 'See the code',
  gdevelop: 'See the events', godot: 'See the code', cpp: 'See the code',
  java: 'See the code', defold: 'See the code', gml: 'See the code',
  pico8: 'See the code', roblox: 'See the script'
};

/* ---- Code-reveal intro per engine ---- */
const CODE_INTRO = {
  scratch: 'These are the Scratch blocks behind the game. Open <a href="/workshops/scratch-studio.html">Scratch Studio</a> to build your own version, or drag the same blocks on scratch.mit.edu.',
  python: 'This is the Python code behind the game. Follow the workshop to build it step by step.',
  javascript: 'This is the JavaScript code behind the game. Follow the workshop to build it step by step.',
  gdevelop: 'These are the GDevelop events behind the game. Follow the workshop to recreate them.',
  godot: 'This is the GDScript behind the game. Follow the workshop to build it step by step.',
  cpp: 'This is the C++ code behind the game. Follow the workshop to build it step by step.',
  java: 'This is the Java code behind the game. Follow the workshop to build it step by step.',
  defold: 'This is the Lua code behind the game. Follow the workshop to build it step by step.',
  gml: 'This is the GML code behind the game. Follow the workshop to build it step by step.',
  pico8: 'This is the PICO-8 code behind the game. Follow the workshop to build it step by step.',
  roblox: 'This is the Luau script behind the game. Follow the workshop to build it step by step.'
};

/* ---- Hint text per game genre ---- */
function hintText(kit, html) {
  if (/\bkey1\b/.test(html)) return 'Press 1, 2 or 3 to answer!';
  if (/\bspaceHeld\b/.test(html)) return 'Arrow keys to move, Space to jump!';
  if (/\b(leftHeld|rightHeld)\b/.test(html) && /\b(upHeld|downHeld)\b/.test(html)) return 'Use the arrow keys to move!';
  if (/\b(leftHeld|rightHeld)\b/.test(html)) return 'Use Left and Right arrow keys!';
  if (/mousedown|click/.test(html) && /flap|bird/i.test(html)) return 'Click or press Space to flap!';
  if (/mousedown|click/.test(html)) return 'Click to play!';
  return 'Use the arrow keys to play!';
}

/* ---- Monitoring snippet ----
   Injected into each game's last script tag (same scope as the game's let/var
   variables). Polls common variable names on each animation frame and calls
   the shell's _demoScorePop, _demoConfetti and _demoNewBest. */
const MONITOR_SNIPPET =
  ';(function(){' +
    'var _ps=-1,_po=false;' +
    'function _dm(){' +
      'var s=(typeof score!=="undefined"?score:(typeof points!=="undefined"?points:-1));' +
      'if(typeof s==="number"&&s>_ps&&_ps>=0&&window._demoScorePop)window._demoScorePop(s);' +
      'if(typeof s==="number")_ps=s;' +
      'var ov=' +
        '(typeof gameState!=="undefined"&&gameState==="over")||' +
        '(typeof dead!=="undefined"&&dead===true)||' +
        '(typeof gameOver!=="undefined"&&gameOver===true);' +
      'if(ov&&!_po){' +
        '_po=true;' +
        'if(window._demoConfetti)window._demoConfetti();' +
        'var hi=(typeof highScore!=="undefined"?highScore:(typeof best!=="undefined"?best:-1));' +
        'if(typeof hi==="number"&&hi>0&&hi===s&&window._demoNewBest)window._demoNewBest();' +
      '}' +
      'if(!ov&&_po){_po=false;_ps=-1;}' +
      'requestAnimationFrame(_dm);' +
    '}' +
    'requestAnimationFrame(_dm);' +
  '})()';

function configFiles(id) {
  let names = [];
  try { names = fs.readdirSync(INLINE); } catch { return []; }
  return names
    .filter((f) => f.startsWith('workshops-' + id + '-') && f.endsWith('.js'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function stubEl() {
  const el = {
    textContent: '', innerHTML: '', value: '', checked: false, style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    appendChild() {}, insertBefore() {}, removeChild() {}, remove() {},
    addEventListener() {}, removeEventListener() {},
    querySelector() { return stubEl(); }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; },
    focus() {}, click() {}, closest() { return null; },
    parentElement: null, children: [], firstChild: null, nextSibling: null,
    getContext() {
      return {
        fillRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {}, stroke() {},
        fillText() {}, measureText() { return { width: 0 }; }, setTransform() {}, translate() {},
        rotate() {}, save() {}, restore() {}, drawImage() {}, moveTo() {}, lineTo() {}, closePath() {}
      };
    }
  };
  return el;
}

function cwBlobWrap(CSS_GAME, CANVAS_TAG, presetup, blobSrc, afterBlob) {
  const blobLiteral = JSON.stringify(blobSrc).replace(/<\//g, '<\\/');
  const loader =
    'var _cb=new Blob([' + blobLiteral + '],{type:"text/javascript"});' +
    'var _cu=URL.createObjectURL(_cb);' +
    'var _cs=document.createElement("script");_cs.src=_cu;' +
    '_cs.onload=function(){URL.revokeObjectURL(_cu);(function(){' + afterBlob + '})();};' +
    '_cs.onerror=function(){URL.revokeObjectURL(_cu);(function(){' + afterBlob + '})();};' +
    'document.head.appendChild(_cs);';
  const html = '<!DOCTYPE html><html><head><meta charset="UTF-8">' + CSS_GAME +
    '</head><body>' + CANVAS_TAG + '<script>' + presetup + loader + '</script></body></html>';
  return { html: html, cwParts: { css: CSS_GAME, canvas: CANVAS_TAG, presetup: presetup, blobSrc: blobSrc, afterBlob: afterBlob } };
}

function sandboxFor() {
  const doc = {
    getElementById() { return stubEl(); },
    querySelector() { return stubEl(); },
    querySelectorAll() { return []; },
    addEventListener() {},
    createElement() { return stubEl(); },
    body: stubEl(),
    head: stubEl(),
    documentElement: stubEl()
  };
  doc.body.classList = { add() {}, remove() {}, toggle() {} };
  const sb = {
    window: {}, document: doc, console,
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    navigator: { userAgent: 'demo-build', maxTouchPoints: 0 },
    location: { href: 'https://jvdesignstudio.co.uk/', search: '' },
    requestAnimationFrame() {}, cancelAnimationFrame() {}, setTimeout() {}, clearTimeout() {},
    matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; },
    alert() {}, fetch() { return Promise.reject(new Error('offline build')); },
    URL: { createObjectURL() { return 'blob:demo'; }, revokeObjectURL() {} },
    Blob: function () {}, cwBlobWrap: cwBlobWrap
  };
  sb.window.document = doc;
  sb.window.location = sb.location;
  sb.window.matchMedia = sb.matchMedia;
  sb.window.requestAnimationFrame = sb.requestAnimationFrame;
  sb.window.cwBlobWrap = cwBlobWrap;
  vm.createContext(sb);
  return sb;
}

function inlineConfigScripts(html) {
  if (!html.includes('CW_CONFIG')) return [];
  return [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => m[1])
    .filter((s) => s.trim().length > 0);
}

function pageUrlFor(entry) {
  return entry.url || null;
}

function pageSources(kit) {
  const url = pageUrlFor(kit);
  if (!url) return { sources: [], html: '' };
  let html = '';
  try { html = fs.readFileSync(path.join(ROOT, url.replace(/^\//, '')), 'utf8'); } catch { return { sources: [], html: '' }; }
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/gi)]
    .map((m) => m[1])
    .filter((s) => /\/assets\/js\/inline\/workshops-[^/]+\.js/.test(s));
  const sources = [];
  for (const src of srcs) {
    try { sources.push(fs.readFileSync(path.join(ROOT, src.replace(/^\//, '')), 'utf8')); } catch { /* missing */ }
  }
  sources.push(...inlineConfigScripts(html));
  return { sources, html };
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function demoControls(html) {
  if (/\bkey1\b/.test(html)) {
    return [
      { code: 'Digit1', label: '1' },
      { code: 'Digit2', label: '2' },
      { code: 'Digit3', label: '3' }
    ];
  }
  if (!/\b(leftHeld|rightHeld|upHeld|downHeld|spaceHeld)\b/.test(html)) return [];
  var pads = [
    { code: 'ArrowLeft', label: 'Left' },
    { code: 'ArrowRight', label: 'Right' }
  ];
  if (/\bupHeld\b/.test(html) && !/\bspaceHeld\b/.test(html)) pads.splice(0, 0, { code: 'ArrowUp', label: 'Up' });
  if (/\bdownHeld\b/.test(html)) pads.push({ code: 'ArrowDown', label: 'Down' });
  if (/\bspaceHeld\b/.test(html)) pads.push({ code: 'Space', label: 'Jump' });
  return pads;
}

function blockPanel(steps) {
  return steps.map(function (step, i) {
    var open = i === steps.length - 1 ? ' open' : '';
    return '<details class="demo-block"' + open + '>' +
      '<summary>Step ' + step.num + ': ' + escapeHtml(step.title) + '</summary>' +
      '<pre><code>' + escapeHtml(step.solution || '') + '</code></pre>' +
      '</details>';
  }).join('');
}

/* ---- Fullscreen icon SVG ---- */
const FS_ICON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg>';

/* ---- Universal demo shell - wraps every engine ---- */
function demoShell(rawHtml, kit, cfg, step) {
  var eng = engineKey(kit);
  var canvas = (rawHtml.match(/<canvas\b[^>]*><\/canvas>/i) || [])[0];
  var scripts = [...rawHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter(Boolean);
  if (!canvas || !scripts.length) return null;

  // Inject monitoring snippet into the last script (same scope as game variables)
  scripts[scripts.length - 1] += MONITOR_SNIPPET;

  var controls = demoControls(rawHtml);
  var pad = controls.map(function (c) {
    return '<button type="button" class="demo-key" data-key="' + c.code + '">' + c.label + '</button>';
  }).join('');
  var padNote = controls.length && controls[0].code.indexOf('Digit') === 0
    ? 'Tap an answer or press 1, 2 or 3.'
    : 'Or use the arrow keys. Press R to restart.';
  var padHtml = pad
    ? '<div class="demo-pad" role="group" aria-label="On-screen controls">' + pad +
      '<p class="demo-pad-note">' + padNote + '</p></div>'
    : '';

  var tip = escapeHtml(step.goal || 'Play the finished build before you make it.');
  var title = escapeHtml(kit.title || 'Finished build');
  var blocks = blockPanel(cfg.steps || []);
  var codeLabel = CODE_LABEL[eng] || 'See the code';
  var codeIntro = CODE_INTRO[eng] || 'This is the code behind the game. Follow the workshop to build it step by step.';
  var hint = hintText(kit, rawHtml);

  var codeSection = blocks
    ? '<section class="demo-code" id="demoCode" hidden>' +
        '<h2>What makes it work</h2>' +
        '<p>' + codeIntro + '</p>' +
        blocks +
      '</section>'
    : '';

  var codeBtnHtml = blocks
    ? '<div class="demo-btn-row">' +
        '<button type="button" class="demo-code-btn" id="demoCodeBtn" aria-pressed="false" aria-controls="demoCode">' + escapeHtml(codeLabel) + '</button>' +
      '</div>'
    : '';

  return '<!DOCTYPE html><html lang="en" data-engine="' + eng + '"><head>' +
    '<meta charset="UTF-8">' +
    '<meta name="robots" content="noindex">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Finished build: ' + escapeHtml(kit.id) + '</title>' +
    '<style>' + SHELL_CSS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim() + '</style>' +
    '</head><body>' +
    '<main class="demo-shell">' +
      '<header class="demo-top"><div>' +
        '<a class="demo-back" href="/workshops/' + escapeHtml(kit.id) + '.html">&larr; Back to the workshop</a>' +
        '<p class="demo-kicker">Pip\'s finished build</p>' +
        '<h1>' + title + '</h1>' +
        '<p class="demo-tip">Try it: ' + tip + '</p>' +
      '</div>' +
      codeBtnHtml +
      '</header>' +
      '<div class="demo-stage">' +
        '<div class="demo-loading"><div class="demo-loading-spinner"></div><p class="demo-loading-text">Loading your game…</p></div>' +
        '<div class="demo-hint"><span class="demo-hint-text">' + escapeHtml(hint) + '</span></div>' +
        '<button type="button" class="demo-fs-corner" aria-label="Fullscreen" title="Fullscreen">' + FS_ICON + '</button>' +
        '<div class="demo-score-pop"></div>' +
        '<div class="demo-new-best">⭐ NEW BEST!</div>' +
        '<canvas class="demo-confetti"></canvas>' +
        canvas +
        padHtml +
      '</div>' +
      codeSection +
    '</main>' +
    scripts.map(function (s) { return '<script>' + s + '<\/script>'; }).join('') +
    '<script>' + SHELL_JS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s{2,}/g, ' ').trim() + '<\/script>' +
    '</body></html>';
}

function renderDemo(kit) {
  const id = kit.id;
  let sources = pageSources(kit).sources;
  if (!sources.length) sources = configFiles(id).map((f) => fs.readFileSync(path.join(INLINE, f), 'utf8'));
  if (!sources.length) return null;

  const sb = sandboxFor();
  for (const code of sources) {
    try { vm.runInContext(code, sb, { timeout: 2000 }); } catch { /* some page scripts need a real DOM */ }
  }
  const cfg = sb.window.CW_CONFIG;
  if (!cfg || !Array.isArray(cfg.steps) || !cfg.steps.length || !cfg.templates) return null;
  const step = cfg.steps[cfg.steps.length - 1];
  const tpl = cfg.templates[step.num];
  if (typeof tpl !== 'function') return null;
  const code = String(step.solution || '');
  if (!code || code.includes('???')) return null;
  let html = '';
  try { html = tpl(code); } catch { return null; }
  if (html && typeof html === 'object' && typeof html.html === 'string') html = html.html;
  if (typeof html !== 'string' || html.length < 200) return null;
  if (!/<canvas|<script|<iframe|<svg/i.test(html)) return null;
  return demoShell(html, kit, cfg, step);
}

function renderAll({ check = false } = {}) {
  const workshops = JSON.parse(fs.readFileSync(WORKSHOPS, 'utf8'));
  if (!check) fs.mkdirSync(OUT, { recursive: true });
  let written = 0, same = 0, generated = 0;
  const failed = [];
  for (const kit of workshops) {
    const html = renderDemo(kit);
    if (!html) continue;
    generated++;
    const file = path.join(OUT, kit.id + '.html');
    const have = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (have === html) { same++; continue; }
    if (check) { failed.push(kit.id); continue; }
    fs.writeFileSync(file, html);
    written++;
  }
  return { written, same, generated, failed };
}

function main() {
  const res = renderAll({ check: CHECK });
  if (CHECK) {
    if (res.failed.length) {
      console.log('  [FAIL] workshop demos drift for ' + res.failed.length + ' workshop(s): ' + res.failed.slice(0, 8).join(', '));
      process.exit(1);
    }
    console.log('  [PASS] workshop demos in sync (' + res.generated + ' playable)');
    return;
  }
  console.log('  [OK] workshop demos: ' + res.written + ' written, ' + res.same + ' already in sync');
}

if (require.main === module) main();
module.exports = { renderDemo, renderAll };
