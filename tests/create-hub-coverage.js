#!/usr/bin/env node
/* Create-hub coverage: every tool in content/tools.json must be discoverable.
 *
 * /create is generated from pages/dev-tools.html (scripts/build-create-hub.js),
 * and tools-qa already proves content/tools.json matches the indexable pages.
 * This closes the remaining gap: a catalogued tool that no hub card or support
 * link points at. The ten 3D builders are deliberately collapsed into one
 * "3D Builder" card, so they are checked against that target instead.
 *
 * Run: node tests/create-hub-coverage.js
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const tools = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'tools.json'), 'utf8'));
const hub = fs.readFileSync(path.join(ROOT, 'pages', 'dev-tools.html'), 'utf8');
const norm = (href) => String(href || '')
  .split('#')[0].split('?')[0]
  .replace(/^\.\.\//, '')
  .replace(/^\//, '');
const guidesHub = fs.readFileSync(path.join(ROOT, 'guides', 'index.html'), 'utf8');
const guideLinks = new Set([...guidesHub.matchAll(/href="([^"]+)"/g)].map((m) => norm(m[1])));
const linkedGuide = (target) => guideLinks.has(target) || [...guideLinks].some((l) => l === target || l.endsWith('/' + target));

const hubLinks = new Set();
for (const m of hub.matchAll(/href="([^"]+)"/g)) {
  const n = norm(m[1]);
  if (n) hubLinks.add(n);
}
const linked = (target) => hubLinks.has(target) || [...hubLinks].some((l) => l === target || l.endsWith('/' + target));

// Ten builders share one hub card.
const GROUPED = {
  'rocket-builder': 'workshops/3d-builder.html',
  'robot-builder': 'workshops/3d-builder.html',
  'castle-builder': 'workshops/3d-builder.html',
  'space-station-builder': 'workshops/3d-builder.html',
  'fairy-tale-builder': 'workshops/3d-builder.html',
  'pirate-ship-builder': 'workshops/3d-builder.html',
  'steampunk-airship-builder': 'workshops/3d-builder.html',
  'race-car-builder': 'workshops/3d-builder.html',
  'submarine-builder': 'workshops/3d-builder.html',
  'pirate-cannon-builder': 'workshops/3d-builder.html',
  'phone-stand-builder': 'workshops/3d-builder.html'
};

// Deliberately not on the Create hub.
const UNLISTED = {
  'gallery': 'tool showcase handled by /pages/gallery.html',
  'lap-pad': 'family colouring activity, linked from Home and Pixel Studio'
};

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : ''));
  if (!ok) failures++;
}

let covered = 0, guideTools = 0;
for (const t of tools) {
  const id = t.id;
  const target = norm(t.href || t.url) || ('tools/' + id + '.html');
  if (t.section === 'guides') {
    guideTools++;
    check(id + ' is linked from the Guides hub', linkedGuide(target), target);
    continue;
  }

  if (GROUPED[id]) {
    const mapped = GROUPED[id];
    check(id + ' grouped under its hub card', linked(mapped) && fs.existsSync(path.join(ROOT, mapped)), mapped);
    continue;
  }
  if (UNLISTED[id]) {
    check(id + ' intentionally unlisted', fs.existsSync(path.join(ROOT, target)), UNLISTED[id]);
    continue;
  }
  covered++;
  check(id + ' is linked from the Create hub', linked(target), target);
  check(id + ' page exists', fs.existsSync(path.join(ROOT, target)), target);
}

// Every card/link on the hub must point at a real file.
const broken = [];
for (const href of hubLinks) {
  if (!/\.(html)$/.test(href)) continue;
  if (!fs.existsSync(path.join(ROOT, href))) broken.push(href);
}
check('every Create hub tool link exists', broken.length === 0, broken.slice(0, 5).join(', '));

console.log(`\ncreate-hub-coverage: ${tools.length} catalogue entries, ${guideTools} guides checked on /guides, ${covered} tools linked directly, ${Object.keys(GROUPED).length} grouped, ${Object.keys(UNLISTED).length} unlisted`);
console.log(failures ? failures + ' FAILURE(S)' : 'PASS create-hub-coverage');
process.exit(failures ? 1 : 0);
