#!/usr/bin/env node
// tests/stormcrest-royale-workshop-http.js
// Checks the Stormcrest Royale workshop page: metadata, page standard blocks,
// nine stages, responsive layout at 390 and 1440, progress saving, all four
// interactive labs and the five debugging challenges.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/stormcrest-royale-workshop.html';
const NEXT = 'godot-rally-workshop.html';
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
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setRequestInterception(true);
      page.on('request', (r) => r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.abort());
      await page.setViewport({ width, height: 900 });
      const resp = await page.goto(base + PAGE, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 600));
      const where = PAGE + ' @' + width;
      check('status 200 ' + where, resp && resp.status() === 200, 'status ' + (resp && resp.status()));
      const info = await page.evaluate(() => {
        const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
        const next = document.querySelector('.next-route[data-workshop-next]');
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        return {
          title: document.title,
          outcome: !!document.querySelector('.ws-outcome'),
          outcomeLabels: [...document.querySelectorAll('.ws-outcome dt')].map((el) => el.textContent.trim()),
          challenge: !!document.querySelector('.ws-challenge'),
          stuck: !!document.querySelector('.ws-stuck'),
          stuckItems: document.querySelectorAll('.ws-stuck-item').length,
          nextHref: next ? (next.querySelector('a.next-route-inner') || {}).getAttribute?.('href') : null,
          nextText: text(next),
          stages: document.querySelectorAll('article.step-card[id^="step-"]').length,
          checks: document.querySelectorAll('input[data-step-check]').length,
          checkpoints: document.querySelectorAll('.br-checkpoint').length,
          explains: document.querySelectorAll('textarea[data-explain]').length,
          advance: !!document.getElementById('advance'),
          canvases: [...document.querySelectorAll('.br-lab canvas')].map((c) => c.id),
          dbg: document.querySelectorAll('.dbg-card').length,
          finishHidden: !document.getElementById('finishBanner').classList.contains('show'),
          duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          metaEngine: (document.querySelector('meta[name="jvds-engine"]') || {}).content || '',
          needs: (document.querySelector('meta[name="jvds-needs"]') || {}).content || '',
          labOverflow: [...document.querySelectorAll('.br-lab')].some((el) => el.getBoundingClientRect().right > window.innerWidth + 2)
        };
      });
      check('title mentions Battle Royale FPS ' + where, /Battle Royale FPS/.test(info.title), info.title);
      check('Godot engine meta and install need ' + where, info.metaEngine === 'Godot' && info.needs === 'install');
      check('outcome panel with four labels ' + where, info.outcome && ['Your project', "You'll learn", 'Finish with', 'Then extend it'].every((l) => info.outcomeLabels.includes(l)), info.outcomeLabels.join(' | '));
      check('independent challenge block ' + where, info.challenge);
      check('stuck recovery with five items ' + where, info.stuck && info.stuckItems >= 5, 'items ' + info.stuckItems);
      check('next step href ' + where, info.nextHref === NEXT, String(info.nextHref));
      check('next step uses shared kicker ' + where, /Up next in the series/.test(info.nextText));
      check('nine stages and nine checks ' + where, info.stages === 9 && info.checks === 9, info.stages + ' / ' + info.checks);
      check('nine checkpoint quizzes and explain-it-back boxes ' + where, info.checkpoints === 9 && info.explains === 9, info.checkpoints + ' / ' + info.explains);
      check('advance section covers game feel, audio and settings ' + where, info.advance);
      check('four lab canvases ' + where, info.canvases.length === 4 && info.canvases.every(Boolean), info.canvases.join(','));
      check('five debugging challenges ' + where, info.dbg === 5, String(info.dbg));
      check('finish banner hidden before completion ' + where, info.finishHidden);
      check('no duplicate element ids ' + where, info.duplicateIds.length === 0, info.duplicateIds.join(','));
      check('no horizontal overflow ' + where, info.overflow <= 2, info.overflow + 'px');
      check('labs fit inside viewport ' + where, !info.labOverflow);
      check('no page errors ' + where, errors.length === 0, errors.slice(0, 2).join(' | '));

      if (width === 1440) {
        // Checkpoint gate: before answering, Stage done cannot be ticked.
        await page.evaluate(() => {
          const cb = document.querySelector('input[data-step-check="1"]');
          cb.click();
        });
        const locked = await page.evaluate(() => ({
          disabled: document.querySelector('input[data-step-check="1"]').disabled,
          checked: document.querySelector('input[data-step-check="1"]').checked
        }));
        check('stage checkbox is locked until its checkpoint quiz passes', locked.disabled && !locked.checked, JSON.stringify(locked));

        // Progress: answer all quizzes, write an explain-back note, tick all nine, reload, check restore, then reset.
        await page.evaluate(() => {
          document.querySelectorAll('.br-checkpoint').forEach((cp) => {
            const answer = cp.getAttribute('data-answer');
            const radio = cp.querySelector('input[type="radio"][value="' + answer + '"]');
            if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
          });
          const note = document.getElementById('br-explain-1');
          note.value = 'A mesh draws and a collider stops me falling.';
          note.dispatchEvent(new Event('input', { bubbles: true }));
          document.querySelectorAll('input[data-step-check]').forEach((cb) => cb.click());
        });
        await new Promise((r) => setTimeout(r, 150));
        const done = await page.evaluate(() => ({
          count: document.getElementById('brProgressCount').textContent,
          fill: document.getElementById('brProgressFill').style.width,
          banner: document.getElementById('finishBanner').classList.contains('show'),
          solved: document.querySelectorAll('.br-checkpoint.is-solved').length,
          stored: localStorage.getItem('jvds-stormcrest-royale-v1') || ''
        }));
        check('checkpoint quizzes unlock and mark solved', done.solved === 9, String(done.solved));
        check('all nine stages ticks show 9/9', /9 \/ 9/.test(done.count), done.count);
        check('progress bar reaches 100%', done.fill === '100%', done.fill);
        check('finish banner shows on completion', done.banner);
        check('progress saved in localStorage', done.stored.includes('"steps"') && done.stored.includes('9') && done.stored.includes('quizzes') && done.stored.includes('explain'), done.stored.slice(0, 80));
        await page.reload({ waitUntil: 'domcontentloaded' });
        await new Promise((r) => setTimeout(r, 500));
        const restored = await page.evaluate(() => ({
          checked: [...document.querySelectorAll('input[data-step-check]')].filter((cb) => cb.checked).length,
          count: document.getElementById('brProgressCount').textContent,
          banner: document.getElementById('finishBanner').classList.contains('show'),
          solved: document.querySelectorAll('.br-checkpoint.is-solved').length,
          explain: (document.getElementById('br-explain-1') || {}).value || ''
        }));
        check('progress restores after reload', restored.checked === 9 && /9 \/ 9/.test(restored.count) && restored.banner, JSON.stringify(restored));
        check('quizzes and explain-back restore after reload', restored.solved === 9 && /collider/.test(restored.explain), JSON.stringify(restored));
        await page.click('#brProgressReset');
        await new Promise((r) => setTimeout(r, 120));
        const reset = await page.evaluate(() => ({
          checked: [...document.querySelectorAll('input[data-step-check]')].filter((cb) => cb.checked).length,
          count: document.getElementById('brProgressCount').textContent,
          solved: document.querySelectorAll('.br-checkpoint.is-solved').length,
          disabled: document.querySelectorAll('input[data-step-check]:disabled').length,
          explain: (document.getElementById('br-explain-1') || {}).value || ''
        }));
        check('reset clears progress and checkpoints', reset.checked === 0 && /0 \/ 9/.test(reset.count) && reset.solved === 0 && reset.disabled === 9 && reset.explain === '', JSON.stringify(reset));

        // Weapon lab: change damage and hold fire.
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

        // AI lab: switch persona.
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

        // Storm lab: change radius and play.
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
        check('storm lab matches the game six-zone schedule', storm.zone === '1 / 6' && storm.total === '10:10', JSON.stringify(storm));

        // Loot lab: raise legendary weight.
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

        // Debug quiz: answer one correctly.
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
      }
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for ' + PAGE);
    process.exit(1);
  }
  console.log('\nPASS: ' + PAGE + ' workshop page standard and interactive labs');
})().catch((e) => { console.error(e); process.exit(1); });
