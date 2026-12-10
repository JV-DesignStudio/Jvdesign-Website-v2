// workshop-official-links.js - A3407
// First-party engines that cannot ship a browser project (Unreal) get a
// "Start in <engine>" link to the official starter. This checks the shared kit
// wires that link so learners have a real next step.
// Run: node tests/workshop-official-links.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'workshop-kit.js'), 'utf8');

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : ' :: ' + extra));
  if (!cond) failures++;
};

ok('kit defines an official starter map', /var OFFICIAL = \{/.test(js));
ok('Unreal has an official starter', /Unreal:\s*\{/.test(js) && /Start in Unreal/.test(js));
ok('official link points at Epic docs', /dev\.epicgames\.com\/documentation\/unreal-engine/.test(js));
ok('official link renders as an action', /if \(official\)/.test(js) && /official\.url/.test(js) && /official\.label/.test(js));
ok('official link only when install is needed', /kit\.needs === 'install'/.test(js));

if (failures) {
  console.log('\nFAIL workshop-official-links: ' + failures + ' check(s) failed');
  process.exit(1);
}
console.log('\nPASS workshop-official-links: Unreal workshops get a Start in Unreal link');
