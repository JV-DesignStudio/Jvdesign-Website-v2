#!/usr/bin/env node
// tests/roblox-cta-consistency.js (A3259)
// Guard against CTA drift on the Roblox workshop pages. Each page must carry
// exactly one top "Two ways to follow along" card and exactly one bottom
// "Now make it your own" Studio CTA, link its own canvas and create.roblox.com,
// and not re-introduce the old duplicate reference-pack / build-canvas callouts.
const fs = require('fs');
const path = require('path');

const DIR = path.resolve(__dirname, '..', 'workshops');
const files = fs.readdirSync(DIR).filter((f) => /^roblox-.*-workshop\.html$/.test(f)).sort();

let failures = 0;
function check(file, name, ok, detail) {
  if (!ok) { failures++; console.log('FAIL ' + file + ' :: ' + name + (detail ? ' (' + detail + ')' : '')); }
}

if (files.length !== 13) { failures++; console.log('FAIL expected 13 roblox workshop pages, found ' + files.length); }

for (const file of files) {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const base = file.replace(/-workshop\.html$/, '');
  const canvas = '/workshops/' + base + '-canvas.html';
  const count = (s) => (src.match(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;

  check(file, 'one "Two ways to follow along"', count('Two ways to follow along') === 1, String(count('Two ways to follow along')));
  check(file, 'one "Now make it your own"', count('Now make it your own') === 1, String(count('Now make it your own')));
  check(file, 'links its canvas', src.includes(canvas), canvas);
  check(file, 'links create.roblox.com', src.includes('https://create.roblox.com/'));
  check(file, 'no old reference-pack callout', !src.includes('Workshop reference pack:'));
  check(file, 'no old build-canvas-first callout', !src.includes('Build it in the browser first'));
  check(file, 'Roblox Studio install meta', /<meta name="jvds-needs" content="install">/.test(src));
  check(file, 'canvas alternative meta', src.includes('<meta name="jvds-alternative" content="' + canvas + '">'));
}

if (failures) { console.log('\n' + failures + ' CTA consistency failure(s)'); process.exit(1); }
console.log('PASS roblox-cta-consistency: ' + files.length + ' pages, one top and one bottom CTA each');
