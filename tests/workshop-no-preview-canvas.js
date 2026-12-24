#!/usr/bin/env node
/* A3835: post-canvas guard.
   Every live workshop page under /workshops/ must have the preview iframe gone.
   This test fails if any workshops/*-workshop.html (or my-first-*.html hub)
   still renders:
     - a <div class="cw-layout"> wrapper
     - a <div id="canvasPanel"> preview panel
     - an <iframe id="gameFrame"> preview iframe
     - a <div id="canvasHint"> hint strip
     - a <button class="cw-btn-dl"> Download-My-Game button

   It also cross-checks each page's visible step count against its interactive
   config so an added or removed step on the page never silently diverges from
   CW_CONFIG.steps / data-workshop-total.

   Run: node tests/workshop-no-preview-canvas.js */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WS = path.join(ROOT, 'workshops');

// The retired *-canvas.html standalone companion pages are allowed to carry the
// old markup (they are one-off demos, not live workshop pages). Everything else
// under /workshops/ is in scope.
function isLiveWorkshopFile(name) {
  if (!name.endsWith('.html')) return false;
  if (/-canvas\.html$/.test(name)) return false;
  // demos/ live below workshops/ but are stored one level deeper; readdirSync of
  // /workshops/ does not include them.
  return true;
}

let failures = 0;
function fail(file, reason) { console.log('FAIL ' + file + ' , ' + reason); failures++; }
function pass(file, note) { console.log('PASS ' + file + (note ? ' , ' + note : '')); }

const files = fs.readdirSync(WS).filter(isLiveWorkshopFile).sort();
for (const file of files) {
  const src = fs.readFileSync(path.join(WS, file), 'utf8');

  const banned = [
    [/<div[^>]*class="cw-layout"/, 'duplicate preview canvas: cw-layout wrapper'],
    [/<div[^>]*id="canvasPanel"/,  'duplicate preview canvas: #canvasPanel'],
    [/<iframe[^>]*id="gameFrame"/, 'duplicate preview canvas: #gameFrame iframe'],
    [/<div[^>]*id="canvasHint"/,   'duplicate preview canvas: #canvasHint'],
    [/<button[^>]*class="cw-btn-dl"/, 'duplicate preview canvas: Download-My-Game button']
  ];
  let bad = false;
  for (const [re, reason] of banned) {
    if (re.test(src)) { fail(file, reason); bad = true; }
  }
  if (bad) continue;

  // Step-count drift: if the page carries both a body data-workshop-total and
  // a visible "0 / N steps" progress label, the two must agree. This is the
  // clearest learner-facing drift - a page that says "0 / 12 steps" while its
  // engine only knows about 6 lies to the learner. Other step-count sources
  // (CW_CONFIG, br-page stages) live in different shells; the workshop-post-
  // canvas-suite runner does the full round-trip count there.
  const bodyTotal = (src.match(/data-workshop-total=\"(\d+)\"/) || [])[1];
  const progressLabel = (src.match(/0\s*\/\s*(\d+)\s+steps/) || [])[1];

  if (bodyTotal && progressLabel && bodyTotal !== progressLabel) {
    fail(file, 'step total drift: data-workshop-total=' + bodyTotal + ' vs progress label ' + progressLabel + ' steps');
    continue;
  }
  pass(file);
}

console.log('\n' + (failures ? failures + ' FAILURE(S)' : 'PASS: ' + files.length + ' live workshop pages are post-canvas and step counts match'));
process.exit(failures ? 1 : 0);
