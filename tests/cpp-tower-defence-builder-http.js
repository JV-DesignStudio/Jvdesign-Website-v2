#!/usr/bin/env node
// tests/cpp-tower-defence-builder-http.js (A3928)
// the 20-Step C++ Tower Defence folded into the consolidated hub, so the old URL is a noindex
// redirect stub that forwards to the live page.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'workshops', 'cpp-tower-defence-builder.html'), 'utf8');
assert.ok(/name="robots" content="noindex, follow"/.test(src), 'noindex redirect stub');
assert.ok(/http-equiv="refresh" content="0; url=cpp-tower-part1-workshop\.html"/.test(src), 'refresh forwards to cpp-tower-part1-workshop.html');
assert.ok(src.includes('rel="canonical" href="https://jvdesignstudio.co.uk/workshops/cpp-tower-part1-workshop.html"'), 'canonical points to the live page');
assert.ok(src.includes('href="cpp-tower-part1-workshop.html"'), 'visible link forwards to the live page');
console.log('PASS cpp-tower-defence-builder: redirects to cpp-tower-part1-workshop');
