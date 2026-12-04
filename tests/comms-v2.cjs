#!/usr/bin/env node
/*
 * tests/comms-v2.cjs - the unified comms tooling must parse and report without
 * touching live content. Every command here runs in a dry/report/JSON mode.
 *
 * Run: node tests/comms-v2.cjs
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
function runJson(script, args) {
  try {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args], {
      encoding: 'utf8',
      timeout: 120000,
    });
    return JSON.parse(out);
  } catch (err) {
    try {
      return JSON.parse(String((err && err.stdout) || ''));
    } catch (_) {
      return null;
    }
  }
}

const state = runJson('comms-sync-state.js', ['--dry-run', '--json']);
check('comms:state returns a read model', !!(state && state.total > 0), state ? `${state.total} items` : 'no JSON');
check('comms:state has stage counts', !!(state && state.counts && typeof state.counts.missing === 'number'));

const week = runJson('comms-week.js', ['--dry-run', '--json']);
check('comms:week returns a week', !!(week && /^\d{4}-\d{2}-\d{2}$/.test(week.week || '')), week && week.week);
check('comms:week has an item list', !!(week && Array.isArray(week.items)));
check('comms:week reports actions array', !!(week && Array.isArray(week.actions)));

const backfill = runJson('comms-backfill.js', ['--dry-run', '--json', '--limit', '3']);
check('comms:backfill plans at most the limit', !!(backfill && Array.isArray(backfill.plan) && backfill.plan.length <= 3));

const lint = runJson('devlog-lint.js', ['--report', '--json']);
check('devlog:lint lints the log', !!(lint && lint.posts > 0), lint ? `${lint.posts} posts` : 'no JSON');
check('devlog:lint returns issues array', !!(lint && Array.isArray(lint.issues)));

const report = runJson('comms-report.js', ['--json']);
check('comms:report has totals', !!(report && report.total > 0));
check('comms:report has stages', !!(report && report.stages && typeof report.stages.posted === 'number'));

const doctor = runJson('comms-doctor.js', ['--json']);
check('comms:doctor still passes', !!(doctor && doctor.ok === true));

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\ncomms-v2 test PASS');
