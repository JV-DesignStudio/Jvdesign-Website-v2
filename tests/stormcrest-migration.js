#!/usr/bin/env node
// Checks the Stormcrest Royale split: standalone repo at F:/Website/stormcrest-royale,
// website tools reading it, and the public workshop ending at Stage 5.
// Run: node tests/stormcrest-migration.js
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const WORKSPACE = path.resolve(ROOT, '..');
const STANDALONE = path.join(WORKSPACE, 'stormcrest-royale');
const WS = path.join(ROOT, 'workshops');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const read = (p) => fs.readFileSync(p, 'utf8');

check('full game is a standalone git project outside the website repo',
  fs.existsSync(path.join(STANDALONE, 'project.godot')) &&
  fs.existsSync(path.join(STANDALONE, '.git')) &&
  fs.existsSync(path.join(STANDALONE, 'scripts', 'player.gd')) &&
  fs.existsSync(path.join(STANDALONE, 'scripts', 'projectile.gd')) &&
  fs.existsSync(path.join(STANDALONE, 'scripts', 'grenade.gd')) &&
  fs.existsSync(path.join(STANDALONE, 'tests', 'smoke.gd')) &&
  fs.existsSync(path.join(STANDALONE, 'run_tests.ps1')) &&
  fs.existsSync(path.join(STANDALONE, 'build_web.ps1')) &&
  !fs.existsSync(path.join(ROOT, 'workshop-starters', 'stormcrest-royale')),
  STANDALONE);

const standaloneReadme = read(path.join(STANDALONE, 'README.txt'));
const standaloneNotes = read(path.join(STANDALONE, 'NOTES.md'));
const standaloneStart = read(path.join(STANDALONE, 'START_HERE.md'));
const standaloneBuild = read(path.join(STANDALONE, 'build_web.ps1'));
check('standalone project carries its own docs, build path and test runner',
  /standalone Stormcrest Royale game project/i.test(standaloneReadme) &&
  /own git repository/i.test(standaloneReadme) &&
  /five-stage workshop/i.test(standaloneStart) &&
  /Jvdesign-Website-v2/.test(standaloneBuild) &&
  /run_tests\.ps1/.test(standaloneReadme) &&
  fs.existsSync(path.join(STANDALONE, 'NOTES.md')) && standaloneNotes.length > 1000);

const zipScript = read(path.join(ROOT, 'scripts', 'build-battle-royale-zip.js'));
const cpsScript = read(path.join(ROOT, 'scripts', 'build-battle-royale-checkpoints.js'));
const labScript = read(path.join(ROOT, 'scripts', 'build-godot-lab-projects.js'));
check('website builders read the standalone project and only five checkpoints',
  zipScript.includes("path.join(ROOT, '..', 'stormcrest-royale')") &&
  cpsScript.includes("path.join(ROOT, '..', 'stormcrest-royale')") &&
  cpsScript.includes("n: 5, title: 'Build the Island'") &&
  !/n: 6|n: 7|n: 8|n: 9/.test(cpsScript) &&
  labScript.includes("folder: '../stormcrest-royale'"));

const hub = read(path.join(WS, 'stormcrest-royale-workshop.html'));
check('workshop hub is a five-stage course ending at Stage 5',
  hub.includes('data-workshop-total="5"') &&
  hub.includes('0 / 5 stages done') &&
  hub.includes('aria-valuemax="5"') &&
  hub.includes('5 guided stages') &&
  hub.includes('Five stages. Work through them in order') &&
  hub.includes('id="continue"') &&
  hub.includes('You finished all five stages!') &&
  !/stormcrest-royale-stage-[6-9]\.html/.test(hub) &&
  !hub.includes('stormcrest-royale-labs.html') &&
  !hub.includes('stormcrest-royale-advance.html') &&
  !/battle-royale-checkpoint-[6-9]\.zip/.test(hub));

const stage5 = read(path.join(WS, 'stormcrest-royale-stage-5.html'));
check('Stage 5 is the final stage and hands off to the full game',
  stage5.includes('data-workshop-total="5"') &&
  stage5.includes('Workshop complete: Play the full game') &&
  stage5.includes('href="demos/stormcrest-royale/index.html"') &&
  stage5.includes('data-workshop-next="stormcrest-royale-full-game"') &&
  !stage5.includes('stormcrest-royale-stage-6.html') &&
  !stage5.includes('stormcrest-royale-labs.html') &&
  !stage5.includes('stormcrest-royale-advance.html'));

const activePages = [hub, ...Array.from({ length: 5 }, (_, i) => read(path.join(WS, `stormcrest-royale-stage-${i + 1}.html`)))];
check('active stage pages carry five-stage progress and play-full-game links',
  activePages.every((s) => s.includes('data-workshop-total="5"') && s.includes('Play full game') && !s.includes('stormcrest-royale-advance.html') && !s.includes('stormcrest-royale-labs.html')));

const archivedNames = ['stormcrest-royale-stage-6.html', 'stormcrest-royale-stage-7.html', 'stormcrest-royale-stage-8.html', 'stormcrest-royale-stage-9.html', 'stormcrest-royale-labs.html', 'stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'];
check('legacy stages and extras are marked archived and noindex',
  archivedNames.every((f) => {
    const s = read(path.join(WS, f));
    return s.includes('data-workshop-archived="true"') && /<meta name="robots" content="noindex/.test(s) && !/battle-royale-checkpoint-[6-9]\.zip/.test(s);
  }));

const sharedJs = read(path.join(ROOT, 'assets', 'js', 'stormcrest-workshop.js'));
check('shared progress script defaults to five stages and shows the archive notice',
  sharedJs.includes("|| 5;") && sharedJs.includes('brArchivedNote') && sharedJs.includes('Archived stage:') && sharedJs.includes('stormcrest-royale-workshop.html#continue'));

check('checkpoint downloads end at Stage 5',
  [1, 2, 3, 4, 5].every((n) => fs.existsSync(path.join(ROOT, `battle-royale-checkpoint-${n}.zip`))) &&
  [6, 7, 8, 9].every((n) => !fs.existsSync(path.join(ROOT, `battle-royale-checkpoint-${n}.zip`))));

const catalogue = JSON.parse(read(path.join(ROOT, 'content', 'workshops.json')));
const mainEntry = catalogue.find((w) => w.id === 'stormcrest-royale-workshop');
check('workshop catalogue lists the five-stage course and hides archived stages',
  !!mainEntry && mainEntry.steps === 5 && /five-stage starter workshop/i.test(mainEntry.desc) &&
  !catalogue.some((w) => /^stormcrest-royale-(stage-[6-9]|labs|advance)/.test(w.id)));

const projects = read(path.join(WORKSPACE, 'PROJECTS.md'));
const rootIgnore = read(path.join(WORKSPACE, '.gitignore'));
check('workspace project map and ignore rules know the standalone repo',
  /stormcrest-royale/.test(projects) && rootIgnore.includes('/stormcrest-royale/'));

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest migration');
  process.exit(1);
}
console.log('\nPASS: Stormcrest Royale standalone project and five-stage workshop migration');
