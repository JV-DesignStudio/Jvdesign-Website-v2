#!/usr/bin/env node
// tests/workshop-outcome-specific.js (WA-05)
// Guards the 23 pages that used the generic "lives in the engine" fallback.
// Every outcome must be specific, and every page must show the JSON copy.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const OUTCOMES = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshop-outcomes.json'), 'utf8'));
const IDS_ALL = [
  'blender-cheatsheet', 'castle-siege-blueprint', 'diablo-blueprint', 'make-your-first-board-game',
  'my-achievements', 'nuclear-blueprint', 'race-builder', 'racing-blueprint', 'fnaf-blueprint',
  'start-here', 'mugen-cheatsheet', 'mugen-ai-workshop', 'openrct2-cheatsheet', 'pico8-studio',
  'python-studio', 'roblox-creator-journey', 'scratch-studio', 'tinkercad-cheatsheet', 'unity-studio',
  'unreal-fighter-workshop', 'unreal-zombie-survivor', 'unreal-2d-platformer', 'unreal-studio'
];
const LIVE = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshops.json'), 'utf8')).map((w) => w.id));
const IDS = IDS_ALL.filter((id) => LIVE.has(id));
const generic = /This project lives in the engine/i;
const byId = new Map(OUTCOMES.map((o) => [o.id, o]));

for (const id of IDS) {
  const row = byId.get(id);
  assert.ok(row, id + ' has an outcome row');
  assert.ok(!generic.test(row.learn), id + ' has specific outcome copy');
  const page = fs.readFileSync(path.join(ROOT, row.url.replace(/^\//, '')), 'utf8');
  assert.ok(!generic.test(page), id + ' page has no generic fallback');
  assert.ok(page.includes(row.learn), id + ' page shows the JSON learn line');
}
assert.ok(!OUTCOMES.some((o) => generic.test(o.learn)), 'no outcome row uses the generic fallback');
console.log('PASS workshop-outcome-specific: ' + IDS.length + ' specific outcomes, no generic fallback on those pages');
