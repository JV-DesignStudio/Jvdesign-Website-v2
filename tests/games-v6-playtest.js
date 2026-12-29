#!/usr/bin/env node
/*
 * tests/games-v6-playtest.js
 * Guards the A3599 games input smoke report: all 34 cards have a 1440
 * keyboard+mouse run and a 390 touch run, with input events actually sent.
 * Run: node tests/games-v6-playtest.js
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/games.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports/games-v6-playtest.json'), 'utf8'));
const ALLOWED = ['READY', 'BETA', 'EXPERIMENT'];
let failures = 0;
const check = (name, ok, detail) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) failures++; };

check('report covers all 34 cards', report.games.length === 34 && cards.length === 34, report.games.length + ' rows');
check('report ids match cards', report.games.every((g, i) => g.id === cards[i].id));
check('desktop 1440 run for every card', report.games.every(g => g.run['1440'] && g.run['1440'].loaded));
check('mobile 390 run for every card', report.games.every(g => g.run['390'] && g.run['390'].loaded));
check('keyboard input sent at 1440', report.games.every(g => g.run['1440'].keyboardSent));
check('mouse input sent at 1440', report.games.every(g => g.run['1440'].mouseSent));
check('touch input sent at 390', report.games.every(g => g.run['390'].touchSent));
check('play area found at both widths', report.games.every(g => g.run['1440'].playArea && g.run['390'].playArea));
check('no uncaught errors during input smoke', report.games.every(g => !g.run['1440'].errors.length && !g.run['390'].errors.length));
check('labels valid', report.games.every(g => ALLOWED.includes(g.declaredStatus) && ALLOWED.includes(g.recommendedStatus)));
check('defects explicit', report.games.filter(g => g.defects.length).every(g => g.defects.every(d => typeof d === 'string' && d.length > 8)));
check('summary totals agree', report.summary.totalGames === 34 && report.summary.gamesWithDefects === report.games.filter(g => g.defects.length).length);
check('markdown report written', fs.existsSync(path.join(ROOT, 'reports/games-v6-playtest.md')));

if (failures) { console.log('\n' + failures + ' CHECK(S) FAILED'); process.exit(1); }
console.log('\nALL GAMES V6 PLAYTEST CHECKS PASSED');
