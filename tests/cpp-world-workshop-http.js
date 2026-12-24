#!/usr/bin/env node
// tests/cpp-world-workshop-http.js (A3928)
// C++ World Workshop folded into the consolidated hub, so the old URL is a noindex
// redirect stub that forwards to the live page.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'workshops', 'cpp-world-workshop.html'), 'utf8');
assert.ok(/name="robots" content="noindex, follow"/.test(src), 'noindex redirect stub');
assert.ok(/http-equiv="refresh" content="0; url=my-first-cpp-game\.html"/.test(src), 'refresh forwards to my-first-cpp-game.html');
assert.ok(src.includes('rel="canonical" href="https://jvdesignstudio.co.uk/workshops/my-first-cpp-game.html"'), 'canonical points to the live page');
assert.ok(src.includes('href="my-first-cpp-game.html"'), 'visible link forwards to the live page');
console.log('PASS cpp-world-workshop: redirects to my-first-cpp-game');
