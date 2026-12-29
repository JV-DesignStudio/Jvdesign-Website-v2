#!/usr/bin/env node
/*
 * scripts/generate-engine-hubs.js (A1540)
 *
 * Renders one engine hub page per engine: workshops/engine-<id>.html
 * from content/engine-hubs.json joined with content/workshops.json.
 *
 * The config holds the order and the words (sections, series, curated outcome
 * notes); titles, links, difficulty and age always come from the workshop data,
 * so a hub can never drift from the catalogue. Each workshop id appears in one
 * section only, so nothing is repeated on the page.
 *
 * The page ships finished: nav/footer partials are inlined and the CSP gets
 * per-page script hashes (same result as build.js + scripts/csp-hashes.js), so
 * the output is self-contained and stable under a later `npm run build`.
 *
 * Run:   node scripts/generate-engine-hubs.js
 * Check: node scripts/generate-engine-hubs.js --check   (CI, no writes)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { qualityFor } = require('./lib/workshop-quality');

const ROOT = path.resolve(__dirname, '..');
const CONFIG = path.join(ROOT, 'content', 'engine-hubs.json');
const WORKSHOPS = path.join(ROOT, 'content', 'workshops.json');
const PARTIALS = path.join(ROOT, 'partials');
const OUTDIR = path.join(ROOT, 'workshops');
const SITE = 'https://jvdesignstudio.co.uk';

// Stock covers are not workshop-specific, so these render a designed engine
// tile instead of repeating the same generic poster. Keep in sync with
// GENERIC_COVERS in scripts/generate-workshop-catalogue.js.
const GENERIC_COVERS = new Set(['/og/learn.webp', '/og/learn.png', '/the-workshop.webp']);

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// A33xx: the General hub is the catch-all front door, so it also carries a
// plain-HTML engine picker. No JavaScript is needed: each goal is a normal link
// to the recommended engine, and the full directory links all the other hubs.
const ENGINE_DIRECTORY_NOTES = {
  scratch: 'Blocks and sprites, no typing. Ages 7+.',
  godot: 'GDScript 2D and 3D games. Ages 10+.',
  javascript: 'Games in the browser with code. Ages 10+.',
  roblox: 'Obby, tycoon and simulator worlds. Ages 7+.',
  minecraft: 'Mods with Java Edition and Fabric. Ages 10+.',
  python: 'Pygame games with real Python. Ages 10+.',
  cpp: 'SFML games in C++. Ages 12+.',
  java: 'Real Java games, step by step. Ages 11+.',
  gdevelop: 'No-code drag and drop in the browser. Ages 7+.',
  defold: 'Lightweight engine with Lua. Ages 10+.',
  'gml-gamemaker': '2D games with GML. Ages 10+.',
  'pico-8': 'Tiny retro games and pixels. Ages 7+.',
  mugen: 'Build your own fighting game. Ages 10+.',
  unity: '2D and 3D games with C#. Ages 12+.',
  unreal: 'Blueprints and C++ for big 3D games. Ages 10+.',
  blender: '3D models, rigs and animation. Ages 10+.',
  tinkercad: '3D design you can print. Ages 7+.',
  'stardew-valley': 'Mod the farming game with SMAPI. Ages 10+.',
  terraria: 'Build and mod worlds with tModLoader. Ages 10+.',
  openrct2: 'Plugins for the theme park sim. Ages 10+.'
};

const ENGINE_PICKER_GOALS = [
  { emoji: '🧩', title: 'A game with blocks, no typing', target: 'scratch', text: 'Drag blocks together in the browser.' },
  { emoji: '🪄', title: 'No coding at all', target: 'gdevelop', text: 'Drag events together in the browser.' },
  { emoji: '🌐', title: 'Something fun in the browser', target: 'javascript', text: 'Write real code that runs in any browser.' },
  { emoji: '🗺️', title: 'A big 2D adventure', target: 'godot', text: 'Platformers, Zelda-style quests and more.' },
  { emoji: '🧊', title: 'A 3D game', target: 'unity', text: 'Learn scenes, physics and C# step by step.' },
  { emoji: '🧱', title: 'A world in Roblox', target: 'roblox', text: 'Obby, tycoon, simulator and battle games.' },
  { emoji: '⛏️', title: 'Mod a game I already play', target: 'minecraft', text: 'Add items, blocks and mobs with Fabric.' },
  { emoji: '🥊', title: 'A fighting game', target: 'mugen', text: 'Add fighters, stages and AI.' },
  { emoji: '👾', title: 'A tiny retro game', target: 'pico-8', text: 'Pixels, sound and a tiny screen.' },
  { emoji: '🐍', title: 'Learn real coding', target: 'python', text: 'Pygame games with clear, typed code.' },
  { emoji: '🎨', title: '3D art or a print', target: 'blender', text: 'Model, rig and animate, or design a print.' },
  { emoji: '🎢', title: 'A theme park or sim', target: 'openrct2', text: 'Write plugins for RollerCoaster Tycoon 2.' },
  { emoji: '🌱', title: 'A cosy farming game', target: 'stardew-valley', text: 'Mod Stardew Valley with SMAPI.' }
];

function readPartial(name) {
  return fs.readFileSync(path.join(PARTIALS, name + '.html'), 'utf8').trim();
}

function marker(name, content) {
  return '<!-- BUILD:' + name + ' -->\n' + content + '\n<!-- /BUILD:' + name + ' -->';
}

// Same transform scripts/csp-hashes.js applies: hash every inline script and
// fold the hashes into the page CSP (drops 'unsafe-inline').
function applyCsp(page) {
  const cspRx = /(<meta\s+http-equiv="Content-Security-Policy"\s+content=")(.*?)(")/i;
  const m = cspRx.exec(page);
  if (!m) return page;
  const hashes = [];
  const scriptRx = /<script(?!\s[^>]*\bsrc\b)[^>]*>([\s\S]*?)<\/script>/gi;
  let s;
  while ((s = scriptRx.exec(page))) {
    const body = s[1];
    if (!body.trim()) continue;
    hashes.push("'sha256-" + crypto.createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64') + "'");
  }
  const hashStr = hashes.length ? ' ' + [...new Set(hashes)].join(' ') : '';
  const csp = m[2].replace(/script-src\s[^;]*/, (dir) => {
    let d = dir.replace(/\s*'unsafe-inline'\s*/g, ' ').replace(/\s*'sha256-[^']*'\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (hashStr) d = d.replace(/^(script-src\s+'self')/, '$1' + hashStr);
    return d;
  });
  return page.replace(m[0], m[1] + csp + m[3]);
}

function load() {
  const config = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  const workshops = JSON.parse(fs.readFileSync(WORKSHOPS, 'utf8'));
  const byId = new Map(workshops.map((w) => [w.id, w]));
  return { config, byId };
}

// Honest age band across everything shown, e.g. "Ages 7+" or "Ages 7 to 14".
function ageBand(ids, byId) {
  let min = Infinity, max = 0, open = false;
  for (const id of ids) {
    const w = byId.get(id);
    if (!w || !w.ageRange) continue;
    const m = String(w.ageRange).match(/(\d+)/g);
    if (!m) continue;
    const lo = parseInt(m[0], 10);
    min = Math.min(min, lo);
    if (/\+/.test(w.ageRange)) open = true;
    else if (m[1] != null) max = Math.max(max, parseInt(m[1], 10));
    else max = Math.max(max, lo);
  }
  if (min === Infinity) return '';
  return open ? 'Ages ' + min + '+' : 'Ages ' + min + ' to ' + max;
}

function coverFor(w, engine) {
  const epMatch = String(w.title || '').match(/\b(?:episode|ep|part)\s*(\d+)\b/i);
  const epChip = epMatch
    ? '<span class="ct-ep" aria-hidden="true">EP ' + epMatch[1] + '</span>'
    : '';
  if (w.cover && !GENERIC_COVERS.has(w.cover)) {
    return '<div class="course-thumb"><img src="' + esc(w.cover) + '" alt="" width="480" height="270" loading="lazy" decoding="async">'
      + '<span class="ct-badge" aria-hidden="true"><span class="ct-badge-emoji">' + engine.emoji + '</span>' + esc(engine.engine) + '</span>'
      + epChip + '</div>';
  }
  return '<div class="course-thumb course-thumb--tile" aria-hidden="true">'
    + '<span class="ct-glyph">' + engine.emoji + '</span>'
    + '<span class="ct-label">' + esc(engine.engine) + '</span>'
    + epChip + '</div>';
}

let QUALITY_CACHE = null;
function qualityOf(w) {
  if (!QUALITY_CACHE) {
    try {
      QUALITY_CACHE = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshop-quality.json'), 'utf8')).map((q) => [q.id, q]));
    } catch (e) {
      QUALITY_CACHE = new Map();
    }
  }
  return QUALITY_CACHE.get(w.id) || qualityFor(w);
}

function card(w, engine, opts) {
  const href = w.id + '.html';
  const meta = [engine.engine, w.levelLabel || cap(w.difficulty), 'Ages ' + w.ageRange].filter(Boolean).join(' · ');
  const tag = opts.badge ? opts.badge + ' · ' + meta : meta;
  const desc = (w.desc && w.desc.trim()) ? w.desc : (opts.note || ('A guided ' + engine.name + ' build-along.'));
  const install = opts.install === true ? 'true' : 'false';
  const title = (engine.rename && engine.rename[w.id]) || w.title;
  const q = qualityOf(w);
  const qualityHtml = q
    ? '          <div class="hub-quality" aria-label="Parent evaluation badges">\n'
      + '            <span class="hub-platform hub-platform--' + esc(q.platformKey) + '">' + esc(q.platformBadge) + '</span>\n'
      + '            <span class="hub-qbadge"><b>Reading Demand</b> ' + esc(q.readingDemand) + '</span>\n'
      + '            <span class="hub-qbadge"><b>Typing Requirements</b> ' + esc(q.typingRequirements) + '</span>\n'
      + '            <span class="hub-qbadge"><b>Recommended Adult Support</b> ' + esc(q.adultSupport) + '</span>\n'
      + '            <span class="hub-qbadge"><b>Hardware/Platform Profile</b> ' + esc(q.hardwareProfile) + '</span>\n'
      + '          </div>\n'
      + '          <div class="hub-stages" aria-label="Five character stages">' + q.stages.map((s) => '<span class="hub-stage">' + esc(s.label) + ' (' + esc(s.character) + ')</span>').join(' ') + '</div>\n'
    : '';
  return '      <a href="' + esc(href) + '" class="course-card" data-engine="' + esc(engine.engine) + '" data-install="' + install + '" data-level="' + esc(w.difficulty) + '" data-platform="' + esc(q ? q.platformKey : '') + '">\n'
    + '        ' + coverFor(w, engine) + '\n'
    + '        <div class="course-body">\n'
    + '          <div class="course-tag">' + esc(tag) + '</div>\n'
    + '          <div class="course-title">' + esc(title) + '</div>\n'
    + '          <div class="course-desc">' + esc(desc) + '</div>\n'
    + qualityHtml
    + '        </div>\n'
    + '      </a>';
}

function installPill(install, engine) {
  if (install === true) return '<span class="hub-install hub-install--app">Needs ' + esc(engine.needs || ('the free ' + (engine.appName || engine.name) + ' app')) + '</span>';
  if (install === false) return '<span class="hub-install hub-install--none">Nothing to install</span>';
  return '';
}

function sectionHead(icon, title, blurb, pill, count, id) {
  return '  <div class="ws-section-head">\n'
    + '    <span class="ws-section-icon" aria-hidden="true">' + icon + '</span>\n'
    + '    <div>\n'
    + '      <h2 class="ws-section-label" id="' + id + '">' + esc(title) + '</h2>\n'
    + (blurb ? '      <p class="ws-section-sub">' + esc(blurb) + '</p>\n' : '')
    + (pill ? '      ' + pill + '\n' : '')
    + '    </div>\n'
    + (count ? '    <span class="ws-section-count">' + esc(count) + '</span>\n' : '')
    + '  </div>';
}

function say(voice, engine) {
  const line = engine[voice];
  if (!line) return '';
  const img = '<img src="/assets/mascots/' + voice + '-badge.webp" alt="' + cap(voice) + '" width="38" height="38" loading="lazy">';
  return '  <div class="hub-say hub-say--' + voice + '">\n'
    + '    ' + img + '\n'
    + '    <p><strong>' + cap(voice) + ' says:</strong> ' + esc(line) + '</p>\n'
    + '  </div>';
}

// A3069: an optional three-step front door for a hub. The hero still shows the
// engine, but a new learner gets one obvious first move and a short path instead
// of a wall of cards. Only engines that opt in with `spotlight` render it.
function renderHeroCta(engine) {
  const c = engine.heroCta;
  if (!c || !c.href) return '';
  const secondary = (item) => item && item.href
    ? '      <a class="hub-cta-secondary" href="' + esc(item.href) + '"' + (item.external ? ' target="_blank" rel="noopener"' : '') + '>' + esc(item.label) + '</a>\n'
    : '';
  const extra = Array.isArray(c.extra) ? c.extra.map(secondary).join('') : '';
  return '    <div class="hub-cta-row">\n'
    + '      <a class="hub-cta-primary" href="' + esc(c.href) + '">' + esc(c.label || 'Start') + ' &rarr;</a>\n'
    + secondary(c.secondary)
    + extra
    + '    </div>\n'
    + (c.note ? '    <p class="hub-cta-note">' + esc(c.note) + '</p>\n' : '');
}

function renderSpotlight(engine) {
  const s = engine.spotlight;
  if (!s || !Array.isArray(s.steps) || !s.steps.length) return '';
  const pathId = engine.id + '-path';
  const steps = s.steps.map((step, i) => {
    return '      <li class="hub-path-card">\n'
      + '        <span class="hub-path-num" aria-hidden="true">' + esc(step.num || (i + 1)) + '</span>\n'
      + '        <div class="hub-path-body">\n'
      + '          <div class="hub-path-top"><h3>' + esc(step.title) + '</h3>'
      + (step.time ? '<span class="hub-path-time">' + esc(step.time) + '</span>' : '')
      + '</div>\n'
      + '          <p>' + esc(step.text) + '</p>\n'
      + '          <a class="hub-path-cta" href="' + esc(step.href || '#') + '"' + (step.external ? ' target="_blank" rel="noopener"' : '') + '>' + esc(step.label || 'Open') + ' &rarr;</a>\n'
      + '        </div>\n'
      + '      </li>';
  }).join('\n');
  const next = Array.isArray(s.next) && s.next.length
    ? '    <div class="hub-path-next">\n'
      + '      <h3>' + esc(s.nextTitle || 'Two good next builds') + '</h3>\n'
      + '      <div class="hub-path-next-grid">\n'
      + s.next.slice(0, 2).map((n) => '        <a class="hub-path-next-link" href="' + esc(n.href) + '">\n'
        + '          <span class="hub-path-next-label">' + esc(n.label) + '</span>\n'
        + (n.text ? '          <span class="hub-path-next-text">' + esc(n.text) + '</span>\n' : '')
        + '        </a>').join('\n')
      + '\n      </div>\n'
      + '    </div>\n'
    : '';
  return '  <section class="hub-path" id="' + esc(pathId) + '" aria-labelledby="s-path">\n'
    + '    <div class="hub-path-head">\n'
    + '      <p class="hub-path-kicker">' + esc(s.kicker || 'Your path') + '</p>\n'
    + '      <h2 id="s-path">' + esc(s.title) + '</h2>\n'
    + '      <p class="hub-path-sub">' + esc(s.blurb) + '</p>\n'
    + '    </div>\n'
    + '    <ol class="hub-path-grid">\n' + steps + '\n    </ol>\n'
    + next
    + (s.note ? '    <p class="hub-path-note">' + esc(s.note) + '</p>\n' : '')
    + '  </section>';
}

function renderLibraryHead(engine) {
  if (!engine.spotlight) return '';
  return '  <div class="hub-library-head">\n'
    + '    <h2>' + esc(engine.libraryTitle || 'Choose your next build') + '</h2>\n'
    + '    <p>' + esc(engine.libraryBlurb || '') + '</p>\n'
    + '  </div>';
}

// A3932: optional panel for track upgrades (Godot bridge notes, hardware
// compatibility, a consolidated episode path). Config-only so a later build
// regenerates the same block without a stamped HTML copy drifting.
function renderPanel(engine) {
  const p = engine.panel;
  if (!p || !Array.isArray(p.rows) || !p.rows.length) return '';
  const id = 'hub-panel-' + esc(p.id || engine.id);
  const headingId = id + '-title';
  const rows = p.rows.map((row) =>
    '      <div class="hub-panel-row"><dt>' + esc(row.label) + '</dt><dd>' + esc(row.text) + '</dd></div>'
  ).join('\n');
  const links = Array.isArray(p.links) && p.links.length
    ? '\n    <div class="hub-panel-links">\n'
      + p.links.map((l) => '      <a href="' + esc(l.href) + '"' + (l.external ? ' target="_blank" rel="noopener"' : '') + '>' + esc(l.label) + '</a>').join('\n')
      + '\n    </div>'
    : '';
  return '  <section class="hub-panel" id="' + id + '" aria-labelledby="' + headingId + '">\n'
    + (p.kicker ? '    <p class="hub-panel-kicker">' + esc(p.kicker) + '</p>\n' : '')
    + '    <h2 id="' + headingId + '">' + esc(p.title) + '</h2>\n'
    + (p.intro ? '    <p class="hub-panel-intro">' + esc(p.intro) + '</p>\n' : '')
    + '    <dl class="hub-panel-rows">\n' + rows + '\n    </dl>'
    + (p.note ? '\n    <p class="hub-panel-note">' + esc(p.note) + '</p>' : '')
    + links
    + '\n  </section>';
}

// A2959/A2962: the Godot hub embeds the real Godot editor. The block lives in
// the generator so a later `npm run build` cannot wipe it, and only the Godot
// hub gets the engine-feel replica and the lab scripts.
function renderGodotLab(engine) {
  if (engine.id !== 'godot') return '';
  return `<!-- GODOT-LAB:START -->
<section class="ef-wrap godot-lab" id="godot-lab" aria-labelledby="godot-lab-title">
  <div class="ef-head">
    <p class="ef-kicker">Step 3 &middot; optional &middot; first load is about 96 MB</p>
    <h2 id="godot-lab-title">Godot Lab: put your game in the real editor</h2>
    <p>You already have a scene and a project you can keep. The Godot Lab opens the real Godot 4 editor in this tab with the starter project ready. Press Start, then change the player speed or add a coin.</p>
    <span class="ef-note">The real editor works best on a laptop or desktop with a keyboard. A school network may block or slow a 96 MB download. The practice editor below works offline on any device.</span>
  </div>
  <div data-engine-feel="godot" data-ef-preset="starter"></div>
  <div class="godot-lab-steps">
    <div class="godot-lab-step">
      <span class="godot-lab-num">1</span>
      <div>
        <strong>Build in your browser</strong>
        <p>The real Godot 4 editor, running right here. Pick a template or workshop project, press <b>Load</b> and <b>Start</b>. First load is about 96 MB; after that it is cached.</p>
      </div>
      <a class="ef-btn ef-btn--main" href="/workshops/godot-lab/index.html">Open the Godot Lab</a>
    </div>
    <div class="godot-lab-step">
      <span class="godot-lab-num">2</span>
      <div>
        <strong>Or build on Godot Desktop</strong>
        <p>Download the starter project (project.godot, main.tscn, player.gd and coin.gd), install the <a href="https://godotengine.org/download" target="_blank" rel="noopener">free Godot app</a>, and open project.godot.</p>
      </div>
      <a class="ef-btn" href="godot-lab/starter.zip" download="my-first-godot-project.zip">Download starter project</a>
    </div>
  </div>
  <p class="godot-lab-note" role="status" aria-live="polite">School network blocking the Lab? Stay in the <a href="#godot-path">practice editor above</a>, or open the <a href="https://editor.godotengine.org/latest/" target="_blank" rel="noopener">official web editor</a> directly.</p>
</section>
<!-- GODOT-LAB:END -->`;
}

// A3927: the Godot 4 curriculum ladder (three tiers, thirteen builds) shown in
// order on the Godot hub. content/godot-ladder.json is the single source of
// truth shared with the workshop hub nav and the per-episode ladder block.
function renderGodotLadder(engine) {
  if (engine.id !== 'godot') return '';
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'godot-ladder.json'), 'utf8')); }
  catch { return ''; }
  const tiers = (data.tiers || []).map((tier) => {
    const items = (tier.episodes || []).map((ep, i) => {
      const href = path.basename(ep.page);
      return '        <li class="gdl-ep">\n'
        + '          <a class="gdl-ep-link" href="' + esc(href) + '">\n'
        + '            <span class="gdl-ep-num" aria-hidden="true">' + (i + 1) + '</span>\n'
        + '            <span class="gdl-ep-body"><strong>' + esc(ep.title) + '</strong><span>' + esc(ep.note) + '</span></span>\n'
        + '          </a>\n'
        + '          <a class="gdl-dl" href="/' + esc(ep.starter) + '" download="' + esc(path.basename(ep.starter)) + '">Starter .zip</a>\n'
        + '        </li>';
    }).join('\n');
    return '    <div class="gdl-tier" id="' + esc(tier.id) + '">\n'
      + '      <div class="gdl-tier-head">\n'
      + '        <span class="gdl-tier-name">' + esc(tier.name) + '</span>\n'
      + '        <h3>' + esc(tier.title) + '</h3>\n'
      + '        <p>' + esc(tier.blurb) + '</p>\n'
      + '      </div>\n'
      + '      <ol class="gdl-list">\n' + items + '\n      </ol>\n'
      + '    </div>';
  }).join('\n');
  const cast = (data.stages || []).map((s) => s.label + ' with ' + s.character).join(', ');
  return '<!-- GODOT-LADDER:START -->\n'
    + '<section class="hub-ladder hub-ladder--tiers" id="godot-ladder" aria-labelledby="godot-ladder-title">\n'
    + '  <div class="hub-ladder-head">\n'
    + '    <p class="hub-ladder-kicker">The Godot path</p>\n'
    + '    <h2 id="godot-ladder-title">' + esc(data.title) + '</h2>\n'
    + '    <p class="hub-ladder-sub">' + esc(data.blurb) + '</p>\n'
    + '    <p class="hub-ladder-cast">Every chapter follows the same five moves: ' + esc(cast) + '.</p>\n'
    + '  </div>\n'
    + '  <div class="gdl-tiers">\n' + tiers + '\n  </div>\n'
    + '</section>\n'
    + '<!-- GODOT-LADDER:END -->';
}

function renderLegacyNotice(engine) {
  if (!engine.legacy) return '';
  const body = engine.legacyNote
    ? engine.legacyNote
    : '<strong>Legacy engine hub.</strong> We now focus on three engines: Scratch, Godot and browser JavaScript. '
      + 'This ' + esc(engine.name) + ' hub stays online and every workshop still works, but we are not adding new lessons or fixes. '
      + 'New learners should start with the <a href="engine-scratch.html">Scratch hub</a>, the '
      + '<a href="engine-godot.html">Godot hub</a> or the <a href="engine-javascript.html">JavaScript hub</a>.';
  return '  <aside class="hub-legacy" role="note" aria-label="Legacy engine notice">\n'
    + '    <p>' + body + '</p>\n'
    + '  </aside>';
}

function renderReadiness(engine) {
  const r = engine.readiness;
  if (!r || !Array.isArray(r.projects) || !r.projects.length) return '';
  const projects = r.projects.map((p) => {
    const checks = (p.checks || []).map((c) => '        <li>' + esc(c) + '</li>').join('\n');
    const route = (cls, item) => item
      ? '        <a class="hp-route hp-route--' + cls + '" href="' + esc(item.href) + '">\n'
        + '          <span class="hp-route-label">' + esc(item.label) + '</span>\n'
        + '          <span class="hp-route-text">' + esc(item.text) + '</span>\n'
        + '        </a>'
      : '';
    return '      <article class="hp-project">\n'
      + '        <h3>' + esc(p.name) + '</h3>\n'
      + '        <ul class="hp-checks">\n' + checks + '\n        </ul>\n'
      + '        <div class="hp-routes">\n'
      + [route('guided', p.guided), route('independent', p.independent)].filter(Boolean).join('\n')
      + '\n        </div>\n'
      + '      </article>';
  }).join('\n');
  return '  <section class="hub-readiness" aria-labelledby="s-readiness">\n'
    + '    <h2 id="s-readiness">' + esc(r.title || 'Are you ready for this project?') + '</h2>\n'
    + '    <p>' + esc(r.blurb || '') + '</p>\n'
    + '    <div class="hp-projects">\n' + projects + '\n    </div>\n'
    + '  </section>';
}

// A3260 follow-up: Java and C++ have no browser studio, so each hub gives a
// clear setup path instead. Browser IDE or compiler first, so it still works on
// a locked-down school computer with nothing installed, then the local
// toolchain for the full games at home.
function renderSetup(engine) {
  if (engine.id === 'roblox') {
    return `<!-- ROBLOX-SETUP:START -->
<section class="hub-setup" id="setup" aria-labelledby="s-setup">
  <div class="hub-setup-head">
    <p class="hub-setup-kicker">Before you build</p>
    <h2 id="s-setup">Roblox Studio setup</h2>
    <p class="hub-setup-sub">Every curated project can start in the browser with nothing installed. When you are ready to publish, open Roblox Studio with a free Roblox account.</p>
  </div>
  <div class="hub-setup-grid">
    <article class="hub-setup-card">
      <span class="hub-setup-icon" aria-hidden="true">🧩</span>
      <h3>School computer: build in the page</h3>
      <p>Open a guided workshop and follow the steps. The build canvases run in the browser, so there is no install and no account needed to start.</p>
      <p class="hub-setup-links"><a href="roblox-obby-workshop.html">Open the first workshop</a></p>
    </article>
    <article class="hub-setup-card hub-setup-card--home">
      <span class="hub-setup-icon" aria-hidden="true">🛠️</span>
      <h3>Home computer: Roblox Studio</h3>
      <p>Roblox Studio is a free download and you need a free Roblox account to publish. Create the account first, then open Studio and follow the same workshop side by side.</p>
      <p class="hub-setup-links"><a href="https://www.roblox.com/" target="_blank" rel="noopener noreferrer">Create a Roblox account</a> or <a href="https://create.roblox.com/" target="_blank" rel="noopener noreferrer">open Roblox Studio</a></p>
    </article>
  </div>
  <p class="hub-setup-note">Start with the Obby, then pick one of the other core projects: Simulator, Tycoon, Horror Maze, Battle Game or Party Game. Every module shows the Server Script vs Local Script banner.</p>
</section>
<!-- ROBLOX-SETUP:END -->`;
  }
  if (engine.id === 'java') {
    return `<!-- JAVA-SETUP:START -->
<section class="hub-setup" id="setup" aria-labelledby="s-setup">
  <div class="hub-setup-head">
    <p class="hub-setup-kicker">Set up once</p>
    <h2 id="s-setup">Two ways to run your Java code</h2>
    <p class="hub-setup-sub">Every canvas in these workshops runs in the browser with nothing installed. When you want to type and run the code yourself, pick the path that fits your computer.</p>
  </div>
  <div class="hub-setup-grid">
    <article class="hub-setup-card">
      <span class="hub-setup-icon" aria-hidden="true">🌐</span>
      <h3>School computer: free browser IDE</h3>
      <p>Use a free online editor in the browser. No install, no admin rights, and no account needed to start. Paste the code from a step and press Run.</p>
      <ul class="hub-setup-ides">
        <li class="is-start"><a href="https://www.jdoodle.com/online-java-compiler" target="_blank" rel="noopener noreferrer">JDoodle ↗<span class="sr-only"> (opens in a new tab)</span></a><span class="hub-setup-start">Start here</span><span>no account needed</span></li>
        <li><a href="https://www.programiz.com/java-programming/online-compiler/" target="_blank" rel="noopener noreferrer">Programiz ↗<span class="sr-only"> (opens in a new tab)</span></a><span>no account needed</span></li>
      </ul>
      <details class="hub-setup-more">
        <summary>More browser IDEs (3)</summary>
        <ul class="hub-setup-ides">
          <li><a href="https://www.onlinegdb.com/online_java_compiler" target="_blank" rel="noopener noreferrer">OnlineGDB ↗<span class="sr-only"> (opens in a new tab)</span></a><span>runs without a login</span></li>
          <li><a href="https://onecompiler.com/java" target="_blank" rel="noopener noreferrer">OneCompiler ↗<span class="sr-only"> (opens in a new tab)</span></a><span>share a link to your code</span></li>
          <li><a href="https://replit.com/languages/java" target="_blank" rel="noopener noreferrer">Replit ↗<span class="sr-only"> (opens in a new tab)</span></a><span>free account to save</span></li>
        </ul>
      </details>
    </article>
    <article class="hub-setup-card hub-setup-card--home">
      <span class="hub-setup-icon" aria-hidden="true">💻</span>
      <h3>Home computer: install the JDK</h3>
      <p>Install the free Java Development Kit once, then run every workshop project on your own machine. Most versions already include a compiler.</p>
      <p class="hub-setup-links"><a href="https://adoptium.net/" target="_blank" rel="noopener noreferrer">Adoptium Temurin</a> or <a href="https://learn.microsoft.com/en-us/java/openjdk/download" target="_blank" rel="noopener noreferrer">Microsoft OpenJDK</a></p>
    </article>
  </div>
  <div class="hub-setup-try">
    <div class="hub-setup-try-head"><span>Try this first: it runs in any browser IDE</span><button type="button" class="hub-setup-copy" data-on="hubCopy" data-copy-target="#java-try-code">Copy</button></div>
    <pre><code id="java-try-code">public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java!");
    }
}</code></pre>
    <p>Browser IDEs run the Java language. The full workshop games need the JDK set-up at home.</p>
  </div>
  <p class="hub-setup-note">Not sure which to pick? Start with the browser IDE. You can copy the same code into the JDK later. Playing a canvas needs no setup at all. Some school networks block one site, so the list gives you a few to try.</p>
</section>
<!-- JAVA-SETUP:END -->`;
  }
  if (engine.id === 'cpp') {
    return `<!-- CPP-SETUP:START -->
<section class="hub-setup" id="setup" aria-labelledby="s-setup">
  <div class="hub-setup-head">
    <p class="hub-setup-kicker">Set up once</p>
    <h2 id="s-setup">Two ways to run your C++ code</h2>
    <p class="hub-setup-sub">Every canvas in these workshops runs in the browser with nothing installed. When you want to type and run the code yourself, pick the path that fits your computer.</p>
  </div>
  <div class="hub-setup-grid">
    <article class="hub-setup-card">
      <span class="hub-setup-icon" aria-hidden="true">🌐</span>
      <h3>School computer: free browser compiler</h3>
      <p>Use a free online editor in the browser. No install, no admin rights, and no account needed to start. Paste the code from a step and press Run.</p>
      <ul class="hub-setup-ides">
        <li class="is-start"><a href="https://www.programiz.com/cpp-programming/online-compiler/" target="_blank" rel="noopener noreferrer">Programiz ↗<span class="sr-only"> (opens in a new tab)</span></a><span class="hub-setup-start">Start here</span><span>no account needed</span></li>
        <li><a href="https://www.onlinegdb.com/online_c++_compiler" target="_blank" rel="noopener noreferrer">OnlineGDB ↗<span class="sr-only"> (opens in a new tab)</span></a><span>runs without a login</span></li>
      </ul>
      <details class="hub-setup-more">
        <summary>More browser compilers (5)</summary>
        <ul class="hub-setup-ides">
          <li><a href="https://www.jdoodle.com/online-compiler-c++/" target="_blank" rel="noopener noreferrer">JDoodle ↗<span class="sr-only"> (opens in a new tab)</span></a><span>no account needed</span></li>
          <li><a href="https://onecompiler.com/cpp" target="_blank" rel="noopener noreferrer">OneCompiler ↗<span class="sr-only"> (opens in a new tab)</span></a><span>share a link to your code</span></li>
          <li><a href="https://cpp.sh/" target="_blank" rel="noopener noreferrer">cpp.sh ↗<span class="sr-only"> (opens in a new tab)</span></a><span>quick plain C++ runner</span></li>
          <li><a href="https://godbolt.org/" target="_blank" rel="noopener noreferrer">Compiler Explorer ↗<span class="sr-only"> (opens in a new tab)</span></a><span>see how the code compiles</span></li>
          <li><a href="https://replit.com/languages/cplusplus" target="_blank" rel="noopener noreferrer">Replit ↗<span class="sr-only"> (opens in a new tab)</span></a><span>free account to save</span></li>
        </ul>
      </details>
    </article>
    <article class="hub-setup-card hub-setup-card--home">
      <span class="hub-setup-icon" aria-hidden="true">💻</span>
      <h3>Home computer: install a compiler and SFML</h3>
      <p>The full games use SFML graphics, so install a free compiler and SFML once with a grown-up. The Pong workshop walks you through the setup step by step.</p>
      <p class="hub-setup-links"><a href="cpp-pong-workshop.html">Follow the Pong setup</a>, install a free compiler such as <a href="https://www.msys2.org/" target="_blank" rel="noopener noreferrer">MinGW via MSYS2</a> or <a href="https://visualstudio.microsoft.com/visual-cpp-build-tools/" target="_blank" rel="noopener noreferrer">Visual Studio Build Tools</a>, then <a href="https://www.sfml-dev.org/download.php" target="_blank" rel="noopener noreferrer">download SFML</a></p>
    </article>
  </div>
  <div class="hub-setup-try">
    <div class="hub-setup-try-head"><span>Try this first: it runs in any browser compiler</span><button type="button" class="hub-setup-copy" data-on="hubCopy" data-copy-target="#cpp-try-code">Copy</button></div>
    <pre><code id="cpp-try-code">#include &lt;iostream&gt;

int main() {
    std::cout &lt;&lt; "Hello from C++!\\n";
    return 0;
}</code></pre>
    <p>Browser compilers run the C++ language. The full SFML games (window, sprites, sound) need the local set-up at home. If a step shows <code>SFML/Graphics.hpp: No such file or directory</code>, that code needs the home set-up; use the canvas on the workshop page to preview it.</p>
  </div>
  <p class="hub-setup-note">Not sure which to pick? Start with the browser compiler for the language basics. The full SFML games need the local set-up, but playing a canvas needs no setup at all. Some school networks block one site, so the list gives you a few to try.</p>
</section>
<!-- CPP-SETUP:END -->`;
  }
  if (engine.id === 'stardew-valley') {
    return `<!-- STARDEW-SETUP:START -->
<section class="hub-setup" id="setup" aria-labelledby="s-setup">
  <div class="hub-setup-head">
    <p class="hub-setup-kicker">Set up once</p>
    <h2 id="s-setup">What you will need</h2>
    <p class="hub-setup-sub">These workshops use the real game, so there are two things to set up before Episode 1. Bring a grown-up for the first install.</p>
  </div>
  <div class="hub-setup-grid">
    <article class="hub-setup-card hub-setup-card--home">
      <span class="hub-setup-icon" aria-hidden="true">🎮</span>
      <h3>Stardew Valley, a paid game</h3>
      <p>You need to own Stardew Valley for PC, Mac or Linux before you can play or mod it. It is a one-time purchase, not a free download.</p>
      <p class="hub-setup-links"><a href="https://www.stardewvalley.net/" target="_blank" rel="noopener noreferrer">Get Stardew Valley ↗<span class="sr-only"> (opens in a new tab)</span></a></p>
    </article>
    <article class="hub-setup-card">
      <span class="hub-setup-icon" aria-hidden="true">🔧</span>
      <h3>SMAPI, the free mod loader</h3>
      <p>SMAPI loads your mods and shows the console log you will read in later episodes. Download it from the official site and run the installer once.</p>
      <p class="hub-setup-links"><a href="https://smapi.io/" target="_blank" rel="noopener noreferrer">Download SMAPI ↗<span class="sr-only"> (opens in a new tab)</span></a></p>
    </article>
  </div>
  <p class="hub-setup-note">This is a home-computer workshop, not a school-computer one, because it needs an install. Bring a grown-up for the first setup. The guides name every folder and file.</p>
</section>
<!-- STARDEW-SETUP:END -->`;
  }
  return '';
}

function renderSections(engine, byId, showInstallPill) {
  const blocks = [];
  engine.sections.forEach((s, si) => {
    const ids = s.workshops.filter((wid) => byId.has(wid));
    if (!ids.length) return;
    const cards = ids.map((wid, i) => {
      const w = byId.get(wid);
      let badge = '';
      if (s.kind === 'start' && ids.length > 1) badge = 'Step ' + (i + 1) + ' of ' + ids.length;
      else if (s.kind === 'series') badge = 'Episode ' + (i + 1);
      const note = engine.notes && engine.notes[wid];
      return card(w, engine, { badge, note, install: s.install });
    });
    const count = ids.length + ' workshop' + (ids.length === 1 ? '' : 's');
    blocks.push('  <section class="hub-section" data-hub-section aria-labelledby="s-' + s.id + '">\n'
      + sectionHead(s.icon || '📦', s.title, s.blurb, showInstallPill ? installPill(s.install, engine) : '', count, 's-' + s.id) + '\n'
      + '  <div class="courses-grid" data-hub-grid>\n' + cards.join('\n') + '\n  </div>\n'
      + '  </section>');
    if (s.kind === 'start' && !engine.spotlight) blocks.push(say('pip', engine));
  });
  return blocks.filter(Boolean).join('\n\n');
}

function renderGetStarted(engine) {
  const g = engine.getStarted;
  if (!g || !Array.isArray(g.cards) || !g.cards.length) return '';
  const cards = g.cards.map((c, i) =>
    '      <li class="hub-path-card">\n' +
    '        <span class="hub-path-num" aria-hidden="true">' + (i + 1) + '</span>\n' +
    '        <div class="hub-path-body">\n' +
    '          <div class="hub-path-top"><h3>' + esc(c.title) + '</h3>' + (c.time ? '<span class="hub-path-time">' + esc(c.time) + '</span>' : '') + '</div>\n' +
    '          <p>' + (c.html || esc(c.text || '')) + '</p>\n' +
    '          <a class="hub-path-cta" href="' + esc(c.href) + '">' + esc(c.label) + ' &rarr;</a>\n' +
    '        </div>\n' +
    '      </li>').join('\n');
  return '  <section class="hub-path" id="' + esc(g.id || 'get-started') + '" aria-labelledby="s-start-paths">\n' +
    '    <div class="hub-path-head">\n' +
    '      <p class="hub-path-kicker">' + esc(g.kicker || 'Get started') + '</p>\n' +
    '      <h2 id="s-start-paths">' + esc(g.title || 'Two ways to build') + '</h2>\n' +
    '      <p class="hub-path-sub">' + esc(g.blurb || '') + '</p>\n' +
    '    </div>\n' +
    '    <ol class="hub-path-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">\n' + cards + '\n    </ol>\n' +
    (g.note ? '    <p class="hub-path-note">' + g.note + '</p>\n' : '') +
    '  </section>';
}

function renderEnginePicker(engine, engines) {
  if (engine.id !== 'general') return '';
  const byId = new Map(engines.map((e) => [e.id, e]));
  const others = engines.filter((e) => e.id !== 'general');
  const goals = ENGINE_PICKER_GOALS
    .filter((g) => byId.has(g.target))
    .map((g) => {
      const target = byId.get(g.target);
      return '      <a class="hub-goal" href="engine-' + esc(g.target) + '.html" style="--goal-color:' + esc(target.color || '#70A3A7') + '">\n'
        + '        <span class="hub-goal-emoji" aria-hidden="true">' + g.emoji + '</span>\n'
        + '        <span class="hub-goal-title">' + esc(g.title) + '</span>\n'
        + '        <span class="hub-goal-engine">Start with ' + esc(target.name) + ' &rarr;</span>\n'
        + '        <span class="hub-goal-why">' + esc(g.text) + '</span>\n'
        + '      </a>';
    }).join('\n');
  const tiles = others.map((e) => {
    const note = ENGINE_DIRECTORY_NOTES[e.id] || e.tagline || '';
    return '      <a class="hub-engine" href="engine-' + esc(e.id) + '.html" style="--eng-color:' + esc(e.color || '#70A3A7') + '">\n'
      + '        <span class="hub-engine-name">' + esc(e.name) + '</span>\n'
      + '        <span class="hub-engine-note">' + esc(note) + '</span>\n'
      + '      </a>';
  }).join('\n');
  return '  <section class="hub-engines" id="pick-engine" aria-labelledby="s-pick-engine">\n'
    + '    <div class="hub-engines-head">\n'
    + '      <p class="hub-path-kicker">What do you want to make?</p>\n'
    + '      <h2 id="s-pick-engine">Find the right engine</h2>\n'
    + '      <p>Pick the kind of game or project you want. We will take you to the best free engine to start with.</p>\n'
    + '    </div>\n'
    + '    <div class="hub-goal-grid">\n' + goals + '\n    </div>\n'
    + '  </section>\n'
    + '  <section class="hub-engines hub-engines--directory" id="all-engines" aria-labelledby="s-all-engines">\n'
    + '    <div class="hub-engines-head">\n'
    + '      <p class="hub-path-kicker">Prefer to choose?</p>\n'
    + '      <h2 id="s-all-engines">Every engine hub</h2>\n'
    + '      <p>All ' + others.length + ' free engine hubs in one place. Open any one to see its workshops, ages and first steps.</p>\n'
    + '    </div>\n'
    + '    <div class="hub-engine-grid">\n' + tiles + '\n    </div>\n'
    + '  </section>';
}

function renderPage(engine, byId, engines) {
  const id = engine.id;
  const godotLab = renderGodotLab(engine);
  const godotLadder = renderGodotLadder(engine);
  const labCss = godotLab ? '<link rel="stylesheet" href="/assets/css/engine-feel.css">\n<link rel="stylesheet" href="/assets/css/godot-lab.css">\n' : '';
  const labJs = godotLab ? '<script defer src="/assets/js/engine-feel.js"></script>\n' : '';
  const sections = engine.sections
    .map((s) => ({ ...s, workshops: s.workshops.filter((wid) => byId.has(wid)) }))
    .filter((s) => s.workshops.length);
  const spotlight = renderSpotlight(engine);
  const getStarted = renderGetStarted(engine);
  const heroTitle = engine.heroTitle || ('Learn <em>' + esc(engine.name) + '</em>, one game at a time');
  const heroSub = engine.heroSub || engine.tagline;
  const heroCta = renderHeroCta(engine);
  const spotlightIds = (engine.spotlight && Array.isArray(engine.spotlight.steps) ? engine.spotlight.steps : [])
    .map((step) => step.workshop)
    .filter((wid) => wid && byId.has(wid));
  const allIds = [...new Set([...spotlightIds, ...sections.flatMap((s) => s.workshops)])];
  const total = allIds.length;
  const band = ageBand(allIds, byId);
  const extraFactsHtml = (Array.isArray(engine.extraFacts) ? engine.extraFacts : [])
    .map((f) => '      <span class="hub-fact">' + esc(f) + '</span>').join('\n');

  const hasPart = allIds.map((wid) => {
    const w = byId.get(wid);
    return { '@type': 'Course', name: (engine.rename && engine.rename[wid]) || w.title, url: SITE + '/workshops/' + w.id + '.html', isAccessibleForFree: true };
  });

  // Only show a filter when it actually narrows the list, and only show the
  // per-section install pill when install differs between sections. An engine
  // where everything runs in the browser (Scratch) gets neither, since repeating
  // "Nothing to install" and a "Beginner" filter on every card helps no one.
  const installs = sections.map((s) => s.install === true);
  const hasApp = installs.some(Boolean);
  const mixedInstall = hasApp && installs.some((v) => v === false);
  const levels = new Set(allIds.map((wid) => (byId.get(wid) || {}).difficulty).filter(Boolean));
  const mixedLevel = levels.size > 1;
  const filters = [];
  if (mixedInstall) filters.push({ id: 'install', label: 'Nothing to install' });
  if (mixedLevel) filters.push({ id: 'level', label: 'Beginner' });
  const filterBar = filters.length
    ? '  <div class="hub-filter" id="hubFilter" role="group" aria-label="Filter ' + esc(engine.name) + ' workshops">\n'
      + '    <span class="hub-filter-label">Show:</span>\n'
      + '    <button type="button" data-filter="all" aria-pressed="true">All</button>\n'
      + filters.map((f) => '    <button type="button" data-filter="' + f.id + '" aria-pressed="false">' + esc(f.label) + '</button>').join('\n') + '\n'
      + '    <span class="hub-filter-count" id="hubFilterCount" role="status" aria-live="polite"></span>\n'
      + '  </div>'
    : '';

  const ladder = engine.ladder
    ? '  <section class="hub-ladder" aria-labelledby="s-ladder">\n'
      + '    <h2 id="s-ladder">' + esc(engine.ladderTitle || (engine.name + ' skill ladder')) + '</h2>\n'
      + '    <ol>\n'
      + engine.ladder.map((item) => '      <li><a href="' + esc(item.href) + '">' + esc(item.title) + '</a>'
        + '<span class="hub-ladder-level">' + esc(item.level) + '</span>'
        + '<span class="hub-ladder-note">' + esc(item.note) + '</span></li>').join('\n')
      + '\n    </ol>\n'
      + '  </section>'
    : '';

  // A1925: optional self-check that points a learner at the next workshop.
  // The steps live in the config and are read by the page script.
  const legacyNotice = renderLegacyNotice(engine);
  const legacyCss = engine.legacy
    ? '.hub-legacy{max-width:820px;margin:14px auto 0;padding:12px 16px;background:var(--gold-lt,#faf1e0);border:1.5px solid var(--gold,#c98a2e);border-radius:12px;font-size:.88rem;line-height:1.5;color:var(--text-primary)}\n'
      + '.hub-legacy p{margin:0}\n'
      + '.hub-legacy a{color:var(--teal-dk);font-weight:800}'
    : '';
  const enginePicker = renderEnginePicker(engine, engines);
  const pickerCss = enginePicker
    ? '.hub-engines{max-width:1100px;margin:32px auto 0;padding:0 20px}\n'
      + '.hub-engines--directory{margin-top:36px}\n'
      + '.hub-engines-head{max-width:760px;margin:0 auto 16px;text-align:center}\n'
      + '.hub-engines-head h2{margin:0 0 6px;font-family:Fredoka,\'Baloo 2\',cursive;font-size:clamp(1.35rem,3.5vw,1.8rem);color:var(--text-primary)}\n'
      + '.hub-engines-head>p:last-child{margin:0;font-size:.94rem;line-height:1.55;color:var(--text-secondary)}\n'
      + '.hub-goal-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))}\n'
      + '.hub-goal{display:flex;flex-direction:column;gap:3px;padding:16px 18px;background:#fff;border:1.5px solid var(--border);border-top:4px solid var(--goal-color,#70A3A7);border-radius:14px;text-decoration:none;box-shadow:0 2px 8px rgba(0,0,0,.05);transition:transform .18s,box-shadow .18s}\n'
      + '.hub-goal:hover,.hub-goal:focus-visible{transform:translateY(-3px);box-shadow:0 10px 24px rgba(0,0,0,.12)}\n'
      + '.hub-goal-emoji{font-size:1.6rem;line-height:1}\n'
      + '.hub-goal-title{font-family:Fredoka,\'Baloo 2\',cursive;font-size:1.04rem;font-weight:700;color:#1A1208}\n'
      + '.hub-goal-engine{margin-top:2px;font-size:.9rem;font-weight:800;color:var(--teal-dk)}\n'
      + '.hub-goal-why{font-size:.82rem;line-height:1.45;color:#5A5449}\n'
      + '.hub-engine-grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(160px,100%),1fr))}\n'
      + '.hub-engine{display:flex;flex-direction:column;gap:2px;padding:12px 14px;background:#fff;border:1.5px solid var(--border);border-top:4px solid var(--eng-color,#70A3A7);border-radius:12px;text-decoration:none;transition:transform .18s,box-shadow .18s}\n'
      + '.hub-engine:hover,.hub-engine:focus-visible{transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,0,0,.1)}\n'
      + '.hub-goal:focus-visible,.hub-engine:focus-visible{outline:3px solid var(--teal-dk);outline-offset:3px;box-shadow:0 0 0 6px rgba(78,125,128,.28)!important}\n'
      + '.hub-engine-name{font-family:Fredoka,\'Baloo 2\',cursive;font-weight:700;font-size:1rem;color:#1A1208}\n'
      + '.hub-engine-note{font-size:.76rem;line-height:1.35;color:#5A5449}\n'
      + '[data-theme="dark"] .hub-goal,[data-theme="dark"] .hub-engine{background:#28241e;border-color:rgba(240,234,214,.16)}\n'
      + '[data-theme="dark"] .hub-goal-title,[data-theme="dark"] .hub-engine-name{color:#f5efe0}\n'
      + '[data-theme="dark"] .hub-goal-why,[data-theme="dark"] .hub-engine-note{color:#c9c1b2}\n'
      + '[data-theme="dark"] .hub-goal-engine{color:#91c9cc}'
    : '';
  const panelHtml = renderPanel(engine);
  const panelCss = engine.panel
    ? '.hub-panel{max-width:1000px;margin:22px auto 0;padding:0 20px}\n'
      + '.hub-panel-kicker{margin:0 0 4px;font-size:.74rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--teal-dk)}\n'
      + '.hub-panel h2{margin:0 0 6px;font-family:Fredoka,\'Baloo 2\',cursive;font-size:clamp(1.25rem,3vw,1.6rem);color:var(--text-primary)}\n'
      + '.hub-panel-intro{margin:0 0 12px;max-width:780px;font-size:.9rem;line-height:1.55;color:var(--text-secondary)}\n'
      + '.hub-panel-rows{margin:0;display:grid;gap:8px;grid-template-columns:1fr}\n'
      + '.hub-panel-row{min-width:0;padding:10px 12px;border:1.5px solid var(--border-lt);border-radius:10px;background:var(--card)}\n'
      + '.hub-panel-row dt{margin:0 0 2px;font-size:.76rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--teal-dk)}\n'
      + '.hub-panel-row dd{margin:0;font-size:.86rem;line-height:1.5;color:var(--text-primary);overflow-wrap:anywhere}\n'
      + '.hub-panel-note{margin:12px 0 0;max-width:800px;font-size:.84rem;line-height:1.5;color:var(--text-secondary)}\n'
      + '.hub-panel-links{display:flex;flex-wrap:wrap;gap:8px 16px;margin:12px 0 0;font-size:.86rem;font-weight:800}\n'
      + '.hub-panel-links a{color:var(--teal-dk)}\n'
      + '@media(min-width:720px){.hub-panel-rows{grid-template-columns:1fr 1fr}}'
    : '';
  const readiness = renderReadiness(engine);
  const readinessCss = readiness
    ? '.hub-readiness{max-width:1000px;margin:18px auto 0;padding:0 20px}\n'
      + '.hub-readiness h2{font-family:Fredoka,\'Baloo 2\',cursive;font-size:1.2rem;margin:0 0 6px;color:var(--text-primary)}\n'
      + '.hub-readiness>p{margin:0 0 12px;font-size:.88rem;line-height:1.5;color:var(--text-secondary)}\n'
      + '.hp-projects{display:grid;gap:12px}\n'
      + '.hp-project{background:var(--bg-secondary);border:1.5px solid var(--border-lt);border-radius:12px;padding:14px 16px}\n'
      + '.hp-project h3{margin:0 0 8px;font-size:1rem;color:var(--text-primary)}\n'
      + '.hp-checks{margin:0 0 12px;padding-left:20px;font-size:.86rem;line-height:1.55;color:var(--text-primary)}\n'
      + '.hp-routes{display:grid;gap:8px}\n'
      + '.hp-route{display:block;padding:10px 12px;border-radius:9px;border:1.5px solid var(--border-lt);background:var(--bg-tertiary);text-decoration:none}\n'
      + '.hp-route:hover{border-color:var(--teal)}\n'
      + '.hp-route-label{display:block;font-size:.72rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--teal-dk)}\n'
      + '.hp-route-text{display:block;margin-top:3px;font-size:.86rem;line-height:1.45;color:var(--text-primary)}\n'
      + '@media(min-width:640px){.hp-routes{grid-template-columns:1fr 1fr}}'
    : '';
  const setupSection = renderSetup(engine);
  const setupCss = setupSection
    ? '.hub-setup{max-width:1000px;margin:22px auto 0;padding:0 20px}\n'
      + '.hub-setup-head{max-width:720px;margin:0 auto 14px;text-align:center}\n'
      + '.hub-setup-kicker{margin:0 0 4px;font-size:.74rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--teal-dk)}\n'
      + '.hub-setup-head h2{margin:0 0 6px;font-family:Fredoka,\'Baloo 2\',cursive;font-size:clamp(1.3rem,3.4vw,1.7rem);color:var(--text-primary)}\n'
      + '.hub-setup-sub{margin:0;font-size:.94rem;line-height:1.55;color:var(--text-secondary)}\n'
      + '.hub-setup-grid{display:grid;gap:12px}\n'
      + '.hub-setup-card{background:var(--card);border:1.5px solid var(--border-lt);border-left:4px solid var(--teal);border-radius:14px;padding:16px 18px;box-shadow:0 2px 8px rgba(0,0,0,.05)}\n'
      + '.hub-setup-card--home{border-left-color:var(--tan)}\n'
      + '.hub-setup-icon{font-size:1.6rem;line-height:1}\n'
      + '.hub-setup-card h3{margin:6px 0 6px;font-family:Fredoka,\'Baloo 2\',cursive;font-size:1.08rem;color:var(--text-primary)}\n'
      + '.hub-setup-card p{margin:0 0 8px;font-size:.9rem;line-height:1.5;color:var(--text-secondary)}\n'
      + '.hub-setup-card p:last-child{margin-bottom:0}\n'
      + '.hub-setup-links a{color:var(--teal-dk);font-weight:800}\n'
      + '.hub-setup-ides{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:6px}\n'
      + '.hub-setup-ides li{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px;font-size:.9rem;line-height:1.4}\n'
      + '.hub-setup-ides a{color:var(--teal-dk);font-weight:800}\n'
      + '.hub-setup-ides span{font-size:.78rem;color:var(--text-secondary)}\n'
      + '.hub-setup-ides li.is-start a{color:var(--teal-dk)}\n'
      + '.hub-setup-start{font-size:.66rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#fff;background:var(--teal-dk);border-radius:999px;padding:2px 8px}\n'
      + '.hub-setup-more{margin:8px 0 0}\n'
      + '.hub-setup-more summary{cursor:pointer;font-size:.84rem;font-weight:800;color:var(--teal-dk);list-style:none}\n'
      + '.hub-setup-more summary::-webkit-details-marker{display:none}\n'
      + '.hub-setup-more summary::before{content:"+ ";font-weight:800}\n'
      + '.hub-setup-more[open] summary::before{content:"- "}\n'
      + '.hub-setup-more ul{margin-top:8px}\n'
      + '.hub-setup-try{margin:14px 0 0;padding:14px 16px;background:var(--bg-secondary);border:1.5px solid var(--border-lt);border-radius:12px}\n'
      + '.hub-setup-try-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 8px;font-size:.9rem;font-weight:800;color:var(--text-primary)}\n'
      + '.hub-setup-copy{font:800 .76rem Inter,system-ui,sans-serif;padding:5px 12px;border-radius:8px;border:1.5px solid var(--border-lt);background:var(--card);color:var(--teal-dk);cursor:pointer}\n'
      + '.hub-setup-copy:hover,.hub-setup-copy:focus-visible{border-color:var(--teal);outline:none}\n'
      + '.hub-setup-try pre{margin:0;padding:12px 14px;background:#0c1018;color:#e6edf3;border-radius:9px;overflow:auto;font:500 .78rem/1.6 \'JetBrains Mono\',monospace}\n'
      + '.hub-setup-try p{margin:8px 0 0;font-size:.82rem;line-height:1.5;color:var(--text-secondary)}\n'
      + '.hub-setup-note{max-width:760px;margin:12px auto 0;text-align:center;font-size:.82rem;line-height:1.5;color:var(--text-secondary)}\n'
      + '@media(min-width:700px){.hub-setup-grid{grid-template-columns:1fr 1fr}}'
    : '';

  const spotlightCss = engine.spotlight
    ? `.hub-cta-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:18px 0 0}
.hub-cta-primary{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:13px 24px;border-radius:12px;background:var(--teal-dk);color:#fff;font-weight:800;font-size:1rem;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.14)}
.hub-cta-primary:hover,.hub-cta-primary:focus-visible{background:var(--teal);color:#fff;outline:2px solid var(--teal);outline-offset:3px}
.hub-cta-secondary{display:inline-flex;align-items:center;justify-content:center;padding:12px 20px;border-radius:12px;border:1.5px solid var(--border-lt);background:var(--bg-secondary);color:var(--text-primary);font-weight:800;font-size:.9rem;text-decoration:none}
.hub-cta-secondary:hover,.hub-cta-secondary:focus-visible{border-color:var(--teal);color:var(--text-primary)}
.hub-cta-note{margin:10px auto 0;max-width:560px;font-size:.82rem;line-height:1.45;color:var(--text-secondary)}
.hub-path{max-width:1100px;margin:28px auto 0;padding:0 20px}
.hub-path-head{max-width:760px;margin:0 auto 16px;text-align:center}
.hub-path-kicker{margin:0 0 4px;font-size:.74rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--teal-dk)}
.hub-path-head h2{margin:0 0 6px;font-family:Fredoka,'Baloo 2',cursive;font-size:clamp(1.35rem,3.5vw,1.8rem);color:var(--text-primary)}
.hub-path-sub{margin:0;font-size:.94rem;line-height:1.55;color:var(--text-secondary)}
.hub-path-grid{list-style:none;display:grid;gap:12px;margin:0;padding:0}
.hub-path-card{display:flex;gap:14px;min-width:0;padding:16px 18px;background:var(--card);border:1.5px solid var(--border);border-radius:14px;box-shadow:0 2px 8px rgba(0,0,0,.05)}
.hub-path-num{flex:0 0 40px;width:40px;height:40px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:color-mix(in srgb,var(--hub-color) 18%,var(--bg-tertiary));border:1.5px solid var(--hub-color);font-family:Fredoka,'Baloo 2',cursive;font-size:1.1rem;font-weight:700;color:var(--text-primary)}
.hub-path-body{flex:1;min-width:0}
.hub-path-top{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}
.hub-path-top h3{margin:0;font-family:Fredoka,'Baloo 2',cursive;font-size:1.08rem;color:var(--text-primary)}
.hub-path-time{font-size:.72rem;font-weight:800;padding:3px 9px;border-radius:999px;background:var(--bg-tertiary);border:1px solid var(--border-lt);color:var(--text-secondary)}
.hub-path-body p{margin:6px 0 10px;font-size:.88rem;line-height:1.5;color:var(--text-secondary)}
.hub-path-cta{display:inline-flex;align-items:center;gap:4px;font-size:.86rem;font-weight:800;color:var(--teal-dk);text-decoration:none}
.hub-path-cta:hover,.hub-path-cta:focus-visible{text-decoration:underline}
.hub-path-next{max-width:960px;margin:18px auto 0;padding:16px 18px;background:var(--bg-secondary);border:1.5px solid var(--border-lt);border-radius:14px}
.hub-path-next h3{margin:0 0 10px;font-family:Fredoka,'Baloo 2',cursive;font-size:1.05rem;color:var(--text-primary)}
.hub-path-next-grid{display:grid;gap:10px}
.hub-path-next-link{display:block;padding:11px 13px;border-radius:10px;border:1.5px solid var(--border-lt);background:var(--card);text-decoration:none}
.hub-path-next-link:hover,.hub-path-next-link:focus-visible{border-color:var(--teal)}
.hub-path-next-label{display:block;font-size:.9rem;font-weight:800;color:var(--teal-dk)}
.hub-path-next-text{display:block;margin-top:3px;font-size:.82rem;line-height:1.45;color:var(--text-secondary)}
.hub-path-note{max-width:760px;margin:12px auto 0;text-align:center;font-size:.82rem;line-height:1.5;color:var(--text-secondary)}
.hub-library-head{max-width:1100px;margin:32px auto 0;padding:0 20px;text-align:center}
.hub-library-head h2{margin:0 0 4px;font-family:Fredoka,'Baloo 2',cursive;font-size:clamp(1.3rem,3vw,1.6rem);color:var(--text-primary)}
.hub-library-head p{margin:0 auto;max-width:680px;font-size:.9rem;line-height:1.5;color:var(--text-secondary)}`
    : '';
  const checkpoint = engine.checkpoint
    ? (() => {
      const cp = engine.checkpoint;
      const steps = Array.isArray(cp.steps) ? cp.steps : [];
      const skills = Array.isArray(cp.skills) ? cp.skills : [];
      const first = steps[0] || { href: '#', label: 'Start', text: 'Start here.' };
      return '  <section class="hub-checkpoint" data-engine-check data-engine="' + esc(id) + '" data-steps="' + esc(JSON.stringify(steps)) + '" aria-labelledby="s-ready">\n'
        + '    <h2 id="s-ready">' + esc(cp.title || 'Ready for the next course?') + '</h2>\n'
        + '    <p>' + esc(cp.blurb || '') + '</p>\n'
        + '    <div class="hp-skills">\n'
        + skills.map((s, i) => '      <label class="hp-skill"><input type="checkbox" data-skill="' + i + '"> ' + esc(s) + '</label>').join('\n')
        + '\n    </div>\n'
        + '    <p class="hp-next"><span data-next-text>' + esc(first.text) + '</span> <a href="' + esc(first.href) + '" data-next-link>' + esc(first.label) + ' &rarr;</a></p>\n'
        + '  </section>';
    })()
    : '';

  const appLabel = engine.appName || engine.name;
  // A1818: one clear search intent per hub. The old "Free Beginner Tutorials
  // and Series" tail was identical on every engine page, so they competed with
  // each other and with the /learn beginner guides. Each engine now names the
  // job its catalogue does (3D, modding, fighters, plugins, game code).
  const TITLE_TAIL = {
    blender: 'Free Step-by-Step 3D Tutorials',
    tinkercad: 'Free Step-by-Step 3D Tutorials',
    minecraft: 'Free Step-by-Step Modding Tutorials',
    'stardew-valley': 'Free Step-by-Step Modding Tutorials',
    terraria: 'Free Step-by-Step Modding Tutorials',
    mugen: 'Free Step-by-Step Fighter Tutorials',
    openrct2: 'Free Step-by-Step Plugin Tutorials',
    general: 'Free Step-by-Step Tutorials',
  };
  const hubName = engine.name === 'General' ? 'Game Making' : engine.name;
  const title = engine.seoTitle || (hubName + ' Workshops: ' + (TITLE_TAIL[id] || 'Free Step-by-Step Game Tutorials') + ' | JVDesignStudio');
  // Stardew has no browser studio: learners need the paid game and SMAPI
  // installed, so the shared "start in the browser" summary would be untrue.
  const DESCRIPTION = {
    'stardew-valley': 'Free Stardew Valley modding workshops: own the paid game, install the free SMAPI loader, then follow 12 episodes to build a custom farm world. Ages 10+.',
  };
  const description = engine.seoDescription || DESCRIPTION[id] || (hasApp
    ? 'Every free ' + engine.name + ' workshop in one place: start in the browser with nothing to install, then build the full game with '
      + appLabel + '. ' + total + ' workshops, ' + band.toLowerCase() + '.'
    : 'Every free ' + engine.name + ' workshop in one place. Build games right in the browser, nothing to install. '
      + total + ' workshops, ' + band.toLowerCase() + '.');

  const jsonld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: engine.name + ' Workshops',
      description, url: SITE + '/workshops/engine-' + id + '.html', isAccessibleForFree: true, hasPart
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Workshops', item: SITE + '/workshop' },
        { '@type': 'ListItem', position: 3, name: engine.name, item: SITE + '/workshops/engine-' + id + '.html' }
      ]
    }
  ].map((o) => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>').join('\n');

  const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<script src="/assets/js/theme-init.js"></script>
<link rel="manifest" href="../manifest.json">
<meta name="theme-color" content="${engine.color}">
<script defer src="../analytics-loader.js"></script>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}/workshops/engine-${id}.html">
<meta name="robots" content="index, follow">
<meta name="jvds-kind" content="engine-hub">
<meta property="og:type" content="website">
<meta property="og:site_name" content="JVDesignStudio">
<meta property="og:url" content="${SITE}/workshops/engine-${id}.html">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}${esc(engine.ogImage || '/og/learn.png')}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../logo.png" type="image/png">
${marker('head-icons', readPartial('head-icons'))}
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<link rel="stylesheet" href="../style-shared.css?v=17">
<link rel="stylesheet" href="../style-workshop-bundle.css?v=18">
<link rel="stylesheet" href="/style-mascots.css">
<link rel="stylesheet" href="../style-workshop-hub.css?v=8">
${labCss}<style>
:root{--bg-primary:var(--jv-bg,#FBF8F2);--bg-secondary:var(--jv-surface-2,#F5F0E8);--bg-tertiary:var(--jv-surface-2,#EFE9DC);--text-primary:var(--jv-text,#1A1208);--text-secondary:var(--jv-text-muted,#5A5449);--border-lt:var(--jv-line,rgba(64,59,51,.14));--card:var(--jv-surface,#FFFFFF);--card-bg:var(--jv-surface,#FFFFFF);--border:var(--jv-line,rgba(64,59,51,.14))}
.hub-crumbs{max-width:1100px;margin:0 auto;padding:14px 20px 0;font-size:.85rem;color:var(--text-secondary)}
.hub-crumbs a{color:var(--teal-dk);font-weight:700}
.hub-crumbs a:hover{text-decoration:underline}
.hub-hero{max-width:1000px;margin:0 auto;padding:10px 20px 8px;text-align:center}
.hub-hero-badge{display:inline-flex;align-items:center;gap:8px;font-size:.78rem;font-weight:800;letter-spacing:.02em;padding:6px 14px;border-radius:999px;background:color-mix(in srgb,var(--hub-color) 16%,var(--bg-secondary));border:1px solid var(--hub-color);color:var(--text-primary);margin-bottom:14px}
.hub-hero h1{font-family:Fredoka,'Baloo 2',cursive;font-size:clamp(1.8rem,5vw,2.6rem);line-height:1.1;margin:0 0 10px;color:var(--text-primary)}
.hub-hero h1 em{color:var(--hub-color);font-style:normal}
.hub-hero-sub{max-width:640px;margin:0 auto 16px;color:var(--text-secondary);font-size:1.02rem;line-height:1.6}
.hub-facts{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.hub-fact{font-size:.76rem;font-weight:800;padding:5px 12px;border-radius:999px;background:var(--bg-secondary);border:1.5px solid var(--border-lt);color:var(--text-secondary)}${spotlightCss ? '\n' + spotlightCss : ''}
.hub-filter{max-width:1100px;margin:12px auto 0;padding:0 20px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.hub-filter-label{font-size:.82rem;font-weight:800;color:var(--text-secondary)}
.hub-filter button{font:inherit;font-size:.82rem;font-weight:800;padding:7px 14px;border-radius:999px;border:1.5px solid var(--border-lt);background:var(--bg-secondary);color:var(--text-secondary);cursor:pointer}
.hub-filter button:hover{border-color:var(--teal)}
.hub-filter button[aria-pressed="true"]{background:var(--teal-dk);border-color:var(--teal-dk);color:#fff}
.hub-filter-count{font-size:.82rem;color:var(--text-secondary)}
.hub-say{max-width:820px;margin:18px auto 0;display:flex;gap:12px;align-items:flex-start;background:var(--bg-secondary);border:1.5px solid var(--teal);border-radius:14px;padding:14px 18px}
.hub-say--pip{border-color:var(--tan)}
.hub-say img{flex:0 0 38px;border-radius:50%}
.hub-say p{margin:0;font-size:.92rem;line-height:1.55;color:var(--text-primary)}
.hub-body{max-width:1100px;margin:0 auto;padding:8px 0}
.hub-section{padding:26px 20px 8px}
.hub-section[hidden]{display:none}
.hub-section .ws-section-head{align-items:flex-start}
.hub-section .ws-section-label{margin:0;font-family:Fredoka,'Baloo 2',cursive;font-size:clamp(1.2rem,3vw,1.5rem);color:var(--text-primary)}
.hub-section .ws-section-sub{margin:4px 0 0}
.hub-install{display:inline-flex;align-items:center;margin-top:8px;font-size:.74rem;font-weight:800;padding:4px 11px;border-radius:999px;background:var(--bg-tertiary);color:var(--text-primary);border:1.5px solid var(--border-lt)}
.hub-install--none{border-color:var(--teal)}
.hub-install--app{border-color:var(--tan)}
.courses-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:20px}
.course-card[hidden]{display:none}
.hub-quality{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px;min-width:0}
.hub-platform{display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;font-size:.64rem;font-weight:800;line-height:1.3;color:#fff}
.hub-platform--chromebook-friendly{background:#1f6b45}
.hub-platform--desktop-install-required{background:#8a5d17}
.hub-qbadge{display:inline-flex;flex-wrap:wrap;gap:2px;padding:3px 7px;border-radius:8px;background:var(--bg-secondary);border:1px solid var(--border-lt);font-size:.62rem;line-height:1.3;color:var(--text-secondary);min-width:0;overflow-wrap:anywhere}
.hub-qbadge b{font-weight:800;color:var(--teal-dk)}
.hub-stages{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
.hub-stage{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;background:var(--bg-tertiary);border:1px solid var(--border-lt);font-size:.62rem;font-weight:700;line-height:1.3;color:var(--text-primary)}
.hub-foot{max-width:820px;margin:26px auto 44px;padding:0 20px;text-align:center;color:var(--text-secondary)}
.hub-foot a{color:var(--teal);font-weight:800}
${legacyCss ? legacyCss + '\n' : ''}${pickerCss ? pickerCss + '\n' : ''}.hub-checkpoint{max-width:820px;margin:18px auto 0;padding:14px 18px;background:var(--bg-secondary);border:1.5px solid var(--border-lt);border-radius:12px}
.hub-checkpoint h2{font-family:Fredoka,'Baloo 2',cursive;font-size:1.15rem;margin:0 0 6px;color:var(--text-primary)}
.hub-checkpoint>p{margin:0 0 10px;font-size:.86rem;line-height:1.5;color:var(--text-secondary)}
.hp-skills{display:grid;gap:2px}
.hp-skill{display:flex;align-items:flex-start;gap:10px;padding:4px 0;font-size:.88rem;line-height:1.45;color:var(--text-primary);cursor:pointer}
.hp-skill input{flex:0 0 auto;width:18px;height:18px;margin-top:2px;accent-color:var(--teal-dk)}
.hp-next{margin:10px 0 0;padding-top:10px;border-top:1px solid var(--border-lt);font-size:.88rem;line-height:1.5;color:var(--text-secondary)}
.hp-next a{font-weight:800;color:var(--teal-dk)}
${setupCss ? setupCss + '\n' : ''}${panelCss ? panelCss + '\n' : ''}${readinessCss ? readinessCss + '\n' : ''}${spotlightCss ? '@media(min-width:820px){.hub-path-grid{grid-template-columns:repeat(3,1fr)}.hub-path-next-grid{grid-template-columns:1fr 1fr}}\n' : ''}@media(max-width:640px){.hub-say{flex-direction:column;align-items:center;text-align:center}${spotlightCss ? '.hub-cta-primary,.hub-cta-secondary{width:100%}.hub-path-card{padding:14px}.hub-path-num{flex-basis:34px;width:34px;height:34px;font-size:1rem}' : ''}}
</style>
${jsonld}
</head>
<body>
${marker('nav-content', readPartial('nav-content'))}

<main id="main-content">
  <nav class="hub-crumbs" aria-label="Breadcrumb">
    <a href="/workshop">All workshops</a> <span aria-hidden="true">/</span> ${esc(engine.name)}
  </nav>

  <section class="hub-hero" style="--hub-color:${engine.color}">
    <span class="hub-hero-badge"><span aria-hidden="true">${engine.emoji}</span> ${esc(engine.name)} engine hub</span>
    <h1>${heroTitle}</h1>
    <p class="hub-hero-sub">${esc(heroSub)}</p>
    <div class="hub-facts">
      <span class="hub-fact">${esc(band)}</span>
      <span class="hub-fact">${esc(id === 'stardew-valley' ? 'Free guides, paid game' : (engine.access || 'Free, no account'))}</span>
${extraFactsHtml ? extraFactsHtml + '\n' : ''}      <span class="hub-fact">${total} workshops</span>
      ${Array.isArray(engine.heroFacts) ? engine.heroFacts.map((f) => '<span class="hub-fact">' + esc(f) + '</span>').join('\n      ') : (hasApp ? '' : '<span class="hub-fact">Nothing to install</span>')}
    </div>
${heroCta}    ${engine.ageNote ? '<p class="hub-age-note">' + esc(engine.ageNote) + '</p>' : ''}
  </section>

${enginePicker ? enginePicker + '\n\n' : ''}${legacyNotice ? legacyNotice + '\n\n' : ''}${say('lumo', engine)}${getStarted ? '\n\n' + getStarted : ''}
${setupSection ? '\n' + setupSection + '\n' : ''}${spotlight ? '\n' + spotlight + '\n' : ''}${spotlight && checkpoint ? checkpoint + '\n' : ''}${spotlight && godotLab ? godotLab + '\n\n' : ''}${godotLadder ? godotLadder + '\n\n' : ''}${spotlight ? say('pip', engine) + '\n\n' : ''}
${ladder}

${spotlight ? '' : checkpoint}

${panelHtml ? panelHtml + '\n\n' : ''}${readiness ? readiness + '\n\n' : ''}${renderLibraryHead(engine)}${filterBar}

  <div class="hub-body">
${renderSections(engine, byId, mixedInstall)}
  </div>
${!spotlight && godotLab ? '\n' + godotLab + '\n' : ''}
  <p class="hub-foot">${engine.id === 'general' ? 'Every engine hub is listed above. For every individual workshop, visit the <a href="/workshop">full workshop hub</a>.' : 'Everything else, plus every other engine, lives in the <a href="/workshop">full workshop hub</a>.'} ${esc(engine.install)}</p>
</main>

${marker('footer-content', readPartial('footer-content'))}
<script defer src="/mascots.js"></script>
<script defer src="/feedback-widget.js"></script>
<script defer src="/jvds-funnel.js"></script>
<script defer src="/assets/js/engine-hub.js"></script>
${engine.checkpoint && engine.checkpoint.script ? '<script defer src="' + esc(engine.checkpoint.script) + '"></script>' : ''}
${labJs}</body>
</html>
`;

  return applyCsp(page);
}

function generate({ checkOnly = false, only = null } = {}) {
  const { config, byId } = load();
  const wanted = Array.isArray(only) && only.length ? new Set(only) : null;
  const results = [];
  for (const engine of config.engines) {
    if (wanted && !wanted.has(engine.id)) continue;
    const file = path.join(OUTDIR, 'engine-' + engine.id + '.html');
    let want = renderPage(engine, byId, config.engines);
    const have = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    // A2030: the engine hub is generated, so a stamped "Debug It" task would be
    // lost on the next build. Carry the existing block across regeneration; the
    // apply script owns its content.
    const debugBlock = have && have.match(/<!-- WS-DEBUG:START -->[\s\S]*?<!-- WS-DEBUG:END -->/);
    if (debugBlock && !want.includes('<!-- WS-DEBUG:START -->')) {
      want = want.replace(/<\/main>/, '\n\n' + debugBlock[0] + '\n</main>');
    }
    const changed = have !== want;
    if (changed && !checkOnly) fs.writeFileSync(file, want);
    results.push({ file: path.relative(ROOT, file).split(path.sep).join('/'), changed });
  }
  return results;
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const only = onlyArg
    ? onlyArg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean)
    : null;
  const results = generate({ checkOnly, only });
  const changed = results.filter((r) => r.changed);
  if (checkOnly) {
    if (changed.length) {
      console.log('  [FAIL] engine hub drift: ' + changed.map((r) => r.file).join(', '));
      console.log('         regenerate with node scripts/generate-engine-hubs.js');
      process.exit(1);
    }
    console.log('  [PASS] engine hubs in sync (' + results.length + ' page' + (results.length === 1 ? '' : 's') + ')');
    return;
  }
  console.log(changed.length
    ? '  [OK] wrote ' + changed.map((r) => r.file).join(', ')
    : '  [PASS] engine hubs already in sync (' + results.length + ')');
}

if (require.main === module) main();
module.exports = { generate };
