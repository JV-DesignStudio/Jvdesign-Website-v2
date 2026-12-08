/* Particle Designer developer features (tools/particle-designer.html).

   Covers the developer-tool pass:
   - seeded simulation reproduces an identical burst; a new seed differs
   - pause / step / restart advance exactly one frame
   - 2D / 3D mode toggles the Z controls and the body is-3d state
   - emitter layers add, focus (swap) and delete
   - DEV panel live JSON apply and particle budget lint
   - Godot 2D/3D draw pass, Three.js, GameMaker and Unity gravity exports
   - the zipped bundle builds and downloads

   Run: node tests/particle-designer-dev.js
*/
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '..');
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
}
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const R = path.normalize(root);
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.normalize(path.join(root, u));
  if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => { try { localStorage.setItem('jvds_pd_seen', '1'); } catch (e) {} });
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (/ERR_|Failed to load resource|googletag|google-analytics/.test(t)) return;
      errors.push('console: ' + t.slice(0, 120));
    });
    await page.setViewport({ width: 1000, height: 800 });
    await page.goto(base + '/tools/particle-designer.html', { waitUntil: 'load', timeout: 30000 });
    await new Promise(r => setTimeout(r, 900));

    const seed = await page.evaluate(() => {
      setPaused(true);
      const sig = () => particles.map(p => [p.x.toFixed(4), p.y.toFixed(4), p.vx.toFixed(4), p.vy.toFixed(4)].join(',')).join('|');
      P.seed = 1234; restartSim(); burstEmit(P); const a = sig();
      restartSim(); burstEmit(P); const b = sig();
      P.seed = 999; restartSim(); burstEmit(P); const c = sig();
      return { same: a === b && a.length > 0, diff: a !== c, len: particles.length };
    });
    check('seed reproduces an identical burst', seed.same && seed.diff, JSON.stringify(seed));

    const step = await page.evaluate(() => {
      setPaused(true); P.seed = 7;
      clearParticles(); restartSim(); burstEmit(P);
      const p = particles[0];
      const x0 = p ? p.x : 0;
      stepOnce();
      const x1 = p ? p.x : 0;
      return { has: !!p, moved: Math.abs(x1 - x0) > 1e-6, label: document.getElementById('btnPlayPause').getAttribute('aria-label') };
    });
    check('step advances one frame while paused', step.has && step.moved && /Play preview/.test(step.label), JSON.stringify(step));

    const dim = await page.evaluate(() => {
      sbTab('params');
      setSpace('2d');
      const hiddenIn2D = document.getElementById('pSpeedZ').offsetParent === null;
      setSpace('3d');
      const on3 = document.body.classList.contains('is-3d') && P.space === '3d';
      const shownIn3D = document.getElementById('pSpeedZ').offsetParent !== null;
      setSpace('2d');
      const off2 = !document.body.classList.contains('is-3d') && P.space === '2d';
      return { hiddenIn2D, on3, shownIn3D, off2 };
    });
    check('2D / 3D mode toggles the Z controls', dim.hiddenIn2D && dim.on3 && dim.shownIn3D && dim.off2, JSON.stringify(dim));

    const layers = await page.evaluate(() => {
      const before = (P.layers || []).length;
      addLayer();
      const one = P.layers.length === 1;
      const rows = document.querySelectorAll('#layerList .layer-row').length;
      focusLayer(1);
      const swapped = P.layers.length === 1;
      deleteLayer(0);
      return { before, one, rows, swapped, left: P.layers.length === 0 };
    });
    check('layers add, focus and delete', layers.before === 0 && layers.one && layers.rows === 2 && layers.swapped && layers.left, JSON.stringify(layers));

    const dev = await page.evaluate(() => {
      document.getElementById('btnDevMode').click();
      const shown = document.body.classList.contains('dev-mode') && document.getElementById('devPanel').offsetParent !== null;
      const cfg = JSON.parse(document.getElementById('devJson').value).cfg;
      cfg.rate = 123;
      document.getElementById('devJson').value = JSON.stringify({ schemaVersion: 2, cfg });
      applyDevJson();
      const applied = P.rate === 123;
      const hasLint = /Budget/.test(document.getElementById('devLint').textContent);
      return { shown, applied, hasLint };
    });
    check('DEV panel live JSON apply and budget lint', dev.shown && dev.applied && dev.hasLint, JSON.stringify(dev));

    const exports = await page.evaluate(() => {
      setSpace('3d');
      const g3d = godot3DTres(), scn3d = godot3DTscn(), scn2d = godotTscn();
      const three = threeConfig(), gml = gameMakerGML();
      setSpace('2d');
      const uni = unityCS();
      return {
        godot3d: /ParticleProcessMaterial/.test(g3d) && /GPUParticles3D/.test(scn3d) && /draw_pass_1/.test(scn3d),
        godot2d: /draw_pass_1/.test(scn2d),
        three: three.engine === 'Three.js' && three.gravity && 'z' in three.gravity,
        gml: /part_type_direction/.test(gml) && /part_emitter_create/.test(gml),
        unity: /forceOverLifetime/.test(uni) && /fol\.x/.test(uni) && /simulationSpace/.test(uni)
      };
    });
    check('Godot 3D export includes a draw pass', exports.godot3d, JSON.stringify(exports));
    check('Godot 2D export includes a draw pass', exports.godot2d);
    check('Three.js 3D config exists', exports.three);
    check('GameMaker GML export exists', exports.gml);
    check('Unity applies X/Y/Z gravity and simulation space', exports.unity);

    const bundle = await page.evaluate(async () => {
      const has = typeof JSZip !== 'undefined';
      let name = '', size = 0;
      const old = window.download;
      window.download = (data, n) => { name = n; size = data && data.size || 0; };
      await downloadBundle();
      window.download = old;
      return { has, name, size };
    });
    check('zip bundle builds and downloads', bundle.has && bundle.name === 'particle_bundle.zip' && bundle.size > 500, JSON.stringify(bundle));

    check('no runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' check(s) failed'); process.exit(1); }
  console.log('\nPASS particle-designer-dev: seed, transport, 2D/3D, layers, DEV panel, exports and bundle');
})().catch(e => { console.error(e); server.close(); process.exit(1); });
