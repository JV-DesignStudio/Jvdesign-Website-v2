/* A3302: trim microphone latency from a recording.

   Checks:
     1. leading silence is removed and the tone is kept,
     2. a clean recording is left alone.

   Run: node tests/sound-studio-mic-trim.js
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
    const out = await page.evaluate(() => {
      try { closeStart && closeStart(); } catch (e) {}
      const ac = getCtx();
      const sr = ac.sampleRate;
      const mk = (leadMs, toneMs) => {
        const lead = Math.floor(sr * leadMs / 1000);
        const n = lead + Math.floor(sr * toneMs / 1000);
        const buf = ac.createBuffer(1, n, sr);
        const d = buf.getChannelData(0);
        for (let i = lead; i < n; i++) d[i] = Math.sin(2 * Math.PI * 440 * i / sr) * 0.4;
        return buf;
      };
      const late = trimLeadingSilence(mk(200, 300));
      const clean = trimLeadingSilence(mk(0, 300));
      const lateFirst = late.buffer.getChannelData(0).slice(0, 20).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      return {
        lateTrimmed: late.trimmed,
        lateRate: late.rate,
        lateLength: late.buffer.length,
        lateFirst,
        cleanTrimmed: clean.trimmed,
        cleanSame: clean.buffer === mk ? false : clean.buffer.length > 0
      };
    });
    check('leading mic silence is trimmed', out.lateTrimmed > 0 && out.lateFirst > 0.01, JSON.stringify(out));
    check('the trimmed length loses only the silence', out.lateLength > 0 && out.lateTrimmed < out.lateRate * 0.5, JSON.stringify(out));
    check('a clean recording is left alone', out.cleanTrimmed <= 2, JSON.stringify(out));

    check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await sleep(30);
  } finally {
    await ctx.close();
  }
  if (failures) { console.log('\n' + failures + ' CHECK(S) FAILED'); process.exit(1); }
  console.log('\nAUDIO STUDIO MIC TRIM CHECKS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
