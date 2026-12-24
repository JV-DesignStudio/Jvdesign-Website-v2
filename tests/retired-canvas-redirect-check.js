#!/usr/bin/env node
/* A3834: shared redirect assertion for the standalone *-canvas.html pages
 * that were retired as part of the Workshop canvas retirement epic. Each
 * tests/*-canvas-http.js wrapper calls run('<page>.html', '<target>.html'). */
'use strict';
const fs = require('fs');
const path = require('path');

function run(page, target) {
  const file = path.resolve(__dirname, '..', 'workshops', page);
  const src = fs.readFileSync(file, 'utf8');
  let failures = 0;
  function check(name, ok, detail) {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  }
  check(page + ' is noindex', /name="robots"\s+content="noindex[^"]*"/.test(src));
  check(page + ' forwards via meta refresh to ' + target,
    src.includes('http-equiv="refresh" content="0; url=' + target + '"'));
  check(page + ' has location.replace fallback for ' + target,
    src.includes('location.replace("' + target + '"'));
  check(page + ' canonical points at ' + target,
    src.includes('rel="canonical" href="https://jvdesignstudio.co.uk/workshops/' + target + '"'));
  check(page + ' keeps a visible fallback link to ' + target,
    src.includes('href="' + target + '"') && src.includes('Go to the workshop'));
  if (failures) { console.log(failures + ' FAILURE(S)'); process.exit(1); }
  console.log('OK: ' + page + ' redirects to ' + target);
}

module.exports = { run };
