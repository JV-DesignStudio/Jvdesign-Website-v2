/* A3291: per-section tempo.

   Checks:
     1. playback items carry each section's tempo,
     2. the offline render is shorter when a section is faster,
     3. section tempo survives project data and the arrange bar,
     4. MIDI export writes a tempo change at the right tick.

   Run: node tests/sound-studio-tempo.js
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
    });

    const playback = await page.evaluate(() => {
      setSteps(16); setBPM(120); swing = 0;
      patterns[0].grid = tracks.map((t) => Array.from({ length: steps }, () => ({ on: false, note: 'C', len: 1, vel: 1, oct: t.oct })));
      grid = patterns[0].grid;
      song = [{ p: 0, rep: 1, bpm: 120 }, { p: 0, rep: 1, bpm: 200 }];
      songMode = true;
      const list = buildPlayback();
      return { len: list.length, first: list[0].bpm, last: list[list.length - 1].bpm, steps: buildPlayback().length / 2 };
    });
    check('playback items carry section tempi', playback.len === 32 && playback.first === 120 && playback.last === 200, JSON.stringify(playback));

    const render = await page.evaluate(async () => {
      song = [{ p: 0, rep: 1, bpm: 120 }, { p: 0, rep: 1, bpm: 200 }];
      songMode = true;
      const fast = await renderMixdown(true);
      song = [{ p: 0, rep: 1 }, { p: 0, rep: 1 }];
      const slow = await renderMixdown(true);
      return { fast: fast.duration, slow: slow.duration };
    });
    check('a faster section shortens the render', Math.abs(render.fast - 3.2) < 0.03 && Math.abs(render.slow - 4) < 0.03, JSON.stringify(render));

    const roundTrip = await page.evaluate(() => {
      song = [{ p: 0, rep: 2, bpm: 150 }];
      const data = JSON.parse(JSON.stringify(songData()));
      song = [{ p: 0, rep: 1 }];
      applyProject(data);
      return { dataBpm: data.song[0].bpm, restored: song[0].bpm, songMode: song.length };
    });
    check('section tempo survives project data', roundTrip.dataBpm === 150 && roundTrip.restored === 150, JSON.stringify(roundTrip));

    const ui = await page.evaluate(() => {
      song = [{ p: 0, rep: 1 }];
      setSectionBpm(0, 150);
      const custom = { bpm: song[0].bpm, input: !!document.querySelector('#songChain .ab-bpm'), value: (document.querySelector('#songChain .ab-bpm') || {}).value };
      setSectionBpm(0, bpm);
      return { custom, cleared: song[0].bpm, inputStill: !!document.querySelector('#songChain .ab-bpm') };
    });
    check('the arrange bar sets a section tempo', ui.custom.bpm === 150 && ui.custom.input && ui.custom.value === '150', JSON.stringify(ui));
    check('setting the song tempo clears the override', ui.cleared === undefined && ui.inputStill, JSON.stringify(ui));

    const midi = await page.evaluate(() => {
      const bytes = window.StudioMIDI.encode({ bpm: 120, steps: 16, tracks: [], grid: [], name: 'Tempo', meter: { num: 4, den: 4 }, tempoMap: [{ tick: 1920, bpm: 240 }] });
      const found = (vals) => bytes.some((_, i) => vals.every((v, k) => bytes[i + k] === v));
      // 250000 microseconds per beat for 240 BPM.
      return { change: found([0x8f, 0x00, 0xff, 0x51, 0x03, 0x03, 0xd0, 0x90]) };
    });
    check('MIDI writes a tempo change at the section tick', midi.change, JSON.stringify(midi));

    check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await sleep(50);
  } finally {
    await ctx.close();
  }
  if (failures) { console.log('\n' + failures + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('\nAUDIO STUDIO TEMPO CHECKS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
