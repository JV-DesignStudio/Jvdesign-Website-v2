#!/usr/bin/env node
// tests/unreal-checkpoint-coverage.js (WA-13)
// The long Unreal Blueprint builds need a visible halfway checkpoint.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const pages = ['unreal-2d-platformer', 'unreal-blueprint-shooter', 'unreal-clicker-builder'];
for (const id of pages) {
  const html = fs.readFileSync(path.join(ROOT, 'workshops', id + '.html'), 'utf8');
  assert.ok(/class="callout tip unreal-checkpoint"/.test(html), id + ' has the checkpoint block');
  assert.ok(/Halfway checkpoint/.test(html), id + ' names the checkpoint');
  assert.ok(/Stop at step 10/.test(html), id + ' says where to stop');
  assert.ok(/Carry on to step 11/.test(html), id + ' says how to continue');
}
console.log('PASS unreal-checkpoint-coverage: 3 long builds carry a halfway checkpoint');
