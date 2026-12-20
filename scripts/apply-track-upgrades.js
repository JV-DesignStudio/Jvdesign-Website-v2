#!/usr/bin/env node
/* scripts/apply-track-upgrades.js (A3930)
 * Stamps the track-upgrade components into the Scratch, GDevelop and
 * TinkerCAD workshop pages:
 *   - Scratch: unplugged planning-sheet callouts, block-preview script hooks,
 *     the Episode 6 hand-off to GDevelop or Godot 4 and the hub hand-off.
 *   - GDevelop: side-by-side event-sheet breakdowns, one-click starter asset
 *     pack buttons and the Godot 4 bridge block on the series hub.
 *   - TinkerCAD: visible Custom Name Keyring / Fidget Toy names, the Bambu and
 *     3D-print-ready checklist on every episode, the 3-part maker track hub
 *     section and the maker-track nav strip on the three linked episodes.
 *
 * Every block is wrapped in markers, so the script is idempotent.
 * Run: node scripts/apply-track-upgrades.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');
const BRIDGE = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'gdevelop-bridge.json'), 'utf8'));

const CSS_TAG = '<link rel="stylesheet" href="/assets/css/track-upgrades.css">';
const JS_TAG = '<script defer src="/assets/js/track-upgrades.js"></script>';

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureHeadCss(html) {
  if (html.includes('/assets/css/track-upgrades.css')) return html;
  const i = html.lastIndexOf('</head>');
  if (i < 0) return html;
  return html.slice(0, i) + CSS_TAG + '\n' + html.slice(i);
}

function ensureBodyScript(html) {
  if (html.includes('/assets/js/track-upgrades.js')) return html;
  const i = html.toLowerCase().lastIndexOf('</body>');
  if (i < 0) return html;
  return html.slice(0, i) + JS_TAG + '\n' + html.slice(i);
}

function placeBlock(html, start, end, inner, insertIdx) {
  const s = html.indexOf(start);
  if (s >= 0) {
    const e = html.indexOf(end, s + start.length);
    if (e >= 0) {
      return html.slice(0, s + start.length) + '\n' + inner + '\n' + html.slice(e);
    }
  }
  if (insertIdx < 0) return html;
  const before = html.slice(0, insertIdx).replace(/\s+$/, '');
  const after = html.slice(insertIdx).replace(/^\s+/, '');
  return before + '\n\n' + start + '\n' + inner + '\n' + end + '\n\n' + after;
}

function removeBlock(html, start, end) {
  const s = html.indexOf(start);
  if (s < 0) return { html, inner: null };
  const e = html.indexOf(end, s + start.length);
  if (e < 0) return { html, inner: null };
  const inner = html.slice(s + start.length, e).replace(/^\s+|\s+$/g, '');
  const before = html.slice(0, s).replace(/\s+$/, '');
  const after = html.slice(e + end.length).replace(/^\s+/, '');
  return { html: before + '\n\n' + after, inner };
}

function idxAfter(html, needle) {
  const i = html.indexOf(needle);
  return i < 0 ? -1 : i + needle.length;
}
function idxBefore(html, needle) {
  return html.indexOf(needle);
}

/* ---------------- Scratch ---------------- */

const SCRATCH_CANVAS = {
  'scratch-catch-workshop': { sheet: 'sheet-catch', ep: 'Episode 1: Fruit Catch' },
  'scratch-platformer-workshop': { sheet: 'sheet-platformer', ep: 'Episode 2: Platformer' },
  'scratch-quiz-workshop': { sheet: 'sheet-quiz', ep: 'Episode 3: Quiz' },
  'scratch-maze-workshop': { sheet: 'sheet-maze', ep: 'Episode 4: Maze' },
  'scratch-clicker-workshop': { sheet: 'sheet-clicker', ep: 'Episode 5: Idle Clicker' }
};

function scratchSheetsInner(slug, sheet, ep, lesson) {
  return [
    `<section class="ws-sheets" aria-labelledby="ws-sheets-title-${esc(slug)}" data-scratch-sheets="${esc(slug)}">`,
    '  <div class="ws-sheets-inner">',
    '    <div class="ws-sheets-body">',
    '      <p class="ws-sheets-kicker">Printable unplugged activity</p>',
    `      <p class="ws-sheets-title" id="ws-sheets-title-${esc(slug)}">Plan ${esc(ep.replace(/^Episode \d+: /, ''))} on paper first</p>`,
    `      <p class="ws-sheets-desc">Print the ${esc(ep)} planning sheet to plan your sprites, events and variables away from the screen. Every step below also shows clickable block preview cards: tap a block to see what it does in Scratch.</p>`,
    '    </div>',
    '    <div class="ws-sheets-actions">',
    `      <a class="tu-sheets-btn" href="run-sheets/scratch-unplugged-planning-sheets.html#${esc(sheet)}">Print the planning sheet</a>`,
    '      <a class="tu-sheets-btn" href="run-sheets/scratch-unplugged-planning-sheets.html">All six sheets</a>',
    '    </div>',
    '  </div>',
    '</section>'
  ].join('\n');
}

function hubSheetsInner() {
  const links = [
    ['sheet-catch', 'Fruit Catch'],
    ['sheet-platformer', 'Platformer'],
    ['sheet-quiz', 'Quiz'],
    ['sheet-maze', 'Maze'],
    ['sheet-clicker', 'Clicker'],
    ['sheet-story', 'Story']
  ].map(([id, label]) => `      <a class="tu-sheets-btn" href="run-sheets/scratch-unplugged-planning-sheets.html#${id}">${label} sheet</a>`).join('\n');
  return [
    '<section class="ws-sheets" aria-labelledby="ws-sheets-title-hub" data-scratch-sheets="hub">',
    '  <div class="ws-sheets-inner">',
    '    <div class="ws-sheets-body">',
    '      <p class="ws-sheets-kicker">Plan on paper or on a screen</p>',
    '      <p class="ws-sheets-title" id="ws-sheets-title-hub">Printable unplugged planning sheets and block previews</p>',
    '      <p class="ws-sheets-desc">Every episode now includes clickable block preview cards inside each step. Six printable planning activity sheets let you plan sprites, events and variables on paper before opening Scratch, with no computer needed for the planning.</p>',
    '    </div>',
    '    <div class="ws-sheets-actions">',
    links,
    '    </div>',
    '  </div>',
    '</section>'
  ].join('\n');
}

function storySheetsInner() {
  return [
    '<section class="ws-sheets" aria-labelledby="ws-sheets-title-story" data-scratch-sheets="scratch-story-workshop">',
    '  <div class="ws-sheets-inner">',
    '    <div class="ws-sheets-body">',
    '      <p class="ws-sheets-kicker">Printable unplugged activity</p>',
    '      <p class="ws-sheets-title" id="ws-sheets-title-story">Plan your branching story on paper first</p>',
    '      <p class="ws-sheets-desc">Print the Episode 6 planning sheet to map your scenes, choices and endings away from the screen. The block preview cards below show the Scratch blocks used in this story and what each one does.</p>',
    '    </div>',
    '    <div class="ws-sheets-actions">',
    '      <a class="tu-sheets-btn" href="run-sheets/scratch-unplugged-planning-sheets.html#sheet-story">Print the planning sheet</a>',
    '      <a class="tu-sheets-btn" href="run-sheets/scratch-unplugged-planning-sheets.html">All six sheets</a>',
    '    </div>',
    '  </div>',
    '</section>'
  ].join('\n');
}

function storyBlockPreviewInner() {
  const cards = [
    ['events', 'Events', 'when green flag clicked', 'Starts this script when the green flag is clicked.'],
    ['looks', 'Looks', 'switch backdrop to [Forest]', 'Changes the scene behind all the sprites.'],
    ['events', 'Events', 'when this sprite clicked', 'Starts a script when the player clicks the sprite.'],
    ['events', 'Events', 'broadcast [Path A]', 'Sends a message to every sprite so another script can start.'],
    ['events', 'Events', 'when I receive [Path A]', 'Starts a script when it hears a broadcast message.'],
    ['looks', 'Looks', 'say [Welcome, traveller!] for 2 seconds', 'Shows a speech bubble above the sprite.'],
    ['control', 'Control', 'if &lt;choice = 1&gt; then', 'Only runs the blocks inside when the condition in the hexagon is true.'],
    ['looks', 'Looks', 'switch costume to [happy]', 'Changes which costume the sprite is showing.'],
    ['sound', 'Sound', 'play sound [Mystery] until done', 'Plays a sound from the Sounds tab and waits for it to finish.']
  ];
  return [
    '<section class="sbp-section" aria-labelledby="sbp-story-title" data-sbp-static="scratch-story-workshop">',
    '  <div class="sbp-card">',
    '    <h2 id="sbp-story-title">Block preview: the blocks in this story</h2>',
    '    <p>Tap or click each block card to see what it does in Scratch. Use the colour to spot the block group when you open Scratch.</p>',
    '    <div class="sbp-list">',
    cards.map(([cat, label, code, explain]) =>
      `      <details class="sbp-block sbp-cat-${cat}"><summary><span class="sbp-cat">${label}</span><span class="sbp-code">${code}</span></summary><p class="sbp-explain">${explain}</p></details>`
    ).join('\n'),
    '    </div>',
    '  </div>',
    '</section>'
  ].join('\n');
}

function handoffInner() {
  return [
    '<section class="ws-handoff" aria-labelledby="ws-handoff-title" data-workshop-handoff="scratch-story-workshop">',
    '  <div class="ws-handoff-inner">',
    '    <p class="ws-handoff-kicker"><img src="/assets/mascots/echo-badge.webp" alt="" width="22" height="22" loading="lazy"> Echo\'s next step</p>',
    '    <h2 class="ws-handoff-title" id="ws-handoff-title">Finished Episode 6? Take the next step beyond Scratch</h2>',
    '    <p class="ws-handoff-intro">You now know events, variables, loops, conditions and dialogue. Scratch keeps those ideas in blocks, and every game engine uses the same ideas. Pick the bridge that fits you next.</p>',
    '    <div class="ws-handoff-grid">',
    '      <a class="ws-handoff-card ws-handoff-card--gdevelop" href="my-first-gdevelop-game.html">',
    '        <span class="ws-handoff-name">Try GDevelop next</span>',
    '        <span class="ws-handoff-desc">The visual no-code bridge to Godot 4. Events still look like blocks, each workshop shows the same idea in Godot 4 code and every lesson has a one-click starter asset pack.</span>',
    '        <span class="ws-handoff-cta">Open My First GDevelop Game &rarr;</span>',
    '      </a>',
    '      <a class="ws-handoff-card ws-handoff-card--godot" href="engine-godot.html">',
    '        <span class="ws-handoff-name">Try Godot 4 next</span>',
    '        <span class="ws-handoff-desc">Type real GDScript and build 2D or 3D games. Free, nothing to install, and the full ladder starts with a first game in the browser.</span>',
    '        <span class="ws-handoff-cta">Open the Godot 4 engine hub &rarr;</span>',
    '      </a>',
    '    </div>',
    '    <p class="ws-handoff-note">Not sure which one? <a href="start-here.html">Start Here</a> compares both paths. Explore every GDevelop workshop in the <a href="engine-gdevelop.html">GDevelop hub</a> or the Godot ladder in the <a href="engine-godot.html">Godot hub</a>.</p>',
    '  </div>',
    '</section>'
  ].join('\n');
}

function hubHandoffInner() {
  return [
    '<section class="ws-handoff" aria-labelledby="ws-handoff-hub-title" data-workshop-handoff="my-first-scratch-game">',
    '  <div class="ws-handoff-inner">',
    '    <p class="ws-handoff-kicker">After Episode 6</p>',
    '    <h2 class="ws-handoff-title" id="ws-handoff-hub-title">Finished the Scratch series? Choose your next engine</h2>',
    '    <p class="ws-handoff-intro">The six Scratch episodes teach the same ideas every game engine uses. When you finish Episode 6, move to GDevelop for a visual no-code bridge or Godot 4 to start typing real game code.</p>',
    '    <div class="ws-handoff-grid">',
    '      <a class="ws-handoff-card ws-handoff-card--gdevelop" href="engine-gdevelop.html">',
    '        <span class="ws-handoff-name">GDevelop: the visual bridge</span>',
    '        <span class="ws-handoff-desc">Drag events side by side, browse event-sheet breakdowns and download a one-click starter asset pack.</span>',
    '        <span class="ws-handoff-cta">Open the GDevelop hub &rarr;</span>',
    '      </a>',
    '      <a class="ws-handoff-card ws-handoff-card--godot" href="engine-godot.html">',
    '        <span class="ws-handoff-name">Godot 4: the next ladder</span>',
    '        <span class="ws-handoff-desc">Follow the free three-tier Godot ladder and build 2D or 3D games with real GDScript.</span>',
    '        <span class="ws-handoff-cta">Open the Godot hub &rarr;</span>',
    '      </a>',
    '    </div>',
    '    <p class="ws-handoff-note">Episode 6 has the full hand-off prompt. <a href="scratch-story-workshop.html">Open Episode 6</a>.</p>',
    '  </div>',
    '</section>'
  ].join('\n');
}

/* ---------------- GDevelop ---------------- */

function eventsheetInner(slug, lesson) {
  const rows = lesson.rows.map(function (row) {
    const acts = row.then.map(function (a) { return `<code>${esc(a)}</code>`; }).join('');
    return `        <div class="es-row"><div class="es-cond">${esc(row.when)}</div><div class="es-act">${acts}</div></div>`;
  }).join('\n');
  return [
    `<section class="ws-eventsheet" aria-labelledby="ws-eventsheet-title-${esc(slug)}" data-workshop-eventsheet="${esc(slug)}">`,
    '  <div class="ws-eventsheet-inner">',
    '    <p class="ws-eventsheet-kicker">🧭 GDevelop to Godot 4 bridge</p>',
    `    <h2 class="ws-eventsheet-title" id="ws-eventsheet-title-${esc(slug)}">Same idea, two ways: event sheet and Godot 4</h2>`,
    `    <p class="ws-eventsheet-intro">${esc(BRIDGE.bridge.headline)}. ${esc(BRIDGE.bridge.blurb)} Example event: <strong>${esc(lesson.eventName)}</strong>.</p>`,
    '    <div class="ws-eventsheet-grid">',
    '      <div class="es-sheet" role="group" aria-label="GDevelop event sheet example">',
    '        <p class="es-title">GDevelop event sheet</p>',
    '        <div class="es-row es-row--head"><span>When (conditions)</span><span>Then (actions)</span></div>',
    rows,
    '      </div>',
    '      <div class="es-godot">',
    '        <p class="es-title">Same idea in Godot 4</p>',
    `        <pre class="es-code"><code>${esc(lesson.godot)}</code></pre>`,
    '        <p class="es-note">When you are ready to type code, this is the same event in GDScript. The starter asset pack includes these bridge notes.</p>',
    '      </div>',
    '    </div>',
    '  </div>',
    '</section>'
  ].join('\n');
}

function packInner(slug, lesson) {
  return [
    `<section class="tu-pack" aria-labelledby="tu-pack-title-${esc(slug)}" data-gdevelop-pack="${esc(slug)}">`,
    '  <div class="tu-pack-inner">',
    '    <div class="tu-pack-body">',
    '      <p class="tu-pack-kicker">📦 One-click starter asset pack</p>',
    `      <h2 class="tu-pack-title" id="tu-pack-title-${esc(slug)}">${esc(lesson.packName)}</h2>`,
    '      <p class="tu-pack-desc">Download the starter project, ready-made SVG sprite shapes, the event-sheet bridge notes and a short README in one zip. Unzip, open the project in the free GDevelop editor and follow the steps.</p>',
    '    </div>',
    '    <div class="tu-pack-actions">',
    `      <a class="tu-pack-btn" href="/downloads/${esc(slug)}-asset-pack.zip" download>Download the starter asset pack (.zip)</a>`,
    `      <a class="tu-pack-link" href="/downloads/${esc(slug)}-starter.json" download>Starter project only (.json)</a>`,
    '    </div>',
    '  </div>',
    '</section>'
  ].join('\n');
}

function gdBridgeInner() {
  return [
    '<section class="ws-eventsheet" aria-labelledby="ws-gd-bridge-title" data-gdevelop-bridge="my-first-gdevelop-game">',
    '  <div class="ws-eventsheet-inner">',
    '    <p class="ws-eventsheet-kicker">🎯 GDevelop is the visual no-code bridge to Godot 4</p>',
    '    <h2 class="ws-eventsheet-title" id="ws-gd-bridge-title">Start with events. Step up to Godot 4 when you are ready.</h2>',
    '    <p class="ws-eventsheet-intro">GDevelop puts the condition and the action side by side, so you can see the logic before you type it. Every episode shows the same idea as a Godot 4 code example, and every lesson page has a one-click starter asset pack with a starter project and sprite shapes.</p>',
    '    <div class="es-row es-row--head" aria-hidden="true"><span>In GDevelop</span><span>In Godot 4</span></div>',
    '    <div class="es-row"><div class="es-cond">When Space is pressed and the player is on the floor, jump.</div><div class="es-act"><code>if Input.is_action_just_pressed("ui_accept") and is_on_floor():\n    velocity.y = -jump_force</code></div></div>',
    '    <div class="es-row"><div class="es-cond">When the bullet touches an enemy, add 1 to the score.</div><div class="es-act"><code>if bullet.overlaps_area(enemy):\n    score += 1</code></div></div>',
    '    <p class="ws-handoff-note"><a href="engine-gdevelop.html">GDevelop engine hub</a> &middot; <a href="engine-godot.html">Godot 4 engine hub</a> &middot; <a href="start-here.html">Compare both paths in Start Here</a></p>',
    '  </div>',
    '</section>'
  ].join('\n');
}

/* ---------------- TinkerCAD ---------------- */

function printCheckInner(slug) {
  return [
    `<section class="ws-print-check" aria-labelledby="ws-print-check-title" data-workshop-print-check="${esc(slug)}">`,
    '  <div class="ws-print-check-inner">',
    '    <p class="ws-print-check-kicker">🖨️ Bambu and 3D-print-ready checklist</p>',
    '    <h2 class="ws-print-check-title" id="ws-print-check-title">Check this before you export an STL</h2>',
    '    <p class="ws-print-check-intro">Run through this list before you send your model to a Bambu printer or a 3D-print service. Tick each box as you check it in TinkerCAD.</p>',
    '    <ul class="ws-print-check-list">',
    '      <li><label><input type="checkbox"> <span><strong>Flat build plate contact.</strong> The bottom face sits flat on the workplane and no part of the model hangs below it, so the first layer sticks to the build plate.</span></label></li>',
    '      <li><label><input type="checkbox"> <span><strong>Overhang angles.</strong> Keep overhangs at 45 degrees or less, or turn a steep overhang into a step or a slope so a Bambu printer can print it cleanly without messy droops.</span></label></li>',
    '      <li><label><input type="checkbox"> <span><strong>Minimum wall thickness.</strong> Make every wall at least 1.2 mm thick, about three 0.4 mm nozzle lines, so it prints strong and does not snap.</span></label></li>',
    '      <li><label><input type="checkbox"> <span><strong>Export the STL.</strong> In TinkerCAD choose Export, pick STL and download the file. Open it in Bambu Studio or another slicer and check the preview before you print.</span></label></li>',
    '    </ul>',
    '    <p class="ws-print-check-note">New to printing? Follow the <a href="tinkercad-maker-track.html">3-part maker track</a> for a guided path from keyring to desk organiser, or open the <a href="tinkercad-cheatsheet.html">Tinkercad cheat sheet</a>.</p>',
    '  </div>',
    '</section>'
  ].join('\n');
}

const MAKER_LINKS = [
  ['tinkercad-ep7-keychain', 'tinkercad-ep7-keychain.html', '1. Custom Name Keyring'],
  ['tinkercad-ep1-spinner', 'tinkercad-ep1-spinner.html', '2. Fidget Toy'],
  ['tinkercad-desk-organiser', 'tinkercad-desk-organiser.html', '3. Desk Organiser']
];

function makerNavInner(slug) {
  const links = MAKER_LINKS.map(function (item) {
    const current = item[0] === slug ? ' aria-current="page"' : '';
    return `  <a href="${item[1]}"${current}>${esc(item[2])}</a>`;
  }).join('\n');
  return [
    '<nav class="tu-maker-nav" aria-label="3-part maker track">',
    '  <span class="tu-maker-nav-label">🖨️ 3-part maker track</span>',
    '  <a href="tinkercad-maker-track.html">Track hub</a>',
    links,
    '</nav>'
  ].join('\n');
}

function makerHubInner() {
  const cards = [
    ['tinkercad-ep7-keychain.html', 'Episode 1 · Text and holes', 'Custom Name Keyring', 'Add your name with text, turn it into a tag, cut a ring hole and export an STL ready to print.', 'Build the Custom Name Keyring &rarr;'],
    ['tinkercad-ep1-spinner.html', 'Episode 2 · Balance and weight', 'Fidget Toy', 'Combine shapes into a balanced fidget toy, add a centre hole and make sure it sits flat for printing.', 'Build the Fidget Toy &rarr;'],
    ['tinkercad-desk-organiser.html', 'Episode 3 · Bigger build', 'Desk Organiser', 'Make a tray with dividers, pen pots and a phone slot, then export your Bambu-ready STL.', 'Build the Desk Organiser &rarr;']
  ].map(function (c) {
    return [
      `      <a class="mt-card" href="${c[0]}">`,
      `        <span class="mt-num">${esc(c[1])}</span>`,
      `        <span class="mt-name">${esc(c[2])}</span>`,
      `        <span class="mt-desc">${esc(c[3])}</span>`,
      `        <span class="mt-cta">${c[4]}</span>`,
      '      </a>'
    ].join('\n');
  }).join('\n');
  return [
    '<section class="maker-track" aria-labelledby="maker-track-title" data-tinkercad-maker-hub="1">',
    '  <div class="maker-track-inner">',
    '    <p class="maker-track-kicker">🖨️ 3-part maker track</p>',
    '    <h2 class="maker-track-title" id="maker-track-title">From first model to a Bambu-ready STL</h2>',
    '    <p class="maker-track-desc">Follow the three linked maker episodes in order, or jump to the one you need. Each episode ends with an STL export step and the same Bambu and 3D-print-ready checklist covering flat build plate contact, overhang angles and minimum wall thickness.</p>',
    '    <div class="mt-grid">',
    cards,
    '    </div>',
    '    <p class="ws-print-check-note"><a href="tinkercad-maker-track.html">Open the 3-part maker track hub</a> for the full route, STL export guide and print-ready checklist.</p>',
    '  </div>',
    '</section>'
  ].join('\n');
}

function applyRenames(html, slug) {
  if (slug === 'tinkercad-ep1-spinner') {
    return html
      .replace(/Fidget Spinner/g, 'Fidget Toy')
      .replace(/fidget spinner/g, 'fidget toy');
  }
  if (slug === 'tinkercad-ep7-keychain') {
    return html
      .replace(/Custom Keychain/g, 'Custom Name Keyring')
      .replace(/custom keychain/g, 'custom name keyring')
      .replace(/Design a personalized keychain with your name in TinkerCAD/g, 'Design a personalized name keyring with your name in TinkerCAD')
      .replace(/Design a personalized keychain/g, 'Design a personalized name keyring');
  }
  return html;
}

/* ---------------- driver ---------------- */

function readPage(file) { return fs.readFileSync(path.join(ROOT, file), 'utf8'); }

let changed = 0;
let stale = [];
const touched = [];

function commit(file, next, original) {
  if (next === original) return;
  touched.push(file);
  if (CHECK) { stale.push(file); return; }
  fs.writeFileSync(path.join(ROOT, file), next);
  changed++;
}

/* Scratch canvas lessons */
for (const slug of Object.keys(SCRATCH_CANVAS)) {
  const meta = SCRATCH_CANVAS[slug];
  const file = 'workshops/' + slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = ensureBodyScript(html);
  html = placeBlock(html, '<!-- WS-SCRATCH-SHEETS:START -->', '<!-- WS-SCRATCH-SHEETS:END -->',
    scratchSheetsInner(slug, meta.sheet, meta.ep, null), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  commit(file, html, original);
}

/* Scratch story page: sheet callout, static block previews and Episode 6 hand-off */
{
  const file = 'workshops/scratch-story-workshop.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-SCRATCH-SHEETS:START -->', '<!-- WS-SCRATCH-SHEETS:END -->',
    storySheetsInner(), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  html = placeBlock(html, '<!-- WS-SBP-STATIC:START -->', '<!-- WS-SBP-STATIC:END -->',
    storyBlockPreviewInner(), idxAfter(html, '<main class="workshop" id="workshopMain">'));
  html = placeBlock(html, '<!-- WS-HANDOFF:START -->', '<!-- WS-HANDOFF:END -->',
    handoffInner(), idxBefore(html, '<!-- WS-NEXT:START -->'));
  commit(file, html, original);
}

/* Scratch hub page: sheets and hand-off */
{
  const file = 'workshops/my-first-scratch-game.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-SCRATCH-SHEETS-HUB:START -->', '<!-- WS-SCRATCH-SHEETS-HUB:END -->',
    hubSheetsInner(), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  html = placeBlock(html, '<!-- WS-HANDOFF-HUB:START -->', '<!-- WS-HANDOFF-HUB:END -->',
    hubHandoffInner(), idxBefore(html, '<!-- DEV TOOLS STRIP -->'));
  commit(file, html, original);
}

/* GDevelop lessons: event-sheet bridge, starter asset pack and release order */
for (const slug of Object.keys(BRIDGE.lessons)) {
  const lesson = BRIDGE.lessons[slug];
  const file = 'workshops/' + slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);

  const rel = removeBlock(html, '<!-- WS-RELEASE:START -->', '<!-- WS-RELEASE:END -->');
  const releaseInner = rel.inner;
  html = rel.html;
  html = removeBlock(html, '<!-- WS-EVENTSHEET:START -->', '<!-- WS-EVENTSHEET:END -->').html;
  html = removeBlock(html, '<!-- WS-GD-PACK:START -->', '<!-- WS-GD-PACK:END -->').html;

  let anchor = idxAfter(html, '<!-- WS-LOGIC:END -->');
  if (anchor < 0) anchor = idxAfter(html, '<!-- WS-OUTCOME:END -->');
  html = placeBlock(html, '<!-- WS-EVENTSHEET:START -->', '<!-- WS-EVENTSHEET:END -->',
    eventsheetInner(slug, lesson), anchor);
  html = placeBlock(html, '<!-- WS-GD-PACK:START -->', '<!-- WS-GD-PACK:END -->',
    packInner(slug, lesson), idxAfter(html, '<!-- WS-EVENTSHEET:END -->'));
  if (releaseInner) {
    html = placeBlock(html, '<!-- WS-RELEASE:START -->', '<!-- WS-RELEASE:END -->',
      releaseInner, idxAfter(html, '<!-- WS-GD-PACK:END -->'));
  }
  commit(file, html, original);
}

/* GDevelop hub page: bridge block and hero sub update */
{
  const file = 'workshops/my-first-gdevelop-game.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = placeBlock(html, '<!-- WS-GD-BRIDGE:START -->', '<!-- WS-GD-BRIDGE:END -->',
    gdBridgeInner(), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  html = html.replace(
    'GDevelop uses visual event blocks just snap them together. Each workshop takes about 1-2 hours.',
    'GDevelop is the visual no-code bridge to Godot 4: snap visual events together now, then move to typed code when you are ready. Each workshop takes about 1-2 hours.'
  );
  commit(file, html, original);
}

/* TinkerCAD episodes: names, print-ready checklist and maker-track nav */
const TINKER_EPISODES = [
  'tinkercad-ep1-spinner',
  'tinkercad-ep2-popit',
  'tinkercad-ep3-blocks',
  'tinkercad-ep4-pattern',
  'tinkercad-ep5-phonestand',
  'tinkercad-ep6-marblerun',
  'tinkercad-ep7-keychain',
  'tinkercad-ep8-shapes',
  'tinkercad-desk-organiser'
];

for (const slug of TINKER_EPISODES) {
  const file = 'workshops/' + slug + '.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = applyRenames(html, slug);
  let printAnchor = html.indexOf('<!-- WS-PRINT-CHECK:START -->');
  if (printAnchor < 0) {
    printAnchor = idxBefore(html, '<div class="finish-banner" id="finishBanner">');
    if (printAnchor < 0) printAnchor = idxBefore(html, '</main>');
  }
  html = placeBlock(html, '<!-- WS-PRINT-CHECK:START -->', '<!-- WS-PRINT-CHECK:END -->',
    printCheckInner(slug), printAnchor);
  if (slug === 'tinkercad-ep1-spinner' || slug === 'tinkercad-ep7-keychain' || slug === 'tinkercad-desk-organiser') {
    let navAnchor = html.indexOf('<!-- WS-MAKER-NAV:START -->');
    if (navAnchor < 0) {
      navAnchor = idxBefore(html, '<!-- WS-NEXT:START -->');
      if (navAnchor < 0) navAnchor = idxBefore(html, '<!-- WS-PRINT-CHECK:START -->');
    }
    html = placeBlock(html, '<!-- WS-MAKER-NAV:START -->', '<!-- WS-MAKER-NAV:END -->',
      makerNavInner(slug), navAnchor);
  }
  commit(file, html, original);
}

/* TinkerCAD series hub: renamed cards and the 3-part maker track section */
{
  const file = 'workshops/my-first-3d-prints-fidget-toy.html';
  const original = readPage(file);
  let html = original;
  html = ensureHeadCss(html);
  html = html
    .replace(/Your First Design: Simple Spinner/g, 'Fidget Toy: Your First Design')
    .replace(/Custom Keychain: Add Your Name/g, 'Custom Name Keyring: Add Your Name');
  html = placeBlock(html, '<!-- WS-MAKER-HUB:START -->', '<!-- WS-MAKER-HUB:END -->',
    makerHubInner(), idxAfter(html, '<!-- WS-OUTCOME:END -->'));
  commit(file, html, original);
}

/* New pages: ensure CSS markers are filled if the page uses them */
for (const slug of ['tinkercad-desk-organiser', 'tinkercad-maker-track']) {
  const file = 'workshops/' + slug + '.html';
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  const original = readPage(file);
  let html = ensureHeadCss(original);
  if (slug === 'tinkercad-desk-organiser') {
    let printAnchor = html.indexOf('<!-- WS-PRINT-CHECK:START -->');
    if (printAnchor < 0) printAnchor = idxBefore(html, '</main>');
    html = placeBlock(html, '<!-- WS-PRINT-CHECK:START -->', '<!-- WS-PRINT-CHECK:END -->',
      printCheckInner(slug), printAnchor);
  }
  commit(file, html, original);
}

if (CHECK) {
  if (stale.length) {
    console.log('track upgrades: ' + stale.length + ' file(s) out of date: ' + stale.join(', '));
    process.exit(1);
  }
  console.log('track upgrades: all files in sync (' + touched.length + ' touched this run)');
} else {
  console.log('track upgrades: updated ' + changed + ' file(s)');
}
