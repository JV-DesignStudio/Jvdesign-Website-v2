#!/usr/bin/env node
/*
 * validate-stats.js - one source of truth for visitor-facing product counts.
 *
 * - Exact counts come from content/stats.json (generated from the content pipeline).
 * - The rounded strings visitors see come from content/marketing.json (hand-authored).
 * - This gate fails if a display overstates reality, if a headline stat element
 *   disagrees, if the homepage JSON-LD ItemList is stale, or if a page reintroduces
 *   a known-stale count. Run: node validate-stats.js   (and via npm run validate)
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const stats = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stats.json'), 'utf8'));
const marketing = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/marketing.json'), 'utf8'));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const workshopsCatalogue = JSON.parse(read('content/workshops.json'));

const errors = [];
const add = (m) => errors.push(m);

// 0) stats.workshops must be the generated workshop catalogue count, and the
//    per-engine totals must add up to it. Engine hub pages are not workshops.
if (Number.isInteger(stats.workshops) && stats.workshops !== workshopsCatalogue.length)
  add(`content/stats.json workshops ${stats.workshops} != content/workshops.json ${workshopsCatalogue.length}`);
const engineSum = Object.values(stats.engines || {}).reduce((a, b) => a + (Number(b) || 0), 0);
if (Number.isInteger(stats.workshops) && engineSum !== stats.workshops)
  add(`content/stats.json engines sum ${engineSum} != workshops ${stats.workshops}`);

// 1) A rounded display must never overstate the real count.
for (const [key, m] of Object.entries(marketing)) {
  if (key.startsWith('_')) continue;
  const real = stats[key];
  const num = parseInt(String(m.display).replace(/[^0-9]/g, ''), 10);
  if (!Number.isFinite(real)) add(`content/stats.json is missing "${key}"`);
  else if (!Number.isFinite(num) || num > real) add(`marketing.${key} "${m.display}" overstates the real count (${real})`);
  else if (m.min && real < m.min) add(`marketing.${key} min ${m.min} > real ${real}`);
}

const entityOf = (label) => {
  const l = label.toLowerCase();
  if (/books?/.test(l)) return 'books';
  if (/workshops?/.test(l)) return 'workshops';
  if (/games?/.test(l)) return 'games';
  if (/tools?/.test(l)) return 'tools';
  return null;
};

// 1b) Total-count phrases in the main marketing copy must use the canonical
//     marketing.json display string, not a different total with or without +.
const TOTAL_COUNT_PAGES = ['index.html', 'pages/about.html', 'pages/faq.html', 'pages/press.html', 'pages/downloads.html'];
const TOTAL_COUNT_RE = /\b(\d{2,3})\+?\s+(?:(?:free|interactive|guided|step-by-step|browser|creative|picture)\s+){0,3}(workshops?|courses?|games?|tools?|books?)\b/gi;
for (const f of TOTAL_COUNT_PAGES) {
  const html = read(f);
  const re = new RegExp(TOTAL_COUNT_RE.source, 'gi');
  let m;
  while ((m = re.exec(html))) {
    const ent = entityOf(m[2]);
    if (!ent) continue;
    const phrase = m[0].replace(/\s+/g, ' ').trim();
    const num = parseInt(m[1], 10);
    const want = parseInt(marketing[ent].display.replace(/[^0-9]/g, ''), 10);
    const wantPlus = marketing[ent].display.includes('+');
    const hasPlus = phrase.includes('+');
    if (num !== want || hasPlus !== wantPlus)
      add(`${f}: count phrase "${phrase}" must match marketing.${ent}.display "${marketing[ent].display}"`);
  }
}

// The workshop hub CollectionPage JSON-LD must state the canonical display too.
const wsLd = read('pages/workshop.html').match(/"name":"Workshop: ([0-9]+\+?) Free Interactive Courses/);
if (!wsLd) add('pages/workshop.html: CollectionPage name is missing the workshop count');
else if (wsLd[1] !== marketing.workshops.display)
  add(`pages/workshop.html: CollectionPage name shows "${wsLd[1]}", expected "${marketing.workshops.display}"`);

// Press kit inline counts must show the canonical display (the + sits outside the span).
const pressHtml = read('pages/press.html');
for (const [id, suffix, want] of [
  ['pressWorkshopCount', '+', marketing.workshops.display],
  ['pressGameCount', '', marketing.games.display],
  ['pressToolCount', '+', marketing.tools.display],
  ['pressBookCount', '', marketing.books.display],
]) {
  const m = pressHtml.match(new RegExp(`id="${id}"[^>]*>([^<]+)<`));
  if (!m) add(`pages/press.html: #${id} is missing`);
  else if ((m[1].trim() + suffix) !== want)
    add(`pages/press.html: #${id} shows "${m[1].trim()}${suffix}", expected "${want}"`);
}

// 2) Headline stat elements must show the canonical display string.
// pages/learn-hub.html is a redirect to /workshop and carries no stats.
const STAT_FILES = ['index.html', 'pages/about.html'];
const STAT_RE = /class="[^"]*(?:hero-stat-num|stat-num|stat-val)[^"]*">\s*([^<]+?)\s*<\/div>\s*<div class="[^"]*(?:hero-stat-label|stat-label|stat-lbl)[^"]*">\s*([^<]+?)\s*<\/div>/g;
for (const f of STAT_FILES) {
  const html = read(f);
  let m, seen = 0;
  while ((m = STAT_RE.exec(html))) {
    const value = m[1].trim().replace(/&amp;/g, '&');
    const label = m[2].trim().replace(/&amp;/g, '&');
    const ent = entityOf(label);
    if (!ent) continue;
    seen++;
    if (value !== marketing[ent].display) add(`${f}: "${label}" shows "${value}", expected "${marketing[ent].display}"`);
  }
  if (!seen) add(`${f}: no headline stat elements matched (markup or pattern changed?)`);
}

// 3) Homepage structured data must use the exact workshop count.
const n = read('index.html').match(/"numberOfItems"\s*:\s*(\d+)/);
if (!n) add('index.html: numberOfItems missing from JSON-LD');
else if (Number(n[1]) !== stats.workshops) add(`index.html: numberOfItems ${n[1]} != stats.workshops ${stats.workshops}`);

// 4) Known-stale phrases must never reappear on marketing pages.
const FORBID = [
  [/\b(?:160|170|178|182|187|193)\s+(?:free\s+|interactive\s+|guided\s+)?(?:workshops?|courses?)/i, 'stale workshop/course count'],
  [/\b(?:248|269|270|280)\+?\s+(?:free\s+|interactive\s+|step-by-step\s+)?(?:workshops?|courses?)/i, 'workshop/course count disagrees with marketing.json'],
  [/\b(?:32|38)\s+(?:free\s+|listed\s+|browser\s+)?games?/i, 'stale games count'],
  [/\b(?:30|35|60)\+?\s+(?:free\s+|creative\s+|focused\s+|browser\s+)?tools?/i, 'stale tools count'],
  [/\b6\s+books?\s/i, 'stale books count (should be 5)'],
];
const MARKET_PAGES = ['index.html', 'pages/about.html', 'pages/faq.html', 'pages/learn-hub.html', 'pages/press.html', 'pages/workshop.html', 'pages/downloads.html'];
for (const f of MARKET_PAGES) {
  const html = read(f);
  for (const [re, what] of FORBID) {
    const mm = html.match(re);
    if (mm) add(`${f}: ${what} "${mm[0].trim()}"`);
  }
}

// 5) No un-replaced STAT markers should remain after build.
const STAT_MARKER = /<!-- STAT:\w+ -->/g;
for (const f of MARKET_PAGES) {
  const html = read(f);
  const sm = html.match(STAT_MARKER);
  if (sm) add(`${f}: ${sm.length} un-replaced STAT marker(s) - run node build.js first`);
}

// 6) Catalogue pages must state the same count as marketing.json (A947). The games
//    page curates its grid at runtime (standalone apps live elsewhere), so its
//    advertised total is the marketing display; tools page states the tools display.
// 6) The arcade is the single catalogue (A947). Its advertised games count is
//    the live registry line-up; the tools page states the tools display.
const registrySrc = read('games-registry.js');
const extraSrc = read('games-extras.js');
const lineup = (registrySrc.match(/"id"\s*:/g) || []).length + (extraSrc.match(/"id"\s*:/g) || []).length;
if (lineup !== parseInt(marketing.games.display.replace(/[^0-9]/g, ''), 10))
  add(`games-registry.js: live line-up ${lineup} != marketing.games.display "${marketing.games.display}"`);
if (!read('arcade.html').includes('window.JVDS_GAMES'))
  add('arcade.html: does not read the registry line-up');
const toolsHtml = read('pages/dev-tools.html');
if (!toolsHtml.includes(marketing.tools.display))
  add(`pages/dev-tools.html: does not state the tools count "${marketing.tools.display}"`);

if (errors.length) {
  console.error(`\n✗ validate-stats: ${errors.length} issue(s):`);
  errors.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}
const keys = Object.keys(marketing).filter((k) => !k.startsWith('_'));
console.log(`✓ validate-stats: counts consistent - ${keys.map((k) => `${k} ${stats[k]} (show "${marketing[k].display}")`).join(', ')}`);
