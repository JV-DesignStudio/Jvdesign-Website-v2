#!/usr/bin/env node
'use strict';
// A3553: preview/export parity for the Python Studio.
// python-studio.js promises "the preview runs the same logic as the exported
// Python". Nothing checked that, so this test proves the two sides agree:
//   - the same five games exist on both sides
//   - every tunable the preview offers actually reaches the exported main.py
//   - every colour the preview renders is emitted into the export
//   - the export binds the same controls the preview responds to
//   - the win/lose behaviour shown in the preview exists in the export
// It reads the Node API the studio already exports, so it runs without a browser
// and without a Python interpreter.
const path = require('path');
const studioPath = process.env.PY_STUDIO || path.resolve(__dirname, '..', 'workshops', 'python-studio.js');
const ps = require(studioPath);

const IDS = ['catch', 'dodge', 'maze', 'breakout', 'platformer'];
const CONTROLS = {
  catch: ['K_LEFT', 'K_a', 'K_RIGHT', 'K_d'],
  dodge: ['K_LEFT', 'K_a', 'K_RIGHT', 'K_d', 'K_UP', 'K_w', 'K_DOWN', 'K_s'],
  maze: ['K_LEFT', 'K_a', 'K_RIGHT', 'K_d', 'K_UP', 'K_w', 'K_DOWN', 'K_s'],
  breakout: ['K_LEFT', 'K_a', 'K_RIGHT', 'K_d'],
  platformer: ['K_LEFT', 'K_a', 'K_RIGHT', 'K_d', 'K_SPACE', 'K_UP', 'K_w']
};

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
function defaults(id) { return ps.defaultsFor(id); }
function mainPy(id, values) {
  const file = ps.projectFiles(id, values, 'Parity Game').find((f) => f.name === 'main.py');
  return file ? file.text : '';
}
function altFor(field) { return field.min !== field.def ? field.min : field.max; }

check('five games are defined on the preview side', IDS.every((id) => ps.GAMES[id]) && Object.keys(ps.GAMES).length === IDS.length, Object.keys(ps.GAMES).join(','));

IDS.forEach((id) => {
  const g = ps.GAMES[id];
  check(id + ': has both a preview make() and a python exporter', typeof g.make === 'function' && typeof g.python === 'function');
  const py = mainPy(id, defaults(id));
  check(id + ': exports a real main.py', py.length > 400, 'len ' + py.length);
  check(id + ': preview and export share the 640x480 canvas', py.indexOf('W, H = 640, 480') > -1 && ps.W === 640 && ps.H === 480);

  // Every tunable the preview offers must reach the exported code. If a field is
  // ignored by the exporter the two implementations have drifted.
  g.fields.filter((f) => f.type === 'number').forEach((f) => {
    const a = defaults(id);
    const b = defaults(id);
    b[f.k] = altFor(f);
    const pyA = mainPy(id, a);
    const pyB = mainPy(id, b);
    check(id + ': export reflects field ' + f.k, pyA !== pyB && pyB.indexOf(String(b[f.k])) > -1, 'alt ' + b[f.k]);
  });

  // Every colour the preview lets a learner pick must be emitted as the rgb the
  // exported pygame code uses.
  g.fields.filter((f) => f.type === 'rgb').forEach((f) => {
    check(id + ': export uses colour ' + f.k, py.indexOf(ps.hexToTuple(f.def)) > -1, ps.hexToTuple(f.def));
  });

  // The exported code must bind the same keys the preview responds to.
  CONTROLS[id].forEach((k) => {
    check(id + ': export binds pygame.' + k, py.indexOf('pygame.' + k) > -1);
  });

  // Behaviour from the preview state machine, with the same defaults the export
  // uses. Each probe moves the game the way its control promises.
  const v = defaults(id);
  const s = g.make(v);
  if (id === 'catch') {
    const x0 = s.px;
    s.update({ right: true });
    const xr = s.px;
    s.update({ left: true });
    check('catch: preview moves right then left with the arrow keys', xr > x0 && s.px < xr);
  } else if (id === 'dodge') {
    const x0 = s.px, y0 = s.py;
    s.update({ right: true });
    const xr = s.px;
    s.update({ up: true });
    check('dodge: preview moves right and up with the arrow keys', xr > x0 && s.py < y0);
  } else if (id === 'maze') {
    s.update(null, { right: true }); const xr = s.px;
    s.update(null, { left: true }); const xl = s.px;
    s.update(null, { down: true }); const yd = s.py;
    s.update(null, { up: true }); const yu = s.py;
    check('maze: preview steps one cell with every direction key', xr === 2 && xl === 1 && yd === 2 && yu === 1, [xr, xl, yd, yu].join(','));
  } else if (id === 'breakout') {
    const x0 = s.px;
    s.update({ right: true });
    check('breakout: preview moves the paddle right with the key', s.px > x0);
  } else if (id === 'platformer') {
    const x0 = s.px;
    s.update({ right: true });
    const xr = s.px;
    s.onfloor = true;
    const vyBefore = s.vy;
    s.update({ action: true });
    check('platformer: preview runs right and jumps with the action key', xr > x0 && s.vy < vyBefore);
  }

  // Whatever win/lose feedback the preview draws must exist in the export.
  const makeSrc = String(g.make);
  if (/You win!/.test(makeSrc)) {
    check(id + ': "You win!" appears in both preview and export', /You win!/.test(py));
  }
  if (/Lives /.test(makeSrc)) {
    check(id + ': lives counter appears in both preview and export', /Lives /.test(py));
  }
});

console.log(failures ? ('\n' + failures + ' FAILED') : '\nALL PASS');
process.exit(failures ? 1 : 0);
