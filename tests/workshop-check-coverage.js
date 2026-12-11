#!/usr/bin/env node
// tests/workshop-check-coverage.js (WA-11)
// The three tutorials once flagged as check-less must keep a visible check.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const page = (id) => fs.readFileSync(path.join(ROOT, 'workshops', id + '.html'), 'utf8');

const rally = page('godot-rally-workshop');
assert.ok(/class="rally-check"/.test(rally), 'rally has a check block');
assert.ok(/Quick check/.test(rally), 'rally names the check');
assert.ok(/<details>/.test(rally) && /Show the answer/.test(rally), 'rally reveals the answer');

const brief = page('godot-creator-brief');
assert.ok(/class="check-task"/.test(brief), 'creator brief has a finished-work checklist');

const card = page('make-a-trading-card');
assert.ok(/class="tc-quiz"/.test(card), 'trading card has a quiz block');
assert.ok(/tcQuizBtn/.test(card), 'trading card has a check button');

console.log('PASS workshop-check-coverage: rally check, creator checklist and trading-card quiz all present');
