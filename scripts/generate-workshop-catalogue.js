#!/usr/bin/env node
/*
 * scripts/generate-workshop-catalogue.js (A799, A1340)
 *
 * Renders the data-driven blocks of pages/workshop.html from
 * content/workshops.json so every workshop is linked from the hub:
 *   1. Browse by engine  (BROWSE:START / BROWSE:END)
 *   2. Complete catalogue (CATALOGUE:START / CATALOGUE:END)
 * Cards carry data-engine / data-difficulty / data-age for the hub filters.
 * Run: node scripts/generate-workshop-catalogue.js
 * Check only (CI): node scripts/generate-workshop-catalogue.js --check
 */
const fs = require('fs');
const path = require('path');
const { collapsedSeries } = require('./lib/workshop-series');
const { qualityFor } = require('./lib/workshop-quality');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'content', 'workshops.json');
const OUTCOMES = path.join(ROOT, 'content', 'workshop-outcomes.json');
const COURSES = path.join(ROOT, 'content', 'courses.json');
const ENGINE_HUBS = path.join(ROOT, 'content', 'engine-hubs.json');
const NEEDS = path.join(ROOT, 'content', 'workshop-needs.json');
const MULTI_COURSES = path.join(ROOT, 'content', 'multi-engine-courses.json');
const CANVAS_ENGINE = path.join(ROOT, 'workshop-canvas-engine.js');
const HUB = path.join(ROOT, 'pages', 'workshop.html');
const CARDS = path.join(ROOT, 'assets', 'js', 'workshop-catalogue-cards.js');
const CARDS_SRC = '/assets/js/workshop-catalogue-cards.js';
const START = '<!-- CATALOGUE:START -->';
const END = '<!-- CATALOGUE:END -->';
const BROWSE_START = '<!-- BROWSE:START -->';
const BROWSE_END = '<!-- BROWSE:END -->';

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');


const ENGINE_META = {
  'Scratch': { emoji: '🐱', color: '#FF7700' },
  'Roblox': { emoji: '🟦', color: '#00A2FF' },
  'Minecraft': { emoji: '⛏️', color: '#62b847' },
  'Godot': { emoji: '🤖', color: '#478cbf' },
  'Unity': { emoji: '🎲', color: '#5bc0f8' },
  'Unreal': { emoji: '🔵', color: '#313131' },
  'JavaScript': { emoji: '⚡', color: '#f7df1e' },
  'Python': { emoji: '🐍', color: '#3776ab' },
  'C++': { emoji: '🔧', color: '#00599c' },
  'GML/GameMaker': { emoji: '🕹️', color: '#a1c42a' },
  'GDevelop': { emoji: '🎯', color: '#00bfa5' },
  'PICO-8': { emoji: '🎮', color: '#ff004d' },
  'Blender': { emoji: '🎨', color: '#e8833a' },
  'TinkerCAD': { emoji: '🖨️', color: '#f2637a' },
  'Stardew Valley': { emoji: '🌾', color: '#8bc34a' },
  'Terraria': { emoji: '🌳', color: '#7cb342' },
  'General': { emoji: '🧭', color: '#70A3A7' }
};

// Stock covers that are not workshop-specific. Cards using these get a
// designed engine tile instead of repeating the same generic poster.
const GENERIC_COVERS = new Set(['/og/learn.webp', '/og/learn.png', '/the-workshop.webp']);

// A3279: engines with a Code Snippet Generator pack (lang key in the hash).
const CODE_LANG = {
  'Roblox': 'luau',
  'Godot': 'gdscript',
  'Minecraft': 'minecraft',
  'Terraria': 'terraria',
  'Stardew Valley': 'stardew',
  'Blender': 'blender',
  'Python': 'py',
  'Unreal': 'unreal',
  'C++': 'cpp',
  'Unity': 'csharp',
  'Scratch': 'scratch',
  'Java': 'java',
  'JavaScript': 'js',
  'PICO-8': 'pico8',
  'Defold': 'defold',
  'GDevelop': 'gdevelop',
  'GML/GameMaker': 'gml'
};

function loadOutcomes() {
  try {
    const list = JSON.parse(fs.readFileSync(OUTCOMES, 'utf8'));
    return new Map(list.map((o) => [o.id, o]));
  } catch {
    return new Map();
  }
}

// A2529: where does this workshop sit in its series? Built from
// content/courses.json, which is generated from each page's own WS-NEXT block.
function loadCourses() {
  const map = new Map();
  try {
    const data = JSON.parse(fs.readFileSync(COURSES, 'utf8'));
    for (const course of data.courses || []) {
      const steps = course.steps || [];
      steps.forEach((step, i) => {
        if (!step || !step.slug || map.has(step.slug)) return;
        map.set(step.slug, {
          name: course.name,
          index: i + 1,
          total: steps.length,
          firstTitle: (steps[0] && steps[0].title) || course.name
        });
      });
    }
  } catch { /* catalogue still renders without courses */ }
  return map;
}

// A2793: what does a learner need before they can start?
// - browser: runs in the browser with nothing to install
// - install: needs a free desktop engine or tool installed first
// - account: runs in the browser but needs a login (a barrier on school PCs)
// Browser studios (ids ending -studio) are always browser.
// content/workshops.json can override any entry with an explicit "needs" field.
const BROWSER_ENGINES = new Set(['Scratch', 'JavaScript', 'General', 'TinkerCAD']);
function needsFor(entry, isStudio) {
  // Browser studios and in-page build canvases always run in the browser.
  if (isStudio || /-(?:mod-)?studio$/.test((entry && entry.id) || '')) return 'browser';
  if (/-canvas$/.test((entry && entry.id) || '')) return 'browser';
  const explicit = entry && entry.needs;
  if (explicit === 'browser' || explicit === 'install' || explicit === 'account') return explicit;
  if (BROWSER_ENGINES.has(entry && entry.engine)) return 'browser';
  return 'install';
}

const LEVEL_LABEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

// Jargon-free goals for the "What do you want to make?" chips. A card can
// belong to more than one goal (space separated in data-goal).
function goalsFor(e) {
  const t = String(e.title || '').toLowerCase();
  const tags = e.tags || [];
  const out = [];
  if (/my first/i.test(e.title || '') || tags.includes('series')) out.push('first');
  if (tags.includes('platformer') || /platformer|jump/.test(t)) out.push('platformer');
  if (tags.includes('racing') || /racing|race|kart|rally|traffic/.test(t)) out.push('racing');
  if (tags.includes('3d') || e.engine === 'Blender' || /3d|blender|voxel/.test(t)) out.push('3d');
  if (tags.includes('puzzle') || /puzzle|match.?3|memory/.test(t)) out.push('puzzle');
  if (tags.includes('shooter') || /shooter|space|invader/.test(t)) out.push('shooter');
  if (tags.includes('rpg') || tags.includes('narrative') || /adventure|rpg|quest|dungeon|point.?and.?click/.test(t)) out.push('adventure');
  if (['Minecraft', 'Roblox', 'Stardew Valley', 'Terraria'].includes(e.engine) || /mod|datapack|plugin/.test(t)) out.push('mod');
  // A3929: only shown while real cards match these tags/words.
  if (tags.includes('cozy-sim') || tags.includes('tycoon') || tags.includes('simulator')) out.push('cozy-sim');
  if (tags.includes('sandbox') || /sandbox|creator brief/.test(t)) out.push('sandbox');
  return out.join(' ');
}

// A1979: the parent check. One plain line per card so a grown-up can decide
// before the learner starts: reading, typing, grown-up help and software.
const APP_TEXT = {
  'Godot': 'Free Godot 4',
  'Unity': 'Free Unity',
  'Unreal': 'Free Unreal Engine',
  'Blender': 'Free Blender',
  'Minecraft': 'Minecraft Java Edition (paid), plus free mod tools',
  'MUGEN': 'Free MUGEN',
  'Stardew Valley': 'Stardew Valley (paid game), plus free SMAPI',
  'Terraria': 'Terraria (paid game), plus free tModLoader',
  'OpenRCT2': 'Free OpenRCT2, plus paid RollerCoaster Tycoon 2 files',
  'PICO-8': 'PICO-8 (paid once)',
  'Python': 'Free Python',
  'C++': 'A free C++ compiler',
  'Java': 'Free Java',
  'GML/GameMaker': 'Free GameMaker',
  'Defold': 'Free Defold',
  'GDevelop': 'Free GDevelop',
  'Roblox': 'Free Roblox Studio'
};
const CODE_ENGINES = new Set(['Godot', 'JavaScript', 'Python', 'C++', 'Java', 'GML/GameMaker', 'PICO-8', 'Unity', 'Unreal']);
const DRAG_ENGINES = new Set(['Scratch', 'TinkerCAD']);

// Some courses are filed under "General" but still need a desktop engine. Read
// the engine from the title/description so the parent check names the real app
// instead of showing "Free General".
const ENGINE_HINTS = [
  ['Godot', /\bgodot\b/i],
  ['Blender', /\bblender\b/i],
  ['Unity', /\bunity\b/i],
  ['Unreal', /\bunreal\b/i],
  ['MUGEN', /\bmugen\b/i],
  ['GML/GameMaker', /\bgame\s?maker\b|\bgml\b/i],
  ['Roblox', /\broblox\b/i],
  ['Minecraft', /\bminecraft\b|\bfabric\b|\bforge\b/i],
  ['PICO-8', /\bpico-?8\b/i],
  ['Python', /\bpython\b|\bpygame\b/i],
  ['C++', /\bc\+\+\b|\bsfml\b/i],
  ['Java', /\bjava\b/],
  ['Defold', /\bdefold\b/i],
  ['GDevelop', /\bgdevelop\b/i],
  ['TinkerCAD', /\btinkercad\b/i]
];
function taughtEngine(e) {
  if (e.engine && e.engine !== 'General') return e.engine;
  const hay = [e.title, e.desc, (e.tags || []).join(' ')].join(' ');
  for (const [engine, pattern] of ENGINE_HINTS) {
    if (pattern.test(hay)) return engine;
  }
  return 'General';
}

function fitFor(e, needs) {
  return qualityFor(e, needs);
}

function platformBadge(e, needs) {
  const q = qualityFor(e, needs);
  return '          <span class="course-platform-badge course-platform-badge--' + esc(q.platformKey) + '" data-platform="' + esc(q.platformBadge) + '">' + esc(q.platformBadge) + '</span>\n';
}

function fitRow(e, needs) {
  const f = fitFor(e, needs);
  const item = (label, value) => '          <span class="course-fit-item"><b>' + label + '</b> ' + esc(value) + '</span>\n';
  return '        <div class="course-fit" data-reading="' + esc(f.reading) + '" data-typing="' + esc(f.typing) + '" data-adult="' + esc(f.adult) + '" data-software="' + esc(f.software) + '" data-platform="' + esc(f.platformBadge) + '" aria-label="Parent evaluation badges">\n'
    + item('Reading Demand', f.readingDemand)
    + item('Typing Requirements', f.typingRequirements)
    + item('Recommended Adult Support', f.adultSupport)
    + item('Hardware/Platform Profile', f.hardwareProfile)
    + '        </div>\n';
}

function stagesRow(e, needs) {
  const q = qualityFor(e, needs);
  const chips = q.stages.map((s) => '<span class="course-stage" data-stage="' + esc(s.key) + '">' + esc(s.label) + ' (' + esc(s.character) + ')</span>').join('');
  return '        <div class="course-stages" aria-label="Five character stages"><span class="course-stages-label">Character stages</span> ' + chips + '</div>\n';
}const NEEDS_LABEL = {
  browser: { text: 'Runs in browser', title: 'No install. Opens in a normal browser.' },
  install: { text: 'Needs install', title: 'Needs a free app on a desktop or laptop.' },
  account: { text: 'Needs login', title: 'Opens in a browser, but you sign in first.' }
};

// A2529: one honest duration per card so a learner can pick something that fits
// this lesson. Derived from step count (about five minutes a step) unless a
// workshop sets its own `minutes`.
function minutesFor(e) {
  const explicit = parseInt(e.minutes, 10);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const steps = parseInt(e.steps, 10);
  const base = Number.isFinite(steps) && steps > 0 ? steps * 5 : 20;
  return Math.max(10, Math.min(90, base));
}

function metaRow(e, isStudio, series) {
  const needs = needsFor(e, isStudio);
  const need = NEEDS_LABEL[needs] || NEEDS_LABEL.install;
  const level = LEVEL_LABEL[String(e.difficulty || '').toLowerCase()] || 'Beginner';
  const mins = minutesFor(e);
  const seriesPill = series
    ? '          <span class="course-pill course-pill--series" title="A series of ' + series.total + ' workshops">' + series.total + '-part series</span>\n'
    : '';
  const legacyPill = e.legacyDuplicateOf
    ? '          <span class="course-pill course-pill--legacy" title="This project now has a multi-engine course. This page stays online.">Legacy copy</span>\n'
    : '';
  return '        <div class="course-meta">\n'
    + platformBadge(e, needs)
    + '          <span class="course-pill course-pill--time" title="About ' + mins + ' minutes">~' + mins + ' min</span>\n'
    + '          <span class="course-pill course-pill--level course-pill--' + esc(String(e.difficulty || 'beginner').toLowerCase()) + '" title="' + esc(level) + ' level">' + esc(level) + '</span>\n'
    + '          <span class="course-pill course-pill--needs course-pill--' + esc(needs) + '" title="' + esc(need.title) + '">' + esc(need.text) + '</span>\n'
    + seriesPill
    + legacyPill
    + '        </div>\n';
}

function prereqRow(e, courses) {
  const course = courses.get(e.id);
  if (!course || course.total < 2) return '';
  const where = course.index > 1
    ? 'Step ' + course.index + ' of ' + course.total + ' in <strong>' + esc(course.name) + '</strong> · starts with ' + esc(course.firstTitle)
    : 'Step 1 of ' + course.total + ' in <strong>' + esc(course.name) + '</strong>';
  return '        <div class="course-prereq">' + where + '</div>\n';
}

function card(e, outcomes, courses, buildAlong, series) {
  const href = '../' + String(e.url).replace(/^\//, '');
  const isStudio = /-(?:mod-)?studio$/.test(e.id || '');
  const badge = (buildAlong ? 'Build-along · ' : '') + (isStudio ? '🛠 Browser studio · ' : '') + [e.engine, 'Ages ' + e.ageRange].filter(Boolean).join(' · ');
  const desc = e.desc || ('Interactive build-along for ' + e.title + '.');
  const outcome = outcomes.get(e.id);
  const outcomeLine = outcome
    ? '        <div class="course-outcome"><strong>Finish with</strong> ' + esc(outcome.finish) + '. <strong>Extend it by</strong> ' + esc(outcome.extend) + '.</div>\n'
    : '';
  const meta = ENGINE_META[e.engine] || { emoji: '🧭', color: '#70A3A7' };
  const epMatch = String(e.title || '').match(/\b(?:episode|ep|part)\s*(\d+)\b/i);
  const epChip = epMatch
    ? '        <span class="ct-ep" aria-hidden="true">EP ' + epMatch[1] + '</span>\n'
    : '';
  const hasArt = e.cover && !GENERIC_COVERS.has(e.cover);
  const thumb = hasArt
    ? '      <div class="course-thumb">\n'
      + '        <img src="' + esc(e.cover) + '" alt="" width="320" height="180" loading="lazy" decoding="async">\n'
      + '        <span class="ct-badge" aria-hidden="true"><span class="ct-badge-emoji">' + meta.emoji + '</span>' + esc(e.engine || 'Make') + '</span>\n'
      + epChip
      + '      </div>\n'
    : '      <div class="course-thumb course-thumb--tile" aria-hidden="true">\n'
      + '        <span class="ct-glyph">' + meta.emoji + '</span>\n'
      + '        <span class="ct-label">' + esc(e.engine || 'Make') + '</span>\n'
      + epChip
      + '      </div>\n';
  return '    <a href="' + esc(href) + '" class="course-card"'
    + ' data-engine="' + esc(e.engine) + '"'
    + ' data-difficulty="' + esc(e.difficulty) + '"'
    + ' data-age="' + esc(e.ageRange) + '"'
    + ' data-goal="' + esc(goalsFor(e)) + '"'
    + ' data-needs="' + needsFor(e, isStudio) + '"'
    + ' data-platform="' + esc(qualityFor(e, needsFor(e, isStudio)).platformKey) + '"'
    + ' data-minutes="' + minutesFor(e) + '"'
    + (isStudio ? ' data-studio="true"' : '')
    + ' data-cat="tutorial"'
    + (buildAlong ? ' data-buildalong="true"' : '')
    + (e.legacyDuplicateOf ? ' data-legacy="true" data-legacy-course="' + esc(e.legacyDuplicateOf) + '"' : '')
    + '>\n'
    + thumb
    + '      <div class="course-body">\n'
    + '        <div class="course-tag">' + esc(badge) + '</div>\n'
    + '        <div class="course-title">' + esc(e.title) + '</div>\n'
    + '        <div class="course-desc">' + esc(desc) + '</div>\n'
    + (series ? '        <div class="course-series">A <strong>' + series.total + '-part series</strong>. Open it to see every episode.</div>\n' : '')
    + metaRow(e, isStudio, series)
    + fitRow(e, needsFor(e, isStudio))
    + stagesRow(e, needsFor(e, isStudio))
    + prereqRow(e, courses)
    + outcomeLine
    + '      </div>\n'
    + '    </a>';
}

function loadMultiCourses() {
  try {
    return JSON.parse(fs.readFileSync(MULTI_COURSES, 'utf8')).courses || [];
  } catch { return []; }
}

function multiCourseStrip() {
  const list = loadMultiCourses();
  if (!list.length) return '';
  const cards = list.map((c) => '      <a class="ws-multi-course" href="../workshops/' + esc(c.id) + '.html">\n'
    + '        <span class="ws-multi-emoji" aria-hidden="true">' + esc(c.emoji || '') + '</span>\n'
    + '        <span class="ws-multi-body">\n'
    + '          <span class="ws-multi-kicker">Build ' + esc(c.name) + ' in any engine</span>\n'
    + '          <span class="ws-multi-title">' + esc(c.title) + '</span>\n'
    + '          <span class="ws-multi-meta">' + c.engines.length + ' engines &middot; one course, pick a tab</span>\n'
    + '        </span>\n'
    + '        <span class="ws-multi-go" aria-hidden="true">&rarr;</span>\n'
    + '      </a>').join('\n');
  return '  <div class="ws-multi-courses" id="multi-engine-courses">\n'
    + '    <div class="ws-multi-head">\n'
    + '      <span class="ws-multi-head-kicker">Start here</span>\n'
    + '      <h2>One game, any engine</h2>\n'
    + '      <p>Pong, Snake, Breakout and Platformer used to be repeated once per engine. Now each one is a single course with an engine tab.</p>\n'
    + '    </div>\n'
    + '    <div class="ws-multi-grid">\n'
    + cards + '\n'
    + '    </div>\n'
    + '  </div>\n';
}

function cardsHtml(entries, outcomes, courses, seriesByHub) {
  return entries.map((e) => card(e, outcomes, courses, false, seriesByHub && seriesByHub.get(e.id))).join('\n');
}

function section(entries) {
  return '<section class="courses-section" id="catalogue" data-format="courses">\n'
    + '  <div class="ws-section-head reveal">\n'
    + '    <span class="ws-section-icon">✦</span>\n'
    + '    <div>\n'
    + '      <h2 class="ws-section-label">All workshops</h2>\n'
    + '      <div class="ws-section-sub">Every workshop in one place. Long series are grouped into one card. Use the finder above to narrow it down by tool, level or age.</div>\n'
    + '    </div>\n'
    + '    <span class="ws-section-count">' + entries.length + ' Workshops</span>\n'
    + '  </div>\n'
    + '  <div class="ws-fit-legend" role="note">\n'
    + '    <p><strong>For grown-ups:</strong> every card shows the four parent evaluation badges (Reading Demand, Typing Requirements, Recommended Adult Support, Hardware/Platform Profile), the Chromebook-Friendly or Desktop Install Required badge and the five character stages. Ages are guidance, not a rule. A workshop that needs an install also shows the browser build when one exists, and every card links to the next step in its course.</p>\n'
    + '  </div>\n'
    + multiCourseStrip()
    + '  <div class="courses-grid" id="catalogueGrid"></div>\n'
    + '  <script src="' + CARDS_SRC + '"></script>\n'
    + '</section>';
}

function cardsScript(cards) {
  if (cards.includes('`') || cards.includes('${') || cards.includes('\\')) {
    throw new Error('catalogue card markup has a template-literal character');
  }
  return "(function(){var grid=document.getElementById('catalogueGrid');if(grid)grid.innerHTML=String.raw`" + cards + "`;})();\n";
}

function loadCanvasTwins(entries) {
  const ids = new Set(entries.map((e) => e.id));
  const guideMap = {};
  try {
    const src = fs.readFileSync(CANVAS_ENGINE, 'utf8');
    const m = src.match(/CANVAS_GUIDE_MAP\s*=\s*\{([\s\S]*?)\}/);
    for (const mm of (m ? m[1] : '').matchAll(/"([^"]+)"\s*:\s*"([^"]+)"/g)) {
      guideMap[mm[1]] = mm[2];
    }
  } catch { /* no map, treat every canvas as its own card */ }
  const twins = new Set();
  for (const e of entries) {
    if (!/-canvas$/.test(e.id)) continue;
    const file = String(e.url).split('/').pop();
    const guide = guideMap[file];
    if (guide && ids.has(guide.replace(/\.html$/, ''))) twins.add(e.id);
  }
  return twins;
}

// Canvases are not a separate catalogue item: each in-page build canvas is the
// browser version of a guide workshop. Attach it to the guide as an alternative
// so the guide card's grown-up "Software" line reads "... or the browser build"
// and both stay in the one catalogue grid.
function attachCanvasAlternatives(entries) {
  let src = '';
  try { src = fs.readFileSync(CANVAS_ENGINE, 'utf8'); } catch { return; }
  const m = src.match(/CANVAS_GUIDE_MAP\s*=\s*\{([\s\S]*?)\}/);
  const map = {};
  for (const mm of (m ? m[1] : '').matchAll(/"([^"]+)"\s*:\s*"([^"]+)"/g)) map[mm[1]] = mm[2];
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const e of entries) {
    if (!/-canvas$/.test(e.id)) continue;
    const guideFile = map[String(e.url).split('/').pop().toLowerCase()];
    if (!guideFile) continue;
    const guide = byId.get(guideFile.replace(/\.html$/, ''));
    if (guide && !guide.alternative) {
      guide.alternative = { title: e.title, url: e.url };
    }
  }
}

function buildAlongSection(entries, outcomes, courses) {
  if (!entries.length) return '';
  return '<details class="ws-buildalong">\n'
    + '  <summary>Build it in the browser: ' + entries.length + ' in-page build-alongs</summary>\n'
    + '  <p class="ws-buildalong-sub">The same projects as the guides above, kept as in-page build canvases for school computers. Every link still works.</p>\n'
    + '  <div class="courses-grid">\n'
    + entries.map((e) => card(e, outcomes, courses, true)).join('\n')
    + '\n  </div>\n'
    + '</details>';
}

function engineHubs() {
  try {
    const cfg = JSON.parse(fs.readFileSync(ENGINE_HUBS, 'utf8'));
    const map = new Map();
    for (const e of cfg.engines || []) map.set(e.engine || e.name, '../workshops/engine-' + e.id + '.html');
    return map;
  } catch {
    return new Map();
  }
}

/* A3927: links the Godot curriculum ladder tracks (three tiers, thirteen
   builds) from the workshop hub navigation so learners can pick a tier. */
function godotLadderNav() {
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'godot-ladder.json'), 'utf8')); }
  catch { return ''; }
  const tiers = (data.tiers || []).map((tier) => {
    const items = (tier.episodes || []).map((ep) =>
      '            <li><a href="/' + esc(ep.page) + '">' + esc(ep.title) + '</a></li>'
    ).join('\n');
    return '        <div class="ws-godot-tier">\n'
      + '          <h4><a href="/workshops/engine-godot.html#' + esc(tier.id) + '">' + esc(tier.name) + ': ' + esc(tier.title) + '</a></h4>\n'
      + '          <ol>\n' + items + '\n          </ol>\n'
      + '        </div>';
  }).join('\n');
  return '    <div class="ws-godot-ladder" id="godot-ladder-tracks">\n'
    + '      <div class="ws-godot-ladder-head">\n'
    + '        <span class="ws-browse-tag">Godot flagship path</span>\n'
    + '        <h3>' + esc(data.title) + '</h3>\n'
    + '        <p>' + esc(data.blurb) + '</p>\n'
    + '      </div>\n'
    + '      <div class="ws-godot-tiers">\n' + tiers + '\n      </div>\n'
    + '      <a class="ws-godot-all" href="/workshops/engine-godot.html#godot-ladder">Open the full Godot ladder</a>\n'
    + '    </div>\n';
}

function browse(entries) {
  const counts = new Map();
  for (const e of entries) counts.set(e.engine, (counts.get(e.engine) || 0) + 1);
  const engines = [...counts.keys()].sort((a, b) => {
    if (a === 'General') return 1;
    if (b === 'General') return -1;
    return counts.get(b) - counts.get(a) || a.localeCompare(b);
  });
  const tiles = engines.map((eng) => {
    const meta = ENGINE_META[eng] || { emoji: '🎮', color: '#70A3A7' };
    const n = counts.get(eng);
    const hub = engineHubs().get(eng);
    const code = CODE_LANG[eng];
    return '      <div class="ws-engine-cell">\n'
      + '        <button type="button" class="ws-engine-tile" data-engine="' + esc(eng) + '"'
      + (hub ? ' data-hub="' + esc(hub) + '"' : '')
      + ' style="--eng-color:' + meta.color + '"'
      + ' aria-label="Open the ' + esc(eng) + ' engine hub">\n'
      + '          <span class="ws-engine-emoji" aria-hidden="true">' + meta.emoji + '</span>\n'
      + '          <span class="ws-engine-name">' + esc(eng) + '</span>\n'
      + '          <span class="ws-engine-count">' + n + (n === 1 ? ' workshop' : ' workshops') + '</span>\n'
      + '        </button>\n'
      + (code ? '        <a class="ws-engine-code" href="/tools/code-snippet-generator.html#lang=' + code + '">Code snippets</a>\n' : '')
      + '      </div>';
  }).join('\n');
  return '<section class="ws-browse" id="browse-engines" aria-labelledby="ws-browse-title">\n'
    + '  <div class="ws-browse-inner">\n'
    + '    <div class="ws-browse-head">\n'
    + '      <img src="/assets/mascots/lumo-badge.webp" alt="Lumo" width="40" height="40" loading="lazy" style="border-radius:50%;margin-bottom:6px">\n'
    + '      <span class="ws-browse-tag">Browse with Lumo</span>\n'
    + '      <h2 id="ws-browse-title">Pick the tool you want to learn</h2>\n'
    + '      <p>Tap a tool to jump straight to its workshops in the catalogue.</p>\n'
    + '    </div>\n'
    + '    <div class="ws-engine-grid">\n'
    + tiles + '\n'
    + '    </div>\n'
    + godotLadderNav()
    + '  </div>\n'
    + '</section>';
}

function splice(html, startMarker, endMarker, want) {
  if (!html.includes(startMarker) || !html.includes(endMarker)) return null;
  const have = html.slice(html.indexOf(startMarker), html.indexOf(endMarker) + endMarker.length);
  return { have, want, html: html.slice(0, html.indexOf(startMarker)) + want + html.slice(html.indexOf(endMarker) + endMarker.length) };
}

function needsManifest(entries) {
  const studios = new Map();
  for (const e of entries) {
    const isStudio = /-(?:mod-)?studio$/.test(e.id || '');
    if (isStudio && !studios.has(e.engine)) studios.set(e.engine, e);
  }
  return entries.map((e) => {
    const isStudio = /-(?:mod-)?studio$/.test(e.id || '');
    const needs = needsFor(e, isStudio);
    const explicitAlt = e.alternative && e.alternative.url ? e.alternative : null;
    const alt = needs === 'install' ? (explicitAlt || studios.get(e.engine)) : null;
    return {
      url: e.url,
      id: e.id,
      engine: e.engine,
      needs,
      alternative: alt ? { title: alt.title, url: alt.url } : null
    };
  });
}

function generate({ checkOnly = false } = {}) {
  const entries = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const outcomes = loadOutcomes();
  const courses = loadCourses();
  let html = fs.readFileSync(HUB, 'utf8');
  let changed = false;

  attachCanvasAlternatives(entries);

  const needsJson = JSON.stringify(needsManifest(entries), null, 2) + '\n';
  let needsChanged = true;
  try {
    needsChanged = fs.readFileSync(NEEDS, 'utf8') !== needsJson;
  } catch {
    needsChanged = true;
  }
  if (needsChanged && !checkOnly) fs.writeFileSync(NEEDS, needsJson);

  // Long world series are grouped into their series hub card, which lists every
  // episode, so the catalogue is not flooded with near-identical cards.
  const { stepIds: collapsedSteps, byHubId: seriesByHub } = collapsedSeries(COURSES);
  const renderEntries = entries.filter((e) => !collapsedSteps.has(e.id));

  const cards = cardsHtml(renderEntries, outcomes, courses, seriesByHub);
  const wantCards = cardsScript(cards);
  let haveCards = '';
  try { haveCards = fs.readFileSync(CARDS, 'utf8'); } catch { haveCards = ''; }
  const cardsChanged = haveCards !== wantCards;
  if (cardsChanged) {
    changed = true;
    if (!checkOnly) fs.writeFileSync(CARDS, wantCards);
  }

  const blocks = [
    [BROWSE_START, BROWSE_END, BROWSE_START + '\n' + browse(entries) + '\n' + BROWSE_END],
    [START, END, START + '\n' + section(renderEntries) + '\n' + END]
  ];

  for (const [s, e, want] of blocks) {
    const res = splice(html, s, e, want);
    if (!res) throw new Error('markers missing in pages/workshop.html: ' + s);
    if (res.have !== want) {
      changed = true;
      if (!checkOnly) html = res.html;
    }
  }

  if (changed && !checkOnly) fs.writeFileSync(HUB, html);
  return { changed: changed || needsChanged, count: entries.length };
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const { changed, count } = generate({ checkOnly });
  if (checkOnly) {
    if (changed) {
      console.log('  [FAIL] catalogue/browse/needs drift: regenerate with node scripts/generate-workshop-catalogue.js');
      process.exit(1);
    }
    console.log('  [PASS] catalogue + browse + needs in sync (' + count + ' cards)');
    return;
  }
  console.log(changed
    ? '  [OK] wrote catalogue + browse + needs for ' + count + ' workshops'
    : '  [PASS] catalogue + browse + needs already in sync (' + count + ' cards)');
}

if (require.main === module) main();
module.exports = { generate };
