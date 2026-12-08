/* Code Snippet Generator (tools/code-snippet-generator.html) pack quality checks.

   The HTTP test proves the page renders. This test proves the snippets themselves
   are complete enough to trust: unique ids, every {{param}} bound and used, no
   placeholder tokens, and the core categories covered for every language.

   Run: node tests/code-snippet-generator-snippets.js
*/
'use strict';
const path = require('path');
const root = path.join(__dirname, '..');

const base = require(path.join(root, 'tools/csg-base-snippets.js')).snippets;
const workshop = require(path.join(root, 'tools/csg-workshop-snippets.js')).snippets;
const starters = require(path.join(root, 'tools/csg-starters.js')).starters;

const ALLOWED_CATS = new Set([
  'Animation', 'Audio', 'Camera', 'Collision', 'Enemies', 'Health', 'Input',
  'Level', 'Movement', 'Pattern', 'Physics', 'Saving', 'Score', 'Spawning',
  'State', 'Timer', 'UI'
]);

// The categories each language must teach. Engines where a category does not
// apply (a park sim has no movement code) use a smaller required set.
const REQUIRED = {
  gdscript: ['Movement', 'Collision', 'Score', 'Saving'],
  godotcs: ['Movement', 'Collision', 'Score', 'Saving'],
  csharp: ['Movement', 'Collision', 'Score', 'Saving'],
  js: ['Movement', 'Collision', 'Score', 'Saving'],
  py: ['Movement', 'Collision', 'Score', 'Saving'],
  java: ['Movement', 'Collision', 'Score', 'Saving'],
  cpp: ['Movement', 'Collision', 'Score', 'Saving'],
  gml: ['Movement', 'Collision', 'Score', 'Saving'],
  defold: ['Movement', 'Collision', 'Score', 'Saving'],
  phaser: ['Movement', 'Collision', 'Score', 'Saving'],
  maker: ['Movement', 'Collision', 'Score', 'Saving'],
  luau: ['Movement', 'Collision', 'Score', 'Saving'],
  unreal: ['Movement', 'Collision', 'Score', 'Saving'],
  gdevelop: ['Movement', 'Collision', 'Score', 'Saving'],
  pico8: ['Movement', 'Collision', 'Score', 'Saving'],
  scratch: ['Movement', 'Collision', 'Score', 'Saving'],
  minecraft: ['Movement', 'Collision', 'Score', 'Saving'],
  blender: ['Movement', 'Collision', 'Score', 'Saving'],
  stardew: ['Movement', 'Collision', 'Score', 'Saving'],
  mugen: ['Movement', 'Collision', 'Timer'],
  openrct2: ['Score', 'Saving', 'Pattern'],
  terraria: ['Movement', 'Collision', 'Saving', 'Health']
};

function validate(list) {
  const errors = [];
  const ids = new Set();
  for (const s of list) {
    if (!s || typeof s !== 'object') { errors.push('non-object snippet'); continue; }
    const tag = s.id || '(no id)';
    for (const f of ['id', 'cat', 'lang', 'title', 'desc', 'code']) {
      if (!s[f] || typeof s[f] !== 'string') errors.push(tag + ': missing ' + f);
    }
    if (s.id && !/^[a-z0-9][a-z0-9-]*$/i.test(s.id)) errors.push(tag + ': id must be letters, numbers and dashes');
    if ((s.desc || '').length < 10) errors.push(tag + ': description is too short');
    if (s.cat && !ALLOWED_CATS.has(s.cat)) errors.push(tag + ': unknown category ' + s.cat);
    if (ids.has(s.id)) errors.push(tag + ': duplicate id');
    ids.add(s.id);

    const keys = new Set();
    const params = Array.isArray(s.params) ? s.params : [];
    for (const p of params) {
      if (!p || !p.key) { errors.push(tag + ': param without a key'); continue; }
      if (keys.has(p.key)) errors.push(tag + ': duplicate param ' + p.key);
      keys.add(p.key);
      if (p.def === undefined || p.def === null) errors.push(tag + ': param ' + p.key + ' has no default');
    }
    const used = new Set([...String(s.code).matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]));
    for (const k of used) if (!keys.has(k)) errors.push(tag + ': unbound {{' + k + '}}');
    for (const k of keys) if (!used.has(k)) errors.push(tag + ': unused param ' + k);

    if (/\bTODO\b|\bFIXME\b|YOUR_TOKEN|YOUR_[A-Z_]+/.test(String(s.code))) {
      errors.push(tag + ': placeholder token left in code');
    }
  }
  return errors;
}

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}

const all = [...base, ...workshop, ...starters];
const errors = validate(all);
const langs = [...new Set(all.map(s => s.lang))].sort();

check('packs load', base.length >= 50 && workshop.length >= 80 && starters.length >= 6,
  'base=' + base.length + ' workshop=' + workshop.length + ' starters=' + starters.length);
check('no snippet quality errors', errors.length === 0, errors.slice(0, 12).join(' | '));

for (const lang of Object.keys(REQUIRED)) {
  const own = all.filter(s => s.lang === lang);
  const cats = new Set(own.map(s => s.cat));
  const missing = REQUIRED[lang].filter(c => !cats.has(c));
  check(lang + ' covers its core categories', own.length > 0 && missing.length === 0,
    own.length ? (missing.length ? 'missing ' + missing.join(', ') : own.length + ' snippets') : 'language absent');
}

const thin = langs.filter(l => all.filter(s => s.lang === l).length < 3);
check('every language has at least 3 snippets', thin.length === 0, thin.join(', '));

// A3336: every code file taught in the Godot Gate Keeper 3D workshop has a snippet.
const GATEKEEPER_IDS = [
  'gd-3d-player-move', 'gd-multiplayer-host', 'gd-survivor-walk', 'gd-thermometer-scan',
  'gd-rulebook', 'gd-gate-controller', 'gd-base-health', 'gd-day-cycle', 'gd-world-ready',
  'gd-day-clock', 'gd-queue-spawn', 'gd-credits', 'gd-end-of-day-bills', 'gd-rule-generator',
  'gd-magnifying-glass', 'gd-win-lose-checker', 'gd-character-swap',
  'gd-raycast-interact', 'gd-multiplayer-spawner', 'gd-multiplayer-sync'
];
const gatekeeperMissing = GATEKEEPER_IDS.filter(id => !all.some(s => s.id === id));
check('Gatekeeper 3D workshop pack is complete', gatekeeperMissing.length === 0, gatekeeperMissing.join(', '));
const gatekeeperLinks = all.filter(s => GATEKEEPER_IDS.includes(s.id) && s.workshop && /godot-gatekeeper-3d-part[12]\.html$/.test(s.workshop.slug));
check('Gatekeeper snippets link to the workshop pages', gatekeeperLinks.length === GATEKEEPER_IDS.length, gatekeeperLinks.length + '/' + GATEKEEPER_IDS.length);

const seededBad = validate([
  { id: 'bad', cat: 'Nonsense', lang: 'js', title: 'Bad', desc: 'short', code: '{{nope}}', params: [{ key: 'unused', def: 1 }] },
  { id: 'bad', cat: 'Score', lang: 'js', title: 'Bad again', desc: 'a long enough description', code: 'still ok' }
]);
check('a seeded bad snippet is rejected', seededBad.length > 0, seededBad.slice(0, 4).join(' | '));

console.log('\n' + all.length + ' snippets across ' + langs.length + ' languages checked');
if (failures) { console.log('\n' + failures + ' FAILURE(S)'); process.exit(1); }
console.log('PASS code-snippet-generator-snippets: packs are complete and consistent');
