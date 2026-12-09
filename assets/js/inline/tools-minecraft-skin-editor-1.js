/* tools/minecraft-skin-editor.html , Minecraft Skin Editor runtime.
   External script (no inline handlers, no inline <script>) so the page keeps a
   strict CSP. Paints the 64x64 skin texture, renders a 3D player preview with
   the vendored three.js (r160 global build), imports/exports PNG and saves to localStorage. */
(function () {
  'use strict';

  // 64 = Java's standard skin; 128 = Bedrock HD (picked on the Skin file card and
  // applied on reload, because the whole part layout is built for one size).
  var SKIN_HD = false;
  try { SKIN_HD = localStorage.getItem('jvds_minecraft_skin_hd') === '1'; } catch (e) {}
  var SIZE = SKIN_HD ? 128 : 64;
  var SCALE = 8; // internal pixels per skin pixel
  // Lite mode: skip the 3D player for slow or low-power school devices, and
  // paint on the flat skin only. Persisted so a returning learner keeps it.
  var LITE = false;
  try {
    var _litePref = localStorage.getItem('jvds_mc_lite');
    if (_litePref === null) {
      // First visit on a very low-memory device (often a cheap school
      // Chromebook): start in Lite mode so the editor stays usable.
      if (!navigator.webdriver && navigator.deviceMemory && navigator.deviceMemory <= 2) {
        LITE = true;
        localStorage.setItem('jvds_mc_lite', '1');
      }
    } else {
      LITE = _litePref === '1';
    }
  } catch (e) {}

  // ---- DOM ----------------------------------------------------------------
  var skinCanvas = document.getElementById('msSkin');
  var overlayCanvas = document.getElementById('msOverlay');
  var colorInput = document.getElementById('msColor');
  var colorVal = document.getElementById('msColorVal');
  var magnifier = document.getElementById('msMagnifier');
  var magCanvas = document.getElementById('msMagCanvas');
  var magCtx = magCanvas ? magCanvas.getContext('2d') : null;
  var toolGrid = document.getElementById('msToolGrid');
  var brushGrid = document.getElementById('msBrushGrid');
  var swatchWrap = document.getElementById('msSwatches');
  var templateGrid = document.getElementById('msTemplateGrid');
  var fileInput = document.getElementById('msFile');
  var toastEl = document.getElementById('msToast');
  var modal = document.getElementById('msModal');
  var toastTimer = null;

  if (!skinCanvas || !overlayCanvas) return;

  var skinCtx = skinCanvas.getContext('2d');
  var overlayCtx = overlayCanvas.getContext('2d');
  skinCanvas.width = skinCanvas.height = SIZE * SCALE;
  overlayCanvas.width = overlayCanvas.height = SIZE * SCALE;

  // offscreen 1:1 copy used for scaling to screen and for the 3D texture
  var off = document.createElement('canvas');
  off.width = off.height = SIZE;
  var offCtx = off.getContext('2d');

  // ---- pixel data ---------------------------------------------------------
  var data = new Uint8ClampedArray(SIZE * SIZE * 4); // RGBA, alpha 0 = clear
  var undoStack = [];
  var redoStack = [];
  var MAX_UNDO = 40;

  var state = {
    tool: 'pencil',
    brush: 1,
    color: '#3fa9d8',
    rgba: [63, 169, 216, 255],
    showGrid: true,
    showOverlay: true,
    autoRotate: true,
    symmetry: true,
    showLabels: false,
    walkAnim: false,
    mode: 'kid',
    stamp: null,
    sound: true,
    linesOn: true
  };
  var LS_KEY = 'jvds_minecraft_skin';
  var alexModel = false;
  var colorHistory = [];
  var MAX_HISTORY = 8;
  var partClipboard = null;
  // kid-mode (digital toy) state
  var _isolatedPart = null;
  var _isoVis = null;
  var _lastTap = { part: null, t: 0, x: 0, y: 0, painted: false };
  var _lastTouchTap = { part: null, t: 0, x: 0, y: 0, painted: false, undoLenBefore: 0 };
  var _raycaster3d = null, _mouse3d = null;
  var applyView = null;
  var _targetMesh = null, _hoverBox = null, _cursorTimer = null;
  var _ghostMat = null;
  var _emberImg = null;
  var paintMask = null; // 64x64 allow-map for colour-by-numbers starters
  var _audioCtx = null, _lastPop = 0;

  // ---- view pan / zoom (canvas viewport) -------------------------------------
  var viewScale = 1, viewPanX = 0, viewPanY = 0;
  var _vpPanning = false, _vpPanLast = { x: 0, y: 0 };
  var _pinchDist0 = null, _pinchScale0 = 1;

  // ---- 3D limb pivot refs (for walk animation) --------------------------------
  var _rArmPivot = null, _lArmPivot = null;
  var _rLegPivot = null, _lLegPivot = null;

  // ---- named skin gallery -----------------------------------------------------
  var SKIN_SLOTS = 8;
  var LS_SLOTS_KEY = 'jvds_mc_skins';
  var skinSlots = [];
  var skinModalOpen = false;

  // ---- zoom ---------------------------------------------------------------
  var ZOOM_STEPS = [4, 8, 16, 32];
  var zoomIdx = 1; // default 8x

  function effectiveScale() { return skinCanvas.width / SIZE; }

  function applyZoom() {
    var sc = ZOOM_STEPS[zoomIdx];
    skinCanvas.width  = skinCanvas.height  = SIZE * sc;
    overlayCanvas.width = overlayCanvas.height = SIZE * sc;
    gridCache.width = gridCache.height = 0; // invalidate
    var el = document.getElementById('msZoomVal');
    if (el) el.textContent = sc + 'x';
    buildGridCache(); repaintPixels(); renderOverlay();
    try { localStorage.setItem(LS_KEY + '_zoom', zoomIdx); } catch (e) {}
  }
  function zoomIn()  { if (zoomIdx < ZOOM_STEPS.length - 1) { zoomIdx++; applyZoom(); } }
  function zoomOut() { if (zoomIdx > 0)                     { zoomIdx--; applyZoom(); } }
  function loadZoom() {
    try {
      var z = localStorage.getItem(LS_KEY + '_zoom');
      if (z !== null) zoomIdx = Math.min(Math.max(+z | 0, 0), ZOOM_STEPS.length - 1);
    } catch (e) {}
  }

  function idx(x, y) { return (y * SIZE + x) * 4; }

  function setPixel(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    var i = idx(x, y);
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
  }

  function getPixel(x, y) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return [0, 0, 0, 0];
    var i = idx(x, y);
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  }

  function snapshot() { return new Uint8ClampedArray(data); }
  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack.length = 0;
    updateUndoButtons();
  }
  function undo() {
    if (!undoStack.length) { toast('Nothing to undo'); return; }
    redoStack.push(snapshot());
    data = undoStack.pop();
    renderAll(); scheduleAutosave(); updateUndoButtons();
  }
  function redo() {
    if (!redoStack.length) { toast('Nothing to redo'); return; }
    undoStack.push(snapshot());
    data = redoStack.pop();
    renderAll(); scheduleAutosave(); updateUndoButtons();
  }
  function updateUndoButtons() {
    var u = document.getElementById('msUndoBtn');
    var r = document.getElementById('msRedoBtn');
    var k = document.getElementById('msKidUndo');
    if (u) u.disabled = undoStack.length === 0;
    if (r) r.disabled = redoStack.length === 0;
    if (k) k.disabled = undoStack.length === 0;
  }

  // ---- colour helpers -----------------------------------------------------
  function hexToRgb(hex) {
    hex = String(hex).replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
    return [parseInt(hex.slice(0, 2), 16) || 0, parseInt(hex.slice(2, 4), 16) || 0, parseInt(hex.slice(4, 6), 16) || 0];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }

  // ---- tiny Web Audio helper (no files, no autoplay) ---------------------
  var LS_SOUND_KEY = LS_KEY + '_sound';
  function audioAllowed() {
    if (!state.sound) return false;
    try {
      if (window.navigator && navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
    } catch (e) {}
    return true;
  }
  function ensureAudio() {
    if (!audioAllowed()) return null;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!_audioCtx) _audioCtx = new AC();
      if (_audioCtx.state === 'suspended' && _audioCtx.resume) _audioCtx.resume();
      return _audioCtx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  function playPop() {
    var now = Date.now();
    if (now - _lastPop < 45) return;
    _lastPop = now;
    tone(420 + Math.random() * 180, 0.08, 'sine', 0.055, 260 + Math.random() * 120);
  }
  function playSquish() { tone(190, 0.12, 'triangle', 0.05, 95); }
  function playClick() { tone(720 + Math.random() * 120, 0.05, 'square', 0.03, 900); }
  function playNope() { tone(220, 0.12, 'sine', 0.04, 160); }
  function playChime() {
    tone(523, 0.16, 'sine', 0.06, null, 0);
    tone(659, 0.16, 'sine', 0.06, null, 0.12);
    tone(784, 0.22, 'sine', 0.06, null, 0.24);
    tone(1046, 0.3, 'sine', 0.05, null, 0.38);
  }
  function playSplash() {
    tone(520, 0.18, 'sine', 0.05, 120);
    tone(320, 0.22, 'triangle', 0.04, 90, 0.04);
    tone(900, 0.08, 'sine', 0.03, 1600, 0.02);
  }
  function loadSoundPref() {
    try { var v = localStorage.getItem(LS_SOUND_KEY); state.sound = v !== '0'; } catch (e) {}
  }
  function updateSoundUI() {
    var b = document.getElementById('msSoundBtn');
    if (!b) return;
    b.textContent = state.sound ? '🔔' : '🔕';
    b.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
    b.setAttribute('aria-label', state.sound ? 'Sound on' : 'Sound off');
    b.title = state.sound ? 'Sound on' : 'Sound off';
  }
  function setSound(on) {
    state.sound = !!on;
    try { localStorage.setItem(LS_SOUND_KEY, state.sound ? '1' : '0'); } catch (e) {}
    updateSoundUI();
    if (state.sound) playClick();
  }

  // ---- HSL helpers -----------------------------------------------------------
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
  }

  function hslToRgb(h, s, l) {
    h /= 360; s /= 100; l /= 100;
    var r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      var hue2rgb = function (p, q, t) {
        if (t < 0) t += 1; if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  // Friendly colour names so a pre-reader or a screen reader hears "sky blue"
  // instead of "#3FA9D8". Exact matches first, then a hue/lum fallback so every
  // shade and tone still gets a usable name.
  var NAMED_COLOURS = {
    '#d1477a': 'ember pink', '#e8608a': 'bubblegum pink', '#f2637a': 'coral pink',
    '#2f8a55': 'leaf green', '#5ec47e': 'mint green', '#3db850': 'grass green',
    '#7c3aed': 'stardust purple', '#6d28d9': 'deep purple', '#8b5cf6': 'violet',
    '#ffd23c': 'gold', '#ffc733': 'sunny yellow', '#fdd835': 'lemon yellow',
    '#e53935': 'red', '#fb8c00': 'orange', '#43a047': 'green', '#1e88e5': 'blue',
    '#8e24aa': 'purple', '#d81b60': 'pink', '#00acc1': 'teal', '#6d4c41': 'brown',
    '#000000': 'black', '#ffffff': 'white', '#9e9e9e': 'grey',
    '#fddbb4': 'light skin tone', '#e8b88a': 'medium-light skin tone',
    '#c9905f': 'medium skin tone', '#9b6343': 'medium-dark skin tone',
    '#6b3e26': 'dark skin tone', '#3a2a1a': 'deep skin tone',
    '#5decf5': 'sky blue', '#e8c34a': 'golden', '#b03a5b': 'raspberry',
    '#3b5ea8': 'royal blue', '#7cb342': 'lime green', '#e07a6b': 'salmon'
  };
  function colourName(hex) {
    var key = String(hex || '').toLowerCase();
    if (NAMED_COLOURS[key]) return NAMED_COLOURS[key];
    var rgb = hexToRgb(key), hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    var h = hsl[0], s = hsl[1], l = hsl[2];
    if (s < 12) {
      if (l < 12) return 'black';
      if (l > 90) return 'white';
      if (l < 35) return 'dark grey';
      if (l > 70) return 'light grey';
      return 'grey';
    }
    var base;
    if (h < 15 || h >= 345) base = 'red';
    else if (h < 40) base = 'orange';
    else if (h < 65) base = 'yellow';
    else if (h < 160) base = 'green';
    else if (h < 200) base = 'teal';
    else if (h < 250) base = 'blue';
    else if (h < 290) base = 'purple';
    else base = 'pink';
    if (l > 78) return 'light ' + base;
    if (l < 28) return 'dark ' + base;
    return base;
  }

  function updateSliderGradients(h, s, l) {
    var satEl = document.getElementById('msSat');
    var litEl = document.getElementById('msLit');
    if (satEl) {
      var c0 = hslToRgb(h, 0, l), c1 = hslToRgb(h, 100, l);
      satEl.style.background = 'linear-gradient(to right,rgb(' + c0 + '),rgb(' + c1 + '))';
    }
    if (litEl) {
      var cl = hslToRgb(h, s, 0), cm = hslToRgb(h, s, 50), cr = hslToRgb(h, s, 100);
      litEl.style.background = 'linear-gradient(to right,rgb(' + cl + '),rgb(' + cm + '),rgb(' + cr + '))';
    }
  }

  function updateHslSliders() {
    if (!state.rgba || state.rgba[3] === 0) return;
    var hsl = rgbToHsl(state.rgba[0], state.rgba[1], state.rgba[2]);
    var hueEl = document.getElementById('msHue');
    var satEl = document.getElementById('msSat');
    var litEl = document.getElementById('msLit');
    var hexEl = document.getElementById('msHexInput');
    if (hueEl) hueEl.value = hsl[0];
    if (satEl) satEl.value = hsl[1];
    if (litEl) litEl.value = hsl[2];
    if (hexEl) hexEl.value = state.color.toUpperCase();
    var hv = document.getElementById('msHueVal');
    var sv = document.getElementById('msSatVal');
    var lv = document.getElementById('msLitVal');
    if (hv) hv.textContent = hsl[0];
    if (sv) sv.textContent = hsl[1];
    if (lv) lv.textContent = hsl[2];
    updateSliderGradients(hsl[0], hsl[1], hsl[2]);
  }

  // ---- drawing ------------------------------------------------------------
  function paintDotAt(cx, cy, r, g, b, a) {
    var half = Math.floor(state.brush / 2);
    for (var dy = -half; dy < state.brush - half; dy++) {
      for (var dx = -half; dx < state.brush - half; dx++) {
        if (!maskAllows(cx + dx, cy + dy)) continue;
        setPixel(cx + dx, cy + dy, r, g, b, a);
      }
    }
  }
  function adjustPixelShade(x, y, factor) {
    if (!maskAllows(x, y)) return;
    var i = (y * SIZE + x) * 4;
    if (data[i + 3] === 0) return;
    var t = factor > 0 ? 255 : 0, amt = Math.abs(factor);
    data[i] = Math.round(data[i] + (t - data[i]) * amt);
    data[i + 1] = Math.round(data[i + 1] + (t - data[i + 1]) * amt);
    data[i + 2] = Math.round(data[i + 2] + (t - data[i + 2]) * amt);
  }
  function shadeDotAt(cx, cy, factor) {
    var half = Math.floor(state.brush / 2);
    for (var dy = -half; dy < state.brush - half; dy++) {
      for (var dx = -half; dx < state.brush - half; dx++) {
        adjustPixelShade(cx + dx, cy + dy, factor);
      }
    }
  }
  function paintDot(cx, cy) {
    if (state.tool === 'shade' || state.tool === 'light') {
      var f = state.tool === 'light' ? 0.24 : -0.24;
      shadeDotAt(cx, cy, f);
      if (state.symmetry) { var sp2 = symmetricPixel(cx, cy); if (sp2) shadeDotAt(sp2[0], sp2[1], f); }
      return;
    }
    var r = state.rgba[0], g = state.rgba[1], b = state.rgba[2], a = state.rgba[3];
    paintDotAt(cx, cy, r, g, b, a);
    if (state.symmetry) {
      var sp = symmetricPixel(cx, cy);
      if (sp) paintDotAt(sp[0], sp[1], r, g, b, a);
    }
  }
  function paintLine(x0, y0, x1, y1) {
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    var err = dx - dy;
    for (;;) {
      paintDot(x0, y0);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  function floodFill(x, y, rect) {
    var minX = 0, minY = 0, maxX = SIZE - 1, maxY = SIZE - 1;
    if (rect) {
      minX = rect[0]; minY = rect[1];
      maxX = rect[0] + rect[2] - 1; maxY = rect[1] + rect[3] - 1;
    }
    if (x < minX || x > maxX || y < minY || y > maxY) return;
    if (!maskAllows(x, y)) return;
    var target = getPixel(x, y);
    var repl = state.rgba;
    if (target[0] === repl[0] && target[1] === repl[1] && target[2] === repl[2] && target[3] === repl[3]) return;
    var stack = [[x, y]];
    while (stack.length) {
      var p = stack.pop(), px = p[0], py = p[1];
      if (px < minX || py < minY || px > maxX || py > maxY) continue;
      if (!maskAllows(px, py)) continue;
      var cur = getPixel(px, py);
      if (cur[0] !== target[0] || cur[1] !== target[1] || cur[2] !== target[2] || cur[3] !== target[3]) continue;
      setPixel(px, py, repl[0], repl[1], repl[2], repl[3]);
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
  }

  // The bucket fills one face, never the neighbouring face that shares a UV
  // seam. In kid mode it fills the whole face so a tap always does something.
  function fillAt(x, y) {
    var info = findFace(x, y);
    if (!info) return;
    if (!maskAllows(x, y)) return;
    var sp, pi;
    if (state.mode === 'kid') {
      fillRectMasked(info.rect, state.rgba);
      if (state.symmetry) {
        sp = symmetricPixel(x, y);
        if (sp) { pi = findFace(sp[0], sp[1]); if (pi) fillRectMasked(pi.rect, state.rgba); }
      }
      return;
    }
    floodFill(x, y, info.rect);
    if (state.symmetry) {
      sp = symmetricPixel(x, y);
      if (sp) { pi = findFace(sp[0], sp[1]); floodFill(sp[0], sp[1], pi ? pi.rect : null); }
    }
  }
  // ---- symmetry helpers ---------------------------------------------------
  var PART_GROUPS = [
    { name: 'RARM', g: null }, { name: 'LARM', g: null },
    { name: 'RLEG', g: null }, { name: 'LLEG', g: null },
    { name: 'HEAD', g: null }, { name: 'HAT',  g: null },
    { name: 'BODY', g: null }, { name: 'JACKET', g: null },
    { name: 'RARM_OUT', g: null }, { name: 'LARM_OUT', g: null },
    { name: 'RLEG_OUT', g: null }, { name: 'LLEG_OUT', g: null }
  ];
  var FACE_NAMES = ['top', 'bottom', 'right', 'front', 'left', 'back'];
  var SYMM_PARTNER = {
    RARM: 'LARM', LARM: 'RARM', RLEG: 'LLEG', LLEG: 'RLEG',
    RARM_OUT: 'LARM_OUT', LARM_OUT: 'RARM_OUT', RLEG_OUT: 'LLEG_OUT', LLEG_OUT: 'RLEG_OUT'
  };
  var SYMM_FACE = { right: 'left', left: 'right', front: 'front', back: 'back', top: 'top', bottom: 'bottom' };

  function initPartGroups() {
    var map = {
      RARM: RARM, LARM: LARM, RLEG: RLEG, LLEG: LLEG,
      HEAD: HEAD, HAT: HAT, BODY: BODY, JACKET: JACKET,
      RARM_OUT: RARM_OUT, LARM_OUT: LARM_OUT, RLEG_OUT: RLEG_OUT, LLEG_OUT: LLEG_OUT
    };
    PART_GROUPS.forEach(function (p) { p.g = map[p.name]; });
    // Built here, after the region vars are assigned. Building it at parse time
    // captured undefined and broke part focus, copy and paste.
    PART_MAP = map;
  }

  var PART_MAP = null;

  function findFace(px, py) {
    for (var gi = 0; gi < PART_GROUPS.length; gi++) {
      var pg = PART_GROUPS[gi];
      for (var fi = 0; fi < FACE_NAMES.length; fi++) {
        var r = pg.g[FACE_NAMES[fi]];
        if (px >= r[0] && px < r[0] + r[2] && py >= r[1] && py < r[1] + r[3]) {
          return { part: pg.name, face: FACE_NAMES[fi], rect: r, lx: px - r[0], ly: py - r[1] };
        }
      }
    }
    return null;
  }

  function symmetricPixel(px, py) {
    var info = findFace(px, py);
    if (!info) return null;
    var partnerName = SYMM_PARTNER[info.part];
    if (!partnerName) return null;
    var partnerGroup = null;
    for (var i = 0; i < PART_GROUPS.length; i++) {
      if (PART_GROUPS[i].name === partnerName) { partnerGroup = PART_GROUPS[i].g; break; }
    }
    if (!partnerGroup) return null;
    var mFaceName = SYMM_FACE[info.face];
    var mRect = partnerGroup[mFaceName];
    var mlx = (info.face === 'right' || info.face === 'left') ? info.lx : (mRect[2] - 1 - info.lx);
    return [mRect[0] + mlx, mRect[1] + info.ly];
  }

  // ---- colour-by-numbers mask ---------------------------------------------
  function maskAllows(x, y) {
    if (!paintMask || !state.linesOn) return true;
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return false;
    return paintMask[y * SIZE + x] === 1;
  }
  function buildMaskFromTemplate(id) {
    var spec = TEMPLATE_MASKS[id];
    if (!spec) { paintMask = null; return; }
    paintMask = new Uint8Array(SIZE * SIZE);
    for (var y = 0; y < SIZE; y++) {
      for (var x = 0; x < SIZE; x++) {
        paintMask[y * SIZE + x] = data[(y * SIZE + x) * 4 + 3] > 0 ? 1 : 0;
      }
    }
    var ms = SIZE / 64;   // mask rects are authored at 64, scale for the HD grid
    (spec.block || []).forEach(function (r) {
      var x0 = Math.round(r[0] * ms), y0 = Math.round(r[1] * ms);
      var x1 = Math.round((r[0] + r[2]) * ms), y1 = Math.round((r[1] + r[3]) * ms);
      for (var yy = y0; yy < y1; yy++) {
        for (var xx = x0; xx < x1; xx++) {
          if (xx >= 0 && yy >= 0 && xx < SIZE && yy < SIZE) paintMask[yy * SIZE + xx] = 0;
        }
      }
    });
  }
  function clearMask() { paintMask = null; }

  // ---- highlighted part (driven by 3D hover) ------------------------------
  var highlightedPart = null;

  function setHighlightedPart(name) {
    if (highlightedPart === name) return;
    highlightedPart = name;
    buildGridCache(); renderOverlay();
  }

  function clearSkin() {
    pushUndo();
    for (var i = 0; i < data.length; i++) data[i] = 0;
    clearMask();
    renderAll(); scheduleAutosave(); toast('Skin cleared');
  }

  function washFX() {
    if (_reducedMotion) return;
    var host = document.getElementById('msWashFX');
    if (host) {
      host.innerHTML = '';
      for (var i = 0; i < 26; i++) {
        var b = document.createElement('i');
        b.className = 'ms-bubble';
        var s = 10 + Math.random() * 28;
        b.style.left = (Math.random() * 100) + '%';
        b.style.bottom = '-12%';
        b.style.width = b.style.height = s + 'px';
        b.style.animationDelay = (Math.random() * 0.35) + 's';
        b.style.animationDuration = (0.9 + Math.random() * 0.9) + 's';
        host.appendChild(b);
      }
      setTimeout(function () { host.innerHTML = ''; }, 2300);
    }
    var stage = document.querySelector('.ms-preview-stage');
    if (stage) {
      stage.classList.add('ms-washing');
      setTimeout(function () { stage.classList.remove('ms-washing'); }, 750);
    }
  }
  function washToy() {
    pushUndo();
    for (var i = 0; i < data.length; i++) data[i] = 0;
    clearMask();
    markTemplate('');
    _lastTouchTap = { part: null, t: 0, x: 0, y: 0, painted: false, undoLenBefore: 0 };
    renderAll(); scheduleAutosave();
    washFX(); playSplash();
    toast('Washed! Ready for a fresh toy.');
  }

  // ---- region rectangles (skin layout, 64x64) -----------------------------
  function R(x, y, w, h) { var s = SIZE / 64; return [x * s, y * s, w * s, h * s]; }
  var HEAD = {
    top: R(8, 0, 8, 8), bottom: R(16, 0, 8, 8), right: R(0, 8, 8, 8),
    front: R(8, 8, 8, 8), left: R(16, 8, 8, 8), back: R(24, 8, 8, 8)
  };
  var HAT = {
    top: R(40, 0, 8, 8), bottom: R(48, 0, 8, 8), right: R(32, 8, 8, 8),
    front: R(40, 8, 8, 8), left: R(48, 8, 8, 8), back: R(56, 8, 8, 8)
  };
  var BODY = {
    top: R(20, 16, 8, 4), bottom: R(28, 16, 8, 4), right: R(16, 20, 4, 12),
    front: R(20, 20, 8, 12), left: R(28, 20, 4, 12), back: R(32, 20, 8, 12)
  };
  var JACKET = {
    top: R(20, 32, 8, 4), bottom: R(28, 32, 8, 4), right: R(16, 36, 4, 12),
    front: R(20, 36, 8, 12), left: R(28, 36, 4, 12), back: R(32, 36, 8, 12)
  };
  var RARM = {
    top: R(44, 16, 4, 4), bottom: R(48, 16, 4, 4), right: R(40, 20, 4, 12),
    front: R(44, 20, 4, 12), left: R(48, 20, 4, 12), back: R(52, 20, 4, 12)
  };
  var LARM = {
    top: R(36, 48, 4, 4), bottom: R(40, 48, 4, 4), right: R(32, 52, 4, 12),
    front: R(36, 52, 4, 12), left: R(40, 52, 4, 12), back: R(44, 52, 4, 12)
  };
  var RLEG = {
    top: R(4, 16, 4, 4), bottom: R(8, 16, 4, 4), right: R(0, 20, 4, 12),
    front: R(4, 20, 4, 12), left: R(8, 20, 4, 12), back: R(12, 20, 4, 12)
  };
  var LLEG = {
    top: R(20, 48, 4, 4), bottom: R(24, 48, 4, 4), right: R(16, 52, 4, 12),
    front: R(20, 52, 4, 12), left: R(24, 52, 4, 12), back: R(28, 52, 4, 12)
  };
  // Alex model arm UVs (3px wide instead of 4px)
  var RARM_ALEX = {
    top: R(44,16,3,4), bottom: R(47,16,3,4), right: R(40,20,4,12),
    front: R(44,20,3,12), left: R(47,20,4,12), back: R(51,20,3,12)
  };
  var LARM_ALEX = {
    top: R(36,48,3,4), bottom: R(39,48,3,4), right: R(32,52,4,12),
    front: R(36,52,3,12), left: R(39,52,4,12), back: R(43,52,3,12)
  };
  // Outer layer overlays for arms and legs
  var RARM_OUT = {
    top: R(44,32,4,4), bottom: R(48,32,4,4), right: R(40,36,4,12),
    front: R(44,36,4,12), left: R(48,36,4,12), back: R(52,36,4,12)
  };
  var LARM_OUT = {
    top: R(52,48,4,4), bottom: R(56,48,4,4), right: R(48,52,4,12),
    front: R(52,52,4,12), left: R(56,52,4,12), back: R(60,52,4,12)
  };
  var RLEG_OUT = {
    top: R(4,32,4,4), bottom: R(8,32,4,4), right: R(0,36,4,12),
    front: R(4,36,4,12), left: R(8,36,4,12), back: R(12,36,4,12)
  };
  var LLEG_OUT = {
    top: R(4,48,4,4), bottom: R(8,48,4,4), right: R(0,52,4,12),
    front: R(4,52,4,12), left: R(8,52,4,12), back: R(12,52,4,12)
  };

  function facesOf(group) { return [group.top, group.bottom, group.right, group.front, group.left, group.back]; }
  var ALL_RECTS = [].concat(
    facesOf(HEAD), facesOf(HAT), facesOf(BODY), facesOf(JACKET),
    facesOf(RARM), facesOf(LARM), facesOf(RLEG), facesOf(LLEG),
    facesOf(RARM_OUT), facesOf(LARM_OUT), facesOf(RLEG_OUT), facesOf(LLEG_OUT)
  );

  function fillRect(rect, rgba) {
    var x = rect[0], y = rect[1], w = rect[2], h = rect[3];
    var a = (rgba[3] === undefined) ? 255 : rgba[3];
    for (var yy = y; yy < y + h; yy++) {
      for (var xx = x; xx < x + w; xx++) setPixel(xx, yy, rgba[0], rgba[1], rgba[2], a);
    }
  }
  function fillRectMasked(rect, rgba) {
    var x = rect[0], y = rect[1], w = rect[2], h = rect[3];
    var a = (rgba[3] === undefined) ? 255 : rgba[3];
    for (var yy = y; yy < y + h; yy++) {
      for (var xx = x; xx < x + w; xx++) {
        if (!maskAllows(xx, yy)) continue;
        setPixel(xx, yy, rgba[0], rgba[1], rgba[2], a);
      }
    }
  }
  function fillGroup(group, rgba) { facesOf(group).forEach(function (r) { fillRect(r, rgba); }); }

  // ---- templates ----------------------------------------------------------
  // Richer starter skins. Each one is drawn from a small palette with shading,
  // hair or helmet shapes, a proper face, clothing bands and boots or gloves, so
  // the thumbnails and the 3D player look like finished characters instead of
  // flat colour blocks. Outer layers (hat/jacket) only fill the top, back and
  // sides, so they never hide the face.
  function tint(rgb, f) {
    var t = f >= 0 ? 255 : 0, k = Math.abs(f);
    return [rgb[0], rgb[1], rgb[2]].map(function (v) { return Math.round(v + (t - v) * k); });
  }
  function box(x, y, w, h, rgb) { fillRect(R(x, y, w, h), rgb); }
  function shell(group, rgb) {
    fillRect(group.top, rgb); fillRect(group.back, rgb);
    fillRect(group.right, rgb); fillRect(group.left, rgb);
  }
  function lowerFill(group, rows, rgb) {
    var n = rows * (SIZE / 64);
    [group.right, group.front, group.left, group.back].forEach(function (r) {
      fillRect([r[0], r[1] + r[3] - n, r[2], n], rgb);
    });
    fillRect(group.bottom, rgb);
  }
  function upperFill(group, rows, rgb) {
    var n = rows * (SIZE / 64);
    [group.right, group.front, group.left, group.back].forEach(function (r) {
      fillRect([r[0], r[1], r[2], n], rgb);
    });
    fillRect(group.top, rgb);
  }
  function facePixel(x, y, rgb) { var s = SIZE / 64; setPixel(Math.floor(x * s), Math.floor(y * s), rgb[0], rgb[1], rgb[2], 255); }
  function clearData() { for (var i = 0; i < data.length; i++) data[i] = 0; }
  var EYE_W = [244, 244, 244], INK = [24, 20, 30];
  // Friendly face: hair on the sides/back plus a fringe, eyes with white glints,
  // a nose shade and a small mouth. The front centre stays clear so eyes read.
  function drawFace(skin, hair, iris) {
    fillRect(HEAD.top, hair);     // hair on top of the head
    box(8, 8, 8, 2, hair);        // fringe above the eyes
    box(0, 8, 8, 6, hair);        // right side hair
    box(16, 8, 8, 6, hair);       // left side hair
    box(24, 8, 8, 8, hair);       // back hair
    facePixel(10, 11, EYE_W); facePixel(10, 12, iris);
    facePixel(13, 11, EYE_W); facePixel(13, 12, iris);
    facePixel(10, 10, tint(hair, -0.1)); facePixel(13, 10, tint(hair, -0.1));
    facePixel(11, 13, tint(skin, -0.16)); facePixel(12, 13, tint(skin, -0.16));
    facePixel(11, 14, tint(skin, -0.42)); facePixel(12, 14, tint(skin, -0.42));
    facePixel(9, 13, tint(skin, 0.1)); facePixel(14, 13, tint(skin, 0.1));
  }
  function templateClassic() {
    var skin = hexToRgb('#d9a066'), hair = hexToRgb('#4a2f1a'), shirt = hexToRgb('#3fa9d8');
    var shirtDk = tint(shirt, -0.2), pants = hexToRgb('#3b5ea8'), shoe = hexToRgb('#2b2b34');
    var belt = hexToRgb('#4a3520'), iris = hexToRgb('#2f4a6a');
    clearData();
    fillGroup(HEAD, skin); drawFace(skin, hair, iris);
    fillGroup(BODY, shirt);
    box(16, 20, 24, 1, tint(shirt, 0.16)); box(16, 21, 24, 1, shirtDk);
    box(23, 22, 2, 8, shirtDk); box(24, 24, 1, 1, tint(shirt, 0.45)); box(23, 27, 1, 1, tint(shirt, 0.45));
    box(16, 30, 24, 1, belt);
    fillGroup(RARM, shirt); fillGroup(LARM, shirt);
    lowerFill(RARM, 4, skin); lowerFill(LARM, 4, skin);
    fillGroup(RLEG, pants); fillGroup(LLEG, pants);
    lowerFill(RLEG, 3, shoe); lowerFill(LLEG, 3, shoe);
  }
  function templateBlank() { clearData(); }
  function templateZombie() {
    var skin = hexToRgb('#7aa85a'), hair = hexToRgb('#2f3a22'), shirt = hexToRgb('#3f5f8a');
    var shirtDk = tint(shirt, -0.2), pants = hexToRgb('#2f4a6a'), shoe = hexToRgb('#20232a');
    var eye = [190, 222, 156], mouth = [40, 30, 24];
    clearData();
    fillGroup(HEAD, skin);
    fillRect(HEAD.top, tint(hair, 0.05));
    box(8, 8, 8, 1, hair); box(0, 9, 8, 2, hair); box(24, 9, 8, 2, hair); box(12, 8, 3, 1, tint(hair, 0.12));
    facePixel(10, 11, eye); facePixel(10, 12, INK); facePixel(13, 11, eye); facePixel(13, 12, INK);
    facePixel(11, 14, mouth); facePixel(12, 14, mouth); facePixel(11, 15, mouth);
    facePixel(14, 13, tint(skin, -0.3)); facePixel(15, 13, tint(skin, -0.3)); facePixel(14, 14, tint(skin, -0.3));
    fillGroup(BODY, shirt); box(16, 20, 24, 1, shirtDk);
    box(21, 25, 2, 2, skin); box(25, 27, 2, 3, skin); // torn holes show skin
    fillGroup(RARM, shirt); fillGroup(LARM, shirt);
    lowerFill(RARM, 3, skin); lowerFill(LARM, 3, skin);
    fillGroup(RLEG, pants); fillGroup(LLEG, pants);
    lowerFill(RLEG, 3, shoe); lowerFill(LLEG, 3, shoe);
  }
  function templateRobot() {
    var metal = hexToRgb('#a9b4bf'), metalDk = tint(metal, -0.25), metalLt = tint(metal, 0.14);
    var dark = hexToRgb('#2a3038'), glow = hexToRgb('#6fe6dc'), glowLt = tint(glow, 0.35);
    clearData();
    fillGroup(HEAD, metal);
    shell(HAT, metalDk);
    box(8, 8, 8, 1, metalLt);
    box(8, 10, 8, 4, dark);              // visor screen
    box(9, 11, 6, 2, tint(glow, -0.1));  // eye bar
    facePixel(10, 11, glowLt); facePixel(12, 11, glowLt); facePixel(13, 11, glowLt);
    box(10, 14, 4, 1, metalDk);          // mouth vent
    box(43, 0, 2, 4, metalDk); box(43, 0, 2, 1, glow); // antenna
    fillGroup(BODY, metal);
    box(16, 20, 24, 1, metalLt);
    box(21, 22, 6, 5, dark);
    facePixel(22, 23, glow); facePixel(24, 23, glow); facePixel(26, 23, tint(glow, 0.2));
    facePixel(22, 25, glowLt); facePixel(23, 25, glowLt);
    fillGroup(RARM, metal); fillGroup(LARM, metal);
    lowerFill(RARM, 2, metalDk); lowerFill(LARM, 2, metalDk);
    box(40, 28, 16, 1, metalDk); box(32, 60, 16, 1, metalDk);
    fillGroup(RLEG, metalDk); fillGroup(LLEG, metalDk);
    lowerFill(RLEG, 2, dark); lowerFill(LLEG, 2, dark);
  }

  function templateKnight() {
    var steel = hexToRgb('#a7bccd'), steelDk = tint(steel, -0.24), steelLt = tint(steel, 0.14);
    var visor = hexToRgb('#2a3640'), plume = hexToRgb('#c0334d'), gold = hexToRgb('#e8c34a');
    clearData();
    fillGroup(HEAD, steel);
    shell(HAT, steelDk);
    box(8, 8, 8, 1, steelLt);
    box(9, 12, 6, 2, visor);             // visor slit (mask-blocked)
    box(8, 14, 8, 1, steelDk);
    fillRect(HAT.top, plume);            // helmet plume
    fillGroup(BODY, steel);
    box(16, 20, 24, 1, steelLt);
    box(21, 22, 6, 1, gold); box(23, 20, 2, 5, gold); // gold cross (mask-blocked)
    box(21, 26, 6, 1, steelDk);
    fillGroup(RARM, steel); fillGroup(LARM, steel);
    fillGroup(RARM_OUT, steelDk); fillGroup(LARM_OUT, steelDk);
    lowerFill(RARM, 3, steelDk); lowerFill(LARM, 3, steelDk);
    fillGroup(RLEG, steelDk); fillGroup(LLEG, steelDk);
    lowerFill(RLEG, 3, tint(steel, -0.35)); lowerFill(LLEG, 3, tint(steel, -0.35));
    fillRect(JACKET.back, plume); fillRect(JACKET.top, plume);
  }
  function templateWizard() {
    var robe = hexToRgb('#53308c'), robeDk = tint(robe, -0.22), robeLt = tint(robe, 0.14);
    var skin = hexToRgb('#f0c9a0'), beard = hexToRgb('#e4e0d2'), beardDk = tint(beard, -0.18);
    var gold = hexToRgb('#e8c34a'), iris = hexToRgb('#3a2060');
    clearData();
    fillGroup(HEAD, skin); drawFace(skin, hexToRgb('#dfe3ee'), iris);
    box(8, 14, 8, 2, beard); box(9, 13, 6, 1, beardDk);
    shell(HAT, robe); box(40, 8, 8, 1, robeLt); // tall hat, face stays open
    facePixel(43, 0, gold); facePixel(44, 0, gold);
    fillGroup(BODY, robe); box(16, 20, 24, 1, robeLt); box(16, 29, 24, 1, gold);
    facePixel(23, 21, gold); facePixel(22, 22, gold); facePixel(23, 22, gold); facePixel(24, 22, gold); facePixel(23, 23, gold);
    fillGroup(RARM, robe); fillGroup(LARM, robe);
    upperFill(RARM_OUT, 8, robe); upperFill(LARM_OUT, 8, robe);
    lowerFill(RARM, 3, skin); lowerFill(LARM, 3, skin);
    fillGroup(RLEG, robeDk); fillGroup(LLEG, robeDk);
    lowerFill(RLEG, 2, hexToRgb('#2a1a3a')); lowerFill(LLEG, 2, hexToRgb('#2a1a3a'));
  }
  function templateAstronaut() {
    var suit = hexToRgb('#e7eff5'), visor = hexToRgb('#5fd0e6'), visorLt = tint(visor, 0.35);
    var dark = hexToRgb('#33424e'), accent = hexToRgb('#e07a6b');
    var pack = hexToRgb('#9aa3ad'), packDk = tint(pack, -0.2);
    clearData();
    fillGroup(HEAD, suit);
    box(8, 8, 8, 1, dark); box(8, 15, 8, 1, dark);
    box(8, 9, 1, 6, dark); box(15, 9, 1, 6, dark);   // helmet opening
    box(9, 9, 6, 5, visor); box(9, 9, 6, 1, visorLt); box(9, 9, 2, 2, tint(visor, 0.5)); // glare
    shell(HAT, suit);
    fillGroup(BODY, suit);
    box(16, 20, 24, 1, accent); box(16, 29, 24, 1, accent);
    box(21, 23, 6, 4, tint(suit, -0.16));
    facePixel(22, 24, accent); facePixel(24, 24, [120, 220, 255]); facePixel(26, 24, tint(accent, 0.2));
    fillGroup(RARM, suit); fillGroup(LARM, suit);
    lowerFill(RARM, 3, dark); lowerFill(LARM, 3, dark);
    fillGroup(RLEG, suit); fillGroup(LLEG, suit);
    lowerFill(RLEG, 3, dark); lowerFill(LLEG, 3, dark);
    fillRect(JACKET.back, pack); box(16, 36, 24, 2, packDk);
  }
  function templateFox() {
    var fur = hexToRgb('#d4622a'), furDk = tint(fur, -0.22), white = hexToRgb('#f2efe8');
    var cream = hexToRgb('#f0d6a8'), dark = hexToRgb('#2a1a0a');
    clearData();
    fillGroup(HEAD, fur);
    box(9, 12, 6, 4, white); facePixel(8, 13, white); facePixel(15, 13, white);
    fillRect(HAT.top, fur); box(40, 8, 8, 2, furDk);
    box(40, 0, 2, 3, dark); box(46, 0, 2, 3, dark); // ear tips
    facePixel(10, 11, dark); facePixel(13, 11, dark);
    facePixel(11, 13, dark); facePixel(12, 13, dark);
    fillGroup(BODY, fur); box(20, 22, 8, 10, cream);
    fillGroup(RARM, fur); fillGroup(LARM, fur);
    lowerFill(RARM, 3, white); lowerFill(LARM, 3, white);
    fillGroup(RLEG, furDk); fillGroup(LLEG, furDk);
    lowerFill(RLEG, 3, dark); lowerFill(LLEG, 3, dark);
    fillRect(JACKET.back, fur); box(32, 44, 8, 4, white); // tail tip
  }

  // Half-finished heroes: the suit is filled in but a key detail is left plain
  // so the child can add a logo, spots or a face with stamps.
  function templateSuperhero() {
    var blue = hexToRgb('#1e5bd8'), blueLt = tint(blue, 0.16), red = hexToRgb('#e53935');
    var redDk = tint(red, -0.2), skin = hexToRgb('#e8b88a'), gold = hexToRgb('#ffd23c');
    var hair = hexToRgb('#3a2a1a');
    clearData();
    fillGroup(HEAD, skin);
    fillRect(HEAD.top, hair);
    box(8, 8, 8, 1, hair); box(0, 8, 8, 4, hair); box(16, 8, 8, 4, hair); box(24, 8, 8, 6, hair);
    box(8, 11, 8, 3, red);                       // eye mask
    facePixel(10, 12, EYE_W); facePixel(10, 13, INK); facePixel(13, 12, EYE_W); facePixel(13, 13, INK);
    facePixel(11, 14, tint(skin, -0.4)); facePixel(12, 14, tint(skin, -0.4));
    fillGroup(BODY, blue); box(16, 20, 24, 1, blueLt); box(16, 29, 24, 1, redDk);
    box(21, 21, 6, 6, red);
    facePixel(23, 22, gold); facePixel(22, 23, gold); facePixel(23, 23, gold); facePixel(24, 23, gold); facePixel(23, 24, gold);
    fillGroup(RARM, blue); fillGroup(LARM, blue);
    lowerFill(RARM, 3, red); lowerFill(LARM, 3, red);
    fillGroup(RLEG, blue); fillGroup(LLEG, blue);
    lowerFill(RLEG, 3, red); lowerFill(LLEG, 3, red);
    fillRect(JACKET.back, red); box(16, 36, 24, 1, redDk); fillRect(JACKET.top, red);
  }
  function templateDino() {
    var green = hexToRgb('#4c9a2a'), greenDk = tint(green, -0.22), greenLt = tint(green, 0.14);
    var belly = hexToRgb('#c8e6a0'), spike = hexToRgb('#e8e08a'), dark = [20, 40, 18];
    clearData();
    fillGroup(HEAD, green);
    box(0, 10, 8, 5, greenDk); box(16, 10, 8, 5, greenDk); box(24, 10, 8, 5, greenDk);
    box(8, 8, 8, 2, greenLt);
    facePixel(10, 11, EYE_W); facePixel(10, 12, dark); facePixel(13, 11, EYE_W); facePixel(13, 12, dark);
    facePixel(11, 13, dark); facePixel(12, 13, dark);
    box(24, 9, 8, 1, spike); box(24, 12, 8, 1, spike); box(24, 15, 8, 1, spike);
    fillGroup(BODY, green); box(20, 22, 8, 10, belly);
    box(32, 21, 8, 1, spike); box(32, 24, 8, 1, spike); box(32, 27, 8, 1, spike);
    fillGroup(RARM, green); fillGroup(LARM, green); lowerFill(RARM, 3, greenDk); lowerFill(LARM, 3, greenDk);
    fillGroup(RLEG, greenDk); fillGroup(LLEG, greenDk); lowerFill(RLEG, 3, dark); lowerFill(LLEG, 3, dark);
    fillRect(JACKET.back, greenDk); box(32, 44, 8, 4, greenDk);
  }
  function templateSpace() {
    var suit = hexToRgb('#2a3a6e'), suitDk = tint(suit, -0.22), suitLt = tint(suit, 0.16);
    var star = hexToRgb('#ffe566'), glass = hexToRgb('#9fd8ff'), skin = hexToRgb('#e8b88a');
    var dark = hexToRgb('#10162e'), iris = hexToRgb('#3fa9d8');
    clearData();
    fillGroup(HEAD, skin);
    box(8, 8, 8, 1, dark); box(8, 15, 8, 1, dark);
    facePixel(8, 9, dark); facePixel(15, 9, dark);
    facePixel(10, 11, [240, 240, 255]); facePixel(10, 12, iris); facePixel(13, 11, [240, 240, 255]); facePixel(13, 12, iris);
    facePixel(11, 14, tint(skin, -0.4)); facePixel(12, 14, tint(skin, -0.4));
    fillGroup(BODY, suit); box(16, 20, 24, 1, suitLt);
    facePixel(22, 24, star); facePixel(26, 27, star); facePixel(24, 22, star);
    fillGroup(RARM, suit); fillGroup(LARM, suit); lowerFill(RARM, 3, glass); lowerFill(LARM, 3, glass);
    fillGroup(RLEG, suit); fillGroup(LLEG, suit); lowerFill(RLEG, 3, dark); lowerFill(LLEG, 3, dark);
    box(32, 22, 8, 1, suitLt); facePixel(35, 25, star); facePixel(38, 28, star);
    fillRect(JACKET.back, suitDk); facePixel(36, 40, star); facePixel(33, 44, star);
  }

  // The five JVDS characters as starter skins, drawn to match their real
  // designs: Ember the pink tiger, Lumo the purple fox, Pip the green turtle,
  // Stardust the golden dream spirit, Echo the pink axolotl in a green cloak.
  function templateEmber() {
    var fur = hexToRgb('#E8608A'), furLt = hexToRgb('#F8A8BE'), stripe = hexToRgb('#B0335E');
    var eye = hexToRgb('#3DB850'), white = hexToRgb('#FFF0F5'), nose = hexToRgb('#7A1F3D');
    var cape = hexToRgb('#2A2A2A'), trim = hexToRgb('#C04070');
    clearData();
    fillGroup(HEAD, fur);
    // tiger ears on the hat layer (top + a hint on the front corners)
    box(40, 0, 3, 3, fur); box(45, 0, 3, 3, fur);
    box(41, 1, 1, 1, furLt); box(46, 1, 1, 1, furLt);
    box(40, 8, 2, 2, fur); box(46, 8, 2, 2, fur);
    // face stripes
    box(8, 8, 8, 1, stripe);
    facePixel(9, 9, stripe); facePixel(12, 9, stripe); facePixel(15, 9, stripe);
    box(0, 10, 1, 4, stripe); box(16, 10, 1, 4, stripe); box(24, 10, 8, 1, stripe);
    // muzzle + eyes
    box(9, 12, 6, 3, white);
    facePixel(10, 10, stripe); facePixel(13, 10, stripe);    // brows
    facePixel(10, 11, white); facePixel(10, 12, eye); facePixel(13, 11, white); facePixel(13, 12, eye);
    facePixel(8, 12, furLt); facePixel(15, 12, furLt);       // cheek fluff
    facePixel(11, 13, nose); facePixel(12, 13, nose);
    facePixel(11, 14, nose); facePixel(12, 14, nose);
    facePixel(9, 13, white); facePixel(14, 13, white);       // whisker dots
    // body: pink fur with stripes and a light chest
    fillGroup(BODY, fur); box(16, 20, 24, 1, furLt); box(20, 22, 8, 9, furLt);
    box(21, 22, 1, 8, stripe); box(26, 22, 1, 8, stripe);
    box(16, 23, 1, 6, stripe); box(28, 23, 1, 6, stripe);
    facePixel(23, 24, stripe); facePixel(24, 27, stripe);
    // cape with a trim, and a tiger tail over it
    fillRect(JACKET.back, cape); fillRect(JACKET.top, cape); box(16, 36, 24, 1, trim);
    box(34, 43, 3, 5, fur); box(34, 46, 3, 2, white); box(34, 44, 3, 1, stripe);
    // arms + legs with tiger bands and light paws
    fillGroup(RARM, fur); fillGroup(LARM, fur);
    box(40, 23, 16, 1, stripe); box(40, 27, 16, 1, stripe);
    box(32, 55, 16, 1, stripe); box(32, 59, 16, 1, stripe);
    lowerFill(RARM, 3, furLt); lowerFill(LARM, 3, furLt);
    fillGroup(RLEG, fur); fillGroup(LLEG, fur);
    box(0, 23, 16, 1, stripe); box(0, 27, 16, 1, stripe);
    box(16, 55, 16, 1, stripe); box(16, 59, 16, 1, stripe);
    lowerFill(RLEG, 3, furLt); lowerFill(LLEG, 3, furLt);
  }
  function templateLumo() {
    var fur = hexToRgb('#8B5CF6'), furDk = hexToRgb('#4A1A90'), furLt = hexToRgb('#D0B0FF');
    var white = hexToRgb('#F3EFFF'), eye = hexToRgb('#FFC733'), nose = hexToRgb('#2A1A3A');
    var cloak = hexToRgb('#1C1C1C');
    clearData();
    fillGroup(HEAD, fur);
    // pointed fox ears
    box(40, 0, 3, 3, fur); box(45, 0, 3, 3, fur);
    box(40, 0, 2, 1, furDk); box(46, 0, 2, 1, furDk);
    facePixel(41, 1, furLt); facePixel(46, 1, furLt);
    box(40, 8, 2, 2, fur); box(46, 8, 2, 2, fur);
    // face
    box(8, 8, 8, 1, furDk);
    box(9, 12, 6, 3, white);                                 // white muzzle
    facePixel(10, 10, furDk); facePixel(13, 10, furDk);
    facePixel(10, 11, white); facePixel(10, 12, eye); facePixel(13, 11, white); facePixel(13, 12, eye);
    facePixel(8, 12, furLt); facePixel(15, 12, furLt);
    facePixel(11, 13, nose); facePixel(12, 13, nose); facePixel(11, 14, nose);
    // fur body with a cream chest and a dark cloak
    fillGroup(BODY, fur); box(20, 22, 8, 9, white); box(16, 20, 24, 1, furLt);
    fillRect(JACKET.back, cloak); fillRect(JACKET.right, cloak); fillRect(JACKET.left, cloak); fillRect(JACKET.top, cloak);
    box(16, 36, 24, 1, furLt);
    // bushy tail with a white tip over the cloak
    box(33, 42, 5, 6, fur); box(33, 46, 5, 2, white); box(33, 44, 5, 1, furDk);
    // limbs with dark paws
    fillGroup(RARM, fur); fillGroup(LARM, fur);
    lowerFill(RARM, 3, furDk); lowerFill(LARM, 3, furDk);
    fillGroup(RLEG, fur); fillGroup(LLEG, fur);
    lowerFill(RLEG, 3, furDk); lowerFill(LLEG, 3, furDk);
  }
  function templatePip() {
    var skin = hexToRgb('#5EC47E'), skinDk = hexToRgb('#3D9A63'), shellC = hexToRgb('#3D6830');
    var cell = hexToRgb('#2A5538'), rim = hexToRgb('#2A5538'), plastron = hexToRgb('#B8E8CA');
    var plastronDk = hexToRgb('#8FCBA8'), dark = [22, 58, 36];
    clearData();
    fillGroup(HEAD, skin);
    box(8, 8, 8, 1, skinDk);
    facePixel(10, 10, skinDk); facePixel(13, 10, skinDk);
    facePixel(10, 11, [245, 245, 240]); facePixel(10, 12, dark); facePixel(11, 12, dark);
    facePixel(13, 11, [245, 245, 240]); facePixel(13, 12, dark); facePixel(14, 12, dark);
    facePixel(11, 14, dark); facePixel(12, 14, dark);
    facePixel(9, 13, plastron); facePixel(14, 13, plastron);
    // plastron belly with segment lines
    fillGroup(BODY, skin); box(20, 22, 8, 9, plastron);
    box(20, 25, 8, 1, plastronDk); box(20, 28, 8, 1, plastronDk); box(23, 22, 1, 9, plastronDk);
    // mossy shell on the back/sides with a rim and cells
    fillRect(JACKET.back, shellC); fillRect(JACKET.right, shellC); fillRect(JACKET.left, shellC); fillRect(JACKET.top, shellC);
    box(32, 36, 8, 1, rim); box(32, 47, 8, 1, rim); box(32, 36, 1, 12, rim); box(39, 36, 1, 12, rim);
    box(34, 38, 2, 2, cell); box(37, 38, 2, 2, cell); box(35, 41, 3, 2, cell); box(34, 44, 2, 2, cell); box(37, 44, 2, 2, cell);
    // limbs
    fillGroup(RARM, skin); fillGroup(LARM, skin);
    lowerFill(RARM, 3, skinDk); lowerFill(LARM, 3, skinDk);
    fillGroup(RLEG, skin); fillGroup(LLEG, skin);
    lowerFill(RLEG, 3, skinDk); lowerFill(LLEG, 3, skinDk);
  }
  function templateStardust() {
    var gold = hexToRgb('#FFC733'), core = hexToRgb('#FFE566'), edge = hexToRgb('#FF9800');
    var sparkle = hexToRgb('#FFF4B8'), deep = hexToRgb('#E07800');
    clearData();
    fillGroup(HEAD, gold);
    // forehead star + glowing eyes
    facePixel(11, 9, sparkle); facePixel(12, 9, sparkle); facePixel(11, 10, sparkle);
    facePixel(10, 11, sparkle); facePixel(10, 12, sparkle); facePixel(13, 11, sparkle); facePixel(13, 12, sparkle);
    facePixel(10, 13, core); facePixel(13, 13, core);
    facePixel(11, 14, edge); facePixel(12, 14, edge);
    facePixel(9, 12, core); facePixel(14, 12, core);
    // glowing body with a bright core and constellation sparkles
    fillGroup(BODY, gold);
    box(16, 20, 24, 1, core); box(16, 21, 24, 1, tint(gold, 0.16)); box(16, 29, 24, 1, deep);
    box(22, 23, 4, 4, core); facePixel(23, 24, sparkle); facePixel(24, 25, sparkle);
    facePixel(22, 27, sparkle); facePixel(26, 24, sparkle); facePixel(21, 23, sparkle); facePixel(26, 28, sparkle);
    fillGroup(RARM, gold); fillGroup(LARM, gold);
    lowerFill(RARM, 2, edge); lowerFill(LARM, 2, edge);
    fillGroup(RLEG, edge); fillGroup(LLEG, edge);
    lowerFill(RLEG, 2, deep); lowerFill(LLEG, 2, deep);
    // glowing halo + floating sparkles on the outer layer
    fillRect(HAT.top, core); facePixel(43, 1, sparkle); facePixel(46, 4, sparkle);
    facePixel(34, 9, sparkle); facePixel(37, 13, sparkle); facePixel(51, 9, sparkle); facePixel(54, 12, sparkle); facePixel(58, 10, sparkle);
    // sparkle trail down the back
    fillRect(JACKET.back, tint(gold, 0.1)); facePixel(35, 40, sparkle); facePixel(38, 44, sparkle); facePixel(33, 46, sparkle);
  }
  function templateEcho() {
    var skin = hexToRgb('#F2A8BC'), skinLt = hexToRgb('#F8C6D4'), gill = hexToRgb('#FF90A8');
    var gillDk = hexToRgb('#E0708C'), cloak = hexToRgb('#2D6B3A'), cloakDk = hexToRgb('#1F4E2A');
    var eye = hexToRgb('#5B2D8A'), brass = hexToRgb('#B8860B'), brassLt = hexToRgb('#E0B040');
    var white = [245, 245, 245];
    clearData();
    fillGroup(HEAD, skin);
    // axolotl gills: frilly fronds around the sides and back (outer layer)
    fillRect(HAT.right, gill); fillRect(HAT.left, gill); fillRect(HAT.back, gill);
    box(32, 9, 8, 1, gillDk); box(48, 9, 8, 1, gillDk); box(56, 9, 8, 1, gillDk);
    box(32, 13, 8, 1, gillDk); box(48, 13, 8, 1, gillDk); box(56, 13, 8, 1, gillDk);
    facePixel(33, 8, gillDk); facePixel(38, 8, gillDk); facePixel(49, 8, gillDk); facePixel(54, 8, gillDk);
    box(42, 0, 4, 2, gill); box(43, 0, 2, 1, gillDk);        // little head fin
    box(0, 10, 1, 4, gill); box(16, 10, 1, 4, gill);
    // face
    facePixel(10, 10, skinLt); facePixel(13, 10, skinLt);
    facePixel(10, 11, white); facePixel(10, 12, eye); facePixel(13, 11, white); facePixel(13, 12, eye);
    facePixel(9, 13, skinLt); facePixel(14, 13, skinLt);
    facePixel(11, 14, tint(skin, -0.35)); facePixel(12, 14, tint(skin, -0.35));
    // dark green cloak with a brass compass on the chest
    fillGroup(BODY, cloak); box(16, 20, 24, 1, cloakDk);
    facePixel(23, 22, brass); facePixel(22, 23, brass); facePixel(24, 23, brass);
    facePixel(22, 25, brass); facePixel(24, 25, brass); facePixel(23, 26, brass);
    facePixel(23, 23, brassLt); facePixel(23, 24, tint(brass, -0.35)); facePixel(23, 25, brassLt);
    // hood/cape on the outer layer + a little tail fin
    fillRect(JACKET.back, cloakDk); fillRect(JACKET.top, cloakDk); fillRect(JACKET.right, cloakDk); fillRect(JACKET.left, cloakDk);
    box(34, 44, 4, 4, gill); box(35, 47, 2, 1, gillDk);
    // limbs: pink skin with cloak sleeves and boots
    fillGroup(RARM, skin); fillGroup(LARM, skin);
    lowerFill(RARM, 3, cloak); lowerFill(LARM, 3, cloak);
    fillGroup(RLEG, skin); fillGroup(LLEG, skin);
    lowerFill(RLEG, 3, cloakDk); lowerFill(LLEG, 3, cloakDk);
  }

  var TEMPLATES = [
    { id: 'stardust',   label: 'Stardust',   fn: templateStardust },
    { id: 'lumo',       label: 'Lumo',       fn: templateLumo },
    { id: 'ember',      label: 'Ember',      fn: templateEmber },
    { id: 'pip',        label: 'Pip',        fn: templatePip },
    { id: 'echo',       label: 'Echo',       fn: templateEcho },
    { id: 'superhero',  label: 'Superhero',  fn: templateSuperhero },
    { id: 'dino',       label: 'Dino',       fn: templateDino },
    { id: 'space',      label: 'Space',      fn: templateSpace },
    { id: 'classic',    label: 'Classic',    fn: templateClassic },
    { id: 'zombie',     label: 'Zombie',     fn: templateZombie },
    { id: 'robot',      label: 'Robot',      fn: templateRobot },
    { id: 'knight',     label: 'Knight',     fn: templateKnight },
    { id: 'wizard',     label: 'Wizard',     fn: templateWizard },
    { id: 'astronaut',  label: 'Astronaut',  fn: templateAstronaut },
    { id: 'fox',        label: 'Fox',        fn: templateFox },
    { id: 'surprise',   label: 'Surprise',   fn: templateSurprise },
    { id: 'blank',      label: 'Blank',      fn: templateBlank }
  ];
  // Guided starters keep the crayon inside the character. The mask is built
  // from the opaque template pixels, then these detail rects are protected.
  var TEMPLATE_MASKS = {
    superhero: { block: [[10, 12, 2, 2], [13, 12, 2, 2]] },
    dino:      { block: [[10, 11, 2, 2], [13, 11, 2, 2], [11, 13, 2, 2]] },
    space:     { block: [[8, 8, 8, 1], [8, 15, 8, 1]] },
    knight:    { block: [[9, 12, 6, 2], [21, 22, 6, 1], [23, 20, 2, 5]] }
  };
  function markTemplate(id) {
    Array.prototype.forEach.call(document.querySelectorAll('.ms-template-btn, .ms-starter'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-template') === id);
    });
  }
  function applyTemplate(id) {
    var t = TEMPLATES.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    pushUndo();
    if (SKIN_IMAGES[id] && SKIN_IMAGES[id].complete && SKIN_IMAGES[id].naturalWidth) {
      drawImageToData(SKIN_IMAGES[id]);   // real hand-painted skin art, if supplied
    } else {
      t.fn();
    }
    buildMaskFromTemplate(id);
    _lastTouchTap = { part: null, t: 0, x: 0, y: 0, painted: false, undoLenBefore: 0 };
    renderAll(); scheduleAutosave();
    markTemplate(id);
    setGuideCharacter(CHAR_VOICE[id] ? id : null);
    try { if (window.ToolAnalytics && ToolAnalytics.event) ToolAnalytics.event('template_used', id); } catch (e) {}
    toast(t.label + (paintMask ? ' ready. Colour inside the lines.' : ' base applied'));
    playPop();
  }

  // Shared builder so the side "Dress up" grid and the on-stage starter strip
  // show the same miniature plus label.
  function makeTemplateButton(t, className) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = className || 'ms-template-btn';
    b.setAttribute('data-template', t.id);
    b.setAttribute('aria-label', t.label + ' starter skin');
    var cv = document.createElement('canvas');
    cv.width = 32; cv.height = 64;
    var saved = data;
    data = new Uint8ClampedArray(SIZE * SIZE * 4);
    try {
      t.fn();
      drawFrontView(skinCanvasFromData(), cv.getContext('2d'), 2, 0, 0);
    } finally {
      data = saved;
    }
    var label = document.createElement('span');
    label.textContent = t.label;
    b.appendChild(cv);
    b.appendChild(label);
    b.addEventListener('click', function () { applyTemplate(t.id); });
    return b;
  }

  // #2: a one-tap "Pick a toy" strip on the stage so a first-timer never has to
  // find the starter grid inside the More sheet.
  var STARTER_IDS = ['stardust', 'lumo', 'ember', 'pip', 'echo', 'superhero', 'dino', 'surprise'];
  function buildStarters() {
    var row = document.getElementById('msStartersRow');
    if (!row || row.getAttribute('data-built') === '1') return;
    STARTER_IDS.forEach(function (id) {
      var t = TEMPLATES.filter(function (x) { return x.id === id; })[0];
      if (!t) return;
      row.appendChild(makeTemplateButton(t, 'ms-starter'));
    });
    row.setAttribute('data-built', '1');
  }
  function updateStartersVisibility() {
    var wrap = document.getElementById('msStarters');
    if (!wrap) return;
    var show = state.mode === 'kid';
    if (show) wrap.removeAttribute('hidden'); else wrap.setAttribute('hidden', '');
  }

  // ---- rendering ----------------------------------------------------------
  function syncOffscreen() {
    offCtx.clearRect(0, 0, SIZE, SIZE);
    try { offCtx.putImageData(makeImageData(), 0, 0); }
    catch (e) { /* putImageData unavailable */ }
  }
  function makeImageData() {
    var img;
    try { img = new ImageData(SIZE, SIZE); }
    catch (e) { img = offCtx.createImageData(SIZE, SIZE); }
    var d = img.data;
    for (var i = 0; i < d.length; i++) d[i] = data[i];
    return img;
  }

  function repaintPixels() {
    syncOffscreen();
    skinCtx.imageSmoothingEnabled = false;
    skinCtx.clearRect(0, 0, skinCanvas.width, skinCanvas.height);
    skinCtx.drawImage(off, 0, 0, SIZE, SIZE, 0, 0, skinCanvas.width, skinCanvas.height);
    renderMini();
  }

  // ---- front-view preview (mini player + base skin thumbnails) -------------
  var miniCanvas = document.getElementById('msMini');

  function drawFrontView(src, ctx, scale, ox, oy) {
    ctx.imageSmoothingEnabled = false;
    // one skin pixel is one unit; the front view is 16 wide by 32 tall
    var parts = [
      { r: RARM.front,     x: 0,  y: 8,  w: 4, h: 12 },
      { r: LARM.front,     x: 12, y: 8,  w: 4, h: 12 },
      { r: RLEG.front,     x: 4,  y: 20, w: 4, h: 12 },
      { r: LLEG.front,     x: 8,  y: 20, w: 4, h: 12 },
      { r: RARM_OUT.front, x: 0,  y: 8,  w: 4, h: 12 },
      { r: LARM_OUT.front, x: 12, y: 8,  w: 4, h: 12 },
      { r: RLEG_OUT.front, x: 4,  y: 20, w: 4, h: 12 },
      { r: LLEG_OUT.front, x: 8,  y: 20, w: 4, h: 12 },
      { r: HEAD.front,     x: 4,  y: 0,  w: 8, h: 8 },
      { r: BODY.front,     x: 4,  y: 8,  w: 8, h: 12 },
      { r: HAT.front,      x: 4,  y: 0,  w: 8, h: 8 },
      { r: JACKET.front,   x: 4,  y: 8,  w: 8, h: 12 }
    ];
    parts.forEach(function (p) {
      var r = p.r;
      ctx.drawImage(src, r[0], r[1], r[2], r[3],
        ox + p.x * scale, oy + p.y * scale, p.w * scale, p.h * scale);
    });
  }

  function renderMini() {
    if (!miniCanvas || !miniCanvas.getContext) return;
    var ctx = miniCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, miniCanvas.width, miniCanvas.height);
    drawFrontView(off, ctx, 2, (miniCanvas.width - 32) / 2, 0);
  }

  function skinCanvasFromData() {
    var c = document.createElement('canvas');
    c.width = c.height = SIZE;
    var cx = c.getContext('2d');
    try { cx.putImageData(makeImageData(), 0, 0); } catch (e) {}
    return c;
  }

  var PART_LABELS = [
    { name: 'HEAD',     label: 'Head',     color: '#6fe6dc' },
    { name: 'HAT',      label: 'Hat',      color: '#6fe6dc' },
    { name: 'BODY',     label: 'Body',     color: '#7cb342' },
    { name: 'JACKET',   label: 'Jacket',   color: '#7cb342' },
    { name: 'RARM',     label: 'R.Arm',    color: '#e8c34a' },
    { name: 'LARM',     label: 'L.Arm',    color: '#e8c34a' },
    { name: 'RLEG',     label: 'R.Leg',    color: '#e07a6b' },
    { name: 'LLEG',     label: 'L.Leg',    color: '#e07a6b' },
    { name: 'RARM_OUT', label: 'R.Sleeve', color: '#c8a030' },
    { name: 'LARM_OUT', label: 'L.Sleeve', color: '#c8a030' },
    { name: 'RLEG_OUT', label: 'R.Trousers', color: '#b05040' },
    { name: 'LLEG_OUT', label: 'L.Trousers', color: '#b05040' }
  ];

  var gridCache = document.createElement('canvas');
  function buildGridCache() {
    var px = effectiveScale();
    gridCache.width  = SIZE * px;
    gridCache.height = SIZE * px;
    var c = gridCache.getContext('2d');
    c.clearRect(0, 0, gridCache.width, gridCache.height);

    // highlighted part fill (3D hover)
    if (highlightedPart) {
      var hg = null;
      for (var hi = 0; hi < PART_GROUPS.length; hi++) {
        if (PART_GROUPS[hi].name === highlightedPart) { hg = PART_GROUPS[hi].g; break; }
      }
      if (hg) {
        c.fillStyle = 'rgba(111,230,220,0.18)';
        FACE_NAMES.forEach(function (fn) {
          var r = hg[fn];
          c.fillRect(r[0] * px, r[1] * px, r[2] * px, r[3] * px);
        });
      }
    }

    if (!state.showGrid) {
      // still draw labels if enabled, then return
      if (state.showLabels) drawLabels(c, px);
      return;
    }
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(255,255,255,0.08)';
    c.beginPath();
    for (var i = 1; i < SIZE; i++) {
      c.moveTo(i * px + 0.5, 0); c.lineTo(i * px + 0.5, SIZE * px);
      c.moveTo(0, i * px + 0.5); c.lineTo(SIZE * px, i * px + 0.5);
    }
    c.stroke();
    c.strokeStyle = 'rgba(111,230,220,0.35)';
    ALL_RECTS.forEach(function (r) {
      c.strokeRect(r[0] * px + 0.5, r[1] * px + 0.5, r[2] * px - 1, r[3] * px - 1);
    });
    if (state.showLabels) drawLabels(c, px);
  }

  function drawLabels(c, px) {
    var groupMap = {};
    PART_LABELS.forEach(function (pl) {
      for (var gi = 0; gi < PART_GROUPS.length; gi++) {
        if (PART_GROUPS[gi].name === pl.name) { groupMap[pl.name] = PART_GROUPS[gi].g; break; }
      }
    });
    var fs = Math.max(8, Math.round(px * 1.1));
    c.font = 'bold ' + fs + 'px sans-serif';
    c.textBaseline = 'top';
    PART_LABELS.forEach(function (pl) {
      var g = groupMap[pl.name];
      if (!g) return;
      // label above the front face
      var r = g.front;
      var cx = (r[0] + r[2] / 2) * px;
      var cy = r[1] * px - fs - 2;
      if (cy < 0) cy = r[1] * px + 2;
      c.fillStyle = 'rgba(0,0,0,0.55)';
      var tw = c.measureText(pl.label).width;
      c.fillRect(cx - tw / 2 - 2, cy - 1, tw + 4, fs + 2);
      c.fillStyle = pl.color;
      c.fillText(pl.label, cx - tw / 2, cy);
    });
  }

  // ---- view pan / zoom -------------------------------------------------------
  function applyViewTransform() {
    var wrap = document.getElementById('msCanvasWrap');
    if (!wrap) return;
    wrap.style.transform = 'translate(' + viewPanX + 'px,' + viewPanY + 'px) scale(' + viewScale + ')';
  }

  function clampPan() {
    if (viewScale <= 1) { viewPanX = 0; viewPanY = 0; return; }
    var stage = document.getElementById('msPaintStage');
    if (!stage) return;
    var hw = stage.clientWidth  * (viewScale - 1) / 2;
    var hh = stage.clientHeight * (viewScale - 1) / 2;
    viewPanX = Math.max(-hw, Math.min(hw, viewPanX));
    viewPanY = Math.max(-hh, Math.min(hh, viewPanY));
  }

  function setViewScale(s, ox, oy) {
    var stage = document.getElementById('msPaintStage');
    var sw = stage ? stage.clientWidth  : 300;
    var sh = stage ? stage.clientHeight : 300;
    ox = (ox !== undefined) ? ox : sw / 2;
    oy = (oy !== undefined) ? oy : sh / 2;
    var old = viewScale;
    viewScale = Math.max(1, Math.min(8, s));
    var ratio = viewScale / old;
    viewPanX = (ox - sw / 2) * (1 - ratio) + ratio * viewPanX;
    viewPanY = (oy - sh / 2) * (1 - ratio) + ratio * viewPanY;
    if (viewScale <= 1) { viewPanX = 0; viewPanY = 0; }
    clampPan();
    applyViewTransform();
    var rvBtn = document.getElementById('msViewReset');
    if (rvBtn) rvBtn.style.display = viewScale > 1 ? '' : 'none';
  }

  var currentPart = 'WHOLE';

  function updatePartButtons(key) {
    currentPart = key || '';
    Array.prototype.forEach.call(document.querySelectorAll('.ms-part-btn'), function (b) {
      var on = b.getAttribute('data-part') === key;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  // Zoom the paint stage onto one body part so each skin pixel is finger-sized.
  function focusPart(key) {
    var stage = document.getElementById('msPaintStage');
    if (!stage) return;
    if (!key || key === 'WHOLE') {
      viewScale = 1; viewPanX = 0; viewPanY = 0;
      applyViewTransform();
      updatePartButtons('WHOLE');
      var resetWhole = document.getElementById('msViewReset');
      if (resetWhole) resetWhole.style.display = 'none';
      return;
    }
    var partName = key === 'ARMS' ? 'RARM' : key === 'LEGS' ? 'RLEG' : key;
    var group = PART_MAP[partName];
    if (!group || !group.front) return;
    var r = group.front;
    var sw = stage.clientWidth || 300, sh = stage.clientHeight || 300;
    var base = sw / SIZE;
    var fit = Math.min(sw / (r[2] * base), sh / (r[3] * base)) * 0.9;
    var sc = Math.max(1, Math.min(8, fit));
    viewScale = sc;
    var cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
    viewPanX = -(cx / SIZE - 0.5) * sw * sc;
    viewPanY = -(cy / SIZE - 0.5) * sh * sc;
    clampPan();
    applyViewTransform();
    updatePartButtons(key);
    var resetBtn = document.getElementById('msViewReset');
    if (resetBtn) resetBtn.style.display = sc > 1 ? '' : 'none';
  }

  function startGesture() {
    var pts = Array.from(_ptrs.values());
    if (pts.length < 2) return;
    var a = pts[0], b = pts[1];
    _gesture = {
      dist0: Math.hypot(b.x - a.x, b.y - a.y) || 1,
      scale0: viewScale,
      mid0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    };
    updatePartButtons(null);
  }

  function initCanvasPanZoom() {
    var stage = document.getElementById('msPaintStage');
    if (!stage) return;

    // Ctrl+scroll → view zoom
    stage.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      var rect = stage.getBoundingClientRect();
      setViewScale(viewScale * (e.deltaY > 0 ? 0.8 : 1.25), e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });

    // Right-click drag → pan
    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 2 || e.pointerType === 'touch') return;
      e.preventDefault();
      _vpPanning = true;
      _vpPanLast.x = e.clientX; _vpPanLast.y = e.clientY;
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    });
    stage.addEventListener('pointermove', function (e) {
      if (!_vpPanning) return;
      viewPanX += e.clientX - _vpPanLast.x;
      viewPanY += e.clientY - _vpPanLast.y;
      _vpPanLast.x = e.clientX; _vpPanLast.y = e.clientY;
      clampPan(); applyViewTransform();
    });
    stage.addEventListener('pointerup',   function (e) { if (e.button === 2) _vpPanning = false; });
    stage.addEventListener('pointercancel', function () { _vpPanning = false; });
    stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // Touch: one finger paints, two fingers pinch to zoom and pan. Capture phase
    // so the gesture is recognised before the canvas starts a stroke.
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      _ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (_ptrs.size >= 2) {
        e.preventDefault();
        cancelStroke();
        startGesture();
      }
    }, true);

    stage.addEventListener('pointermove', function (e) {
      if (!_ptrs.has(e.pointerId)) return;
      _ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!_gesture) return;
      e.preventDefault();
      var pts = Array.from(_ptrs.values());
      if (pts.length < 2) return;
      var a = pts[0], b = pts[1];
      var dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      var mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      var rect = stage.getBoundingClientRect();
      setViewScale(_gesture.scale0 * (dist / _gesture.dist0), mid.x - rect.left, mid.y - rect.top);
      viewPanX += mid.x - _gesture.mid0.x;
      viewPanY += mid.y - _gesture.mid0.y;
      clampPan(); applyViewTransform();
      _gesture.mid0 = mid;
    }, true);

    function releasePointer(e) {
      if (!_ptrs.has(e.pointerId)) return;
      _ptrs.delete(e.pointerId);
      if (_ptrs.size < 2) _gesture = null;
      if (e.type === 'pointercancel' && e.pointerId === activePointerId) cancelStroke();
    }
    stage.addEventListener('pointerup', releasePointer, true);
    stage.addEventListener('pointercancel', releasePointer, true);
    window.addEventListener('blur', function () {
      _ptrs.clear(); _gesture = null; cancelStroke();
    });
  }

  // ---- named skin gallery ----------------------------------------------------
  function loadSkinSlots() {
    try {
      var s = localStorage.getItem(LS_SLOTS_KEY);
      if (s) skinSlots = JSON.parse(s).slice(0, SKIN_SLOTS);
    } catch (e) { skinSlots = []; }
  }
  function saveSkinSlots() {
    try { localStorage.setItem(LS_SLOTS_KEY, JSON.stringify(skinSlots)); } catch (e) {}
  }
  function saveToSlot(name, slotIdx) {
    syncOffscreen();
    var url = off.toDataURL('image/png');
    if (slotIdx >= 0 && slotIdx < skinSlots.length) {
      skinSlots[slotIdx].url = url;
      skinSlots[slotIdx].name = name;
    } else {
      if (skinSlots.length >= SKIN_SLOTS) skinSlots.shift();
      skinSlots.push({ name: name, url: url });
    }
    saveSkinSlots();
    renderSkinGallery();
    toast('Saved to gallery');
  }
  function loadFromSlot(slotIdx) {
    if (!skinSlots[slotIdx]) return;
    var img = new Image();
    img.onload = function () { importImage(img); };
    img.src = skinSlots[slotIdx].url;
    closeSkinModal();
  }
  function deleteSlot(slotIdx) {
    skinSlots.splice(slotIdx, 1);
    saveSkinSlots();
    renderSkinGallery();
  }
  function renderSkinGallery() {
    var grid = document.getElementById('msSkinGalleryGrid');
    if (!grid) return;
    grid.innerHTML = '';
    skinSlots.forEach(function (slot, i) {
      var card = document.createElement('div');
      card.className = 'ms-skin-slot';
      var img = document.createElement('img');
      img.src = slot.url; img.width = 64; img.height = 64;
      var nameIn = document.createElement('input');
      nameIn.type = 'text'; nameIn.className = 'ms-text-input'; nameIn.value = slot.name;
      nameIn.addEventListener('change', function () { skinSlots[i].name = nameIn.value; saveSkinSlots(); });
      var btns = document.createElement('div');
      btns.className = 'ms-grid2'; btns.style.marginTop = '6px';
      var lb = document.createElement('button');
      lb.className = 'ms-btn primary'; lb.textContent = 'Load'; lb.type = 'button';
      lb.addEventListener('click', function () { loadFromSlot(i); });
      var db = document.createElement('button');
      db.className = 'ms-btn danger'; db.textContent = 'Del'; db.type = 'button';
      db.addEventListener('click', function () { deleteSlot(i); });
      btns.appendChild(lb); btns.appendChild(db);
      card.appendChild(img); card.appendChild(nameIn); card.appendChild(btns);
      grid.appendChild(card);
    });
    if (skinSlots.length < SKIN_SLOTS) {
      var newCard = document.createElement('div');
      newCard.className = 'ms-skin-slot ms-skin-new';
      var sb = document.createElement('button');
      sb.className = 'ms-btn primary'; sb.textContent = '+ Save current skin';
      sb.type = 'button'; sb.style.width = '100%';
      sb.addEventListener('click', function () {
        var n = prompt('Name this skin:', 'Skin ' + (skinSlots.length + 1));
        if (n !== null) saveToSlot(n || ('Skin ' + (skinSlots.length + 1)), -1);
      });
      newCard.appendChild(sb);
      grid.appendChild(newCard);
    }
  }
  function openSkinModal() {
    loadSkinSlots();
    renderSkinGallery();
    var m = document.getElementById('msSkinModal');
    if (m) { m.classList.add('open'); skinModalOpen = true; }
  }
  function closeSkinModal() {
    var m = document.getElementById('msSkinModal');
    if (m) { m.classList.remove('open'); skinModalOpen = false; }
  }

  var hover = { x: -1, y: -1 };
  function renderOverlay() {
    var px = effectiveScale();
    overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    if (gridCache.width) overlayCtx.drawImage(gridCache, 0, 0);
    if (hover.x >= 0 && hover.y >= 0) {
      overlayCtx.strokeStyle = '#ffffff';
      overlayCtx.lineWidth = 2;
      var s = px * Math.max(1, state.brush);
      var ox = hover.x - Math.floor(state.brush / 2);
      var oy = hover.y - Math.floor(state.brush / 2);
      overlayCtx.strokeRect(ox * px + 1, oy * px + 1, s - 2, s - 2);
      // symmetry ghost
      if (state.symmetry) {
        var sp = symmetricPixel(hover.x, hover.y);
        if (sp) {
          overlayCtx.strokeStyle = 'rgba(111,230,220,0.7)';
          var sox = sp[0] - Math.floor(state.brush / 2);
          var soy = sp[1] - Math.floor(state.brush / 2);
          overlayCtx.strokeRect(sox * px + 1, soy * px + 1, s - 2, s - 2);
        }
      }
    }
  }

  function renderAll() {
    repaintPixels();
    buildGridCache();
    renderOverlay();
    updateTexture();
  }

  // ---- magnifier lens (touch precision) ------------------------------------
  var _isTouchDraw = false;

  function showMagnifier(clientX, clientY, pixelX, pixelY) {
    if (!magnifier || !magCtx || !magCanvas) return;
    var HALF = 5; // show 11x11 pixel region around the touch point
    magCtx.imageSmoothingEnabled = false;
    magCtx.clearRect(0, 0, magCanvas.width, magCanvas.height);
    // checkerboard background for transparent pixels
    for (var gy = 0; gy < magCanvas.height; gy += 8) {
      for (var gx = (gy / 8 % 2 === 0 ? 0 : 8); gx < magCanvas.width; gx += 16) {
        magCtx.fillStyle = '#1e1e24'; magCtx.fillRect(gx, gy, 8, 8);
      }
    }
    // draw zoomed skin region from the offscreen 64x64 canvas
    var srcX = pixelX - HALF, srcY = pixelY - HALF;
    var srcW = HALF * 2 + 1, srcH = HALF * 2 + 1;
    magCtx.drawImage(off, srcX, srcY, srcW, srcH, 0, 0, magCanvas.width, magCanvas.height);
    // crosshair on the active pixel
    var pxSize = Math.round(magCanvas.width / srcW);
    var cx = Math.floor(magCanvas.width / 2 - pxSize / 2);
    var cy = Math.floor(magCanvas.height / 2 - pxSize / 2);
    magCtx.strokeStyle = 'rgba(255,255,255,0.9)';
    magCtx.lineWidth = 1.5;
    magCtx.strokeRect(cx + 0.5, cy + 0.5, pxSize - 1, pxSize - 1);
    // position lens above the finger, clamped to viewport
    var lensSize = 96;
    var lx = clientX - lensSize / 2;
    var ly = clientY - lensSize - 20;
    lx = Math.max(8, Math.min(window.innerWidth - lensSize - 8, lx));
    ly = Math.max(8, ly);
    magnifier.style.left = lx + 'px';
    magnifier.style.top  = ly + 'px';
    magnifier.style.display = 'block';
  }

  function hideMagnifier() {
    if (magnifier) magnifier.style.display = 'none';
    _isTouchDraw = false;
  }

  // ---- pointer painting ---------------------------------------------------
  function eventToPixel(e) {
    var rect = overlayCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    var x = Math.floor((e.clientX - rect.left) / rect.width * SIZE);
    var y = Math.floor((e.clientY - rect.top) / rect.height * SIZE);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return null;
    return [x, y];
  }

  // ---- pointer bookkeeping ------------------------------------------------
  // One active pointer paints. A second finger turns the gesture into pinch/pan
  // and the in-progress stroke is rolled back, so zooming never damages a skin.
  var _ptrs = new Map();
  var _gesture = null;
  var _handPanning = false, _handLast = { x: 0, y: 0 };
  var drawing = false, lastPt = null, strokeDirty = false, activePointerId = null;

  function beginStroke(e) {
    var p = eventToPixel(e);
    if (!p) return;
    if (e.pointerType === 'touch') { _isTouchDraw = true; e.preventDefault(); }
    if (state.tool === 'hand') {
      _handPanning = true;
      _handLast.x = e.clientX; _handLast.y = e.clientY;
      activePointerId = e.pointerId;
      overlayCanvas.style.cursor = 'grabbing';
      try { overlayCanvas.setPointerCapture(e.pointerId); } catch (err) {}
      return;
    }
    if (state.tool === 'eyedropper') {
      pickFromPixel(p[0], p[1]);
      if (_isTouchDraw) showMagnifier(e.clientX, e.clientY, p[0], p[1]);
      return;
    }
    if (!maskAllows(p[0], p[1])) { blockedFeedback(); return; }
    pushUndo();
    drawing = true;
    strokeDirty = true;
    activePointerId = e.pointerId;
    lastPt = p;
    if (state.tool === 'fill') fillAt(p[0], p[1]);
    else paintDot(p[0], p[1]);
    hover.x = p[0]; hover.y = p[1];
    repaintPixels(); renderOverlay(); updateTexture();
    if (state.tool === 'eraser') playSquish(); else playPop();
    if (_isTouchDraw) showMagnifier(e.clientX, e.clientY, p[0], p[1]);
    try { overlayCanvas.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function cancelStroke() {
    _handPanning = false;
    if (!drawing) return;
    if (undoStack.length) data = undoStack.pop();
    drawing = false; lastPt = null; strokeDirty = false; activePointerId = null;
    hideMagnifier();
    renderAll(); updateUndoButtons();
  }
  function moveStroke(e) {
    if (_gesture) return;
    if (_handPanning) {
      e.preventDefault();
      viewPanX += e.clientX - _handLast.x;
      viewPanY += e.clientY - _handLast.y;
      _handLast.x = e.clientX; _handLast.y = e.clientY;
      clampPan(); applyViewTransform();
      return;
    }
    if (e.pointerType === 'touch' && drawing && e.pointerId !== activePointerId) return;
    if (e.pointerType === 'touch' && drawing) e.preventDefault();
    var p = eventToPixel(e);
    if (!p) { hover.x = -1; hover.y = -1; renderOverlay(); return; }
    hover.x = p[0]; hover.y = p[1];
    if (drawing && state.tool !== 'fill' && state.tool !== 'eyedropper') {
      var from = lastPt || p;
      paintLine(from[0], from[1], p[0], p[1]);
      lastPt = p;
      repaintPixels(); updateTexture();
    }
    renderOverlay();
    if (_isTouchDraw) showMagnifier(e.clientX, e.clientY, p[0], p[1]);
  }
  function endStroke() {
    if (drawing && strokeDirty) { scheduleAutosave(); }
    _handPanning = false;
    drawing = false; lastPt = null; strokeDirty = false; activePointerId = null;
    overlayCanvas.style.cursor = state.tool === 'hand' ? 'grab' : state.tool === 'eyedropper' ? 'copy' : state.tool === 'eraser' ? 'cell' : 'crosshair';
    hideMagnifier();
  }

  overlayCanvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // A second touch means pinch/pan, not a stroke.
    if (e.pointerType === 'touch' && (_ptrs.size >= 2 || _gesture)) return;
    beginStroke(e);
  });
  overlayCanvas.addEventListener('pointermove', moveStroke);
  overlayCanvas.addEventListener('pointerup', function (e) {
    if (e.pointerId === activePointerId || e.pointerType !== 'touch') endStroke();
  });
  overlayCanvas.addEventListener('pointercancel', endStroke);
  overlayCanvas.addEventListener('pointerleave', function () { hover.x = -1; hover.y = -1; renderOverlay(); });

  function pickFromPixel(x, y) {
    var c = getPixel(x, y);
    if (c[3] === 0) { toast('That pixel is clear'); return; }
    var hex = rgbToHex(c[0], c[1], c[2]);
    setColor(hex);
    toast('Picked ' + hex.toUpperCase());
  }

  // ---- colour + tools UI --------------------------------------------------
  function setColor(hex) {
    state.color = hex;
    state.rgba = hexToRgb(hex).concat([255]);
    if (colorInput) colorInput.value = hex;
    if (colorVal) colorVal.textContent = hex.toUpperCase();
    highlightSwatch(hex);
    if (state.stamp) clearStamp();
    if (state.tool === 'eraser' || state.tool === 'eyedropper') setTool('pencil');
    addToHistory(hex);
    updateHslSliders();
    renderTones(hex);
  }
  function highlightSwatch(hex) {
    var want = String(hex || '').toLowerCase();
    Array.prototype.forEach.call(document.querySelectorAll('.ms-swatch, .ms-crayon'), function (b) {
      b.classList.toggle('on', (b.getAttribute('data-color') || '').toLowerCase() === want);
    });
  }
  function setTool(name) {
    state.tool = name;
    Array.prototype.forEach.call(toolGrid.children, function (b) {
      b.classList.toggle('on', b.getAttribute('data-tool') === name);
    });
    if (name === 'eraser') {
      state.rgba = [0, 0, 0, 0];
    } else if (name === 'pencil' || name === 'fill') {
      state.rgba = hexToRgb(state.color).concat([255]);
    }
    Array.prototype.forEach.call(document.querySelectorAll('.ms-strip-btn[data-tool]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tool') === name);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.ms-kid-tool[data-tool]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tool') === name);
    });
    overlayCanvas.style.cursor = name === 'eyedropper' ? 'copy' : name === 'eraser' ? 'cell' : name === 'hand' ? 'grab' : 'crosshair';
    if (name !== 'hand') _handPanning = false;
    updateEmberLine();
  }

  var EMBER_LINES = {
    pencil: 'tap the player to paint. Drag to turn it around.',
    fill: 'tap a part to fill it with your colour.',
    shade: 'drag over a part to add shadows.',
    light: 'drag over a part to add highlights.',
    eraser: 'tap to rub the colour away.',
    eyedropper: 'tap a colour to copy it.',
    hand: 'drag to move the flat picture.'
  };
  // Each character has a voice line shown in the guide card when their starter
  // is picked, so the cast feels like part of making the skin.
  var CHAR_VOICE = {
    ember:    { name: 'Ember',    img: '../games/chars/ember.png',    line: 'tap a colour, then tap your tiger to paint. Drag to turn it.' },
    lumo:     { name: 'Lumo',     img: '../games/chars/lumo.png',     line: 'take it one step at a time. Try painting the head first.' },
    pip:      { name: 'Pip',      img: '../games/chars/pip.png',      line: 'give it a go. Oops fixes any mistake, and Wash starts again.' },
    stardust: { name: 'Stardust', img: '../games/chars/stardust.png', line: 'add a sparkle and make it your own.' },
    echo:     { name: 'Echo',     img: '../games/chars/echo.png',     line: 'look at it, then try one small change to make it better.' }
  };
  var _voiceChar = null;
  function setGuideCharacter(id) {
    _voiceChar = id && CHAR_VOICE[id] ? id : null;
    var v = _voiceChar ? CHAR_VOICE[_voiceChar] : null;
    var img = document.getElementById('msGuideImg');
    var name = document.getElementById('msGuideName');
    if (img) img.src = v ? v.img : '../games/chars/ember.png';
    if (name) name.textContent = (v ? v.name : 'Ember') + ' says:';
    updateEmberLine();
  }
  function updateEmberLine() {
    var line = document.getElementById('msEmberLine');
    if (!line) return;
    if (state.stamp) {
      line.textContent = 'pick a sticker, then tap the player.';
    } else if (_voiceChar && CHAR_VOICE[_voiceChar]) {
      line.textContent = CHAR_VOICE[_voiceChar].line;
    } else {
      line.textContent = EMBER_LINES[state.tool] || 'tap the player to paint.';
    }
  }
  function setSymmetry(on) {
    state.symmetry = !!on;
    var a = document.getElementById('msSymmetryBtn');
    if (a) { a.classList.toggle('on', state.symmetry); a.setAttribute('aria-pressed', state.symmetry ? 'true' : 'false'); }
    var b = document.getElementById('msKidSymmetry');
    if (b) { b.classList.toggle('on', state.symmetry); b.setAttribute('aria-pressed', state.symmetry ? 'true' : 'false'); }
  }
  function setAutoRotate(on) {
    state.autoRotate = !!on;
    var cb = document.getElementById('msAutoRotate');
    if (cb) cb.checked = state.autoRotate;
    var b = document.getElementById('msKidSpin');
    if (b) { b.classList.toggle('on', state.autoRotate); b.setAttribute('aria-pressed', state.autoRotate ? 'true' : 'false'); }
  }
  function setBrush(n) {
    state.brush = n;
    Array.prototype.forEach.call(brushGrid.children, function (b) {
      b.classList.toggle('on', +b.getAttribute('data-brush') === n);
    });
    var stripBrush = document.getElementById('msStripBrush');
    if (stripBrush) {
      stripBrush.textContent = n + 'px';
      stripBrush.setAttribute('aria-label', 'Brush size ' + n + (n === 1 ? ' pixel' : ' pixels'));
    }
    var kidBrush = document.getElementById('msKidBrush');
    if (kidBrush) {
      var dot = kidBrush.querySelector('.ms-brush-dot');
      if (dot) { dot.style.width = dot.style.height = (6 + n * 4) + 'px'; }
      kidBrush.setAttribute('aria-label', 'Brush size ' + n + (n === 1 ? ' pixel' : ' pixels'));
    }
    renderOverlay();
  }

  var PALETTE = [
    '#000000', '#ffffff', '#7a5230', '#c9905f', '#f0c8a0', '#3a2a1a',
    '#d9d9d9', '#8a8f99', '#3b5ea8', '#5b8fd8', '#3fa9d8', '#2f6f3f',
    '#7cb342', '#e8c34a', '#e07a6b', '#b03a5b', '#7a3fb0', '#e05fa0',
    '#00e0d0', '#5a3a1a'
  ];

  // Big crayon box: bright favourites, skin tones and Minecraft-ish colours.
  var CRAYONS = [
    '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa',
    '#d81b60', '#00acc1', '#6d4c41', '#000000', '#ffffff', '#9e9e9e',
    '#fddbb4', '#e8b88a', '#c9905f', '#9b6343', '#6b3e26', '#3a2a1a',
    '#7cb342', '#5decf5', '#e8c34a', '#b03a5b', '#3b5ea8', '#2f6f3f'
  ];

  // Colourblind-friendly crayon box: the Okabe-Ito palette plus skin tones and
  // greys, so red/green pairs are never the only way to tell colours apart.
  var CB_CRAYONS = [
    '#000000', '#ffffff', '#999999', '#E69F00', '#56B4E9', '#009E73',
    '#F0E442', '#0072B2', '#D55E00', '#CC79A7', '#8a6d3b', '#ffd9b3',
    '#e8b88a', '#c9905f', '#9b6343', '#6b3e26', '#4a2a7a', '#b03a5b',
    '#2f6f3f', '#5decf5', '#7cb342', '#3b5ea8', '#e07a6b', '#3a2a1a'
  ];
  var cbPalette = false;
  function activeCrayons() { return cbPalette ? CB_CRAYONS : CRAYONS; }

  // Sticker stamps. Each pixel is a character in the rows below; '.' is clear.
  var STAMPS = [
    { id: 'creeper', label: 'Creeper face', w: 8, h: 8, colors: { c: '#111111' }, rows: [
      '........',
      '.cc..cc.',
      '.cc..cc.',
      '...cc...',
      '..cccc..',
      '..c..c..',
      '..cccc..',
      '........'
    ] },
    { id: 'googly', label: 'Googly eyes', w: 6, h: 4, colors: { w: '#ffffff', b: '#111111' }, rows: [
      'ww..ww',
      'wb..wb',
      'ww..ww',
      '......'
    ] },
    { id: 'zombie', label: 'Zombie mouth', w: 6, h: 3, colors: { d: '#2a1a10' }, rows: [
      '......',
      'd.dd.d',
      '.dddd.'
    ] },
    { id: 'heart', label: 'Heart', w: 7, h: 6, colors: { r: '#e53935' }, rows: [
      '.rr.rr.',
      'rrrrrrr',
      'rrrrrrr',
      '.rrrrr.',
      '..rrr..',
      '...r...'
    ] },
    { id: 'star', label: 'Star', w: 7, h: 7, colors: { g: '#fdd835' }, rows: [
      '...g...',
      '..ggg..',
      'ggggggg',
      '.ggggg.',
      '..ggg..',
      '.gg.gg.',
      'g.....g'
    ] },
    { id: 'armour', label: 'Armour plate', w: 6, h: 6, colors: { m: '#9aa3ad', d: '#5a5f66' }, rows: [
      'mmmmmm',
      'm.dd.m',
      'mm..mm',
      'mm..mm',
      'm.dd.m',
      'mmmmmm'
    ] }
  ];
  var STAMP_MAP = {};
  STAMPS.forEach(function (s) { STAMP_MAP[s.id] = s; });

  function buildControls() {
    var TOOLS = [
      { id: 'pencil', label: 'Pencil', emoji: '✏️' },
      { id: 'eraser', label: 'Eraser', emoji: '🧽' },
      { id: 'fill', label: 'Fill', emoji: '🪣' },
      { id: 'shade', label: 'Shade', emoji: '🌑' },
      { id: 'light', label: 'Light', emoji: '☀️' },
      { id: 'eyedropper', label: 'Pick', emoji: '💧' },
      { id: 'hand', label: 'Move', emoji: '✋' }
    ];
    if (toolGrid) {
      TOOLS.forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ms-btn' + (t.id === state.tool ? ' on' : '');
        b.setAttribute('data-tool', t.id);
        b.innerHTML = '<span class="ms-emoji" aria-hidden="true">' + t.emoji + '</span>' + t.label;
        b.addEventListener('click', function () { setTool(t.id); });
        toolGrid.appendChild(b);
      });
    }
    if (brushGrid) {
      [1, 2, 3, 4].forEach(function (n) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ms-btn' + (n === state.brush ? ' on' : '');
        b.setAttribute('data-brush', n);
        b.textContent = n + 'px';
        b.addEventListener('click', function () { setBrush(n); });
        brushGrid.appendChild(b);
      });
    }
    if (swatchWrap) {
      PALETTE.forEach(function (hex) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ms-swatch';
        b.style.background = hex;
        b.setAttribute('data-color', hex);
        b.setAttribute('aria-label', 'Colour ' + colourName(hex) + ', ' + hex);
        b.addEventListener('click', function () { setColor(hex); playClick(); });
        swatchWrap.appendChild(b);
      });
    }
    if (templateGrid) {
      TEMPLATES.forEach(function (t) {
        templateGrid.appendChild(makeTemplateButton(t, 'ms-template-btn'));
      });
    }
    buildStarters();
    highlightSwatch(state.color);
    buildCrayons();
    if (!SKIN_HD) buildStamps();
    updateStartersVisibility();
  }

  // ---- crayon box + sticker stamps ----------------------------------------
  function makeCrayon(hex) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ms-crayon';
    b.style.background = hex;
    b.setAttribute('data-color', hex);
    b.setAttribute('aria-label', 'Colour ' + colourName(hex));
    b.title = colourName(hex) + ' ' + hex;
    b.addEventListener('click', function () { setColor(hex); playClick(); });
    return b;
  }
  var CHAR_COLOURS = [
    { name: 'Ember pink', hex: '#E8608A' },
    { name: 'Lumo purple', hex: '#8B5CF6' },
    { name: 'Pip green', hex: '#5EC47E' },
    { name: 'Stardust gold', hex: '#FFC733' },
    { name: 'Echo pink', hex: '#F2A8BC' }
  ];
  function buildCrayons() {
    var side = document.getElementById('msCrayons');
    var strip = document.getElementById('msCrayonsStrip');
    if (side) { side.innerHTML = ''; activeCrayons().forEach(function (h) { side.appendChild(makeCrayon(h)); }); }
    if (strip) { strip.innerHTML = ''; activeCrayons().forEach(function (h) { strip.appendChild(makeCrayon(h)); }); }
    var cc = document.getElementById('msCharColours');
    if (cc) {
      cc.innerHTML = '';
      CHAR_COLOURS.forEach(function (c) {
        var b = makeCrayon(c.hex);
        b.setAttribute('aria-label', 'Colour ' + c.name);
        b.title = c.name;
        cc.appendChild(b);
      });
    }
    highlightSwatch(state.color);
  }
  function setCbPalette(on) {
    cbPalette = !!on;
    var b = document.getElementById('msCbBtn');
    if (b) { b.classList.toggle('on', cbPalette); b.setAttribute('aria-pressed', cbPalette ? 'true' : 'false'); }
    buildCrayons();
    toast(cbPalette ? 'Colourblind-friendly colours on' : 'Colours back to normal');
  }
  // The part layout is built once at load, so HD is a reload: save the current
  // skin, store the size, and let the page rebuild at 128 (or back to 64).
  function setHdMode(on) {
    try { localStorage.setItem('jvds_minecraft_skin_hd', on ? '1' : '0'); } catch (e) {}
    try { syncOffscreen(); localStorage.setItem(LS_KEY, off.toDataURL('image/png')); } catch (e) {}
    location.reload();
  }

  function drawStampPreview(ctx, s) {
    ctx.clearRect(0, 0, s.w, s.h);
    for (var y = 0; y < s.h; y++) {
      var row = s.rows[y] || '';
      for (var x = 0; x < s.w; x++) {
        var ch = row.charAt(x);
        if (!ch || ch === '.') continue;
        var col = s.colors[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  function buildStamps() {
    var grid = document.getElementById('msStampGrid');
    if (!grid) return;
    grid.innerHTML = '';
    STAMPS.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ms-stamp';
      b.setAttribute('data-stamp', s.id);
      b.setAttribute('aria-label', s.label);
      b.title = s.label;
      var cv = document.createElement('canvas');
      cv.width = s.w; cv.height = s.h;
      drawStampPreview(cv.getContext('2d'), s);
      b.appendChild(cv);
      b.addEventListener('click', function () { setStamp(s.id); });
      grid.appendChild(b);
    });
  }
  function syncStampUI() {
    Array.prototype.forEach.call(document.querySelectorAll('.ms-stamp'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-stamp') === state.stamp);
    });
    var btn = document.getElementById('msKidStamps');
    if (btn) btn.classList.toggle('on', !!state.stamp);
  }
  function setStamp(id) {
    state.stamp = state.stamp === id ? null : id;
    syncStampUI();
    updateEmberLine();
    if (state.stamp) {
      setTool('pencil');
      toast(STAMP_MAP[id] ? STAMP_MAP[id].label + ' ready' : 'Sticker ready');
    } else {
      toast('Sticker off');
    }
  }
  function clearStamp() {
    if (!state.stamp) return;
    state.stamp = null;
    syncStampUI();
    updateEmberLine();
  }
  function applyStamp(name, px, py) {
    if (SKIN_HD) { toast('Stickers are made for the 64 skin.'); return; }
    var s = STAMP_MAP[name];
    if (!s) return;
    var info = findFace(px, py);
    if (!info) return;
    var r = info.rect;
    var ox = px - Math.floor(s.w / 2);
    var oy = py - Math.floor(s.h / 2);
    ox = Math.max(r[0], Math.min(r[0] + r[2] - s.w, ox));
    oy = Math.max(r[1], Math.min(r[1] + r[3] - s.h, oy));
    pushUndo();
    for (var y = 0; y < s.h; y++) {
      for (var x = 0; x < s.w; x++) {
        var ch = (s.rows[y] || '').charAt(x);
        if (!ch || ch === '.') continue;
        var col = s.colors[ch];
        if (!col) continue;
        var tx = ox + x, ty = oy + y;
        if (tx < r[0] || ty < r[1] || tx >= r[0] + r[2] || ty >= r[1] + r[3]) continue;
        if (!maskAllows(tx, ty)) continue;
        var rgb = hexToRgb(col);
        setPixel(tx, ty, rgb[0], rgb[1], rgb[2], 255);
      }
    }
    renderAll(); scheduleAutosave();
    toast('Sticker added');
    playPop();
  }

  // ---- direct 3D painting --------------------------------------------------
  function uvToPixel(uv) {
    var x = Math.floor(uv.x * SIZE);
    var y = Math.floor((1 - uv.y) * SIZE);
    return [Math.max(0, Math.min(SIZE - 1, x)), Math.max(0, Math.min(SIZE - 1, y))];
  }
  function get3DHit(clientX, clientY) {
    var canvas = document.getElementById('ms3D');
    if (!canvas || !threeOk || !camera || !_player || !window.THREE) return null;
    if (!_raycaster3d) { _raycaster3d = new THREE.Raycaster(); _mouse3d = new THREE.Vector2(); }
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    _mouse3d.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouse3d.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster3d.setFromCamera(_mouse3d, camera);
    var hits = _raycaster3d.intersectObjects(_player.children, true);
    for (var i = 0; i < hits.length; i++) {
      var obj = hits[i].object;
      while (obj && !(obj.userData && obj.userData.part)) obj = obj.parent;
      if (!obj || !obj.userData || !obj.userData.part || obj.visible === false) continue;
      var uv = hits[i].uv;
      if (!uv) continue;
      var p = uvToPixel(uv);
      var part = obj.userData.part;
      var isOverlay = part === 'HAT' || part === 'JACKET' || /_OUT$/.test(part);
      var alpha = data[(p[1] * SIZE + p[0]) * 4 + 3];
      if (isOverlay && alpha < 128) continue;
      var normal = new THREE.Vector3(0, 0, 1);
      if (hits[i].face) normal.copy(hits[i].face.normal).transformDirection(obj.matrixWorld).normalize();
      return {
        part: part, px: p[0], py: p[1],
        point: hits[i].point.clone(), normal: normal, object: obj
      };
    }
    return null;
  }

  function show3DCursor(hit) {
    if (!_targetMesh) return;
    _needs3D = true;
    if (!hit) { _targetMesh.visible = false; return; }
    _targetMesh.position.copy(hit.point).addScaledVector(hit.normal, 0.06);
    _targetMesh.lookAt(hit.point.clone().add(hit.normal));
    _targetMesh.visible = true;
  }
  function blockedFeedback() {
    playNope();
    var stage = document.querySelector('.ms-app.ms-kid .ms-preview-stage') || document.getElementById('msPaintStage');
    if (stage) {
      stage.classList.remove('ms-blocked');
      void stage.offsetWidth;
      stage.classList.add('ms-blocked');
      setTimeout(function () { stage.classList.remove('ms-blocked'); }, 420);
    }
  }
  function set3DHighlight(hit) {
    if (!_hoverBox) return;
    _needs3D = true;
    if (hit && hit.object) {
      _hoverBox.setFromObject(hit.object);
      _hoverBox.visible = true;
    } else {
      _hoverBox.visible = false;
    }
  }
  function paintPixelAt(x, y) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    if (!maskAllows(x, y)) { blockedFeedback(); return; }
    pushUndo();
    if (state.tool === 'fill') fillAt(x, y);
    else paintDot(x, y); // paintDot uses state.rgba, transparent for the eraser
    renderAll(); scheduleAutosave();
    if (state.tool === 'eraser') playSquish(); else playPop();
  }
  function handle3DTap(e) {
    var hit = get3DHit(e.clientX, e.clientY);
    if (!hit) { if (_isolatedPart) clearIsolation(); return; }
    var now = Date.now();
    if (_lastTap.part === hit.part && (now - _lastTap.t) < 360 &&
        Math.hypot(e.clientX - _lastTap.x, e.clientY - _lastTap.y) < 44) {
      if (_lastTap.painted && undoStack.length) { data = undoStack.pop(); renderAll(); }
      setAutoRotate(false);
      toggleIsolation(hit.part);
      _lastTap = { part: null, t: 0, x: 0, y: 0, painted: false };
      return;
    }
    _lastTap = { part: hit.part, t: now, x: e.clientX, y: e.clientY, painted: true };
    if (state.stamp) applyStamp(state.stamp, hit.px, hit.py);
    else paintPixelAt(hit.px, hit.py);
    // Painting is a precision job: stop the player turning under the finger.
    setAutoRotate(false);
    show3DCursor(hit);
    set3DHighlight(hit);
    clearTimeout(_cursorTimer);
    _cursorTimer = setTimeout(function () { show3DCursor(null); set3DHighlight(null); }, 900);
  }

  var PART_FAMILY = {
    HEAD: 'HEAD', HAT: 'HEAD', BODY: 'BODY', JACKET: 'BODY',
    RARM: 'RARM', RARM_OUT: 'RARM', LARM: 'LARM', LARM_OUT: 'LARM',
    RLEG: 'RLEG', RLEG_OUT: 'RLEG', LLEG: 'LLEG', LLEG_OUT: 'LLEG'
  };
  var FAMILY_LABEL = { HEAD: 'head', BODY: 'body', RARM: 'arm', LARM: 'arm', RLEG: 'leg', LLEG: 'leg' };
  function toggleIsolation(part) {
    if (!_player) return;
    if (_isolatedPart && PART_FAMILY[_isolatedPart] === PART_FAMILY[part]) {
      clearIsolation(); toast('Whole player'); return;
    }
    if (!_isoVis) {
      _isoVis = {};
      _player.traverse(function (o) {
        var p = o.userData && (o.userData.part || o.userData.ghostPart);
        if (p) _isoVis[p + ':' + o.id] = o.visible;
      });
    }
    var fam = PART_FAMILY[part] || part;
    _player.traverse(function (o) {
      var p = o.userData && (o.userData.part || o.userData.ghostPart);
      if (!p) return;
      o.visible = (PART_FAMILY[p] || p) === fam;
    });
    _isolatedPart = part;
    toast('Just the ' + (FAMILY_LABEL[fam] || 'part') + '. Tap the background to show all.');
  }
  function clearIsolation() {
    if (_isoVis && _player) {
      _player.traverse(function (o) {
        var p = o.userData && (o.userData.part || o.userData.ghostPart);
        if (p) {
          var k = p + ':' + o.id;
          if (_isoVis[k] !== undefined) o.visible = _isoVis[k];
        }
      });
    }
    _isoVis = null; _isolatedPart = null;
  }

  // ---- celebration --------------------------------------------------------
  var _reducedMotion = false;
  try { _reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
  function celebrate() {
    var host = document.getElementById('msConfetti');
    if (host && !_reducedMotion) {
      host.innerHTML = '';
      for (var i = 0; i < 48; i++) {
        var d = document.createElement('i');
        d.className = 'ms-confetti-piece';
        d.style.left = (Math.random() * 100) + '%';
        d.style.background = activeCrayons()[i % activeCrayons().length];
        d.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
        d.style.animationDelay = (Math.random() * 0.3) + 's';
        host.appendChild(d);
      }
      setTimeout(function () { host.innerHTML = ''; }, 3300);
    }
    var ember = document.querySelector('.ms-ember');
    if (ember && !_reducedMotion) {
      ember.classList.add('cheer');
      setTimeout(function () { ember.classList.remove('cheer'); }, 1500);
    }
    var line = document.getElementById('msEmberLine');
    if (line) line.textContent = 'you did it! Your skin is ready for Minecraft.';
  }

  // ---- mode switch (kid toy vs full editor) -------------------------------
  function setMode(mode, silent) {
    state.mode = mode === 'full' ? 'full' : 'kid';
    var app = document.querySelector('.ms-app');
    if (app) {
      app.classList.toggle('ms-kid', state.mode === 'kid');
      app.classList.toggle('ms-full', state.mode === 'full');
    }
    var btn = document.getElementById('msModeBtn');
    if (btn) {
      btn.textContent = state.mode === 'kid' ? 'Full editor' : 'Kid mode';
      btn.setAttribute('aria-pressed', state.mode === 'full' ? 'true' : 'false');
    }
    try { localStorage.setItem(LS_KEY + '_mode', state.mode); } catch (e) {}
    if (state.mode === 'kid') {
      clearIsolation();
      setAutoRotate(false);
      if (state.brush < 2) setBrush(2);
      if (applyView) applyView(LITE ? '2d' : '3d');
      update3DVisibility();
      setTimeout(resize3D, 60);
    } else if (applyView) {
      if (LITE || isCompact()) applyView('2d');
      update3DVisibility();
      setTimeout(resize3D, 60);
    }
    if (!silent) toast(state.mode === 'kid' ? 'Big buttons on' : 'Full editor on');
    updateStartersVisibility();
  }

  // ---- import / export ----------------------------------------------------
  function pixelsFromCanvas(srcCanvas) {
    var c = document.createElement('canvas'); c.width = c.height = SIZE;
    var cx = c.getContext('2d');
    cx.imageSmoothingEnabled = false;
    cx.clearRect(0, 0, SIZE, SIZE);
    cx.drawImage(srcCanvas, 0, 0, SIZE, SIZE);
    return cx.getImageData(0, 0, SIZE, SIZE).data;
  }
  // Optional hand-painted skins: if assets/skins/manifest.json lists an id and
  // assets/skins/<id>.png exists, that real art replaces the procedural drawing.
  // With no art supplied, everything falls back to the drawn starters above.
  var SKIN_IMAGES = {};
  function drawImageToData(img) {
    var c = document.createElement('canvas'); c.width = c.height = SIZE;
    var cx = c.getContext('2d');
    cx.imageSmoothingEnabled = false;
    cx.clearRect(0, 0, SIZE, SIZE);
    cx.drawImage(img, 0, 0, SIZE, SIZE);
    var d = cx.getImageData(0, 0, SIZE, SIZE).data;
    for (var i = 0; i < data.length; i++) data[i] = d[i];
  }
  function loadSkinArt() {
    try {
      fetch('../assets/skins/manifest.json', { cache: 'no-store' }).then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (j) {
        if (!j || !Array.isArray(j.skins)) return;
        j.skins.forEach(function (id) {
          var img = new Image();
          img.onload = function () { SKIN_IMAGES[id] = img; };
          img.src = '../assets/skins/' + encodeURIComponent(id) + '.png';
        });
      }).catch(function () {});
    } catch (e) {}
  }
  // Old 64x32 skins keep the same top half as modern skins; the game mirrors the
  // right arm and leg into the lower half. Rebuild that here instead of stretching.
  function mirrorRightToLeft(partName) {
    var group = PART_MAP[partName];
    if (!group) return;
    FACE_NAMES.forEach(function (fn) {
      var r = group[fn];
      for (var y = r[1]; y < r[1] + r[3]; y++) {
        for (var x = r[0]; x < r[0] + r[2]; x++) {
          var sp = symmetricPixel(x, y);
          if (!sp) continue;
          var si = idx(x, y), di = idx(sp[0], sp[1]);
          data[di] = data[si];
          data[di + 1] = data[si + 1];
          data[di + 2] = data[si + 2];
          data[di + 3] = data[si + 3];
        }
      }
    });
  }
  function convertLegacySkin(img) {
    var c = document.createElement('canvas');
    c.width = c.height = SIZE;
    var cx = c.getContext('2d');
    cx.imageSmoothingEnabled = false;
    cx.clearRect(0, 0, SIZE, SIZE);
    cx.drawImage(img, 0, 0);
    var d = cx.getImageData(0, 0, SIZE, SIZE).data;
    for (var i = 0; i < data.length; i++) data[i] = d[i];
    mirrorRightToLeft('RARM');
    mirrorRightToLeft('RLEG');
  }
  function importImage(img) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!(w === 64 && (h === 64 || h === 32)) && !(w === 128 && h === 128)) {
      toast('Use a 64x64 (or 64x32) skin PNG');
      return;
    }
    pushUndo();
    clearMask();
    if (w === 64 && h === 32) {
      convertLegacySkin(img);
    } else {
      var flipped = pixelsFromCanvas(img);
      for (var i = 0; i < data.length; i++) data[i] = flipped[i];
    }
    renderAll(); scheduleAutosave();
    toast(w === 64 && h === 32 ? 'Old skin converted' : 'Skin imported');
  }
  // ---- share codes --------------------------------------------------------
  function buildShareCode() {
    syncOffscreen();
    var url = off.toDataURL('image/png');
    return 'JVSK1.' + url.slice(url.indexOf(',') + 1);
  }
  function applyShareCode(code) {
    code = String(code || '').trim();
    var m = /[#?&]skin=([^&]+)/.exec(code);
    if (m) { try { code = decodeURIComponent(m[1]); } catch (e) { code = m[1]; } }
    if (!code) { toast('Paste a share code first'); return; }
    var body = code.indexOf('JVSK1.') === 0 ? code.slice(6) : code;
    var url = body.indexOf('data:') === 0 ? body : ('data:image/png;base64,' + body);
    var img = new Image();
    img.onload = function () { importImage(img); };
    img.onerror = function () { toast('That share code could not be read'); };
    img.src = url;
  }
  function promptShare(code) {
    try { window.prompt('Copy your skin share code:', code); } catch (e) {}
    toast('Share code ready');
  }
  function copyShareCode() {
    var code = buildShareCode();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function () { toast('Share code copied'); }, function () { promptShare(code); });
        return;
      }
    } catch (e) {}
    promptShare(code);
  }
  function promptLoadCode() {
    var code = '';
    try { code = window.prompt('Paste a skin share code:', '') || ''; } catch (e) { code = ''; }
    if (code.trim()) applyShareCode(code);
  }

  // ---- HD (128x128) export ------------------------------------------------
  function buildHDCanvas() {
    var hd = document.createElement('canvas');
    hd.width = hd.height = SIZE * 2;
    var g = hd.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (off) g.drawImage(off, 0, 0, SIZE, SIZE, 0, 0, SIZE * 2, SIZE * 2);
    return hd;
  }
  function exportHD() {
    syncOffscreen();
    var c = buildHDCanvas();
    if (c.toBlob) {
      c.toBlob(function (blob) { if (blob) { saveBlob(blob, 'minecraft-skin-hd.png'); toast('Saved a 128x128 HD skin'); } }, 'image/png');
    } else {
      var url = c.toDataURL('image/png');
      var bin = atob(url.split(',')[1]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      saveBlob(new Blob([arr], { type: 'image/png' }), 'minecraft-skin-hd.png');
    }
  }

  // ---- smart shade tones --------------------------------------------------
  function tintMix(hex, target, amount) {
    var rgb = hexToRgb(hex);
    function m(i) { return Math.round(rgb[i] + (target[i] - rgb[i]) * amount); }
    function h(v) { v = Math.max(0, Math.min(255, v)); var s = v.toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + h(m(0)) + h(m(1)) + h(m(2));
  }
  function renderTones(hex) {
    var row = document.getElementById('msToneRow');
    if (!row || !/^#[0-9a-f]{6}$/i.test(hex || '')) return;
    var white = [255, 255, 255], black = [0, 0, 0];
    var tones = [tintMix(hex, white, 0.5), tintMix(hex, white, 0.25), hex, tintMix(hex, black, 0.22), tintMix(hex, black, 0.42)];
    row.innerHTML = '';
    tones.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ms-swatch' + (c.toLowerCase() === String(hex).toLowerCase() ? ' on' : '');
      b.style.background = c;
      b.setAttribute('data-color', c);
      b.setAttribute('aria-label', 'Shade ' + colourName(c));
      b.title = colourName(c) + ' ' + c;
      b.addEventListener('click', function () { setColor(c); playClick(); });
      row.appendChild(b);
    });
  }

  // ---- ready-for-Minecraft check -----------------------------------------
  function baseFaceRects() {
    var arms = alexModel ? [RARM_ALEX, LARM_ALEX] : [RARM, LARM];
    var groups = [HEAD, BODY, arms[0], arms[1], RLEG, LLEG];
    var rects = [];
    groups.forEach(function (g) { facesOf(g).forEach(function (r) { rects.push(r); }); });
    return rects;
  }
  function checkSkin() {
    var rects = baseFaceRects(), transparent = 0, total = 0;
    rects.forEach(function (r) {
      for (var y = r[1]; y < r[1] + r[3]; y++) {
        for (var x = r[0]; x < r[0] + r[2]; x++) {
          total++;
          if (data[(y * SIZE + x) * 4 + 3] === 0) transparent++;
        }
      }
    });
    return { ok: transparent === 0, transparent: transparent, total: total, model: alexModel ? 'slim' : 'classic' };
  }
  function fillTransparentBase() {
    var r = (state.rgba && state.rgba[3]) ? state.rgba : hexToRgb('#c9905f').concat([255]);
    baseFaceRects().forEach(function (rect) {
      for (var y = rect[1]; y < rect[1] + rect[3]; y++) {
        for (var x = rect[0]; x < rect[0] + rect[2]; x++) {
          var i = (y * SIZE + x) * 4;
          if (data[i + 3] === 0) { data[i] = r[0]; data[i + 1] = r[1]; data[i + 2] = r[2]; data[i + 3] = 255; }
        }
      }
    });
  }
  function checkAndFixSkin() {
    var before = checkSkin();
    if (before.ok) { toast('Ready for Minecraft (' + (alexModel ? 'Slim' : 'Classic') + ')'); return before; }
    pushUndo(); fillTransparentBase(); renderAll(); scheduleAutosave();
    toast('Filled ' + before.transparent + ' see-through pixel' + (before.transparent === 1 ? '' : 's'));
    return checkSkin();
  }

  // ---- paste / drag-drop import -----------------------------------------
  function importDropFile(file) {
    if (!file || !/^image\//.test(file.type || '')) { toast('Drop a PNG image'); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () { importImage(img); try { URL.revokeObjectURL(url); } catch (e) {} };
    img.onerror = function () { toast('Could not read that image'); try { URL.revokeObjectURL(url); } catch (e) {} };
    img.src = url;
  }
  function initImportDrop() {
    document.addEventListener('paste', function (e) {
      var items = e.clipboardData && e.clipboardData.items; if (!items) return;
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          var f = items[i].getAsFile();
          if (f) { importDropFile(f); e.preventDefault(); return; }
        }
      }
    });
    var stage = document.getElementById('msPaintStage') || document.body;
    ['dragover', 'dragenter'].forEach(function (t) { stage.addEventListener(t, function (e) { e.preventDefault(); }); });
    stage.addEventListener('drop', function (e) {
      e.preventDefault();
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) importDropFile(f);
    });
  }

  // ---- surprise skin -----------------------------------------------------
  function templateSurprise() {
    // Pick one of the finished starters so "Surprise" is always a coherent skin,
    // not a random mix of unrelated colours.
    var pool = ['stardust', 'lumo', 'ember', 'pip', 'echo', 'superhero', 'dino', 'space', 'knight', 'wizard', 'astronaut', 'fox', 'robot', 'zombie', 'classic'];
    var id = pool[Math.floor(Math.random() * pool.length)];
    for (var i = 0; i < TEMPLATES.length; i++) {
      if (TEMPLATES[i].id === id) { TEMPLATES[i].fn(); return; }
    }
    templateClassic();
  }

  // #3: after an export, tell a first-timer exactly how to put the skin in the
  // game, and let Echo suggest one small improvement.
  function openMinecraftModal() {
    var m = document.getElementById('msMinecraftModal');
    if (m) m.classList.add('open');
    try { localStorage.setItem('jvds_mc_steps_seen', '1'); } catch (e) {}
  }
  function closeMinecraftModal() {
    var m = document.getElementById('msMinecraftModal');
    if (m) m.classList.remove('open');
  }
  function shouldAutoOpenSteps() {
    try { return localStorage.getItem('jvds_mc_steps_seen') !== '1'; } catch (e) { return true; }
  }

  function exportSkin() {
    syncOffscreen();
    var finish = function (blob) {
      if (!blob) { toast('Could not build the PNG'); return; }
      saveBlob(blob, 'minecraft-skin.png');
      toast('Saved your skin and a card for a grown-up');
      celebrate();
      playChime();
      exportPolaroid();
      try { if (window.ToolAnalytics && ToolAnalytics.event) ToolAnalytics.event('export', 'png'); } catch (e) {}
      if (shouldAutoOpenSteps()) setTimeout(openMinecraftModal, 700);
      if (window.ToolXP && typeof window.ToolXP.award === 'function') {
        window.ToolXP.award('export', 25, 3, 'Skin exported');
      }
    };
    if (off.toBlob) off.toBlob(finish, 'image/png');
    else {
      try {
        var url = off.toDataURL('image/png');
        var bin = atob(url.split(',')[1]);
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        finish(new Blob([arr], { type: 'image/png' }));
      } catch (e) { finish(null); }
    }
  }
  function saveBlob(blob, name) {
    if (typeof window.downloadBlob === 'function') { window.downloadBlob(blob, name); return; }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  // Portable project file: the skin plus its size/model, so work survives a
  // wiped school computer even when the share code is too long to copy.
  function saveProjectFile() {
    syncOffscreen();
    var payload = {
      format: 'jvds-minecraft-skin', v: 1,
      size: SIZE, model: alexModel ? 'slim' : 'classic',
      png: off.toDataURL('image/png')
    };
    try {
      saveBlob(new Blob([JSON.stringify(payload)], { type: 'application/json' }), 'my-skin.jvsk');
      toast('Saved my-skin.jvsk');
    } catch (e) { toast('Could not save the file'); }
  }
  function openProjectFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result || ''));
        if (!obj || obj.format !== 'jvds-minecraft-skin' || typeof obj.png !== 'string') throw new Error('bad');
        var img = new Image();
        img.onload = function () { importImage(img); toast('Loaded your skin file'); };
        img.onerror = function () { toast('Could not read that skin file'); };
        img.src = obj.png;
      } catch (e) { toast('That is not a skin file'); }
    };
    reader.onerror = function () { toast('Could not read that file'); };
    reader.readAsText(file);
  }
  // Share a link that reopens this exact skin (the #skin= handler restores it).
  function shareSkin() {
    var url = location.origin + location.pathname + '#skin=' + encodeURIComponent(buildShareCode());
    var done = function () { try { window.dispatchEvent(new CustomEvent('jvds:shared', { detail: { tool: 'minecraft-skin-editor' } })); } catch (e) {} };
    if (navigator.share) {
      navigator.share({ title: 'My Minecraft skin', text: 'I made a Minecraft skin with JVDesignStudio.', url: url }).then(done, function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast('Share link copied'); done(); }, function () { promptShare(url); });
      return;
    }
    promptShare(url);
  }

  // ---- parent handoff card -------------------------------------------------
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function frontViewCanvas(size) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    var sc = size / 32;
    drawFrontView(off, ctx, sc, (size - 16 * sc) / 2, 0);
    return c;
  }
  function buildPolaroidCanvas() {
    var W = 800, H = 600;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');

    var grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#141a12');
    grad.addColorStop(1, '#1e2a18');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);

    g.fillStyle = '#f7f1e3';
    roundRectPath(g, 28, 28, W - 56, H - 56, 26); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; g.stroke();

    g.fillStyle = '#1a1208';
    g.font = '800 26px Inter, system-ui, sans-serif';
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText('Your Minecraft skin', 60, 80);

    var panelX = 60, panelY = 100, panelW = 360, panelH = 360;
    g.fillStyle = '#e9e2d2';
    roundRectPath(g, panelX, panelY, panelW, panelH, 18); g.fill();

    var drew3D = false;
    if (threeOk && renderer && scene && camera) {
      try {
        clearIsolation();
        renderer.setSize(panelW, panelH, false);
        camera.aspect = panelW / panelH;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        g.drawImage(renderer.domElement, panelX, panelY, panelW, panelH);
        drew3D = true;
      } catch (e) { drew3D = false; }
      try { resize3D(); renderer.render(scene, camera); } catch (e) {}
    }
    if (!drew3D) {
      var fv = frontViewCanvas(panelH);
      g.drawImage(fv, panelX + (panelW - panelH) / 2, panelY, panelH, panelH);
    }

    g.fillStyle = '#e9e2d2';
    roundRectPath(g, 60, 476, 190, 90, 14); g.fill();
    g.imageSmoothingEnabled = false;
    g.drawImage(off, 68, 484, 74, 74);
    g.imageSmoothingEnabled = true;
    g.fillStyle = '#5a5244';
    g.font = '700 12px Inter, sans-serif'; g.textAlign = 'left';
    g.fillText('minecraft-skin.png', 152, 512);
    g.font = '400 11px Inter, sans-serif';
    g.fillText('choose this file', 152, 530);
    g.fillText('Model: ' + (alexModel ? 'Slim (Alex)' : 'Classic (Steve)'), 152, 548);

    var x = 470, y = 120;
    g.textAlign = 'left';
    g.fillStyle = '#1a1208';
    g.font = '800 22px Inter, sans-serif';
    g.fillText('For a grown-up', x, y);
    var steps = [
      ['1', 'Open Minecraft'],
      ['2', 'Go to Dressing Room'],
      ['3', 'Choose minecraft-skin.png']
    ];
    y += 50;
    steps.forEach(function (s) {
      g.beginPath(); g.fillStyle = '#70a3a7'; g.arc(x + 18, y, 18, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = '800 20px Inter, sans-serif'; g.textAlign = 'center';
      g.fillText(s[0], x + 18, y + 7);
      g.textAlign = 'left'; g.fillStyle = '#1a1208';
      g.font = '600 18px Inter, sans-serif';
      g.fillText(s[1], x + 46, y + 6);
      y += 54;
    });

    g.fillStyle = '#1a1208'; g.font = '800 18px Inter, sans-serif';
    g.fillText('JVDesignStudio', x, 470);
    g.fillStyle = '#6b6254'; g.font = '400 13px Inter, sans-serif';
    g.fillText('Free, no install, no account.', x, 492);

    if (_emberImg && _emberImg.complete && _emberImg.naturalWidth) {
      g.save();
      g.beginPath(); g.arc(x + 250, 500, 44, 0, Math.PI * 2); g.clip();
      g.drawImage(_emberImg, x + 208, 458, 88, 88);
      g.restore();
      g.beginPath(); g.strokeStyle = '#70a3a7'; g.lineWidth = 3;
      g.arc(x + 250, 500, 44, 0, Math.PI * 2); g.stroke();
    }
    return c;
  }
  function exportPolaroid() {
    try {
      var c = buildPolaroidCanvas();
      if (c.toBlob) c.toBlob(function (blob) { if (blob) saveBlob(blob, 'minecraft-skin-card.png'); }, 'image/png');
      else {
        var url = c.toDataURL('image/png');
        var bin = atob(url.split(',')[1]);
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        saveBlob(new Blob([arr], { type: 'image/png' }), 'minecraft-skin-card.png');
      }
    } catch (e) {}
  }

  // ---- 3D keepsake picture ------------------------------------------------
  // A standalone PNG of the painted player, for a thumbnail or keepsake. It
  // re-renders the shared 3D scene at a square size, then restores the preview.
  function buildThreeDCanvas() {
    var size = 800, pad = 60, panel = size - pad * 2;
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#141a12');
    grad.addColorStop(1, '#22301a');
    g.fillStyle = grad; g.fillRect(0, 0, size, size);
    var drew = false;
    if (threeOk && renderer && scene && camera) {
      try {
        clearIsolation();
        renderer.setPixelRatio(threeDPixelRatio());
        renderer.setSize(panel, panel, false);
        camera.aspect = 1; camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        g.drawImage(renderer.domElement, pad, pad, panel, panel);
        drew = true;
      } catch (e) { drew = false; }
      try { resize3D(); renderer.render(scene, camera); } catch (e) {}
    }
    if (!drew) {
      g.drawImage(frontViewCanvas(panel), pad, pad, panel, panel);
    }
    return c;
  }
  function exportThreeD() {
    var c = buildThreeDCanvas();
    if (c.toBlob) {
      c.toBlob(function (blob) { if (blob) { saveBlob(blob, 'minecraft-skin-3d.png'); toast('Saved a 3D picture of your skin'); } }, 'image/png');
    } else {
      var url = c.toDataURL('image/png');
      var bin = atob(url.split(',')[1]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      saveBlob(new Blob([arr], { type: 'image/png' }), 'minecraft-skin-3d.png');
    }
  }

  // ---- localStorage -------------------------------------------------------
  var autosaveTimer = null;
  function scheduleAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(function () { saveSkin(true); }, 700);
  }
  function saveSkin(silent) {
    try {
      offCtx.putImageData(makeImageData(), 0, 0);
      localStorage.setItem(LS_KEY, off.toDataURL('image/png'));
      if (!silent) { toast('Skin saved on this device'); playChime(); }
    } catch (e) { if (!silent) toast('Could not save'); }
  }
  function loadSkin() {
    var url;
    try { url = localStorage.getItem(LS_KEY); } catch (e) { url = null; }
    if (!url) return false;
    var img = new Image();
    img.onload = function () {
      var loaded = pixelsFromCanvas(img);
      for (var i = 0; i < data.length; i++) data[i] = loaded[i];
      renderAll();
    };
    img.onerror = function () { templateClassic(); renderAll(); };
    img.src = url;
    return true;
  }

  // ---- toast --------------------------------------------------------------
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  // ---- colour history -------------------------------------------------------
  function addToHistory(hex) {
    hex = hex.toLowerCase();
    colorHistory = colorHistory.filter(function (c) { return c !== hex; });
    colorHistory.unshift(hex);
    if (colorHistory.length > MAX_HISTORY) colorHistory.pop();
    renderColorHistory();
    try { localStorage.setItem(LS_KEY + '_hist', JSON.stringify(colorHistory)); } catch (e) {}
  }
  function loadColorHistory() {
    try {
      var h = localStorage.getItem(LS_KEY + '_hist');
      if (h) colorHistory = JSON.parse(h).slice(0, MAX_HISTORY);
    } catch (e) {}
  }
  function renderColorHistory() {
    var el = document.getElementById('msColorHistory');
    if (!el) return;
    el.innerHTML = '';
    colorHistory.forEach(function (hex) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ms-swatch';
      b.style.background = hex;
      b.setAttribute('data-color', hex);
      b.setAttribute('aria-label', 'Recent colour ' + colourName(hex));
      b.addEventListener('click', function () { setColor(hex); playClick(); });
      el.appendChild(b);
    });
  }

  // ---- part copy / paste ----------------------------------------------------
  function copyPart(name) {
    var group = PART_MAP[name];
    if (!group) { toast('Unknown part'); return; }
    var faces = {};
    FACE_NAMES.forEach(function (fn) {
      var r = group[fn];
      var pixels = [];
      for (var y = r[1]; y < r[1] + r[3]; y++) {
        for (var x = r[0]; x < r[0] + r[2]; x++) {
          var i = idx(x, y);
          pixels.push(data[i], data[i + 1], data[i + 2], data[i + 3]);
        }
      }
      faces[fn] = { rect: r.slice(), pixels: pixels };
    });
    partClipboard = { name: name, faces: faces };
    toast('Copied ' + name);
    var pb = document.getElementById('msPastePartBtn');
    if (pb) pb.disabled = false;
  }
  function pastePart(name) {
    if (!partClipboard) { toast('Nothing copied yet'); return; }
    var dstGroup = PART_MAP[name];
    if (!dstGroup) { toast('Unknown target part'); return; }
    pushUndo();
    FACE_NAMES.forEach(function (fn) {
      var src = partClipboard.faces[fn];
      var dstRect = dstGroup[fn];
      var srcRect = src.rect;
      var w = Math.min(srcRect[2], dstRect[2]);
      var h = Math.min(srcRect[3], dstRect[3]);
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var si = (y * srcRect[2] + x) * 4;
          setPixel(dstRect[0] + x, dstRect[1] + y,
            src.pixels[si], src.pixels[si + 1], src.pixels[si + 2], src.pixels[si + 3]);
        }
      }
    });
    renderAll(); scheduleAutosave();
    toast('Pasted to ' + name);
  }

  // ---- 3D preview (three.js r128) ----------------------------------------
  // Build a box mesh whose six faces sample the skin texture. Corners are given
  // in "outside viewer" order (TL,TR,BR,BL); winding is corrected to face outward.
  function makeBox(w, h, d, cx, cy, cz, faces) {
    var hw = w / 2, hh = h / 2, hd = d / 2;
    var pos = [], uv = [], idx2 = [];
    var faceDefs = [
      { r: faces.front, n: [0, 0, 1], c: [[-hw, hh, hd], [hw, hh, hd], [hw, -hh, hd], [-hw, -hh, hd]] },
      { r: faces.back, n: [0, 0, -1], c: [[hw, hh, -hd], [-hw, hh, -hd], [-hw, -hh, -hd], [hw, -hh, -hd]] },
      { r: faces.right, n: [1, 0, 0], c: [[hw, hh, hd], [hw, hh, -hd], [hw, -hh, -hd], [hw, -hh, hd]] },
      { r: faces.left, n: [-1, 0, 0], c: [[-hw, hh, -hd], [-hw, hh, hd], [-hw, -hh, hd], [-hw, -hh, -hd]] },
      { r: faces.top, n: [0, 1, 0], c: [[-hw, hh, -hd], [hw, hh, -hd], [hw, hh, hd], [-hw, hh, hd]] },
      { r: faces.bottom, n: [0, -1, 0], c: [[-hw, -hh, hd], [hw, -hh, hd], [hw, -hh, -hd], [-hw, -hh, -hd]] }
    ];
    faceDefs.forEach(function (f) {
      var uvr = uvRect(f.r);
      var corners = f.c.slice();
      var uvs = [
        [uvr.u0, uvr.v1], [uvr.u1, uvr.v1], [uvr.u1, uvr.v0], [uvr.u0, uvr.v0]
      ];
      var ax = corners[1][0] - corners[0][0], ay = corners[1][1] - corners[0][1], az = corners[1][2] - corners[0][2];
      var bx = corners[2][0] - corners[0][0], by = corners[2][1] - corners[0][1], bz = corners[2][2] - corners[0][2];
      var nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      if (nx * f.n[0] + ny * f.n[1] + nz * f.n[2] < 0) {
        corners = [corners[0], corners[3], corners[2], corners[1]];
        uvs = [uvs[0], uvs[3], uvs[2], uvs[1]];
      }
      var base = pos.length / 3;
      corners.forEach(function (p, i) {
        pos.push(p[0] + cx, p[1] + cy, p[2] + cz);
        uv.push(uvs[i][0], uvs[i][1]);
      });
      idx2.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx2);
    geo.computeVertexNormals();
    return geo;
  }

  var texCanvas = document.createElement('canvas');
  texCanvas.width = texCanvas.height = SIZE;
  var texCtx = texCanvas.getContext('2d');
  var renderer, scene, camera, pivot, skinTexture;
  var camDist = 54;
  var threeOk = false;
  // module-level refs for rebuilding arm meshes on Alex/Steve toggle
  var _player = null;
  var _baseMat = null;
  var _overMat = null;
  var _armMeshes = [];

  function updateTexture() {
    if (!threeOk) return;
    try {
      texCtx.clearRect(0, 0, SIZE, SIZE);
      texCtx.putImageData(makeImageData(), 0, 0);
      if (skinTexture) { skinTexture.needsUpdate = true; _needs3D = true; }
    } catch (e) {}
  }

  function uvRect(r) {
    var u0 = r[0] / SIZE, u1 = (r[0] + r[2]) / SIZE;
    var v1 = 1 - r[1] / SIZE, v0 = 1 - (r[1] + r[3]) / SIZE;
    return { u0: u0, u1: u1, v0: v0, v1: v1 };
  }

  function addGhost(w, h, d, x, y, z, faces, partName, parent) {
    var gm = new THREE.Mesh(makeBox(w * 0.88, h * 0.88, d * 0.88, x, y, z, faces), _ghostMat);
    gm.userData.ghostPart = partName;
    (parent || _player).add(gm);
    return gm;
  }

  // Load three.js only when the 3D player is actually used, so Lite and 2D
  // learners (and slow school networks) never download it.
  function loadThree(cb) {
    if (window.THREE) { cb(); return; }
    var s = document.createElement('script');
    s.src = '../assets/vendor/three-0.160.0/build/three.global.js';
    s.onload = function () { try { cb(); } catch (e) {} };
    s.onerror = function () { try { showPreviewFallback(); } catch (e) {} };
    document.head.appendChild(s);
  }
  function init3D() {
    var canvas = document.getElementById('ms3D');
    if (!canvas || !window.THREE) { showPreviewFallback(); return; }
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch (e) { showPreviewFallback(); return; }
    if (!renderer) { showPreviewFallback(); return; }

    renderer.setClearColor(0x000000, 0);
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  else if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    camera.position.set(0, 20, camDist);
    camera.lookAt(0, 16, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.86));
    var key = new THREE.DirectionalLight(0xffffff, 0.6); key.position.set(6, 12, 9); scene.add(key);
    var rim = new THREE.DirectionalLight(0xffffff, 0.34); rim.position.set(-7, 6, -9); scene.add(rim);

    texCtx.clearRect(0, 0, SIZE, SIZE);
    texCtx.putImageData(makeImageData(), 0, 0);
    skinTexture = new THREE.CanvasTexture(texCanvas);
    skinTexture.magFilter = THREE.NearestFilter;
    skinTexture.minFilter = THREE.NearestFilter;
    skinTexture.generateMipmaps = false;
    if (THREE.SRGBColorSpace) skinTexture.colorSpace = THREE.SRGBColorSpace;
  else if (THREE.sRGBEncoding) skinTexture.encoding = THREE.sRGBEncoding;

    _baseMat = new THREE.MeshLambertMaterial({ map: skinTexture, alphaTest: 0.02, side: THREE.FrontSide });
    _overMat = new THREE.MeshLambertMaterial({ map: skinTexture, alphaTest: 0.5, side: THREE.FrontSide });
    // A soft mannequin under the skin so a washed or blank toy is still visible.
    _ghostMat = new THREE.MeshBasicMaterial({ color: 0x4a4f58, transparent: true, opacity: 0.55 });

    _player = new THREE.Group();
    _player.position.y = -16;

    function addBox(w, h, d, x, y, z, faces, mat, partName) {
      var mesh = new THREE.Mesh(makeBox(w, h, d, x, y, z, faces), mat);
      mesh.userData.part = partName;
      _player.add(mesh);
    }
    // absolute y positions (feet at 0): legs 6, body 18, head 28, arms 18
    addBox(8, 8, 8, 0, 28, 0, HEAD, _baseMat, 'HEAD');
    addGhost(8, 8, 8, 0, 28, 0, HEAD, 'HEAD');
    addBox(8.5, 8.5, 8.5, 0, 28, 0, HAT, _overMat, 'HAT');
    addBox(8, 12, 4, 0, 18, 0, BODY, _baseMat, 'BODY');
    addGhost(8, 12, 4, 0, 18, 0, BODY, 'BODY');
    addBox(8.25, 12.25, 4.25, 0, 18, 0, JACKET, _overMat, 'JACKET');
    // Leg pivots at hip joint (y=12 = bottom of body) for walk animation
    _rLegPivot = new THREE.Group(); _rLegPivot.position.set( 2, 12, 0); _player.add(_rLegPivot);
    _lLegPivot = new THREE.Group(); _lLegPivot.position.set(-2, 12, 0); _player.add(_lLegPivot);
    function mkLeg(geo, mat, part) { var m = new THREE.Mesh(geo, mat); m.userData.part = part; return m; }
    _rLegPivot.add(mkLeg(makeBox(4,    12,    4,    0, -6, 0, RLEG),     _baseMat, 'RLEG'));
    _lLegPivot.add(mkLeg(makeBox(4,    12,    4,    0, -6, 0, LLEG),     _baseMat, 'LLEG'));
    addGhost(4, 12, 4, 0, -6, 0, RLEG, 'RLEG', _rLegPivot);
    addGhost(4, 12, 4, 0, -6, 0, LLEG, 'LLEG', _lLegPivot);
    _rLegPivot.add(mkLeg(makeBox(4.25, 12.25, 4.25, 0, -6, 0, RLEG_OUT), _overMat, 'RLEG_OUT'));
    _lLegPivot.add(mkLeg(makeBox(4.25, 12.25, 4.25, 0, -6, 0, LLEG_OUT), _overMat, 'LLEG_OUT'));
    // arms are built separately so they can be swapped on Alex/Steve toggle
    _buildArmMeshes();

    pivot = new THREE.Group();
    pivot.position.set(0, 16, 0);
    pivot.add(_player);
    scene.add(pivot);

    // Tap target: a single-pixel square that sits on the face under the pointer.
    var targetMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthTest: false, depthWrite: false
    });
    _targetMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), targetMat);
    _targetMesh.renderOrder = 999;
    _targetMesh.visible = false;
    scene.add(_targetMesh);

    // Hover outline around the part that will be painted.
    _hoverBox = new THREE.BoxHelper(_player, 0x6fe6dc);
    _hoverBox.material.depthTest = false;
    _hoverBox.material.transparent = true;
    _hoverBox.visible = false;
    scene.add(_hoverBox);

    threeOk = true;
    update3DVisibility();
    resize3D();
    animate3D();
  }

  function _buildArmMeshes() {
    if (!_player || !_baseMat || !_overMat) return;
    // Dispose old arm meshes and pivot groups
    _armMeshes.forEach(function (m) {
      if (m.parent) m.parent.remove(m);
      if (m.geometry) m.geometry.dispose();
    });
    _armMeshes = [];
    if (_rArmPivot) { _player.remove(_rArmPivot); _rArmPivot = null; }
    if (_lArmPivot) { _player.remove(_lArmPivot); _lArmPivot = null; }

    var w = alexModel ? 3 : 4;
    var ox = alexModel ? 5.5 : 6;
    var rUV = alexModel ? RARM_ALEX : RARM;
    var lUV = alexModel ? LARM_ALEX : LARM;
    var rOutW = w + 0.25;

    // Pivot at shoulder joint (y=24 = body top) so arm can swing around it
    _rArmPivot = new THREE.Group(); _rArmPivot.position.set(ox, 24, 0);
    _lArmPivot = new THREE.Group(); _lArmPivot.position.set(-ox, 24, 0);
    _player.add(_rArmPivot); _player.add(_lArmPivot);

    function mkMesh(geo, mat, part) {
      var m = new THREE.Mesh(geo, mat); m.userData.part = part; return m;
    }
    // Arms positioned at (0,-6,0) local to pivot so center is 6 below shoulder
    var rm  = mkMesh(makeBox(w,     12,    4,    0, -6, 0, rUV),     _baseMat, 'RARM');
    var lm  = mkMesh(makeBox(w,     12,    4,    0, -6, 0, lUV),     _baseMat, 'LARM');
    var rom = mkMesh(makeBox(rOutW, 12.25, 4.25, 0, -6, 0, RARM_OUT), _overMat, 'RARM_OUT');
    var lom = mkMesh(makeBox(rOutW, 12.25, 4.25, 0, -6, 0, LARM_OUT), _overMat, 'LARM_OUT');
    _rArmPivot.add(rm); _rArmPivot.add(rom);
    _lArmPivot.add(lm); _lArmPivot.add(lom);
    var rgm = addGhost(w, 12, 4, 0, -6, 0, rUV, 'RARM', _rArmPivot);
    var lgm = addGhost(w, 12, 4, 0, -6, 0, lUV, 'LARM', _lArmPivot);
    _armMeshes = [rm, lm, rom, lom, rgm, lgm];
  }
  function rebuildArms() {
    if (!threeOk) return;
    _buildArmMeshes();
    try { localStorage.setItem(LS_KEY + '_alex', alexModel ? '1' : '0'); } catch (e) {}
  }
  function loadAlexPref() {
    try { alexModel = localStorage.getItem(LS_KEY + '_alex') === '1'; } catch (e) {}
  }

  function showPreviewFallback() {
    var stage = document.getElementById('ms3DStage');
    var canvas = document.getElementById('ms3D');
    if (canvas) canvas.style.display = 'none';
    if (stage && !stage.querySelector('.ms-prev-fallback')) {
      var d = document.createElement('div');
      d.className = 'ms-prev-fallback';
      d.textContent = 'The 3D preview needs WebGL, which this device turned off. You can still paint and export your skin.';
      stage.appendChild(d);
    }
  }

  function resize3D() {
    if (!threeOk) return;
    var stage = document.getElementById('ms3DStage');
    if (!stage) return;
    var w = stage.clientWidth || 320, h = stage.clientHeight || 320;
    renderer.setPixelRatio(threeDPixelRatio());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    _needs3D = true;
  }

  var lastFrame = 0;
  var threeVisible = true;
  var _needs3D = true;       // render only when something actually changed
  var _threeInView = true;   // pause while the preview is scrolled off-screen
  var _renderCount = 0;      // exposed for tests: proves idle frames are skipped
  function request3D() { _needs3D = true; }
  function update3DVisibility() {
    var main = document.querySelector('.ms-main');
    var was = threeVisible;
    threeVisible = window.innerWidth > 760 || !main || main.getAttribute('data-view') === '3d';
    if (threeVisible && !was) _needs3D = true;
  }
  // Cap the 3D buffer a little lower on phones: the player is blocky, so 1.5x
  // looks the same but is much cheaper for the GPU and battery.
  function threeDPixelRatio() {
    var dpr = window.devicePixelRatio || 1;
    return Math.min(dpr, window.innerWidth <= 760 ? 1.5 : 2);
  }
  function animate3D(t) {
    requestAnimationFrame(animate3D);
    if (!threeOk || !threeVisible || !_threeInView || document.hidden) return;
    var now = t || 0;
    var moving = state.autoRotate || state.walkAnim;
    if (state.autoRotate && !dragging) pivot.rotation.y += 0.008;
    if (state.autoRotate) pivot.position.y = 16 + Math.sin(now * 0.0018) * 0.35;
    var settling = false;
    if (state.walkAnim) {
      var ta = now * 0.003, amp = 0.6;
      if (_rArmPivot) _rArmPivot.rotation.x =  Math.sin(ta) * amp;
      if (_lArmPivot) _lArmPivot.rotation.x = -Math.sin(ta) * amp;
      if (_rLegPivot) _rLegPivot.rotation.x = -Math.sin(ta) * amp;
      if (_lLegPivot) _lLegPivot.rotation.x =  Math.sin(ta) * amp;
      settling = true;
    } else {
      // Ease limbs back to rest, then stop redrawing while idle.
      if (_rArmPivot) { if (Math.abs(_rArmPivot.rotation.x) > 0.001) { _rArmPivot.rotation.x *= 0.85; settling = true; } else _rArmPivot.rotation.x = 0; }
      if (_lArmPivot) { if (Math.abs(_lArmPivot.rotation.x) > 0.001) { _lArmPivot.rotation.x *= 0.85; settling = true; } else _lArmPivot.rotation.x = 0; }
      if (_rLegPivot) { if (Math.abs(_rLegPivot.rotation.x) > 0.001) { _rLegPivot.rotation.x *= 0.85; settling = true; } else _rLegPivot.rotation.x = 0; }
      if (_lLegPivot) { if (Math.abs(_lLegPivot.rotation.x) > 0.001) { _lLegPivot.rotation.x *= 0.85; settling = true; } else _lLegPivot.rotation.x = 0; }
    }
    if (!moving && !settling && !_needs3D) return;
    renderer.render(scene, camera);
    _renderCount++;
    _needs3D = false;
  }

  // Pause rendering while the 3D preview is scrolled out of view (common on
  // phones where the cards sit below the player).
  function watch3DStage() {
    var stage = document.getElementById('ms3DStage');
    if (!stage || !window.IntersectionObserver) return;
    try {
      new IntersectionObserver(function (entries) {
        _threeInView = entries[0] ? entries[0].isIntersecting : true;
        if (_threeInView) _needs3D = true;
      }, { threshold: 0.01 }).observe(stage);
    } catch (e) {}
  }

  var dragging = false, lastX = 0, lastY = 0;
  function init3DControls() {
    var canvas = document.getElementById('ms3D');
    if (!canvas) return;
    // Mouse: tap paints, drag turns. Touch: one finger paints, two fingers
    // turn and pinch to zoom. A second finger rolls back the first dot so a
    // spin attempt never leaves a smear on the face.
    var _threeDown = null;
    var _threePtrs = new Set();
    var _touchPts = new Map();
    var _touchMode = null;
    var _touchStroke = null;
    var _touchGesture = null;
    var _pendingIso = null;

    function paintHitAt(hit) {
      if (!hit) return false;
      if (!maskAllows(hit.px, hit.py)) { blockedFeedback(); return false; }
      if (state.stamp) { applyStamp(state.stamp, hit.px, hit.py); return true; }
      if (state.tool === 'fill') {
        pushUndo(); fillAt(hit.px, hit.py);
        renderAll(); scheduleAutosave(); playPop();
        return true;
      }
      pushUndo();
      paintDot(hit.px, hit.py);
      renderAll(); scheduleAutosave();
      if (state.tool === 'eraser') playSquish(); else playPop();
      return true;
    }

    function touchDown(e) {
      _touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      if (_touchPts.size === 1 && !_touchGesture) {
        setAutoRotate(false);
        _touchMode = 'paint';
        _touchStroke = { beforeLen: undoStack.length, last: null };
        var hit = get3DHit(e.clientX, e.clientY);
        if (hit) {
          var now = Date.now();
          // Defer the double-tap until the finger lifts, so a second finger
          // landing to rotate cancels it instead of isolating a part.
          if (_lastTouchTap.part === hit.part && (now - _lastTouchTap.t) < 360 &&
              Math.hypot(e.clientX - _lastTouchTap.x, e.clientY - _lastTouchTap.y) < 18) {
            _pendingIso = { hit: hit, undoLenBefore: _lastTouchTap.undoLenBefore };
            _touchStroke = null;
            _touchMode = 'pending-iso';
            return;
          }
          var beforeLen = _touchStroke.beforeLen;
          var painted = paintHitAt(hit);
          if (painted) {
            _lastTouchTap = {
              part: hit.part, t: now, x: e.clientX, y: e.clientY,
              painted: true, undoLenBefore: beforeLen
            };
            show3DCursor(hit); set3DHighlight(hit);
            _touchStroke.last = { x: hit.px, y: hit.py };
          }
        }
        return;
      }
      if (_touchPts.size >= 2) {
        if (_pendingIso) {
          _pendingIso = null;
          _lastTouchTap = { part: null, t: 0, x: 0, y: 0, painted: false, undoLenBefore: 0 };
        }
        if (_touchStroke && undoStack.length > _touchStroke.beforeLen) {
          data = undoStack.pop();
          renderAll();
        }
        _touchStroke = null;
        _touchMode = 'gesture';
        var pts = Array.from(_touchPts.values());
        var a = pts[0], b = pts[1];
        _touchGesture = {
          dist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
          mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        };
        setAutoRotate(false);
      }
    }

    function touchMove(e) {
      if (!_touchPts.has(e.pointerId)) return;
      _touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (_touchMode === 'gesture' && _touchPts.size >= 2) {
        e.preventDefault();
        var pts = Array.from(_touchPts.values());
        var a = pts[0], b = pts[1];
        var dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        var mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (_touchGesture) {
          pivot.rotation.y += (mid.x - _touchGesture.mid.x) * 0.01;
          pivot.rotation.x = Math.max(-0.5, Math.min(0.5, pivot.rotation.x + (mid.y - _touchGesture.mid.y) * 0.006));
          camDist = Math.max(28, Math.min(110, camDist * (_touchGesture.dist / dist)));
          if (camera) camera.position.z = camDist;
          _needs3D = true;
        }
        _touchGesture = { dist: dist, mid: mid };
        return;
      }
      if (_touchMode === 'paint' && _touchPts.size === 1 && _touchStroke) {
        if (state.stamp || state.tool === 'fill') return;
        e.preventDefault();
        var hit = get3DHit(e.clientX, e.clientY);
        if (!hit || !maskAllows(hit.px, hit.py)) return;
        if (_touchStroke.last && _touchStroke.last.x === hit.px && _touchStroke.last.y === hit.py) return;
        paintDot(hit.px, hit.py);
        renderAll(); scheduleAutosave();
        if (state.tool === 'eraser') playSquish(); else playPop();
        _touchStroke.last = { x: hit.px, y: hit.py };
        show3DCursor(hit); set3DHighlight(hit);
      }
    }

    function touchUp(e) {
      _touchPts.delete(e.pointerId);
      if (_touchMode === 'gesture') {
        if (_touchPts.size < 2) _touchGesture = null;
        if (_touchPts.size === 0) { _touchMode = 'idle'; _touchStroke = null; }
        return;
      }
      if (_touchMode === 'pending-iso') {
        if (_touchPts.size === 0) {
          if (_pendingIso) {
            if (undoStack.length > _pendingIso.undoLenBefore) { data = undoStack.pop(); renderAll(); }
            toggleIsolation(_pendingIso.hit.part);
            _pendingIso = null;
          }
          _touchMode = 'idle';
          _touchStroke = null;
          _lastTouchTap = { part: null, t: 0, x: 0, y: 0, painted: false, undoLenBefore: 0 };
        }
        return;
      }
      if (_touchPts.size === 0) {
        if (_touchStroke && _touchStroke.last) scheduleAutosave();
        _touchStroke = null;
        _touchMode = 'idle';
        clearTimeout(_cursorTimer);
        _cursorTimer = setTimeout(function () { show3DCursor(null); set3DHighlight(null); }, 900);
      }
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') { touchDown(e); return; }
      _threePtrs.add(e.pointerId);
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      _threeDown = { x: e.clientX, y: e.clientY, t: Date.now(), moved: _threePtrs.size > 1 };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') { touchMove(e); return; }
      if (_threeDown && (Math.abs(e.clientX - _threeDown.x) > 7 || Math.abs(e.clientY - _threeDown.y) > 7)) {
        _threeDown.moved = true;
      }
      if (!dragging || !threeOk || !_threeDown || !_threeDown.moved) return;
      var dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      pivot.rotation.y += dx * 0.01;
      pivot.rotation.x = Math.max(-0.5, Math.min(0.5, pivot.rotation.x + dy * 0.006));
      _needs3D = true;
    });
    function stop(e) {
      if (e.pointerType === 'touch') { touchUp(e); return; }
      _threePtrs.delete(e.pointerId);
      var wasTap = _threeDown && !_threeDown.moved && (Date.now() - _threeDown.t) < 600 && _threePtrs.size === 0;
      _threeDown = null;
      dragging = false;
      if (wasTap && threeOk) handle3DTap(e);
    }
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', function (e) {
      if (e.pointerType === 'touch') {
        _touchPts.delete(e.pointerId); _touchStroke = null; _touchGesture = null; _touchMode = 'idle';
        return;
      }
      _threePtrs.delete(e.pointerId); _threeDown = null; dragging = false;
    });
    canvas.addEventListener('wheel', function (e) {
      if (!threeOk) return;
      e.preventDefault();
      camDist = Math.max(28, Math.min(110, camDist + (e.deltaY > 0 ? 4 : -4)));
      camera.position.z = camDist;
      _needs3D = true;
    }, { passive: false });
    // 3D hover: show where the tap lands and outline the part it belongs to
    canvas.addEventListener('pointermove', function (e) {
      if (!threeOk || e.pointerType === 'touch') return;
      var hit = dragging ? null : get3DHit(e.clientX, e.clientY);
      if (state.mode !== 'kid') setHighlightedPart(hit ? hit.part : null);
      set3DHighlight(hit);
      show3DCursor(hit);
    });
    canvas.addEventListener('pointerleave', function () {
      setHighlightedPart(null); set3DHighlight(null); show3DCursor(null);
    });

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { resize3D(); });
      var stage = document.getElementById('ms3DStage');
      if (stage) ro.observe(stage);
    }
    window.addEventListener('resize', function () { update3DVisibility(); resize3D(); });
    window.addEventListener('orientationchange', function () {
      update3DVisibility();
      setTimeout(resize3D, 200);
    });
  }

  // ---- wiring -------------------------------------------------------------
  function wire() {
    buildControls();
    var msMain = document.querySelector('.ms-main');
    function setView(view) {
      if (!msMain) return;
      msMain.setAttribute('data-view', view);
      var t2 = document.getElementById('msTab2D');
      var t3 = document.getElementById('msTab3D');
      if (t2) { t2.classList.toggle('active', view === '2d'); t2.setAttribute('aria-selected', view === '2d' ? 'true' : 'false'); }
      if (t3) { t3.classList.toggle('active', view === '3d'); t3.setAttribute('aria-selected', view === '3d' ? 'true' : 'false'); }
      update3DVisibility();
      _needs3D = true;
      if (view === '3d') setTimeout(resize3D, 60);
    }
    applyView = setView;
    var byId = function (id) { return document.getElementById(id); };
    if (byId('msModeBtn')) byId('msModeBtn').addEventListener('click', function () {
      setMode(state.mode === 'kid' ? 'full' : 'kid');
    });
    // kid tool row
    Array.prototype.forEach.call(document.querySelectorAll('.ms-kid-tool[data-tool]'), function (b) {
      b.addEventListener('click', function () { clearStamp(); setTool(b.getAttribute('data-tool')); });
    });
    if (byId('msKidUndo')) byId('msKidUndo').addEventListener('click', function () { undo(); playClick(); });
    if (byId('msKidWash')) byId('msKidWash').addEventListener('click', washToy);
    if (byId('msSoundBtn')) byId('msSoundBtn').addEventListener('click', function () { setSound(!state.sound); });
    if (byId('msKidBrush')) byId('msKidBrush').addEventListener('click', function () {
      setBrush(state.brush >= 4 ? 1 : state.brush + 1);
      toast('Brush ' + state.brush + 'px');
    });
    if (byId('msKidSpin')) byId('msKidSpin').addEventListener('click', function () {
      setAutoRotate(!state.autoRotate);
      toast(state.autoRotate ? 'Spinning' : 'Held still');
    });
    if (byId('msKidSymmetry')) byId('msKidSymmetry').addEventListener('click', function () {
      setSymmetry(!state.symmetry);
      toast(state.symmetry ? 'Mirror painting on' : 'Mirror painting off');
    });
    if (byId('msKidStamps')) byId('msKidStamps').addEventListener('click', function () {
      var drawer = byId('msStampDrawer');
      var btn = byId('msKidStamps');
      if (!drawer) return;
      var open = drawer.hidden;
      drawer.hidden = !open;
      if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if (colorInput) colorInput.addEventListener('input', function () { setColor(colorInput.value); });
    var byId = function (id) { return document.getElementById(id); };

    if (byId('msUndoBtn')) byId('msUndoBtn').addEventListener('click', undo);
    if (byId('msRedoBtn')) byId('msRedoBtn').addEventListener('click', redo);
    if (byId('msClearBtn')) byId('msClearBtn').addEventListener('click', clearSkin);
    if (byId('msSaveBtn')) byId('msSaveBtn').addEventListener('click', function () { saveSkin(); });
    if (byId('msLoadBtn')) byId('msLoadBtn').addEventListener('click', function () {
      if (loadSkin()) toast('Loaded your saved skin'); else toast('No saved skin yet');
    });
    if (byId('msExportBtn')) byId('msExportBtn').addEventListener('click', exportSkin);
    if (byId('msMinecraftHelpBtn')) byId('msMinecraftHelpBtn').addEventListener('click', openMinecraftModal);
    var mcModalEl = byId('msMinecraftModal');
    if (mcModalEl) mcModalEl.addEventListener('click', function (e) { if (e.target === mcModalEl) closeMinecraftModal(); });
    if (byId('msMinecraftModalClose')) byId('msMinecraftModalClose').addEventListener('click', closeMinecraftModal);
    if (byId('msEchoMirror')) byId('msEchoMirror').addEventListener('click', function () {
      setSymmetry(true); toast('Mirror painting on'); playClick(); closeMinecraftModal();
    });
    if (byId('msEchoCopyArm')) byId('msEchoCopyArm').addEventListener('click', function () {
      copyPart('RARM'); pastePart('LARM'); toast('Copied the right arm onto the left'); playClick(); closeMinecraftModal();
    });
    if (byId('msLiteBtn')) {
      var liteBtn = byId('msLiteBtn');
      liteBtn.setAttribute('aria-pressed', LITE ? 'true' : 'false');
      liteBtn.textContent = LITE ? 'Lite on' : 'Lite mode';
      liteBtn.classList.toggle('on', LITE);
      liteBtn.addEventListener('click', function () {
        try { localStorage.setItem('jvds_mc_lite', LITE ? '0' : '1'); } catch (e) {}
        location.reload();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMinecraftModal();
    });
    if (byId('msExport3DBtn')) byId('msExport3DBtn').addEventListener('click', exportThreeD);
    if (byId('msExportHDBtn')) byId('msExportHDBtn').addEventListener('click', exportHD);
    if (byId('msShareCodeBtn')) byId('msShareCodeBtn').addEventListener('click', copyShareCode);
    if (byId('msLoadCodeBtn')) byId('msLoadCodeBtn').addEventListener('click', promptLoadCode);
    if (byId('msShareSkinBtn')) byId('msShareSkinBtn').addEventListener('click', shareSkin);
    if (byId('msSaveFileBtn')) byId('msSaveFileBtn').addEventListener('click', saveProjectFile);
    if (byId('msLoadFileBtn') && byId('msJvskFile')) byId('msLoadFileBtn').addEventListener('click', function () { byId('msJvskFile').click(); });
    if (byId('msJvskFile')) byId('msJvskFile').addEventListener('change', function () {
      var jf = byId('msJvskFile').files && byId('msJvskFile').files[0];
      if (jf) openProjectFile(jf);
      byId('msJvskFile').value = '';
    });
    if (byId('msCheckBtn')) byId('msCheckBtn').addEventListener('click', function () { checkAndFixSkin(); playClick(); });
    if (byId('msCbBtn')) byId('msCbBtn').addEventListener('click', function () { setCbPalette(!cbPalette); playClick(); });
    initImportDrop();
    if (byId('msHdBtn')) {
      if (SKIN_HD) { byId('msHdBtn').textContent = 'Back to standard (64)'; byId('msHdBtn').classList.add('on'); byId('msHdBtn').setAttribute('aria-pressed', 'true'); }
      byId('msHdBtn').addEventListener('click', function () { setHdMode(!SKIN_HD); });
    }
    if (SKIN_HD) {
      ['msKidStamps', 'msStampDrawer', 'msExportHDBtn'].forEach(function (id) { var e = document.getElementById(id); if (e) e.style.display = 'none'; });
    }
    if (byId('msImportBtn') && fileInput) byId('msImportBtn').addEventListener('click', function () { fileInput.click(); });
    if (fileInput) fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      var img = new Image();
      img.onload = function () { importImage(img); fileInput.value = ''; };
      img.onerror = function () { toast('Could not read that image'); fileInput.value = ''; };
      var reader = new FileReader();
      reader.onload = function () { img.src = reader.result; };
      reader.readAsDataURL(f);
    });

    if (byId('msZoomIn'))  byId('msZoomIn').addEventListener('click', zoomIn);
    if (byId('msZoomOut')) byId('msZoomOut').addEventListener('click', zoomOut);
    if (byId('msStripZoomIn')) byId('msStripZoomIn').addEventListener('click', zoomIn);
    if (byId('msStripUndo'))   byId('msStripUndo').addEventListener('click', undo);

    // mobile strip tool buttons
    var stripBtns = document.querySelectorAll('.ms-strip-btn[data-tool]');
    Array.prototype.forEach.call(stripBtns, function (b) {
      b.addEventListener('click', function () { setTool(b.getAttribute('data-tool')); syncMobileStrip(); });
    });
    // mobile skin-tone swatches
    var toneBtns = document.querySelectorAll('.ms-tone-btn[data-tone]');
    Array.prototype.forEach.call(toneBtns, function (b) {
      b.addEventListener('click', function () { setColor(b.getAttribute('data-tone')); playClick(); });
    });

    // mobile part picker: zoom the paint stage onto one body part
    var partBtns = document.querySelectorAll('.ms-part-btn[data-part]');
    Array.prototype.forEach.call(partBtns, function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-part');
        if (key !== 'WHOLE' && msMain && msMain.getAttribute('data-view') === '3d') {
          setView('2d');
        }
        focusPart(key);
      });
    });

    // mobile brush cycle (1 to 4 skin pixels)
    if (byId('msStripBrush')) byId('msStripBrush').addEventListener('click', function () {
      setBrush(state.brush >= 4 ? 1 : state.brush + 1);
    });

    // always-visible primary action
    if (byId('msStripExport')) byId('msStripExport').addEventListener('click', function () {
      saveSkin(true);
      exportSkin();
    });

    // tap the mini player to see the full 3D preview
    if (byId('msMiniBtn')) byId('msMiniBtn').addEventListener('click', function () { setView('3d'); });

    // mobile strip color - keep in sync with main color input
    var mobileColor = byId('msMobileColor');
    if (mobileColor) {
      mobileColor.value = state.color;
      mobileColor.addEventListener('input', function () { setColor(mobileColor.value); });
    }
    function syncMobileStrip() {
      if (mobileColor) mobileColor.value = state.color;
      Array.prototype.forEach.call(stripBtns, function (b) {
        b.classList.toggle('on', b.getAttribute('data-tool') === state.tool);
      });
      var sb = byId('msStripBrush');
      if (sb) {
        sb.textContent = state.brush + 'px';
        sb.setAttribute('aria-label', 'Brush size ' + state.brush + (state.brush === 1 ? ' pixel' : ' pixels'));
      }
    }
    // also sync when setColor is called from swatches/colorInput
    var _origSetColor = setColor;
    setColor = function (hex) { _origSetColor(hex); if (mobileColor) mobileColor.value = hex; };
    syncMobileStrip();

    // Alex / Steve toggle
    var alexBtn = byId('msAlexBtn');
    if (alexBtn) {
      alexBtn.classList.toggle('on', alexModel);
      alexBtn.textContent = alexModel ? 'Alex (slim)' : 'Steve (wide)';
      alexBtn.addEventListener('click', function () {
        alexModel = !alexModel;
        alexBtn.classList.toggle('on', alexModel);
        alexBtn.textContent = alexModel ? 'Alex (slim)' : 'Steve (wide)';
        rebuildArms();
        toast(alexModel ? 'Alex (slim) arms' : 'Steve (wide) arms');
      });
    }

    // part copy / paste
    var copySelEl = byId('msCopyPartSel');
    var copyBtn   = byId('msCopyPartBtn');
    var pasteSelEl = byId('msPastePartSel');
    var pasteBtn   = byId('msPastePartBtn');
    if (copyBtn && copySelEl) {
      copyBtn.addEventListener('click', function () {
        var v = copySelEl.value;
        if (!v) { toast('Choose a source part first'); return; }
        copyPart(v);
      });
    }
    if (pasteBtn && pasteSelEl) {
      pasteBtn.disabled = true;
      pasteBtn.addEventListener('click', function () {
        var v = pasteSelEl.value;
        if (!v) { toast('Choose a target part first'); return; }
        pastePart(v);
      });
    }

    var symmBtn = byId('msSymmetryBtn');
    if (symmBtn) symmBtn.addEventListener('click', function () {
      setSymmetry(!state.symmetry);
      toast(state.symmetry ? 'Symmetry on' : 'Symmetry off');
    });

    var labelsBtn = byId('msLabelsBtn');
    if (labelsBtn) labelsBtn.addEventListener('click', function () {
      state.showLabels = !state.showLabels;
      labelsBtn.classList.toggle('on', state.showLabels);
      buildGridCache(); renderOverlay();
    });

    // Walk animation toggle
    var walkToggle = byId('msWalkAnim');
    if (walkToggle) walkToggle.addEventListener('change', function () { state.walkAnim = walkToggle.checked; });

    // View pan/zoom: reset button
    if (byId('msViewReset')) byId('msViewReset').addEventListener('click', function () {
      focusPart('WHOLE');
    });

    // HSL sliders
    var hueEl2  = byId('msHue'), satEl2 = byId('msSat'), litEl2 = byId('msLit');
    var hexEl2  = byId('msHexInput');
    var hueValEl = byId('msHueVal'), satValEl = byId('msSatVal'), litValEl = byId('msLitVal');
    function fromHsl() {
      var h = +(hueEl2 ? hueEl2.value : 0);
      var s = +(satEl2 ? satEl2.value : 100);
      var l = +(litEl2 ? litEl2.value : 50);
      if (hueValEl) hueValEl.textContent = h;
      if (satValEl) satValEl.textContent = s;
      if (litValEl) litValEl.textContent = l;
      var rgb = hslToRgb(h, s, l);
      var hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
      state.color = hex;
      state.rgba  = [rgb[0], rgb[1], rgb[2], 255];
      if (colorInput) colorInput.value = hex;
      if (colorVal)   colorVal.textContent = hex.toUpperCase();
      if (hexEl2)     hexEl2.value = hex.toUpperCase();
      highlightSwatch(hex);
      if (state.tool === 'eraser' || state.tool === 'eyedropper') setTool('pencil');
      addToHistory(hex);
      updateSliderGradients(h, s, l);
      var mc = byId('msMobileColor');
      if (mc) mc.value = hex;
    }
    if (hueEl2) hueEl2.addEventListener('input', fromHsl);
    if (satEl2) satEl2.addEventListener('input', fromHsl);
    if (litEl2) litEl2.addEventListener('input', fromHsl);
    if (hexEl2) hexEl2.addEventListener('change', function () {
      var v = hexEl2.value.trim().replace('#', '');
      if (/^[0-9a-f]{6}$/i.test(v) || /^[0-9a-f]{3}$/i.test(v)) setColor('#' + v.toLowerCase());
    });
    if (hexEl2) hexEl2.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') hexEl2.dispatchEvent(new Event('change'));
    });

    // Skin gallery
    if (byId('msSkinGalleryBtn')) byId('msSkinGalleryBtn').addEventListener('click', openSkinModal);
    var skinModal2 = document.getElementById('msSkinModal');
    if (skinModal2) skinModal2.addEventListener('click', function (e) { if (e.target === skinModal2) closeSkinModal(); });
    if (byId('msSkinModalClose')) byId('msSkinModalClose').addEventListener('click', closeSkinModal);
    if (byId('msSkinModalSave')) byId('msSkinModalSave').addEventListener('click', function () {
      var n = prompt('Name this skin:', 'Skin ' + (skinSlots.length + 1));
      if (n !== null) saveToSlot(n || ('Skin ' + (skinSlots.length + 1)), -1);
    });

    var gridToggle = byId('msShowGrid');
    if (gridToggle) gridToggle.addEventListener('change', function () {
      state.showGrid = gridToggle.checked; buildGridCache(); renderOverlay();
    });
    var overToggle = byId('msShowOverlay');
    if (overToggle) overToggle.addEventListener('change', function () {
      state.showOverlay = overToggle.checked;
      if (_player) _player.traverse(function (o) {
        var p = o.userData && o.userData.part;
        if (p && (p === 'HAT' || p === 'JACKET' || /_OUT$/.test(p))) o.visible = state.showOverlay;
      });
    });
    var rotToggle = byId('msAutoRotate');
    if (rotToggle) rotToggle.addEventListener('change', function () { setAutoRotate(rotToggle.checked); });

    // mobile view tabs
    if (byId('msTab2D')) byId('msTab2D').addEventListener('click', function () { setView('2d'); });
    if (byId('msTab3D')) byId('msTab3D').addEventListener('click', function () {
      // bring the part view back to whole skin so the 3D tab opens on the full player
      closeSheet();
      setView('3d');
    });

    // mobile controls sheet
    var sideEl = byId('msSide');
    var backdropEl = byId('msSheetBackdrop');
    var moreBtn = byId('msTabMore');
    function openSheet() {
      if (!sideEl) return;
      sideEl.classList.add('open');
      sideEl.setAttribute('role', 'dialog');
      sideEl.setAttribute('aria-modal', 'true');
      if (backdropEl) backdropEl.hidden = false;
      if (moreBtn) moreBtn.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    }
    function closeSheet() {
      if (!sideEl) return;
      sideEl.classList.remove('open');
      sideEl.removeAttribute('role');
      sideEl.removeAttribute('aria-modal');
      if (backdropEl) backdropEl.hidden = true;
      if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }
    if (moreBtn) moreBtn.addEventListener('click', function () {
      if (sideEl && sideEl.classList.contains('open')) closeSheet(); else openSheet();
    });
    if (byId('msSheetClose')) byId('msSheetClose').addEventListener('click', closeSheet);
    if (backdropEl) backdropEl.addEventListener('click', closeSheet);

    // modal
    function openModal() { if (modal) modal.classList.add('open'); }
    function closeModal() { if (modal) modal.classList.remove('open'); }
    if (byId('msHelpBtn')) byId('msHelpBtn').addEventListener('click', openModal);
    if (byId('msSheetHelp')) byId('msSheetHelp').addEventListener('click', function () { closeSheet(); openModal(); });
    if (byId('msSheetMode')) byId('msSheetMode').addEventListener('click', function () { setMode(state.mode === 'kid' ? 'full' : 'kid'); closeSheet(); });
    if (byId('msSheetLite')) byId('msSheetLite').addEventListener('click', function () {
      try { localStorage.setItem('jvds_mc_lite', LITE ? '0' : '1'); } catch (e) {}
      location.reload();
    });
    ['ms3D', 'msOverlay'].forEach(function (id) {
      var el = byId(id);
      if (el) el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    if (byId('msModalClose')) byId('msModalClose').addEventListener('click', closeModal);
    if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal && modal.classList.contains('open')) closeModal();
      else if (e.key === 'Escape' && skinModalOpen) closeSkinModal();
      else if (e.key === 'Escape' && sideEl && sideEl.classList.contains('open')) closeSheet();
      var tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); redo(); }
      else if (e.key === 'p') setTool('pencil');
      else if (e.key === 'e') setTool('eraser');
      else if (e.key === 'f') setTool('fill');
      else if (e.key === 'i') setTool('eyedropper');
      else if (e.key === 'h') setTool('hand');
      else if (e.key === '[') setBrush(Math.max(1, state.brush - 1));
      else if (e.key === ']') setBrush(Math.min(4, state.brush + 1));
      else if (e.key === '+' || e.key === '=') zoomIn();
      else if (e.key === '-' || e.key === '_') zoomOut();
      else if (e.key === 's') {
        setSymmetry(!state.symmetry);
        toast(state.symmetry ? 'Symmetry on' : 'Symmetry off');
      }
      else if (e.key === 'l') {
        state.showLabels = !state.showLabels;
        var lb = document.getElementById('msLabelsBtn');
        if (lb) lb.classList.toggle('on', state.showLabels);
        buildGridCache(); renderOverlay();
      }
    });
  }

  // ---- ember guide --------------------------------------------------------
  function initGuide() {
    var tries = 0;
    (function tryInit() {
      if (window.EmberGuide) {
        try {
          var small = window.matchMedia && window.matchMedia('(max-width:760px)').matches;
          var kid = state.mode === 'kid';
          var steps;
          if (kid) {
            var pick = { target: '#msStarters', title: 'Pick a toy', text: 'Tap a starter to dress up a hero, dino or space explorer. Then colour it in.' };
            var paint = LITE
              ? { target: '#msPaintStage', title: 'Colour it in', text: 'Pick a crayon, then drag on the flat skin. Oops undoes, and Wash starts again.' }
              : (small
                ? { target: '#msKidToolbar', title: 'Colour it in', text: 'Pick a crayon, then tap the player. Oops undoes, and Wash starts again.' }
                : { target: '#ms3DStage', title: 'See it in 3D', text: 'Tap the player to add colour. Drag it to turn it around.' });
            var save = small
              ? { target: '#msStripExport', title: 'Save your skin', text: 'Tap Save and Export. We show you how to put it in Minecraft.' }
              : { target: '#msExportBtn', title: 'Save your skin', text: 'Press Export PNG, then follow the three steps to put it in Minecraft.' };
            steps = [pick, paint, save];
          } else {
            steps = small ? [
              { target: '#msPartStrip', title: 'Pick a part', text: 'Tap Head, Body, Arms or Legs to zoom in. Each square is one skin pixel.' },
              { target: '#msPaintStage', title: 'Paint the texture', text: 'Drag to paint. Pinch with two fingers to zoom, and the bottom bar has your tools.' },
              { target: '#msStripExport', title: 'Save and export', text: 'Press Save and Export to keep the PNG and use it in Minecraft.' }
            ] : [
              { target: '#msPaintStage', title: 'Paint the texture', text: 'This is your skin laid flat. Drag to paint, and use the tools on the left.' },
              { target: '#ms3DStage', title: 'See it in 3D', text: 'Your player updates as you paint. Drag the model to turn it around.' },
              { target: '#msExportBtn', title: 'Export your skin', text: 'Press Export PNG to keep the file and use it in Minecraft.' }
            ];
          }
          window.EmberGuide.init({ id: 'minecraft-skin-editor-2', steps: steps });
        } catch (e) {}
        return;
      }
      if (tries++ < 12) setTimeout(tryInit, 350);
    })();
  }

  // ---- boot ---------------------------------------------------------------
  function isCompact() {
    if (!window.matchMedia) return false;
    if (window.matchMedia('(max-width:760px)').matches) return true;
    // short landscape phones use the side-by-side layout, but still paint with a finger
    return window.innerWidth <= 1000 && window.innerHeight <= 520 && window.innerWidth > window.innerHeight;
  }

  function boot() {
    try { var appEl = document.querySelector('.ms-app'); if (appEl && LITE) appEl.classList.add('ms-lite'); } catch (e) {}
    initPartGroups();
    loadZoom();
    // On small screens with no saved zoom preference, default to 16x so each pixel
    // is sharp when the stage is zoomed to a body part.
    try {
      if (window.innerWidth < 600 && localStorage.getItem(LS_KEY + '_zoom') === null) {
        zoomIdx = 2; // 16x
      }
    } catch (_) {}
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        state.autoRotate = false;
        var spinBox = document.getElementById('msAutoRotate');
        if (spinBox) spinBox.checked = false;
      }
    } catch (_) {}
    loadAlexPref();
    loadColorHistory();
    loadSoundPref();
    loadSkinSlots();
    try {
      var savedMode = localStorage.getItem(LS_KEY + '_mode');
      state.mode = savedMode === 'full' ? 'full' : 'kid';
    } catch (e) { state.mode = 'kid'; }
    if (state.mode === 'kid') { state.autoRotate = false; state.brush = 2; }
    wire();
    setSymmetry(state.symmetry);
    setAutoRotate(state.autoRotate);
    setBrush(state.brush);
    updateSoundUI();
    updateEmberLine();
    renderColorHistory();
    updateHslSliders();
    initCanvasPanZoom();
    if (!LITE) {
      init3DControls();
      loadThree(function () { init3D(); setTimeout(resize3D, 400); });
    }
    watch3DStage();
    loadSkinArt();
    try { _emberImg = new Image(); _emberImg.src = '../games/chars/ember.png'; } catch (e) {}
    applyZoom(); // resize canvases to stored zoom level before first render
    var hadSaved = loadSkin();
    if (!hadSaved) { templateClassic(); renderAll(); markTemplate('classic'); }
    renderAll();
    updateUndoButtons();
    setMode(state.mode, true);
    initGuide();
    // Phones start on the head: 64 px of texture squeezed into 340 px is too small
    // for a finger, an 8x8 face at part zoom is comfortable.
    try {
      if (isCompact()) {
        setTimeout(function () { focusPart('HEAD'); }, 40);
      }
    } catch (_) {}
    var _lastViewportW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth === _lastViewportW) return;
      _lastViewportW = window.innerWidth;
      if (isCompact() && currentPart && currentPart !== 'WHOLE') {
        focusPart(currentPart);
      }
    });
    setTimeout(resize3D, 400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // A #skin= / ?skin= link reopens a shared skin once the editor is ready.
  (function loadSharedSkin() {
    try {
      var m = /[#?&]skin=([^&]+)/.exec(location.hash) || /[?&]skin=([^&]+)/.exec(location.search);
      if (m) setTimeout(function () { applyShareCode(decodeURIComponent(m[1])); }, 300);
    } catch (e) {}
  })();

  // small public surface for tests and cross-tool integration
  window.JVDSMinecraftSkin = {
    size: SIZE,
    getRenderCount: function () { return _renderCount; },
    getData: function () { return data; },
    setColor: setColor,
    setTool: setTool,
    setBrush: setBrush,
    applyTemplate: applyTemplate,
    focusPart: focusPart,
    getView: function () {
      return {
        scale: viewScale, panX: viewPanX, panY: viewPanY, part: currentPart, threeVisible: threeVisible,
        rotationY: pivot ? pivot.rotation.y : 0, camDist: camDist
      };
    },
    undo: undo,
    redo: redo,
    exportSkin: exportSkin,
    toDataURL: function () { syncOffscreen(); return off.toDataURL('image/png'); },
    // kid-mode helpers for tests and other tools
    setMode: setMode,
    getMode: function () { return state.mode; },
    getState: function () {
      return {
        mode: state.mode, tool: state.tool, symmetry: state.symmetry, stamp: state.stamp,
        brush: state.brush, autoRotate: state.autoRotate, sound: state.sound, hasMask: !!paintMask
      };
    },
    paintPixel: function (x, y) { paintPixelAt(x, y); },
    uvToPixel: uvToPixel,
    setStamp: setStamp,
    applyStamp: applyStamp,
    setSymmetry: setSymmetry,
    toggleIsolation: function (part) { toggleIsolation(part); },
    clearIsolation: clearIsolation,
    getIsolated: function () { return _isolatedPart; },
    has3DTarget: function () { return !!(_targetMesh && _hoverBox); },
    buildPolaroid: buildPolaroidCanvas,
    buildThreeD: buildThreeDCanvas,
    exportThreeD: exportThreeD,
    buildShareCode: buildShareCode,
    applyShareCode: applyShareCode,
    buildHD: buildHDCanvas,
    exportHD: exportHD,
    checkSkin: checkSkin,
    fixSkin: checkAndFixSkin,
    importFile: importDropFile,
    getModel: function () { return alexModel ? 'slim' : 'classic'; },
    setCbPalette: setCbPalette,
    getCbPalette: function () { return cbPalette; },
    getHD: function () { return SKIN_HD; },
    setHdMode: setHdMode,
    wash: washToy,
    setSound: setSound,
    getMask: function () { return paintMask; },
    celebrate: celebrate
  };
})();
