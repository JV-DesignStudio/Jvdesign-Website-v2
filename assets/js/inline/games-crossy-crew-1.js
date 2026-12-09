(function(){
const C = document.getElementById('game'), ctx = C.getContext('2d');
const $ = id => document.getElementById(id);
const audio = window.AudioEffects ? new AudioEffects(.5) : null;
const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduceMotion = !!(motionQuery && motionQuery.matches);
if (motionQuery) {
  const onMotionChange = e => { reduceMotion = e.matches; };
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
  else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
}
function announce(msg) {
  const el = $('jvds-announce');
  if (!el) return;
  el.textContent = msg;
}
const sys = window.GameSystem ? new GameSystem('crossy-crew','Crossy Crew','pip') : null;
const storyRun = window.__storyRun = window.StoryRun ? new StoryRun({
  id:'crossy-crew', gameSystem:sys, title:'Crossy Crew', character:'Pip',
  open:'Pip and Echo are at the edge of a busy crossing and the road stretches on forever.',
  objective:'Hop as far as you can without getting squished or swept away.',
  beats:[{at:0,text:'The first road has slow traffic. Time it.'},{at:.4,text:'Rivers appear. Ride the logs across.'},{at:.8,text:'Traffic is thick, trains run, and the logs are small.'}],
  cap:300,
  result:{
    success:'Pip and Echo reach the meadow on the far side.',
    partial:'Close call. One more hop and they would have made it.',
    fail:'Splat. But they study the traffic pattern for next time.'
  },
  onRestart:function(){ startGame(); }
}) : null;

let W, H, dpr;
const COLS = 9;
const VISIBLE_ROWS = 12;
let cellW, cellH;
let running = false, dead = false, paused = false;
let player, rows, cameraY, furthest, score, coins, hops;
let echo = null, combo = 0, comboPop = 0, shield = false, magnetT = 0, slowT = 0, graceT = 0;
let doubleT = 0;
let forwardStreak = 0;
let secondUsed = false, savedPending = false, pendingReason = '';
let best = (sys ? GameSystem.getBestScore('crossy-crew') : 0) || 0;
let bestDistance = 0, bestCombo = 0, goldenCaught = 0, checkpointsReached = 0;
let timeLeft = 0, mode = 'classic', modeCfg = null, modeScoreMul = 1;
let maxCombo = 0;
let seededRand = null, runSeed = '';
let unlockedBadges = {};
let storageOk = true;
let dailyBest = 0;
const REVIVE_COST = 3;

// ── Run modes ─────────────────────────────────────────────────────────────
const MODES = {
  classic:   { label: 'Classic',     desc: 'Endless traffic, trains and rivers. Keep hopping as far as you can.', scorer: 1,   revive: true,  hazards: true,  time: 0 },
  daily:     { label: 'Daily',       desc: 'One seeded crossing a day. Everyone meets the same road.',          scorer: 1,   revive: true,  hazards: true,  time: 0, seed: 'daily' },
  timeattack:{ label: 'Time Attack', desc: '90 seconds on the clock. Every hop counts, and stopping loses.',      scorer: 1.5, revive: true,  hazards: true,  time: 90 },
  onelife:   { label: 'One Life',    desc: 'No second chances and faster traffic. Score is worth 1.5x.',          scorer: 1.5, revive: false, hazards: true,  faster: true },
  practice:  { label: 'Practice',    desc: 'Slow roads only, no rivers or trains. A safe place to learn.',        scorer: .5,  revive: true,  hazards: true,  slow: true, noBest: true, noHazards: true }
};
try { const savedMode = localStorage.getItem('jvds_cc_mode'); if (savedMode && MODES[savedMode]) mode = savedMode; } catch (e) {}
modeCfg = MODES[mode] || MODES.classic;
modeScoreMul = modeCfg.scorer || 1;

function seededFrom(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  return function () {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
// Daily rows each get their own stream (see makeRow), so a row looks the same
// no matter which order the player uncovers rows in.
let activeRowRand = null;
function rand() {
  if (activeRowRand) return activeRowRand();
  return seededRand ? seededRand() : Math.random();
}

// ── Daily challenge + streak ──────────────────────────────────────────────
function getDayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function getDailyGoal() {
  const d = new Date();
  const dayOfYear = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  return 30 + (dayOfYear % 40); // 30-69 hops
}
let dailyGoal = getDailyGoal();
let dailyTodayKey = getDayKey();
const CC_STREAK_KEY = 'jvds_cc_streak';
let streakData = (function () {
  try {
    const o = JSON.parse(localStorage.getItem(CC_STREAK_KEY) || '{}');
    const today = getDayKey();
    return { streak: o.streak | 0, lastDay: o.lastDay || '', doneToday: o.lastDay === today };
  } catch (e) { return { streak: 0, lastDay: '', doneToday: false }; }
}());
function saveStreakData(streak, day) {
  try {
    const o = JSON.parse(localStorage.getItem(CC_STREAK_KEY) || '{}');
    o.streak = streak; o.lastDay = day;
    localStorage.setItem(CC_STREAK_KEY, JSON.stringify(o));
  } catch (e) {}
}
function updateDailyHint() {
  const el = document.getElementById('dailyHint');
  if (!el) return;
  const streakStr = streakData.doneToday && streakData.streak >= 2 ? ' (' + streakData.streak + '-day streak)' : '';
  el.textContent = streakData.doneToday
    ? '✅ Daily done' + streakStr
    : '🏁 Today: hop ' + dailyGoal + ' steps';
}
function dayKeyOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function checkDailyOnEnd(runScore) {
  if (runScore >= dailyGoal && !streakData.doneToday) {
    const today = getDayKey();
    const yesterday = dayKeyOffset(-1);
    const newStreak = streakData.lastDay === yesterday ? streakData.streak + 1 : 1;
    streakData = { streak: newStreak, lastDay: today, doneToday: true };
    saveStreakData(newStreak, today);
  }
  const el = document.getElementById('dailyLine');
  if (!el) return;
  if (streakData.doneToday) {
    el.textContent = streakData.streak >= 3 ? '🔥 ' + streakData.streak + '-day streak!' : '✅ Daily done! ' + runScore + '/' + dailyGoal + ' hops';
  } else {
    el.textContent = '🏁 Today: ' + runScore + '/' + dailyGoal + ' hops - keep crossing!';
  }
  updateDailyHint();
}

const CREW = [
  {id:'pip',      name:'Pip',      emoji:'🐢', unlock:null, perk:'+1 starting coin', perkId:'pip'},
  {id:'echo',     name:'Echo',     emoji:'🐟', unlock:{type:'score',n:100}, perk:'+1 coin per pickup', perkId:'echo'},
  {id:'stardust', name:'Stardust', emoji:'⭐', unlock:{type:'score',n:250}, perk:'Powers last 25% longer', perkId:'stardust'},
  {id:'lumo',     name:'Lumo',     emoji:'🦊', unlock:{type:'score',n:500}, perk:'Bigger coin magnet', perkId:'lumo'},
];
let selectedChar = 'pip';
try { selectedChar = localStorage.getItem('jvds_cc_char') || 'pip'; } catch(e) {}
function isUnlocked(c) { return !c.unlock || best >= c.unlock.n; }
if (!CREW.find(c => c.id === selectedChar && isUnlocked(c))) selectedChar = 'pip';

// Crew perks are small, readable bonuses. They never change a losing condition,
// so a new player still meets the same honest rules on every character.
let perkStartCoins = 0, perkCoinBonus = 0, perkPowerMul = 1, perkMagnetRange = 2;
function applyCrewPerk() {
  perkStartCoins = selectedChar === 'pip' ? 1 : 0;
  perkCoinBonus = selectedChar === 'echo' ? 1 : 0;
  perkPowerMul = selectedChar === 'stardust' ? 1.25 : 1;
  perkMagnetRange = selectedChar === 'lumo' ? 3 : 2;
}

// ── Pixel Studio skin ─────────────────────────────────────────────────────
// Pixel Studio sends a transparent PNG to localStorage under jvds_sprite_player.
// If it is there, let the learner play as their own character.
let pixelSkin = null, pixelSkinUrl = '', pixelSkinOn = false;

function readPixelSkinUrl() {
  try { return localStorage.getItem('jvds_sprite_player') || ''; } catch (e) { return ''; }
}
function initPixelSkin() {
  pixelSkinUrl = readPixelSkinUrl();
  try { pixelSkinOn = localStorage.getItem('jvds_cc_skin') === 'pixel'; } catch (e) { pixelSkinOn = false; }
  if (!pixelSkinUrl) pixelSkinOn = false;
  if (pixelSkinUrl) {
    const img = new Image();
    img.onload = () => { pixelSkin = img; renderSkinButton(); updateCrewUI(); };
    img.onerror = () => { pixelSkin = null; pixelSkinOn = false; renderSkinButton(); };
    img.src = pixelSkinUrl;
  } else {
    pixelSkin = null;
  }
  renderSkinButton();
}
function renderSkinButton() {
  const wrap = $('skinRow');
  if (!wrap) return;
  if (!pixelSkinUrl) { wrap.innerHTML = ''; wrap.style.display = 'none'; return; }
  wrap.style.display = '';
  wrap.innerHTML = '<button type="button" class="crew-btn' + (pixelSkinOn ? ' selected' : '') + '" id="skinBtn" aria-pressed="' + (pixelSkinOn ? 'true' : 'false') + '" title="Play as the character you made in Pixel Studio"><span style="font-size:26px">🎨</span><span>My character</span></button>';
  const btn = $('skinBtn');
  if (btn) btn.onclick = () => {
    pixelSkinOn = !pixelSkinOn;
    try { localStorage.setItem('jvds_cc_skin', pixelSkinOn ? 'pixel' : 'off'); } catch (e) { storageOk = false; }
    renderSkinButton();
    updateCrewUI();
    toast(pixelSkinOn ? 'Your character is hopping!' : 'Back to Pip');
    announce(pixelSkinOn ? 'Your Pixel Studio character will hop.' : 'Using Pip again.');
  };
}
// If Pixel Studio is open in another tab, pick up a freshly sent character.
window.addEventListener('focus', () => {
  if (readPixelSkinUrl() !== pixelSkinUrl) initPixelSkin();
});

// ── Badges, records and daily best ────────────────────────────────────────
const BADGES = [
  { id:'first10',  label:'First 10',   test: () => furthest >= 10 },
  { id:'rows25',   label:'25 rows',    test: () => furthest >= 25 },
  { id:'score500', label:'500 pts',    test: () => score >= 500 },
  { id:'combo5',   label:'Combo x5',   test: () => maxCombo >= 5 },
  { id:'golden3',  label:'3 gold flies', test: () => goldenCaught >= 3 },
  { id:'dailyDone', label:'Daily done', test: () => streakData.doneToday }
];
try {
  const raw = localStorage.getItem('jvds_cc_badges');
  const parsed = raw ? JSON.parse(raw) : {};
  unlockedBadges = parsed && typeof parsed === 'object' ? parsed : {};
} catch (e) { unlockedBadges = {}; }
function saveBadges() {
  try { localStorage.setItem('jvds_cc_badges', JSON.stringify(unlockedBadges)); } catch (e) { storageOk = false; }
}
function unlockBadges() {
  let fresh = [];
  BADGES.forEach(b => {
    if (!unlockedBadges[b.id] && b.test()) { unlockedBadges[b.id] = true; fresh.push(b.label); }
  });
  if (fresh.length) {
    saveBadges();
    renderBadges();
    toast('Badge: ' + fresh[0]);
    announce('Badge unlocked: ' + fresh.join(', ') + '.');
  }
}
function renderBadges() {
  const els = [$('badgeRow'), $('badgeEnd'), $('ccEndBadges')];
  const html = BADGES.map(b => '<span class="badge' + (unlockedBadges[b.id] ? '' : ' locked') + '">' + (unlockedBadges[b.id] ? '★ ' : '☆ ') + b.label + '</span>').join('');
  els.forEach(el => { if (el) el.innerHTML = html; });
}
try { bestDistance = parseInt(localStorage.getItem('jvds_cc_bestdist'), 10) || 0; } catch (e) { bestDistance = 0; }
try { bestCombo = parseInt(localStorage.getItem('jvds_cc_bestcombo'), 10) || 0; } catch (e) { bestCombo = 0; }
function loadDailyBest() {
  try {
    const o = JSON.parse(localStorage.getItem('jvds_cc_daily') || '{}');
    dailyBest = o.date === getDayKey() ? (o.best | 0) : 0;
  } catch (e) { dailyBest = 0; }
}
function saveDailyBest(value) {
  if (value <= dailyBest) return;
  dailyBest = value;
  try { localStorage.setItem('jvds_cc_daily', JSON.stringify({ date: getDayKey(), best: value })); } catch (e) { storageOk = false; }
}
function saveRecords() {
  if (furthest > bestDistance) {
    bestDistance = furthest;
    try { localStorage.setItem('jvds_cc_bestdist', String(bestDistance)); } catch (e) { storageOk = false; }
  }
  if (maxCombo > bestCombo) {
    bestCombo = maxCombo;
    try { localStorage.setItem('jvds_cc_bestcombo', String(bestCombo)); } catch (e) { storageOk = false; }
  }
  if (mode === 'daily') saveDailyBest(score);
}
loadDailyBest();

const TIPS = [
  'Pip says: time the gap, not the panic. Wait for the car to pass.',
  'Echo says: logs move under you. Keep your balance and hop early.',
  'Lumo says: coins are worth 50 points, and 3 coins can save a run.',
  'Stardust says: combos reward forward hops. Backwards steps reset them.',
  'Pip says: golden flies are rare. Grab one for 200 points and 2 coins.',
  'Echo says: checkpoints every 40 rows top up your shield and coins.',
  'Lumo says: Practice mode has gentle roads if the traffic feels too fast.',
  'Stardust says: Time Attack is 90 seconds. Do not stop on the grass.'
];

let last = 0, idleTimer = 0, particles = [], popups = [], motes = [];
let nearMissFlash = []; // {row, x, timer}
let hopPath = []; // current run: [{col, row}] per hop
let ghostPath = []; // best run path loaded from localStorage
let ghostIdx = 0;
try { const g = localStorage.getItem('jvds_cc_ghost'); if (g) ghostPath = JSON.parse(g); } catch(e) {}
let lastBiomeName = '';
let hopAnim = 0;
let vignette = null, vigKey = '';
let lightGrad = null, lightKey = '';

const MISSION = [10, 25, 50, 100];
const milestones = window.JVDSShowcase ? new JVDSShowcase.Milestones(MISSION, function (m) {
  award(100);
  coins += 2;
  toast('Goal reached: ' + m + ' rows! +100');
  try { audio?.playSuccess?.(); } catch(e) {}
  for (let i = 0; i < 14; i++) {
    particles.push({ x: player.col * cellW + cellW / 2, y: screenY(player.row) + cellH / 2, vx: (Math.random() - .5) * 240, vy: -Math.random() * 240, life: 1, color: '#86efac', size: 3 });
  }
  popups.push({ x: W / 2, y: H * .3, text: 'GOAL ' + m, life: 1.4, color: '#bbf7d0', size: 26 });
}) : null;
const shake = window.JVDSShowcase ? new JVDSShowcase.Shake(14) : null;
function shakeHit(n) { if (shake && !reduceMotion) shake.hit(n); }
let dustTimer = 0;

// Read-only debug handle so tests can verify mobile movement, death state and
// showcase progression without poking at canvas pixels.
window.__crossy = {
  get col() { return player ? player.col : -1; },
  get row() { return player ? player.row : -1; },
  get hops() { return hops; },
  get score() { return score; },
  get best() { return best; },
  get coins() { return coins; },
  get dead() { return dead; },
  get running() { return running; },
  get milestone() { return milestones ? milestones.next() : null; },
  get shake() { return shake ? shake.amount : 0; },
  get shakeHits() { return shake ? shake.hits : 0; },
  get echo() { return !!echo; },
  get hasCompanion() { return !!echo; },
  get combo() { return combo; },
  get shield() { return shield; },
  get magnet() { return magnetT > 0; },
  get slow() { return slowT > 0; },
  get zone() { return furthest == null ? '' : biomeAt(furthest).name; },
  get forwardStreak() { return forwardStreak; },
  get selectedChar() { return selectedChar; },
  get crew() { return CREW.map(c => ({ id:c.id, name:c.name, emoji:c.emoji, unlocked:isUnlocked(c) })); },
  get mode() { return mode; },
  get modeLabel() { return modeCfg ? modeCfg.label : 'Classic'; },
  get bestDistance() { return bestDistance; },
  get bestCombo() { return bestCombo; },
  get maxCombo() { return maxCombo; },
  get golden() { return goldenCaught; },
  get checkpoints() { return checkpointsReached; },
  get doubleCoins() { return doubleT > 0; },
  get timeLeft() { return timeLeft; },
  get paused() { return paused; },
  get reduceMotion() { return reduceMotion; },
  get dailyGoal() { return dailyGoal; },
  get dailyBest() { return dailyBest; },
  get badges() { return Object.assign({}, unlockedBadges); },
  get storageOk() { return storageOk; },
  get px() { return player ? player.x : null; },
  get onLog() { return !!(player && player.onLog); },
  get pixelSkin() { return pixelSkinOn; }
};
// Narrow test hooks so the browser suite can reach the new systems without
// poking at canvas pixels. Not used by gameplay.
window.__crossyTest = {
  setCoins: n => { coins = n; hud(); },
  grant: k => applyPower(k),
  kill: r => die(r || 'Test splat'),
  restart: () => startGame(),
  pause: () => pauseGame(),
  resume: () => resumeGame(),
  setMode: m => { if (MODES[m]) setMode(m); },
  addScore: n => { score += n; hud(); },
  setFurthest: n => { furthest = Math.max(0, n); hud(); },
  setTime: n => { timeLeft = Math.max(0, n); hud(); },
  rowsSummary: n => {
    const out = [];
    for (let i = 1; i <= n; i++) out.push(getRow(i).type);
    return out;
  },
  forceGoldenRow: () => {
    const r = getRow(player.row + 1);
    r.type = GRASS; r.items = (r.items || []).filter(t => t.col !== player.col);
    r.hasGolden = player.col; r.hasCoin = -1; r.hasPower = null;
  },
  forceCoinRow: () => {
    const r = getRow(player.row + 1);
    r.type = GRASS; r.items = (r.items || []).filter(t => t.col !== player.col);
    r.hasCoin = player.col; r.hasGolden = -1; r.hasPower = null;
  },
  forceCheckpointRow: () => {
    const r = getRow(player.row + 1);
    r.type = SAFE; r.checkpoint = true; r._visited = false;
    r.items = []; r.hasCoin = -1; r.hasGolden = -1; r.hasPower = null;
  },
  forcePowerRow: () => { const r = getRow(player.row); r.hasPower = { col: player.col, kind: 'shield' }; },
  rowInfo: n => { const r = getRow(n); return { type: r.type, checkpoint: !!r.checkpoint, golden: r.hasGolden != null ? r.hasGolden : -1, coin: r.hasCoin != null ? r.hasCoin : -1, power: r.hasPower || null }; },
  rowDetail: n => {
    const r = getRow(n);
    return {
      type: r.type,
      speed: r.speed || 0,
      items: (r.items || []).length,
      logs: r.type === RIVER ? (r.items || []).map(it => ({ x: it.x, w: it.w })) : []
    };
  },
  difficultyAt: n => rowDifficulty(n, false),
  forceRiverRow: opts => {
    opts = opts || {};
    const r = getRow(player.row + 1);
    r.type = RIVER;
    r.items = [{ x: opts.x != null ? opts.x : player.col - .5, w: opts.w || 3, h: .68 }];
    r.speed = opts.speed || 1.2;
    r.decor = r.decor || [];
    r.hasCoin = -1; r.hasGolden = -1; r.hasPower = null;
    return r;
  }
};

const ROAD = 'road', RIVER = 'river', GRASS = 'grass', SAFE = 'safe', RAIL = 'rail';
const carColors = ['#ef4444','#3b82f6','#f59e0b','#8b5cf6','#ec4899','#06b6d4','#f97316','#e11d48'];
const trainColors = ['#dc2626','#2563eb','#facc15','#16a34a','#7c3aed'];
const flowerColors = ['#f9a8d4','#fcd34d','#fca5a5','#c4b5fd','#fdba74'];

// Biomes cycle every 40 rows: 8 environments each with distinct flora and weather.
const BIOMES = [
  { name:'Meadow',   grassA:'#4f9d5d', grassB:'#459153', tree:'#2f7d43', treeDark:'#1e5a2f', bg:'#123322', tint:null,                    water:'#2f6fb0', weather:null },
  { name:'Autumn',   grassA:'#8b9a3f', grassB:'#7e8f37', tree:'#c06f2a', treeDark:'#8a4a1c', bg:'#2a2415', tint:'rgba(214,150,50,.10)',  water:'#2b6499', weather:null },
  { name:'Twilight', grassA:'#3a716b', grassB:'#346661', tree:'#2a5a58', treeDark:'#1e4241', bg:'#0e1e2c', tint:'rgba(46,74,150,.16)',   water:'#26527e', weather:null },
  { name:'Desert',   grassA:'#c8a86b', grassB:'#b8994f', tree:'#5a8a3a', treeDark:'#3d6025', bg:'#3d2a0e', tint:'rgba(200,140,60,.08)', water:'#4a7a9b', weather:null },
  { name:'Snow',     grassA:'#d4e8f0', grassB:'#c2d8e6', tree:'#2d5a3a', treeDark:'#1e3f28', bg:'#0d1828', tint:'rgba(180,220,255,.08)',water:'#3a7a9a', weather:'snow' },
  { name:'Beach',    grassA:'#d4b96e', grassB:'#c8a85a', tree:'#2a7a3a', treeDark:'#1e5828', bg:'#192e1a', tint:'rgba(200,180,100,.06)',water:'#1e88b4', weather:null },
  { name:'City',     grassA:'#5a6068', grassB:'#505660', tree:'#3a4248', treeDark:'#2a3038', bg:'#1a1e24', tint:'rgba(30,50,80,.12)',   water:'#2a4866', weather:'rain' },
  { name:'Night',    grassA:'#2a3a4a', grassB:'#243040', tree:'#1e2e3e', treeDark:'#141e2a', bg:'#0d1220', tint:'rgba(20,20,60,.20)',   water:'#182438', weather:'firefly' }
];
function biomeAt(row) { return BIOMES[Math.floor(Math.max(0, row) / 40) % BIOMES.length]; }

// Cosmetic choices also pull from the run's RNG so Daily runs look the same
// for everyone, not just play the same.
const pick = a => a[Math.floor(rand() * a.length)];
function rnd(seed) { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

let lastCanvasW = 0, lastCanvasH = 0;
let fitDirty = true;
function fit() {
  const r = C.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = Math.round(r.width * dpr);
  H = Math.round(r.height * dpr);
  cellW = W / COLS;
  cellH = H / VISIBLE_ROWS;
  // Resizing the canvas every frame clears it and costs layout work, so only
  // touch the backing store when the CSS box actually changed.
  if (W !== lastCanvasW || H !== lastCanvasH) {
    lastCanvasW = W; lastCanvasH = H;
    C.width = W; C.height = H;
    vigKey = '';
    lightKey = '';
  }
}
// Layout is event-driven rather than measured every frame. getBoundingClientRect
// forces a reflow, which is painful on a school Chromebook.
function requestFit() { fitDirty = true; }
if (typeof ResizeObserver !== 'undefined') {
  try { new ResizeObserver(requestFit).observe(C); } catch (e) {}
}
window.addEventListener('resize', requestFit, { passive: true });
window.addEventListener('orientationchange', requestFit, { passive: true });
document.addEventListener('fullscreenchange', requestFit);

function rr(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillRR(x, y, w, h, r, color) { ctx.fillStyle = color; rr(x, y, w, h, r); ctx.fill(); }

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 700);
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y, vx: (Math.random() - .5) * 200, vy: (Math.random() - .5) * 200,
      life: 1, color, size: 2 + Math.random() * 3
    });
  }
}

// Item geometry is stored in cell units (x/w as fractions of a column, h as a
// fraction of a row) so a resize never leaves stale pixel sizes behind.
function makeDecor(type, index) {
  const decor = [];
  const biome = biomeAt(index);
  if (type === GRASS || type === SAFE) {
    for (let c = 0; c < COLS; c++) {
      const g = rnd(index * 31 + c * 7);
      if (biome.name === 'Desert') {
        if (g < .10) decor.push({ kind:'sandswirl', u: c+.3+g*.4, v:.5+rnd(c+index)*.3 });
      } else if (biome.name === 'Snow') {
        if (g < .24) decor.push({ kind:'snowdrift', u: c+.2+g*.4, v:.52+rnd(c+index)*.3 });
      } else if (biome.name === 'Beach') {
        if (g < .18) decor.push({ kind:'shell', u: c+.2+g, v:.4+rnd(c+index)*.4, c:pick(['#f9e4b7','#f0c28a','#e8a87c']) });
        else if (g < .24) decor.push({ kind:'seaweed', u: c+.4+g*.3, v:.3+rnd(c*2+index)*.4 });
      } else if (biome.name === 'City') {
        if (g < .10) decor.push({ kind:'puddle', u: c+.3+g*.5, v:.5+rnd(c+index)*.3 });
      } else if (biome.name === 'Night') {
        if (g < .08) decor.push({ kind:'mushroom', u: c+.3+g, v:.45+rnd(c+index)*.3 });
      } else {
        if (g < .18) decor.push({ kind: 'flower', u: c + .2 + g, v: .35 + rnd(c + index) * .3, c: biome.name === 'Twilight' ? pick(['#c4b5fd','#818cf8','#93c5fd']) : pick(flowerColors) });
        else if (g < .3) decor.push({ kind: 'tuft', u: c + .3 + g, v: .3 + rnd(c * 3 + index) * .4 });
        else if (g < .36) decor.push({ kind: 'stone', u: c + .4, v: .6 + rnd(c + index * 5) * .2 });
      }
    }
  } else if (type === ROAD) {
    for (let c = 0; c < COLS; c += 2) {
      if (rnd(index * 17 + c) < .3) decor.push({ kind: 'patch', u: c + .3, v: .2 + rnd(c + index) * .5 });
    }
    if (rnd(index) < .5) decor.push({ kind: 'manhole', u: .5 + rnd(index * 3) * (COLS - 1), v: .5 });
  } else if (type === RIVER) {
    if (rnd(index) < .6) decor.push({ kind: 'lily', u: .4 + rnd(index * 2) * (COLS - 1), v: .25 + rnd(index * 9) * .5 });
    decor.push({ kind: 'reed', u: .1, v: .2 });
    decor.push({ kind: 'reed', u: COLS - .1, v: .55 });
  } else if (type === RAIL) {
    for (let i = 0; i < 26; i++) decor.push({ kind: 'gravel', u: rnd(index * 41 + i) * COLS, v: rnd(index * 13 + i * 3) });
  }
  return decor;
}

function makeTreeRow(index) {
  const trees = [];
  const biome = biomeAt(index);
  const density = biome.name === 'City' ? .18 : biome.name === 'Desert' ? .13 : .26;
  for (let c = 0; c < COLS; c++) {
    if (rnd(index * 53 + c * 11) < density) {
      let kind = 'tree';
      if (biome.name === 'Desert') kind = 'cactus';
      else if (biome.name === 'Beach') kind = 'palm';
      else if (biome.name === 'City') kind = 'building';
      else if (biome.name === 'Night' && rnd(index * 7 + c * 3) < .35) kind = 'lamp';
      const conifer = kind === 'tree' && (biome.name === 'Snow' || rnd(index * 7 + c) < .3);
      trees.push({ col: c, size: .85 + rnd(index + c) * .4, lean: (rnd(c * 5 + index) - .5) * 6, conifer, kind });
    }
  }
  return trees;
}

function maybePower(index) {
  if (index < 6) return null;
  if (rand() < .09) return { col: Math.floor(rand() * COLS), kind: ['shield', 'magnet', 'slow', 'dash', 'doublecoins'][Math.floor(rand() * 5)] };
  return null;
}

// Difficulty climbs to 1.0 by row 100, then keeps creeping up to 1.5 by about
// row 250 so an endless run never goes flat, and is finally capped so it stays
// playable instead of impossible.
function rowDifficulty(index, faster) {
  const base = Math.min(1, Math.max(0, index) / 100);
  const late = Math.min(.5, Math.max(0, index - 100) / 300);
  return base + late + (faster ? .18 : 0);
}

function makeRow(index) {
  // Daily runs need row N to be identical however it is reached, so each row
  // gets a stream seeded from the day and the row index.
  const prev = activeRowRand;
  activeRowRand = seededRand ? seededFrom(runSeed + ':' + index) : null;
  try {
    return buildRow(index);
  } finally {
    activeRowRand = prev;
  }
}

function buildRow(index) {
  if (index <= 0) return { type: SAFE, items: [], decor: makeDecor(SAFE, 0), hasCoin: -1, index };

  const difficulty = rowDifficulty(index, !!(modeCfg && modeCfg.faster));
  const biome = biomeAt(index);
  const practice = !!(modeCfg && modeCfg.noHazards);
  const r = rand();
  const coinChance = () => rand();

  // Biome checkpoints: a safe rest row every 40 rows, with a bonus.
  if (index % 40 === 0) {
    return {
      type: SAFE, items: [], decor: makeDecor(SAFE, index), biome, index, checkpoint: true,
      hasCoin: rand() < .5 ? Math.floor(rand() * COLS) : -1,
      hasPower: rand() < .35 ? { col: Math.floor(rand() * COLS), kind: 'shield' } : null
    };
  }

  if (!practice && index % 8 === 0) {
    return { type: GRASS, items: makeTreeRow(index), decor: makeDecor(GRASS, index), biome, index, hasCoin: coinChance() < .3 ? Math.floor(rand() * COLS) : -1, hasPower: maybePower(index), hasGolden: rand() < .06 ? Math.floor(rand() * COLS) : -1 };
  }

  if (!practice && index > 20 && r < .13) {
    const dir = rand() < .5 ? 1 : -1;
    const railMult = biome.name === 'City' ? 1.18 : 1;
    const spd = (1.8 + rand() * 0.8 + difficulty * 0.8) * dir * railMult;
    const count = rand() < .35 ? 2 : 1;
    const trains = [];
    for (let i = 0; i < count; i++) {
      trains.push({
        x: i * COLS * .62 + (rand() - .5),
        w: 2.4 + rand() * 1.8,
        h: .62,
        color: trainColors[(index + i) % trainColors.length],
        cars: Math.round(2 + rand() * 2),
        flash: 0
      });
    }
    return { type: RAIL, items: trains, speed: spd, biome, decor: makeDecor(RAIL, index), index, hasCoin: -1, warnFlash: 0 };
  }

  if (r < (practice ? .72 : .5)) {
    const dir = rand() < .5 ? 1 : -1;
    const roadMult = biome.name === 'Desert' ? 1.1 : biome.name === 'Snow' ? .88 : 1;
    const slowMul = modeCfg && modeCfg.slow ? .6 : 1;
    // Past the midpoint some lanes turn into a fast lane with fewer vehicles:
    // a readable pattern change instead of only "more traffic".
    const fastLane = difficulty > .8 && rand() < .3;
    const spd = (fastLane ? 0.8 + rand() * .5 + difficulty * 1.3
                          : 0.55 + rand() * .7 + difficulty * 1.2) * dir * roadMult * slowMul;
    const count = Math.min(fastLane ? 3 : 4, 2 + Math.floor(rand() * 2 + difficulty));
    const gap = COLS / count;
    const cars = [];
    for (let i = 0; i < count; i++) {
      const truck = difficulty > .12 && rand() < .22;
      const cw = truck ? (1.9 + rand() * .7) : (1.0 + rand() * .5);
      cars.push({
        x: i * gap + (rand() - .5) * .7,
        w: cw, h: truck ? .74 : .62,
        color: pick(carColors), kind: truck ? 'truck' : 'car'
      });
    }
    return { type: ROAD, items: cars, speed: spd, biome, decor: makeDecor(ROAD, index), index, hasCoin: coinChance() < .25 ? Math.floor(rand() * COLS) : -1, hasGolden: rand() < .03 ? Math.floor(rand() * COLS) : -1 };
  }

  if (!practice && r < .78 && index > 10) {
    const dir = rand() < .5 ? 1 : -1;
    const riverMult = biome.name === 'Beach' ? 1.15 : 1;
    const spd = (0.4 + rand() * .5 + difficulty * .7) * dir * riverMult;
    // Lay logs out left to right. Starting on screen and never pushing a log
    // past the board means every river row always has somewhere to land.
    const logs = [];
    let x = -rand() * .5;
    while (x < COLS) {
      const w = Math.max(1.3, 2.0 + rand() * 1.3 - Math.min(.6, difficulty * .4));
      logs.push({ x, w, h: .68 });
      x += w + Math.min(1.8, 0.9 + rand() * (1.0 + difficulty * .5));
    }
    if (!logs.length) logs.push({ x: COLS * .5 - 1.5, w: 3, h: .68 });
    return { type: RIVER, items: logs, speed: spd, biome, decor: makeDecor(RIVER, index), index, hasCoin: coinChance() < .3 ? Math.floor(rand() * COLS) : -1 };
  }

  return { type: GRASS, items: makeTreeRow(index), decor: makeDecor(GRASS, index), biome, index, hasCoin: coinChance() < .35 ? Math.floor(rand() * COLS) : -1, hasPower: maybePower(index), hasGolden: rand() < .07 ? Math.floor(rand() * COLS) : -1 };
}

function getRow(index) {
  if (!rows[index]) rows[index] = makeRow(index);
  return rows[index];
}

function reset() {
  applyCrewPerk();
  player = { col: Math.floor(COLS / 2), row: 0, x: 0, y: 0, targetX: 0, targetY: 0, onLog: null, alive: true, facing: 'up' };
  rows = {};
  rows[0] = { type: SAFE, items: [], decor: makeDecor(SAFE, 0), hasCoin: -1, index: 0 };
  for (let i = -2; i < VISIBLE_ROWS + 5; i++) getRow(i);
  cameraY = 0;
  furthest = 0;
  score = 0;
  coins = perkStartCoins;
  hops = 0;
  idleTimer = 0;
  particles = [];
  popups = [];
  motes = [];
  hopAnim = 0;
  dustTimer = 0;
  combo = 0; comboPop = 0; shield = false; magnetT = 0; slowT = 0; graceT = 0;
  doubleT = 0;
  forwardStreak = 0;
  maxCombo = 0;
  goldenCaught = 0;
  checkpointsReached = 0;
  paused = false;
  lastBiomeName = '';
  secondUsed = false; savedPending = false; pendingReason = '';
  hopPath = []; ghostIdx = 0;
  if (milestones) milestones.reset();
  if (shake) shake.reset();
  syncPlayerPos();
  player.x = player.targetX;
  player.y = player.targetY;
  echo = { col: player.col, row: player.row, x: player.targetX, y: player.targetY, targetX: player.targetX, targetY: player.targetY, facing: 'up', hopAnim: 0 };
}

function syncPlayerPos() {
  player.targetX = player.col * cellW + cellW / 2;
  player.targetY = screenY(player.row);
}

function screenY(row) {
  return H - (row - cameraY) * cellH - cellH;
}

function award(points) {
  if (!isFinite(points)) return;
  score += Math.round(points * modeScoreMul);
}

function hop(dx, dy) {
  if (!running || dead || paused) return;
  const newCol = player.col + dx;
  const newRow = player.row + dy;

  if (newCol < 0 || newCol >= COLS) return;

  const targetRow = getRow(newRow);
  if (targetRow.type === GRASS && targetRow.items.some(t => t.col === newCol)) return;

  const fromRow = getRow(player.row);
  const oldPx = player.col * cellW + cellW / 2;

  if (echo) {
    echo.col = player.col; echo.row = player.row;
    echo.facing = player.facing; echo.hopAnim = .15;
  }

  player.col = newCol;
  player.row = newRow;
  player.onLog = null;
  if (dy > 0) player.facing = 'up';
  else if (dy < 0) player.facing = 'down';
  else if (dx > 0) player.facing = 'right';
  else if (dx < 0) player.facing = 'left';
  hops++;
  hopAnim = .15;
  hopPath.push({ col: newCol, row: newRow });
  ghostIdx = hops; // ghost is always 1 hop behind
  // landing dust burst
  if (window.JVDSShowcase) {
    const ldx = newCol * cellW + cellW / 2, ldy = screenY(newRow) + cellH * .85;
    JVDSShowcase.dust(particles, ldx, ldy, '#86efac', 4, { drift: 50, spread: 28, up: 55, size: 1.8 });
  }

  if (dy > 0) {
    forwardStreak++;
    if (forwardStreak >= 3 && forwardStreak % 5 === 0) {
      const bonus = forwardStreak * 5;
      award(bonus);
      popups.push({ x: player.col * cellW + cellW / 2, y: screenY(player.row) + cellH * .2, text: forwardStreak + ' STREAK! +' + bonus, life: 1.2, color: '#fde047', size: 16 });
    }
  } else {
    forwardStreak = 0;
  }

  if (newRow > furthest) {
    const diff = newRow - furthest;
    furthest = newRow;
    award(diff * 10);
    if (milestones) milestones.check(furthest);
  }

  // Near-miss: leaving a busy road or rail just as a vehicle sweeps through.
  // Only forward hops count, so hopping back and forth cannot farm combos.
  let near = false;
  if (dy > 0 && (fromRow.type === ROAD || fromRow.type === RAIL)) {
    for (const v of fromRow.items) {
      const vl = v.x * cellW, vr = vl + v.w * cellW;
      const gap = Math.max(vl - oldPx, oldPx - vr);
      if (gap < cellW * .7) { near = true; break; }
    }
  }
  if (near) {
    combo++;
    maxCombo = Math.max(maxCombo, combo);
    comboPop = 1;
    award(20 * combo);
    if (combo === 5 || combo === 10) {
      const comboBonus = combo === 5 ? 250 : 500;
      award(comboBonus);
      toast('Combo bonus +' + comboBonus);
    }
    popups.push({ x: player.col * cellW + cellW / 2, y: screenY(player.row) + cellH * .3, text: 'COMBO x' + combo, life: 1, color: '#fde047', size: 18 });
    shakeHit(4 + combo);
    // flash the nearby vehicle yellow
    nearMissFlash.push({ rowIdx: player.row - dy, timer: 0.18 });
    try { audio?.playSuccess?.(); } catch(e) {}
  } else if (combo > 0 && fromRow.type === GRASS) {
    combo = 0;
  }

  if (targetRow.hasCoin === newCol) {
    targetRow.hasCoin = -1;
    const coinGain = (1 + perkCoinBonus) * (doubleT > 0 ? 2 : 1);
    coins += coinGain;
    award(50);
    burst(player.col * cellW + cellW / 2, screenY(player.row) + cellH / 2, '#fbbf24', 10);
    popups.push({ x: player.col * cellW + cellW / 2, y: screenY(player.row) + cellH * .4, text: '+' + coinGain + ' coin' + (coinGain > 1 ? 's' : ''), life: 1, color: '#fbbf24', size: 20 });
    toast(doubleT > 0 ? 'Double coins!' : '+Coin!');
    vibrate(18);
    try { audio?.playSuccess?.(); } catch(e) {}
  } else {
    try { audio?.playTap?.(); } catch(e) {}
  }

  // Golden fly: a rare, valuable pickup that can sit on grass or a road.
  if (targetRow.hasGolden === newCol) {
    targetRow.hasGolden = -1;
    goldenCaught++;
    award(200);
    coins += 2 * (doubleT > 0 ? 2 : 1);
    burst(player.col * cellW + cellW / 2, screenY(player.row) + cellH / 2, '#fde047', 22);
    popups.push({ x: player.col * cellW + cellW / 2, y: screenY(player.row) + cellH * .3, text: 'GOLDEN! +200', life: 1.4, color: '#fde047', size: 22 });
    toast('Golden fly! +200');
    announce('Golden fly collected. 200 points and 2 coins.');
    vibrate(24);
    try { audio?.playSuccess?.(); } catch(e) {}
  }

  // Checkpoint: a safe rest row every 40 rows. The first visit restocks you.
  if (targetRow.checkpoint && !targetRow._visited) {
    targetRow._visited = true;
    checkpointsReached++;
    award(100);
    coins += 2;
    shield = true;
    toast('Checkpoint! Shield topped up');
    popups.push({ x: W / 2, y: screenY(player.row) + cellH * .3, text: 'CHECKPOINT', life: 1.4, color: '#a7f3d0', size: 22 });
    announce('Checkpoint reached. 100 points, 2 coins and a fresh leaf shield.');
    try { audio?.playSuccess?.(); } catch(e) {}
  }

  if (targetRow.hasPower && targetRow.hasPower.col === newCol) {
    applyPower(targetRow.hasPower.kind);
    targetRow.hasPower = null;
  }

  idleTimer = 0;
  syncPlayerPos();
  hud();
  unlockBadges();
  if (dy > 0 && biomeAt(player.row).name === 'Snow' && Math.random() < .25) trySnowSlide();
}

// Snow landing: a short slide onto the next safe row. It never pushes Pip into
// traffic or a tree, so the surprise stays fun rather than punishing.
function trySnowSlide() {
  const nextRow = getRow(player.row + 1);
  if ((nextRow.type !== GRASS && nextRow.type !== SAFE) || nextRow.items.some(t => t.col === player.col)) return;
  player.row += 1;
  hops++;
  hopAnim = .15;
  hopPath.push({ col: player.col, row: player.row });
  if (echo) { echo.col = player.col; echo.row = player.row - 1; echo.hopAnim = .15; }
  syncPlayerPos();
  burst(player.col * cellW + cellW / 2, screenY(player.row) + cellH / 2, '#dbeafe', 8);
  if (player.row > furthest) {
    const diff = player.row - furthest;
    furthest = player.row;
    award(diff * 10);
    if (milestones) milestones.check(furthest);
  }
  toast('Icy slide!');
  announce('Icy slide. Hops ' + hops + '.');
  hud();
}

function applyPower(kind) {
  const px = player.col * cellW + cellW / 2, py = screenY(player.row) + cellH / 2;
  if (kind === 'shield') { shield = true; toast('Leaf shield!'); }
  else if (kind === 'magnet') { magnetT = 8 * perkPowerMul; toast('Coin magnet!'); }
  else if (kind === 'slow') { slowT = 6 * perkPowerMul; toast('Slow time!'); }
  else if (kind === 'doublecoins') { doubleT = 10 * perkPowerMul; toast('Double coins!'); }
  else if (kind === 'dash') { toast('Dash! Hop x2!'); hop(0, 1); hop(0, 1); }
  burst(px, py, '#a7f3d0', 12);
  popups.push({ x: px, y: py - cellH * .3, text: kind.toUpperCase(), life: 1, color: '#a7f3d0', size: 18 });
  const powerNames = { shield: 'Leaf shield', magnet: 'Coin magnet', slow: 'Slow time', dash: 'Dash', doublecoins: 'Double coins' };
  announce((powerNames[kind] || kind) + ' picked up.');
  try { audio?.playSuccess?.(); } catch(e) {}
}

function startGame() {
  modeCfg = MODES[mode] || MODES.classic;
  modeScoreMul = modeCfg.scorer || 1;
  seededRand = modeCfg.seed === 'daily' ? seededFrom('cc-daily-' + getDayKey()) : null;
  runSeed = modeCfg.seed === 'daily' ? getDayKey() : '';
  reset();
  running = true;
  dead = false;
  paused = false;
  timeLeft = modeCfg.time || 0;
  $('startScreen').classList.add('hidden');
  $('endScreen').classList.add('hidden');
  $('pauseScreen').classList.add('hidden');
  $('saveMeScreen').classList.add('hidden');
  if ('ontouchstart' in window) $('dpad').style.display = 'grid';
  const kbHint = $('kbHint'); if (kbHint) kbHint.style.display = 'none';
  sys?.beginRun?.();
  if (storyRun && !storyRun.running) storyRun.begin();
  last = performance.now();
  updateModeUI();
  hud();
  announce('Run started in ' + modeCfg.label + ' mode. Hop with the arrow keys, WASD, or the on-screen buttons.');
}

function die(reason) {
  if (!player.alive || savedPending || paused) return;
  if (shield) {
    shield = false;
    graceT = 1.4;
    combo = 0;
    burst(player.x || player.targetX, (player.y || player.targetY) + cellH / 2, '#a7f3d0', 18);
    toast('Leaf shield saved you!');
    try { audio?.playError?.(); } catch(e) {}
    return;
  }
  if (modeCfg && modeCfg.revive !== false && !secondUsed && coins >= REVIVE_COST) {
    savedPending = true;
    pendingReason = reason;
    running = false;
    dead = true;
    const t = $('saveMeText');
    if (t) t.textContent = 'Spend ' + REVIVE_COST + ' coins to be put back on solid ground? You have ' + coins + ' coins.';
    const btn = $('saveBtn');
    if (btn) btn.textContent = 'Use ' + REVIVE_COST + ' coins';
    $('saveMeScreen').classList.remove('hidden');
    setTimeout(() => { try { btn && btn.focus(); } catch(e) {} }, 40);
    announce('Second chance offered. Spend ' + REVIVE_COST + ' coins or let the run end.');
    return;
  }
  gameOver(reason);
}

function gameOver(reason) {
  player.alive = false;
  dead = true;
  running = false;
  paused = false;
  savedPending = false;
  $('pauseScreen').classList.add('hidden');
  shakeHit(20);
  // shatter burst - many coloured fragments in all directions
  const sx = player.x || player.targetX, sy = player.y || player.targetY;
  const shatterColors = ['#ef4444','#fbbf24','#86efac','#93c5fd','#f9a8d4'];
  const shatterCount = reduceMotion ? 8 : 32;
  for (let i = 0; i < shatterCount; i++) {
    const ang = (i / shatterCount) * Math.PI * 2;
    const spd = 120 + Math.random() * 220;
    particles.push({ x: sx, y: sy + cellH / 2, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 60, life: 1, color: shatterColors[i % shatterColors.length], size: 2 + Math.random() * 4 });
  }
  try { audio?.playError?.(); } catch(e) {}
  const prevBest = best;
  const recordable = !(modeCfg && modeCfg.noBest);
  if (recordable) {
    if (score > best) {
      best = score;
      if (sys) GameSystem.saveScore('crossy-crew', best);
    }
    // Ghost path is saved on a new best score or a new best distance.
    if (score > prevBest || furthest > bestDistance) {
      try { ghostPath = hopPath.slice(); localStorage.setItem('jvds_cc_ghost', JSON.stringify(ghostPath.slice(0, 600))); } catch(e) { storageOk = false; }
    }
    saveRecords();
  }
  sys?.saveState?.();
  if (sys && recordable) { const charName = CREW.find(c => c.id === selectedChar)?.name || 'You'; sys.addToLeaderboard(charName, score); }
  checkDailyOnEnd(hops);
  unlockBadges();
  updateCrewUI();
  renderBadges();
  toast(reason);
  const newlyUnlocked = CREW.find(c => c.unlock && prevBest < c.unlock.n && best >= c.unlock.n);
  announce('Run over. ' + reason + ' Score ' + score + ', distance ' + furthest + ' rows.' + (newlyUnlocked ? ' Unlocked ' + newlyUnlocked.name + '.' : ''));
  var showFn = function(){
    if (storyRun) {
      const outcome = recordable && score > 200 ? 'success' : (score > 80 ? 'partial' : 'fail');
      const timedOut = !!(modeCfg && modeCfg.time && timeLeft <= 0);
      const storySystem = storyRun.gameSystem;
      if (!recordable) storyRun.gameSystem = null;
      storyRun.finish(outcome, score, timedOut);
      storyRun.gameSystem = storySystem;
      enhanceEndModal(reason);
    } else {
      showEnd(reason);
    }
  };
  if (reduceMotion) showFn(); else setTimeout(showFn, 200);
}

// Find the closest solid row and column so a revive never drops the player back
// into the traffic or river that just ended the run.
function findSolidSpot(fromRow, fromCol) {
  const colOffsets = [0, -1, 1, -2, 2];
  for (let d = 0; d <= 3; d++) {
    const candidates = d === 0 ? [fromRow] : [fromRow - d, fromRow + d];
    for (const r of candidates) {
      if (r < 0) continue;
      const row = getRow(r);
      if (row.type !== GRASS && row.type !== SAFE) continue;
      for (const off of colOffsets) {
        const col = fromCol + off;
        if (col < 0 || col >= COLS) continue;
        if (!row.items.some(t => t.col === col)) return { row: r, col };
      }
    }
  }
  return { row: Math.max(0, fromRow), col: Math.max(0, Math.min(COLS - 1, fromCol)) };
}

function revive() {
  secondUsed = true;
  savedPending = false;
  coins = Math.max(0, coins - REVIVE_COST);
  const spot = findSolidSpot(player.row - 1, player.col);
  player.row = spot.row;
  player.col = spot.col;
  player.onLog = null;
  dead = false;
  running = true;
  paused = false;
  player.alive = true;
  graceT = 2;
  combo = 0;
  idleTimer = 0;
  $('saveMeScreen').classList.add('hidden');
  $('endScreen').classList.add('hidden');
  last = performance.now();
  syncPlayerPos();
  player.x = player.targetX;
  player.y = player.targetY;
  hud();
  toast('Second chance!');
  announce('Second chance. Back on solid ground at row ' + player.row + ' with ' + coins + ' coins left.');
}

function surrender() {
  savedPending = false;
  $('saveMeScreen').classList.add('hidden');
  gameOver(pendingReason || 'Squished!');
}

function showEnd(reason) {
  $('endTitle').textContent = score > 500 ? 'Epic Crossing!' : score > 200 ? 'Nice Hops!' : (reason || 'Squished!');
  $('endStats').innerHTML = [
    ['Score', score], ['Hops', hops], ['Distance', furthest + ' rows'], ['Best', best], ['Mode', modeCfg ? modeCfg.label : 'Classic']
  ].map(s => '<div><b>' + s[1] + '</b><small>' + s[0] + '</small></div>').join('');
  // unlock progress line
  const nextLocked = CREW.find(c => c.unlock && !isUnlocked(c));
  const unlockHtml = nextLocked
    ? '<p style="font-size:13px;color:#86efac;margin:4px 0">' + best + ' / ' + nextLocked.unlock.n + ' to unlock ' + nextLocked.name + ' ' + nextLocked.emoji + '</p>'
    : '<p style="font-size:13px;color:#86efac;margin:4px 0">All characters unlocked!</p>';
  const unlockEl = $('unlockProgress');
  if (unlockEl) unlockEl.innerHTML = unlockHtml;
  const lb = sys ? sys.getLeaderboard().slice(0, 5) : [];
  const lbWrap = $('lbWrap');
  if (lbWrap) {
    lbWrap.innerHTML = lb.length
      ? '<p style="font-size:11px;color:#64748b;margin:0 0 4px;text-align:center">TOP RUNS</p>' +
        lb.map((e, i) => '<div class="lb-row"><span>' + (i + 1) + '. ' + e.name + '</span><b>' + e.score + '</b></div>').join('')
      : '';
    lbWrap.style.display = lb.length ? '' : 'none';
  }
  $('endScreen').classList.remove('hidden');
}

// Echo's job is improve, so the game-over card gets one honest, gentle next step
// based on what actually happened in the run.
function echoTip() {
  if (modeCfg && modeCfg.noHazards) return 'Echo says: try Classic next. The rivers and trains teach the timing that makes you braver.';
  if (maxCombo === 0) return 'Echo says: hop forward just as a car sweeps past to start a combo. Risky, but that is where the big points hide.';
  if (goldenCaught === 0) return 'Echo says: scan each row before you hop. A golden fly is worth 200 points.';
  if (coins < REVIVE_COST) return 'Echo says: try to hold 3 coins. They buy one second chance when it matters.';
  if (furthest < 10) return 'Echo says: ten rows is the first goal. Short runs build the timing.';
  if (bestDistance && furthest < bestDistance) return 'Echo says: your best is ' + bestDistance + ' rows and this run reached ' + furthest + '. One more try.';
  if (furthest >= 25) return 'Echo says: you are getting far. Try One Life next for bragging rights.';
  return 'Echo says: keep going. The next milestone is close.';
}

// StoryRun owns the game-over modal, so add the run summary and crew controls
// into that same card instead of stacking a second overlay on top of it.
function enhanceEndModal(reason) {
  const modal = storyRun && storyRun._modal;
  const card = modal && modal.querySelector('.sr-modal-card');
  if (!card || card.querySelector('#ccEndExtra')) return;

  const wrap = document.createElement('div');
  wrap.id = 'ccEndExtra';
  wrap.className = 'cc-end-extra';

  const cause = document.createElement('p');
  cause.className = 'cc-end-cause';
  cause.textContent = reason || 'Run over';
  wrap.appendChild(cause);

  const daily = streakData.doneToday ? 'Done' : Math.min(hops, dailyGoal) + '/' + dailyGoal;
  const grid = document.createElement('div');
  grid.className = 'cc-end-grid';
  [['Mode', modeCfg ? modeCfg.label : 'Classic'], ['Best', best], ['Distance', furthest + ' rows'], ['Best distance', bestDistance + ' rows'], ['Coins', coins], ['Max combo', 'x' + maxCombo], ['Daily hops', daily], ['Golden flies', goldenCaught]].forEach(([label, value]) => {
    const cell = document.createElement('div');
    const small = document.createElement('small');
    const b = document.createElement('b');
    small.textContent = label;
    b.textContent = value;
    cell.appendChild(small);
    cell.appendChild(b);
    grid.appendChild(cell);
  });
  wrap.appendChild(grid);

  const badgeWrap = document.createElement('div');
  badgeWrap.id = 'ccEndBadges';
  badgeWrap.className = 'badge-row';
  badgeWrap.setAttribute('aria-label', 'Badges unlocked');
  renderBadges();
  wrap.appendChild(badgeWrap);

  const nextLocked = CREW.find(c => c.unlock && !isUnlocked(c));
  const next = document.createElement('p');
  next.className = 'cc-end-next';
  const nextRowTarget = Math.max(10, Math.ceil((bestDistance + 1) / 5) * 5);
  next.textContent = (nextLocked
    ? 'Next unlock: ' + nextLocked.name + ' at ' + nextLocked.unlock.n + ' points (' + best + ' now). '
    : 'All four crew members are unlocked. ') + 'Next goal: reach ' + nextRowTarget + ' rows.';
  wrap.appendChild(next);

  const tip = document.createElement('p');
  tip.className = 'cc-end-tip';
  tip.textContent = echoTip();
  wrap.appendChild(tip);

  const actions = document.createElement('div');
  actions.className = 'cc-end-actions';
  const share = document.createElement('button');
  share.type = 'button';
  share.className = 'cc-end-btn';
  share.textContent = 'Save run card';
  share.addEventListener('click', shareRunCard);
  const change = document.createElement('button');
  change.type = 'button';
  change.className = 'cc-end-btn cc-end-btn-alt';
  change.textContent = 'Change crew';
  change.addEventListener('click', returnToCrewSelect);
  actions.appendChild(share);
  actions.appendChild(change);
  wrap.appendChild(actions);

  const again = card.querySelector('.sr-again');
  if (again) card.insertBefore(wrap, again);
  else card.appendChild(wrap);
  if (modal) {
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
  }
  renderBadges();
  setTimeout(() => { try { if (again) again.focus(); } catch(e) {} }, 60);
}

function returnToCrewSelect() {
  if (storyRun) {
    storyRun.stop();
    if (storyRun._modal && storyRun._modal.parentNode) storyRun._modal.parentNode.removeChild(storyRun._modal);
    storyRun._modal = null;
    storyRun.finished = true;
    storyRun.elapsed = 0;
    if (storyRun._hud) storyRun._hud();
  }
  reset();
  running = false;
  dead = false;
  $('endScreen').classList.add('hidden');
  $('saveMeScreen').classList.add('hidden');
  updateCrewUI();
  renderSkinButton();
  updateDailyHint();
  $('startScreen').classList.remove('hidden');
  hud();
  announce('Crew picker opened. Choose a character or start hopping.');
}

function shareRunCard() {
  const oc = document.createElement('canvas');
  oc.width = 560; oc.height = 320;
  const c2 = oc.getContext('2d');
  const char = CREW.find(c => c.id === selectedChar) || CREW[0];
  c2.fillStyle = '#0f2318'; c2.fillRect(0, 0, 560, 320);
  c2.fillStyle = '#16a34a'; c2.fillRect(0, 0, 560, 6);
  c2.font = '72px serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
  c2.fillText(char.emoji, 100, 130);
  c2.fillStyle = '#4ade80'; c2.font = '900 26px system-ui,sans-serif'; c2.textAlign = 'left';
  c2.fillText('Crossy Crew', 170, 72);
  c2.fillStyle = '#86efac'; c2.font = '600 17px system-ui,sans-serif';
  c2.fillText('Playing as ' + char.name + ' - ' + (modeCfg ? modeCfg.label : 'Classic'), 170, 100);
  const stats = [['Score', score], ['Distance', furthest + ' rows'], ['Coins', coins], ['Best', best]];
  stats.forEach(([l, v], i) => {
    const col = 170 + (i % 2) * 192, row = 138 + Math.floor(i / 2) * 42;
    c2.fillStyle = '#475569'; c2.font = '500 14px system-ui,sans-serif'; c2.fillText(l, col, row);
    c2.fillStyle = '#e2e8f0'; c2.font = '700 20px system-ui,sans-serif'; c2.fillText(v, col, row + 22);
  });
  c2.fillStyle = '#1e3a2e'; c2.fillRect(0, 272, 560, 48);
  c2.fillStyle = '#4ade80'; c2.font = '500 13px system-ui,sans-serif'; c2.textAlign = 'center';
  c2.fillText('jvdesignstudio.co.uk - Free games for young creators', 280, 300);
  const link = document.createElement('a');
  const safeScore = Number.isFinite(score) ? score : 0;
  link.download = 'crossy-crew-' + safeScore + '.png';
  try {
    link.href = oc.toDataURL('image/png');
    link.click();
    announce('Run card saved as a PNG image.');
  } catch (e) {
    announce('Run card could not be saved on this device.');
  }
}

function buildCrewSelect() {
  const wrap = $('crewSelect');
  if (!wrap) return;
  updateCrewUI();
}

function updateCrewUI() {
  const wrap = $('crewSelect');
  if (!wrap) return;
  wrap.innerHTML = CREW.map(c => {
    const unlocked = isUnlocked(c);
    const sel = selectedChar === c.id && !pixelSkinOn;
    let progressHtml = '';
    if (!unlocked && c.unlock) {
      const pct = Math.min(100, Math.round(best / c.unlock.n * 100));
      progressHtml = '<div class="unlock-bar"><div class="unlock-fill" style="width:' + pct + '%"></div></div>' +
        '<span style="font-size:10px;opacity:.7">' + best + ' / ' + c.unlock.n + '</span>';
    }
    return '<button class="crew-btn' + (sel ? ' selected' : '') + (unlocked ? '' : ' locked') + '"' +
      ' data-char="' + c.id + '"' + (unlocked ? '' : ' disabled') +
      ' aria-pressed="' + (sel ? 'true' : 'false') + '"' +
      ' title="' + (unlocked ? c.name + ': ' + c.perk : 'Score ' + c.unlock.n + ' to unlock') + '">' +
      '<span style="font-size:26px">' + c.emoji + '</span>' +
      '<span>' + c.name + '</span>' +
      progressHtml +
      '</button>';
  }).join('');
  wrap.querySelectorAll('.crew-btn:not([disabled])').forEach(btn => {
    btn.onclick = () => {
      selectedChar = btn.dataset.char;
      try { localStorage.setItem('jvds_cc_char', selectedChar); } catch(e) { storageOk = false; }
      applyCrewPerk();
      updateCrewUI();
      updateModeUI();
    };
  });
}

// ── Mode picker, tips and records on the start screen ─────────────────────
function setMode(next) {
  if (!MODES[next]) return;
  mode = next;
  modeCfg = MODES[next];
  modeScoreMul = modeCfg.scorer || 1;
  try { localStorage.setItem('jvds_cc_mode', mode); } catch (e) { storageOk = false; }
  updateModeUI();
  updateDailyHint();
  announce('Mode set to ' + modeCfg.label + '. ' + modeCfg.desc);
}
function buildModeSelect() {
  const wrap = $('modeSelect');
  if (!wrap) return;
  wrap.innerHTML = Object.keys(MODES).map(k =>
    '<button type="button" class="mode-btn" data-mode="' + k + '" aria-pressed="' + (mode === k ? 'true' : 'false') + '" title="' + MODES[k].desc + '">' + MODES[k].label + '</button>'
  ).join('');
  wrap.querySelectorAll('.mode-btn').forEach(btn => {
    btn.onclick = () => setMode(btn.dataset.mode);
  });
  updateModeUI();
}
function updateModeUI() {
  modeCfg = MODES[mode] || MODES.classic;
  const name = $('modeName');
  if (name) name.textContent = modeCfg.label;
  const desc = $('modeDesc');
  if (desc) desc.textContent = modeCfg.desc;
  const time = $('timeHud');
  if (time) {
    if (modeCfg.time) { time.style.display = ''; time.textContent = 'Time ' + fmtTime(timeLeft || modeCfg.time); }
    else time.style.display = 'none';
  }
  const goal = $('modeGoal');
  if (goal) {
    if (modeCfg.time) goal.textContent = 'Score multiplier ' + modeScoreMul + 'x';
    else if (mode === 'daily') goal.textContent = 'Daily goal ' + dailyGoal + ' hops';
    else if (mode === 'onelife') goal.textContent = 'No second chance, ' + modeScoreMul + 'x score';
    else if (mode === 'practice') goal.textContent = 'No best score, gentle roads';
    else goal.textContent = 'Endless: keep hopping';
  }
  const wrap = $('modeSelect');
  if (wrap) wrap.querySelectorAll('.mode-btn').forEach(btn => btn.setAttribute('aria-pressed', btn.dataset.mode === mode ? 'true' : 'false'));
}
function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function updateRecordUI() {
  const record = $('recordLine');
  if (record) {
    record.textContent = 'Best score ' + best + ' · best distance ' + bestDistance + ' rows · best combo x' + bestCombo +
      (dailyBest ? ' · daily best ' + dailyBest : '');
  }
  const tip = $('tipLine');
  if (tip) {
    const d = new Date();
    const dayOfYear = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
    tip.textContent = '💡 ' + TIPS[dayOfYear % TIPS.length];
  }
  const note = $('storageNote');
  if (note) note.style.display = storageOk ? 'none' : '';
  renderBadges();
}

function drawPixelSkin() {
  const px = player.x || player.targetX;
  const py = player.y || player.targetY;
  const t = hopAnim > 0 ? Math.sin(hopAnim / .15 * Math.PI) : 0;
  const bounce = reduceMotion ? 0 : t * 8;
  const size = Math.min(cellW, cellH) * .82;
  const cx = px, cy = py + cellH / 2 - bounce;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(px, py + cellH * .8, size * .4, cellH * .12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.imageSmoothingEnabled = false;
  if (player.facing === 'left') {
    ctx.translate(cx, cy);
    ctx.scale(-1, 1);
    ctx.drawImage(pixelSkin, -size / 2, -size / 2, size, size);
  } else {
    ctx.drawImage(pixelSkin, cx - size / 2, cy - size / 2, size, size);
  }
  ctx.restore();
}

function drawPlayerEcho() {
  const px = player.x || player.targetX;
  const py = (player.y || player.targetY) + cellH / 2;
  const t = hopAnim > 0 ? Math.sin(hopAnim / .15 * Math.PI) : 0;
  const bounce = reduceMotion ? 0 : t * 8;
  const R = cellW * .28, Rb = cellH * .28;
  const TEAL = '#2eb5a5', TEAL_D = '#1f8f83', TEAL_L = '#63d8cb', GILL = '#ff9db0', EYE = '#12303a';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(px, py + cellH * .28, R * 1.1, Rb * .4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(px, py - bounce);
  ctx.fillStyle = TEAL_D;
  ctx.beginPath(); ctx.ellipse(0, Rb * .84, R * .3, Rb * .48, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = GILL;
  [-1, 1].forEach(s => {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.ellipse(s * R * .78, -Rb * .12 + i * Rb * .3, R * .28, Rb * .12, s * .5, 0, Math.PI * 2); ctx.fill();
    }
  });
  ell(0, Rb * .22, R * .85, Rb * .96, 0, TEAL);
  ell(-R * .12, Rb * .1, R * .66, Rb * .7, 0, TEAL_L);
  ell(0, -Rb * .6, R * .82, Rb * .76, 0, TEAL);
  ell(-R * .1, -Rb * .68, R * .62, Rb * .56, 0, TEAL_L);
  [-1, 1].forEach(s => {
    ell(s * R * .3, -Rb * .58, R * .2, R * .22, 0, EYE);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(s * R * .3 - R * .07, -Rb * .66, R * .08, 0, Math.PI * 2); ctx.fill();
  });
  ctx.strokeStyle = TEAL_D; ctx.lineWidth = Math.max(1, R * .12);
  ctx.beginPath(); ctx.arc(0, -Rb * .34, R * .2, .2, Math.PI - .2); ctx.stroke();
  ctx.restore();
}

function drawPlayerStardust() {
  const px = player.x || player.targetX;
  const py = (player.y || player.targetY) + cellH / 2;
  const t = hopAnim > 0 ? Math.sin(hopAnim / .15 * Math.PI) : 0;
  const bounce = reduceMotion ? 0 : t * 8;
  const R = cellW * .3, Rb = cellH * .3;
  const glow = Math.sin(performance.now() * .005) * .12 + .88;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(px, py + cellH * .28, R, Rb * .35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(px, py - bounce);
  ctx.shadowColor = '#fde047'; ctx.shadowBlur = 14 * glow;
  const pts = 5, outer = R * .92, inner = R * .4;
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const ang = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    i === 0 ? ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r) : ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath(); ctx.fillStyle = '#fde047'; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const ang = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outer * .78 : inner * .78;
    i === 0 ? ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r) : ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath(); ctx.fillStyle = '#fef9c3'; ctx.fill();
  ell(-R * .26, -R * .14, R * .17, R * .2, 0, '#1c1917');
  ell(R * .26, -R * .14, R * .17, R * .2, 0, '#1c1917');
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-R * .32, -R * .22, R * .07, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(R * .2, -R * .22, R * .07, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = Math.max(1, R * .1);
  ctx.beginPath(); ctx.arc(0, R * .1, R * .18, .15, Math.PI - .15); ctx.stroke();
  ctx.restore();
}

function drawPlayerLumo() {
  const px = player.x || player.targetX;
  const py = (player.y || player.targetY) + cellH / 2;
  const t = hopAnim > 0 ? Math.sin(hopAnim / .15 * Math.PI) : 0;
  const bounce = reduceMotion ? 0 : t * 8;
  const sw = 1 - t * .12, sq = 1 + t * .18;
  const R = cellW * .3, Rb = cellH * .3;
  const OR = '#e07b30', OR_L = '#f5a55c', OR_D = '#b85a18', CR = '#f5f0e8', BLK = '#1c1008';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(px, py + cellH * .28, R * 1.05, Rb * .38, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(px, py - bounce);
  ctx.scale(sw, sq);
  // ears
  ctx.fillStyle = OR;
  ctx.beginPath(); ctx.moveTo(-R * .52, -Rb * .9); ctx.lineTo(-R * .78, -Rb * 1.5); ctx.lineTo(-R * .18, -Rb * 1.05); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(R * .52, -Rb * .9); ctx.lineTo(R * .78, -Rb * 1.5); ctx.lineTo(R * .18, -Rb * 1.05); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f0c0a0';
  ctx.beginPath(); ctx.moveTo(-R * .48, -Rb * .94); ctx.lineTo(-R * .66, -Rb * 1.34); ctx.lineTo(-R * .24, -Rb * 1.08); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(R * .48, -Rb * .94); ctx.lineTo(R * .66, -Rb * 1.34); ctx.lineTo(R * .24, -Rb * 1.08); ctx.closePath(); ctx.fill();
  // body
  ell(0, Rb * .3, R * .86, Rb * .88, 0, OR);
  ell(-R * .08, Rb * .18, R * .68, Rb * .62, 0, OR_L);
  ell(0, Rb * .52, R * .52, Rb * .5, 0, CR);
  // head
  ell(0, -Rb * .42, R * .82, Rb * .84, 0, OR);
  ell(-R * .1, -Rb * .5, R * .62, Rb * .6, 0, OR_L);
  // muzzle
  ell(0, -Rb * .08, R * .44, Rb * .38, 0, CR);
  // nose
  ctx.fillStyle = BLK; ctx.beginPath(); ctx.arc(0, -Rb * .22, R * .1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(-R * .03, -Rb * .25, R * .04, 0, Math.PI * 2); ctx.fill();
  // eyes
  ell(-R * .34, -Rb * .62, R * .18, Rb * .22, 0, BLK);
  ell(R * .34, -Rb * .62, R * .18, Rb * .22, 0, BLK);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-R * .38, -Rb * .68, R * .07, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(R * .3, -Rb * .68, R * .07, 0, Math.PI * 2); ctx.fill();
  // smile
  ctx.strokeStyle = OR_D; ctx.lineWidth = Math.max(1, R * .09);
  ctx.beginPath(); ctx.arc(0, -Rb * .04, R * .22, .2, Math.PI - .2); ctx.stroke();
  // tail stub
  ell(-R * .8, Rb * .72, R * .28, Rb * .22, .5, OR_D);
  ell(-R * .94, Rb * .7, R * .18, Rb * .16, .4, CR);
  ctx.restore();
}

function hud() {
  $('scoreHud').textContent = score;
  $('hopsHud').textContent = hops;
  $('coinsHud').textContent = coins;
  $('bestHud').textContent = Math.max(best, score);
  const goal = milestones ? milestones.next() : null;
  $('goalHud').textContent = goal == null ? 'Done' : goal;
  const name = $('modeName');
  if (name) name.textContent = modeCfg ? modeCfg.label : 'Classic';
  const time = $('timeHud');
  if (time) {
    if (modeCfg && modeCfg.time) {
      time.style.display = '';
      time.textContent = 'Time ' + fmtTime(timeLeft);
      time.classList.toggle('urgent', timeLeft <= 10);
    } else {
      time.style.display = 'none';
    }
  }
  if (storyRun) storyRun.setScore(score);
}

function update(dt) {
  if (paused) return;
  particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 2;
  });
  particles = particles.filter(p => p.life > 0);
  if (particles.length > 240) particles.splice(0, particles.length - 240);

  popups.forEach(p => { p.y -= 34 * dt; p.life -= dt * 1.1; });
  popups = popups.filter(p => p.life > 0);

  // Ambient life: pollen/leaves for calm biomes; weather particles for weather biomes.
  const bioName = biomeAt(furthest || 0).name;
  const curBiome = biomeAt(furthest || 0);
  const wx = curBiome.weather;
  const wxCount = motes.reduce((n, m) => n + (m.wx ? 1 : 0), 0);
  const ambCount = motes.length - wxCount;
  if (!reduceMotion && wx && wxCount < (wx === 'rain' ? 55 : 30) && Math.random() < (wx === 'rain' ? .85 : .35)) {
    if (wx === 'snow') motes.push({ x: Math.random() * W, y: -4, vx: (Math.random() - .3) * 18, vy: 35 + Math.random() * 25, r: .8 + Math.random() * 1.4, life: 1, bio: bioName, wx: true, type: 'snow' });
    else if (wx === 'rain') motes.push({ x: Math.random() * W, y: -4, vx: -8, vy: 220 + Math.random() * 80, r: .5 + Math.random() * .7, life: 1, bio: bioName, wx: true, type: 'rain' });
    else if (wx === 'firefly') motes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * 20, vy: (Math.random() - .5) * 12, r: 1 + Math.random() * 1.4, life: 1, bio: bioName, wx: true, type: 'firefly' });
  }
  if (!reduceMotion && !wx && ambCount < 22 && Math.random() < .25) {
    motes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * 14, vy: 8 + Math.random() * 16, r: 1 + Math.random() * 1.8, life: 1, bio: bioName });
  }
  motes.forEach(m => { m.x += m.vx * dt; m.y += m.vy * dt; m.life -= m.wx ? dt * .35 : dt * .05; });
  motes = motes.filter(m => m.life > 0 && m.y < H + 20 && m.x > -20 && m.x < W + 20);

  if (!running || dead) return;

  // Daily rollover: keep the target and seed honest if midnight passes mid-session.
  const todayKey = getDayKey();
  if (todayKey !== dailyTodayKey) {
    dailyTodayKey = todayKey;
    dailyGoal = getDailyGoal();
    loadDailyBest();
    updateDailyHint();
    updateRecordUI();
  }

  // Time Attack is a hard stop: when the clock reaches zero the run ends.
  if (modeCfg && modeCfg.time) {
    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0) {
      gameOver('Time up!');
      return;
    }
  }

  const curBiomeName = biomeAt(furthest || 0).name;
  if (lastBiomeName && curBiomeName !== lastBiomeName) {
    popups.push({ x: W / 2, y: H * .08, text: curBiomeName.toUpperCase(), life: 1.8, color: '#a5f3fc', size: 22 });
  }
  lastBiomeName = curBiomeName;

  const targetCamY = Math.max(0, furthest - 4);
  cameraY += (targetCamY - cameraY) * Math.min(1, dt * 5);

  idleTimer += dt;
  // no idle kill - visual pressure only (red vignette pulses)

  hopAnim = Math.max(0, hopAnim - dt);
  comboPop = Math.max(0, comboPop - dt * 1.5);
  if (graceT > 0) graceT = Math.max(0, graceT - dt);
  if (magnetT > 0) magnetT = Math.max(0, magnetT - dt);
  if (slowT > 0) slowT = Math.max(0, slowT - dt);
  if (doubleT > 0) doubleT = Math.max(0, doubleT - dt);
  if (echo) {
    echo.targetX = echo.col * cellW + cellW / 2;
    echo.targetY = screenY(echo.row) + cellH / 2;
    echo.x += (echo.targetX - echo.x) * Math.min(1, dt * 12);
    echo.y += (echo.targetY - echo.y) * Math.min(1, dt * 12);
    echo.hopAnim = Math.max(0, echo.hopAnim - dt);
  }

  dustTimer -= dt;
  if (dustTimer <= 0 && window.JVDSShowcase) {
    JVDSShowcase.dust(particles, player.col * cellW + cellW / 2, screenY(player.row) + cellH, '#86efac', 2, { drift: 30, spread: 18, up: 40, size: 1.5 });
    dustTimer = .16;
  }
  // grace sparkle trail
  if (graceT > 0 && Math.random() < .6) {
    const gsx = (player.x || player.targetX) + (Math.random() - .5) * cellW * .6;
    const gsy = (player.y || player.targetY) + cellH / 2 + (Math.random() - .5) * cellH * .5;
    particles.push({ x: gsx, y: gsy, vx: (Math.random() - .5) * 60, vy: -Math.random() * 60, life: 0.7, color: '#a7f3d0', size: 1.5 + Math.random() * 1.5 });
  }
  // near-miss flash decay
  nearMissFlash = nearMissFlash.filter(f => { f.timer -= dt; return f.timer > 0; });
  // log-edge danger flag for draw
  player._logEdgeDanger = false;
  if (player.onLog && (player.col <= 1 || player.col >= COLS - 2)) player._logEdgeDanger = true;

  const speedScale = slowT > 0 ? .35 : 1;
  for (let r = Math.floor(cameraY) - 2; r < Math.floor(cameraY) + VISIBLE_ROWS + 5; r++) {
    const row = getRow(r);
    if (row.type === ROAD || row.type === RIVER || row.type === RAIL) {
      const spd = row.speed * speedScale;
      row.items.forEach(item => {
        item.x += spd * dt;
        // Fixed wrap points keep Daily runs reproducible: using Math.random here
        // would make the same seed drift apart as the run plays.
        if (row.speed > 0 && item.x > COLS + item.w) item.x = -item.w - .5;
        if (row.speed < 0 && item.x + item.w < -item.w) item.x = COLS + .5;
      });
    }
  }

  const pRow = getRow(player.row);
  const safe = graceT > 0;
  const settling = hopAnim > 0;

  // River landings resolve at the destination so a well-timed hop is never
  // punished by the in-between pixels; the sprite then rides the log smoothly.
  if (pRow.type === RIVER && settling) player.x = player.targetX;
  if (!player.onLog) {
    player.x += (player.targetX - player.x) * Math.min(1, dt * 20);
    if (!settling) player.x = player.targetX;
  }
  player.targetY = screenY(player.row);
  player.y += (player.targetY - player.y) * Math.min(1, dt * 20);
  if (!settling) player.y = player.targetY;

  // While a hop is still resolving, hazards test the destination. Once settled
  // they test the sprite, so riding a log is honest about where Pip really is.
  const px = settling ? player.targetX : player.x;

  if (!safe && pRow.type === ROAD) {
    for (const car of pRow.items) {
      const carL = car.x * cellW, carR = carL + car.w * cellW;
      if (px > carL + 4 && px < carR - 4) {
        die('Squished by a car!');
        return;
      }
    }
  }

  if (!safe && pRow.type === RAIL) {
    for (const train of pRow.items) {
      const tl = train.x * cellW, tr = tl + train.w * cellW;
      if (px > tl + 4 && px < tr - 4) {
        die('Clipped by a train!');
        return;
      }
    }
  }

  if (pRow.type === RIVER) {
    let onLog = null;
    for (const log of pRow.items) {
      const logL = log.x * cellW, logR = logL + log.w * cellW;
      if (px > logL + 2 && px < logR - 2) { onLog = log; break; }
    }
    player.onLog = onLog;
    if (!onLog) {
      if (!safe) { die('Fell in the river!'); return; }
    } else if (!settling) {
      // Continuous ride: the sprite moves with the log instead of snapping to
      // column centres, and the grid column follows the sprite for pickups.
      player.x += pRow.speed * speedScale * cellW * dt;
      const minX = cellW * .5, maxX = W - cellW * .5;
      player.x = Math.max(minX, Math.min(maxX, player.x));
      player.targetX = player.x;
      player.col = Math.max(0, Math.min(COLS - 1, Math.floor(player.x / cellW)));
    }
  } else {
    player.onLog = null;
  }

  if (magnetT > 0) collectNearbyCoins();

  if (screenY(player.row) > H + cellH * 2 && !safe) {
    die('Left behind!');
    return;
  }

  hud();
}

function collectNearbyCoins() {
  let got = 0;
  for (let r = player.row - perkMagnetRange; r <= player.row + perkMagnetRange; r++) {
    const row = rows[r];
    if (!row || row.hasCoin < 0) continue;
    if (Math.abs(row.hasCoin - player.col) <= perkMagnetRange) {
      row.hasCoin = -1;
      const coinGain = (1 + perkCoinBonus) * (doubleT > 0 ? 2 : 1);
      coins += coinGain;
      got += coinGain;
      award(50);
      popups.push({ x: player.col * cellW + cellW / 2, y: screenY(player.row) + cellH * .4, text: '+' + coinGain + ' coin' + (coinGain > 1 ? 's' : ''), life: 1, color: '#fbbf24', size: 18 });
      try { audio?.playTap?.(); } catch(e) {}
    }
  }
  if (got) { toast('Magnet +' + got); unlockBadges(); }
}

function drawDecor(decor, y, row) {
  if (!decor) return;
  const biome = row.biome || biomeAt(row.index);
  decor.forEach(d => {
    const x = d.u * cellW, yy = y + cellH * d.v;
    if (d.kind === 'flower') {
      ctx.fillStyle = d.c;
      for (let a = 0; a < 5; a++) {
        const ang = a / 5 * Math.PI * 2 + row.index;
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * 3, yy + Math.sin(ang) * 3, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(x, yy, 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'tuft') {
      ctx.strokeStyle = 'rgba(255,255,255,.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, yy + 4); ctx.lineTo(x - 3, yy - 3);
      ctx.moveTo(x, yy + 4); ctx.lineTo(x + 3, yy - 3);
      ctx.stroke();
    } else if (d.kind === 'stone') {
      ctx.fillStyle = 'rgba(120,113,108,.55)';
      ctx.beginPath(); ctx.ellipse(x, yy, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'patch') {
      ctx.fillStyle = 'rgba(0,0,0,.10)';
      ctx.beginPath(); ctx.ellipse(x, yy, cellW * .18, cellH * .1, 0, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'manhole') {
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.arc(x, yy, cellW * .14, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'lily') {
      ctx.fillStyle = '#2f9e44';
      ctx.beginPath(); ctx.ellipse(x, yy, cellW * .16, cellH * .12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.beginPath(); ctx.arc(x - 2, yy - 2, 2, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'reed') {
      ctx.strokeStyle = 'rgba(21,128,61,.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, yy + 8); ctx.lineTo(x - 3, yy - 8);
      ctx.moveTo(x + 3, yy + 8); ctx.lineTo(x + 5, yy - 6);
      ctx.stroke();
    } else if (d.kind === 'gravel') {
      ctx.fillStyle = rnd(d.u * 97 + d.v * 13) < .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.14)';
      ctx.fillRect(x, yy, 2.2, 2.2);
    } else if (d.kind === 'snowdrift') {
      ctx.fillStyle = 'rgba(200,230,255,.45)';
      ctx.beginPath(); ctx.ellipse(x, yy, cellW * .22, cellH * .1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      ctx.beginPath(); ctx.ellipse(x - cellW * .05, yy - cellH * .03, cellW * .12, cellH * .06, 0, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'shell') {
      ctx.fillStyle = d.c || '#f9e4b7';
      ctx.beginPath(); ctx.arc(x, yy, 3.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.2)';
      ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(x - 2, yy); ctx.lineTo(x, yy - 3); ctx.lineTo(x + 2, yy); ctx.stroke();
    } else if (d.kind === 'seaweed') {
      ctx.strokeStyle = 'rgba(20,140,80,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, yy + 6); ctx.quadraticCurveTo(x - 4, yy, x + 2, yy - 6);
      ctx.stroke();
    } else if (d.kind === 'puddle') {
      ctx.fillStyle = 'rgba(60,100,150,.32)';
      ctx.beginPath(); ctx.ellipse(x, yy, cellW * .2, cellH * .08, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(180,220,255,.2)';
      ctx.beginPath(); ctx.ellipse(x - 3, yy - 2, cellW * .06, cellH * .03, 0, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'mushroom') {
      ctx.fillStyle = '#cc3333';
      ctx.beginPath(); ctx.arc(x, yy - 3, 4.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(x - 1.5, yy - 3, 3, 5);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.beginPath(); ctx.arc(x + 1.5, yy - 5, 1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x - 1.5, yy - 6.5, .8, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'sandswirl') {
      ctx.strokeStyle = 'rgba(180,150,80,.18)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, yy, cellW * .09, 0, Math.PI * 1.6); ctx.stroke();
    }
  });
}

function drawGrassRow(row, y) {
  const biome = row.biome || biomeAt(row.index);
  for (let c = 0; c < COLS; c++) {
    ctx.fillStyle = ((row.index + c) % 2 === 0) ? biome.grassA : biome.grassB;
    ctx.fillRect(c * cellW, y, cellW + 1, cellH + 1);
  }
  // Soft organic patches so the grid reads as ground, not tiles.
  ctx.globalAlpha = .30;
  for (let c = 0; c < COLS; c++) {
    for (let k = 0; k < 2; k++) {
      const s = rnd(row.index * 67 + c * 13 + k * 5);
      const gx = (c + .12 + s * .8) * cellW;
      const gy = y + cellH * (.14 + rnd(row.index * 11 + c * 7 + k) * .72);
      const gr = cellW * (.12 + s * .17);
      ctx.fillStyle = k === 0 ? shade(biome.grassA, 12) : shade(biome.grassA, -12);
      ctx.beginPath();
      ctx.ellipse(gx, gy, gr, gr * .48, s * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Top light, bottom shade gives each row a little thickness.
  const lg = ctx.createLinearGradient(0, y, 0, y + cellH);
  lg.addColorStop(0, 'rgba(255,255,255,.10)');
  lg.addColorStop(.32, 'rgba(255,255,255,.015)');
  lg.addColorStop(1, 'rgba(0,0,0,.12)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, y, W, cellH + 1);

  // Grass blades in two green tones instead of flat white strokes.
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.2;
  for (let c = 0; c < COLS; c++) {
    for (let k = 0; k < 3; k++) {
      const bx = (c + rnd(row.index * 13 + c * 5 + k)) * cellW;
      const by = y + cellH * (.18 + rnd(c * 7 + k * 3 + row.index) * .72);
      const lean = (rnd(c * 3 + k * 9 + row.index) - .5) * 3.6;
      ctx.strokeStyle = k % 2 ? shade(biome.grassA, -20) : shade(biome.grassA, 24);
      ctx.globalAlpha = .55;
      ctx.beginPath();
      ctx.moveTo(bx, by + 4);
      ctx.quadraticCurveTo(bx + lean * .4, by, bx + lean, by - 4);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Biome flourishes on the ground itself.
  if (biome.name === 'Desert') {
    ctx.strokeStyle = 'rgba(110,84,38,.16)';
    ctx.lineWidth = 1;
    for (let c = 0; c < COLS; c++) {
      const rx = (c + .18) * cellW;
      const ry = y + cellH * (.34 + rnd(row.index + c) * .36);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + cellW * .2, ry - 3, rx + cellW * .42, ry);
      ctx.stroke();
    }
  } else if (biome.name === 'Snow') {
    for (let i = 0; i < 12; i++) {
      const sx = rnd(row.index * 7 + i * 3) * W;
      const sy = y + rnd(i * 11 + row.index) * cellH;
      ctx.fillStyle = 'rgba(255,255,255,' + (.22 + rnd(i + row.index) * .42).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, .8 + rnd(i) * .9, 0, Math.PI * 2); ctx.fill();
    }
  } else if (biome.name === 'City') {
    ctx.strokeStyle = 'rgba(0,0,0,.13)';
    ctx.lineWidth = 1;
    for (let c = 0; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cellW, y);
      ctx.lineTo(c * cellW, y + cellH);
      ctx.moveTo(c * cellW, y + cellH * .5);
      ctx.lineTo(c * cellW + cellW, y + cellH * .5);
      ctx.stroke();
    }
  } else if (biome.name === 'Beach') {
    ctx.strokeStyle = 'rgba(255,255,255,.10)';
    ctx.lineWidth = 1;
    for (let c = 0; c < COLS; c++) {
      const rx = (c + .1) * cellW;
      const ry = y + cellH * (.3 + rnd(row.index * 3 + c) * .4);
      ctx.beginPath();
      ctx.arc(rx + cellW * .2, ry, cellW * .18, Math.PI * .15, Math.PI * .85);
      ctx.stroke();
    }
  }
  drawDecor(row.decor, y, row);

  row.items.forEach(t => {
    const cx = t.col * cellW + cellW / 2;
    const base = y + cellH * .62;
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath(); ctx.ellipse(cx + 3, base + cellH * .18, cellW * .3, cellH * .12, 0, 0, Math.PI * 2); ctx.fill();

    if (t.kind === 'cactus') {
      ctx.fillStyle = '#5a8a3a';
      ctx.fillRect(cx - cellW * .07, base - cellH * .72, cellW * .14, cellH * .72);
      ctx.fillRect(cx - cellW * .3, base - cellH * .52, cellW * .2, cellH * .11);
      ctx.fillRect(cx - cellW * .3, base - cellH * .63, cellW * .1, cellH * .14);
      ctx.fillRect(cx + cellW * .09, base - cellH * .42, cellW * .2, cellH * .11);
      ctx.fillRect(cx + cellW * .18, base - cellH * .53, cellW * .1, cellH * .14);
      ctx.fillStyle = '#72a852';
      ctx.fillRect(cx - cellW * .04, base - cellH * .72, cellW * .05, cellH * .72);
    } else if (t.kind === 'palm') {
      ctx.fillStyle = '#8b6940';
      const lean = (rnd(t.col * 5 + t.size) - .5) * .28;
      ctx.save(); ctx.translate(cx, base); ctx.rotate(lean);
      ctx.fillRect(-3, -cellH * .65, 6, cellH * .65);
      ctx.lineCap = 'round';
      for (let a = 0; a < 7; a++) {
        const ang = (a / 7) * Math.PI * 2;
        ctx.strokeStyle = a % 2 === 0 ? '#2a8a3a' : '#3aaa4a';
        ctx.lineWidth = Math.max(2, cellW * .07);
        ctx.beginPath();
        ctx.moveTo(0, -cellH * .62);
        const ex = Math.cos(ang) * cellW * .55, ey = -cellH * .62 + Math.sin(ang) * cellH * .38 + cellH * .12;
        ctx.quadraticCurveTo(Math.cos(ang) * cellW * .28, -cellH * .62 + Math.sin(ang) * cellH * .18, ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    } else if (t.kind === 'building') {
      const bw = cellW * (.38 + rnd(t.col * 3 + t.size) * .35);
      const bh = cellH * (1.0 + rnd(t.col + t.size * 2) * .9);
      const bx = cx - bw / 2, by = base - bh;
      ctx.fillStyle = '#3a4050';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#4a5060';
      ctx.fillRect(bx, by, bw * .35, bh);
      const winH = cellH * .1, winW = bw * .22;
      for (let wy = by + cellH * .12; wy < base - cellH * .08; wy += cellH * .22) {
        for (let wx = bx + bw * .08; wx < bx + bw - winW; wx += bw * .32) {
          ctx.fillStyle = rnd(wx * 7 + wy * 3) > .35 ? 'rgba(255,235,120,.45)' : 'rgba(80,90,110,.4)';
          ctx.fillRect(wx, wy, winW, winH);
        }
      }
    } else if (t.kind === 'lamp') {
      ctx.fillStyle = '#5a5a6a';
      ctx.fillRect(cx - 2, base - cellH * .78, 4, cellH * .78);
      ctx.fillStyle = '#888898';
      ctx.fillRect(cx - cellW * .1, base - cellH * .8, cellW * .2, cellH * .05);
      ctx.fillStyle = 'rgba(255,240,160,.95)';
      ctx.beginPath(); ctx.arc(cx, base - cellH * .83, cellW * .07, 0, Math.PI * 2); ctx.fill();
      const lampR = cellW * (biome.name === 'Night' ? .58 : .3);
      const lampGlow = ctx.createRadialGradient(cx, base - cellH * .83, 1, cx, base - cellH * .83, lampR);
      const lampAlpha = biome.name === 'Night' ? .24 : .1;
      lampGlow.addColorStop(0, 'rgba(255,235,120,' + lampAlpha + ')');
      lampGlow.addColorStop(1, 'rgba(255,235,120,0)');
      ctx.fillStyle = lampGlow;
      ctx.beginPath(); ctx.arc(cx, base - cellH * .83, lampR, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#7a4f2a';
      ctx.fillRect(cx - 3, base - 2, 6, cellH * .3);
      const s = t.size;
      if (t.conifer) {
        ctx.fillStyle = biome.treeDark;
        ctx.beginPath();
        ctx.moveTo(cx, base - cellH * .72 * s);
        ctx.lineTo(cx - cellW * .34 * s, base + 2);
        ctx.lineTo(cx + cellW * .34 * s, base + 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = biome.tree;
        ctx.beginPath();
        ctx.moveTo(cx, base - cellH * .66 * s);
        ctx.lineTo(cx - cellW * .26 * s, base + 2);
        ctx.lineTo(cx + cellW * .26 * s, base + 2);
        ctx.closePath(); ctx.fill();
        if (biome.name === 'Snow') {
          ctx.fillStyle = 'rgba(215,238,255,.82)';
          ctx.beginPath();
          ctx.moveTo(cx, base - cellH * .72 * s);
          ctx.lineTo(cx - cellW * .15 * s, base - cellH * .44 * s);
          ctx.lineTo(cx + cellW * .15 * s, base - cellH * .44 * s);
          ctx.closePath(); ctx.fill();
        }
      } else {
        // Layered canopy: dark under-story, mid foliage, sun-lit crown.
        ctx.fillStyle = biome.treeDark;
        ctx.beginPath(); ctx.arc(cx + t.lean * .3, base - cellH * .1, cellW * .37 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = biome.tree;
        ctx.beginPath(); ctx.arc(cx - cellW * .16, base - cellH * .2, cellW * .26 * s, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + cellW * .18, base - cellH * .22, cellW * .24 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = shade(biome.tree, 26);
        ctx.beginPath(); ctx.arc(cx - cellW * .02, base - cellH * .3, cellW * .22 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = shade(biome.tree, 54);
        ctx.beginPath(); ctx.arc(cx - cellW * .14, base - cellH * .36, cellW * .12 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.10)';
        ctx.beginPath(); ctx.arc(cx + cellW * .12, base - cellH * .06, cellW * .21 * s, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
}

function drawRoadRow(row, y) {
  const bio = row.biome || biomeAt(row.index);
  const night = bio.name === 'Night' || bio.name === 'City' || bio.name === 'Twilight';
  ctx.fillStyle = night ? '#343840' : '#3d414a';
  ctx.fillRect(0, y, W, cellH + 1);

  // Kerb lip at the top, hard seam at the bottom.
  ctx.fillStyle = 'rgba(0,0,0,.24)';
  ctx.fillRect(0, y, W, 2);
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  ctx.fillRect(0, y + 2, W, 1);

  // Asphalt grain.
  for (let i = 0; i < 28; i++) {
    const sx = rnd(row.index * 31 + i * 7) * W;
    const sy = y + rnd(row.index * 17 + i * 13) * cellH;
    const a = rnd(i * 5 + row.index) * .11 + .03;
    ctx.fillStyle = i % 3 === 0
      ? 'rgba(255,255,255,' + a.toFixed(3) + ')'
      : 'rgba(0,0,0,' + (a * 1.7).toFixed(3) + ')';
    ctx.fillRect(sx, sy, 1 + (i % 2), 1);
  }

  // Worn wheel tracks.
  ctx.fillStyle = 'rgba(0,0,0,.06)';
  ctx.fillRect(0, y + cellH * .30, W, cellH * .14);
  ctx.fillRect(0, y + cellH * .62, W, cellH * .12);

  const lg = ctx.createLinearGradient(0, y, 0, y + cellH);
  lg.addColorStop(0, 'rgba(255,255,255,.07)');
  lg.addColorStop(.5, 'rgba(255,255,255,0)');
  lg.addColorStop(1, 'rgba(0,0,0,.18)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, y, W, cellH + 1);

  drawDecor(row.decor, y, row);

  ctx.strokeStyle = 'rgba(250,250,210,.55)';
  ctx.lineWidth = Math.max(2, cellH * .04);
  ctx.setLineDash([cellW * .34, cellW * .3]);
  ctx.beginPath();
  ctx.moveTo(0, y + cellH / 2);
  ctx.lineTo(W, y + cellH / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  row.items.forEach(v => { v._rowIdx = row.index; drawVehicle(v, y, row.speed > 0, night); });
}

function drawVehicle(v, y, dir, night) {
  const x = v.x * cellW, w = v.w * cellW, h = v.h * cellH;
  const top = y + (cellH - h) / 2;
  const r = Math.min(7, h * .4);

  // Contact shadow sits under the car and to the right.
  fillRR(x + 4, top + h * .66, w, h * .32, r, 'rgba(0,0,0,.30)');

  // Headlight cone points the way the car is travelling.
  const hx = dir ? x + w - 3 : x + 3;
  const hy = top + h / 2;
  const reach = w * .55;
  if (night) {
    const glow = ctx.createRadialGradient(hx, hy, 1, hx + (dir ? reach : -reach), hy, reach);
    glow.addColorStop(0, 'rgba(255,240,180,.30)');
    glow.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(hx + (dir ? reach * .55 : -reach * .55), hy, reach, h * .85, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const isFlashing = nearMissFlash.some(f => f.rowIdx === (v._rowIdx || -999));
  if (isFlashing) {
    ctx.save(); ctx.globalAlpha = 0.7;
    fillRR(x - 2, top - 2, w + 4, h + 4, Math.min(9, h * .4), '#fde047');
    ctx.restore();
  }

  if (v.kind === 'truck') {
    // Cargo box with panel ribs.
    fillRR(x, top, w * .68, h, r, v.color);
    fillRR(x + 2, top + 2, w * .68 - 4, h * .34, r * .7, shade(v.color, 30));
    ctx.strokeStyle = 'rgba(0,0,0,.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const rx = x + (w * .68) * (i / 4);
      ctx.beginPath(); ctx.moveTo(rx, top + 3); ctx.lineTo(rx, top + h - 3); ctx.stroke();
    }
    // Cab, window and bumper.
    fillRR(x + w * .68, top + h * .06, w * .31, h * .88, r * .8, shade(v.color, -30));
    fillRR(x + w * .72, top + h * .16, w * .22, h * .30, 3, 'rgba(160,210,240,.82)');
    fillRR(x + w * .70, top + h * .86, w * .28, h * .1, 2, '#2a3038');
  } else {
    // Body, roof and windscreen with a glass gradient.
    fillRR(x, top, w, h, r, shade(v.color, -20));
    fillRR(x + w * .04, top + h * .04, w * .92, h * .92, r * .9, v.color);
    fillRR(x + w * .08, top + h * .08, w * .84, h * .34, r * .7, shade(v.color, 44));
    fillRR(x + w * .25, top + h * .16, w * .46, h * .42, 4, 'rgba(18,28,45,.75)');
    const glass = ctx.createLinearGradient(0, top + h * .16, 0, top + h * .58);
    glass.addColorStop(0, 'rgba(196,228,255,.72)');
    glass.addColorStop(.5, 'rgba(120,170,215,.22)');
    glass.addColorStop(1, 'rgba(180,220,255,.5)');
    ctx.fillStyle = glass;
    rr(x + w * .27, top + h * .18, w * .42, h * .19, 3); ctx.fill();
    // Bonnet crease.
    ctx.strokeStyle = 'rgba(255,255,255,.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + w * .12, top + h * .62); ctx.lineTo(x + w * .88, top + h * .62); ctx.stroke();
  }

  // Wheels tucked under the body.
  const ww = Math.max(3, w * .11), wh = Math.max(3, h * .16);
  [[x + w * .14, top], [x + w * .72, top], [x + w * .14, top + h - wh], [x + w * .72, top + h - wh]]
    .forEach(([wx, wy]) => fillRR(wx, wy, ww, wh, 2, '#1b202a'));

  // Outline so vehicles hold up against dark asphalt.
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = 1;
  rr(x, top, w, h, r); ctx.stroke();

  // Headlights at the front, tail lights behind.
  const lightY = [top + h * .18, top + h * .70];
  lightY.forEach(ly => {
    fillRR(dir ? x + w - 5 : x + 1, ly, 4, 4, 1, '#fff7c2');
    fillRR(dir ? x + w - 6 : x + 2, ly + 5, 4, 3, 1, '#e5484d');
  });
}

function drawRiverRow(row, y) {
  const biome = row.biome || biomeAt(row.index);
  const g = ctx.createLinearGradient(0, y, 0, y + cellH);
  g.addColorStop(0, shade(biome.water, 22));
  g.addColorStop(1, shade(biome.water, -26));
  ctx.fillStyle = g;
  ctx.fillRect(0, y, W, cellH + 1);

  const t = performance.now() * .002;

  // Broken foam along both banks.
  ctx.lineWidth = 1.6;
  for (let b = 0; b < 2; b++) {
    const by = b === 0 ? y + 3 : y + cellH - 3;
    ctx.strokeStyle = b === 0 ? 'rgba(225,245,255,.34)' : 'rgba(185,225,255,.22)';
    ctx.beginPath();
    for (let wx = 0; wx <= W; wx += 14) {
      const yy = by + Math.sin(wx * .05 + t * .9 + b * 2 + row.index) * 1.7;
      if (wx === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
    }
    ctx.stroke();
  }

  // Layered swell: smooth, low waves so the water reads as moving, not scratched.
  for (let k = 0; k < 5; k++) {
    const fade = k % 2 === 0 ? .20 : .13;
    ctx.strokeStyle = 'rgba(170,215,255,' + fade + ')';
    ctx.lineWidth = k % 2 === 0 ? 1.6 : 1;
    ctx.beginPath();
    for (let wx = 0; wx <= W; wx += 8) {
      const yy = y + cellH * (.18 + k * .16) + Math.sin(wx * .035 + t * (1 + k * .3) + row.index) * 3.2;
      if (wx === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
    }
    ctx.stroke();
  }

  // A few long crest glints catch the light.
  for (let g = 0; g < 4; g++) {
    const seed = g * 9.7 + row.index * 1.3;
    const gx = ((rnd(seed) * W + t * 18) % W + W) % W;
    const gy = y + cellH * (.22 + rnd(seed + .4) * .58);
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 7, gy - 1.2, gx + 15, gy);
    ctx.stroke();
  }
  const nowp = performance.now();
  for (let s = 0; s < 7; s++) {
    const seed = s * 7.3 + row.index * 2.1;
    const raw = (rnd(seed) * W) + nowp * .015 * (s % 2 ? 1 : -1);
    const sx = ((raw % W) + W) % W;
    const sy = y + cellH * (.16 + rnd(seed + .3) * .68);
    const a = .18 + .22 * Math.abs(Math.sin(nowp * .003 + s));
    ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
    ctx.fillRect(sx, sy, 3, 1.4);
  }
  drawDecor(row.decor, y, row);

  row.items.forEach(log => {
    const x = log.x * cellW, w = log.w * cellW, h = log.h * cellH;
    const top = y + (cellH - h) / 2;
    const onThisLog = player.onLog === log && player._logEdgeDanger;

    // Water shadow under the log.
    fillRR(x + 4, top + h * .72, w, h * .32, 6, 'rgba(6,24,42,.26)');
    // Wake foam at both ends.
    ctx.strokeStyle = 'rgba(225,247,255,.42)';
    ctx.lineWidth = 1.6;
    for (let s = 0; s < 2; s++) {
      const ex = s === 0 ? x + 1 : x + w - 1;
      const dirF = s === 0 ? -1 : 1;
      ctx.beginPath(); ctx.arc(ex + dirF * 3, top + h / 2, h * .34, s === 0 ? -.5 : Math.PI - .5, s === 0 ? .5 : Math.PI + .5); ctx.stroke();
    }

    fillRR(x, top, w, h, h * .42, onThisLog ? '#c0432a' : '#8a5a2b');
    fillRR(x + h * .12, top + h * .1, Math.max(0, w - h * .24), h * .45, h * .3, onThisLog ? '#d96040' : '#a9713a');
    // Top rim light along the bark.
    fillRR(x + h * .2, top + 1, Math.max(0, w - h * .4), h * .08, h * .05, 'rgba(255,236,198,.22)');

    // Cut ends with growth rings.
    ctx.fillStyle = '#6f4520';
    ctx.beginPath(); ctx.ellipse(x + h * .42, top + h / 2, h * .18, h * .42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + w - h * .42, top + h / 2, h * .18, h * .42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(48,28,12,.55)';
    ctx.lineWidth = 1;
    [x + h * .42, x + w - h * .42].forEach(ex => {
      for (let ri = 1; ri <= 2; ri++) {
        ctx.beginPath();
        ctx.ellipse(ex, top + h / 2, h * .18 * (ri / 3), h * .42 * (ri / 3), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // Bark grain.
    ctx.strokeStyle = 'rgba(80,48,20,.45)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 3; i++) {
      const gx = x + w * (i / 4);
      ctx.beginPath();
      ctx.moveTo(gx, top + h * .22);
      ctx.quadraticCurveTo(gx + 3, top + h * .5, gx + 1, top + h * .78);
      ctx.stroke();
    }
    // A little moss catching the sun.
    ctx.fillStyle = 'rgba(96,150,74,.4)';
    ctx.beginPath(); ctx.ellipse(x + w * .34, top + h * .2, h * .16, h * .08, 0, 0, Math.PI * 2); ctx.fill();
  });
}

function drawRailRow(row, y) {
  ctx.fillStyle = '#6a6154';
  ctx.fillRect(0, y, W, cellH + 1);

  // Ballast grain and a soft top light.
  for (let i = 0; i < 22; i++) {
    const sx = rnd(row.index * 23 + i * 5) * W;
    const sy = y + rnd(row.index * 19 + i * 11) * cellH;
    const a = rnd(i + row.index * 3) * .16 + .05;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,' + a.toFixed(3) + ')' : 'rgba(0,0,0,' + a.toFixed(3) + ')';
    ctx.fillRect(sx, sy, 1 + (i % 2), 1);
  }
  const rlg = ctx.createLinearGradient(0, y, 0, y + cellH);
  rlg.addColorStop(0, 'rgba(255,255,255,.07)');
  rlg.addColorStop(1, 'rgba(0,0,0,.16)');
  ctx.fillStyle = rlg;
  ctx.fillRect(0, y, W, cellH + 1);

  drawDecor(row.decor, y, row);

  ctx.fillStyle = '#4b3b2a';
  for (let x = 6; x < W; x += Math.max(16, cellW * .3)) {
    ctx.fillRect(x, y + cellH * .16, Math.max(4, cellW * .08), cellH * .68);
  }
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, y + cellH * .28, W, Math.max(2, cellH * .05));
  ctx.fillRect(0, y + cellH * .66, W, Math.max(2, cellH * .05));
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.fillRect(0, y + cellH * .28, W, 1);
  ctx.fillRect(0, y + cellH * .66, W, 1);

  // check if any train is off-screen but close (incoming warning)
  const warnRange = (row.biome && row.biome.name === 'City') ? cellW * 1.6 : cellW * 3;
  const hasIncoming = row.items.some(tr => {
    const tl = tr.x * cellW, tr2 = tl + tr.w * cellW;
    return (tr2 < 0 && tr2 > -warnRange) || (tl > W && tl < W + warnRange);
  });
  const blinkRate = hasIncoming ? .03 : .01;
  const blinkSize = hasIncoming ? 6 : 4;
  const blink = Math.sin(performance.now() * blinkRate) > 0;
  ctx.fillStyle = blink ? '#ef4444' : (hasIncoming ? '#991b1b' : '#7f1d1d');
  if (hasIncoming && blink) { ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 8; }
  ctx.beginPath(); ctx.arc(7, y + cellH * .5, blinkSize, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W - 7, y + cellH * .5, blinkSize, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  const trainNight = (row.biome && row.biome.name === 'Night') || (row.biome && row.biome.name === 'City');
  row.items.forEach(tr => {
    const x = tr.x * cellW, w = tr.w * cellW, h = tr.h * cellH;
    const top = y + (cellH - h) / 2;
    const nose = row.speed > 0 ? x + w : x;
    const nDir = row.speed > 0 ? -1 : 1;

    fillRR(x + 4, top + h * .7, w, h * .3, 4, 'rgba(0,0,0,.30)');

    // Headlight beam down the track.
    if (trainNight) {
      const reach = w * .35;
      const glow = ctx.createRadialGradient(nose, top + h * .5, 1, nose + (row.speed > 0 ? reach : -reach), top + h * .5, reach);
      glow.addColorStop(0, 'rgba(255,246,190,.34)');
      glow.addColorStop(1, 'rgba(255,246,190,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.ellipse(nose + nDir * reach * .5, top + h * .5, reach, h * .8, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Body, roof highlight and dark underframe.
    fillRR(x, top, w, h, Math.min(7, h * .35), tr.color);
    fillRR(x + 3, top + 2, Math.max(0, w - 6), h * .3, Math.min(6, h * .26), shade(tr.color, 30));
    fillRR(x, top + h * .60, w, h * .3, Math.min(6, h * .26), shade(tr.color, -46));

    // Carriage windows with a warm glow.
    const gap = w * .68 / tr.cars;
    for (let i = 0; i < tr.cars; i++) {
      const cwx = x + w * .12 + i * gap + (i > 0 ? gap * .12 : 0);
      const ww = Math.min(gap * .62, w * .22);
      fillRR(cwx, top + h * .14, ww, h * .3, 2, 'rgba(16,26,42,.9)');
      fillRR(cwx + 1, top + h * .16, Math.max(0, ww - 2), h * .24, 2, 'rgba(255,225,150,.72)');
    }

    // Yellow front warning stripe and headlight.
    fillRR(row.speed > 0 ? x + w - 8 : x + 3, top + h * .08, 5, h * .84, 2, 'rgba(250,240,160,.85)');
    ctx.fillStyle = '#fff7c2';
    ctx.beginPath(); ctx.arc(nose + nDir * 3, top + h * .5, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.2)';
    ctx.lineWidth = 1;
    rr(x, top, w, h, Math.min(7, h * .35)); ctx.stroke();
  });
}

function drawSafeRow(row, y) {
  const biome = row.biome || biomeAt(row.index);
  ctx.fillStyle = biome.grassA;
  ctx.fillRect(0, y, W, cellH + 1);
  const slg = ctx.createLinearGradient(0, y, 0, y + cellH);
  slg.addColorStop(0, 'rgba(255,255,255,.10)');
  slg.addColorStop(1, 'rgba(0,0,0,.12)');
  ctx.fillStyle = slg;
  ctx.fillRect(0, y, W, cellH + 1);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  ctx.fillRect(0, y, W, 3);
  drawDecor(row.decor, y, row);

  // A checkpoint gets a checkered banner so a rest row is obvious from a distance.
  if (row.checkpoint) {
    const cx = W / 2, base = y + cellH * .5;
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.fillRect(cx - cellW * .8, base - cellH * .3, cellW * 1.6, cellH * .6);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#f8fafc' : '#16a34a';
      ctx.fillRect(cx - cellW * .72 + i * cellW * .18, base - cellH * .24, cellW * .18, cellH * .48);
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 ' + Math.round(cellH * .2) + 'px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHECKPOINT', cx, base - cellH * .34);
    return;
  }

  const cx = 1 * cellW + cellW / 2;
  const base = y + cellH * .78;
  ctx.fillStyle = '#7a4f2a';
  ctx.fillRect(cx - 2, base - cellH * .5, 4, cellH * .5);
  fillRR(cx - cellW * .22, base - cellH * .74, cellW * .44, cellH * .24, 3, '#f8fafc');
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.moveTo(cx, base - cellH * .68);
  ctx.lineTo(cx, base - cellH * .52);
  ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, base - cellH * .68);
  ctx.lineTo(cx + cellW * .12, base - cellH * .62);
  ctx.lineTo(cx, base - cellH * .56);
  ctx.closePath(); ctx.fill();
}

function drawPower(row) {
  const p = row.hasPower;
  if (!p) return;
  const cx = p.col * cellW + cellW / 2;
  const cy = screenY(row.index) + cellH / 2;
  const bob = reduceMotion ? 0 : Math.sin(performance.now() * .005 + row.index) * 2;
  const r = cellW * .16;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.shadowColor = p.kind === 'slow' ? '#93c5fd' : p.kind === 'magnet' ? '#fca5a5' : p.kind === 'dash' ? '#fde047' : '#86efac';
  ctx.shadowBlur = 12;
  if (p.kind === 'dash') {
    ctx.fillStyle = '#fde047';
    const ar = r * .9;
    ctx.beginPath();
    ctx.moveTo(-ar * .2, -ar); ctx.lineTo(ar * .6, 0); ctx.lineTo(-ar * .2, ar); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-ar * .8, -ar * .7); ctx.lineTo(-ar * .1, 0); ctx.lineTo(-ar * .8, ar * .7); ctx.closePath(); ctx.fill();
  } else if (p.kind === 'shield') {
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r, -r * .3); ctx.lineTo(r, r * .5);
    ctx.lineTo(0, r); ctx.lineTo(-r, r * .5); ctx.lineTo(-r, -r * .3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath(); ctx.moveTo(0, -r * .7); ctx.lineTo(0, r * .7); ctx.lineTo(-r * .6, 0); ctx.closePath(); ctx.fill();
  } else if (p.kind === 'magnet') {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = r * .5;
    ctx.beginPath(); ctx.arc(0, 0, r * .8, Math.PI * .15, Math.PI * .85, true); ctx.stroke();
  } else if (p.kind === 'doublecoins') {
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(-r * .26, r * .1, r * .52, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * .3, -r * .16, r * .52, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-r * .26, r * .1, r * .3, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * .3, -r * .16, r * .3, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.fillStyle = '#bfdbfe';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, -r * .5); ctx.lineTo(0, r * .1); ctx.lineTo(r * .45, r * .1); ctx.stroke();
  }
  ctx.restore();
}

function drawEcho() {
  if (!echo) return;
  if (selectedChar === 'echo') return; // don't double-draw when Echo is the player
  const ex = echo.x || echo.targetX;
  const ey = echo.y || echo.targetY;
  const t = echo.hopAnim > 0 ? Math.sin(echo.hopAnim / .15 * Math.PI) : 0;
  const bounce = reduceMotion ? 0 : t * 7;
  const R = cellW * .24, Rb = cellH * .24;
  const TEAL = '#2eb5a5', TEAL_D = '#1f8f83', TEAL_L = '#63d8cb', GILL = '#ff9db0', EYE = '#12303a';

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(ex, ey + cellH * .26, R * 1.0, Rb * .4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(ex, ey - bounce);

  ctx.fillStyle = TEAL_D;
  ctx.beginPath(); ctx.ellipse(0, Rb * .84, R * .3, Rb * .48, 0, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = GILL;
  [-1, 1].forEach(s => {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(s * R * .78, -Rb * .12 + i * Rb * .3, R * .28, Rb * .12, s * .5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ell(0, Rb * .22, R * .85, Rb * .96, 0, TEAL);
  ell(-R * .12, Rb * .1, R * .66, Rb * .7, 0, TEAL_L);
  ell(0, -Rb * .6, R * .82, Rb * .76, 0, TEAL);
  ell(-R * .1, -Rb * .68, R * .62, Rb * .56, 0, TEAL_L);

  [-1, 1].forEach(s => {
    ell(s * R * .3, -Rb * .58, R * .2, R * .22, 0, EYE);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(s * R * .3 - R * .07, -Rb * .66, R * .08, 0, Math.PI * 2); ctx.fill();
  });

  ctx.strokeStyle = TEAL_D;
  ctx.lineWidth = Math.max(1, R * .12);
  ctx.beginPath(); ctx.arc(0, -Rb * .34, R * .2, .2, Math.PI - .2); ctx.stroke();
  ctx.restore();
}

function drawCoin(row) {
  if (row.hasCoin < 0) return;
  const cx = row.hasCoin * cellW + cellW / 2;
  const cy = screenY(row.index) + cellH / 2;
  const bob = reduceMotion ? 0 : Math.sin(performance.now() * .005 + row.index) * 2;
  const spin = reduceMotion ? 1 : Math.max(0.1, Math.abs(Math.cos(performance.now() * .007 + row.index * 2.1))) * .9 + .1;
  // Soft halo so coins read as pickups from a distance, and stronger at night.
  const nightCoin = biomeAt(furthest || row.index).name === 'Night';
  const haloR = cellW * (nightCoin ? .46 : .34);
  const halo = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, haloR);
  halo.addColorStop(0, nightCoin ? 'rgba(253,224,71,.38)' : 'rgba(253,224,71,.22)');
  halo.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy + bob, haloR, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(spin, 1);
  ctx.shadowColor = '#fbbf24';
  ctx.shadowBlur = nightCoin ? 18 : 12;
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.arc(0, 0, cellW * .13, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fde68a';
  ctx.beginPath(); ctx.arc(-2, -2, cellW * .05, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, cellW * .09, 0, Math.PI * 2); ctx.stroke();
  const sr = cellW * (.13 + .04 * Math.sin(performance.now() * .004 + row.index));
  ctx.strokeStyle = 'rgba(255,255,255,.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-sr, 0); ctx.lineTo(sr, 0);
  ctx.moveTo(0, -sr); ctx.lineTo(0, sr);
  ctx.stroke();
  ctx.restore();
}

function drawGolden(row) {
  if (row.hasGolden == null || row.hasGolden < 0) return;
  const cx = row.hasGolden * cellW + cellW / 2;
  const cy = screenY(row.index) + cellH / 2;
  const bob = reduceMotion ? 0 : Math.sin(performance.now() * .006 + row.index) * 3;
  const wing = reduceMotion ? 0 : Math.sin(performance.now() * .02) * .5;
  ctx.save();
  ctx.translate(cx, cy + bob);
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, cellW * .42);
  halo.addColorStop(0, 'rgba(253,224,71,.5)');
  halo.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, cellW * .42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(-cellW * .13, -cellH * .04, cellW * .11, cellH * .07, -.5 + wing, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cellW * .13, -cellH * .04, cellW * .11, cellH * .07, .5 - wing, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.ellipse(0, 0, cellW * .075, cellH * .12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(0, -cellH * .12, cellW * .055, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -cellH * .09); ctx.lineTo(0, cellH * .1); ctx.stroke();
  ctx.restore();
}

function drawMotes() {
  if (!motes.length) return;
  const now = performance.now();
  ctx.save();
  motes.forEach(m => {
    const a = Math.max(0, Math.min(1, m.life));
    if (m.type === 'snow') {
      ctx.globalAlpha = a * .72;
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e8f4ff';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    } else if (m.type === 'rain') {
      ctx.globalAlpha = a * .48;
      ctx.strokeStyle = '#88aacc';
      ctx.lineWidth = m.r;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - 3, m.y - 8); ctx.stroke();
    } else if (m.type === 'firefly') {
      ctx.globalAlpha = a * (.5 + .5 * Math.abs(Math.sin(now * .005 + m.x)));
      ctx.shadowColor = '#aaff88';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ccff88';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    } else if (m.bio === 'Twilight') {
      ctx.globalAlpha = a * (.45 + .45 * Math.abs(Math.sin(now * .004 + m.x)));
      ctx.shadowColor = '#a5f3fc';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#d8fff8';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    } else if (m.bio === 'Autumn') {
      ctx.globalAlpha = a * .5;
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e0a35a';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.globalAlpha = a * .45;
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fdf3c4';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawGhost() {
  if (!ghostPath.length || hops <= 0) return;
  const gStep = Math.min(ghostPath.length - 1, hops - 1);
  const g = ghostPath[gStep];
  if (!g) return;
  const gx = g.col * cellW + cellW / 2;
  const gy = screenY(g.row) + cellH / 2;
  if (gy < -cellH || gy > H + cellH) return;
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(gx, gy, cellW * .28, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawGhostDelta() {
  if (!ghostPath.length || hops <= 0 || !running) return;
  const gStep = Math.min(ghostPath.length - 1, hops - 1);
  const g = ghostPath[gStep];
  if (!g) return;
  const delta = player.row - g.row;
  const text = delta === 0 ? 'GHOST LEVEL' : (delta > 0 ? 'GHOST +' + delta : 'GHOST ' + delta);
  ctx.save();
  ctx.font = '800 ' + Math.round(cellH * .2) + 'px system-ui,sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = delta >= 0 ? 'rgba(134,239,172,.85)' : 'rgba(148,163,184,.8)';
  ctx.fillText(text, W - cellW * .16, cellH * .62);
  ctx.restore();
}

function drawRow(row) {
  const y = screenY(row.index);
  if (y > H + cellH || y < -cellH * 2) return;

  if (row.type === GRASS) drawGrassRow(row, y);
  else if (row.type === ROAD) drawRoadRow(row, y);
  else if (row.type === RIVER) drawRiverRow(row, y);
  else if (row.type === RAIL) drawRailRow(row, y);
  else drawSafeRow(row, y);

  if (row.hasCoin >= 0) drawCoin(row);
  if (row.hasGolden >= 0) drawGolden(row);
  if (row.hasPower) drawPower(row);
}

function ell(x, y, rx, ry, rot, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2);
  ctx.fill();
}

// Pip the turtle, drawn from the studio character sheet: green skin, a
// dark-green hood, a warm tan plastron and a brown shell with a lighter rim.
function drawPlayer() {
  const px = player.x || player.targetX;
  const py = (player.y || player.targetY) + cellH / 2;
  const t = hopAnim > 0 ? Math.sin(hopAnim / .15 * Math.PI) : 0;
  const bounce = reduceMotion ? 0 : t * 8;
  const sw = 1 - t * .12, sq = 1 + t * .18;
  const R = cellW * .3, Rb = cellH * .3;
  const face = player.facing || 'up';
  const breathe = 1 + Math.sin(performance.now() * .004) * .02;

  const SKIN = '#7ac74f', SKIN_D = '#59a338', SKIN_L = '#a9e57d', SPOT = '#5f9c3c';
  const CLOAK = '#2f5d3a', CLOAK_L = '#3f7a4b';
  const BELLY = '#e6c88c', BELLY_L = '#f2dca6';
  const SHELL = '#8a6a45', SHELL_D = '#63492c', SHELL_L = '#a98459';
  const EYE = '#22331d';

  // Contact shadow shrinks and lifts as Pip leaves the ground.
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,' + (.30 - t * .14).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(px + t * 5, py + cellH * .3, R * 1.05 * (1 - t * .22), Rb * .42 * (1 - t * .22), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(px, py - bounce);
  ctx.scale(sw, sq * breathe);

  const showBack = face === 'up';
  const side = face === 'left' || face === 'right';
  const dirx = face === 'left' ? -1 : 1;
  const hy = -Rb * .5;

  ell(-R * .5, Rb * .92, R * .34, Rb * .2, 0, SKIN_D);
  ell(R * .5, Rb * .92, R * .34, Rb * .2, 0, SKIN_D);

  if (showBack) {
    ctx.fillStyle = 'rgba(18,38,20,.42)';
    ctx.beginPath(); ctx.ellipse(0, Rb * .12, R * 1.06, Rb * 1.02, 0, 0, Math.PI * 2); ctx.fill();
    ell(0, Rb * .18, R * .88, Rb * .84, 0, SKIN);
    ell(0, Rb * .12, R * 1.0, Rb * .96, 0, SHELL_D);
    ell(0, Rb * .08, R * .86, Rb * .8, 0, SHELL);
    ctx.strokeStyle = SHELL_D;
    ctx.lineWidth = Math.max(1, R * .1);
    ctx.beginPath(); ctx.arc(0, Rb * .08, R * .5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, Rb * .08, R * .26, 0, Math.PI * 2); ctx.stroke();
    ell(0, -Rb * .14, R * .14, Rb * .12, 0, SHELL_L);
    ell(-R * .9, Rb * .26, R * .2, Rb * .28, 0, SKIN_D);
    ell(R * .9, Rb * .26, R * .2, Rb * .28, 0, SKIN_D);
    ell(0, hy, R * .72, Rb * .68, 0, CLOAK);
    ell(0, hy - Rb * .12, R * .58, Rb * .5, 0, CLOAK_L);
    ell(0, Rb * .98, R * .18, Rb * .14, 0, SKIN);
  } else {
    // Dark silhouette edge so Pip stays readable against bright grass.
    ctx.fillStyle = 'rgba(18,38,20,.42)';
    ctx.beginPath(); ctx.ellipse(0, Rb * .2, R * .97, Rb * .95, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, hy, R * .93, Rb * .89, 0, 0, Math.PI * 2); ctx.fill();
    if (side) {
      ell(-dirx * R * .68, Rb * .14, R * .42, Rb * .8, 0, SHELL);
      ell(-dirx * R * .76, Rb * .14, R * .28, Rb * .6, 0, SHELL_D);
    }
    ell(0, Rb * .2, R * .9, Rb * .88, 0, SKIN);
    ell(-R * .14, Rb * .04, R * .7, Rb * .62, 0, SKIN_L);
    const bx = side ? dirx * R * .36 : 0;
    ell(bx, Rb * .4, R * .5, Rb * .54, 0, BELLY);
    ell(bx, Rb * .32, R * .4, Rb * .4, 0, BELLY_L);
    ell(-R * .9, Rb * .24, R * .22, Rb * .3, 0, SKIN_D);
    ell(R * .9, Rb * .24, R * .22, Rb * .3, 0, SKIN_D);
    ell(0, hy, R * .86, Rb * .82, 0, CLOAK);
    ell(0, hy - Rb * .16, R * .72, Rb * .6, 0, CLOAK_L);
    ell(0, hy + Rb * .14, R * .66, Rb * .64, 0, SKIN);
    ell(-R * .12, hy + Rb * .04, R * .5, Rb * .44, 0, SKIN_L);
    ell(-R * .42, hy + Rb * .1, R * .1, Rb * .09, 0, SPOT);
    ell(R * .44, hy - Rb * .16, R * .09, Rb * .08, 0, SPOT);

    // Warm rim light along the brow of the hood.
    ctx.strokeStyle = 'rgba(255,248,220,.24)';
    ctx.lineWidth = Math.max(1, R * .05);
    ctx.beginPath(); ctx.arc(-R * .04, hy + Rb * .04, R * .72, Math.PI * 1.04, Math.PI * 1.7); ctx.stroke();

    const brow = hy + Rb * .16;
    const eyeR = R * .2;
    const drawEye = (x) => {
      ell(x, brow, eyeR, eyeR * 1.12, 0, EYE);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x - eyeR * .38, brow - eyeR * .4, eyeR * .34, 0, Math.PI * 2); ctx.fill();
    };
    if (side) drawEye(dirx * R * .22);
    else { drawEye(-R * .28); drawEye(R * .28); }

    const mx = side ? dirx * R * .3 : 0;
    ctx.strokeStyle = SKIN_D;
    ctx.lineWidth = Math.max(1, R * .1);
    ctx.beginPath();
    ctx.arc(mx, hy + Rb * .46, R * .16, .2, Math.PI - .2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(224,110,120,.4)';
    ctx.beginPath(); ctx.arc(-R * .5, brow + Rb * .28, R * .13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(R * .5, brow + Rb * .28, R * .13, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function draw() {
  if (!W || !H) return;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = biomeAt(furthest || 0).bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  if (shake) shake.apply(ctx, dpr);

  const startRow = Math.floor(cameraY) - 2;
  const endRow = Math.ceil(cameraY) + VISIBLE_ROWS + 3;
  for (let r = startRow; r <= endRow; r++) {
    drawRow(getRow(r));
  }

  drawMotes();

  if (running) drawGhost();
  if (running) drawGhostDelta();
  if (player.alive) drawEcho();
  if (player.alive) {
    if (!reduceMotion && hopAnim > 0) {
      var ht = Math.sin(hopAnim / .15 * Math.PI);
      var sx = 1 - ht * .12, sy = 1 + ht * .12;
      var ppx = player.x || player.targetX, ppy = (player.y || player.targetY) + cellH;
      ctx.save(); ctx.translate(ppx, ppy); ctx.scale(sx, sy); ctx.translate(-ppx, -ppy);
    }
    if (pixelSkinOn && pixelSkin && pixelSkin.complete && pixelSkin.naturalWidth) drawPixelSkin();
    else if (selectedChar === 'pip') drawPlayer();
    else if (selectedChar === 'echo') drawPlayerEcho();
    else if (selectedChar === 'stardust') drawPlayerStardust();
    else if (selectedChar === 'lumo') drawPlayerLumo();
    else drawPlayer();
    if (!reduceMotion && hopAnim > 0) ctx.restore();
  }

  if (shield && player.alive) {
    const sx = player.x || player.targetX, sy = (player.y || player.targetY) + cellH / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(134,239,172,.9)';
    ctx.lineWidth = Math.max(2, cellW * .05);
    ctx.beginPath(); ctx.arc(sx, sy, cellW * .42, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  popups.forEach(p => {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.font = '900 ' + (p.size || 20) + 'px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y);
  });
  ctx.globalAlpha = 1;
  ctx.restore();

  const tint = biomeAt(furthest || 0).tint;
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); }

  // Screen-space key light from the top-left; the lower edge falls into shade.
  const lightK = W + 'x' + H;
  if (lightKey !== lightK) {
    lightKey = lightK;
    lightGrad = ctx.createLinearGradient(0, 0, W * .9, H);
    lightGrad.addColorStop(0, 'rgba(255,255,255,.05)');
    lightGrad.addColorStop(.5, 'rgba(255,255,255,0)');
    lightGrad.addColorStop(1, 'rgba(0,0,0,.10)');
  }
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, 0, W, H);

  const nightBiome = biomeAt(furthest || 0).name === 'Night';
  const key = W + 'x' + H + ':' + (nightBiome ? 'night' : 'day');
  if (vigKey !== key) {
    vigKey = key;
    const inner = Math.min(W, H) * (nightBiome ? .2 : .35);
    vignette = ctx.createRadialGradient(W / 2, H / 2, inner, W / 2, H / 2, Math.max(W, H) * .72);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, nightBiome ? 'rgba(0,0,0,.58)' : 'rgba(0,0,0,.38)');
  }
  if (vignette) { ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H); }

  if (idleTimer > 4 && running && !dead) {
    const danger = Math.min(1, (idleTimer - 4) / 5);
    const pulse = reduceMotion ? 1 : .55 + .45 * Math.sin(performance.now() * .009 * (1 + danger * 2));
    const vig2 = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .22, W / 2, H / 2, Math.max(W, H) * .65);
    vig2.addColorStop(0, 'rgba(239,68,68,0)');
    vig2.addColorStop(1, 'rgba(239,68,68,' + (danger * .38 * pulse).toFixed(3) + ')');
    ctx.fillStyle = vig2;
    ctx.fillRect(0, 0, W, H);
  }
  if (idleTimer > 6 && running && !dead) {
    ctx.fillStyle = 'rgba(239,68,68,.85)';
    ctx.font = '900 ' + Math.round(cellH * .5) + 'px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOP!', W / 2, H * .15);
  }

  ctx.textAlign = 'center';
  if (combo > 1) {
    ctx.fillStyle = 'rgba(253,224,71,.95)';
    ctx.font = '900 ' + Math.round(cellH * .34) + 'px system-ui,sans-serif';
    ctx.fillText('COMBO x' + combo, W / 2, H * .07);
  }
  const statusIcons = [];
  if (shield) statusIcons.push('🍃 SHIELD');
  if (magnetT > 0) statusIcons.push('MAGNET ' + Math.ceil(magnetT) + 's');
  if (slowT > 0) statusIcons.push('SLOW ' + Math.ceil(slowT) + 's');
  if (doubleT > 0) statusIcons.push('2X COINS ' + Math.ceil(doubleT) + 's');
  if (statusIcons.length) {
    ctx.fillStyle = 'rgba(167,243,208,.95)';
    ctx.font = '800 ' + Math.round(cellH * .24) + 'px system-ui,sans-serif';
    ctx.fillText(statusIcons.join('    '), W / 2, H * .12);
  }

  if (shake) shake.decay();
}

function pauseStoryRun() {
  if (!storyRun || !storyRun.running) return;
  storyRun.stop();
}
function resumeStoryRun() {
  if (!storyRun || storyRun.finished || storyRun.running) return;
  storyRun.running = true;
  storyRun._last = 0;
  try { storyRun._loop(performance.now()); } catch (e) { /* story HUD only */ }
}
function pauseGame() {
  if (!running || dead || paused) return;
  paused = true;
  running = false;
  pauseStoryRun();
  $('pauseScreen').classList.remove('hidden');
  const btn = $('pauseBtn');
  if (btn) btn.setAttribute('aria-pressed', 'true');
  const resume = $('resumeBtn');
  setTimeout(() => { try { resume && resume.focus(); } catch (e) {} }, 40);
  announce('Game paused. Press Escape or P to keep hopping.');
}
function resumeGame() {
  if (!paused || dead) return;
  paused = false;
  running = true;
  $('pauseScreen').classList.add('hidden');
  const btn = $('pauseBtn');
  if (btn) btn.setAttribute('aria-pressed', 'false');
  resumeStoryRun();
  last = performance.now();
  announce('Game resumed.');
}
function togglePause() {
  const pauseOpen = $('pauseScreen') && !$('pauseScreen').classList.contains('hidden');
  if (pauseOpen) resumeGame(); else pauseGame();
}

function loop(now) {
  if (document.hidden) {
    // Background tabs should not keep simulating traffic and killing the run.
    if (running && !paused && !dead) pauseGame();
    last = now;
    requestAnimationFrame(loop);
    return;
  }
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  if (fitDirty) { fitDirty = false; fit(); }
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function vibrate(ms) { try { navigator.vibrate?.(ms); } catch(e) {} }

let swStartX = 0, swStartY = 0, swActive = false;
C.addEventListener('pointerdown', e => {
  if (!running && !dead && !paused) { startGame(); return; }
  swStartX = e.clientX;
  swStartY = e.clientY;
  swActive = true;
});
C.addEventListener('pointerup', e => {
  if (!running || !swActive) return;
  swActive = false;
  const dx = e.clientX - swStartX;
  const dy = e.clientY - swStartY;
  const adx = Math.abs(dx), ady = Math.abs(dy);
  if (adx < 24 && ady < 24) { hop(0, 1); return; }
  // require clear 1.5:1 dominance; ignore true diagonals
  if (adx > ady * 1.5) hop(dx > 0 ? 1 : -1, 0);
  else if (ady > adx * 1.5) hop(0, dy < 0 ? 1 : -1);
  // ambiguous diagonal - do nothing, wait for next swipe
});
C.addEventListener('pointercancel', () => { swActive = false; });

document.addEventListener('keydown', e => {
  const helpOpen = $('howToPlay') && !$('howToPlay').classList.contains('hidden');
  const pauseOpen = $('pauseScreen') && !$('pauseScreen').classList.contains('hidden');
  if (e.code === 'Escape') {
    e.preventDefault();
    if (helpOpen) hideHowToPlay();
    else if (pauseOpen) resumeGame();
    else if (running && !dead) pauseGame();
    return;
  }
  if (helpOpen || pauseOpen) return;
  if (e.code === 'KeyP') {
    e.preventDefault();
    if (running && !dead) pauseGame();
    else if (paused) resumeGame();
    return;
  }
  if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (!running && !dead) startGame(); else hop(0, 1); }
  if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); hop(0, -1); }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); hop(-1, 0); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); hop(1, 0); }
  if (e.code === 'Space') { e.preventDefault(); if (paused) resumeGame(); else if (!running && !dead) startGame(); else hop(0, 1); }
});

let helpPausedRun = false;
function showHowToPlay() {
  helpPausedRun = false;
  if (running && !dead) {
    helpPausedRun = true;
    pauseGame();
    $('pauseScreen').classList.add('hidden');
  }
  $('startScreen').classList.add('hidden');
  $('howToPlay').classList.remove('hidden');
  const btn = $('gotItBtn');
  setTimeout(() => { try { btn && btn.focus(); } catch (e) {} }, 40);
}
function hideHowToPlay() {
  $('howToPlay').classList.add('hidden');
  try { localStorage.setItem('jvds_cc_seen_howto', '1'); } catch(e) { storageOk = false; }
  if (helpPausedRun) {
    helpPausedRun = false;
    resumeGame();
  } else {
    $('startScreen').classList.remove('hidden');
  }
  const link = $('htpLink');
  setTimeout(() => { try { link && link.focus(); } catch (e) {} }, 30);
}
$('gotItBtn').onclick = hideHowToPlay;
const htpLinkEl = $('htpLink');
if (htpLinkEl) htpLinkEl.onclick = showHowToPlay;
$('helpBtn').onclick = showHowToPlay;

const pauseBtnEl = $('pauseBtn');
if (pauseBtnEl) pauseBtnEl.onclick = togglePause;
const resumeBtnEl = $('resumeBtn');
if (resumeBtnEl) resumeBtnEl.onclick = resumeGame;
const restartBtnEl = $('restartBtn');
if (restartBtnEl) restartBtnEl.onclick = () => { $('pauseScreen').classList.add('hidden'); paused = false; const pb = $('pauseBtn'); if (pb) pb.setAttribute('aria-pressed', 'false'); startGame(); };
const pauseCrewEl = $('pauseCrewBtn');
if (pauseCrewEl) pauseCrewEl.onclick = () => { resumeGame(); returnToCrewSelect(); };

document.addEventListener('visibilitychange', () => {
  if (document.hidden && running && !dead && !paused) pauseGame();
});

$('playBtn').onclick = startGame;
$('againBtn').onclick = startGame;
const saveBtnEl = $('saveBtn'), giveUpBtnEl = $('giveUpBtn');
if (saveBtnEl) saveBtnEl.onclick = revive;
if (giveUpBtnEl) giveUpBtnEl.onclick = surrender;
const endShareEl = $('endShareBtn'), endCrewEl = $('endCrewBtn');
if (endShareEl) endShareEl.onclick = shareRunCard;
if (endCrewEl) endCrewEl.onclick = returnToCrewSelect;
function bindDpad(id, dx, dy) {
  const btn = $(id);
  if (!btn) return;
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    btn.classList.add('pressed');
    hop(dx, dy);
    vibrate(8);
  });
  btn.addEventListener('pointerup', () => btn.classList.remove('pressed'));
  btn.addEventListener('pointercancel', () => btn.classList.remove('pressed'));
  btn.addEventListener('pointerleave', () => btn.classList.remove('pressed'));
}
bindDpad('dUp', 0, 1);
bindDpad('dDown', 0, -1);
bindDpad('dLeft', -1, 0);
bindDpad('dRight', 1, 0);
function applySoundSetting() {
  const on = localStorage.getItem('soundEnabled') !== 'false';
  if (audio) audio.setMasterVolume(on ? .5 : 0);
  const btn = $('soundBtn');
  if (!btn) return;
  btn.textContent = on ? '🔊' : '🔇';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', on ? 'Mute sound' : 'Turn sound on');
}
$('soundBtn').onclick = function() {
  const on = localStorage.getItem('soundEnabled') !== 'false';
  localStorage.setItem('soundEnabled', on ? 'false' : 'true');
  applySoundSetting();
};
applySoundSetting();

// Detect storage early so the start screen can tell the truth when saving is
// blocked by a locked-down school browser.
try {
  localStorage.setItem('__cc_probe', '1');
  localStorage.removeItem('__cc_probe');
} catch (e) { storageOk = false; }

reset();
fit();
$('bestHud').textContent = best;
requestAnimationFrame(loop);
buildCrewSelect();
initPixelSkin();
buildModeSelect();
updateDailyHint();
updateRecordUI();
})();
