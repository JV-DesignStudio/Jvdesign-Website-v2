/* A3302: Sound Studio loop points.

   Checks:
     1. the region clamps and drives the grid markers,
     2. loop playback uses only the region,
     3. Loop WAV rendering is trimmed to the region,
     4. the region round-trips through project data and autosave,
     5. reset returns to the whole pattern.

   Run: node tests/sound-studio-loop-points.js
*/
const { open, sleep } = require('./lib/sound-studio-harness');

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const ctx = await open();
  const { page, errors } = ctx;
  try {
    await page.evaluate(() => {
      try { closeStart && closeStart(); } catch (e) {}
      document.querySelectorAll('.ss-overlay, .jvs-tour').forEach((o) => { o.style.display = 'none'; });
      if (isPlaying) stopAll();
      setSteps(16); setBPM(120); swing = 0; songMode = false;
      const ls = document.getElementById('loopsSelect'); if (ls) ls.value = '1';
      resetLoopRegion({ silent: true });
    });

    const base = await page.evaluate(() => {
      const r = loopRegion();
      return {
        s: r.s, e: r.e,
        startInput: (document.getElementById('loopStartInput') || {}).value,
        endInput: (document.getElementById('loopEndInput') || {}).value,
        out: document.querySelectorAll('.step-cell.loop-out').length,
        regionSrc: /loopRegion\(\)/.test(String(buildPlayback))
      };
    });
    check('the whole pattern is the default loop', base.s === 0 && base.e === 16 && base.startInput === '1' && base.endInput === '16', JSON.stringify(base));
    check('nothing is dimmed on a full loop', base.out === 0, JSON.stringify(base));
    check('playback builds from the loop region', base.regionSrc, JSON.stringify(base));

    const partial = await page.evaluate(() => {
      setLoopStep('start', 5);
      setLoopStep('end', 12);
      const r = loopRegion();
      const tracks = document.querySelectorAll('.seq-track-row').length;
      const list = buildPlayback();
      const startCell = document.querySelector('.step-cell[data-step="4"]');
      const endCell = document.querySelector('.step-cell[data-step="11"]');
      return {
        s: r.s, e: r.e,
        startInput: (document.getElementById('loopStartInput') || {}).value,
        endInput: (document.getElementById('loopEndInput') || {}).value,
        out: document.querySelectorAll('.step-cell.loop-out').length,
        tracks,
        len: list.length,
        first: list[0] && list[0].s,
        last: list[list.length - 1] && list[list.length - 1].s,
        startEdge: !!(startCell && /inset/.test(startCell.style.boxShadow)),
        endEdge: !!(endCell && /inset/.test(endCell.style.boxShadow))
      };
    });
    check('start and end steps clamp and update the inputs', partial.s === 4 && partial.e === 12 && partial.startInput === '5' && partial.endInput === '12', JSON.stringify(partial));
    check('cells outside the region are dimmed', partial.out === (partial.s + (16 - partial.e)) * partial.tracks, JSON.stringify(partial));
    check('the region shows start and end edges', partial.startEdge && partial.endEdge, JSON.stringify(partial));
    check('loop playback covers only the region', partial.len === 8 && partial.first === 4 && partial.last === 11, JSON.stringify(partial));

    const render = await page.evaluate(async () => {
      const buf = await renderMixdown(true);
      return { duration: buf.duration, expected: 8 * ((60 / bpm) / 4) };
    });
    check('Loop WAV renders only the region', Math.abs(render.duration - render.expected) < 0.04, JSON.stringify(render));

    const roundTrip = await page.evaluate(async () => {
      const data = JSON.parse(JSON.stringify(songData()));
      resetLoopRegion({ silent: true });
      applyProject(data);
      const after = loopRegion();
      setLoopStep('start', 3);
      setLoopStep('end', 10);
      await new Promise((r) => setTimeout(r, 1700));
      const saved = JSON.parse(localStorage.getItem('jvds_sound_auto') || '{}');
      resetLoopRegion({ silent: true });
      const reset = loopRegion();
      return {
        savedStart: data.loopStartStep, savedEnd: data.loopEndStep,
        restored: after,
        autoStart: saved.loopStartStep, autoEnd: saved.loopEndStep,
        reset,
        inputs: (document.getElementById('loopStartInput') || {}).value + '/' + (document.getElementById('loopEndInput') || {}).value,
        out: document.querySelectorAll('.step-cell.loop-out').length
      };
    });
    check('the region survives project data', roundTrip.savedStart === 4 && roundTrip.savedEnd === 12 && roundTrip.restored.s === 4 && roundTrip.restored.e === 12, JSON.stringify(roundTrip));
    check('the region is written to autosave', roundTrip.autoStart === 2 && roundTrip.autoEnd === 10, JSON.stringify(roundTrip));
    check('Full loop restores the whole pattern', roundTrip.reset.s === 0 && roundTrip.reset.e === 16 && roundTrip.inputs === '1/16' && roundTrip.out === 0, JSON.stringify(roundTrip));

    check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await sleep(50);
  } finally {
    await ctx.close();
  }
  if (failures) { console.log('\n' + failures + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('\nAUDIO STUDIO LOOP POINT CHECKS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
