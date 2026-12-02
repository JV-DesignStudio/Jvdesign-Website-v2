// tests/workshop-school-labels.js (A3212)
// The workshop layout toggle used to say At School and Built at school. This
// guards that the learner-facing copy no longer uses school wording, while the
// internal toggle identifiers stay so the mode JS keeps working.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'workshops');
let failures = 0;
const check = (name, ok, detail) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : '')); if (!ok) failures++; };

const banned = [
  'At School', 'At school', 'Built at school', 'Made at school', 'school build',
  'school computer', 'school computers', 'school network', 'school networks',
  'school PC', 'school-computer', 'school bag', 'School or library computer',
  'school or home network', 'school makerspace', 'school IT reset', 'school IT'
];
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.html'));
const hits = [];
for (const f of files) {
  const s = fs.readFileSync(path.join(DIR, f), 'utf8');
  for (const b of banned) if (s.includes(b)) hits.push(f + ': ' + b);
}
check('workshop pages have no school wording in learner copy', hits.length === 0, hits.slice(0, 5).join(' ; '));

const sample = fs.readFileSync(path.join(DIR, 'godot-tutorial-canvas.html'), 'utf8');
check('one-screen tab label present', /id="tab-school">One screen<\/button>/.test(sample));
check('take-home label reworded', sample.includes('Built on this computer'));
check('layout toggle identifiers kept', sample.includes('data-phase="school"') && sample.includes('id="schoolPanel"'));

const learn = fs.readdirSync(path.join(ROOT, 'learn')).filter((f) => f.endsWith('.html'));
const learnHits = [];
for (const f of learn) {
  const s = fs.readFileSync(path.join(ROOT, 'learn', f), 'utf8');
  if (/school|classroom|teacher/i.test(s)) learnHits.push(f);
}
check('learn guides have no school/classroom/teacher wording', learnHits.length === 0, learnHits.join(', '));

console.log(failures ? '\n' + failures + ' FAILED' : '\nWorkshop labels: all checks passed');
process.exit(failures ? 1 : 0);
