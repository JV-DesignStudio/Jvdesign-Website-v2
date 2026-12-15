#!/usr/bin/env node
/*
 * tests/arcade-game-maker-smoke.js , headless smoke for the Arcade Game Maker.
 * Verifies core genres can compile, boot Phaser without JS errors, and
 * that critical patches (haptics, storage quota, sprite validation, daily streak)
 * are present. Run: node tests/arcade-game-maker-smoke.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const PORT = process.env.AGM_PORT ? Number(process.env.AGM_PORT) : 0;
let BASE = '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

const results = [];
function record(name, ok, detail){ results.push({name,ok,detail}); console.log((ok?'  ✓ ':'  ✗ ')+name+(detail?' , '+detail:'')); }

(async()=>{
  const server = http.createServer((req,res)=>{
    let p = decodeURIComponent(req.url.split('?')[0]);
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
  const page = await browser.newPage();
  const jsErrors=[];
  page.on('pageerror', e=> jsErrors.push(e.message));
  page.on('console', m=>{
    if(m.type() !== 'error') return;
    const text = m.text();
    if(text.includes('ERR_NETWORK_ACCESS_DENIED')) return;
    jsErrors.push(text);
  });

  console.log('\n▸ arcade game maker loads clean');
  await page.setViewport({width:1280,height:900});
  await page.goto(BASE+'tools/arcade-game-maker.html', {waitUntil:'domcontentloaded'});
  await page.waitForSelector('#runGameBtn', {timeout:15000});
  record('maker loads with Run button', true);
  record('no uncaught JS on load', jsErrors.length===0, jsErrors.slice(0,2).join(' | '));

  // A1541: the page's inline runtime must run under a strict CSP (hashes, no
  // 'unsafe-inline') and all UI must be wired through delegated handlers.
  const csp = await page.evaluate(async ()=>{
    const meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    const content = meta ? meta.content : '';
    const ss = (content.match(/script-src\s[^;]*/) || [''])[0];
    // Count handler attributes in the page SOURCE (DOMParser does not execute
    // scripts, so runtime site-chrome is excluded, matching report-inline.js).
    let handlers = -1;
    try {
      const html = await (await fetch('/tools/arcade-game-maker.html', { cache: 'no-store' })).text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      handlers = doc.querySelectorAll('[onclick],[oninput],[onchange],[onerror],[onload],[onsubmit]').length;
    } catch (e) {}
    return {
      hasMeta: !!meta,
      scriptSrc: ss,
      inlineRuns: typeof window.compileAndBootEngine === 'function' && typeof window._buildExportHtml === 'function',
      handlers
    };
  });
  record('CSP script-src has no unsafe-inline', csp.hasMeta && !/'unsafe-inline'/.test(csp.scriptSrc), csp.scriptSrc.trim().slice(0, 48));
  record('CSP carries inline-script hashes', /'sha256-/.test(csp.scriptSrc));
  record('inline runtime runs under that CSP', csp.inlineRuns === true);
  record('no inline event handler attributes in source', csp.handlers === 0, 'found ' + csp.handlers);

  // A2708: top-level learner code must be dry-run in a Worker with a hard timeout.
  console.log('\n▸ user code sandbox');
  const sandbox = await page.evaluate(async ()=>{
    const t0 = Date.now();
    const res = await _validateUserCodeInWorker('while(true){}', 400);
    const validateMs = Date.now() - t0;
    const compiled = await _compileUserCode('while(true){}');
    return { res, validateMs, compiled, status: ((document.getElementById('codeStatus')||{}).textContent)||'' };
  });
  record('infinite loop rejected by worker', sandbox.res && sandbox.res.ok===false, JSON.stringify(sandbox.res));
  record('worker terminated within timeout', sandbox.validateMs < 1500, sandbox.validateMs+'ms');
  record('main thread compile returns false', sandbox.compiled === false);
  record('inline error shown', /Timed out|infinite loop|while/i.test(sandbox.status), sandbox.status.slice(0,80));
  await page.evaluate(()=>{ _userCodeFns=null; _userCode=''; const ed=document.getElementById('customCodeEditor'); if(ed) ed.value=''; _setCodeStatus(''); });

  // Check critical patches are present
  const hasHaptics = await page.evaluate(()=> typeof _triggerHaptic==='function' && /hapticIntensity/.test(_triggerHaptic.toString()));
  record('haptics intensity wrapper exists', hasHaptics);
  const hasQuota = await page.evaluate(()=> typeof _handleAutosaveQuotaError==='function');
  record('storage quota handler exists', hasQuota);
  const hasStreak = await page.evaluate(()=> typeof _getDailyStreak==='function' && typeof _showStreakHistory==='function');
  record('daily streak history exists', hasStreak);
  const drVal = await page.evaluate(async ()=>{
    try {
      const srcs = Array.from(document.scripts).filter(s => s.src && s.src.includes('arcade-game-maker-runtime'));
      for (const s of srcs) {
        const r = await fetch(s.src);
        if (r.ok && (await r.text()).includes('const DR = 12')) return true;
      }
      return document.documentElement.innerHTML.includes('const DR = 12');
    } catch(e) { return false; }
  });
  record('joystick deadzone tuned to 12', drVal);

  // Test 3 genres boot (SHOOTER, PLATFORMER, SNAKE) , compile+boot must not throw
  for(const genre of ['SHOOTER','PLATFORMER','SNAKE']){
    console.log(`\n▸ boot ${genre}`);
    jsErrors.length=0;
    await page.evaluate((g)=>{
      document.getElementById('genreMode').value=g;
      if(typeof onGenreChange==='function') onGenreChange();
    }, genre);
    await new Promise(r=>setTimeout(r,300));
    await page.evaluate(()=>{ if(typeof compileAndBootEngine==='function') compileAndBootEngine(); });
    await new Promise(r=>setTimeout(r,800));
    // Dismiss intro to actually launch Phaser
    await page.evaluate(()=>{ const el=document.getElementById('introOverlay'); if(el && el.classList.contains('show')){ if(typeof closeIntro==='function') closeIntro(); else el.classList.remove('show'); } });
    await new Promise(r=>setTimeout(r,1400));
    const hasCanvas = await page.evaluate(()=> !!document.querySelector('#game-container canvas'));
    record(`${genre} boots canvas`, hasCanvas);
    record(`${genre} no JS errors`, jsErrors.length===0, jsErrors.slice(0,1).join(' | '));
    // Reset for next genre , wait >700ms debounce window
    await page.evaluate(()=>{ try{ if(window.currentPhaserGame) window.currentPhaserGame.destroy(true); }catch(e){} try{ document.getElementById('game-container').innerHTML=''; }catch(e){} });
    await new Promise(r=>setTimeout(r,900));
  }

  // Sprite validator , uploading a fake large file should toast and reject
  console.log('\n▸ sprite validator');
  const hasValidator = await page.evaluate(()=> typeof _applySpriteDataUrl==='function' && /kb/.test(_applySpriteDataUrl.toString()));
  record('sprite validator with KB feedback', hasValidator);

  await browser.close();
  server.close();
  const failed=results.filter(r=>!r.ok);
  console.log('\n────────────────────────────────────');
  console.log(`${results.length-failed.length}/${results.length} checks passed`);
  if(failed.length){ failed.forEach(f=> console.log('  FAILED: '+f.name)); process.exit(1); }
  console.log('✓ arcade-game-maker smoke: all checks passed');
})().catch(e=>{ console.error('smoke runner crashed:', e); process.exit(1); });
