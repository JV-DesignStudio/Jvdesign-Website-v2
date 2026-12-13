#!/usr/bin/env node
// tests/unreal-checkpoint-named-pages.js (WA-13)
// The audit named these two 20-30 step Unreal builds specifically.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
for (const id of ['unreal-fighter-workshop', 'unreal-zombie-survivor']) {
  const html = fs.readFileSync(path.join(ROOT, 'workshops', id + '.html'), 'utf8');
  assert.ok(/class="callout tip unreal-checkpoint"/.test(html), id + ' has the checkpoint block');
  assert.ok(/Halfway checkpoint/.test(html), id + ' names the checkpoint');
  assert.ok(/Stop at step 10/.test(html), id + ' says where to stop');
  assert.ok(/Carry on to step 11/.test(html), id + ' says how to continue');
}
console.log('PASS unreal-checkpoint-named-pages: both audit-named builds carry the checkpoint');
