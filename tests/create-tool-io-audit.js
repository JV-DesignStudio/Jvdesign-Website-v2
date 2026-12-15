#!/usr/bin/env node
/* A3622: every Create studio card declares its outputs and maps to a real
 * round-trip test and malformed-input check. Also checks every catalogued tool
 * page in content/tools.json exists with the basics needed to load. */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const hub = JSON.parse(read('content/tools-hub.json'));
const catalog = JSON.parse(read('content/tools.json'));
const audit = JSON.parse(read('content/create-tool-io-audit.json'));

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : ''));
  if (!ok) failures++;
};

const studio = Object.entries(hub.cards || {}).filter(([, c]) => c.pipeline !== 'quick reference');
check('every studio card has outputs', studio.every(([, c]) => Array.isArray(c.outputs) && c.outputs.length > 0),
  studio.filter(([, c]) => !(Array.isArray(c.outputs) && c.outputs.length)).map(([id]) => id).join(', '));

for (const [id, card] of studio) {
  const row = audit.tools[id];
  check(id + ' is in the import/export audit', !!row);
  if (!row) continue;
  check(id + ' outputs match the hub card', JSON.stringify(row.outputs || []) === JSON.stringify(card.outputs || []),
    (row.outputs || []).join('/') + ' vs ' + (card.outputs || []).join('/'));
  const tests = Array.isArray(row.roundTripTests) ? row.roundTripTests : [];
  check(id + ' has a round-trip test', tests.length > 0);
  const missing = tests.filter((t) => !fs.existsSync(path.join(ROOT, t)));
  check(id + ' test files exist', missing.length === 0, missing.join(', '));
  check(id + ' records malformed input behaviour', typeof row.malformed === 'string' && row.malformed.length > 10);
  check(id + ' records imported formats', Array.isArray(row.imports) && row.imports.length > 0);
}

const extra = Object.keys(audit.tools).filter((id) => !(id in (hub.cards || {})));
check('audit has no orphan tool rows', extra.length === 0, extra.join(', '));

// Catalogue pages load: every tools.json URL resolves to a real file with a title,
// viewport and description. Grouped 3D presets share one workshop page.
let checkedPages = 0;
const broken = [];
const seen = new Set();
for (const t of catalog) {
  const url = String(t.url || '');
  const file = url.split('#')[0].split('?')[0].replace(/^\//, '');
  if (seen.has(file)) continue;
  seen.add(file);
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) { broken.push(t.id + ' missing ' + file); continue; }
  const html = fs.readFileSync(full, 'utf8');
  if (!/<title>[^<]{8,}<\/title>/i.test(html)) broken.push(t.id + ' no title');
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) broken.push(t.id + ' no viewport');
  if (!/<meta[^>]+name=["']description["']/i.test(html)) broken.push(t.id + ' no description');
  checkedPages++;
}
check('every catalogued tool page loads with title, viewport and description', broken.length === 0, broken.slice(0, 6).join(' | '));
check('catalogue covers at least 50 tool entries', catalog.length >= 50, String(catalog.length));
check('unique tool pages checked', checkedPages >= 40, String(checkedPages));

console.log(failures ? `\n${failures} FAILURE(S)` : '\nCreate tool import/export audit: all checks passed');
process.exit(failures ? 1 : 0);
