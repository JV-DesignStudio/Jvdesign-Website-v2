#!/usr/bin/env node
/* Workshop recovery coverage gate (A3438).
 *
 * Every kind=workshop tutorial in content/workshop-completion.json must carry
 * a visible recovery panel (WS-STUCK / a hand-written Stuck? section) and a
 * finish signal (WS-FINISH, finishBanner, a keep card or an export section).
 *
 * Tutorials that predate the gate live in content/workshop-recovery-baseline.json.
 * Remove an id when its page ships the panel; never add a new one, and the
 * baseline may not grow past its recorded max.
 *
 * Run: node tests/workshop-recovery-coverage.js
 *      node tests/workshop-recovery-coverage.js --list
 */
const fs = require('fs');
const path = require('path');
const lib = require('./workshop-gate-lib');

const BASELINE_FILE = path.join(lib.ROOT, 'content', 'workshop-recovery-baseline.json');
const LIST = process.argv.includes('--list');

function readBaseline() {
  try {
    const raw = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'));
    const ids = new Set(Array.isArray(raw.ids) ? raw.ids : []);
    return { ids, max: Number.isFinite(raw.max) ? raw.max : ids.size };
  } catch {
    return { ids: new Set(), max: 0 };
  }
}

const scope = lib.loadRegistry().filter((w) => w.kind === 'workshop');
const baseline = readBaseline();
const failures = [];
const pending = [];
const pendingReady = [];
const seen = new Set();
let ready = 0;

for (const w of scope) {
  seen.add(w.id);
  let src;
  try { src = lib.readPage(w.page); } catch (e) { failures.push(w.id + ': ' + e.message); continue; }
  const hasRecovery = lib.hasRecovery(src);
  const hasFinish = lib.hasFinish(src);
  const ok = hasRecovery && hasFinish;
  if (baseline.ids.has(w.id)) {
    pending.push(w.id);
    if (ok) pendingReady.push(w.id);
    if (LIST) console.log('PENDING ' + w.id + (ok ? ' (ready, remove from baseline)' : ''));
    continue;
  }
  if (!ok) {
    failures.push(w.id + ': missing' + (hasRecovery ? '' : ' Stuck? recovery') + (hasFinish ? '' : ' finish signal'));
    continue;
  }
  ready++;
}

const stale = [...baseline.ids].filter((id) => !seen.has(id));
if (stale.length) failures.push('baseline lists ids that are not kind=workshop tutorials: ' + stale.join(', '));
if (pendingReady.length) failures.push('baseline still lists ready tutorials (remove them): ' + pendingReady.join(', '));
if (baseline.ids.size > baseline.max) failures.push('baseline grew to ' + baseline.ids.size + ' (max ' + baseline.max + '); new tutorials must not be added');

console.log('Workshop recovery coverage: ' + ready + ' ready, ' + pending.length + ' on the rollout baseline, ' + failures.length + ' failing.');
console.log('Baseline: ' + baseline.ids.size + ' / max ' + baseline.max + (pendingReady.length ? ' (' + pendingReady.length + ' ready to remove)' : ''));
if (failures.length) {
  console.log('FAIL');
  failures.forEach((f) => console.log('  ' + f));
  process.exitCode = 1;
} else {
  console.log('PASS every kind=workshop tutorial outside the baseline has a Stuck? Try this panel and a finish signal');
}
