#!/usr/bin/env node
// tests/multi-engine-courses.js (A3155)
// Guards the four multi-engine course pages, the legacy marks on the repeated
// per-engine workshops, and the catalogue strip that points at them.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : ' :: ' + extra));
  if (!cond) failures++;
};

const config = JSON.parse(read('content/multi-engine-courses.json'));
const entries = JSON.parse(read('content/workshops.json'));
const byId = new Map(entries.map((e) => [e.id, e]));
const hub = read('pages/workshop.html');
const cardsSrc = read('assets/js/workshop-catalogue-cards.js');
const cat = hub.slice(hub.indexOf('<!-- CATALOGUE:START -->'), hub.indexOf('<!-- CATALOGUE:END -->')) + '\n' + cardsSrc;

ok('four multi-engine courses are configured', config.courses.length === 4,
  config.courses.map((c) => c.id).join(', '));

const sync = require('../scripts/generate-multi-engine-courses').generate({ checkOnly: true });
const drifted = sync.filter((r) => r.changed).map((r) => r.file);
ok('course pages match the generator', drifted.length === 0, drifted.join(', '));

const badPages = [];
const badLinks = [];
const badLegacy = [];
const legacyIds = new Set();
for (const course of config.courses) {
  const page = 'workshops/' + course.id + '.html';
  if (!exists(page)) { badPages.push(page + ' missing'); continue; }
  const src = read(page);
  if (!/jvds-kind"\s+content="course-hub"/.test(src)) badPages.push(page + ' not course-hub');
  if (!/id="engine-tabs"/.test(src)) badPages.push(page + ' missing engine tab block');
  if (!/<div class="[^"]*course-card/.test(src) && !src.includes('role="tablist"')) badPages.push(page + ' missing tablist');
  if (course.engines.length < 3) badPages.push(page + ' has fewer than 3 engine tabs');
  for (const engine of course.engines) {
    if (!src.includes('data-engine-tab="' + engine.id + '"')) badPages.push(page + ' missing tab ' + engine.id);
    if (!src.includes('id="engine-' + engine.id + '"')) badPages.push(page + ' missing panel ' + engine.id);
    if (!exists('workshops/' + engine.hub)) badLinks.push(engine.hub);
    for (const id of engine.workshops) {
      legacyIds.add(id);
      const w = byId.get(id);
      if (!w) { badLinks.push(id + ' not in workshops.json'); continue; }
      if (w.legacyDuplicateOf !== course.id) badLegacy.push(id + ' should be legacyDuplicateOf ' + course.id);
      if (!exists('workshops/' + id + '.html')) badLinks.push(id + '.html missing');
      if (!src.includes('href="' + id + '.html"')) badPages.push(page + ' missing workshop link ' + id);
    }
  }
  if (!cat.includes('href="../' + page + '"')) badPages.push(page + ' not linked from the catalogue strip');
  const cards = [...cat.matchAll(/<a href="[^"]+" class="course-card"[^>]*>/g)].map((m) => m[0]);
  ok(course.name + ' cards are small: legacy duplicates are marked in the catalogue',
    cards.length > 0 && course.engines.every((e) => e.workshops.every((id) =>
      cards.some((tag) => tag.includes('href="../workshops/' + id + '.html"') && tag.includes('data-legacy="true"')))));
}
ok('every course page, tab and panel is present', badPages.length === 0, badPages.slice(0, 6).join('; '));
ok('every engine hub and workshop page exists', badLinks.length === 0, badLinks.slice(0, 6).join(', '));
ok('every repeated per-engine workshop is marked legacy', badLegacy.length === 0, badLegacy.slice(0, 6).join('; '));
ok('legacy duplicates are marked for ' + legacyIds.size + ' workshops', legacyIds.size >= 30, 'found ' + legacyIds.size);

const legacyCards = [...cat.matchAll(/<a href="([^"]+)" class="course-card"[^>]*data-legacy="true"[^>]*>([\s\S]*?)<\/a>/g)];
ok('catalogue shows a Legacy copy pill on every marked card',
  legacyCards.length === legacyIds.size && legacyCards.every((m) => m[2].includes('course-pill--legacy')),
  'cards ' + legacyCards.length + ' vs ids ' + legacyIds.size);

const strayLegacy = entries.filter((e) => e.legacyDuplicateOf && !legacyIds.has(e.id)).map((e) => e.id);
ok('no workshop is marked legacy without a course tab', strayLegacy.length === 0, strayLegacy.slice(0, 5).join(', '));

const stripCss = read('style-workshop-hub.css');
ok('hub stylesheet styles the course strip and legacy pill',
  /\.ws-multi-course/.test(stripCss) && /\.course-pill--legacy/.test(stripCss));

if (failures) {
  console.log('\nFAIL multi-engine-courses: ' + failures + ' check(s) failed');
  process.exit(1);
}
console.log('\nPASS multi-engine-courses: 4 course pages, engine tabs, legacy marks and catalogue strip');
