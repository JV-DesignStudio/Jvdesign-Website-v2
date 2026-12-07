/* A3302: Web MIDI output.

   Checks:
     1. Connect lists the available outputs,
     2. selecting an output reports it,
     3. a step sends note on and then note off,
     4. stop sends all-notes-off,
     5. browsers without Web MIDI get a readable message.

   Run: node tests/sound-studio-midi-out.js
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
    const wired = await page.evaluate(async () => {
      try { closeStart && closeStart(); } catch (e) {}
      document.querySelectorAll('.ss-overlay, .jvs-tour').forEach((o) => { o.style.display = 'none'; });
      if (isPlaying) stopAll();
      const sent = [];
      const port = { id: 'out1', name: 'Test Synth', send: (m) => sent.push(Array.from(m)) };
      const outputs = new Map([['out1', port]]);
      const access = { outputs, inputs: new Map(), onstatechange: null };
      Object.defineProperty(navigator, 'requestMIDIAccess', { value: () => Promise.resolve(access), configurable: true });
      initMidiOut();
      await new Promise((r) => setTimeout(r, 60));
      const select = document.getElementById('midiOutSelect');
      const options = select ? Array.from(select.options).map((o) => o.textContent) : [];
      if (select) select.value = 'out1';
      setMidiOut(select);
      const status = (document.getElementById('midiOutStatus') || {}).textContent || '';
      const ti = tracks.findIndex((t) => t.drum === 'none');
      grid[ti][0] = { on: true, note: 'C', len: 1, vel: 1, oct: 4 };
      tracks[ti].muted = false;
      sendMidiStep(0, 0, 120);
      const onMessages = sent.slice();
      await new Promise((r) => setTimeout(r, 700));
      const offMessages = sent.slice(onMessages.length);
      midiOutPanic();
      const panic = sent.slice(onMessages.length + offMessages.length);
      Object.defineProperty(navigator, 'requestMIDIAccess', { value: undefined, configurable: true });
      initMidiOut();
      const noMidi = (document.getElementById('midiOutStatus') || {}).textContent || '';
      return { options, status, onMessages, offMessages, panic, noMidi, selectValue: select ? select.value : '' };
    });
    check('Connect lists MIDI outputs', wired.options.includes('Test Synth') && wired.selectValue === 'out1', JSON.stringify(wired.options));
    check('the selected output is reported', /Sending to Test Synth/.test(wired.status), wired.status);
    check('a step sends note on', wired.onMessages.some((m) => m[0] === 0x90 && m[1] === 60 && m[2] > 0), JSON.stringify(wired.onMessages));
    check('the note is released', wired.offMessages.some((m) => m[0] === 0x80 && m[1] === 60 && m[2] === 0), JSON.stringify(wired.offMessages));
    check('stop sends all-notes-off', wired.panic.some((m) => m[0] === 0xb0 && m[1] === 123) && wired.panic.some((m) => m[0] === 0xb9 && m[1] === 123), JSON.stringify(wired.panic));
    check('no Web MIDI shows a readable message', /cannot send MIDI/i.test(wired.noMidi), wired.noMidi);

    check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await sleep(30);
  } finally {
    await ctx.close();
  }
  if (failures) { console.log('\n' + failures + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('\nAUDIO STUDIO MIDI OUT CHECKS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
