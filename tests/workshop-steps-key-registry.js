#!/usr/bin/env node
// tests/workshop-steps-key-registry.js (WA-04)
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const model = require(path.join(ROOT, 'scripts', 'workshop-completion-model.js'));
assert.equal(model.storageKey('<body data-steps-key="jvds-example">'), 'jvds-example');
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshop-completion.json'), 'utf8'));
for (const [id, key] of [['godot-creator-brief', 'jvds-godot-creator-brief'], ['js-builder-second-level', 'jvds-js-builder-second-level']]) {
  const entry = registry.workshops.find((w) => w.id === id);
  assert.ok(entry, id + ' is in the registry');
  assert.equal(entry.storageKey, key, id + ' keeps its data-steps-key');
}
console.log('PASS workshop-steps-key-registry: data-steps-key is read and both step pages have keys');