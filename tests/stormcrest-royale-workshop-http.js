#!/usr/bin/env node
// tests/stormcrest-royale-workshop-http.js
// Checks the split Stormcrest Royale workshop: the hub (outcome, teacher notes,
// course map, kit downloads, finish banner), nine stage pages (concept, snippet,
// practical test, checkpoint, previous/next and contents), the build labs page
// (four canvases) and the advance/debugging page (advance cards, five debug
// challenges). Also proves progress restores across pages under one key.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const HUB = '/workshops/stormcrest-royale-workshop.html';
const LABS = '/workshops/stormcrest-royale-labs.html';
const ADVANCE = '/workshops/stormcrest-royale-advance.html';
const stagePath = (n) => `/workshops/stormcrest-royale-stage-${n}.html`;
const STAGE_PATHS = Array.from({ length: 9 }, (_, i) => stagePath(i + 1));
const ALL_PAGES = [HUB, ...STAGE_PATHS, LABS, ADVANCE];
const NEXT = 'godot-rally-workshop.html';
const KEY = 'jvds-stormcrest-royale-v1';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon'
};

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(browser, base, width, { clearStorage = false } = {}) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort());
  if (clearStorage) {
    await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  }
  await page.setViewport({ width, height: 900 });
  return { page, errors };
}

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    // ---------- Every page at 390 and 1440 ----------
    for (const width of [390, 1440]) {
      for (const pagePath of ALL_PAGES) {
        const { page, errors } = await newPage(browser, base, width, { clearStorage: true });
        await page.goto(base + pagePath, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await wait(350);
        const where = pagePath + ' @' + width;
        const info = await page.evaluate(() => {
          const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
          const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
          const links = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
          const labRects = [...document.querySelectorAll('.br-lab')].map((el) => {
            const r = el.getBoundingClientRect();
            return { left: r.left, right: r.right, width: r.width };
          });
          return {
            title: document.title,
            h1s: [...document.querySelectorAll('h1')].map((el) => text(el)),
            bodyKey: document.body.getAttribute('data-steps-key') || '',
            total: document.body.getAttribute('data-workshop-total') || '',
            hasScript: [...document.scripts].some((s) => (s.src || '').includes('assets/js/stormcrest-workshop.js')),
            courseNav: !!document.querySelector('.br-course-nav'),
            courseNavLinks: [...document.querySelectorAll('.br-course-nav a')].map((a) => ({ text: text(a), href: a.getAttribute('href') })),
            progressText: text(document.querySelector('[data-progress-count]')),
            duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            labOverflow: labRects.some((r) => r.right > window.innerWidth + 2 || r.left < -2),
            labWidths: labRects.map((r) => Math.round(r.width)),
            links
          };
        });
        check('status 200 ' + where, !!info.title, 'loaded');
        check('page has one visible h1 ' + where, info.h1s.length === 1 && info.h1s[0].length > 3, info.h1s.join(' | '));
        check('page shares progress key and total ' + where, info.bodyKey === KEY && info.total === '9', info.bodyKey + ' / ' + info.total);
        check('page loads the shared workshop script ' + where, info.hasScript);
        check('course navigation present ' + where, info.courseNav && info.courseNavLinks.some((l) => /Contents/.test(l.text) && /stormcrest-royale-workshop\.html#course-map$/.test(l.href)) && info.courseNavLinks.some((l) => /Build labs/.test(l.text) && /stormcrest-royale-labs\.html$/.test(l.href)) && info.courseNavLinks.some((l) => /Advance and debugging/.test(l.text) && /stormcrest-royale-advance\.html$/.test(l.href)), JSON.stringify(info.courseNavLinks));
        check('course navigation shows shared progress ' + where, /0 \/ 9 stages done/.test(info.progressText), info.progressText);
        check('no duplicate element ids ' + where, info.duplicateIds.length === 0, info.duplicateIds.join(','));
        check('no horizontal overflow ' + where, info.overflow <= 2, info.overflow + 'px');
        if (pagePath === LABS) {
          check('labs fit inside viewport ' + where, !info.labOverflow && info.labWidths.length === 6 && info.labWidths.every((w) => w > 100), info.labWidths.join(','));
        }
        check('no page errors ' + where, errors.length === 0, errors.slice(0, 2).join(' | '));

        if (pagePath === HUB) {
          const hub = await page.evaluate(() => {
            const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
            const next = document.querySelector('.next-route[data-workshop-next]');
            return {
              title: document.title,
              outcome: !!document.querySelector('.ws-outcome'),
              outcomeLabels: [...document.querySelectorAll('.ws-outcome dt')].map((el) => text(el)),
              stuck: !!document.querySelector('.ws-stuck'),
              stuckItems: document.querySelectorAll('.ws-stuck-item').length,
              nextHref: next ? (next.querySelector('a.next-route-inner') || {}).getAttribute?.('href') : null,
              nextText: text(next),
              finishHidden: !document.getElementById('finishBanner').classList.contains('show'),
              progress: text(document.getElementById('brProgressCount')),
              progressFill: document.getElementById('brProgressFill').style.width || '0%',
              courseCards: [...document.querySelectorAll('#course-map a.br-course-card')].map((a) => a.getAttribute('href')),
              stageCards: document.querySelectorAll('#course-map a.br-course-card[data-stage-link]').length,
              demos: [...document.querySelectorAll('a[href="demos/stormcrest-royale/index.html"]')].length,
              teacherNotes: !!document.querySelector('#teacher-notes') && /Teacher notes/.test(text(document.querySelector('#teacher-notes'))),
              sessions: document.querySelectorAll('#how .br-session').length,
              gallery: [...document.querySelectorAll('#demo .br-shot img')].map((img) => img.getAttribute('src')),
              kitLinks: [...document.querySelectorAll('#kit a[href]')].map((a) => a.getAttribute('href')),
              starterLinks: [...document.querySelectorAll('a[href="../battle-royale-starter.zip"]')].map((a) => a.hasAttribute('download')),
              checkpointLinks: [...document.querySelectorAll('a[href*="battle-royale-checkpoint-"]')].map((a) => a.getAttribute('href')),
              labCanvases: document.querySelectorAll('.br-lab canvas').length,
              dbgCards: document.querySelectorAll('.dbg-card').length,
              hasCourseMap: !!document.getElementById('course-map'),
              metaEngine: (document.querySelector('meta[name="jvds-engine"]') || {}).content || '',
              needs: (document.querySelector('meta[name="jvds-needs"]') || {}).content || ''
            };
          });
          check('hub title mentions Battle Royale FPS ' + where, /Battle Royale FPS/.test(hub.title), hub.title);
          check('hub Godot engine meta and install need ' + where, hub.metaEngine === 'Godot' && hub.needs === 'install');
          check('hub outcome panel with four labels ' + where, hub.outcome && ['Your project', "You'll learn", 'Finish with', 'Then extend it'].every((l) => hub.outcomeLabels.includes(l)), hub.outcomeLabels.join(' | '));
          check('hub recovery block with five items ' + where, hub.stuck && hub.stuckItems >= 5, 'items ' + hub.stuckItems);
          check('hub next step href and shared kicker ' + where, hub.nextHref === NEXT && /Up next in the series/.test(hub.nextText), String(hub.nextHref));
          check('hub finish banner hidden before completion ' + where, hub.finishHidden);
          check('hub progress starts at 0/9 ' + where, /0 \/ 9/.test(hub.progress), hub.progress);
          check('hub course map links all nine stage pages ' + where, hub.hasCourseMap && hub.stageCards === 9 && [1,2,3,4,5,6,7,8,9].every((n) => hub.courseCards.includes('stormcrest-royale-stage-' + n + '.html')), hub.courseCards.join(','));
          check('hub course map links labs and advance ' + where, hub.courseCards.includes('stormcrest-royale-labs.html') && hub.courseCards.includes('stormcrest-royale-advance.html'));
          check('hub has demo section and play link ' + where, hub.demos >= 1);
          check('hub has time sessions and teacher notes ' + where, hub.sessions === 4 && hub.teacherNotes, 'sessions ' + hub.sessions);
          check('hub kit has starter downloads and nine checkpoint zips ' + where, hub.starterLinks.length >= 2 && hub.starterLinks.every(Boolean) && new Set(hub.checkpointLinks).size === 9 && hub.kitLinks.some((h) => /godot-lab\/index\.html\?project=stormcrest-royale/.test(h || '')), hub.kitLinks.join(','));
          check('hub points to separate labs and debugging pages ' + where, hub.labCanvases === 0 && hub.dbgCards === 0);
          check('hub gallery shows refreshed menu, gameplay, map, lobby and skins screenshots ' + where, ['menu.webp', 'gameplay.webp', 'map.webp', 'lobby.webp', 'skins.webp'].every((f) => hub.gallery.some((src) => (src || '').endsWith('/' + f))), hub.gallery.join(','));
          check('hub links the browser demo ' + where, info.links.some((h) => h === 'demos/stormcrest-royale/index.html'));
          check('hub links the empty TODO starter ' + where, info.links.some((h) => h === '../battle-royale-empty-starter.zip'));
        } else if (STAGE_PATHS.includes(pagePath)) {
          const n = Number(pagePath.match(/stage-(\d+)\.html$/)[1]);
          const st = await page.evaluate((n) => {
            const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
            const art = document.querySelector('article.step-card.br-stage');
            const prev = document.querySelector('.br-stage-pager .br-lesson-prev');
            const next = document.querySelector('.br-stage-pager .br-lesson-next');
            const contents = document.querySelector('.br-stage-pager .br-lesson-contents');
            const dl = document.querySelector('.br-stage-download a');
            const cp = document.querySelector('.br-checkpoint');
            return {
              stages: document.querySelectorAll('article.step-card[id^="step-"]').length,
              cardId: art && art.id,
              dataStep: art && art.getAttribute('data-step'),
              h1: text(document.querySelector('h1.br-stage-title')),
              checks: document.querySelectorAll('input[data-step-check]').length,
              checkNum: (document.querySelector('input[data-step-check]') || {}).getAttribute?.('data-step-check'),
              checkpoints: document.querySelectorAll('.br-checkpoint').length,
              checkpointNum: cp && cp.getAttribute('data-checkpoint'),
              checkpointAnswer: cp && cp.getAttribute('data-answer'),
              explains: document.querySelectorAll('textarea[data-explain]').length,
              explainNum: (document.querySelector('textarea[data-explain]') || {}).getAttribute?.('data-explain'),
              practical: document.querySelectorAll('.br-test').length,
              snippets: document.querySelectorAll('.br-code-wrap').length,
              checkpointLink: dl ? dl.getAttribute('href') : '',
              checkpointDownload: dl ? dl.hasAttribute('download') : false,
              prevHref: prev && prev.getAttribute('href'),
              prevText: text(prev),
              nextHref: next && next.getAttribute('href'),
              nextText: text(next),
              contentsHref: contents && contents.getAttribute('href'),
              contentsText: text(contents),
              outcome: !!document.querySelector('.ws-outcome'),
              stuck: !!document.querySelector('.ws-stuck'),
              nextRoute: !!document.querySelector('.next-route')
            };
          }, n);
          const expectPrev = n > 1 ? 'stormcrest-royale-stage-' + (n - 1) + '.html' : 'stormcrest-royale-workshop.html#course-map';
          const expectNext = n < 9 ? 'stormcrest-royale-stage-' + (n + 1) + '.html' : 'stormcrest-royale-advance.html';
          check('stage ' + n + ' renders exactly one stage ' + where, st.stages === 1 && st.cardId === 'step-' + n && st.dataStep === String(n), st.cardId + ' / ' + st.dataStep);
          check('stage ' + n + ' has a stage title ' + where, st.h1.length > 3, st.h1);
          check('stage ' + n + ' has one verified snippet, practical test and checkpoint ' + where, st.snippets >= 1 && st.practical >= 1 && st.checkpoints === 1 && st.checkpointNum === String(n) && !!st.checkpointAnswer && st.explains === 1 && st.explainNum === String(n), JSON.stringify({ snippets: st.snippets, practical: st.practical, checkpoints: st.checkpoints }));
          check('stage ' + n + ' has one stage checkbox ' + where, st.checks === 1 && st.checkNum === String(n), st.checkNum);
          check('stage ' + n + ' keeps the checkpoint download link ' + where, st.checkpointLink === '../battle-royale-checkpoint-' + n + '.zip' && st.checkpointDownload, st.checkpointLink);
          check('stage ' + n + ' previous/next/contents links ' + where, st.prevHref === expectPrev && st.nextHref === expectNext && st.contentsHref === 'stormcrest-royale-workshop.html#course-map' && st.prevText.length > 3 && st.nextText.length > 3 && /Contents/.test(st.contentsText), JSON.stringify({ prev: st.prevHref, next: st.nextHref, contents: st.contentsHref }));
          check('stage ' + n + ' carries outcome, recovery and next blocks ' + where, st.outcome && st.stuck && st.nextRoute);
        } else if (pagePath === LABS) {
          const labs = await page.evaluate(() => ({
            sections: document.querySelectorAll('.br-lab').length,
            canvases: [...document.querySelectorAll('.br-lab canvas')].map((c) => c.id),
            hasHeading: /try the systems/i.test(document.querySelector('h1').textContent)
          }));
          check('labs page has six lab canvases ' + where, labs.sections === 6 && ['wpn-canvas', 'ai-canvas', 'storm-canvas', 'loot-canvas', 'mastery-canvas', 'lobby-canvas'].every((id) => labs.canvases.includes(id)), labs.canvases.join(','));
          check('labs page heading ' + where, labs.hasHeading);
          const labCopy = await page.evaluate(() => ({
            mastery: !!document.getElementById('lab-mastery'),
            lobby: !!document.getElementById('lab-lobby'),
            skinButtons: document.querySelectorAll('.br-skin-btn').length,
            compiled: document.querySelectorAll('#lab-mastery code, #lab-lobby code').length
          }));
          check('labs page adds weapon mastery and classroom lobby labs ' + where, labCopy.mastery && labCopy.lobby && labCopy.skinButtons === 5 && labCopy.compiled >= 4, JSON.stringify(labCopy));
        } else if (pagePath === ADVANCE) {
          const adv = await page.evaluate(() => ({
            advance: !!document.getElementById('advance'),
            inside: !!document.getElementById('inside-the-code'),
            debug: !!document.getElementById('debug-challenges'),
            dbg: document.querySelectorAll('.dbg-card').length,
            cards: document.querySelectorAll('.br-walk-card').length,
            cardTitles: [...document.querySelectorAll('.br-walk-card h3')].map((el) => el.textContent.trim()).join(' | ')
          }));
          check('advance page covers inside the code, game feel, audio, settings and debugging ' + where, adv.advance && adv.inside && adv.debug && adv.cards >= 19 && adv.dbg === 5, JSON.stringify({ cards: adv.cards, dbg: adv.dbg }));
          check('advance page covers fixed scopes, Target Range, Bot Lobby and fair spawns ' + where, ['Fixed scopes and ADS viewmodel', 'Target Range training area', 'Bot Lobby settings', 'Fair spawns'].every((t) => adv.cardTitles.includes(t)), adv.cardTitles);
        }
        await page.close();
      }
    }

    // ---------- Labs interactivity at 1440 ----------
    {
      const { page, errors } = await newPage(browser, base, 1440, { clearStorage: true });
      await page.goto(base + LABS, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(500);
      await page.evaluate(() => {
        const el = document.getElementById('wpn-damage');
        el.value = '40';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        document.getElementById('wpn-fire-btn').scrollIntoView({ block: 'center' });
      });
      const dps = await page.evaluate(() => document.getElementById('wpn-dps').textContent);
      check('weapon lab recalculates DPS', dps === '320', 'dps ' + dps);
      await page.evaluate(() => {
        document.getElementById('wpn-fire-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      });
      await page.waitForFunction(() => /Shots fired: [1-9]/.test(document.getElementById('wpn-live').textContent), { timeout: 5000 }).catch(() => {});
      await page.evaluate(() => {
        window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      });
      const live = await page.evaluate(() => document.getElementById('wpn-live').textContent);
      const shots = Number((live.match(/Shots fired: (\d+)/) || [])[1] || 0);
      check('weapon lab fires shots', shots >= 1, live);
      const wpnExtended = await page.evaluate(() => {
        const set = (id, v) => { const el = document.getElementById(id); el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); };
        set('wpn-range', 100);
        set('wpn-distance', 100);
        set('wpn-falloff', 80);
        const effFar = document.getElementById('wpn-effective').textContent;
        set('wpn-distance', 10);
        const effNear = document.getElementById('wpn-effective').textContent;
        set('wpn-reload', 2.5);
        return {
          effFar, effNear,
          reload: document.getElementById('wpn-reload-stat').textContent,
          hasRange: !!document.getElementById('wpn-range'),
          hasFalloff: !!document.getElementById('wpn-falloff'),
          hasDistance: !!document.getElementById('wpn-distance')
        };
      });
      check('weapon lab models range, distance falloff and reload', wpnExtended.hasRange && wpnExtended.hasFalloff && wpnExtended.hasDistance && Number(wpnExtended.effFar) < Number(wpnExtended.effNear) && /2.5/.test(wpnExtended.reload), JSON.stringify(wpnExtended));

      await page.evaluate(() => {
        const btn = document.querySelector('.ai-persona[data-persona="defensive"]');
        btn.scrollIntoView({ block: 'center' });
        btn.click();
      });
      await page.waitForFunction(() => /Keeps its distance/.test(document.getElementById('ai-desc').textContent), { timeout: 4000 }).catch(() => {});
      const ai = await page.evaluate(() => ({
        desc: document.getElementById('ai-desc').textContent,
        active: document.querySelector('.ai-persona.is-active')?.getAttribute('data-persona'),
        state: document.getElementById('ai-state').textContent
      }));
      check('AI lab switches personality', ai.active === 'defensive' && /Keeps its distance/.test(ai.desc) && ai.state.length > 0, JSON.stringify(ai));
      const aiCover = await page.evaluate(() => ({
        desc: document.querySelector('#lab-ai .br-lab-desc').textContent,
        canvas: !!document.getElementById('ai-canvas')
      }));
      check('AI lab describes and shows cover blocks', /cover/i.test(aiCover.desc) && aiCover.canvas, JSON.stringify(aiCover));

      await page.evaluate(() => {
        const el = document.getElementById('storm-start');
        el.value = '60';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        document.getElementById('storm-play-btn').scrollIntoView({ block: 'center' });
        document.getElementById('storm-play-btn').click();
      });
      await page.waitForFunction(() => document.getElementById('storm-play-btn').textContent === 'Pause' && document.getElementById('storm-radius').textContent === '60 m', { timeout: 5000 }).catch(() => {});
      const storm = await page.evaluate(() => ({
        radius: document.getElementById('storm-radius').textContent,
        play: document.getElementById('storm-play-btn').textContent,
        phase: document.getElementById('storm-phase').textContent,
        total: document.getElementById('storm-total').textContent,
        zone: document.getElementById('storm-zone').textContent
      }));
      check('storm lab updates radius and plays', storm.radius === '60 m' && storm.play === 'Pause' && storm.total.length > 2, JSON.stringify(storm));
      check('storm lab matches the game six-zone schedule', storm.zone === '1 / 6' && storm.total === '8:57', JSON.stringify(storm));

      await page.evaluate(() => {
        const el = document.getElementById('loot-legendary');
        el.value = '50';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const loot = await page.evaluate(() => ({
        leg: document.getElementById('loot-legendary-chance').textContent,
        rolls: document.getElementById('loot-rolls').textContent,
        types: ['weapon', 'ammo', 'medkit', 'bandage', 'shield'].filter((id) => !!document.getElementById('loot-' + id))
      }));
      const legPct = parseFloat(loot.leg);
      check('loot lab recalculates rarity odds', legPct > 20 && /500 drops/.test(loot.rolls), JSON.stringify(loot));
      check('loot lab exposes the five exact game item types', loot.types.length === 5, loot.types.join(','));

      // Weapon mastery and skin picker lab
      await page.evaluate(() => {
        const sel = document.getElementById('mastery-weapon');
        sel.value = 'ar';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        const pts = document.getElementById('mastery-points');
        pts.value = '900';
        pts.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const mastery = await page.evaluate(() => ({
        level: document.getElementById('mastery-level').textContent,
        unlocked: document.getElementById('mastery-unlocked').textContent,
        active: document.getElementById('mastery-active').textContent,
        next: document.getElementById('mastery-next').textContent,
        gilded: document.querySelector('.br-skin-btn[data-skin="gilded"]').disabled,
        crimson: document.querySelector('.br-skin-btn[data-skin="crimson"]').disabled,
        arctic: document.querySelector('.br-skin-btn[data-skin="arctic"]').disabled,
        storm: document.querySelector('.br-skin-btn[data-skin="storm"]').disabled
      }));
      check('mastery lab unlocks skins at the real weapon thresholds', mastery.level === '3 / 5' && mastery.unlocked === '3 / 5' && !mastery.gilded && !mastery.crimson && mastery.arctic && mastery.storm && /Arctic Camo/.test(mastery.next) && /600 more/.test(mastery.next), JSON.stringify(mastery));
      await page.evaluate(() => { document.querySelector('.br-skin-btn[data-skin="crimson"]').click(); });
      const masteryPick = await page.evaluate(() => ({ active: document.getElementById('mastery-active').textContent }));
      check('mastery lab equips an unlocked skin', masteryPick.active === 'Crimson Edge', JSON.stringify(masteryPick));
      await page.evaluate(() => {
        const pts = document.getElementById('mastery-points');
        pts.value = '2600';
        pts.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const masteryMax = await page.evaluate(() => ({
        level: document.getElementById('mastery-level').textContent,
        next: document.getElementById('mastery-next').textContent,
        storm: document.querySelector('.br-skin-btn[data-skin="storm"]').disabled
      }));
      check('mastery lab reaches level 5 and unlocks Stormforged', masteryMax.level === '5 / 5' && !masteryMax.storm && /All five skins unlocked/.test(masteryMax.next), JSON.stringify(masteryMax));
      await page.evaluate(() => { document.getElementById('mastery-reset-btn').click(); });
      const masteryReset = await page.evaluate(() => ({
        level: document.getElementById('mastery-level').textContent,
        active: document.getElementById('mastery-active').textContent,
        next: document.getElementById('mastery-next').textContent
      }));
      check('mastery lab resets to Standard at 0 points', masteryReset.level === '1 / 5' && masteryReset.active === 'Standard' && /Gilded/.test(masteryReset.next), JSON.stringify(masteryReset));

      // Classroom lobby simulator
      await page.evaluate(() => {
        document.getElementById('lobby-code-input').value = 'ROOM7';
        document.getElementById('lobby-name-input').value = 'Ms Reed';
        document.getElementById('lobby-create-btn').click();
        document.getElementById('lobby-join-btn').click();
        document.getElementById('lobby-join-btn').click();
      });
      const lobbyCreated = await page.evaluate(() => ({
        status: document.getElementById('lobby-status').textContent,
        room: document.getElementById('lobby-room-code').textContent,
        count: document.getElementById('lobby-player-count').textContent,
        link: document.getElementById('lobby-link').textContent,
        players: document.querySelectorAll('#lobby-players li').length,
        seed: document.getElementById('lobby-seed').textContent,
        startDisabled: document.getElementById('lobby-start-btn').disabled,
        finishDisabled: document.getElementById('lobby-finish-btn').disabled
      }));
      check('classroom lobby lab creates a room and joins classmates', lobbyCreated.room === 'ROOM7' && lobbyCreated.count === '3' && lobbyCreated.players === 3 && lobbyCreated.link === '?room=ROOM7' && /ROOM7/.test(lobbyCreated.status) && /joined/.test(lobbyCreated.status) && lobbyCreated.seed === '-' && !lobbyCreated.startDisabled && lobbyCreated.finishDisabled, JSON.stringify(lobbyCreated));
      await page.evaluate(() => { document.getElementById('lobby-start-btn').click(); });
      const lobbyStarted = await page.evaluate(() => ({
        status: document.getElementById('lobby-status').textContent,
        seed: document.getElementById('lobby-seed').textContent,
        startDisabled: document.getElementById('lobby-start-btn').disabled,
        finishDisabled: document.getElementById('lobby-finish-btn').disabled
      }));
      check('classroom lobby lab starts a seeded shared match', /Match started/.test(lobbyStarted.status) && /^\d+$/.test(lobbyStarted.seed) && lobbyStarted.startDisabled && !lobbyStarted.finishDisabled, JSON.stringify(lobbyStarted));
      await page.evaluate(() => { document.getElementById('lobby-finish-btn').click(); });
      const lobbyFinished = await page.evaluate(() => ({
        status: document.getElementById('lobby-status').textContent,
        rows: document.querySelectorAll('#lobby-standings li').length,
        first: (document.querySelector('#lobby-standings li') || {}).textContent || ''
      }));
      check('classroom lobby lab fills the class leaderboard on finish', lobbyFinished.rows === 3 && /#1 /.test(lobbyFinished.first) && /Round finished/.test(lobbyFinished.status), JSON.stringify(lobbyFinished));
      await page.evaluate(() => { document.getElementById('lobby-reset-btn').click(); });
      const lobbyReset = await page.evaluate(() => ({
        status: document.getElementById('lobby-status').textContent,
        room: document.getElementById('lobby-room-code').textContent,
        count: document.getElementById('lobby-player-count').textContent,
        seed: document.getElementById('lobby-seed').textContent
      }));
      check('classroom lobby lab resets cleanly', /No room yet/.test(lobbyReset.status) && lobbyReset.room === '-' && lobbyReset.count === '0' && lobbyReset.seed === '-', JSON.stringify(lobbyReset));
      check('labs page has no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // ---------- Debugging quiz at 1440 ----------
    {
      const { page, errors } = await newPage(browser, base, 1440, { clearStorage: true });
      await page.goto(base + ADVANCE, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(400);
      await page.evaluate(() => {
        const card = document.querySelector('.dbg-card[data-dbg="dbg-1"]');
        const sel = card.querySelector('.dbg-blank');
        sel.value = 'auto_held';
        card.querySelector('.dbg-check-btn').click();
      });
      const dbg = await page.evaluate(() => {
        const card = document.querySelector('.dbg-card[data-dbg="dbg-1"]');
        return {
          solved: card.classList.contains('is-solved'),
          fb: card.querySelector('.dbg-feedback').textContent,
          cls: card.querySelector('.dbg-feedback').className
        };
      });
      check('debug challenge accepts correct fix', dbg.solved && /Correct/.test(dbg.fb) && /ok/.test(dbg.cls), JSON.stringify(dbg));
      check('advance page has no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // ---------- Progress restores across pages (one shared key) ----------
    {
      const { page, errors } = await newPage(browser, base, 1440);
      await page.goto(base + HUB, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await page.goto(base + stagePath(1), { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(300);
      const locked = await page.evaluate(() => {
        const cb = document.querySelector('input[data-step-check="1"]');
        cb.click();
        return { disabled: cb.disabled, checked: cb.checked, count: document.querySelector('[data-progress-count]').textContent };
      });
      check('stage checkbox is locked until its checkpoint quiz passes', locked.disabled && !locked.checked && /0 \/ 9/.test(locked.count), JSON.stringify(locked));

      await page.evaluate(() => {
        const cp = document.querySelector('.br-checkpoint[data-checkpoint="1"]');
        const answer = cp.getAttribute('data-answer');
        const radio = cp.querySelector('input[type="radio"][value="' + answer + '"]');
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
        const note = document.getElementById('br-explain-1');
        note.value = 'A mesh draws and a collider stops me falling.';
        note.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('input[data-step-check="1"]').click();
      });
      await wait(120);
      const done1 = await page.evaluate(() => ({
        checked: document.querySelector('input[data-step-check="1"]').checked,
        count: document.querySelector('[data-progress-count]').textContent,
        fill: document.querySelector('[data-progress-fill]').style.width,
        solved: document.querySelectorAll('.br-checkpoint.is-solved').length,
        stored: localStorage.getItem('jvds-stormcrest-royale-v1') || ''
      }));
      check('checkpoint quiz unlocks and marks the stage done', done1.solved === 1 && done1.checked && /1 \/ 9 stages done/.test(done1.count), JSON.stringify(done1).slice(0, 240));
      check('stage progress saves in localStorage', done1.stored.includes('"steps":[1]') && done1.stored.includes('"quizzes"') && done1.stored.includes('collider') && done1.stored.includes('explain'), done1.stored.slice(0, 120));

      await page.reload({ waitUntil: 'domcontentloaded' });
      await wait(300);
      const restored1 = await page.evaluate(() => ({
        checked: document.querySelector('input[data-step-check="1"]').checked,
        count: document.querySelector('[data-progress-count]').textContent,
        solved: document.querySelectorAll('.br-checkpoint.is-solved').length,
        explain: (document.getElementById('br-explain-1') || {}).value || ''
      }));
      check('progress restores after reload on the stage page', restored1.checked && /1 \/ 9 stages done/.test(restored1.count) && restored1.solved === 1 && /collider/.test(restored1.explain), JSON.stringify(restored1));

      await page.goto(base + HUB, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(300);
      const hubRestored = await page.evaluate(() => ({
        count: document.getElementById('brProgressCount').textContent,
        fill: document.getElementById('brProgressFill').style.width,
        nav: document.querySelector('[data-progress-count]').textContent,
        cardDone: document.querySelector('#course-map a[data-stage-link="1"]').classList.contains('is-done'),
        banner: document.getElementById('finishBanner').classList.contains('show')
      }));
      check('progress restores on the hub and marks the course map', /1 \/ 9/.test(hubRestored.count) && /1 \/ 9/.test(hubRestored.nav) && hubRestored.fill !== '0%' && hubRestored.cardDone && !hubRestored.banner, JSON.stringify(hubRestored));

      await page.goto(base + stagePath(2), { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(300);
      const stage2Initial = await page.evaluate(() => ({
        count: document.querySelector('[data-progress-count]').textContent,
        checked: document.querySelector('input[data-step-check="2"]').checked,
        disabled: document.querySelector('input[data-step-check="2"]').disabled
      }));
      check('second stage shares progress and starts unchecked', /1 \/ 9/.test(stage2Initial.count) && !stage2Initial.checked && stage2Initial.disabled, JSON.stringify(stage2Initial));

      await page.goto(base + HUB, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(300);
      await page.click('#brProgressReset');
      await wait(120);
      const reset = await page.evaluate(() => ({
        count: document.getElementById('brProgressCount').textContent,
        nav: document.querySelector('[data-progress-count]').textContent,
        fill: document.getElementById('brProgressFill').style.width || '0%',
        cardsDone: document.querySelectorAll('#course-map a.br-course-card.is-done').length,
        banner: document.getElementById('finishBanner').classList.contains('show'),
        stored: localStorage.getItem('jvds-stormcrest-royale-v1') || ''
      }));
      check('reset clears progress from the hub', /0 \/ 9/.test(reset.count) && /0 \/ 9/.test(reset.nav) && reset.fill === '0%' && reset.cardsDone === 0 && !reset.banner, JSON.stringify(reset).slice(0, 240));

      await page.goto(base + stagePath(1), { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(300);
      const resetStage = await page.evaluate(() => ({
        checked: document.querySelector('input[data-step-check="1"]').checked,
        disabled: document.querySelector('input[data-step-check="1"]').disabled,
        solved: document.querySelectorAll('.br-checkpoint.is-solved').length,
        explain: (document.getElementById('br-explain-1') || {}).value || ''
      }));
      check('reset clears the stage checkbox, quiz and note', !resetStage.checked && resetStage.disabled && resetStage.solved === 0 && resetStage.explain === '', JSON.stringify(resetStage));

      // Complete all nine stages through the real UI, one page at a time.
      for (let n = 1; n <= 9; n++) {
        await page.goto(base + stagePath(n), { waitUntil: 'domcontentloaded', timeout: 30000 });
        await wait(220);
        await page.evaluate((n) => {
          const cp = document.querySelector('.br-checkpoint[data-checkpoint="' + n + '"]');
          const answer = cp.getAttribute('data-answer');
          const radio = cp.querySelector('input[type="radio"][value="' + answer + '"]');
          radio.checked = true;
          radio.dispatchEvent(new Event('change', { bubbles: true }));
          document.querySelector('input[data-step-check="' + n + '"]').click();
        }, n);
        await wait(60);
        const count = await page.$eval('[data-progress-count]', (el) => el.textContent);
        check('stage ' + n + ' ticks and updates shared progress', new RegExp(n + ' / 9 stages done').test(count), count);
      }
      await page.goto(base + HUB, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await wait(300);
      const allDone = await page.evaluate(() => ({
        count: document.getElementById('brProgressCount').textContent,
        nav: document.querySelector('[data-progress-count]').textContent,
        fill: document.getElementById('brProgressFill').style.width,
        banner: document.getElementById('finishBanner').classList.contains('show'),
        cardsDone: document.querySelectorAll('#course-map a.br-course-card.is-done').length
      }));
      check('all nine stages show 9/9, 100%, finish banner and course map ticks', /9 \/ 9/.test(allDone.count) && /9 \/ 9/.test(allDone.nav) && allDone.fill === '100%' && allDone.banner && allDone.cardsDone === 9, JSON.stringify(allDone));
      await page.click('#brProgressReset');
      await wait(120);
      const resetAgain = await page.evaluate(() => ({
        count: document.getElementById('brProgressCount').textContent,
        banner: document.getElementById('finishBanner').classList.contains('show')
      }));
      check('final reset clears 9/9 and hides the finish banner', /0 \/ 9/.test(resetAgain.count) && !resetAgain.banner, JSON.stringify(resetAgain));
      check('progress flow has no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for Stormcrest Royale split workshop');
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest Royale hub, nine stages, labs, advance and cross-page progress');
})().catch((e) => { console.error(e); process.exit(1); });
