#!/usr/bin/env node
// tests/my-first-series-http.js (A3928)
// My First Series folded into the consolidated hub, so the old URL is a noindex
// redirect stub that forwards to the live page.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'workshops', 'my-first-series.html'), 'utf8');
assert.ok(/name="robots" content="noindex, follow"/.test(src), 'noindex redirect stub');
assert.ok(/http-equiv="refresh" content="0; url=start-here\.html"/.test(src), 'refresh forwards to start-here.html');
assert.ok(src.includes('rel="canonical" href="https://jvdesignstudio.co.uk/workshops/start-here.html"'), 'canonical points to the live page');
assert.ok(src.includes('href="start-here.html"'), 'visible link forwards to the live page');
console.log('PASS my-first-series: redirects to start-here');
