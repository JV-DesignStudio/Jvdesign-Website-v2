#!/usr/bin/env node
/* tests/engine-hubs.cjs
   Guards the generated engine hubs against the drift that shipped silently
   before: a hero that says "N workshops" while the grid shows a different
   number, or a workshop file that exists but is never linked.

   For each hub in TARGETS it checks:
     1. the hero count equals the number of course cards on the page;
     2. every catalogue workshop for that engine is linked on the page;
     3. every relative .html link resolves to a real file;
     4. the og:image (when set) exists on disk.

   Run: node tests/engine-hubs.cjs
   Exit 1 on any failure. */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORKSHOPS_DIR = path.join(ROOT, 'workshops');
const TARGETS = ['unity', 'unreal', 'minecraft'];

let failures = 0;
function fail(msg) {
  console.error('  [FAIL] ' + msg);
  failures++;
}
function pass(msg) {
  console.log('  [PASS] ' + msg);
}

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/engine-hubs.json'), 'utf8'));
const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/workshops.json'), 'utf8'));

for (const id of TARGETS) {
  const engine = (config.engines || []).find((e) => e.id === id);
  if (!engine) { fail(id + ': missing from content/engine-hubs.json'); continue; }

  const rel = 'workshops/engine-' + id + '.html';
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) { fail(rel + ': page missing'); continue; }
  const html = fs.readFileSync(file, 'utf8');

  const cards = (html.match(/class="course-card"/g) || []).length;
  const heroMatch = html.match(/hub-fact">(\d+) workshops</);
  if (!heroMatch) {
    fail(rel + ': no "<N> workshops" hero fact found');
  } else {
    const hero = Number(heroMatch[1]);
    if (hero !== cards) fail(rel + ': hero says ' + hero + ' workshops but the grid has ' + cards + ' cards');
    else pass(rel + ': hero count matches ' + cards + ' cards');
  }

  const expected = catalogue.filter((w) =>
    w.engine === engine.engine && w.type === 'workshop' && /^\/workshops\//.test(w.url || '')
  );
  const missing = expected.filter((w) => !new RegExp('href="' + w.id + '\\.html"').test(html));
  if (missing.length) fail(rel + ': workshop(s) not linked: ' + missing.map((w) => w.id).join(', '));
  else pass(rel + ': all ' + expected.length + ' catalogue workshops linked');

  const hrefs = [...html.matchAll(/href="([a-zA-Z0-9][^"#:]*?\.html)"/g)].map((m) => m[1]);
  const dead = [...new Set(hrefs)].filter((h) => !fs.existsSync(path.resolve(WORKSHOPS_DIR, h)));
  if (dead.length) fail(rel + ': dead relative link(s): ' + dead.join(', '));
  else pass(rel + ': all relative .html links resolve');

  const og = html.match(/property="og:image" content="([^"]+)"/);
  if (og && /\/og\/[^"]+$/.test(og[1])) {
    const ogPath = path.join(ROOT, og[1].replace(/^https?:\/\/[^/]+/, ''));
    if (!fs.existsSync(ogPath)) fail(rel + ': og:image missing on disk: ' + og[1]);
    else pass(rel + ': og:image exists');
  }
}

if (failures) {
  console.error('\nengine-hubs: ' + failures + ' failure(s)');
  process.exit(1);
}
console.log('\nengine-hubs: all ' + TARGETS.length + ' hubs consistent');
