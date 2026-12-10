// workshop-previews.js - A3410
// Workshops that cannot run in a browser (mods, Blender, TinkerCAD) should show
// a "What you'll build" preview from the outcome copy instead of a blank note.
// Run: node tests/workshop-previews.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : ' :: ' + extra));
  if (!cond) failures++;
};

const kits = JSON.parse(read('content/workshop-kits.json')).kits;
const outcomes = new Map(JSON.parse(read('content/workshop-outcomes.json')).map((o) => [o.id, o]));

const eligible = kits.filter((k) => {
  if (k.demo) return false;
  if (!k.demoReason) return false;
  if (/^(?:This is a tool|Reference page)/.test(k.demoReason)) return false;
  const o = outcomes.get(k.id);
  return !!(o && o.learn);
});

const missing = eligible.filter((k) => !k.preview || !k.preview.project || !k.preview.learn);
ok('every no-demo project workshop with an outcome has a preview (' + eligible.length + ')', missing.length === 0, missing.slice(0, 6).map((k) => k.id).join(', '));

const badPreview = [];
for (const k of kits) {
  if (!k.preview) continue;
  if (k.demo) badPreview.push(k.id + ' has a demo and a preview');
  if (!k.preview.project || k.preview.project.length < 3) badPreview.push(k.id + ' preview has no project');
  if (!k.preview.learn || k.preview.learn.length < 20) badPreview.push(k.id + ' preview has short learn text');
  if (k.demoReason && /^(?:This is a tool|Reference page)/.test(k.demoReason)) badPreview.push(k.id + ' preview on a tool/reference page');
}
ok('previews are well formed', badPreview.length === 0, badPreview.slice(0, 6).join('; '));

const js = read('assets/js/workshop-kit.js');
ok('kit renders the preview card', /ws-preview/.test(js) && /kit\.preview/.test(js));
ok('kit labels it What you will build', /What you\\u2019ll build/.test(js));

const withPreview = kits.filter((k) => k.preview).length;
console.log('  previews: ' + withPreview + ' of ' + kits.length + ' workshops');
ok('a meaningful number of workshops show a preview', withPreview >= 80, String(withPreview));

if (failures) {
  console.log('\nFAIL workshop-previews: ' + failures + ' check(s) failed');
  process.exit(1);
}
console.log('\nPASS workshop-previews: ' + withPreview + ' workshops show a What you will build preview');
