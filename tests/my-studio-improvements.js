#!/usr/bin/env node
/* A3603 V6 P1: My Studio improvements.
 * Audits /me.html and its storage layer with real data, an empty profile and
 * corrupt storage at 390 and 1440, then checks XP and badge single awards,
 * backup export/restore, import overwrite behaviour and the My Work panel. */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const audit = JSON.parse(read('content/my-studio-audit.json'));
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

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PROFILE = { cW: 4, cH: 4, frames: [[new Array(4 * 4 * 4).fill(255)]], layers: [{ name: 'Layer 1', visible: true }], fps: 8 };
const STORY_NODES = [{ id: 's1', type: 'start', text: 'Once upon a time in the studio.' }, { id: 'n2', type: 'dialogue', text: 'The end.' }];
const SEED = {
  'jvds-cookie-consent': 'accepted',
  'jvds-player-name': 'Ada',
  'jvds_profile': JSON.stringify({ xpSchema: 2, bonusXP: 25, achievements: ['first-game'], dailyStreak: 3, completedWorkshops: ['mugen-workshop'], questProgress: {} }),
  'jvds-scratch-catch-v2': JSON.stringify({ completed: [1, 2, 3, 4, 5, 6], total: 6, xp: 90, bestStreak: 6, totalQuizzes: 6, correctFirst: 6, quizzesPassed: [1, 2], fillsPassed: [1], challengesPassed: [1] }),
  'jvds-defold-dungeon-v2': JSON.stringify({ completed: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], total: 11, xp: 120, bestStreak: 3, totalQuizzes: 11, correctFirst: 10 }),
  'jvds_game_lumo': JSON.stringify({ xp: 40 }),
  'echo-fruit-catch_best': JSON.stringify({ highScore: 420 }),
  'jvds_pixel_keepsake': JSON.stringify([{ id: 7, title: 'Ember test sprite', date: '2026-12-20', thumb: PNG, project: JSON.stringify(PROFILE) }]),
  'jvds.project.python-platformer.l1': JSON.stringify({ format: 'jvds.project', version: 1, engine: 'Python', title: 'Python Platformer', page: '/workshops/python-platformer-workshop.html', updated: '2026-12-20T10:00:00Z', completed: ['1'], steps: [{ num: 1 }, { num: 2 }] }),
  'jvds_palettes': JSON.stringify([{ name: 'Sunset', cols: ['#ff0000', '#ff8800'], mood: 'warm' }, { name: 'Mint', cols: ['#00ffaa', '#006655'] }]),
  'jvds_story_slots': JSON.stringify([{ name: 'Moon Story', date: '2026-12-19', data: { storyName: 'Moon Story', nodes: STORY_NODES } }]),
  'jvds_level_autosave': JSON.stringify({ name: 'Cave Level', gridW: 8, gridH: 8, layers: [{ name: 'Platforms', visible: true, data: [1, 2, 0, 0] }], ts: Date.UTC(2026, 11, 20) }),
  'jvds_gdd_last': JSON.stringify({ title: 'Moon Quest Plan', genre: 'Platformer', ts: Date.UTC(2026, 11, 20) }),
  'jvds_last_activity': JSON.stringify({ type: 'tool', url: '/tools/sprite-animator.html', title: 'Sprite Animator', ts: Date.now() })
};

async function openMe(browser, base, seed, viewport, opts) {
  opts = opts || {};
  // A fresh browser context gives each scenario its own localStorage and
  // IndexedDB store, so the asset store cannot hydrate old handoff keys.
  const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.createIncognitoBrowserContext();
  const page = await ctx.newPage();
  page.close = () => ctx.close();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (opts.ignoreConsole && opts.ignoreConsole.test(text)) return;
    if (/ERR_NETWORK|ERR_ABORTED|ERR_FILE|ERR_FAILED|net::ERR|Failed to load resource/.test(text)) return;
    errors.push('console: ' + text);
  });
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument((seedData) => {
    try {
      if (sessionStorage.getItem('__me_seeded')) return;
      sessionStorage.setItem('__me_seeded', '1');
      localStorage.clear();
      Object.keys(seedData).forEach((k) => localStorage.setItem(k, seedData[k]));
    } catch (e) {}
  }, seed);
  await page.goto(base + '/me.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
  try { await page.waitForFunction(() => document.querySelector('[data-pf="creations"]'), { timeout: 12000 }); } catch (e) {}
  await new Promise((r) => setTimeout(r, 500));
  return { page, errors };
}

const MOBILE = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const DESKTOP = { width: 1440, height: 900 };

(async () => {
  // ---- Static: audit sheet ---------------------------------------------
  const keys = audit.storageKeys || {};
  const requiredKeys = ['jvds_profile', 'jvds_profile_recovered', 'jvds_pixel_keepsake', 'jvds_palettes', 'jvds_story_slots', 'jvds_level_autosave', 'jvds_gdd_last', 'jvds_my_arcade', 'jvds_backpack_last', 'jvds_last_workshop', 'jvds_maker_profiles'];
  check('audit lists the My Studio storage keys', requiredKeys.every((k) => keys[k]), requiredKeys.filter((k) => !keys[k]).join(', '));

  const checks = Array.isArray(audit.checks) ? audit.checks : [];
  const areas = ['empty', 'realData', 'reopen', 'workshops', 'xpSingleAward', 'backupRestore', 'importOverwrite', 'corruptProfile', 'corruptShapes', 'mobile', 'emptyStates', 'addProject'];
  check('audit has scenario rows', checks.length >= 12, String(checks.length));
  check('audit covers every My Studio area', areas.every((a) => checks.some((c) => c.area === a && c.result === 'pass')),
    areas.filter((a) => !checks.some((c) => c.area === a && c.result === 'pass')).join(', '));
  check('every check has an id, where, expected and result',
    checks.every((c) => c.id && c.where && c.expected && /^(pass|fail|open)$/.test(c.result || '')),
    checks.filter((c) => !(c.id && c.where && c.expected && /^(pass|fail|open)$/.test(c.result || ''))).map((c) => c.id).join(', '));

  const fixes = Array.isArray(audit.fixes) ? audit.fixes : [];
  check('fixes are recorded with severity and existing files',
    fixes.length >= 3 && fixes.every((f) => f.file && fs.existsSync(path.join(ROOT, f.file)) && /^(high|medium|low)$/.test(f.severity || '')),
    fixes.filter((f) => !(f.file && fs.existsSync(path.join(ROOT, f.file)) && /^(high|medium|low)$/.test(f.severity || ''))).map((f) => f.id).join(', '));

  const defects = Array.isArray(audit.openDefects) ? audit.openDefects : [];
  check('open defects point at board cards',
    defects.every((d) => /^(high|medium|low)$/.test(d.severity || '') && /^A\d+$/.test(d.card || '')),
    defects.filter((d) => !(/^(high|medium|low)$/.test(d.severity || '') && /^A\d+$/.test(d.card || ''))).map((d) => d.id).join(', '));

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });

  try {
    // ---- Empty state at 390 and 1440 -----------------------------------
    for (const [name, vp] of [['mobile', MOBILE], ['desktop', DESKTOP]]) {
      const { page, errors } = await openMe(browser, base, { 'jvds-cookie-consent': 'accepted' }, vp);
      const empty = await page.evaluate(() => {
        const inv = document.getElementById('emptyInvite');
        return {
          invite: inv ? getComputedStyle(inv).display : 'missing',
          cta: inv && inv.querySelector('a[href]') ? inv.querySelector('a[href]').getAttribute('href') : '',
          level: (document.getElementById('sLevel') || {}).textContent,
          xp: (document.getElementById('sXP') || {}).textContent,
          streak: (document.getElementById('sStreak') || {}).textContent,
          ws: (document.getElementById('sWorkshops') || {}).textContent,
          ach: (document.getElementById('sAchievements') || {}).textContent,
          workCount: (document.getElementById('arcadeCount') || {}).textContent,
          workText: (document.getElementById('arcadeGrid') || {}).textContent || '',
          wsText: (document.getElementById('workshopsGrid') || {}).textContent || '',
          gamesText: (document.getElementById('gamesGrid') || {}).textContent || '',
          recovery: !!document.getElementById('profileRecoveryNotice'),
          overflow: document.documentElement.scrollWidth - window.innerWidth
        };
      });
      check(name + ': empty profile shows the invite and first path', empty.invite === 'block' && empty.cta === '/tools/pixel-studio.html', JSON.stringify(empty));
      check(name + ': empty stats read 1 / 0 / 0', empty.level === '1' && empty.xp === '0' && empty.streak === '0' && empty.ws === '0' && empty.ach === '0', JSON.stringify(empty));
      check(name + ': My Work and panels show empty states', /0 creations/.test(empty.workCount) && /Nothing saved yet/.test(empty.workText) && /No workshops completed yet/.test(empty.wsText) && /No game scores yet/.test(empty.gamesText), empty.workText.slice(0, 80));
      check(name + ': no recovery notice on an empty profile', !empty.recovery);
      check(name + ': no horizontal overflow', empty.overflow <= 2, String(empty.overflow));
      check(name + ': zero runtime errors', errors.length === 0, errors.join(' | '));
      if (name === 'mobile') {
        const tabs = await page.evaluate(async () => {
          const click = (sel) => document.querySelector(sel).click();
          click('.tab[data-tab="keep"]');
          const keep = document.getElementById('panel-keep').classList.contains('active');
          const workTab = getComputedStyle(document.querySelector('.tabs')).display;
          click('.tab[data-tab="parent"]');
          const parent = document.getElementById('panel-parent').classList.contains('active');
          click('.tab[data-tab="overview"]');
          return { keep, parent, workTab, over: document.documentElement.scrollWidth - window.innerWidth };
        });
        check('mobile: tabs switch between My Work, Parent and Overview', tabs.keep && tabs.parent && tabs.over <= 2 && tabs.workTab !== 'none', JSON.stringify(tabs));
      }
      await page.close();
    }

    // ---- Real data: stats, XP, badges, workshops, creations, reopen -----
    for (const [name, vp] of [['mobile', MOBILE], ['desktop', DESKTOP]]) {
      const { page, errors } = await openMe(browser, base, SEED, vp);
      const view = await page.evaluate(() => {
        const txt = (id) => (document.getElementById(id) || {}).textContent || '';
        const cards = [...document.querySelectorAll('#arcadeGrid .arcade-card')].map((c) => ({
          type: c.getAttribute('data-work-type'), text: c.textContent, buttons: [...c.querySelectorAll('button')].map((b) => b.textContent)
        }));
        return {
          level: txt('sLevel'), xp: txt('sXP'), streak: txt('sStreak'), ws: txt('sWorkshops'), ach: txt('sAchievements'), games: txt('sGames'),
          wsCount: txt('wsCount'), workCount: txt('arcadeCount'), cards,
          certs: (document.querySelector('[data-pf="certificates"]') || {}).textContent || '',
          creations: (document.querySelector('[data-pf="creations"]') || {}).textContent || '',
          gamesBlock: (document.querySelector('[data-pf="games"]') || {}).textContent || '',
          next: (document.querySelector('[data-pf="next"]') || {}).textContent || '',
          badge: (document.querySelector('#badgePreview svg') || {}).textContent || '',
          badgeAria: (document.querySelector('#badgePreview svg') || {}).getAttribute ? document.querySelector('#badgePreview svg').getAttribute('aria-label') : '',
          skills: txt('skPartLabel') + ' | ' + txt('skKnowLabel') + ' | ' + txt('skAppLabel') + ' | ' + txt('skIndLabel'),
          invite: getComputedStyle(document.getElementById('emptyInvite')).display,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          recovery: !!document.getElementById('profileRecoveryNotice')
        };
      });
      check(name + ': profile XP = workshop 210 + game 40 + bonus 25', view.level === '3' && view.xp === '275' && view.streak === '3' && view.ws === '3' && view.ach === '1',
        JSON.stringify({ level: view.level, xp: view.xp, streak: view.streak, ws: view.ws, ach: view.ach }));
      check(name + ': workshops ledger counts 3 completed including reconciled keys', /^3 completed/.test(view.wsCount) && /Scratch Fruit Catch/.test(view.certs) && /Defold Dungeon/.test(view.certs), view.wsCount + ' ' + view.certs.slice(0, 80));
      check(name + ': portfolio shows creations, games and a next step', /Ember test sprite/.test(view.creations) && /Python Platformer/.test(view.creations) && /420/.test(view.gamesBlock) && /Continue: Sprite Animator/.test(view.next), view.next.slice(0, 80));
      check(name + ': badge card uses the name, level and XP', /Ada/.test(view.badge) && /275/.test(view.badge) && /LEVEL/.test(view.badge), view.badgeAria);
      check(name + ': skills breakdown shows steps, checks, challenges and first-try scores', /17 of 17 steps/.test(view.skills) && /3 checks passed/.test(view.skills) && /1 challenge completed/.test(view.skills) && /94% first-try \(16\/17\)/.test(view.skills), view.skills);
      check(name + ': My Work lists every creation type', view.cards.length === 6 && ['sprite', 'palette', 'story', 'level', 'gdd'].every((t) => view.cards.some((c) => c.type === t)), view.cards.map((c) => c.type).join(','));
      check(name + ': every creation has Open/Play and Remove buttons', view.cards.every((c) => c.buttons.length === 2 && c.buttons.some((b) => /Remove/.test(b))), JSON.stringify(view.cards.map((c) => c.buttons)));
      check(name + ': empty invite is hidden with real work', view.invite === 'none');
      check(name + ': no recovery notice with a healthy profile', !view.recovery);
      check(name + ': no horizontal overflow', view.overflow <= 2, String(view.overflow));
      check(name + ': zero runtime errors', errors.length === 0, errors.join(' | '));

      if (name === 'mobile') {
        const opened = await page.evaluate(async () => {
          const out = {};
          document.querySelector('.tab[data-tab="keep"]').click();
          const cardBy = (type) => [...document.querySelectorAll('#arcadeGrid .arcade-card')].find((c) => c.getAttribute('data-work-type') === type);
          const paletteBtn = [...cardBy('palette').querySelectorAll('button')].find((b) => /Open/.test(b.textContent));
          paletteBtn.click();
          await new Promise((r) => setTimeout(r, 100));
          out.paletteModal = !document.getElementById('workModal').hidden && /Sunset|warm palette/.test(document.getElementById('workModalBody').textContent) && !!document.querySelector('#workModalBody .work-swatch');
          out.paletteLink = (document.querySelector('#workModalBody .work-open-link') || {}).getAttribute('href');
          window.closeWork();
          const spriteBtn = [...cardBy('sprite').querySelectorAll('button')].find((b) => /Play animation/.test(b.textContent));
          spriteBtn.click();
          await new Promise((r) => setTimeout(r, 120));
          out.spriteModal = !document.getElementById('arcadeModal').hidden && !document.getElementById('arcadeCanvas').hidden;
          window.closeArcade();
          out.spriteClosed = document.getElementById('arcadeModal').hidden;
          const storyBtn = [...cardBy('story').querySelectorAll('button')].find((b) => /Open/.test(b.textContent));
          storyBtn.click();
          await new Promise((r) => setTimeout(r, 80));
          out.storyModal = /Once upon a time/.test(document.getElementById('workModalBody').textContent);
          window.closeWork();
          out.noOverflowAfter = document.documentElement.scrollWidth - window.innerWidth <= 2;
          return out;
        });
        check('mobile: palette, sprite and story reopen cleanly in My Work', opened.paletteModal && opened.paletteLink === '/tools/colour-palette.html' && opened.spriteModal && opened.spriteClosed && opened.storyModal && opened.noOverflowAfter, JSON.stringify(opened));
      }
      await page.close();
    }

    // ---- XP and badges award exactly once ------------------------------
    {
      const { page, errors } = await openMe(browser, base, SEED, DESKTOP);
      const once = await page.evaluate(async () => {
        const pp = window.playerProfile;
        const before = pp.state.globalXP;
        const added = pp.addXP(25, 'tool:test');
        const afterAdd = pp.state.globalXP;
        const ws1 = pp.markWorkshopCompleted('award-once-workshop');
        const ws2 = pp.markWorkshopCompleted('award-once-workshop');
        const wsCount = pp.state.completedWorkshops.filter((id) => id === 'award-once-workshop').length;
        const ach1 = pp.unlockAchievement('award-once-badge');
        const ach2 = pp.unlockAchievement('award-once-badge');
        const achCount = pp.state.achievements.filter((id) => id === 'award-once-badge').length;
        localStorage.setItem('jvds_tool_export_pixel-studio', '1');
        const q1 = questSystem.awardQuest('quest-24-pip-pixel-character', pp);
        const afterQuest = pp.state.globalXP;
        const q2 = questSystem.awardQuest('quest-24-pip-pixel-character', pp);
        const afterSecond = pp.state.globalXP;
        return { before, added: added.xpAdded, afterAdd, afterQuest, afterSecond, ws1, ws2, wsCount, ach1, ach2, achCount, q1: !!q1, q2: !!q2 };
      });
      check('addXP adds the amount once', once.before === 275 && once.afterAdd === 300 && once.added === 25, JSON.stringify(once));
      check('completing a workshop or badge twice awards it once', once.ws1 === true && once.ws2 === false && once.wsCount === 1 && once.ach1 === true && once.ach2 === false && once.achCount === 1, JSON.stringify(once));
      check('a quest award pays XP once even if called again', once.q1 === true && once.q2 === false && once.afterQuest === 375 && once.afterSecond === 375, JSON.stringify(once));

      await new Promise((r) => setTimeout(r, 900));
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 700));
      const afterReload = await page.evaluate(() => {
        const raw = JSON.parse(localStorage.getItem('jvds_profile') || '{}');
        return {
          xp: document.getElementById('sXP').textContent, level: document.getElementById('sLevel').textContent,
          globalXP: raw.globalXP, bonusXP: raw.bonusXP, workshopXP: raw.workshopXP, gameXP: raw.gameXP
        };
      });
      check('XP survives a reload without double counting', afterReload.xp === '375' && afterReload.level === '4' && afterReload.globalXP === 375 && afterReload.bonusXP === 125 && afterReload.workshopXP === 210 && afterReload.gameXP === 40, JSON.stringify(afterReload));
      check('award-once checks have zero runtime errors', errors.length === 0, errors.join(' | '));
      await page.close();
    }

    // ---- Corrupt profile JSON: recover, explain, keep a copy -----------
    {
      const seed = { 'jvds-cookie-consent': 'accepted', 'jvds_profile': '{not json' };
      const { page, errors } = await openMe(browser, base, seed, MOBILE, { ignoreConsole: /Failed to load player profile/ });
      const rec = await page.evaluate(() => {
        const note = document.getElementById('profileRecoveryNotice');
        const before = { recovered: localStorage.getItem('jvds_profile_recovered'), at: localStorage.getItem('jvds_profile_recovered_at'), note: note ? note.textContent : '' };
        const pack = window.JVDS && window.JVDS.backpack ? window.JVDS.backpack.collect() : null;
        window.playerProfile.addXP(10, 'tool:recovered');
        return {
          note: before.note, recovered: before.recovered, at: before.at, hasPack: !!(pack && pack.keys && pack.keys.jvds_profile_recovered),
          level: window.playerProfile.state.level, xp: window.playerProfile.state.globalXP, saved: JSON.parse(localStorage.getItem('jvds_profile') || '{}').globalXP
        };
      });
      check('corrupt profile keeps a copy of the raw text', rec.recovered === '{not json' && !!rec.at, JSON.stringify({ raw: rec.recovered, at: rec.at }));
      check('corrupt profile shows a visible recovery notice', /could not read your saved profile/i.test(rec.note) && /fresh one/i.test(rec.note), rec.note);
      check('recovered profile copy is included in the backpack', rec.hasPack);
      check('fresh profile still works after recovery', rec.level === 1 && rec.xp === 10 && rec.saved === 10, JSON.stringify(rec));
      check('corrupt profile recovery has no page errors', errors.length === 0, errors.join(' | '));
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 600));
      const after = await page.evaluate(() => ({
        note: !!document.getElementById('profileRecoveryNotice'),
        xp: document.getElementById('sXP').textContent,
        recovered: localStorage.getItem('jvds_profile_recovered')
      }));
      check('after a save the fresh profile reloads without the notice and keeps the old copy', !after.note && after.xp === '10' && after.recovered === '{not json', JSON.stringify(after));
      await page.close();
    }

    // ---- Corrupt but valid JSON profile shapes -------------------------
    {
      const seed = {
        'jvds-cookie-consent': 'accepted',
        'jvds_profile': JSON.stringify({ globalXP: 'lots', completedWorkshops: 'oops', achievements: 5, questProgress: 'no', dailyActivity: null, weeklyActivity: 'x', bonusXP: 'NaN', xpSchema: 2 })
      };
      const { page, errors } = await openMe(browser, base, seed, MOBILE);
      const bad = await page.evaluate(() => ({
        level: document.getElementById('sLevel').textContent, xp: document.getElementById('sXP').textContent,
        ws: document.getElementById('sWorkshops').textContent, ach: document.getElementById('sAchievements').textContent,
        wsCount: document.getElementById('wsCount').textContent,
        nan: /NaN/.test(document.querySelector('.wrap') ? document.querySelector('.wrap').textContent : ''),
        num: (window.playerProfile.state.completedWorkshops.length === 0 && Array.isArray(window.playerProfile.state.achievements) && window.playerProfile.state.xpSchema === 2),
        overflow: document.documentElement.scrollWidth - window.innerWidth
      }));
      check('wrong-shaped profile fields are repaired instead of showing NaN', bad.level === '1' && bad.xp === '0' && bad.ws === '0' && bad.ach === '0' && !bad.nan && bad.num, JSON.stringify(bad));
      check('wrong-shaped profile has no page errors or overflow', errors.length === 0 && bad.overflow <= 2, errors.join(' | ') + ' overflow=' + bad.overflow);
      await page.close();
    }

    // ---- Corrupt creations ---------------------------------------------
    {
      const seed = {
        'jvds-cookie-consent': 'accepted',
        'jvds_pixel_keepsake': '{broken', 'jvds_palettes': '{"not":"array"}', 'jvds_story_slots': '{"not":"array"}',
        'jvds_level_autosave': JSON.stringify({ gridW: 'wide', layers: 'nope' }), 'jvds_gdd_last': '[1,2,3]',
        'jvds_my_arcade': '{broken', 'jvds_sound_auto': 'nope', 'echo-fruit-catch_best': '{broken',
        'jvds_game_lumo': '{"xp":"lots"}', 'jvds.project.test': '{"page":"javascript:alert(1)","title":"x"}'
      };
      const { page, errors } = await openMe(browser, base, seed, MOBILE);
      const bad = await page.evaluate(() => {
        const grid = document.getElementById('arcadeGrid');
        return {
          workCount: document.getElementById('arcadeCount').textContent,
          cards: document.querySelectorAll('#arcadeGrid .arcade-card').length,
          emptyText: grid ? grid.textContent : '',
          invite: getComputedStyle(document.getElementById('emptyInvite')).display,
          overflow: document.documentElement.scrollWidth - window.innerWidth
        };
      });
      check('corrupt creation saves are ignored, not shown as real work', bad.cards === 0 && /0 creations/.test(bad.workCount) && /Nothing saved yet/.test(bad.emptyText), JSON.stringify(bad));
      check('corrupt creation saves leave the empty invite visible with no errors', bad.invite === 'block' && errors.length === 0 && bad.overflow <= 2, errors.join(' | '));
      await page.close();
    }

    // ---- Add a project: .jvds bundles from both tools ------------------
    {
      const { page, errors } = await openMe(browser, base, { 'jvds-cookie-consent': 'accepted' }, MOBILE);
      const added = await page.evaluate(async () => {
        const input = document.getElementById('arcadeFile');
        async function send(name, text, type) {
          const dt = new DataTransfer();
          dt.items.add(new File([text], name, { type: type || '' }));
          input.files = dt.files;
          input.dispatchEvent(new Event('change'));
          await new Promise((r) => setTimeout(r, 400));
          return { msg: document.getElementById('arcadeMsg').textContent, count: window.MyWork.items().length, cards: [...document.querySelectorAll('#arcadeGrid .arcade-card')].map((c) => c.getAttribute('data-work-type')) };
        }
        const game = await send('moon-game.jvds', JSON.stringify({ app: 'jvds-tool-bundle', v: 2, tool: 'arcade-game-maker', name: 'Moon Game', project: { title: 'Moon Game' } }));
        const pixel = await send('sprite.jvds', JSON.stringify({ app: 'jvds-tool-bundle', v: 2, tool: 'pixel-studio', name: 'pixel project', project: { cW: 2, cH: 2, frames: [[new Array(16).fill(255)]], layers: [{ name: 'Layer 1' }] } }));
        const wrong = await send('notes.jvds', '{broken');
        const notProject = await send('backup.jvds', JSON.stringify({ app: 'jvds-my-stuff', v: 1, items: {} }));
        return { game, pixel, wrong, notProject };
      });
      check('My Studio adds an Arcade Game Maker .jvds bundle', /Added Moon Game/.test(added.game.msg) && added.game.count === 1 && added.game.cards.includes('game'), JSON.stringify(added.game));
      check('My Studio adds a Pixel Studio .jvds bundle', /Added pixel project/.test(added.pixel.msg) && added.pixel.count === 2 && added.pixel.cards.includes('sprite'), JSON.stringify(added.pixel));
      check('a broken or non-project .jvds file is explained and not added', /not a JVDS project/.test(added.wrong.msg) && /not a Pixel Studio or Arcade Game Maker project/.test(added.notProject.msg) && added.notProject.count === 2, JSON.stringify({ wrong: added.wrong.msg, np: added.notProject.msg, n: added.notProject.count }));
      check('add project has no runtime errors or overflow', errors.length === 0, errors.join(' | '));
      await page.close();
    }

    // ---- Backup export / restore and import overwrite ------------------
    {
      const { page, errors } = await openMe(browser, base, SEED, DESKTOP);
      const exported = await page.evaluate(async () => {
        let text = '', name = '';
        const realCreate = URL.createObjectURL.bind(URL);
        URL.createObjectURL = function (blob) { try { blob.text().then((t) => { text = t; }); } catch (e) {} return realCreate(blob); };
        const realClick = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () { name = this.download || ''; };
        window.exportBackup();
        for (let i = 0; i < 60 && !text; i++) await new Promise((r) => setTimeout(r, 50));
        HTMLAnchorElement.prototype.click = realClick;
        URL.createObjectURL = realCreate;
        return { name, text, last: localStorage.getItem('jvds_backpack_last') || '', msg: document.getElementById('backupMsg').textContent };
      });
      check('Download my backpack names and fills the file, and records the backup date', /my-jvds-backpack-.*\.json$/.test(exported.name) && /"format": "jvds-backpack"/.test(exported.text) && /"jvds_profile"/.test(exported.text) && /Ada/.test(exported.text) && !!exported.last, exported.name + ' ' + exported.msg);
      await page.close();

      const fresh = await openMe(browser, base, { 'jvds-cookie-consent': 'accepted', 'jvds_unrelated_note': 'keep me' }, DESKTOP);
      await fresh.page.evaluate((text) => {
        const file = new File([text], 'backpack.json', { type: 'application/json' });
        window.importBackup({ target: { files: [file] } });
      }, exported.text);
      await fresh.page.waitForNavigation({ timeout: 15000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 700));
      await fresh.page.waitForFunction(() => document.querySelector('[data-pf="creations"]'), { timeout: 10000 }).catch(() => {});
      const restored = await fresh.page.evaluate(() => ({
        name: document.getElementById('displayName').textContent,
        level: document.getElementById('sLevel').textContent, xp: document.getElementById('sXP').textContent,
        ws: document.getElementById('sWorkshops').textContent, streak: document.getElementById('sStreak').textContent,
        cards: document.querySelectorAll('#arcadeGrid .arcade-card').length,
        unrelated: localStorage.getItem('jvds_unrelated_note'),
        msg: document.getElementById('backupMsg').textContent || ''
      }));
      check('restored backpack brings back name, XP, streak, workshops and My Work', restored.name === 'Ada' && restored.xp === '275' && restored.level === '3' && restored.ws === '3' && restored.streak === '3' && restored.cards === 6, JSON.stringify(restored));
      check('backpack restore keeps unrelated saves on this device', restored.unrelated === 'keep me', String(restored.unrelated));
      const corrupt = await fresh.page.evaluate(async () => {
        const file = new File(['{not json'], 'broken.json', { type: 'application/json' });
        window.importBackup({ target: { files: [file] } });
        await new Promise((r) => setTimeout(r, 500));
        return { msg: document.getElementById('backupMsg').textContent || '', xp: document.getElementById('sXP').textContent };
      });
      check('corrupt backpack import explains the problem and changes nothing', /not a JVDS backpack, so nothing was changed/i.test(corrupt.msg) && corrupt.xp === '275', JSON.stringify(corrupt));
      check('backup and restore have no runtime errors', errors.length === 0 && fresh.errors.length === 0, errors.concat(fresh.errors).join(' | '));
      await fresh.page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }

  console.log(failures ? `\n${failures} FAILURE(S)` : '\nMy Studio improvements audit: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
