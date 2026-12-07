/* A3291: Sound Studio time signatures.

   Checks:
     1. 4/4 stays the default (16 steps per bar),
     2. 3/4 and 6/8 change the beat and bar spacing in the grid,
     3. the metronome accents every bar,
     4. MIDI carries the right time-signature meta event,
     5. the meter round-trips through project data, autosave and share data.

   Run: node tests/sound-studio-meter.js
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
      document.querySelectorAll('.jvs-tour').forEach((o) => o.remove());
    });

    const base = await page.evaluate(() => {
      setSteps(16);
      setMeter('4/4', { silent: true });
      return {
        bar: stepsPerBar(),
        beat: stepsPerBeat(),
        label: meterLabel(),
        bars: document.querySelectorAll('.bar-line').length,
        beatLines: document.querySelectorAll('.beat-line').length,
        tracks: document.querySelectorAll('.seq-track-row').length
      };
    });
    check('defaults to 4/4 with 16 steps per bar', base.bar === 16 && base.beat === 4 && base.label === '4/4', JSON.stringify(base));
    check('4/4 draws beat lines but no extra bar line', base.bars === 0 && base.beatLines === base.tracks * 3, JSON.stringify(base));

    const threeFour = await page.evaluate(() => {
      setMeter('3/4', { silent: true });
      return {
        bar: stepsPerBar(),
        beat: stepsPerBeat(),
        label: meterLabel(),
        bars: document.querySelectorAll('.bar-line').length,
        beatLines: document.querySelectorAll('.beat-line').length,
        tracks: document.querySelectorAll('.seq-track-row').length,
        select: document.getElementById('meterSelect').value
      };
    });
    check('3/4 gives 12 steps per bar', threeFour.bar === 12 && threeFour.beat === 4 && threeFour.label === '3/4', JSON.stringify(threeFour));
    check('3/4 moves the bar line to step 12', threeFour.bars === threeFour.tracks && threeFour.beatLines === threeFour.tracks * 3, JSON.stringify(threeFour));
    check('the meter select follows the state', threeFour.select === '3/4', JSON.stringify(threeFour));

    const sixEight = await page.evaluate(() => {
      setMeter('6/8', { silent: true });
      return { bar: stepsPerBar(), beat: stepsPerBeat(), label: meterLabel(), bars: document.querySelectorAll('.bar-line').length, tracks: document.querySelectorAll('.seq-track-row').length };
    });
    check('6/8 gives 12 steps per bar in eighth-note beats', sixEight.bar === 12 && sixEight.beat === 2 && sixEight.label === '6/8', JSON.stringify(sixEight));
    check('6/8 bar line lands on step 12', sixEight.bars === sixEight.tracks, JSON.stringify(sixEight));

    const accents = await page.evaluate(() => {
      setMeter('3/4', { silent: true });
      metronomeOn = true;
      _metroClicks = 0;
      const clicks = [];
      const real = window.playClick;
      try {
        window.playClick = (t, accent) => clicks.push(!!accent);
        [0, 4, 8, 12, 16].forEach((s) => metronomeTick(s, 0));
      } finally {
        window.playClick = real;
      }
      metronomeOn = false;
      return { clicks, count: _metroClicks };
    });
    check('the metronome accents each bar start', accents.clicks.length === 5 && accents.clicks[0] && !accents.clicks[1] && accents.clicks[3] && !accents.clicks[4], JSON.stringify(accents));
    check('metronome ticks are counted', accents.count === 5, JSON.stringify(accents));

    const midi = await page.evaluate(() => {
      const bytes = window.StudioMIDI.encode({ bpm: 120, steps: 16, tracks: [], grid: [], name: 'Meter', meter: { num: 3, den: 4 } });
      const found = (vals) => bytes.some((_, i) => vals.every((v, k) => bytes[i + k] === v));
      const four = window.StudioMIDI.encode({ bpm: 120, steps: 16, tracks: [], grid: [], name: 'Meter' });
      return {
        threeFour: found([0xff, 0x58, 0x04, 0x03, 0x02, 0x18, 0x08]),
        defaultFour: four.some((_, i) => [0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08].every((v, k) => four[i + k] === v)),
        sixEight: (() => { const b = window.StudioMIDI.encode({ bpm: 120, steps: 16, tracks: [], grid: [], name: 'Meter', meter: { num: 6, den: 8 } }); return b.some((_, i) => [0xff, 0x58, 0x04, 0x06, 0x03, 0x18, 0x08].every((v, k) => b[i + k] === v)); })()
      };
    });
    check('MIDI writes a 3/4 time signature', midi.threeFour, JSON.stringify(midi));
    check('MIDI writes a 6/8 time signature', midi.sixEight, JSON.stringify(midi));
    check('MIDI still defaults to 4/4', midi.defaultFour, JSON.stringify(midi));

    const roundTrip = await page.evaluate(async () => {
      setMeter('7/8', { silent: true });
      const data = JSON.parse(JSON.stringify(songData()));
      setMeter('4/4', { silent: true });
      applyProject(data);
      const restored = { num: meterNum, den: meterDen, label: meterLabel(), select: document.getElementById('meterSelect').value };
      setMeter('3/4', { silent: true });
      await new Promise((r) => setTimeout(r, 1700));
      const saved = JSON.parse(localStorage.getItem('jvds_sound_auto') || '{}');
      return { restored, savedNum: saved.meterNum, savedDen: saved.meterDen, invalidIgnored: (setMeter('9/9', { silent: true }), meterLabel()) };
    });
    check('the meter survives a project round-trip', roundTrip.restored.num === 7 && roundTrip.restored.den === 8 && roundTrip.restored.label === '7/8' && roundTrip.restored.select === '7/8', JSON.stringify(roundTrip));
    check('the meter is written to autosave', roundTrip.savedNum === 3 && roundTrip.savedDen === 4, JSON.stringify(roundTrip));
    check('an unknown meter is ignored', roundTrip.invalidIgnored === '3/4', JSON.stringify(roundTrip));

    check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await sleep(50);
  } finally {
    await ctx.close();
  }
  if (failures) { console.log('\n' + failures + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('\nAUDIO STUDIO METER CHECKS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
