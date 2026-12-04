#!/usr/bin/env node
// A3232: Add time-estimate pills to workshop pages missing one.
// Run from Jvdesign-Website-v2/:  node scripts/add-time-pills.js
// Add --apply to write changes (default: dry-run only).
//
// Strategy:
//   1. Step count: data-workshop-total / data-steps-total attr, OR tag: count in STEPS array.
//   2. Min/step: Unreal=6, Modding/3D=8, everything else=5.
//   3. Hub pages (my-first-*) always SKIP  -  no single time estimate.
//   4. Pages with no detectable step count -> SKIP (listed for manual review).
//   5. Inject <span class="pill p-time">⏱ ~X min</span> before </div> of hero-pills.

const fs   = require('fs');
const path = require('path');

const APPLY    = process.argv.includes('--apply');
const DIR      = path.join(__dirname, '..', 'workshops');

const PILL_RE  = /class="pill\s+p-time"/;
const HERO_RE  = /class="hero-pills"/;

/** Extract step count from page HTML. Returns number or null. */
function getStepCount(html) {
  // 1. Explicit attribute
  const m1 = html.match(/data-workshop-total=["'](\d+)["']/);
  if (m1) return parseInt(m1[1], 10);
  const m2 = html.match(/data-steps-total=["'](\d+)["']/);
  if (m2) return parseInt(m2[1], 10);

  // 2. STEPS array  -  find the array and count {tag: entries inside it
  const arrMatch = html.match(/const STEPS\s*=\s*\[/);
  if (!arrMatch) return null;

  const start = html.indexOf(arrMatch[0]);
  const arrStart = start + arrMatch[0].length - 1; // position of '['
  let depth = 0, i = arrStart;
  while (i < html.length) {
    const ch = html[i];
    if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') { depth--; if (depth === 0) break; }
    i++;
  }
  const section = html.slice(arrStart, i + 1);
  const count = (section.match(/\btag\s*:/g) || []).length;
  return count > 0 ? count : null;
}

/** Minutes per step based on page content. */
function minsPerStep(filename, html) {
  const f = filename.toLowerCase();
  if (/unreal/.test(f))                    return 6;  // Blueprint visual scripting
  if (/modding|openrct2/.test(f))          return 8;
  if (/blender|3d-model|3d-print/.test(f)) return 8;
  if (/\bmodding\b/i.test(html.slice(0, 2000))) return 8;
  return 5;
}

/** Round to nearest 5 min; floor to 5 min minimum. */
function roundMins(raw) {
  return Math.max(5, Math.round(raw / 5) * 5);
}

const files = fs.readdirSync(DIR)
  .filter(f => f.endsWith('.html'))
  .sort();

const skips   = [];
const changes = [];
const errors  = [];

for (const file of files) {
  const fpath = path.join(DIR, file);
  const html  = fs.readFileSync(fpath, 'utf8');

  if (!HERO_RE.test(html)) continue;    // no hero-pills div at all  -  not in scope
  if (PILL_RE.test(html))  continue;    // already has p-time

  // Hub / series-index pages never get a single time estimate
  if (/^my-first-/.test(file)) {
    skips.push({ file, reason: 'hub page  -  no single step count' });
    continue;
  }

  const steps = getStepCount(html);
  if (!steps) {
    skips.push({ file, reason: 'no step count found (data-workshop-total / STEPS array missing or empty)' });
    continue;
  }

  const mps     = minsPerStep(file, html);
  const rawMins = steps * mps;
  const mins    = roundMins(rawMins);
  const pill    = `<span class="pill p-time">⏱ ~${mins} min</span>`;

  // Insert the pill just before the closing </div> of the hero-pills block.
  // Regex captures: content of div, then (indent)(</div>)
  const heroBlockRe = /(class="hero-pills"[\s\S]*?)(\n(\s*)<\/div>)/;
  const heroMatch   = html.match(heroBlockRe);
  if (!heroMatch) { errors.push({ file, reason: 'could not match hero-pills closing </div>' }); continue; }

  const pillIndent = heroMatch[3] + '  '; // </div> indent + 2 spaces
  const newHtml    = html.replace(heroBlockRe,
    `$1\n${pillIndent}${pill}$2`);

  changes.push({ file, steps, mps, mins, pill });

  if (APPLY) {
    fs.writeFileSync(fpath, newHtml, 'utf8');
  }
}

// ── Report ────────────────────────────────────────────────────────────────────
console.log('\n=== A3232: Time Estimate Pills ===');
console.log(`Mode: ${APPLY ? 'APPLY (files written)' : 'DRY RUN (--apply to write)'}\n`);

if (changes.length) {
  console.log(`CHANGED (${changes.length}):`);
  for (const c of changes) {
    console.log(`  ${APPLY ? '✓' : '~'} ${c.file.padEnd(50)} ${c.steps} steps × ${c.mps} min = ~${c.mins} min`);
  }
} else {
  console.log('No pages to update.');
}

if (skips.length) {
  console.log(`\nSKIP (${skips.length})  -  manual review needed:`);
  for (const s of skips) {
    console.log(`  - ${s.file.padEnd(50)} ${s.reason}`);
  }
}

if (errors.length) {
  console.log(`\nERRORS (${errors.length}):`);
  for (const e of errors) {
    console.log(`  ! ${e.file}: ${e.reason}`);
  }
}

console.log('');
