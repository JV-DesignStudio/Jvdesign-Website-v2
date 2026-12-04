#!/usr/bin/env node
/**
 * validate-workshop-extras.js
 * Coverage report for Boot.dev-beater extras across ALL workshop pages.
 *
 * For pages WITH extras.js: verifies wiring (script tag, share card,
 * 5 Moves, minimap if Unity series).
 * For pages WITHOUT extras.js: lists them as not yet upgraded.
 *
 * Usage: node scripts/validate-workshop-extras.js [--all]
 *   --all  also print every un-upgraded page (default: summary only)
 */

const fs   = require('fs');
const path = require('path');

const SHOW_ALL = process.argv.includes('--all');
const WORKSHOPS = path.join(__dirname, '..', 'workshops');

// ── Series grouping ──────────────────────────────────────────────────────────
// Order matters: more specific patterns first.
const SERIES = [
  { name: 'Unity: My First Unity Game', prefix: /^unity-/,            extras: true  },
  { name: 'Java Arcade',                prefix: /^java-/,              extras: false },
  { name: 'C++ Arcade',                 prefix: /^cpp-/,               extras: false },
  { name: 'Godot',                      prefix: /^godot-/,             extras: false },
  { name: 'Stardew Clone',              prefix: /^stardew-/,           extras: false },
  { name: 'Terraria Clone',             prefix: /^terraria-/,          extras: false },
  { name: 'Mugen',                      prefix: /^mugen-/,             extras: false },
  { name: 'OpenRCT2',                   prefix: /^openrct2-/,          extras: false },
  { name: 'Scratch',                    prefix: /^scratch-/,           extras: false },
  { name: 'Rust Throne',                prefix: /^rust-/,              extras: false },
  { name: 'Sci-Fi Runner',              prefix: /^sci-fi-runner/,      extras: false },
  { name: 'Space Invaders',             prefix: /^space.invaders|^space_invaders/, extras: false },
  { name: 'Diablo Clone',               prefix: /^diablo-/,            extras: false },
  { name: 'Other',                      prefix: /./,                   extras: false },
];

// ── Collect all HTML files ───────────────────────────────────────────────────
const files = fs.readdirSync(WORKSHOPS)
  .filter(f => f.endsWith('.html'))
  .sort();

// ── Per-file checks ──────────────────────────────────────────────────────────
function checkFile(filename) {
  const html = fs.readFileSync(path.join(WORKSHOPS, filename), 'utf8');

  // Detect extras.js reference in this file
  const extrasMatch = html.match(/src="([^"]*-extras\.js)"/);
  if (!extrasMatch) return { hasExtras: false };

  const extrasFile = extrasMatch[1];
  const extrasPath = path.join(WORKSHOPS, extrasFile);
  const fails = [];

  // Script file exists?
  if (!fs.existsSync(extrasPath)) {
    fails.push(`${extrasFile} referenced but not found on disk`);
    return { hasExtras: true, extrasFile, fails };
  }

  const extras = fs.readFileSync(extrasPath, 'utf8');

  // Share card IDs
  for (const id of ['shareCardBtn', 'shareCardOut', 'shareCardText', 'shareCardCopy']) {
    if (!html.includes(`id="${id}"`)) fails.push(`missing #${id}`);
  }

  // 5 Moves targets
  if (!html.includes('ws-release-stage')) {
    fails.push('no .ws-release-stage for 5 Moves ticks');
  }

  // localStorage key unique to this page
  if (!extras.includes('jvds-5moves-')) {
    fails.push('extras.js: no jvds-5moves-* localStorage key');
  }

  // INSIGHTS object present
  if (!extras.includes('var INSIGHTS')) {
    fails.push('extras.js: no INSIGHTS fold-outs');
  }

  // Engine check
  const isSteps  = html.includes('function renderStep');
  const isStatic = html.includes('class="step-card');
  if (isSteps && !extras.includes('window.renderStep')) {
    fails.push('STEPS engine: window.renderStep monkey-patch missing');
  }
  if (isStatic && !extras.includes('step-card[data-step]')) {
    fails.push('Static engine: step-card[data-step] selector missing');
  }

  // Time pill
  if (!html.includes('p-time')) fails.push('missing time pill (p-time)');

  return { hasExtras: true, extrasFile, fails };
}

// ── Group and report ─────────────────────────────────────────────────────────
let totalPages = 0, withExtras = 0, withExtrasFail = 0, withoutExtras = 0;

const seriesMap = {};
for (const s of SERIES) seriesMap[s.name] = { pages: [], upgraded: [], failed: [] };

for (const filename of files) {
  totalPages++;
  const series = SERIES.find(s => s.prefix.test(filename));
  const name   = series ? series.name : 'Other';

  const result = checkFile(filename);

  seriesMap[name].pages.push(filename);

  if (result.hasExtras) {
    withExtras++;
    if (result.fails && result.fails.length) {
      withExtrasFail++;
      seriesMap[name].failed.push({ filename, extrasFile: result.extrasFile, fails: result.fails });
    } else {
      seriesMap[name].upgraded.push(filename);
    }
  } else {
    withoutExtras++;
  }
}

// ── Print ────────────────────────────────────────────────────────────────────
console.log('='.repeat(60));
console.log('  Workshop Boot.dev-beater extras coverage report');
console.log('='.repeat(60));

for (const s of SERIES) {
  const g = seriesMap[s.name];
  if (g.pages.length === 0) continue;

  const upgradedCount = g.upgraded.length + g.failed.length;
  const icon = g.failed.length   ? '❌'
              : upgradedCount > 0 ? '✅'
              :                     '⬜';

  console.log(`\n${icon} ${s.name}  (${upgradedCount}/${g.pages.length} upgraded)`);

  for (const { filename, extrasFile, fails } of g.failed) {
    console.log(`  ❌ ${filename} → ${extrasFile}`);
    for (const f of fails) console.log(`       ↳ ${f}`);
  }

  for (const filename of g.upgraded) {
    console.log(`  ✅ ${filename}`);
  }

  if (SHOW_ALL) {
    const notUpgraded = g.pages.filter(p =>
      !g.upgraded.includes(p) && !g.failed.find(x => x.filename === p));
    for (const f of notUpgraded) console.log(`  ⬜ ${f}`);
  } else {
    const notUpgraded = g.pages.filter(p =>
      !g.upgraded.includes(p) && !g.failed.find(x => x.filename === p));
    if (notUpgraded.length) {
      console.log(`  ⬜ ${notUpgraded.length} page(s) not yet upgraded`);
    }
  }
}

console.log('\n' + '='.repeat(60));
console.log(`  Total: ${totalPages} pages`);
console.log(`  With extras.js:    ${withExtras} (${withExtrasFail} failing checks)`);
console.log(`  Without extras.js: ${withoutExtras}`);
console.log('='.repeat(60));

if (withExtrasFail > 0) {
  console.log('\n❌ Wiring errors found - fix before shipping.');
  process.exit(1);
} else {
  console.log('\n✅ All upgraded pages pass wiring checks.');
  process.exit(0);
}
