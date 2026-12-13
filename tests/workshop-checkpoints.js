#!/usr/bin/env node
// A955 / A2336: lessons should show a checkpoint at each stage so learners know
// what the project should look like before moving on. The canvas engine renders
// a checkpoint line when a step provides one. Steps live in the externalised
// inline scripts (A1707), so this reads those, not the page HTML.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' -- ' + extra : ''));
  if (!cond) failures++;
};
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const engine = read('workshop-canvas-engine.js');
ok('canvas engine renders a step checkpoint', /step\.checkpoint/.test(engine) && /cw-checkpoint/.test(engine));
ok('canvas CSS styles the checkpoint', /\.cw-checkpoint\s*\{/.test(read('workshop-canvas.css')));

const js = read('assets/js/inline/workshops-js-platformer-builder-2.js');
const count = (js.match(/checkpoint:\s*'/g) || []).length;
ok('JS platformer builder gives every step a checkpoint', count >= 6, 'found ' + count);

// Site-wide coverage: every canvas workshop step should describe visible state.
// Steps live in any externalised script that defines window.CW_CONFIG (the
// shared canvas engine), so scan those rather than a filename pattern.
const dir = path.join(ROOT, 'assets/js/inline');
const files = fs.readdirSync(dir)
  .filter((f) => /^workshops-.*\.js$/.test(f))
  .filter((f) => /window\.CW_CONFIG/.test(fs.readFileSync(path.join(dir, f), 'utf8')));

let steps = 0;
let checkpoints = 0;
const restated = [];
for (const file of files) {
  const text = fs.readFileSync(path.join(dir, file), 'utf8');
  steps += (text.match(/goal:\s*'/g) || []).length;
  checkpoints += (text.match(/checkpoint:\s*'/g) || []).length;
  const goals = [...text.matchAll(/goal:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].trim().toLowerCase());
  const cps = [...text.matchAll(/checkpoint:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].trim().toLowerCase());
  for (let i = 0; i < Math.min(goals.length, cps.length); i++) {
    if (goals[i] && goals[i] === cps[i]) restated.push(file + ' step ' + (i + 1));
  }
}

const pct = steps ? checkpoints / steps : 0;
ok('canvas checkpoints cover at least 90% of steps', pct >= 0.9,
  checkpoints + '/' + steps + ' (' + Math.round(pct * 100) + '%)');
ok('checkpoints describe visible state, not a copy of the goal', restated.length === 0,
  restated.slice(0, 5).join(', '));

console.log(failures === 0 ? 'ALL WORKSHOP CHECKPOINT CHECKS PASSED' : failures + ' FAILURES');
process.exit(failures === 0 ? 0 : 1);
