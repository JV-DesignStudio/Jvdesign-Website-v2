#!/usr/bin/env node
// tests/blender-world-workshop-http.js (A3928)
// Blender World Workshop folded into the consolidated hub, so the old URL is a noindex
// redirect stub that forwards to the live page.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'workshops', 'blender-world-workshop.html'), 'utf8');
assert.ok(/name="robots" content="noindex, follow"/.test(src), 'noindex redirect stub');
assert.ok(/http-equiv="refresh" content="0; url=my-first-3d-model\.html"/.test(src), 'refresh forwards to my-first-3d-model.html');
assert.ok(src.includes('rel="canonical" href="https://jvdesignstudio.co.uk/workshops/my-first-3d-model.html"'), 'canonical points to the live page');
assert.ok(src.includes('href="my-first-3d-model.html"'), 'visible link forwards to the live page');
console.log('PASS blender-world-workshop: redirects to my-first-3d-model');
