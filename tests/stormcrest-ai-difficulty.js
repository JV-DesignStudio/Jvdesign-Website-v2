#!/usr/bin/env node
// Checks the Stormcrest AI difficulty presets, squad pressure hooks and docs.
// Run: node tests/stormcrest-ai-difficulty.js
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'workshop-starters', 'stormcrest-royale');
const settings = fs.readFileSync(path.join(SRC, 'scripts', 'settings.gd'), 'utf8');
const enemy = fs.readFileSync(path.join(SRC, 'scripts', 'enemy.gd'), 'utf8');
const game = fs.readFileSync(path.join(SRC, 'scripts', 'game.gd'), 'utf8');
const readme = fs.readFileSync(path.join(SRC, 'README.txt'), 'utf8');
const startHere = fs.readFileSync(path.join(SRC, 'START_HERE.md'), 'utf8');
const notes = fs.readFileSync(path.join(SRC, 'NOTES.md'), 'utf8');
const advance = ['stormcrest-royale-advance.html', 'stormcrest-royale-advance-code.html', 'stormcrest-royale-advance-gameplay.html', 'stormcrest-royale-advance-world.html', 'stormcrest-royale-advance-online.html', 'stormcrest-royale-advance-debug.html'].map((f) => fs.readFileSync(path.join(ROOT, 'workshops', f), 'utf8')).join('\n');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

const keys = ['accuracy', 'damage', 'fire_rate', 'speed', 'reaction', 'engage', 'squad', 'pressure'];
function scaleLine(source, label) {
  const re = label === 'easy'
    ? /return \{"accuracy": 0\.72[^\n]+\}/
    : label === 'hard'
      ? /return \{"accuracy": 1\.25[^\n]+\}/
      : /return \{"accuracy": 1\.0, "damage": 1\.0[^\n]+\}/;
  const m = source.match(re);
  return m ? m[0] : '';
}
const easy = scaleLine(settings, 'easy');
const normal = scaleLine(settings, 'normal');
const hard = scaleLine(settings, 'hard');
check('settings has easy, normal and hard presets with all eight scales', [easy, normal, hard].every((line) => keys.every((k) => line.includes('"' + k + '"'))), [easy, normal, hard].join(' | '));
check('enemy DIFFICULTY_SCALES matches the same eight scales', keys.every((k) => enemy.includes('"' + k + '"')) && enemy.includes('const DIFFICULTY_SCALES'));
check('hard is stronger and faster to react than normal', /"accuracy": 1\.25/.test(hard) && /"damage": 1\.35/.test(hard) && /"reaction": 0\.8/.test(hard) && /"squad": 1\.0/.test(hard));
check('easy is gentler than normal', /"accuracy": 0\.72/.test(easy) && /"damage": 0\.75/.test(easy) && /"reaction": 1\.15/.test(easy) && /"squad": 0\.45/.test(easy));
check('enemy applies reaction, engage, squad and pressure scales', ['reaction_scale', 'engage_scale', 'squad_scale', 'pressure_scale'].every((v) => enemy.includes(v)) && enemy.includes('float(diff.get("squad"'));
check('squad pressure flanks and ignores storm runners', enemy.includes('func on_squad_call') && enemy.includes('flank_sign') && enemy.includes('state == "storm"') && enemy.includes('share_target_with_squad'));
check('late-game hunt and quiet-stretch hunt are wired', enemy.includes('get_nearest_hunt_point') && enemy.includes('_idle_time > 9.0 / maxf(pressure_scale') && game.includes('func get_nearest_hunt_point') && game.includes('func share_target_with_squad') && game.includes('func count_allies_near'));
check('difficulty labels explain each preset', settings.includes('func difficulty_label') && settings.includes('Easy:') && settings.includes('Normal:') && settings.includes('Hard:'));
check('README explains all three presets', /Easy/.test(readme) && /Normal/.test(readme) && /Hard/.test(readme) && /squad/i.test(readme));
check('START_HERE explains difficulty presets', /difficulty/i.test(startHere) && /Easy/.test(startHere) && /Hard/.test(startHere));
check('NOTES documents the AI pass and tests', notes.includes('AI difficulty and squad pressure') && notes.includes('tests/ai_difficulty.gd'));
check('advance page carries the AI difficulty card and snippet', advance.includes('<h3>AI difficulty presets and squad pressure</h3>') && advance.includes('"reaction": 1.15'));

if (failures) {
  console.log('\n' + failures + ' FAILED for Stormcrest AI difficulty');
  process.exit(1);
}
console.log('\nPASS: Stormcrest AI difficulty presets, squad pressure and docs');
