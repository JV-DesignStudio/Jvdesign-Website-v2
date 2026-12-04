#!/usr/bin/env node
// A3066: compare Tabletop Studio's stored milestone timings with the stopwatch
// readings from a first-15-minutes playtest.
//
// Stored file is the value of localStorage key `jvds-tabletop-milestones`
// (elapsed milliseconds). Observed file is seconds, for example
//   {"board":1,"paint":31,"piece":52,"roll":70,"save":118,"export":null}
//
// Run:
//   node scripts/tabletop-playtest-report.cjs stored.json
//   node scripts/tabletop-playtest-report.cjs stored.json --observed=observed.json
const fs = require('fs');

const STEPS = ['board', 'paint', 'piece', 'roll', 'save', 'export'];

const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith('--'));
const observedArg = (argv.find((a) => a.startsWith('--observed=')) || '').split('=')[1];

if (!file) {
  console.error('Usage: node scripts/tabletop-playtest-report.cjs <stored.json> [--observed=observed.json]');
  console.error('  stored.json is the value of localStorage jvds-tabletop-milestones.');
  process.exit(2);
}

function readJson(path, label) {
  let raw;
  try { raw = fs.readFileSync(path, 'utf8'); }
  catch (e) { console.error('Could not read ' + label + ' file: ' + path); process.exit(2); }
  try { return JSON.parse(raw); }
  catch (e) { console.error('Could not parse ' + label + ' file as JSON: ' + e.message); process.exit(2); }
}

const stored = readJson(file, 'stored');
const observed = observedArg ? readJson(observedArg, 'observed') : {};

function storedSeconds(v) {
  if (typeof v === 'number' && isFinite(v)) return v / 1000;
  if (v === true) return null; // old format: flag only, no timing
  return undefined; // never reached
}
function observedSeconds(v) {
  if (typeof v === 'number' && isFinite(v)) return v;
  return undefined;
}
function fmt(v) {
  return typeof v === 'number' && isFinite(v) ? v.toFixed(1) : '-';
}

console.log('\nTabletop Studio playtest report');
console.log('stored:   ' + file);
if (observedArg) console.log('observed: ' + observedArg);
console.log('');
console.log(['Step', 'Stored s', 'Observed s', 'Gap s'].map((s) => s.padEnd(11)).join(''));

const missing = [];
for (const step of STEPS) {
  const s = storedSeconds(stored[step]);
  const o = observedSeconds(observed[step]);
  if (s === undefined) missing.push(step);
  const gap = (typeof s === 'number' && typeof o === 'number') ? (o - s) : undefined;
  const storedCell = s === null ? 'old-format' : fmt(s);
  console.log([step, storedCell, fmt(o), fmt(gap)].map((s2) => String(s2).padEnd(11)).join(''));
}

if (missing.length) {
  console.log('\nNever reached in the tool: ' + missing.join(', '));
}
if (Object.keys(observed).length === 0) {
  console.log('\nNo observed file given. Add --observed=observed.json to see gaps.');
}
if (Object.values(stored).some((v) => v === true)) {
  console.log('\nSome milestones are in the old flag-only format. Run the session on the current build to record timings.');
}
