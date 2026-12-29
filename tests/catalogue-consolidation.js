#!/usr/bin/env node
/* tests/catalogue-consolidation.js (A3928)
 * Guards the Phase 2 consolidations:
 *  - Blender Beginners, Blender World Workshop and My First 3D Model are one
 *    hub (my-first-3d-model.html) with the Blender Shortcuts guide linked;
 *  - C++ World Workshop and the 20-step Tower Defence fold into My First C++
 *    Game with Episodes 6 and 7 as one continuous progression;
 *  - start-here.html is the single My First entry point and links every live
 *    My First series;
 *  - the five retired URLs are noindex redirect stubs that stay out of the
 *    catalogue, search index, sitemap and workshop hub.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const RETIRED = {
  'blender-workshop': 'my-first-3d-model',
  'blender-world-workshop': 'my-first-3d-model',
  'cpp-world-workshop': 'my-first-cpp-game',
  'cpp-tower-defence-builder': 'cpp-tower-part1-workshop',
  'my-first-series': 'start-here'
};

const catalogue = JSON.parse(read('content/workshops.json'));
const ids = new Set(catalogue.map((w) => w.id));
const search = read('search-index.json');
const sitemap = read('sitemap.xml');
const hub = read('pages/workshop.html') + '\n' + read('assets/js/workshop-catalogue-cards.js');

for (const [oldId, to] of Object.entries(RETIRED)) {
  const src = read('workshops/' + oldId + '.html');
  assert.ok(/name="robots" content="noindex, follow"/.test(src), oldId + ' is a noindex stub');
  assert.ok(new RegExp('http-equiv="refresh" content="0; url=' + to + '\\.html"').test(src), oldId + ' redirects to ' + to);
  assert.ok(src.includes('rel="canonical" href="https://jvdesignstudio.co.uk/workshops/' + to + '.html"'), oldId + ' canonical points at ' + to);
  assert.ok(!ids.has(oldId), oldId + ' is out of the catalogue');
  assert.ok(!search.includes(oldId), oldId + ' is out of the search index');
  assert.ok(!sitemap.includes('/workshops/' + oldId + '.html'), oldId + ' is out of the sitemap');
  assert.ok(!hub.includes(oldId + '.html'), oldId + ' is out of the workshop hub');
}
console.log('PASS redirects: 5 consolidated URLs redirect cleanly and stay out of catalogue, search, sitemap and hub');

const hub3d = read('workshops/my-first-3d-model.html');
for (const ep of ['blender-cube-workshop', 'blender-character-workshop', 'blender-rigging-workshop', 'blender-animation-workshop', 'blender-materials-workshop', 'blender-lighting-workshop', 'blender-scene-workshop']) {
  assert.ok(hub3d.includes('href="' + ep + '.html"'), 'My First 3D Model links ' + ep);
}
assert.ok(/href="blender-cheatsheet\.html"[^>]*>/.test(hub3d) && /Blender Shortcuts Guide/.test(hub3d), 'My First 3D Model links the Blender Shortcuts guide');
assert.ok(hub3d.includes('href="/guides/"'), 'My First 3D Model links the Guides shelf');
assert.ok(hub3d.includes('Blender Beginners') && hub3d.includes('Blender World Workshop'), 'My First 3D Model notes the merged routes');
const guides = JSON.parse(read('content/guides.json'));
const shortcutGuide = guides.find((g) => g.id === 'blender-cheatsheet');
assert.ok(shortcutGuide && shortcutGuide.section === 'guides' && shortcutGuide.category === 'Cheat Sheet', 'Blender Shortcuts is bundled on the Guides shelf');
console.log('PASS 3D: one My First 3D Model hub, all 7 episodes and the Blender Shortcuts guide');

const hubCpp = read('workshops/my-first-cpp-game.html');
assert.ok(hubCpp.includes('href="cpp-tower-part1-workshop.html"') && hubCpp.includes('href="cpp-tower-part2-workshop.html"'), 'My First C++ Game links Episodes 6 and 7');
assert.ok(/One Continuous 20-Step Tower Defence/.test(hubCpp), 'hub states the continuous 20-step Tower Defence');
assert.ok(/steps 1 to 10/i.test(hubCpp) && /steps 11 to 20/i.test(hubCpp), 'hub describes both halves of the 20-step build');
const ep6 = read('workshops/cpp-tower-part1-workshop.html');
const ep7 = read('workshops/cpp-tower-part2-workshop.html');
assert.ok(/<a href="cpp-tower-part2-workshop\.html" class="next-route-inner"/.test(ep6), 'Episode 6 next step is Episode 7');
assert.ok(ep6.includes('href="cpp-tower-part2-workshop.html"') && /steps 1 to 10/i.test(ep6), 'Episode 6 names the first half and continues to Episode 7');
assert.ok(ep7.includes('href="cpp-tower-part1-workshop.html"') && /steps 11 to 20/i.test(ep7), 'Episode 7 names the second half and links back to Episode 6');
assert.ok(ep7.includes('href="my-first-cpp-game.html"'), 'Episode 7 links the My First C++ Game hub');
console.log('PASS C++: Episodes 6 and 7 run as one continuous 20-step Tower Defence');

const start = read('workshops/start-here.html');
assert.ok(start.includes('id="my-first-series"') && /single entry point/i.test(start), 'Start Here is the single My First entry point');
for (const slug of ['my-first-scratch-game', 'my-first-video-game', 'my-first-browser-game', 'my-first-python-game', 'my-first-cpp-game', 'my-first-3d-model', 'my-first-pico8-game', 'my-first-roblox-studio-game', 'my-first-minecraft-mod', 'my-first-gamemaker-game', 'my-first-gdevelop-game', 'my-first-unity-game', 'my-first-unreal-game', 'my-first-3d-prints-fidget-toy']) {
  assert.ok(start.includes('href="' + slug + '.html"'), 'Start Here links ' + slug);
}
console.log('PASS entry: start-here.html routes to every live My First series');

const engines = ['workshops/engine-blender.html', 'workshops/engine-cpp.html', 'workshops/engine-general.html'];
for (const file of engines) {
  const html = read(file);
  for (const oldId of Object.keys(RETIRED)) {
    assert.ok(!html.includes('href="' + oldId + '.html"'), file + ' no longer links ' + oldId);
  }
}
console.log('PASS engine hubs: Blender, C++ and General hubs no longer link the retired pages');

console.log('\nPASS catalogue-consolidation: Blender, C++ and My First paths are consolidated');
