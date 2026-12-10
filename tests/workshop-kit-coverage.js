// workshop-kit-coverage.js - A3390
// Every public workshop page should render the shared kit bar (See it / Do it
// here / In engine / Make it yours / Guide) so each section works like the
// Low-Poly Rally page. This fails if a workshop page that should show the kit
// loads neither the shared loader nor the kit script directly.
//
// Allowed to skip (documented, by design):
//  - engine-*       catalogue hub pages, not a single workshop
//  - 3d-builder     a tool page, not a workshop
//  - traffic-dash-play  the play page, not the workshop
//  - my-achievements, start-here  utility/hub pages
//  - godot-gatekeeper-3d-part2, traffic-dash-workshop  already ship their own
//    Play/Build/Download hero, so the shared bar would duplicate it
// Run: node tests/workshop-kit-coverage.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORKSHOPS = path.join(ROOT, 'workshops');

const SKIP = new Set([
  '3d-builder',
  'godot-gatekeeper-3d-part2',
  'my-achievements',
  'start-here',
  'traffic-dash-play',
  'traffic-dash-workshop'
]);

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : ' :: ' + extra));
  if (!cond) failures++;
};

const files = fs.readdirSync(WORKSHOPS).filter((f) => f.endsWith('.html'));
const missing = [];
let publicPages = 0;

for (const file of files) {
  const html = fs.readFileSync(path.join(WORKSHOPS, file), 'utf8');
  if (/<meta\s+name=["']robots["'][^>]*noindex/i.test(html)) continue; // drafts/canvas prototypes
  publicPages++;
  const slug = file.replace(/\.html$/, '');
  if (/workshop-enhancements\.js/.test(html) || /\/assets\/js\/workshop-kit\.js/.test(html)) continue;
  if (/^engine-/.test(slug) || SKIP.has(slug)) continue;
  missing.push(slug);
}

ok('every public workshop page renders the shared kit or is on the allowlist (' + publicPages + ' public pages)', missing.length === 0, missing.slice(0, 8).join(', '));

// The three pages this card wired must actually include the kit script.
const wired = ['godot-gatekeeper-3d-part1', 'terraria-mod-ep1-setup', 'terraria-mod-workshop'];
const notWired = wired.filter((slug) => {
  const html = fs.readFileSync(path.join(WORKSHOPS, slug + '.html'), 'utf8');
  return !/\/assets\/js\/workshop-kit\.js/.test(html);
});
ok('the no-bar workshop pages now load the kit (' + wired.length + ')', notWired.length === 0, notWired.join(', '));

// The kit script must still exist and mount the bar.
const kit = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'workshop-kit.js'), 'utf8');
ok('kit script mounts the bar (.ws-kit)', /ws-kit/.test(kit) && /fetch\('\/content\/workshop-kits\.json'/.test(kit));

if (failures) {
  console.log('\nFAIL workshop-kit-coverage: ' + failures + ' check(s) failed');
  process.exit(1);
}
console.log('\nPASS workshop-kit-coverage: every workshop page shows the kit bar or is a documented exception');
