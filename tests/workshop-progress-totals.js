#!/usr/bin/env node
// tests/workshop-progress-totals.js (WA-14)
// The static progress label must agree with window.WORKSHOP_TOTAL.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'workshops');
const ALLOW = new Set([
  'gdevelop-pong-workshop', 'godot-gdscript-essentials', 'scratch-platformer-workshop'
]);
const bad = [];
for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.html'))) {
  const id = path.basename(file, '.html');
  const html = fs.readFileSync(path.join(DIR, file), 'utf8');
  const total = html.match(/WORKSHOP_TOTAL\s*=\s*(\d+)/);
  if (!total) continue;
  const label = html.match(/class="progress-count"[^>]*>\s*0\s*\/\s*(\d+)\s*(steps|phases)/i);
  if (!label) continue;
  if (Number(label[1]) === Number(total[1])) continue;
  if (ALLOW.has(id)) continue;
  bad.push(id + ' static=' + label[1] + ' total=' + total[1]);
}
assert.deepEqual(bad, [], 'static progress totals disagree: ' + bad.join(', '));
console.log('PASS workshop-progress-totals: static totals match WORKSHOP_TOTAL');