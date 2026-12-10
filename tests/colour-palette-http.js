// HTTP runtime verification for the Colour Palette Generator tool.
// Covers the regression-prone areas: lock/shuffle semantics, harmony mode,
// export buttons (the old quote-breaking onclick bug), save/load round-trip.
const puppeteer = require('puppeteer');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = 8131;
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.webp':'image/webp'};

const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!path.extname(p)) p = path.join(p, 'index.html');
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'Content-Type': MIME[path.extname(p)] || 'application/octet-stream'});
    res.end(d);
  });
});

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? '  ✓ ' : '  ✗ ') + name + (detail !== undefined ? ' , ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  await new Promise(r => server.listen(PORT, r));
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(`http://127.0.0.1:${PORT}/tools/colour-palette.html`, { waitUntil: 'networkidle2', timeout: 30000 });
  await page.waitForSelector('.mood-card');

  /* ── structure ── */
  const struct = await page.evaluate(() => ({
    moodCards: document.querySelectorAll('.mood-card').length,
    heroIsSectionSibling: document.querySelector('#main-content') && !document.querySelector('.main').closest('#main-content'),
    swatches: document.querySelectorAll('.swatch').length,
    viewportZoomable: !/user-scalable=no/i.test(document.querySelector('meta[name=viewport]').content)
  }));
  check('13 mood cards render', struct.moodCards === 13, String(struct.moodCards));
  check('hero section closed properly (.main not nested)', struct.heroIsSectionSibling);
  check('default palette renders 6 swatches', struct.swatches === 6, String(struct.swatches));
  check('pinch-zoom not disabled', struct.viewportZoomable);

  /* ── lock + shuffle semantics ── */
  await page.evaluate(() => toggleLock(0)); // lock swatch 0
  const lockedBefore = await page.$eval('.swatch-hex', el => el.textContent);
  const lockedClass = await page.evaluate(() => palette[0].locked);
  await page.evaluate(() => shuffleUnlocked());
  const afterUnlockShuffle = await page.$eval('.swatch-hex', el => el.textContent);
  check('lock applies to swatch 0', lockedClass);
  check('shuffle-unlocked preserves locked colour', afterUnlockShuffle === lockedBefore);

  // Full shuffle: retry up to 3 times to avoid probabilistic hex collision
  let fullShuffleOk = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.evaluate(() => shufflePalette());
    const afterFullShuffle = await page.$eval('.swatch-hex', el => el.textContent);
    if (afterFullShuffle !== lockedBefore) { fullShuffleOk = true; break; }
  }
  check('full shuffle reshuffles even locked colour', fullShuffleOk);

  // Keyboard: Enter on focused swatch toggles lock back ON
  await page.focus('.swatch');
  await page.keyboard.press('Enter');
  const kbLocked = await page.evaluate(() => palette[0].locked);
  check('keyboard Enter toggles lock', kbLocked);

  /* ── switching mood clears locks ── */
  await page.evaluate(() => selectMood('ocean'));
  const lockAfterMoodSwitch = await page.evaluate(() => palette.some(p => p.locked));
  check('switching mood clears stale locks', !lockAfterMoodSwitch);

  /* ── harmony fills palette size ── */
  await page.evaluate(() => setHarmonyMode('complementary'));
  const harmonyCount = await page.$$eval('.swatch', els => els.length);
  check('complementary expands to full palette size', harmonyCount === 6, String(harmonyCount));

  /* ── exports survive quoting (old broken-copy bug) ── */
  const gdOk = await page.evaluate(() =>
    /^var color_1 = Color\("[0-9a-f]{6}"\)/.test(lastExports.gd) && lastExports.gd.split('\n').length === 6);
  const jsOk = await page.evaluate(() => /^const palette = \["#[0-9a-f]{6}".*\];$/.test(lastExports.js));
  check('GDScript export string well-formed', gdOk);
  check('hex-array export string well-formed', jsOk);

  // Clicking every export button must not throw and must surface the toast
  await page.$$eval('#exportFormats .copy-btn', btns => btns.forEach(b => b.click()));
  await new Promise(r => setTimeout(r, 300));
  const toastShown = await page.$eval('#toast', el => el.textContent.length > 0);
  check('all export buttons clickable without error', toastShown, await page.$eval('#toast', el => el.textContent));

  /* ── new features (A3362) ── */
  // Colour-blindness simulation returns a valid hex and leaves "normal" alone
  const vision = await page.evaluate(() => ({
    has: typeof simulateHex === 'function',
    d: simulateHex('#ff0000', 'deuteranopia'),
    same: simulateHex('#ff0000', 'none')
  }));
  check('colour-blindness simulation works', vision.has && /^#[0-9a-f]{6}$/.test(vision.d) && vision.d !== '#ff0000' && vision.same === '#ff0000', vision.d);

  // Harmony from a chosen base colour keeps locked swatches, recolours the rest
  const harmonyLocked = await page.evaluate(() => {
    selectMood('retro');
    setHarmonyMode('analogous');
    baseColor = '#3366cc';
    palette.forEach(p => p.locked = false);
    palette[0].locked = true;
    palette[0].hex = '#3366cc';
    applyAdjust();
    return true;
  });
  const lockNear = await page.evaluate(() => {
    const [r, g, b] = hexToRgb(palette[0].adjHex);
    return Math.abs(r - 0x33) <= 8 && Math.abs(g - 0x66) <= 8 && Math.abs(b - 0xcc) <= 8;
  });
  const othersDiffer = await page.evaluate(() =>
    palette.slice(1).some(p => p.adjHex.toLowerCase() !== palette[0].adjHex.toLowerCase()));
  check('harmony keeps locked swatch colour', harmonyLocked && lockNear, await page.evaluate(() => palette[0].adjHex));
  check('harmony recolours unlocked swatches', othersDiffer);

  // Extra exports are generated and their download helpers exist
  const extraExports = await page.evaluate(() => ({
    tailwind: /brand1/.test(lastExports.tailwind || ''),
    unity: /Color32/.test(lastExports.unity || ''),
    tres: /PackedColorArray/.test(lastExports.tres || ''),
    contrast: /AA/.test(lastExports.contrast || ''),
    fns: typeof downloadGPL === 'function' && typeof downloadTres === 'function'
  }));
  check('Tailwind/Unity/.tres/contrast exports generated', extraExports.tailwind && extraExports.unity && extraExports.tres && extraExports.contrast && extraExports.fns);

  // Contrast report renders a row per colour
  const contrastRows = await page.$$eval('#contrastReport .contrast-row', els => els.length);
  check('contrast report renders rows', contrastRows >= 4, String(contrastRows));

  // Send to Game Maker writes the shared hand-off key
  const handoff = await page.evaluate(() => {
    localStorage.removeItem('jvds_palette_last');
    sendToGameMaker();
    const raw = localStorage.getItem('jvds_palette_last');
    let d = null; try { d = JSON.parse(raw); } catch (e) {}
    return { raw: !!raw, cols: d && Array.isArray(d.cols) ? d.cols.length : 0, name: d && d.name };
  });
  const sendBtn = await page.$eval('[data-on="sendToGameMaker"]', el => !!el).catch(() => false);
  check('Send to Game Maker button present', sendBtn);
  check('Send to Game Maker writes jvds_palette_last', handoff.raw && handoff.cols > 0, handoff.name || '');

  // Saved palettes keep a typed name (then clear for the save/load test below)
  const naming = await page.evaluate(() => {
    selectMood('cozy');
    const inp = document.getElementById('paletteNameInput');
    inp.value = 'My Game Colours';
    saved = []; localStorage.removeItem('jvds_palettes');
    savePalette();
    const arr = JSON.parse(localStorage.getItem('jvds_palettes'));
    const name = arr[0] && arr[0].name;
    const cleared = inp.value === '';
    saved = []; localStorage.removeItem('jvds_palettes'); renderSaved();
    return { name, cleared };
  });
  check('saved palette keeps typed name', naming.name === 'My Game Colours', naming.name);
  check('name box clears after save', naming.cleared);

  // Image extractor pulls the dominant colours from a two-tone picture
  const extract = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40;
    const x = c.getContext('2d');
    x.fillStyle = '#e02020'; x.fillRect(0, 0, 20, 40);
    x.fillStyle = '#2020e0'; x.fillRect(20, 0, 20, 40);
    const img = new Image();
    await new Promise(res => { img.onload = res; img.onerror = res; img.src = c.toDataURL(); });
    return extractPaletteFromImage(img, 4);
  });
  const hasRed = extract.some(h => { const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16); return r > 150 && g < 110 && b < 110; });
  const hasBlue = extract.some(h => { const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16); return b > 150 && r < 110 && g < 110; });
  check('image extractor finds dominant colours', extract.length >= 2 && hasRed && hasBlue, extract.join(','));

  /* ── save / load round-trip with size sync ── */
  // The size slider handler is delegated on document (bubble phase), so the
  // synthetic event must bubble or setPaletteSize never runs.
  await page.$eval('#adjSize', el => { el.value = 8; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForFunction(() => document.querySelectorAll('.swatch').length === 8, { timeout: 2000 }).catch(() => {});
  const sizeSwatches = await page.$$eval('.swatch', els => els.length);
  check('size slider renders 8 swatches', sizeSwatches === 8, String(sizeSwatches));

  await page.evaluate(() => savePalette());
  const savedCount = await page.evaluate(() => JSON.parse(localStorage.getItem('jvds_palettes')).length);
  check('save persists one palette', savedCount === 1, String(savedCount));

  // Regression (P0): deleting a saved palette must not also load it first.
  const deletion = await page.evaluate(() => {
    palette[0].hex = '#123456';
    palette[0].adjHex = '#123456';
    document.getElementById('paletteNameInput').value = 'Delete Me';
    savePalette();
    const before = saved.length;
    const loadedBefore = palette[0].adjHex;
    document.querySelector('.saved-item .saved-del').click();
    return {
      before,
      after: saved.length,
      names: saved.map(s => s.name),
      loadedBefore,
      loadedAfter: palette[0].adjHex,
      toast: document.getElementById('toast').textContent
    };
  });
  check('deleting a saved palette removes it', deletion.before === 2 && deletion.after === 1 && !deletion.names.includes('Delete Me'), JSON.stringify(deletion.names));
  check('deleting a saved palette does not load it', deletion.loadedAfter === deletion.loadedBefore && !/^Loaded:/.test(deletion.toast), deletion.toast);

  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForSelector('.saved-item');
  await page.evaluate(() => document.querySelector('.saved-item').click());
  await page.waitForFunction(() => document.getElementById('adjSize').value === '8', { timeout: 2000 }).catch(() => {});
  const synced = await page.$eval('#adjSize', el => el.value);
  check('loading 8-colour save syncs size slider', synced === '8', 'slider=' + synced);

  /* ── runtime errors ── */
  check('zero uncaught JS errors over HTTP', errors.length === 0, errors.slice(0, 3).join(' | '));

  /* ── repaired copy renders cleanly at both widths ── */
  for (const width of [390, 1440]) {
    await page.setViewport({ width, height: 900 });
    await page.goto(`http://127.0.0.1:${PORT}/tools/colour-palette.html`, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.waitForSelector('.mood-card');
    const copy = await page.evaluate(() => document.body.innerText);
    check(width + 'px: no replacement characters', !/\uFFFD|\u00ef\u00bf\u00bd/.test(copy));
    check(width + 'px: no literal ?? in copy', !/\?\?/.test(copy));
    check(width + 'px: sci-fi preset copy readable', /Sci-Fi and more/.test(copy));
  }

  await browser.close();
  server.close();
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nCOLOUR PALETTE HTTP CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error('Harness error:', e); process.exit(1); });
