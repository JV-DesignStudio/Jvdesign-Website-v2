#!/usr/bin/env node
/* Guards the pre-commit wiring of the workshop gates (A3439).
 * The hook must run both gates and tell the author how to fix a failure. */
const fs = require('fs');
const path = require('path');

const HOOK = path.join(__dirname, '..', '.githooks', 'pre-commit');
let src;
try {
  src = fs.readFileSync(HOOK, 'utf8');
} catch (e) {
  console.error('FAIL precommit-workshop-gates: cannot read ' + HOOK + ' (' + e.message + ')');
  process.exit(1);
}

const checks = [
  ['runs the recovery coverage gate', /node tests\/workshop-recovery-coverage\.js/.test(src)],
  ['runs the runnable proof gate', /node tests\/workshop-runnable-proof\.js/.test(src)],
  ['names the recovery baseline stale hint', /content\/workshop-recovery-baseline\.json/.test(src)],
  ['fails the commit when the recovery gate fails', /workshop-recovery-coverage\.js[^\n]*\|\|/.test(src)],
  ['fails the commit when the runnable gate fails', /workshop-runnable-proof\.js[^\n]*\|\|/.test(src)],
  ['keeps the em dash guard', /node scripts\/check-staged-dashes\.js/.test(src)],
  ['keeps the broad-commit guard', /node scripts\/check-staged-scope\.js/.test(src)],
];

let failures = 0;
for (const [name, ok] of checks) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name);
  if (!ok) failures++;
}
if (failures) {
  console.log('FAIL precommit-workshop-gates: ' + failures + ' missing');
  process.exit(1);
}
console.log('PASS precommit-workshop-gates: hook runs both workshop gates with fix hints');
