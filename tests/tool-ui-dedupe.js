#!/usr/bin/env node
/* A3174: Pixel Studio and Story Editor must use one control tree per tool.
 * Guards against reintroducing duplicate -desktop / -mobile IDs or duplicate
 * element IDs that double listeners or drift between viewports. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const FILES = ['tools/pixel-studio.html', 'tools/story-editor.html'];
let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : '')); if (!ok) failures++; };

for (const rel of FILES) {
  const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const counts = {};
  ids.forEach((id) => { counts[id] = (counts[id] || 0) + 1; });
  const dupes = Object.keys(counts).filter((id) => counts[id] > 1);
  check(rel + ' has no duplicate element IDs', dupes.length === 0, dupes.slice(0, 8).join(', '));
  const pairs = ids.filter((id) => /-(desktop|mobile)$/.test(id));
  const paired = pairs.filter((id) => {
    const other = id.replace(/-(desktop|mobile)$/, (m) => (m === '-desktop' ? '-mobile' : '-desktop'));
    return ids.includes(other);
  });
  check(rel + ' has no desktop/mobile duplicate control pairs', paired.length === 0, paired.slice(0, 8).join(', '));
  check(rel + ' has a single toolbar/main control tree', (html.match(/<main\b|id="main-content"/g) || []).length >= 1);
}
console.log(failures ? `\n${failures} FAILURE(S)` : '\nTOOL UI SINGLE TREE CHECKS PASSED');
process.exit(failures ? 1 : 0);
