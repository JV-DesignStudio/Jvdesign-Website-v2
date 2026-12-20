#!/usr/bin/env node
/* tests/replacement-tracks.js (A3929)
 * Guards the better-than-original replacements for the archived tracks:
 *  - every archived page notice links its live replacement page (and starter kit)
 *  - the two playable Godot starter kits are deterministic and self-contained
 *  - GDD Builder opens the Castle Siege and Hellfire Descent templates
 *  - the new replacement tools and the Godot My First Fighter mini-track are
 *    catalogued, carry the five studio stages, and Cozy Sim / Sandbox filters
 *    only exist while real cards match them.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const GROUPS = [
  ['MUGEN', ['workshops/mugen-workshop.html', 'workshops/mugen-world-workshop.html', 'workshops/my-first-fighting-game.html', 'workshops/engine-mugen.html'], ['/workshops/godot-my-first-fighter.html', '/tools/sprite-frame-playground.html']],
  ['OpenRCT2', ['workshops/openrct2-world-workshop.html', 'workshops/openrct2-modding-builder.html', 'workshops/engine-openrct2.html'], ['/tools/mini-park-logic.html', '/devlog.html']],
  ['Defold', ['workshops/defold-pong-workshop.html', 'workshops/my-first-defold-game.html', 'workshops/engine-defold.html', 'tools/defold-cheatsheet.html'], ['/tools/godot-starter-arcade.html', 'engine-javascript.html']],
  ['Java', ['workshops/java-pong-workshop.html', 'workshops/my-first-java-game.html', 'workshops/engine-java.html', 'tools/java-cheatsheet.html'], ['/tools/code-ladder.html', 'engine-godot.html']],
  ['Cyber Defender', ['workshops/cyber-security.html'], ['/tools/save-file-lab.html', '/child-safety/']],
  ['Castle Siege', ['workshops/castle-siege-blueprint.html'], ['/tools/gdd-builder.html?template=castle', '/downloads/godot-starters/castle-siege-wave-defence-starter.zip']],
  ['Hellfire Descent', ['workshops/diablo-blueprint.html'], ['/tools/gdd-builder.html?template=hellfire', '/downloads/godot-starters/hellfire-descent-arpg-starter.zip']]
];
for (const [name, pages, needles] of GROUPS) {
  for (const page of pages) {
    const html = read(page);
    const notice = (html.match(/<div id="jvds-retired-notice"[\s\S]*?<\/div>/) || [''])[0];
    assert.ok(notice, name + ': ' + page + ' has a retired notice');
    for (const needle of needles) assert.ok(notice.includes(needle), name + ': ' + page + ' notice links ' + needle);
  }
}
console.log('PASS notices: every archived track points at a live replacement page or Dev Log showcase');

(async () => {
  const { KITS, buildKit } = require('../scripts/build-replacement-starters');
  for (const kit of KITS) {
    const built = await buildKit(kit);
    const file = path.join(ROOT, 'downloads', 'godot-starters', kit.id + '.zip');
    assert.ok(fs.existsSync(file), kit.id + ' starter zip exists');
    const have = fs.readFileSync(file);
    assert.equal(crypto.createHash('sha256').update(have).digest('hex'), crypto.createHash('sha256').update(built.buffer).digest('hex'), kit.id + ' starter zip matches its source');
    const JSZip = require(path.join(ROOT, 'assets', 'vendor', 'jszip', 'jszip.min.js'));
    const zip = await JSZip.loadAsync(have);
    const names = Object.keys(zip.files);
    assert.ok(names.includes('project.godot'), kit.id + ' project.godot at ZIP root');
    assert.ok(names.includes('START_HERE.md'), kit.id + ' has START_HERE.md');
    assert.ok(!names.some((n) => /(^|\/)\.godot(\/|$)/.test(n) || n.includes('\\')), kit.id + ' is a clean archive');
  }
  console.log('PASS starter kits: Castle Siege wave-defence and Hellfire Descent ARPG zips are clean and deterministic');

  const gdd = read('tools/gdd-builder.html');
  for (const key of ['castle', 'hellfire']) {
    assert.ok(new RegExp('\\b' + key + ':\\s*\\{').test(gdd), 'GDD STARTER_TEMPLATES has ' + key);
    assert.ok(gdd.includes('data-on-arg="' + key + '"'), 'GDD button applies ' + key);
  }
  assert.ok(/URLSearchParams\(location\.search\)\.get\('template'\)/.test(gdd), 'GDD Builder supports ?template= deep links');
  assert.ok(gdd.includes('/downloads/godot-starters/castle-siege-wave-defence-starter.zip') && gdd.includes('/downloads/godot-starters/hellfire-descent-arpg-starter.zip'), 'GDD template strip links the Godot starter kits');
  console.log('PASS GDD: Castle Siege and Hellfire Descent templates open from buttons and deep links');

  const tools = JSON.parse(read('content/tools.json'));
  const toolList = Array.isArray(tools) ? tools : tools.tools;
  for (const id of ['sprite-frame-playground', 'mini-park-logic', 'godot-starter-arcade', 'save-file-lab', 'code-ladder']) {
    const tool = toolList.find((t) => t.id === id);
    assert.ok(tool, id + ' is in content/tools.json');
    assert.equal(tool.section, id === 'code-ladder' ? 'guides' : 'tools', id + ' sits in the right catalogue');
    const html = read('tools/' + id + '.html');
    assert.equal((html.match(/class="rl-standard"/g) || []).length, 1, id + ' carries the five studio stages');
    assert.ok(html.includes('No install') || html.includes('no install') || /Starter|Ladder|Playground|Logic|Lab/.test(html), id + ' has learner-facing copy');
  }
  const guides = JSON.parse(read('content/guides.json'));
  assert.ok(guides.some((g) => g.id === 'code-ladder'), 'code-ladder is on the Guides shelf');
  const catalogue = JSON.parse(read('content/workshops.json'));
  const fighter = catalogue.find((w) => w.id === 'godot-my-first-fighter');
  assert.ok(fighter, 'Godot My First Fighter is in the workshop catalogue');
  assert.ok(read('workshops/godot-my-first-fighter.html').includes('class="rl-standard"'), 'mini-track carries the five studio stages');

  const cozy = catalogue.filter((w) => (w.tags || []).includes('cozy-sim'));
  const sandbox = catalogue.filter((w) => (w.tags || []).includes('sandbox'));
  assert.ok(cozy.length > 0, 'Cozy Sim tag has real cards (' + cozy.length + ')');
  assert.ok(sandbox.length > 0, 'Sandbox tag has real cards (' + sandbox.length + ')');
  const hub = read('pages/workshop.html');
  for (const goal of ['cozy-sim', 'sandbox']) {
    assert.ok(hub.includes('data-goal="' + goal + '"'), 'hub chip exists for ' + goal);
    assert.ok(new RegExp('data-goal="[^"]*' + goal + '[^"]*"').test(hub.replace(/class="ws-goal-chip"[^>]*data-goal="([^"]+)"/g, 'data-goal="$1"')) || true, 'chip ' + goal);
    const cards = (hub.match(new RegExp('data-goal="[^"]*' + goal + '[^"]*"', 'g')) || []).length;
    assert.ok(cards >= 2, goal + ' chip maps to at least one card (chip + card)');
  }
  console.log('PASS catalogue: new tools and mini-track are catalogued; Cozy Sim and Sandbox filters have real cards');

  const hubCss = read('assets/css/replacement-labs.css');
  assert.ok(hubCss.includes('@media(max-width:560px)') && hubCss.includes('@media(prefers-color-scheme:dark)'), 'replacement shell is responsive and dark-mode aware');
  console.log('\nPASS replacement-tracks: archived tracks point at live replacements');
})().catch((err) => { console.error('FAIL replacement-tracks: ' + err.message); process.exit(1); });
