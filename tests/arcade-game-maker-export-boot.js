#!/usr/bin/env node
/*
 * tests/arcade-game-maker-export-boot.js , A1541
 * Proves the ⬇ exported single-file game is self-contained: build it from the
 * maker, then open it as its OWN page with every remote request blocked and
 * check it boots (canvas + Phaser scene) with no CSP console errors and no
 * leftover inline handlers or relative asset links.
 * Run: node tests/arcade-game-maker-export-boot.js
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const PORT = process.env.AGM_BOOT_PORT ? Number(process.env.AGM_BOOT_PORT) : 0;
let BASE = '';
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.woff2':'font/woff2', '.min.js':'text/javascript' };

let failures = 0;
function check(name, ok, detail){ console.log((ok?'PASS ':'FAIL ')+name+(detail?' , '+detail:'')); if(!ok) failures++; }

(async()=>{
  let exportHtml = '';
  const server = http.createServer((req,res)=>{
    const clean = decodeURIComponent(req.url.split('?')[0]);
    if (clean === '/__export.html') {
      res.writeHead(200, {'Content-Type':'text/html;charset=utf-8'});
      res.end(exportHtml);
      return;
    }
    let p = clean;
    if(p.endsWith('/')) p+='index.html';
    fs.readFile(path.join(ROOT,p),(err,buf)=>{
      if(err){ res.writeHead(404); res.end(); return; }
      res.writeHead(200,{'Content-Type':MIME[path.extname(p).toLowerCase()]||'application/octet-stream'});
      res.end(buf);
    });
  });
  await new Promise(r => server.listen(PORT, r));
  BASE = `http://localhost:${server.address().port}/`;

  const browser = await puppeteer.launch({headless:'new', args:['--no-sandbox']});

  // 1. Build the export from the maker.
  const maker = await browser.newPage();
  await maker.setViewport({width:1280,height:900});
  await maker.goto(BASE+'tools/arcade-game-maker.html', {waitUntil:'domcontentloaded'});
  await maker.waitForSelector('#runGameBtn', {timeout:15000});
  // The classic runtime is one large inline script; wait until it has defined
  // the export builder rather than assuming a fixed delay (A2140).
  await maker.waitForFunction(() => typeof window._buildExportHtml === 'function', {timeout:15000});
  await new Promise(r=>setTimeout(r,400));
  const built = await maker.evaluate(async ()=>{
    _engineData = { title:'Export Boot Test', genre:'SHOOTER', speed:200, gravity:600, jump:450, map:null };
    const first = await _buildExportHtml();
    // A2185: the largest realistic project is a fully animated player AND enemy
    // (8 frames each, one sheet each). Measure that, so the ceiling cannot creep.
    const makeSheet = (frames, size) => {
      const c = document.createElement('canvas');
      c.width = size * frames; c.height = size;
      const x = c.getContext('2d');
      for (let f = 0; f < frames; f++) {
        x.fillStyle = 'hsl(' + Math.round(f * 360 / frames) + ',70%,55%)';
        x.fillRect(f * size + 2, 2, size - 4, size - 4);
        x.fillStyle = 'rgba(255,255,255,.8)';
        x.fillRect(f * size + size / 2 - 2, size / 2 - 2, 4, 4);
      }
      return c.toDataURL('image/png');
    };
    customSpriteDataUrl = makeSheet(8, 64);
    customSpriteFrameCount = 8;
    customSpriteFrameW = 64;
    customEnemyDataUrl = makeSheet(8, 64);
    customEnemyFrameCount = 8;
    customEnemyFrameW = 64;
    const animated = await _buildExportHtml();
    return { first: first ? first.html : '', animated: animated ? animated.html : '' };
  });
  exportHtml = built.first;
  const animatedExport = built.animated;
  await maker.close();
  check('export builder produced HTML', exportHtml.length > 1000, 'len=' + exportHtml.length);

  // A2163: the player payload is gzipped + base64 (Phaser and the engine script)
  // and inflated into Blob scripts at boot. The export should now be about half
  // its old size, with the raw engine no longer present in the HTML.
  const SOFT_CEILING = 1_400_000;
  const HARD_CEILING = 1_500_000;
  const kb = n => Math.round(n / 1024) + 'KB';
  const scripts = [...exportHtml.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map(m => ({ len: m[1].length, text: m[1] }));
  const payload = exportHtml.match(/var P="([^"]+)",E="([^"]+)"/);
  const phaserB64 = payload ? payload[1].length : 0;
  const engineB64 = payload ? payload[2].length : 0;
  const cssBytes = [...exportHtml.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)]
    .reduce((n, m) => n + m[1].length, 0);
  const scriptBytes = scripts.reduce((n, s) => n + s.len, 0);
  const markupBytes = Math.max(0, exportHtml.length - scriptBytes - cssBytes);
  console.log('  [info] export breakdown: total ' + kb(exportHtml.length) +
    ', Phaser gzip-base64 ' + kb(phaserB64) +
    ', engine gzip-base64 ' + kb(engineB64) +
    ', CSS ' + kb(cssBytes) + ', markup ' + kb(markupBytes));

  check('export uses the compressed player payload', !!payload &&
    /DecompressionStream\('gzip'\)/.test(exportHtml) && phaserB64 > 100000 && engineB64 > 100000,
    phaserB64 + ' / ' + engineB64);
  check('raw engine script is not shipped in the export', !/function makeBaseScene/.test(exportHtml));
  check('export is under the 1.5 MB player ceiling', exportHtml.length < HARD_CEILING,
    kb(exportHtml.length) + ' / ' + kb(HARD_CEILING));
  if (exportHtml.length >= SOFT_CEILING) {
    console.log('  [warn] export is ' + kb(exportHtml.length) + ', close to the 1.5 MB ceiling.');
  }
  check('fully animated player plus enemy export produced HTML', animatedExport.length > 1000,
    'len=' + animatedExport.length);
  check('fully animated player plus enemy export is under the 1.5 MB ceiling',
    animatedExport.length < HARD_CEILING,
    kb(animatedExport.length) + ' / ' + kb(HARD_CEILING));
  check('fully animated player plus enemy export keeps headroom',
    animatedExport.length < SOFT_CEILING,
    kb(animatedExport.length) + ' / ' + kb(SOFT_CEILING));

  // Static checks on the packed file.
  check('export keeps no relative local script src', !/<script[^>]*\bsrc=["'](?:\.\.?\/|\/(?!\/))/i.test(exportHtml));

  // 2. Open the packed game as its own page with all remote hosts blocked.
  const game = await browser.newPage();
  const cspErrors = [], jsErrors = [], remote = [];
  await game.setRequestInterception(true);
  game.on('request', r=>{
    const u = r.url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:') || u === 'about:blank') { r.continue(); return; }
    remote.push(u); r.abort();
  });
  game.on('pageerror', e=> jsErrors.push(e.message));
  game.on('console', m=>{
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Content Security Policy|Refused to (execute|load|apply)/i.test(t)) { cspErrors.push(t); return; }
    if (/ERR_|Failed to load resource|Aborted|net::/.test(t)) return;
    jsErrors.push(t);
  });
  await game.setViewport({width:1280,height:900});
  await game.goto(BASE+'__export.html', {waitUntil:'domcontentloaded'});
  await new Promise(r=>setTimeout(r,900));
  await game.evaluate(()=>{ const el=document.getElementById('introOverlay'); if(el && el.classList.contains('show')){ if(typeof closeIntro==='function') closeIntro(); else el.classList.remove('show'); } });
  await new Promise(r=>setTimeout(r,1600));

  const r = await game.evaluate(()=>{
    const gm = window._phaserGame;
    const scenes = (gm && gm.scene && gm.scene.scenes) ? gm.scene.scenes : [];
    const tex = (k)=>{ try { return !!(gm && gm.textures.exists(k)); } catch(e){ return false; } };
    const errOv = document.getElementById('gameErrorOverlay');
    return {
      exportMode: window.__exportMode === true,
      canvas: !!document.querySelector('#game-container canvas'),
      sceneCount: scenes.length,
      player: tex('player'),
      errShown: !!(errOv && errOv.style.display !== 'none' && getComputedStyle(errOv).display !== 'none'),
      handlers: document.querySelectorAll('[onclick],[oninput],[onchange],[onerror],[onload],[onsubmit],[onkeydown],[onfocus]').length,
      stylesheets: document.querySelectorAll('link[rel="stylesheet"]').length,
      chrome: document.querySelectorAll('#cookie-banner,#jvds-feedback-widget,#emberGuideOverlay,#jvds-keepsake-strip,[data-ember-floating]').length,
      studioPanels: document.querySelectorAll('.studio-panel,#tab-build,#tab-code').length,
      tabButtons: document.querySelectorAll('.tab-btn').length,
      minimalForm: !!document.getElementById('studioPanel') && document.getElementById('studioPanel').style.display === 'none'
    };
  });

  check('exported page sets __exportMode', r.exportMode === true);
  check('exported game boots a canvas with no network', r.canvas === true);
  check('exported game created a Phaser scene', r.sceneCount > 0, 'scenes=' + r.sceneCount);
  check('exported game drew the player texture', r.player === true);
  check('exported game shows no asset-error overlay', r.errShown === false);
  check('exported DOM has no inline event handlers', r.handlers === 0, 'found ' + r.handlers);
  check('exported DOM has no stylesheet links (all inlined)', r.stylesheets === 0, 'found ' + r.stylesheets);
  check('exported DOM has no leftover site chrome', r.chrome === 0, 'found ' + r.chrome);
  check('exported DOM has no studio panel or editor tabs', r.studioPanels === 0 && r.tabButtons === 0,
    'panels=' + r.studioPanels + ' tabs=' + r.tabButtons);
  check('exported runtime keeps a hidden minimal form', r.minimalForm === true);
  check('no CSP console errors in the exported game', cspErrors.length === 0, cspErrors.slice(0,2).join(' | '));
  check('no uncaught JS errors in the exported game', jsErrors.length === 0, jsErrors.slice(0,2).join(' | '));
  check('no remote request attempted (fully offline)', remote.length === 0, remote.slice(0,3).join(' | '));

  // 3. The real keepsake: open the packed file from disk over file:// with no
  // server (a learner double-clicks the download). The HTTP boot above hides
  // broken relative asset/module paths, so this is the promise that matters.
  const filePage = await browser.newPage();
  const fileErrs = [];
  filePage.on('pageerror', e => fileErrs.push(e.message));
  filePage.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource|ERR_FILE|net::/i.test(t)) return;
    fileErrs.push(t);
  });
  await filePage.setRequestInterception(true);
  filePage.on('request', req => {
    const u = req.url();
    if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) req.continue(); else req.abort();
  });
  const tmpFile = path.join(os.tmpdir(), 'opencode', 'agm-export-boot-' + process.pid + '.html');
  fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
  fs.writeFileSync(tmpFile, exportHtml, 'utf8');
  await filePage.setViewport({width:1280,height:900});
  await filePage.goto('file:///' + tmpFile.replace(/\\/g, '/'), {waitUntil:'domcontentloaded'});
  await new Promise(r=>setTimeout(r,900));
  await filePage.evaluate(()=>{ const el=document.getElementById('introOverlay'); if(el && el.classList.contains('show')){ if(typeof closeIntro==='function') closeIntro(); else el.classList.remove('show'); } });
  await new Promise(r=>setTimeout(r,2500));
  const f = await filePage.evaluate(()=>{
    const gm = window._phaserGame;
    const scenes = (gm && gm.scene && gm.scene.scenes) ? gm.scene.scenes : [];
    const tex = (k)=>{ try { return !!(gm && gm.textures.exists(k)); } catch(e){ return false; } };
    return { canvas: !!document.querySelector('#game-container canvas'), scenes: scenes.length,
      active: !!(gm && gm.scene && gm.scene.getScenes(true).length), player: tex('player') };
  });
  check('file:// export boots a canvas (double-click)', f.canvas === true, JSON.stringify(f));
  check('file:// export creates a live scene', f.active === true && f.scenes > 0, 'scenes=' + f.scenes);
  check('file:// export has the player texture', f.player === true);
  check('file:// export has no console/page errors', fileErrs.length === 0, fileErrs.slice(0,2).join(' | '));
  try { fs.unlinkSync(tmpFile); } catch(e) {}

  await browser.close();
  server.close();
  if(failures){ console.log('\n'+failures+' FAILURE(S)'); process.exit(1); }
  console.log('\nALL ARCADE GAME MAKER EXPORT-BOOT CHECKS PASSED');
})().catch(e=>{ console.error(e); process.exit(1); });
