#!/usr/bin/env node
// tests/completion-registry-key-coverage.js (WA-02b)
// Every step/engine registry key must reconcile through WORKSHOP_KEY_TO_ID,
// and the 12 dual-engine Roblox workshops must be tracked as steps, not canvas.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const profile = fs.readFileSync(path.join(ROOT, 'player-profile.js'), 'utf8');
const block = (profile.match(/var WORKSHOP_KEY_TO_ID = \{([\s\S]*?)\};/) || [])[1] || '';
const mapped = new Set([...block.matchAll(/'([^']+)':/g)].map((m) => m[1]));
assert.ok(mapped.size > 100, 'WORKSHOP_KEY_TO_ID parses');
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/workshop-completion.json'), 'utf8'));
const unmapped = registry.workshops.filter((w) => ['steps', 'engine'].includes(w.mode) && w.storageKey && !mapped.has(w.storageKey));
assert.deepEqual(unmapped.map((w) => w.id), [], 'every step/engine storage key is mapped');
const roblox = registry.workshops.filter((w) => /^roblox-/.test(w.id) && w.mode === 'steps');
assert.equal(roblox.length, 12, '12 dual-engine Roblox workshops are steps');
for (const w of roblox) {
  assert.ok(mapped.has(w.storageKey), w.id + ' key is mapped');
  assert.ok(!/-canvas$/.test(w.storageKey), w.id + ' does not track the canvas key');
}
console.log('PASS completion-registry-key-coverage: 12 Roblox steps and every step/engine key mapped');