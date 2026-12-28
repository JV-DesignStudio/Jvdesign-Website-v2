// tools/error-guide.html (Bug Hunter's Guide) HTTP runtime verification.
// Covers the regression-prone areas fixed in A826: the search/tab state bug
// (searching used to leave every engine section visible and break tab
// switching), the Copy fix buttons and click-to-copy code snippets, the
// DOM-derived engine badge counts, the no-results state, the accessibility
// pass (tab roles, aria-live count, aria-hidden arrows) and mobile fit.
const puppeteer = require('puppeteer');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2'};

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
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  try { await browser.defaultBrowserContext().overridePermissions(origin, ['clipboard-read','clipboard-write']); } catch (e) {}

  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Keep external CDN/font requests from hanging the run.
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = req.url();
    if (u.startsWith(origin) || u.startsWith('data:') || u.startsWith('about:') || u.startsWith('blob:')) req.continue();
    else req.abort();
  });

  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(`${origin}/tools/error-guide.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('.error-card');
  await page.waitForFunction(() => window.ErrorGuide, { timeout: 5000 });

  /* ── structure + a11y ── */
  const struct = await page.evaluate(() => ({
    cards: document.querySelectorAll('.error-card').length,
    tabs: document.querySelectorAll('.engine-tab').length,
    visibleSections: document.querySelectorAll('.engine-section.visible').length,
    copyButtons: document.querySelectorAll('.card-copy').length,
    tourTarget: !!document.querySelector('#searchInput'),
    tabsRole: [...document.querySelectorAll('.engine-tab')].every(t => t.getAttribute('role') === 'tab' && t.hasAttribute('aria-selected')),
    liveCount: document.querySelector('#searchCount').getAttribute('aria-live') === 'polite',
    svgHidden: [...document.querySelectorAll('.arrow-down')].every(a => a.getAttribute('aria-hidden') === 'true'),
    badgeCounts: [...document.querySelectorAll('.engine-section')].every(s => {
      const n = s.querySelectorAll('.error-card').length;
      return s.querySelector('.engine-badge').textContent.trim() === (n + ' Error' + (n === 1 ? '' : 's'));
    }),
    perEngine: [...document.querySelectorAll('.engine-section')].map(s => s.querySelectorAll('.error-card').length),
    heroEngine: Number(document.getElementById('heroEngineCount').textContent),
    heroFix: Number(document.getElementById('heroFixCount').textContent)
  }));
  check('at least 10 fixes in the core engines', struct.perEngine.slice(0, 6).every(n => n >= 10), JSON.stringify(struct.perEngine.slice(0, 6)));
  check('at least 5 fixes in every engine', struct.perEngine.every(n => n >= 5), JSON.stringify(struct.perEngine));
  check('expanded guide renders many cards', struct.cards >= 125, String(struct.cards));
  check('20 engine tabs', struct.tabs === 20, String(struct.tabs));
  check('hero counts derive from the DOM', struct.heroEngine === struct.tabs && struct.heroFix === struct.cards, struct.heroEngine + ' engines, ' + struct.heroFix + ' fixes');
  check('exactly one engine visible on load', struct.visibleSections === 1, String(struct.visibleSections));
  check('every card has a Copy fix button', struct.copyButtons === struct.cards, String(struct.copyButtons));
  check('Ember tour target (#searchInput) exists', struct.tourTarget);
  check('tabs carry role=tab + aria-selected', struct.tabsRole);
  check('search count is aria-live', struct.liveCount);
  check('decorative arrows are aria-hidden', struct.svgHidden);
  check('engine badges derive from the DOM', struct.badgeCounts);

  /* ── tab switching (click + keyboard) ── */
  await page.evaluate(() => document.getElementById('tab-roblox').click());
  let vis = await page.evaluate(() => [...document.querySelectorAll('.engine-section.visible')].map(s => s.id));
  check('clicking a tab shows only that engine', vis.length === 1 && vis[0] === 'engine-roblox', JSON.stringify(vis));

  await page.focus('#tab-roblox');
  await page.keyboard.press('ArrowRight');
  vis = await page.evaluate(() => [...document.querySelectorAll('.engine-section.visible')].map(s => s.id));
  check('arrow key moves to the next engine', vis.length === 1 && vis[0] === 'engine-godot', JSON.stringify(vis));

  /* ── search filters ── */
  await page.click('#searchInput');
  await page.type('#searchInput', 'null reference');
  await page.waitForFunction(() => /found/.test(document.querySelector('#searchCount').textContent), { timeout: 5000 });
  const search = await page.evaluate(() => ({
    sections: document.querySelectorAll('.engine-section.visible').length,
    cards: document.querySelectorAll('.error-card:not(.hidden)').length,
    count: document.querySelector('#searchCount').textContent,
    noResultsHidden: document.getElementById('noResults').hidden
  }));
  check('search shows all engines', search.sections === 20, String(search.sections));
  check('search keeps only matching cards', search.cards > 0 && search.cards < struct.cards, String(search.cards));
  check('search count reports matches', /error(s)? found/.test(search.count), search.count);
  check('no-results hidden while there are matches', search.noResultsHidden === true, String(search.noResultsHidden));

  /* ── no-results state ── */
  await page.evaluate(() => { const i = document.getElementById('searchInput'); i.value = 'zzzznomatch'; i.dispatchEvent(new Event('input', {bubbles:true})); });
  await page.waitForFunction(() => !document.getElementById('noResults').hidden, { timeout: 5000 });
  const empty = await page.evaluate(() => ({
    cards: document.querySelectorAll('.error-card:not(.hidden)').length,
    shown: !document.getElementById('noResults').hidden,
    term: document.getElementById('noResultsTerm').textContent
  }));
  check('no match shows the empty state', empty.shown && empty.cards === 0, JSON.stringify(empty));
  check('empty state echoes the search term', empty.term === 'zzzznomatch', empty.term);

  /* ── clear search + the tab regression ── */
  await page.evaluate(() => document.getElementById('noResultsClear').click());
  await new Promise(r => setTimeout(r, 100));
  vis = await page.evaluate(() => [...document.querySelectorAll('.engine-section.visible')].map(s => s.id));
  check('clearing search restores exactly one engine', vis.length === 1, JSON.stringify(vis));
  await page.evaluate(() => document.getElementById('tab-python').click());
  vis = await page.evaluate(() => [...document.querySelectorAll('.engine-section.visible')].map(s => s.id));
  check('tab switching still works after a search', vis.length === 1 && vis[0] === 'engine-python', JSON.stringify(vis));

  /* ── copy to clipboard ── */
  await page.evaluate(() => document.querySelector('#engine-python .error-card .card-copy').click());
  await page.waitForFunction(() => /Copied/.test(document.querySelector('#engine-python .error-card .card-copy').textContent), { timeout: 3000 }).catch(() => {});
  const copyLabel = await page.$eval('#engine-python .error-card .card-copy', el => el.textContent);
  check('Copy fix gives feedback', /Copied/.test(copyLabel), copyLabel);

  let clip = '';
  try { clip = await page.evaluate(() => navigator.clipboard.readText()); } catch (e) {}
  if (clip) check('clipboard holds the copied fix', /\b1\./.test(clip), clip.slice(0, 40));

  await page.evaluate(() => document.querySelector('#engine-python .error-card code.copyable').click());
  const codeCopied = await page.$eval('#engine-python .error-card code.copyable', el => el.classList.contains('copied'));
  check('clicking a code snippet copies it', codeCopied);

  /* ── paste sanitizer + dynamic capture group ── */
  const workerReady = await page.evaluate(() => window.ErrorGuide.workerUsed === true);
  check('search worker is available', workerReady);

  const sanitized = await page.evaluate(() => window.ErrorGuide.sanitize(
    "TypeError: Cannot read properties of undefined (reading 'velocity')\n" +
    '    at game.js:12:4\n' +
    'C:/Users/student/Desktop/game.js\n' +
    '0x00A4F 2026-11-07T12:34:56Z'
  ));
  check('paste sanitizer keeps the error signature',
    sanitized.includes('Cannot read properties of undefined') && !sanitized.includes('C:/Users') && !sanitized.includes('0x00A4F') && !sanitized.includes('2026-11-07'),
    sanitized);

  const capture = await page.evaluate(async () => {
    const log = "TypeError: Cannot read properties of undefined (reading 'velocity')\n" +
      '    at game.js:12:4\n' +
      'C:/Users/student/Desktop/game.js\n' +
      '0x00A4F 2026-11-07T12:34:56Z';
    const matches = await window.ErrorGuide.search(log);
    const hit = matches.find(m => m.id === 'javascript-typeerror-cannot-read-properties-of-undefined');
    return { ids: matches.map(m => m.id), groups: hit ? hit.groups : [] };
  });
  check('dynamic variable is captured from the paste', capture.groups.includes('velocity'), JSON.stringify(capture));

  await page.evaluate(groups => window.ErrorGuide.openDiagnosis('javascript-typeerror-cannot-read-properties-of-undefined', groups), capture.groups);
  await page.waitForFunction(() => {
    const panel = document.querySelector('#egDiagnosis');
    return panel && !panel.hidden && /velocity/.test(document.querySelector('#egPlain').textContent);
  }, { timeout: 5000 });
  const diagnosis = await page.evaluate(() => {
    const label = document.querySelector('#egChecklist label');
    return {
      live: document.querySelector('#egDiagnosis').getAttribute('aria-live'),
      plain: document.querySelector('#egPlain').textContent,
      checks: document.querySelectorAll('#egChecklist input[type=checkbox]').length,
      labelHeight: label ? label.getBoundingClientRect().height : 0,
      snippet: document.querySelector('#egSnippet').getAttribute('href') || '',
      doneDisabled: document.querySelector('#egDone').disabled
    };
  });
  check('diagnosis explains the captured variable in plain words', /velocity/.test(diagnosis.plain), diagnosis.plain);
  check('diagnosis is an aria-live region', diagnosis.live === 'polite', diagnosis.live);
  check('action plan renders the checklist', diagnosis.checks >= 1, String(diagnosis.checks));
  check('checklist labels meet the 44px touch target', diagnosis.labelHeight >= 44, diagnosis.labelHeight + 'px');
  check('snippet handoff points at the generator template', diagnosis.snippet.includes('code-snippet-generator.html#snippet=js-emitter'), diagnosis.snippet);
  check('Bug squashed starts disabled', diagnosis.doneDisabled === true, String(diagnosis.doneDisabled));

  await page.evaluate(() => {
    document.querySelectorAll('#egChecklist input[type=checkbox]').forEach(c => {
      c.checked = true;
      c.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  const doneEnabled = await page.$eval('#egDone', el => !el.disabled);
  check('Bug squashed unlocks after every check', doneEnabled);

  await page.evaluate(() => {
    window.__bugSquashed = null;
    window.addEventListener('bug_squashed', e => { window.__bugSquashed = e.detail; }, { once: true });
    document.querySelector('#egDone').click();
  });
  const squashed = await page.evaluate(() => window.__bugSquashed);
  check('resolved bug posts bug_squashed with the engine', squashed && squashed.engine === 'javascript', JSON.stringify(squashed));

  await page.evaluate(() => document.querySelector('#egSquash').click());
  const ticket = await page.evaluate(() => {
    const plan = JSON.parse(localStorage.getItem('qb-data-v1') || 'null');
    return plan && plan.cards ? plan.cards.find(c => /The Ghost Variable/.test(c.title)) : null;
  });
  check('Squash the Bug writes a Game Planner ticket', !!ticket, ticket ? ticket.title : 'none');

  await page.evaluate(() => document.querySelector('#egClose').click());
  const closed = await page.evaluate(() => document.querySelector('#egDiagnosis').hidden);
  check('Back to search closes the diagnosis', closed);

  /* ── symptom grid + touch targets ── */
  const touch = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.symptom-card')];
    const grid = document.querySelector('#symptomGrid');
    const widths = cards.map(c => c.getBoundingClientRect().width);
    const heights = cards.map(c => c.getBoundingClientRect().height);
    return {
      count: cards.length,
      minWidth: widths.length ? Math.min(...widths) : 0,
      minHeight: heights.length ? Math.min(...heights) : 0,
      gap: getComputedStyle(grid).gap
    };
  });
  check('symptom grid offers at least six no-console symptoms', touch.count >= 6, String(touch.count));
  check('symptom cards meet the 44px touch target', touch.minWidth >= 44 && touch.minHeight >= 44, touch.minWidth + 'x' + touch.minHeight);
  check('symptom cards keep an 8px gap', touch.gap === '8px', touch.gap);

  /* ── find-it fallback ── */
  const fallback = await page.evaluate(() => ({
    section: !!document.querySelector('.eg-fallback'),
    chips: document.querySelectorAll('.eg-engine-chip').length,
    noResultsHelp: !!document.querySelector('#noResults .no-results-help')
  }));
  check('find-it fallback section is present', fallback.section && fallback.chips >= 6, JSON.stringify(fallback));
  check('no-results state offers fallback help', fallback.noResultsHelp);

  const tokenHit = await page.evaluate(async () => {
    const matches = await window.ErrorGuide.search('my sprite is stuck in a wall');
    return matches.map(m => m.id);
  });
  check('token fallback finds fixes from plain words', tokenHit.length > 0, tokenHit.length + ' matches');

  const synonymHit = await page.evaluate(async () => {
    const matches = await window.ErrorGuide.search('it crashes and freezes');
    return matches.map(m => m.id);
  });
  check('kid-word synonyms find fixes', synonymHit.length > 0, synonymHit.length + ' matches');

  await page.evaluate(() => document.querySelector('.eg-engine-chip[data-engine="godot"]').click());
  await new Promise(r => setTimeout(r, 120));
  vis = await page.evaluate(() => [...document.querySelectorAll('.engine-section.visible')].map(s => s.id));
  check('fallback engine chip opens that engine', vis.length === 1 && vis[0] === 'engine-godot', JSON.stringify(vis));

  /* ── deep links ── */
  await page.goto(`${origin}/tools/error-guide.html?error=javascript-syntaxerror-unexpected-token`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.ErrorGuide, { timeout: 5000 });
  await page.waitForFunction(() => {
    const panel = document.querySelector('#egDiagnosis');
    return panel && !panel.hidden;
  }, { timeout: 5000 });
  const deep = await page.evaluate(() => document.querySelector('#egKidTitle').textContent);
  check('deep link opens the matching fix', /Unexpected Token/i.test(deep), deep);

  await page.goto(`${origin}/tools/error-guide.html?q=NullReferenceException`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.ErrorGuide, { timeout: 5000 });
  await page.waitForFunction(() => /found/.test(document.querySelector('#searchCount').textContent), { timeout: 5000 });
  const deepSearch = await page.evaluate(() => ({
    value: document.querySelector('#searchInput').value,
    cards: document.querySelectorAll('.error-card:not(.hidden)').length
  }));
  check('?q= deep link pre-fills the search', deepSearch.value === 'NullReferenceException' && deepSearch.cards > 0, JSON.stringify(deepSearch));

  await page.goto(`${origin}/tools/error-guide.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.error-card');

  /* ── mobile fit ── */
  await page.setViewport({ width: 390, height: 844, isMobile: true });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.error-card');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('no horizontal overflow at 390px', overflow <= 1, overflow + 'px');

  const picker = await page.evaluate(() => ({
    picker: getComputedStyle(document.getElementById('enginePicker')).display !== 'none',
    tabs: getComputedStyle(document.getElementById('engineTabs')).display === 'none',
    options: document.querySelectorAll('#engineSelect option').length
  }));
  check('mobile engine picker is shown', picker.picker && picker.tabs && picker.options === 20, JSON.stringify(picker));

  await page.select('#engineSelect', 'minecraft');
  await new Promise(r => setTimeout(r, 150));
  vis = await page.evaluate(() => [...document.querySelectorAll('.engine-section.visible')].map(s => s.id));
  check('mobile engine picker switches engine', vis.length === 1 && vis[0] === 'engine-minecraft', JSON.stringify(vis));

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const engineChunks = ['cpp', 'java', 'gml', 'gdevelop', 'defold', 'pico8', 'unreal', 'blender', 'minecraft'];
  const missingChunks = engineChunks.filter((e) => !swSrc.includes("'/data/error-guide/errors-" + e + ".json'"));
  check('offline cache lists the nine newer engine dictionaries', missingChunks.length === 0, missingChunks.join(', '));
  check('offline cache version is bumped for the new chunks', /const CACHE='jvds-v85'/.test(swSrc));

  check('zero uncaught JS errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  await browser.close();
  server.close();
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nERROR GUIDE HTTP CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error('Harness error:', e); process.exit(1); });
