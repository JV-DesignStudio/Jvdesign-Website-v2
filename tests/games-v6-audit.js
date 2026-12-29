#!/usr/bin/env node
/*
 * tests/games-v6-audit.js
 * Guards the A3627 / A3599 games audit: every card in content/games.json has
 * the full release metadata set, the audit report covers all 34 cards with a
 * valid Ready/Beta/Experiment status, and browser evidence exists for 390/1440.
 * Run: node tests/games-v6-audit.js
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/games.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports/games-v6-audit.json'), 'utf8'));
const ALLOWED = ['READY', 'BETA', 'EXPERIMENT'];
let failures = 0;
const check = (name, ok, detail) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) failures++; };

check('cards loaded', cards.length === 34, cards.length + ' cards');
check('every card carries status', cards.every(c => ALLOWED.includes(String(c.status).toUpperCase())), cards.filter(c => !ALLOWED.includes(String(c.status).toUpperCase())).map(c => c.id).join(', '));
check('every card carries difficulty', cards.every(c => c.difficulty));
check('every card carries session length', cards.every(c => c.session));
check('every card carries skills', cards.every(c => c.skills));
check('every card carries controls text', cards.every(c => c.controls));
check('every card carries a workshop link', cards.every(c => c.workshop && c.workshop.url));
check('every card has a description', cards.every(c => c.desc && c.desc.length >= 40));
check('every card has age guidance', cards.every(c => c.age));

check('report covers every card', report.games.length === cards.length, report.games.length + ' rows');
check('report ids match cards', report.games.every((g, i) => g.id === cards[i].id));
check('report statuses valid', report.games.every(g => ALLOWED.includes(g.recommendedStatus)));
check('report has 390 browser evidence', report.games.every(g => g.browser && g.browser['390'] && g.browser['390'].loaded));
check('report has 1440 browser evidence', report.games.every(g => g.browser && g.browser['1440'] && g.browser['1440'].loaded));
check('report browser smoke has no uncaught errors', report.games.every(g => !['390', '1440'].some(vp => (g.browser[vp].errors || []).length)));
check('report defects are explicit open follow-ups', report.games.filter(g => g.defects.length).every(g => g.defects.every(d => typeof d === 'string' && d.length > 8)));
check('summary counts agree', report.summary.totalGames === cards.length && report.summary.gamesWithDefects === report.games.filter(g => g.defects.length).length);
check('markdown report written', fs.existsSync(path.join(ROOT, 'reports/games-v6-audit.md')));

if (failures) { console.log('\n' + failures + ' CHECK(S) FAILED'); process.exit(1); }
console.log('\nALL GAMES V6 AUDIT CHECKS PASSED');
