// HTTP runtime verification for the Level Designer (server + puppeteer in one process).
// Covers static packaging checks (manifest, JSON-LD) plus a functional pass over
// every core subsystem: tools, undo/redo, fill, rect, layers, resize, stamps,
// save slots, JSON level data, Game Maker export, Level Doctor and play mode.
const puppeteer = require('puppeteer');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json','.webp':'image/webp'};

const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!path.extname(p)) p = path.join(p, 'index.html');
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'Content-Type': MIME[path.extname(p)] || 'application/octet-stream'});
    res.end(d);
  });
});

(async () => {
  await new Promise(r => server.listen(8126, r));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  // Bypass CSP so inline scripts execute when served over plain HTTP (no nonces).
  await page.setBypassCSP(true);
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (text.includes('ERR_NETWORK_ACCESS_DENIED')) return;
    if (text.includes('Content-Security-Policy')) return;
    errors.push('console: ' + text);
  });
  page.on('dialog', async d => { await d.dismiss().catch(()=>{}); });

  await page.goto('http://127.0.0.1:8126/tools/level-designer.html', { waitUntil: 'networkidle2', timeout: 60000 });
  // Wait until the app has actually initialised (canvas + layers exist) instead
  // of a fixed sleep, so the test does not flake under parallel load.
  await page.waitForFunction(() => typeof canvas !== 'undefined' && !!canvas && typeof layers !== 'undefined' && layers.length === 4, { timeout: 30000 }).catch(() => {});
  await new Promise(r => setTimeout(r, 800));

  const checks = await page.evaluate(() => ({
    manifestLinked: !!document.querySelector('link[rel="manifest"]'),
    manifestIsDedicated: ((document.querySelector('link[rel="manifest"]')||{}).href||'').includes('level-designer.webmanifest'),
    jsonLdPresent: !!document.querySelector('script[type="application/ld+json"]'),
    levelNameFieldPresent: !!document.getElementById('levelName'),
    canvasReady: !!(canvas && ctx),
    layersReady: layers.length === 4,
  }));

  const results = await page.evaluate(async () => {
    const out = [];
    const ok = (name, cond) => out.push((cond ? 'PASS ' : 'FAIL ') + name);

    ['draw','erase','fill','pick','rect','line','move','select','path','stamp','collision'].forEach(t => {
      try { setTool(t); } catch (e) { out.push('FAIL setTool(' + t + ') threw: ' + e.message); }
    });
    ok('all 11 tools switch cleanly', true);

    // Three drawing layers keep their own tiles (Background / Terrain / Objects).
    const stack = [];
    for (let li = 0; li < 3; li++) {
      currentLayer = li;
      pushUndo('stack-' + li);
      setCell(1, 1, li + 1);
      stack.push(getCell(1, 1));
    }
    ok('three layers stack independently', stack[0] === 1 && stack[1] === 2 && stack[2] === 3);
    currentLayer = 1;

    setTool('draw');

    // A2070: collision brush, Tiled .tmj, CSV matrices, JS arrays and tileset drop.
    setTool('collision');
    setCollisionMode('solid');
    setCollisionCell(2, 2, 1);
    setCollisionCell(3, 2, 2);
    ok('collision brush paints solid + hazard', effectiveCollisionAt(2, 2) === 1 && effectiveCollisionAt(3, 2) === 2 && collisionCounts().painted === 2);
    pushUndo('collision-test');
    setCollisionCell(2, 2, -1);
    ok('collision erase overrides tile rules', effectiveCollisionAt(2, 2) === 0);
    undo();
    ok('collision undo restores cell', effectiveCollisionAt(2, 2) === 1);

    const atlas = buildTileAtlas();
    const tm = buildTiledMap(atlas);
    const tileLayers = tm.layers.filter(l => l.type === 'tilelayer');
    const collisionLayer = tm.layers.find(l => l.type === 'objectgroup');
    ok('Tiled map has stacked layers + collision objects',
      tm.type === 'map' && tm.width === gridW && tm.height === gridH && tm.tilesets.length === 1 &&
      tileLayers.length === layers.length && !!collisionLayer && collisionLayer.objects.length >= 1);
    ok('Tiled tile data has one gid per cell', tileLayers.every(l => l.data.length === gridW * gridH));
    ok('Tiled gids are valid', tileLayers.every(l => l.data.every(v => Number.isInteger(v) && v >= 0 && v <= tm.tilesets[0].tilecount)));
    ok('Tiled map JSON round-trips', JSON.parse(JSON.stringify(tm)).layers.length === tm.layers.length);

    const csvRows = buildCollisionCSV().split('\n');
    ok('collision CSV matrix rows/cols', csvRows.length === gridH && csvRows.every(r => r.split(',').length === gridW));
    const jsArrays = buildJSArrays();
    ok('JS arrays include collision + layer arrays',
      /export const collision = \[/.test(jsArrays) && /export const tileWidth = 24;/.test(jsArrays) &&
      (jsArrays.match(/export const /g) || []).length >= layers.length + 5);

    const pngB64 = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAARUlEQVRYhe3XsREAMAhC0YxIzXRuarZImlfYeyfC52S6P+dYIE4wRFhvuIworHiEUcXxApJAsgGlheWrmEQ1G+W0z3VwAROdJIjCnJG2AAAAAElFTkSuQmCC';
    const bin = atob(pngB64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'drop-test.png', { type: 'image/png' }));
    const drop = document.getElementById('tilesetDrop');
    drop.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
  drop.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 900));
  for (let i = 0; i < 60; i++) {
      if (tilesetImage && tilesetCols === 2 && document.querySelectorAll('#tilePalette .tile-btn').length >= 4) break;
      await new Promise(r => setTimeout(r, 100));
    }
    ok('drag-drop tileset populates palette', !!tilesetImage && tilesetCols === 2 && document.querySelectorAll('#tilePalette .tile-btn').length >= 4);
    const tsData = getTilesetData(true);
    ok('imported tileset is stored with the level', !!tsData && tsData.cols === 2 && /^data:image\//.test(tsData.src));
    const toolEl = document.querySelector('.tb[data-tool]');
    const tileEl = document.querySelector('#tilePalette .tile-btn');
    ok('tool and palette tiles are keyboard focusable', !!toolEl && toolEl.tabIndex === 0 && toolEl.getAttribute('role') === 'button' && !!tileEl && tileEl.tabIndex === 0 && tileEl.getAttribute('role') === 'button');
    setTilesetTileSize(32);
    const bigTileData = getTilesetData(true);
    setTilesetTileSize(16);
    const smallTileData = getTilesetData(true);
    ok('tileset tile size can be changed', !!bigTileData && bigTileData.cols === 1 && bigTileData.tile === 32 && !!smallTileData && smallTileData.cols === 2 && smallTileData.tile === 16);
    const metaJson={app:'jvds-tileset',version:1,tileSize:16,columns:2,image:'data:image/png;base64,'+pngB64,tiles:[
      {id:0,name:'Grass',tag:'terrain',solid:true},{id:1,name:'Spike',tag:'hazard',solid:false},
      {id:2,name:'Gold',tag:'decor',solid:false},{id:3,name:'Sky',tag:'background',solid:false}
    ]};
    await handleTilesetFile(new File([JSON.stringify(metaJson)],'tileset.json',{type:'application/json'}));
    ok('tileset JSON applies names, tags and solid flags',
      tilesetCols===2 && TILE_MAP[100] && TILE_MAP[100].label==='Grass' && TILE_MAP[100].solid===true && TILE_MAP[100].type==='terrain' &&
      TILE_MAP[101] && TILE_MAP[101].label==='Spike' && TILE_MAP[101].solid===false && TILE_MAP[101].type==='hazard' &&
      TILE_MAP[102] && TILE_MAP[102].type==='decor' && TILE_MAP[103] && TILE_MAP[103].type==='bg');
    const firstTile=document.querySelector('#tilePalette .tile-btn');
    ok('tileset JSON names the palette tiles', !!firstTile && /^Grass/.test(firstTile.title||''), firstTile&&firstTile.title);
    const dimsClamp = clampLevelSize(100000, -5);
    ok('level dimensions are validated', dimsClamp === null && clampLevelSize(100000, 100000).w === 256);
    const norm = normalizeLevelLayers([{ name: 'x', data: [1, 2] }], 4, 2);
    ok('layer data is normalised to the grid', !!norm && norm[0].data.length === 8 && norm[0].data[0] === 1 && norm[0].data[7] === 0);
    const tsSnap = captureFull();
    const srcBefore = tilesetImage && tilesetImage.src;
    restoreFull(Object.assign({}, tsSnap, { tileset: null, tilesetKeep: true }));
    ok('undo keeps a tileset that could not be stored', !!tilesetImage && tilesetImage.src === srcBefore);
    openShare();
    const sharedUrl = document.getElementById('shareUrl').value;
    const sharedPayload = JSON.parse(decodeURIComponent(atob(new URL(sharedUrl).searchParams.get('level')).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')));
    ok('share payload includes the imported tileset', !!(sharedPayload.tileset && sharedPayload.tileset.src && sharedPayload.tileset.cols === 2));
    closeShare();
    setTool('draw');

    pushUndo('test'); setCell(5, 5, 3); renderAll();
    ok('cell painted', getCell(5, 5) === 3);
    undo(); ok('undo removes cell', getCell(5, 5) === 0);
    redo(); ok('redo restores cell', getCell(5, 5) === 3);
    undo();

    pushUndo('fill-test');
    const before = layers[currentLayer].data.reduce((a,b)=>a+(b>0?1:0),0);
    floodFill(0, 0, 24); renderAll();
    const after = layers[currentLayer].data.reduce((a,b)=>a+(b>0?1:0),0);
    ok('flood fill paints region', after > before);
    undo(); renderAll();

    pushUndo('rect-test'); drawRect2(2, 2, 6, 4, 4); renderAll();
    ok('rect drawn outline', getCell(2, 2) === 4 && getCell(3, 3) === 0);
    undo(); renderAll();

    // Regression (P0): "Generate a Map" used to call a function that never
    // existed and just showed a toast. It must now build a real layer.
    generateMapClick();
    const genBottom = getCell(0, gridH - 1);
    const genPlatform = layers[currentLayer].data.some(v => v === 7);
    const genCoin = layers[currentLayer].data.some(v => v === 12);
    ok('generate map fills a starter level', genBottom === 1 && genPlatform && genCoin, JSON.stringify({ genBottom, genPlatform, genCoin }));
    undo(); renderAll();

    const lc = layers.length;
    addLayer(); dupeLayer();
    ok('layer add + dupe', layers.length === lc + 2);
    const afterAddLayers = layers.length;
    addLayer();
    undo();
    ok('undo removes an added layer', layers.length === afterAddLayers);

    const oldW = gridW; resizeGrid(20, 15);
    ok('resize to 20x15', gridW === 20 && gridH === 15);
    resizeGrid(oldW, 16);
    resizeGrid(24, 12);
    undo();
    ok('undo restores grid size', gridW === oldW && gridH === 16);

    selRect = {x:1, y:1, w:3, h:2};
    const stampsBefore = stamps.length;
    saveStamp(); ok('stamp saved', stamps.length === stampsBefore + 1);
    placeStamp(stamps[stamps.length-1], 10, 10);
    selRect = null;

    setLevelName('TestLevel');
    saveToSlot(0);
    const slots = getSlots();
    ok('save slot roundtrip', slots[0] && slots[0].name === 'TestLevel' && Array.isArray(slots[0].layers));
    ok('save slot keeps the imported tileset', !!(slots[0].tileset && slots[0].tileset.cols === 2));
    const origBkClick = HTMLAnchorElement.prototype.click;
    let bkAnchor = null;
    HTMLAnchorElement.prototype.click = function () { bkAnchor = this; };
    downloadBackup();
    HTMLAnchorElement.prototype.click = origBkClick;
    let bkOk = false;
    if (bkAnchor) {
      const backup = JSON.parse(await (await fetch(bkAnchor.href)).text());
      bkOk = backup.app === 'jvds-world-builder-backup' && Array.isArray(backup.slots) && backup.slots.length >= 1;
    }
    ok('backup downloads slots and autosave', bkOk);
    setCell(7, 7, 3);
    const dirtyShown = /Unsaved/.test(document.getElementById('saveStatus').textContent);
    _ldWriteAutosave();
    const savedShown = /Saved/.test(document.getElementById('saveStatus').textContent);
    ok('autosave status shows unsaved then saved', dirtyShown && savedShown);

    const ld = getLevelData();
    ok('levelData shape', !!(ld.meta && ld.tileDefs && ld.layers && ld.meta.width === gridW));
    const gdText = buildGDScript(buildTileAtlas(), 'test-level');
    ok('GDScript export builds a TileMapLayer and collision', /const LAYERS := \[/.test(gdText) && /TileMapLayer/.test(gdText) && /TileSetAtlasSource/.test(gdText) && /const COLLISION := \[/.test(gdText) && /StaticBody2D/.test(gdText) && /test-level-tiles\.png/.test(gdText));
    const sceneText = buildGodotScene('test-level', buildTileAtlas());
    ok('Godot scene export contains tile nodes and collision', /\[gd_scene/.test(sceneText) && /type="Sprite2D"/.test(sceneText) && /type="StaticBody2D"/.test(sceneText) && /type="AtlasTexture"/.test(sceneText) && /test-level-tiles\.png/.test(sceneText));
    const sceneSubIds = [...sceneText.matchAll(/\[sub_resource [^\]]*id="([^"]+)"/g)].map(m => m[1]);
    const sceneRefs = [...sceneText.matchAll(/SubResource\("([^"]+)"\)/g)].map(m => m[1]);
    ok('Godot scene references only defined subresources', sceneRefs.length > 0 && sceneRefs.every(id => sceneSubIds.includes(id)));
    const bigScene = buildGodotScene('test-level', buildTileAtlas(), 1);
    ok('large Godot scene falls back to the runtime script', /ext_resource type="Script"/.test(bigScene) && !/type="Sprite2D"/.test(bigScene));
    const origGdClick = HTMLAnchorElement.prototype.click;
    let gdAnchor = null;
    HTMLAnchorElement.prototype.click = function () { gdAnchor = this; };
    exportGDScript();
    HTMLAnchorElement.prototype.click = origGdClick;
    let gdZipOk = false;
    if (gdAnchor) {
      const bytes = new Uint8Array(await (await fetch(gdAnchor.href)).arrayBuffer());
      const names = new TextDecoder().decode(bytes);
      gdZipOk = bytes[0] === 0x50 && bytes[1] === 0x4B && /-godot\.zip$/.test(gdAnchor.download) && names.includes('.tscn') && names.includes('-tiles.png');
    }
    ok('Godot export downloads a zip with scene, script and atlas', gdZipOk);
    ok('backup slots are validated', cleanSaveSlot({ gridW: 0, gridH: 2, layers: [] }, 0) === null && cleanSaveSlot({ gridW: 4, gridH: 2, layers: [{ data: [1] }] }, 0).layers[0].data.length === 8);
    ok('canvas has an aria label', document.getElementById('level-canvas').getAttribute('aria-label') === 'Level grid canvas');
    clearTileset();
    ok('clearing a tileset leaves no custom atlas ids', tiledTileIds().every(id => id < 100));

    try { sendToGameMaker(); } catch (e) { out.push('FAIL sendToGameMaker threw: ' + e.message); }
    const gm = JSON.parse(localStorage.getItem('jvds_level_autosave'));
    ok('game maker export 20x15 flat map', gm && gm.gridW === 20 && gm.gridH === 15 && gm.layers.length === 1);

    openAICritic(); runAICritic();
    await new Promise(r => setTimeout(r, 200));
    const doc = document.getElementById('ai-response').textContent;
    ok('Level Doctor sections render', /WHAT.S WORKING/.test(doc) && /ISSUES TO FIX/.test(doc));
    closeAIPanel();

    openPlayMode();
    await new Promise(r => setTimeout(r, 400));
    ok('play mode opens', document.getElementById('play-overlay').classList.contains('show'));
    const padRight = document.getElementById('dpad-right');
    padRight.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    const padPressed = playState.keys.right === true;
    padRight.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    const padReleased = playState.keys.right === false;
    ok('play pad press + release clears movement', padPressed && padReleased);
    if (playState) playState.keys.right = true;
    await new Promise(r => setTimeout(r, 600));
    if (playState) playState.keys.right = false;
    ok('physics stable (no NaN)', playState && isFinite(playState.px) && isFinite(playState.py));
    closePlayMode();

    showHotkeys(); ok('hotkeys overlay', document.getElementById('hotkey-overlay').classList.contains('show'));
    closeHotkeys();

    // A shared ?level= link must survive base64 '+' bytes and render immediately.
    const shareData = getLevelData();
    const shareB64 = btoa(encodeURIComponent(JSON.stringify(shareData)).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode('0x' + p1)));
    const shareUrl = location.origin + location.pathname + '?level=' + encodeURIComponent(shareB64);
    const parsedShare = new URL(shareUrl).searchParams.get('level');
    const shareSyntax = /^[A-Za-z0-9+/=]+$/.test(parsedShare || '');
    const prevSearch = location.search;
    history.replaceState(null, '', location.pathname + '?level=' + encodeURIComponent(shareB64));
    const shareLoaded = checkShareParam();
    const shareRendered = canvas.width > 0 && gridW === shareData.meta.width && layers.length === shareData.layers.length;
    history.replaceState(null, '', location.pathname + prevSearch);
    ok('share link round-trips and renders', shareSyntax && shareLoaded && shareRendered);

    // Tiled import: firstgid offset, multiple layers and collision objects.
    const tmx = '<?xml version="1.0" encoding="UTF-8"?><map version="1.10" tiledversion="1.10.2" orientation="orthogonal" renderorder="right-down" width="3" height="2" tilewidth="24" tileheight="24"><tileset firstgid="1" name="t" tilewidth="24" tileheight="24" tilecount="4" columns="2"><image source="t.png" width="48" height="48"/></tileset><layer name="Ground"><data encoding="csv">5,2,0,1,1,0</data></layer><layer name="Props"><data encoding="csv">0,0,7,0,0,6</data></layer><objectgroup name="Collision"><object name="hazard" x="0" y="24" width="48" height="24"/></objectgroup></map>';
    const preTmxW = gridW, preTmxLayers = layers.length;
    const tmxRes = importTMXText(tmx, 'test.tmx');
    ok('TMX import maps firstgid, layers and collision',
      tmxRes.w === 3 && tmxRes.h === 2 && layers.length === 2 && layers[0].data[0] === 5 && layers[1].data[2] === 7 &&
      effectiveCollisionAt(0, 1) === 2 && effectiveCollisionAt(1, 1) === 2);
    undo();
    ok('undo restores the level after TMX import', gridW === preTmxW && layers.length === preTmxLayers);

    // Reachability heuristic: a huge unbridged gap is flagged, a bridge passes.
    gridW = 20; gridH = 10; collisionData = new Int8Array(gridW * gridH);
    layers.forEach(l => { l.data = new Array(gridW * gridH).fill(0); });
    for (let x = 0; x < gridW; x++) layers[0].data[(gridH - 1) * gridW + x] = 1;
    layers[1].data[8 * gridW + 1] = 21;
    layers[1].data[8 * gridW + 18] = 22;
    for (let x = 5; x <= 12; x++) layers[0].data[(gridH - 1) * gridW + x] = 0;
    const unreachable = checkGoalReach({ x: 1, y: 8 }, { x: 18, y: 8 });
    for (let x = 5; x <= 12; x++) layers[0].data[(gridH - 1) * gridW + x] = 1;
    const reachable = checkGoalReach({ x: 1, y: 8 }, { x: 18, y: 8 });
    ok('reachability flags a huge gap and passes a bridge', unreachable === false && reachable === true);

    return out;
  });

  await page.setViewport({ width: 390, height: 780 });
  await new Promise(r => setTimeout(r, 200));
  await page.evaluate(() => document.getElementById('navToggle').click());
  const navOpened = await page.evaluate(() => {
    const nav = document.getElementById('mainNav');
    const btn = document.getElementById('navToggle');
    return nav.classList.contains('open') && btn.getAttribute('aria-expanded') === 'true';
  });
  await page.evaluate(() => document.getElementById('navToggle').click());
  const navClosed = await page.evaluate(() => {
    const nav = document.getElementById('mainNav');
    const btn = document.getElementById('navToggle');
    return !nav.classList.contains('open') && btn.getAttribute('aria-expanded') === 'false';
  });
  const mobile = await page.evaluate(() => ({
    bottom: getComputedStyle(document.getElementById('bottom-bar')).display,
    collision: document.querySelectorAll('#bb0 [data-collision-mode]').length,
    tileSize: document.querySelectorAll('.tileset-size').length,
    theme: document.querySelectorAll('.theme-select').length,
    backup: !!document.querySelector('#bb3 [data-on="downloadBackup"]'),
    share: !!document.querySelector('#bb3 [data-on="openShare"]'),
    props: !!document.querySelector('#bb2 [data-on="openMobileProps"]')
  }));
  console.log('mobile:', JSON.stringify(mobile));
  const mobileOk = mobile.bottom !== 'none' && mobile.collision >= 3 && mobile.tileSize >= 1 && mobile.theme >= 1 && mobile.backup && mobile.share && mobile.props;

  // Save and restore a real project, not just generation. Write the same
  // autosave payload the app writes, reload, accept the restore prompt, and
  // confirm the name and a painted tile survived the reload.
  await page.evaluate(() => {
    setLevelName('Restore Lab');
    currentLayer = 1;
    pushUndo('restore-test');
    setCell(4, 4, 7);
    renderAll();
    localStorage.setItem('jvds_level_autosave', JSON.stringify({
      name: getLevelName(), gridW, gridH, themeId: currentTheme.id,
      layers: layers.map(l => ({ name: l.name, visible: l.visible, locked: l.locked, data: Array.from(l.data) })),
      enemyPaths, tileProps, ts: Date.now()
    }));
  });
  await page.reload({ waitUntil: 'networkidle2', timeout: 60000 });
  await page.waitForFunction(() => typeof layers !== 'undefined' && layers.length > 0, { timeout: 30000 }).catch(() => {});
  await new Promise(r => setTimeout(r, 500));
  const promptShown = await page.evaluate(() => {
    const shown = document.getElementById('modal-overlay').classList.contains('show');
    document.getElementById('modal-confirm-btn').click();
    return shown;
  });
  await new Promise(r => setTimeout(r, 300));
  const restored = await page.evaluate(() => ({
    name: getLevelName(),
    tile: getCell(4, 4),
    w: gridW,
    h: gridH
  }));
  const restorePass = promptShown && restored.name === 'Restore Lab' && restored.tile === 7;
  console.log('restore:', JSON.stringify({ promptShown, ...restored }));

  console.log('checks:', JSON.stringify(checks));
  results.forEach(l => console.log(l));

  // A3064: one-file playable level export, opened offline at 390 and 1440.
  let playablePass = false;
  try {
    const playable = await page.evaluate(async () => {
      const orig = HTMLAnchorElement.prototype.click;
      let anchor = null;
      HTMLAnchorElement.prototype.click = function () { anchor = this; };
      exportPlayableHTML();
      HTMLAnchorElement.prototype.click = orig;
      if (!anchor) return { ok: false };
      const res = await fetch(anchor.href);
      return { ok: true, name: anchor.download, text: await res.text() };
    });
    const playPage = await browser.newPage();
    const playErrors = [];
    playPage.on('pageerror', e => playErrors.push(e.message));
    let allOk = playable.ok && /-playable\.html$/.test(playable.name || '') && !/(?:src|href)\s*=\s*"(?:https?:|\/)/i.test(playable.text || '');
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      await playPage.setViewport({ width, height, isMobile: width === 390, hasTouch: width === 390 });
      await playPage.setContent(playable.text, { waitUntil: 'domcontentloaded' });
      await new Promise(r => setTimeout(r, 350));
      const state = await playPage.evaluate(async () => {
        const before = player.x;
        set('right', true);
        await new Promise(r => setTimeout(r, 150));
        const vx = player.vx;
        set('right', false);
        player.onGround = true;
        player.vy = 0;
        set('jump', true);
        const jumped = player.vy < 0;
        const btn = document.querySelector('#pad [data-k="right"]');
        btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        const touch = keys.right === true;
        btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        return {
          overflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
          canvas: !!document.getElementById('game'),
          pad: document.querySelectorAll('#pad button').length,
          moves: vx > 0,
          jumped,
          touch,
          finite: isFinite(player.x) && isFinite(player.y),
          before
        };
      });
      console.log('playable @' + width + ':', JSON.stringify(state));
      const ok = state.overflow && state.canvas && state.pad === 3 && state.moves && state.jumped && state.touch && state.finite;
      if (!ok) allOk = false;
    }
    playablePass = allOk && playErrors.length === 0;
    if (!playablePass) console.log('PLAYABLE FAIL', playErrors.join(' | '));
    await playPage.close();
  } catch (e) {
    console.log('PLAYABLE FAIL', e.message);
  }
  console.log('hamburger opens:', navOpened, '| closes:', navClosed);
  if (errors.length) {
    console.log('ERRORS (' + errors.length + '):');
    errors.slice(0, 8).forEach(e => console.log('  ' + e));
  } else {
    console.log('NO RUNTIME ERRORS over HTTP');
  }
  const fails = results.filter(l => l.startsWith('FAIL')).length;
  const pass = fails === 0 && checks.manifestIsDedicated && checks.levelNameFieldPresent &&
               checks.canvasReady && navOpened && navClosed && restorePass && playablePass && mobileOk && errors.length === 0;
  console.log(pass ? 'HTTP RUNTIME CHECKS PASSED' : 'FAILURES PRESENT');
  await browser.close();
  server.close();
  process.exit(pass ? 0 : 1);
})().catch(e => { console.error('Harness error:', e); process.exit(1); });
