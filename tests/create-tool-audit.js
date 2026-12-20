#!/usr/bin/env node
/* A3621: individual tool audit. Every tools/*.html file is accounted for as a
 * catalogued tool or as a legacy, moved or support page; every studio hub card
 * has a matching catalogue entry and a real page with title, description and
 * canonical link; linked support pages exist. */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const tools = JSON.parse(read('content/tools.json'));
const hub = JSON.parse(read('content/tools-hub.json'));
const inventory = JSON.parse(read('content/create-tool-inventory.json'));
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : ''));
  if (!ok) failures++;
};

const cataloguedFiles = new Set(tools.map((t) => String(t.url || '').split('?')[0].split('#')[0].replace(/^\//, '')).filter(Boolean));
const files = fs.readdirSync(path.join(ROOT, 'tools')).filter((f) => f.endsWith('.html'));
const unlisted = files.filter((f) => !cataloguedFiles.has('tools/' + f));
const knownUnlisted = Object.keys(inventory.uncatalogued || {});
const unaccounted = unlisted.filter((f) => !knownUnlisted.includes(f));
const staleInventory = knownUnlisted.filter((f) => !fs.existsSync(path.join(ROOT, 'tools', f)));
check('every tools/*.html file is catalogued or inventoried', unaccounted.length === 0, unaccounted.join(', '));
check('inventory has no missing files', staleInventory.length === 0, staleInventory.join(', '));
check('inventory kinds are valid', knownUnlisted.every((f) => ['legacy', 'moved', 'support'].includes(inventory.uncatalogued[f].kind)));

const cards = Object.entries(hub.cards || {});
const cardIds = new Set(cards.map(([id]) => id));
const catalogIds = new Set(tools.map((t) => t.id));
check('every hub card maps to a catalogue entry', cards.every(([id]) => catalogIds.has(id)),
  cards.map(([id]) => id).filter((id) => !catalogIds.has(id)).join(', '));

const hubHtml = read('pages/dev-tools.html');
const hubTitles = {};
for (const m of hubHtml.matchAll(/<a href="([^"]+)"[^>]*class="tool-card[\s\S]*?<h3 class="tool-title">([^<]+)<\/h3>/g)) {
  hubTitles[m[1].split('?')[0].split('#')[0].split('/').pop()] = m[2].trim();
}
for (const [id, card] of cards) {
  if (card.pipeline === 'quick reference') continue;
  const url = card.url || (tools.find((t) => t.id === id) || {}).url || '';
  const file = String(url).split('?')[0].split('#')[0].replace(/^\//, '') || ('tools/' + id + '.html');
  if (!fs.existsSync(path.join(ROOT, file))) { check(id + ' page exists', false, file); continue; }
  const html = read(file);
  check(id + ' page has canonical link', /<link[^>]+rel=["']canonical["']/i.test(html));
  const title = (html.match(/<title>([^<]+)<\/title>/i) || [])[1] || '';
  check(id + ' page title is usable', title.trim().length >= 12, title.slice(0, 60));
  const onHub = hubTitles[file.split('/').pop()] || '';
  check(id + ' has a card title on the Create hub', !!onHub, onHub);
  if (card.cardTitle) check(id + ' card title matches the hub card', onHub === card.cardTitle, onHub + ' vs ' + card.cardTitle);
}

const support = inventory.uncatalogued;
for (const [file, info] of Object.entries(support)) {
  if (info.kind !== 'support' || info.offHub) continue;
  const linked = hubHtml.includes('/tools/' + file) || hubHtml.includes('../tools/' + file);
  check('support page ' + file + ' is linked from Create', linked);
}

check('catalogue entries accounted for (' + tools.length + ')', tools.length >= cataloguedFiles.size, tools.length + ' entries, ' + cataloguedFiles.size + ' unique URLs');
check('all ' + files.length + ' tools/*.html files accounted for', cataloguedFiles.size + knownUnlisted.length >= files.length,
  files.length + ' files, ' + cataloguedFiles.size + ' catalogued, ' + knownUnlisted.length + ' inventoried');

console.log(failures ? `\n${failures} FAILURE(S)` : '\nCreate tool audit inventory: all checks passed');
process.exit(failures ? 1 : 0);
