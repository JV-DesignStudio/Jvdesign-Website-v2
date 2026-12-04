#!/usr/bin/env node
/*
 * tests/comms-doctor.cjs - the comms preflight must work and resolve the
 * private newsletter queue without assuming the public site root.
 *
 * Run: node tests/comms-doctor.cjs
 */
'use strict';
const { execFileSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

let out = '';
try {
  out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'comms-doctor.js'), '--json'], {
    encoding: 'utf8',
  });
} catch (err) {
  out = String((err && err.stdout) || '');
}

let report = null;
try {
  report = JSON.parse(out);
} catch (_) {}

check('doctor returns JSON', !!report);
check('doctor passes', !!(report && report.ok === true), report ? `${report.errors} error(s), ${report.warnings} warning(s)` : '');

const names = new Set(((report && report.checks) || []).map((c) => c.name));
check('doctor checks sharp', names.has('sharp'));
check('doctor checks devlog-data.js', names.has('devlog-data.js'));
check('doctor checks newsletter queue', names.has('newsletter-queue'));

const { resolveNewsletterQueue } = require(path.join(ROOT, 'scripts', 'lib', 'comms-paths.js'));
const resolved = resolveNewsletterQueue(ROOT);
check('newsletter queue resolves', !!resolved.found, resolved.found || 'not found');
check('resolver lists candidates', Array.isArray(resolved.candidates) && resolved.candidates.length >= 2);

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\ncomms-doctor test PASS');
