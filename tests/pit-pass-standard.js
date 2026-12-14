#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const spec = require(path.join(ROOT, 'pit-pass-spec.js'));
const hub = fs.readFileSync(path.join(ROOT, 'pages', 'workshop.html'), 'utf8');
const taster = fs.readFileSync(path.join(ROOT, 'workshop-taster.js'), 'utf8');
const workshop = fs.readFileSync(path.join(ROOT, 'workshops', 'scratch-platformer-workshop.html'), 'utf8');
const progressPage = fs.readFileSync(path.join(ROOT, 'workshops', 'my-progress.html'), 'utf8');
const progressJs = fs.readFileSync(path.join(ROOT, 'workshops', 'my-progress-pit-pass.js'), 'utf8');

let failures = 0;
const ok = (name, cond, detail) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !detail ? '' : ' :: ' + detail));
  if (!cond) failures++;
};

ok('spec defines one local pass key', spec.key === 'jvds_pit_pass', spec.key);
ok('spec maps to the Scratch platformer', spec.workshop && spec.workshop.url === '/workshops/scratch-platformer-workshop.html', spec.workshop && spec.workshop.url);
ok('spec has exactly three stops', spec.stops.length === 3, String(spec.stops.length));
ok('stops are Jump, Coin, Finish', spec.stops.map((s) => s.id).join(',') === 'jump,coin,finish', spec.stops.map((s) => s.id).join(','));
ok('stops deep-link to workshop steps 4, 5 and 6', spec.stops.map((s) => s.step).join(',') === '4,5,6', spec.stops.map((s) => s.step).join(','));
ok('spec carries the lab defaults', spec.lab && spec.lab.jump.value === 9 && spec.lab.gravity.value === -0.5);

const expected = {
  jump: { jump: ['when', 'jump'], loop: ['forever', 'move', 'gravity'] },
  coin: { coin: ['forever', 'ifCoin', 'hideCoin', 'score'] },
  finish: { finish: ['whenScore', 'setWin', 'say', 'stopAll'] }
};
for (const stop of spec.stops) {
  const want = expected[stop.id];
  const flatActual = [];
  const flatWant = [];
  for (const tray of Object.keys(want)) {
    for (const id of stop.order[tray] || []) flatActual.push(id);
    for (const id of want[tray]) flatWant.push(id);
  }
  ok(stop.id + ' order matches the workshop', flatActual.join('>') === flatWant.join('>'), flatActual.join('>'));
  ok(stop.id + ' has one hint per slot', stop.hints.length === flatWant.length, String(stop.hints.length));
  ok(stop.id + ' has a predict-before-run stage', !!(stop.predict && stop.predict.question && stop.predict.options.length === 3 && stop.predict.correct === 0));
}

const labelChecks = {
  jump: ['WHEN space key pressed', 'SET pvy to 9', 'FOREVER', 'CHANGE y by pvy', 'CHANGE pvy by -0.5'],
  coin: ['FOREVER', 'IF touching coin', 'HIDE coin', 'CHANGE score by 1'],
  finish: ['WHEN score = 5', 'SET gameState to win', 'SAY Finished!', 'STOP all']
};
for (const [id, labels] of Object.entries(labelChecks)) {
  const stop = spec.stops.find((s) => s.id === id);
  const flat = Object.values(stop.order).flat().map((key) => spec.labels[key]);
  ok(id + ' labels match the Scratch blocks', flat.join('|') === labels.join('|'), flat.join('|'));
}

ok('hub loads the shared spec before the taster', hub.indexOf('/pit-pass-spec.js') !== -1 && hub.indexOf('/pit-pass-spec.js') < hub.indexOf('/workshop-taster.js'));
ok('hub has the pass shell and three stamps', /id="wsTasterPass"/.test(hub) && (hub.match(/class="ws-taster-stamp"/g) || []).length === 3);
ok('hub has the stage, trays, actions, predict and lab', ['wsTasterStage', 'wsTasterTrays', 'wsTasterActions', 'wsTasterPredict', 'wsTasterLab', 'wsTasterLabOpen'].every((id) => hub.includes('id="' + id + '"')));
ok('hub links the pass to the platformer', hub.includes('id="wsTasterNext" href="../workshops/scratch-platformer-workshop.html"'));
ok('hub has the per-stop workshop step link', hub.includes('id="wsTasterStep"'));
ok('lab defaults match the spec', /id="wsLabJump"[^>]*min="3"[^>]*max="16"[^>]*step="1"[^>]*value="9"/.test(hub) && /id="wsLabGravity"[^>]*min="-1"[^>]*max="-0.1"[^>]*step="0.1"[^>]*value="-0.5"/.test(hub));

ok('taster reads the shared spec', taster.includes('window.JVDS_PIT_PASS') && taster.includes('spec.labels') && taster.includes('spec.stops'));
ok('taster uses the local pass key', taster.includes('spec.key') || taster.includes("jvds_pit_pass"));
ok('taster deep-links each stamp to its workshop step', taster.includes('?step=') && taster.includes('stop.step'));
ok('taster renders the stop stage from the spec', taster.includes('stageCar(stop.stage)'));
ok('taster applies the lab defaults from the spec', taster.includes('spec.lab') && taster.includes('labJump.value'));
ok('taster renders the predict stage', taster.includes('renderPredict') && taster.includes('predictionFeedback'));

ok('workshop has the mirrored Pit Pass route', /class="pit-route"/.test(workshop) && /id="pit-route-title"/.test(workshop));
ok('workshop loads the step deep-link script', workshop.includes('workshop-step-deeplink.js'));
const deeplink = fs.readFileSync(path.join(ROOT, 'workshops', 'workshop-step-deeplink.js'), 'utf8');
ok('deep-link script handles ?step and #card', deeplink.includes("get('step')") && deeplink.includes('#card-') && deeplink.includes('pitPassHandoff'));

ok('My Progress has the Pit Pass section', progressPage.includes('id="pitPassProgress"') && progressPage.includes('my-progress-pit-pass.js'));
ok('My Progress reads the shared pass key', progressJs.includes('jvds_pit_pass'));
ok('My Progress stamps link to workshop steps', progressJs.includes('?step=') && progressJs.includes('step: 4') && progressJs.includes('step: 6'));
ok('workshop route links back to the hub pass', workshop.includes('href="../pages/workshop.html#try-the-loop"'));
for (const [id, labels] of Object.entries(labelChecks)) {
  const route = workshop.slice(workshop.indexOf('class="pit-route"'));
  for (const label of labels) {
    ok('workshop route has ' + id + ' block: ' + label, route.toLowerCase().includes(label.toLowerCase()));
  }
}

if (failures) {
  console.log('\nFAIL pit-pass-standard: ' + failures + ' issue(s)');
  process.exit(1);
}
console.log('\nPASS pit-pass-standard: 3 stops, mirrored workshop route, shared spec, lab defaults');
