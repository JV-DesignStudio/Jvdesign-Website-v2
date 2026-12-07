/* A3277: Sound Studio autosave and project files must keep every pattern and
   the song arrangement, and MIDI export must include the whole song in Song mode.

   Checks:
     1. autosave stores patterns, song, songMode, project name and swing,
     2. restoring the autosave brings all of that back,
     3. the .json project payload carries the same data,
     4. MIDI export in Song mode contains every section and uses the song file name,
     5. MIDI export in loop mode still writes one pattern.

   Run: node tests/sound-studio-data-integrity.js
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
    });

    const built = await page.evaluate(() => {
      const empty = (n) => Array.from({ length: tracks.length }, () =>
        Array.from({ length: steps }, () => ({ on: false, note: 'C', len: 1, vel: 1, oct: 1 })));
      patterns = [
        { name: 'A', grid: empty(steps) },
        { name: 'B', grid: empty(steps) }
      ];
      patterns[0].grid[0][0] = { on: true, note: 'C', len: 1, vel: 1, oct: 1 };
      patterns[1].grid[1][0] = { on: true, note: 'E', len: 1, vel: 1, oct: 1 };
      currentPattern = 1;
      grid = patterns[1].grid;
      song = [{ p: 0, rep: 2 }, { p: 1, rep: 1 }];
      songMode = true;
      projectName = 'Data Test';
      swing = 0.3;
      bpm = 132;
      tracks[0].muted = false;
      tracks[1].muted = false;
      doAutosave();
      const raw = JSON.parse(localStorage.getItem('jvds_sound_auto') || '{}');
      return {
        patterns: Array.isArray(raw.patterns) ? raw.patterns.length : 0,
        song: Array.isArray(raw.song) ? raw.song.length : 0,
        songMode: raw.songMode === true,
        name: raw.name || '',
        swing: raw.swing,
        grid: !!raw.grid,
        app: raw.app || ''
      };
    });
    check('autosave keeps both patterns', built.patterns === 2, JSON.stringify(built));
    check('autosave keeps the song arrangement', built.song === 2 && built.songMode, JSON.stringify(built));
    check('autosave keeps the project name and swing', built.name === 'Data Test' && Math.abs(built.swing - 0.3) < 0.001, JSON.stringify(built));
    check('autosave keeps a current grid for older builds', built.grid === true, JSON.stringify(built));

    const restored = await page.evaluate(() => {
      patterns = [{ name: 'A', grid: grid.map((row) => row.map((c) => ({ ...c, on: false }))) }];
      currentPattern = 0;
      song = [];
      songMode = false;
      projectName = 'Wiped';
      swing = 0;
      bpm = 90;
      doRestore();
      return {
        patterns: patterns.length,
        currentPattern,
        song: song.length,
        songMode,
        name: projectName,
        swing,
        bpm,
        patternANote: !!(patterns[0] && patterns[0].grid[0] && patterns[0].grid[0][0] && patterns[0].grid[0][0].on),
        patternBNote: !!(patterns[1] && patterns[1].grid[1] && patterns[1].grid[1][0] && patterns[1].grid[1][0].on)
      };
    });
    check('restore brings both patterns back', restored.patterns === 2 && restored.patternANote && restored.patternBNote, JSON.stringify(restored));
    check('restore keeps the song and mode', restored.song === 2 && restored.songMode === true, JSON.stringify(restored));
    check('restore keeps name, swing and tempo', restored.name === 'Data Test' && Math.abs(restored.swing - 0.3) < 0.001 && restored.bpm === 132, JSON.stringify(restored));

    const payload = await page.evaluate(() => {
      const d = projectPayload();
      d.ts = 1;
      return {
        patterns: Array.isArray(d.patterns) ? d.patterns.length : 0,
        song: Array.isArray(d.song) ? d.song.length : 0,
        songMode: d.songMode === true,
        name: d.name || '',
        swing: d.swing,
        grid: !!d.grid,
        version: d.version,
        app: d.app || ''
      };
    });
    check('project payload keeps patterns, song and name', payload.patterns === 2 && payload.song === 2 && payload.songMode && payload.name === 'Data Test', JSON.stringify(payload));
    check('project payload keeps swing and a current grid', Math.abs(payload.swing - 0.3) < 0.001 && payload.grid === true, JSON.stringify(payload));

    const midi = await page.evaluate(async () => {
      let captured = null;
      const real = _downloadAudio;
      _downloadAudio = (blob, name) => { captured = { blob, name }; };
      try {
        const songBytes = (() => { exportMIDI(); return captured; })();
        const song = window.StudioMIDI.decode(new Uint8Array(await songBytes.blob.arrayBuffer()));
        const songNotes = (song.tracks || []).filter((t) => !t.isConductor).reduce((n, t) => n + (t.notes ? t.notes.length : 0), 0);
        songMode = false;
        exportMIDI();
        const pattern = window.StudioMIDI.decode(new Uint8Array(await captured.blob.arrayBuffer()));
        const patternNotes = (pattern.tracks || []).filter((t) => !t.isConductor).reduce((n, t) => n + (t.notes ? t.notes.length : 0), 0);
        return {
          songName: songBytes.name,
          songNotes,
          patternName: captured.name,
          patternNotes
        };
      } finally {
        _downloadAudio = real;
      }
    });
    check('song MIDI uses the song file name', /_song\.mid$/.test(midi.songName), JSON.stringify(midi));
    check('song MIDI contains every section', midi.songNotes === 3, JSON.stringify(midi));
    check('loop MIDI still exports one pattern', /_pattern\.mid$/.test(midi.patternName) && midi.patternNotes === 1, JSON.stringify(midi));

    const arrangement = await page.evaluate(async () => {
      histUndo = []; histRedo = [];
      const start = { song: song.length, rep: song[0].rep, mode: songMode };
      addSection();
      const added = song.length;
      undo();
      const undoAdd = song.length;
      const repBefore = song[0].rep;
      changeSection(0, 1);
      const repAfter = song[0].rep;
      undo();
      const repUndo = song[0].rep;
      const modeBefore = songMode;
      toggleSongMode();
      const modeAfter = songMode;
      undo();
      const modeUndo = songMode;
      const addBefore = song.length;
      addSection();
      await new Promise((r) => setTimeout(r, 1700));
      const raw = JSON.parse(localStorage.getItem('jvds_sound_auto') || '{}');
      return { start, added, undoAdd, repBefore, repAfter, repUndo, modeBefore, modeAfter, modeUndo, addBefore, autoSong: (raw.song || []).length };
    });
    check('undo reverts adding a section', arrangement.added === arrangement.start.song + 1 && arrangement.undoAdd === arrangement.start.song, JSON.stringify(arrangement));
    check('undo reverts a repeat change', arrangement.repAfter === Math.min(8, arrangement.repBefore + 1) && arrangement.repUndo === arrangement.repBefore, JSON.stringify(arrangement));
    check('undo reverts Song mode', arrangement.modeAfter === !arrangement.modeBefore && arrangement.modeUndo === arrangement.modeBefore, JSON.stringify(arrangement));
    check('arrangement changes queue autosave within 1.5s', arrangement.autoSong === arrangement.addBefore + 1, JSON.stringify(arrangement));

    check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await sleep(50);
  } finally {
    await ctx.close();
  }
  if (failures) { console.log('\n' + failures + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('\nAUDIO STUDIO DATA INTEGRITY CHECKS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
