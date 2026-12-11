#!/usr/bin/env node
/* Prune the workshop gate baselines (A3445).
 *
 * The recovery and runnable gates keep a baseline of known gaps. This helper
 * makes that baseline safe to shrink as clusters land:
 *   --check   fail if a baseline id now passes (ready to prune) or is no longer
 *             a kind=workshop tutorial (out of scope). Run by default.
 *   --prune   remove those ids and lower max to the new size.
 *
 * It never adds an id, so the budget can only go down. It reuses the same
 * parsing as the gates via tests/workshop-gate-lib.js.
 *
 * Run: node scripts/workshop-baselines.js
 *      node scripts/workshop-baselines.js --prune
 */
const fs = require('fs');
const path = require('path');
const lib = require('../tests/workshop-gate-lib');

const PRUNE = process.argv.includes('--prune');
const CHECK = process.argv.includes('--check') || !PRUNE;

const scope = lib.loadRegistry().filter((w) => w.kind === 'workshop');
const byId = new Map(scope.map((w) => [w.id, w]));

const BASELINES = [
  {
    file: 'workshop-recovery-baseline.json',
    label: 'recovery',
    passes: (w, src) => lib.hasRecovery(src) && lib.hasFinish(src),
  },
  {
    file: 'workshop-runnable-baseline.json',
    label: 'runnable',
    passes: (w, src) => lib.hasProof(w, src),
  },
];

let failures = 0;
const pruneWrites = [];

for (const base of BASELINES) {
  const file = path.join(lib.ROOT, 'content', base.file);
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    console.log(base.label + ': cannot read ' + base.file + ' (' + e.message + ')');
    failures++;
    continue;
  }
  const ids = Array.isArray(raw.ids) ? raw.ids.slice() : [];
  const max = Number.isFinite(raw.max) ? raw.max : ids.length;
  const keep = [];
  const ready = [];
  const outOfScope = [];

  for (const id of ids) {
    const w = byId.get(id);
    if (!w) {
      outOfScope.push(id);
      continue;
    }
    let src = '';
    try { src = lib.readPage(w.page); } catch { keep.push(id); continue; }
    if (base.passes(w, src)) ready.push(id);
    else keep.push(id);
  }

  const removable = [...ready, ...outOfScope];
  console.log(
    base.label + ': ' + ids.length + ' ids, max ' + max +
    ', ready to prune ' + ready.length + ', out of scope ' + outOfScope.length
  );
  if (ready.length) console.log('  ready: ' + ready.join(', '));
  if (outOfScope.length) console.log('  out of scope: ' + outOfScope.join(', '));

  if (CHECK && removable.length) failures++;

  if (PRUNE) {
    const next = { ...raw, ids: keep.slice().sort(), max: keep.length };
    pruneWrites.push({ file, next, removed: removable, label: base.label });
  }
}

if (PRUNE) {
  if (!pruneWrites.length) {
    console.log('Nothing to prune.');
  } else {
    for (const w of pruneWrites) {
      fs.writeFileSync(w.file, JSON.stringify(w.next, null, 2) + '\n');
      if (w.removed.length) {
        console.log('pruned ' + w.removed.length + ' from ' + w.label + ' (max now ' + w.next.max + '): ' + w.removed.join(', '));
      }
    }
  }
}

if (CHECK && failures) {
  console.log('FAIL baseline has ids that should be pruned. Run: npm run workshop:baselines -- --prune');
  process.exit(1);
}
console.log(PRUNE ? 'PASS baselines pruned to the current tree' : 'PASS baselines match the current tree (nothing ready to prune)');
