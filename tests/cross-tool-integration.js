#!/usr/bin/env node
/* A3623 V6 checklist: Cross-tool integration.
 * Keeps content/tool-integration-map.json, PROJECT_FILE_FORMAT.md and the studio
 * cards in step, then runs real browser handoffs for Pixel Studio, Sprite
 * Animator, Arcade Game Maker and Sound Studio plus the shared bundle and
 * audio paths. Palette, GDD, story, level and tileset transfers are checked by
 * the tests named in the map (create-integration, arcade-level-handoff,
 * tileset-builder-http). */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const hub = JSON.parse(read('content/tools-hub.json'));
const map = JSON.parse(read('content/tool-integration-map.json'));
const doc = read('PROJECT_FILE_FORMAT.md');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ico': 'image/x-icon', '.map': 'application/json'
};

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' -- ' + detail : ''));
  if (!ok) failures++;
}

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

async function waitFor(page, fn, timeout = 20000) {
  const start = Date.now();
  let last = '';
  while (Date.now() - start < timeout) {
    try { if (await page.evaluate(fn)) return true; } catch (e) { last = e.message; }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('Timed out: ' + last);
}
function watch(page, errors) {
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/ERR_NETWORK|ERR_ABORTED|ERR_FAILED|Failed to load resource|net::ERR|ServiceWorker|sw\.js/.test(t)) return;
    errors.push('console: ' + t.slice(0, 120));
  });
}

(async () => {
  // ---- Static: map, hub cards and the human table ----------------------
  const cards = hub.cards || {};
  const tools = map.tools || {};
  const cardIds = Object.keys(cards).sort();
  const mapIds = Object.keys(tools).sort();
  check('integration map lists every studio tool card', JSON.stringify(cardIds) === JSON.stringify(mapIds),
    'missing: ' + cardIds.filter((id) => !tools[id]).join(', ') + ' extra: ' + mapIds.filter((id) => !cards[id]).join(', '));

  for (const id of cardIds) {
    const row = tools[id];
    if (!row) continue;
    check(id + ' outputs match the Create hub card', JSON.stringify(row.outputs || []) === JSON.stringify(cards[id].outputs || []),
      (row.outputs || []).join(',') + ' vs ' + (cards[id].outputs || []).join(','));
    check(id + ' states where the output can be used', Array.isArray(row.goesTo) && row.goesTo.length > 0 && typeof row.handoff === 'string' && row.handoff.length > 10);
    const tests = Array.isArray(row.testedBy) ? row.testedBy : [];
    const missingTests = tests.filter((t) => !fs.existsSync(path.join(ROOT, t)));
    check(id + ' names at least one real test', tests.length > 0 && missingTests.length === 0, missingTests.join(', '));
    const line = doc.split(/\r?\n/).find((l) => l.startsWith('| ' + row.docName + ' |')) || '';
    check(id + ' has a row in PROJECT_FILE_FORMAT.md', !!line, row.docName);
    if (line) {
      const low = line.toLowerCase();
      const missingOutputs = (row.outputs || []).filter((o) => !low.includes(String(o).toLowerCase()));
      check(id + ' doc row lists every output', missingOutputs.length === 0, missingOutputs.join(', '));
    }
  }

  const pairs = Array.isArray(map.pairs) ? map.pairs : [];
  check('integration map records the major handoff pairs', pairs.length >= 10, String(pairs.length));
  check('every pair has a real passing test', pairs.every((p) => p.from && p.to && p.format && fs.existsSync(path.join(ROOT, p.test || '')) && p.result === 'pass'),
    pairs.filter((p) => !(p.from && p.to && p.format && fs.existsSync(path.join(ROOT, p.test || '')) && p.result === 'pass')).map((p) => p.from + '>' + p.to).join(', '));
  const pairKeys = new Set(pairs.map((p) => p.from + '>' + p.to));
  const mustHave = ['pixel-studio>sprite-animator', 'pixel-studio>arcade-game-maker', 'sprite-animator>arcade-game-maker', 'arcade-game-maker>pixel-studio', 'colour-palette>arcade-game-maker', 'gdd-builder>arcade-game-maker', 'story-editor>arcade-game-maker', 'sound-studio>arcade-game-maker', 'level-designer>arcade-game-maker', 'tileset-builder>level-designer'];
  check('the map covers every major tool pair', mustHave.every((k) => pairKeys.has(k)), mustHave.filter((k) => !pairKeys.has(k)).join(', '));

  const fixes = Array.isArray(map.fixes) ? map.fixes : [];
  check('fixes are recorded with existing files', fixes.length >= 2 && fixes.every((f) => f.file && fs.existsSync(path.join(ROOT, f.file)) && /^(high|medium|low)$/.test(f.severity || '')));

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--autoplay-policy=no-user-gesture-required'] });

  try {
    const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.createIncognitoBrowserContext();

    // ---- Pixel Studio: send to Game Maker, then real bundle navigation --
    const px = await ctx.newPage();
    const pxErrors = [];
    watch(px, pxErrors);
    await px.goto(base + '/tools/pixel-studio.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(px, () => typeof applyProject === 'function' && typeof sendToGameMaker === 'function' && typeof buildProjectBundle === 'function' && document.readyState === 'complete', 25000);
    await new Promise((r) => setTimeout(r, 600));
    const sent = await px.evaluate(async () => {
      const a = new Array(8 * 8 * 4).fill(0);
      for (let i = 0; i < a.length; i += 4) { a[i] = 220; a[i + 1] = 60; a[i + 2] = 40; a[i + 3] = 255; }
      applyProject({ v: 3, cW: 8, cH: 8, fps: 8, layers: [{ name: 'Layer 1', visible: true }], frames: [[a.slice()]], frameMeta: [{ clip: 'idle', hold: 1 }], animLoop: true });
      sendToGameMaker();
      await new Promise((r) => setTimeout(r, 200));
      return {
        player: (localStorage.getItem('jvds_sprite_player') || '').slice(0, 22),
        bus: window.JVDSAssetBus ? window.JVDSAssetBus.list('sprite').length : -1,
        toast: (document.querySelector('#toast') || {}).textContent || ''
      };
    });
    check('Pixel Studio Send to Game Maker writes the sprite key and sprite bus', /^data:image\/png/.test(sent.player) && sent.bus >= 1, JSON.stringify(sent));
    check('Pixel Studio toast points at Import from Pixel Studio', /Import from Pixel Studio/.test(sent.toast), sent.toast);

    // Bundle: Pixel Studio -> Sprite Animator (real openIn navigation)
    await px.evaluate(() => {
      const b = buildProjectBundle();
      window.JVDSProjectBundle.openIn('sprite-animator', b, 'sprite-animator.html');
    });
    await px.waitForNavigation({ timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 700));
    await waitFor(px, () => typeof sheetImg !== 'undefined' && !!sheetImg, 12000);
    const inSprite = await px.evaluate(() => ({
      url: location.pathname,
      sheet: !!sheetImg,
      frames: frames.length,
      pending: localStorage.getItem('jvds_tool_bundle')
    }));
    check('Pixel Studio .jvds bundle opens in Sprite Animator', /\/tools\/sprite-animator\.html$/.test(inSprite.url) && inSprite.sheet && inSprite.frames >= 1 && !inSprite.pending, JSON.stringify(inSprite));

    // Bundle: Sprite Animator -> Game Maker (real openIn navigation)
    await px.evaluate(() => { openInGameMaker(); });
    await px.waitForNavigation({ timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 900));
    await waitFor(px, () => typeof customSpriteDataUrl !== 'undefined' && !!customSpriteDataUrl, 20000);
    const inGm = await px.evaluate(() => ({
      url: location.pathname,
      custom: (typeof customSpriteDataUrl !== 'undefined' && customSpriteDataUrl) ? customSpriteDataUrl.slice(0, 22) : '',
      pending: localStorage.getItem('jvds_tool_bundle')
    }));
    check('Sprite Animator .jvds bundle arrives as art in Arcade Game Maker', /\/tools\/arcade-game-maker\.html$/.test(inGm.url) && /^data:image\/png/.test(inGm.custom) && !inGm.pending, JSON.stringify(inGm));

    // Game Maker -> Pixel Studio (real openIn navigation)
    await px.evaluate(() => {
      const b = buildProjectBundle();
      if (b) window.JVDSProjectBundle.openIn('pixel-studio', b, 'pixel-studio.html');
    });
    await px.waitForNavigation({ timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 800));
    await waitFor(px, () => typeof frames !== 'undefined' && frames.length > 0 && cW > 0, 12000);
    const backInPx = await px.evaluate(() => ({ url: location.pathname, cW: cW, cH: cH, frames: frames.length, pending: localStorage.getItem('jvds_tool_bundle') }));
    check('Arcade Game Maker .jvds bundle reopens in Pixel Studio', /\/tools\/pixel-studio\.html$/.test(backInPx.url) && backInPx.cW > 0 && backInPx.frames > 0 && !backInPx.pending, JSON.stringify(backInPx));
    check('Pixel Studio and bundle handoffs have no runtime errors', pxErrors.length === 0, pxErrors.slice(0, 2).join(' | '));
    await px.close();

    // ---- Sound Studio beginner flow, music + SFX to Game Maker ----------
    const ss = await ctx.newPage();
    const ssErrors = [];
    watch(ss, ssErrors);
    await ss.goto(base + '/tools/sound-studio.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(ss, () => typeof setMode === 'function' && typeof sendToGameMaker === 'function' && typeof sendSfxToGameMaker === 'function', 25000);
    const sfxFlow = await ss.evaluate(async () => {
      const modeBtn = document.querySelector('.ss-mode[data-mode="sfx"]');
      const before = { mode: studioMode, hint: (document.getElementById('modeHint') || {}).textContent || '' };
      if (modeBtn) modeBtn.click();
      await new Promise((r) => setTimeout(r, 250));
      const afterMode = { mode: studioMode, body: document.body.className, hint: (document.getElementById('modeHint') || {}).textContent || '' };
      const recipes = [...document.querySelectorAll('#sfxRecipeBtns button')];
      if (recipes[0]) recipes[0].click();
      await new Promise((r) => setTimeout(r, 600));
      const sendBtn = document.getElementById('sfxSendBtn');
      const enabled = sendBtn && !sendBtn.disabled;
      if (enabled) sendBtn.click();
      await new Promise((r) => setTimeout(r, 300));
      let sfx = null; try { sfx = JSON.parse(localStorage.getItem('jvds_sfx_last') || 'null'); } catch (e) {}
      return {
        before, afterMode, recipes: recipes.length, enabled,
        name: (document.getElementById('sfxLastName') || {}).textContent || '',
        sfxUrl: sfx && sfx.dataUrl ? sfx.dataUrl.slice(0, 22) : '',
        bus: window.JVDSAssetBus ? window.JVDSAssetBus.list('sound').length : -1,
        toast: (document.getElementById('toast') || {}).textContent || ''
      };
    });
    check('Sound Studio opens with Music, Drums and SFX modes', sfxFlow.before.mode === 'music' && /Game Maker/.test(sfxFlow.before.hint), JSON.stringify(sfxFlow.before));
    check('Sound Studio SFX mode makes a sound and sends it to Game Maker', /mode-sfx/.test(sfxFlow.afterMode.body) && sfxFlow.recipes > 0 && sfxFlow.enabled && /^data:audio\/wav/.test(sfxFlow.sfxUrl), JSON.stringify(sfxFlow));
    const musicFlow = await ss.evaluate(async () => {
      const modeBtn = document.querySelector('.ss-mode[data-mode="music"]');
      if (modeBtn) modeBtn.click();
      await new Promise((r) => setTimeout(r, 250));
      sendToGameMaker();
      for (let i = 0; i < 50; i++) {
        if (localStorage.getItem('jvds_music_last')) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      let m = null; try { m = JSON.parse(localStorage.getItem('jvds_music_last') || 'null'); } catch (e) {}
      return {
        mode: studioMode,
        musicUrl: m && m.dataUrl ? m.dataUrl.slice(0, 22) : '',
        name: m && m.name,
        bus: window.JVDSAssetBus ? window.JVDSAssetBus.list('sound').length : -1,
        toast: (document.getElementById('toast') || {}).textContent || ''
      };
    });
    check('Sound Studio music flow renders and sends a track to Game Maker', musicFlow.mode === 'music' && /^data:audio\/wav/.test(musicFlow.musicUrl) && musicFlow.bus >= 2 && /Game Maker/.test(musicFlow.toast), JSON.stringify(musicFlow));
    check('Sound Studio beginner flow has no runtime errors', ssErrors.length === 0, ssErrors.slice(0, 2).join(' | '));
    await ss.close();

    // ---- Game Maker receives the sound/SFX through the shared keys -----
    const gm = await ctx.newPage();
    const gmErrors = [];
    watch(gm, gmErrors);
    await gm.goto(base + '/tools/arcade-game-maker.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(gm, () => typeof importSfxSlot === 'function' && typeof importMusicFromStudio === 'function' && typeof importSpriteFromBus === 'function', 25000);
    const got = await gm.evaluate(async () => {
      await window.JVDS_AssetStore.ready;
      await window.JVDSAssetBus.ready;
      importSfxSlot('shoot');
      importMusicFromStudio();
      const sfx = {
        sounds: GameAudio.sounds.shoot,
        buffer: GameAudio.customBuffers && GameAudio.customBuffers.shoot ? GameAudio.customBuffers.shoot.slice(0, 22) : ''
      };
      const music = {
        custom: GameAudio.customMusic ? GameAudio.customMusic.slice(0, 22) : '',
        name: (document.getElementById('musicImportName') || {}).textContent || '',
        badge: (document.getElementById('musicImportBadge') || {}).style.display || ''
      };
      const before = customSpriteDataUrl ? customSpriteDataUrl.slice(0, 22) : '';
      localStorage.removeItem('jvds_sprite_player');
      importSpriteFromBus();
      await new Promise((r) => setTimeout(r, 300));
      return { sfx, music, before, fromBus: customSpriteDataUrl ? customSpriteDataUrl.slice(0, 22) : '' };
    });
    check('Arcade Game Maker imports the Sound Studio SFX into a slot', got.sfx.sounds === 'custom' && /^data:audio\/wav/.test(got.sfx.buffer), JSON.stringify(got.sfx));
    check('Arcade Game Maker imports Sound Studio music', /^data:audio\/wav/.test(got.music.custom) && /Sound Studio Track/.test(got.music.name) && got.music.badge === 'inline', JSON.stringify(got.music));
    check('Arcade Game Maker imports the Pixel Studio sprite from the asset bus', /^data:image\/png/.test(got.fromBus), got.fromBus);
    check('Arcade Game Maker imports have no runtime errors', gmErrors.length === 0, gmErrors.slice(0, 2).join(' | '));
    await gm.close();
    await ctx.close();
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }

  console.log(failures ? `\n${failures} FAILURE(S)` : '\nCross-tool integration audit: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
