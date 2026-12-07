#!/usr/bin/env node
// tests/terraria-setup-flow.js
// Fast, no-browser regression check for the Terraria World Workshop flow:
// every episode states the paid game and free tools, shows one Episode N of 12
// label, and carries real Previous / Next / All episodes links in the series
// strip. The setup block must stay in sync with partials/terraria-need.html.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WS = path.join(ROOT, 'workshops');

const EPISODES = [
  { n: 1, slug: 'terraria-world-ep1-setup', prev: null, next: 'terraria-world-ep2-world-file' },
  { n: 2, slug: 'terraria-world-ep2-world-file', prev: 'terraria-world-ep1-setup', next: 'terraria-world-ep3-first-change' },
  { n: 3, slug: 'terraria-world-ep3-first-change', prev: 'terraria-world-ep2-world-file', next: 'terraria-world-ep4-layers' },
  { n: 4, slug: 'terraria-world-ep4-layers', prev: 'terraria-world-ep3-first-change', next: 'terraria-world-ep5-biomes' },
  { n: 5, slug: 'terraria-world-ep5-biomes', prev: 'terraria-world-ep4-layers', next: 'terraria-world-ep6-build-decorate' },
  { n: 6, slug: 'terraria-world-ep6-build-decorate', prev: 'terraria-world-ep5-biomes', next: 'terraria-world-ep7-tunnels' },
  { n: 7, slug: 'terraria-world-ep7-tunnels', prev: 'terraria-world-ep6-build-decorate', next: 'terraria-world-ep8-new-area' },
  { n: 8, slug: 'terraria-world-ep8-new-area', prev: 'terraria-world-ep7-tunnels', next: 'terraria-world-ep9-package-share' },
  { n: 9, slug: 'terraria-world-ep9-package-share', prev: 'terraria-world-ep8-new-area', next: 'terraria-world-ep10-fix-it' },
  { n: 10, slug: 'terraria-world-ep10-fix-it', prev: 'terraria-world-ep9-package-share', next: 'terraria-world-ep11-play-share' },
  { n: 11, slug: 'terraria-world-ep11-play-share', prev: 'terraria-world-ep10-fix-it', next: 'terraria-world-ep12-design' },
  { n: 12, slug: 'terraria-world-ep12-design', prev: 'terraria-world-ep11-play-share', next: null }
];

const partial = fs.readFileSync(path.join(ROOT, 'partials', 'terraria-need.html'), 'utf8').trim();
const problems = [];

function read(slug) {
  return fs.readFileSync(path.join(WS, slug + '.html'), 'utf8');
}

function checkNeed(label, html) {
  if (!html.includes('class="terraria-need"')) problems.push(label + ': missing What you will need block');
  if (!/Terraria \(a <strong>paid game<\/strong>\)/.test(html)) problems.push(label + ': does not state Terraria is a paid game');
  if (!/<strong>tModLoader<\/strong> \(free\)/.test(html)) problems.push(label + ': does not state tModLoader is free');
  if (!/<strong>TEdit<\/strong> \(free\)/.test(html)) problems.push(label + ': does not state TEdit is free');
  const marker = html.match(/<!-- BUILD:terraria-need -->\n([\s\S]*?)\n<!-- \/BUILD:terraria-need -->/);
  if (!marker) {
    problems.push(label + ': setup block is not wrapped in BUILD:terraria-need markers');
  } else if (marker[1] !== partial) {
    problems.push(label + ': inline setup block drifted from partials/terraria-need.html');
  }
}

for (const ep of EPISODES) {
  const html = read(ep.slug);
  const label = ep.slug;
  checkNeed(label, html);

  const stripMatch = html.match(/<div class="series-strip series-strip--terraria"[\s\S]*?\n<\/div>/);
  const strip = stripMatch ? stripMatch[0] : '';
  if (!strip) {
    problems.push(label + ': missing static series strip');
  } else {
    if (!strip.includes('Episode ' + ep.n + ' of 12')) problems.push(label + ': series strip missing Episode ' + ep.n + ' of 12');
    if (!strip.includes('>All episodes</a>')) problems.push(label + ': series strip missing All episodes link');
    if (ep.prev && !strip.includes('href="' + ep.prev + '.html"')) problems.push(label + ': series strip missing previous episode link');
    if (!ep.prev && strip.includes('&larr; Previous')) problems.push(label + ': first episode should not show a previous link');
    if (ep.next && !strip.includes('href="' + ep.next + '.html"')) problems.push(label + ': series strip missing next episode link');
    if (!ep.next && strip.includes('Next &rarr;')) problems.push(label + ': last episode should not show a next link');
  }

  if (html.includes('/assets/js/workshop-course-nav.js')) {
    problems.push(label + ': duplicate JS course nav should be removed');
  }
  if (html.includes('A44:tool-callout:terraria-studio')) {
    problems.push(label + ': dead terraria-studio callout still present');
  }
  if (ep.slug !== 'terraria-world-ep10-fix-it' && !html.includes('terraria-world-workshop.html#twPlannerTitle')) {
    problems.push(label + ': missing browser-planner callout link');
  }
  if (html.indexOf('class="terraria-need"') > html.indexOf('class="hero"')) {
    problems.push(label + ': What you will need block should sit above the hero');
  }
}

const hub = read('terraria-world-workshop');
checkNeed('terraria-world-workshop', hub);
if (hub.includes('browser studio')) problems.push('terraria-world-workshop: still says browser studio');
if (!hub.includes('browser planner')) problems.push('terraria-world-workshop: should name the browser planner');
if (hub.includes('Start walk test') || hub.includes('Download your world')) {
  problems.push('terraria-world-workshop: 15-minute box names planner features that do not exist');
}

const engine = read('engine-terraria');
if (!engine.includes('class="hub-need"')) problems.push('engine-terraria: missing honest setup note');
if (!engine.includes('paid game')) problems.push('engine-terraria: does not state Terraria is a paid game');
if (!engine.includes('tModLoader')) problems.push('engine-terraria: does not name tModLoader');
if (!engine.includes('Start Episode 1')) problems.push('engine-terraria: primary CTA should start Episode 1');
if (!engine.includes('"coursePrerequisites"')) problems.push('engine-terraria: CollectionPage courses missing coursePrerequisites');
if (engine.includes('id="s-start"') || engine.includes('Start here with Terraria')) {
  problems.push('engine-terraria: duplicate Start here section should be gone');
}
if (!engine.includes('12 episodes + cheat sheet')) problems.push('engine-terraria: hero count should be 12 episodes + cheat sheet');
if (engine.includes('14 workshops')) problems.push('engine-terraria: stale 14 workshops count');
if (engine.includes('Studios, cheat sheets and templates')) problems.push('engine-terraria: section heading should not promise studios');
if (engine.includes('opens a mod project')) problems.push('engine-terraria: checkpoint copy still says mod project');
if (!engine.includes('<a href="terraria-world-ep1-setup.html" class="course-card"')) {
  problems.push('engine-terraria: episode list should start with Episode 1');
}
if (engine.includes('<a href="terraria-world-workshop.html" class="course-card"')) {
  problems.push('engine-terraria: series hub should not be listed as a workshop card');
}

for (const ep of EPISODES) {
  if (!read(ep.slug).includes('"coursePrerequisites"')) {
    problems.push(ep.slug + ': Course JSON missing coursePrerequisites');
  }
}
if (!hub.includes('"coursePrerequisites"')) {
  problems.push('terraria-world-workshop: Course JSON missing coursePrerequisites');
}

// The hub tracker reads one localStorage key per episode. Those keys must match
// the WORKSHOP_KEY each episode actually writes, or progress never reaches 12/12.
const hubJs = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'inline', 'workshops-terraria-world-workshop-5.js'), 'utf8');
if (hubJs.includes('open the Studio')) problems.push('hub progress copy still points at a Studio');
const hubKeys = [...hubJs.matchAll(/jvds-terraria-world-ep\d+-v2/g)].map((m) => m[0]);
if (hubKeys.length !== EPISODES.length) {
  problems.push('hub tracker should name ' + EPISODES.length + ' episode keys, found ' + hubKeys.length);
}
for (const ep of EPISODES) {
  const keyPath = path.join(ROOT, 'assets', 'js', 'inline', 'workshops-' + ep.slug + '-4.js');
  if (!fs.existsSync(keyPath)) {
    problems.push(ep.slug + ': missing inline workshop key script');
    continue;
  }
  const keyMatch = fs.readFileSync(keyPath, 'utf8').match(/window\.WORKSHOP_KEY\s*=\s*'([^']+)'/);
  const key = keyMatch ? keyMatch[1] : null;
  if (!key) problems.push(ep.slug + ': WORKSHOP_KEY not set');
  else if (key !== hubKeys[ep.n - 1]) {
    problems.push(ep.slug + ': WORKSHOP_KEY ' + key + ' does not match hub tracker key ' + hubKeys[ep.n - 1]);
  }
}

const cheat = read('terraria-modding-cheatsheet');
if (cheat.includes('class="terraria-need"')) problems.push('terraria-modding-cheatsheet: reference page should stay untouched');

const search = fs.readFileSync(path.join(ROOT, 'search-index.json'), 'utf8');
if (search.includes('with Terraria and tModLoader. 14 workshops, ages 10+.')) {
  problems.push('search-index.json still has the old Terraria description');
}
if (!search.includes('You need the paid Terraria game plus free tModLoader')) {
  problems.push('search-index.json is missing the new Terraria description');
}

if (problems.length) {
  console.error('FAIL tests/terraria-setup-flow.js');
  problems.forEach((p) => console.error(' - ' + p));
  process.exit(1);
}
console.log(
  'PASS terraria-setup-flow: ' + EPISODES.length +
  ' episodes + hub have paid/free setup copy, Episode N of 12 and static Previous/Next/All episodes links'
);
