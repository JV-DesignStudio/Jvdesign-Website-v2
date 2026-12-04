/* godot-visual-step-audit.cjs
 * A2522 done-criteria check for /workshops/my-first-video-game.html
 * Checks: no ENGINE-FEEL canvas, Godot Lab card present, node tree diagram,
 *         script copy button, Defy Gravity quest, is_on_floor hint.
 * Run: node workshops/godot-visual-step-audit.cjs
 */
'use strict';
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'my-first-video-game.html');

function check(label, condition) {
  if (!condition) {
    console.error('FAIL: ' + label);
    process.exitCode = 1;
  } else {
    console.log('PASS: ' + label);
  }
}

const html = fs.readFileSync(FILE, 'utf8');

check('no data-engine-feel canvas',       !html.includes('data-engine-feel="godot"'));
check('Godot Lab launch card present',     html.includes('godot-lab-card'));
check('Lab card links to starter project', html.includes('godot-lab/index.html?project=starter'));
check('node tree diagram section present', html.includes('gvs-section'));
check('CharacterBody2D in node tree',      html.includes('CharacterBody2D'));
check('CollisionShape2D in node tree',     html.includes('CollisionShape2D'));
check('script copy button exists',         html.includes('gvs-copy-btn'));
check('copy target element present',       html.includes('id="gvs-code-1"'));
check('GDScript template shows GRAVITY',   html.includes('const GRAVITY = 980'));
check('Defy Gravity quest present',        html.includes('Defy Gravity'));
check('is_on_floor check in quest hint',   html.includes('is_on_floor'));
check('First 3 Minutes quest kicker',      html.includes('First 3 Minutes'));

if (!process.exitCode) {
  console.log('\ngodot-visual-step-audit PASS');
}
