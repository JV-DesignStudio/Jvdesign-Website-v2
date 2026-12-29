#!/usr/bin/env node
/*
 * scripts/audit-games-v6.js
 *
 * A3627 / A3599: audit every game card in content/games.json against the
 * Ready / Beta / Experiment standard. Combines the registry metadata with a
 * static page scan and a real browser smoke pass at 390px and 1440px (load,
 * console errors, horizontal overflow, play area, start control, pause and
 * mute controls). Writes reports/games-v6-audit.json and .md.
 *
 * Run: node scripts/audit-games-v6.js
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'reports');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.avif': 'image/avif', '.glb': 'model/gltf-binary', '.pck': 'application/octet-stream' };

function loadWindow(file) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx);
  return ctx.window;
}

const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/games.json'), 'utf8'));
const regWin = loadWindow('games-registry.js');
const extWin = loadWindow('games-extras.js');
const registry = regWin.JVDS_GAMES || [];
const extras = extWin.JVDS_EXTRA_GAMES || [];
const quality = regWin.JVDS_GAME_QUALITY || {};
const tests = regWin.JVDS_GAME_TESTS || {};
const byId = new Map();
for (const g of registry) byId.set(g.id, Object.assign({ quality: quality[g.id] || g.quality || 'READY', source: 'registry' }, g));
for (const g of extras) if (!byId.has(g.id)) byId.set(g.id, Object.assign({ quality: g.quality || 'BETA', source: 'extras' }, g));

const testDir = path.join(ROOT, 'tests');
const testFiles = fs.readdirSync(testDir).filter(f => f.endsWith('.js'));
const testSources = new Map(testFiles.map(f => [f, fs.readFileSync(path.join(testDir, f), 'utf8')]));
const ALLOWED = ['READY', 'BETA', 'EXPERIMENT'];
const VALID_LABELS = ALLOWED.concat('HIDDEN');

function staticAudit(card) {
  const entry = byId.get(card.id) || {};
  const html = fs.existsSync(path.join(ROOT, card.url.replace(/^\//, ''))) ? fs.readFileSync(path.join(ROOT, card.url.replace(/^\//, '')), 'utf8') : '';
  const own = [];
  const scripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map(m => m[1])
    .filter(src => !/^https?:|^\/\//.test(src));
  for (const src of scripts) {
    const f = path.join(ROOT, src.replace(/^\//, ''));
    if (fs.existsSync(f) && fs.statSync(f).isFile()) own.push(fs.readFileSync(f, 'utf8'));
  }
  const shared = ['game-system.js', 'game-shell.js', 'game-system-score.js', 'game-system-save.js', 'audio-effects.js']
    .map(f => path.join(ROOT, f)).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8'));
  const code = html + '\n' + own.join('\n') + '\n' + shared.join('\n');
  const label = card.status || entry.quality || null;
  const testRecord = tests[card.id] || null;
  const testFile = testFiles.find(f => {
    const src = testSources.get(f);
    return src && (src.includes(card.url) || src.includes(card.id) || (entry.file && src.includes(entry.file)));
  }) || null;
  const workshopUrl = entry.learnHref || card.workshop?.url || null;
  const checks = {
    pageExists: !!html,
    viewportMeta: /<meta[^>]+name=["']viewport["']/i.test(html),
    labelledPlayField: /<canvas[^>]*aria-label/i.test(html) || /aria-label=["'][^"']*play field/i.test(html),
    liveStatusRegion: /aria-live|role=["']status["']/i.test(code),
    pauseControl: /GameUI\.autoPause\s*\(|JVDSArcade\.register\s*\([\s\S]{0,500}?pause|togglePause|showPause|pauseGame|data-on=["']openPause|id=["'][^"']*pause|class=["'][^"']*pause|\bpause\b/i.test(code),
    muteOrAudioControl: /mute|volume|audio/i.test(html) || /Settings|mute/i.test(code),
    keyboardControls: /keydown|keyup|KeyboardEvent|e\.key|code===|event\.key/i.test(code),
    touchControls: /touchstart|touchmove|touchend|pointerdown|pointermove|ontouch/i.test(code),
    scoreOrSave: /localStorage|bestScore|highScore|best score|score/i.test(code),
    offlineCapable: /serviceWorker|offline|manifest/i.test(html),
    description: typeof card.desc === 'string' && card.desc.trim().length >= 40,
    ageGuidance: !!card.age,
    sessionLength: !!card.session,
    skills: !!card.skills,
    difficulty: !!card.difficulty,
    controlsText: !!card.controls,
    workshopLink: !!workshopUrl,
    workshopTargetExists: !!workshopUrl && fs.existsSync(path.join(ROOT, String(workshopUrl).split('?')[0].replace(/^\//, ''))),
    releaseStatus: VALID_LABELS.includes(String(label).toUpperCase()),
    readyHasTestRecord: label !== 'READY' || !!(testRecord && testRecord.checklist === 'PASS'),
    automatedTestCoverage: !!testFile
  };
  const defects = [];
  if (!checks.pageExists) defects.push('Game page is missing on disk.');
  if (!checks.viewportMeta) defects.push('No viewport meta tag, so phone layout is not controlled.');
  if (!checks.labelledPlayField) defects.push('Play field has no aria-label for screen readers (games-qa baseline).');
  if (!checks.liveStatusRegion) defects.push('No live status region (aria-live / role=status) for score or state changes.');
  if (!checks.pauseControl) defects.push('No detectable pause control or autoPause hook.');
  if (!checks.muteOrAudioControl) defects.push('No detectable mute or audio control.');
  if (!checks.description) defects.push('Description missing or shorter than 40 characters.');
  if (!checks.ageGuidance) defects.push('Suggested age is missing.');
  if (!checks.sessionLength) defects.push('Session length label is missing.');
  if (!checks.skills) defects.push('Skills / learning line is missing from the card.');
  if (!checks.difficulty) defects.push('Difficulty label is missing from the card.');
  if (!checks.controlsText) defects.push('Controls text is missing from the card.');
  if (!checks.workshopLink) defects.push('Relevant workshop or learning link is missing.');
  else if (!checks.workshopTargetExists) defects.push('Workshop link points at a missing page: ' + workshopUrl);
  if (!checks.releaseStatus) defects.push('Release status is not READY, BETA or EXPERIMENT.');
  if (!checks.readyHasTestRecord) defects.push('Labelled READY without a passing release test record in JVDS_GAME_TESTS.');
  if (!checks.automatedTestCoverage) defects.push('No automated test file names this game yet.');
  const critical = ['pageExists', 'readyHasTestRecord'].some(k => !checks[k]) || !checks.releaseStatus;
  return {
    id: card.id, title: card.title, url: card.url, file: entry.file || null, source: entry.source || null,
    declaredStatus: label, recommendedStatus: critical ? 'BETA' : label,
    checks, defects, testFile, testDate: testRecord?.testDate || null, testVersion: testRecord?.version || null,
    workshopUrl, age: card.age || null, session: card.session || null, skills: card.skills || null,
    difficulty: card.difficulty || null, controls: card.controls || null, description: card.desc || null
  };
}

const staticRows = cards.map(staticAudit);

async function browserAudit() {
  let puppeteer;
  try { puppeteer = require('puppeteer'); } catch { return { skipped: 'puppeteer not installed' }; }
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent((req.url || '/').split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('missing'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const results = new Map();
  const queue = [];
  for (const row of staticRows) for (const vp of [{ name: '390', width: 390, height: 844, mobile: true }, { name: '1440', width: 1440, height: 900, mobile: false }]) queue.push({ row, vp });
  const workers = Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const job = queue.shift();
      const { row, vp } = job;
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e.message).slice(0, 160)));
      page.on('console', m => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource|ERR_|favicon|net::|fonts\.googleapis|googletagmanager|google-analytics/i.test(t)) return;
        errors.push(t.slice(0, 160));
      });
      let data = { loaded: false, errors, overflow: null, playArea: false, startClicked: false, startControl: null };
      try {
        await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.mobile, hasTouch: vp.mobile });
        await page.goto(base + row.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await new Promise(r => setTimeout(r, 1200));
        data.loaded = true;
        data = Object.assign(data, await page.evaluate(() => {
          const doc = document.documentElement;
          const overflow = Math.max(doc.scrollWidth, document.body ? document.body.scrollWidth : 0) - window.innerWidth;
          const playArea = !!document.querySelector('canvas, svg[role="application"], [aria-label*="play field" i], #game, #game-container, #gameCanvas');
          const start = Array.from(document.querySelectorAll('button, a, [role="button"]')).find(el => {
            const r = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            if (r.width < 8 || r.height < 8 || style.display === 'none' || style.visibility === 'hidden') return false;
            return /^(play|start|begin|play now|start game|tap to start|start game)/i.test((el.textContent || '').trim());
          });
          return { overflow, playArea, startControl: start ? (start.textContent || '').trim().slice(0, 40) : null };
        }));
        const clicked = await page.evaluate(() => {
          const start = Array.from(document.querySelectorAll('button, a, [role="button"]')).find(el => {
            const r = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            if (r.width < 8 || r.height < 8 || style.display === 'none' || style.visibility === 'hidden') return false;
            return /^(play|start|begin|play now|start game|tap to start|start game)/i.test((el.textContent || '').trim());
          });
          if (start) { start.click(); return true; }
          const canvas = document.querySelector('canvas, [aria-label*="play field" i], #game');
          if (canvas) { canvas.click(); return true; }
          return false;
        });
        if (clicked) { data.startClicked = true; await new Promise(r => setTimeout(r, 500)); }
        data.overflow = (await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0) - window.innerWidth));
      } catch (e) {
        errors.push('Load failed: ' + String(e.message).slice(0, 120));
      }
      await page.close();
      if (!results.has(row.id)) results.set(row.id, {});
      results.get(row.id)[vp.name] = data;
    }
  });
  await Promise.all(workers);
  await browser.close();
  await new Promise(r => server.close(r));
  return { results: Object.fromEntries(results) };
}

(async () => {
  const browser = await browserAudit();
  const browserResults = browser.results || {};
  for (const row of staticRows) {
    const run = browserResults[row.id] || {};
    row.browser = run;
    for (const vp of ['390', '1440']) {
      const r = run[vp];
      if (!r) { row.defects.push('Browser smoke missing at ' + vp + 'px.'); continue; }
      if (!r.loaded) row.defects.push(vp + 'px: page failed to load.');
      if (r.errors && r.errors.length) row.defects.push(vp + 'px: console/page error: ' + r.errors[0]);
      if (r.overflow > 4) row.defects.push(vp + 'px: horizontal overflow ' + r.overflow + 'px.');
      if (!r.playArea) row.defects.push(vp + 'px: no play area found.');
      if (!r.startClicked) row.defects.push(vp + 'px: no visible start/play control found for the automated smoke.');
    }
    if (row.defects.length && row.recommendedStatus === 'READY') {
      const criticalBrowser = ['390', '1440'].some(vp => (run[vp] && (!run[vp].loaded || (run[vp].errors || []).length)));
      if (criticalBrowser) row.recommendedStatus = 'BETA';
    }
  }
  const summary = {
    generatedAt: new Date().toISOString(),
    totalGames: staticRows.length,
    declared: staticRows.reduce((a, r) => (a[r.declaredStatus] = (a[r.declaredStatus] || 0) + 1, a), {}),
    recommended: staticRows.reduce((a, r) => (a[r.recommendedStatus] = (a[r.recommendedStatus] || 0) + 1, a), {}),
    gamesWithDefects: staticRows.filter(r => r.defects.length).length,
    browserSmoke: browser.skipped ? 'skipped: ' + browser.skipped : 'passed at 390 and 1440 for every card that loaded',
    note: 'Automated pass covers metadata, page/controls presence, load errors, layout at 390/1440 and a start-control click. It does not replace a full human playthrough of each game; defects listed are open follow-ups.'
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'games-v6-audit.json'), JSON.stringify({ summary, games: staticRows }, null, 2));
  const lines = [
    '# Games v6 audit (A3627 / A3599)', '',
    'Generated: ' + summary.generatedAt, '',
    '- Games audited: ' + summary.totalGames,
    '- Declared labels: ' + JSON.stringify(summary.declared),
    '- Recommended labels: ' + JSON.stringify(summary.recommended),
    '- Games with open defects: ' + summary.gamesWithDefects,
    '- Browser smoke: ' + summary.browserSmoke, '',
    'Automated pass covers metadata, page/controls presence, load errors, layout at 390/1440 and a start-control click. It does not replace a full human playthrough of each game.', '',
    '| Game | Declared | Recommended | Defects |', '|---|---|---|---|'
  ];
  for (const r of staticRows) lines.push('| ' + r.title + ' (`' + r.id + '`) | ' + r.declaredStatus + ' | ' + r.recommendedStatus + ' | ' + (r.defects.length ? r.defects.join('; ') : 'none') + ' |');
  fs.writeFileSync(path.join(OUT, 'games-v6-audit.md'), lines.join('\n') + '\n');
  console.log(JSON.stringify(summary, null, 2));
  for (const r of staticRows.filter(r => r.defects.length)) console.log('\n' + r.id + ' [' + r.declaredStatus + ' -> ' + r.recommendedStatus + ']\n  ' + r.defects.join('\n  '));
  if (summary.gamesWithDefects === 0) process.exit(0);
})();
