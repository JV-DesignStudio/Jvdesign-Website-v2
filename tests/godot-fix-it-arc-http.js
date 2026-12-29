#!/usr/bin/env node
/* godot-fix-it-arc page check (A3936). Run: node tests/godot-fix-it-arc-http.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PAGE = '/workshops/godot-fix-it-arc.html';
const STORAGE_KEY = 'jvds_godot_fixit_v1';
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif'
};

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const server = http.createServer((req, res) => {
    let url;
    try {
      url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch (e) {
      res.writeHead(400);
      return res.end('bad request');
    }
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end('missing ' + url);
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
    });
    fs.createReadStream(file).pipe(res);
  });

  server.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;

  let browser;
  try {
    browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

    for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const tag = '@' + vp.width;
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        const text = msg.text();
        if (/net::ERR|Failed to load resource/i.test(text)) return;
        errors.push('console: ' + text);
      });
      await page.setRequestInterception(true);
      page.on('request', (r) => {
        const u = r.url();
        if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) r.continue();
        else r.abort();
      });
      await page.setViewport(vp);
      if (typeof page.setBypassServiceWorker === 'function') await page.setBypassServiceWorker(true);

      async function navigate(url) {
        let r = null;
        for (let attempt = 0; attempt < 4; attempt++) {
          r = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null);
          if (r && r.status() === 200) return r;
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
        return r;
      }

      let resp = await navigate(base + PAGE);
      check('status 200 ' + tag, !!(resp && resp.status() === 200), 'status ' + (resp && resp.status()));

      await page.evaluate((key) => {
        try { localStorage.removeItem(key); } catch (e) {}
      }, STORAGE_KEY);
      resp = await navigate(base + PAGE);
      check('status 200 after reload ' + tag, !!(resp && resp.status() === 200), 'status ' + (resp && resp.status()));

      await page.waitForSelector('#fixitProgress', { timeout: 10000 }).catch(() => {});
      await page.waitForFunction(() => !!window.JVDSGodotFixIt, { timeout: 10000 }).catch(() => {});

      const api = await page.evaluate(() => {
        const g = window.JVDSGodotFixIt;
        if (!g) return { ok: false };
        const list = Array.isArray(g.challenges) ? g.challenges : [];
        return {
          ok: true,
          hasAnalyse: typeof g.analyse === 'function',
          storageKey: g.storageKey,
          count: list.length,
          challenges: list.map((c) => {
            const fixes = Array.isArray(c.fixes) ? c.fixes : [];
            const broken = typeof g.analyse === 'function' ? g.analyse(c.broken) : null;
            return {
              id: c.id,
              title: c.title,
              failure: c.failure,
              answer: c.answer,
              explain: c.explain,
              fixCount: fixes.length,
              fixedCode: fixes[c.answer],
              brokenReport: broken,
              fixedReport: typeof g.analyse === 'function' ? g.analyse(fixes[c.answer]) : null
            };
          })
        };
      });

      check('window.JVDSGodotFixIt exists ' + tag, api.ok);
      check('exposes analyse() ' + tag, api.ok && api.hasAnalyse);
      check('exposes storageKey jvds_godot_fixit_v1 ' + tag, api.storageKey === STORAGE_KEY, String(api.storageKey));
      check('has three challenges ' + tag, api.count === 3, String(api.count));

      if (api.ok) {
        api.challenges.forEach((c, i) => {
          const label = 'challenge ' + (i + 1) + ' (' + c.id + ') ' + tag;
          const broken = c.brokenReport;
          const matched = broken && Array.isArray(broken.failures)
            ? broken.failures.filter((f) => f.type === c.failure && typeof f.explain === 'string' && f.explain.length > 20)
            : [];
          check(label + ' broken code reports failure ' + c.failure, !!(broken && broken.ok === false && matched.length > 0));
          check(label + ' broken code reports only its own failure type', !!(broken && broken.failures.length > 0 && broken.failures.every((f) => f.type === c.failure)));
          check(label + ' has three fixes', c.fixCount === 3, String(c.fixCount));
          check(label + ' answer is a valid fix index', Number.isInteger(c.answer) && c.answer >= 0 && c.answer < 3, String(c.answer));
          check(label + ' correct fix clears all failures', !!(c.fixedReport && c.fixedReport.ok === true && c.fixedReport.failures.length === 0));
        });

        const initialProgress = await page.$eval('#fixitProgress', (el) => el.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
        check('progress starts at 0 of 3 fixed ' + tag, initialProgress === '0 of 3 fixed', initialProgress);

        const initialOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        check('no horizontal overflow on load ' + tag, initialOverflow <= 2, initialOverflow + 'px');

        for (let i = 0; i < api.challenges.length; i++) {
          const c = api.challenges[i];
          const cardSel = '[data-fixit-card="' + c.id + '"]';
          const checkSel = '.fixit-check[data-fixit-id="' + c.id + '"]';
          const fixSel = '.fixit-fix[data-fix-id="' + c.id + '"][data-fix-index="' + c.answer + '"]';

          const hasCheck = await page.$(checkSel);
          check(c.id + ' has Check the bug button ' + tag, !!hasCheck);
          const hasFix = await page.$(fixSel);
          check(c.id + ' has correct fix button ' + tag, !!hasFix);
          if (!hasCheck || !hasFix) continue;

          const before = await page.$eval('#fixitProgress', (el) => el.textContent.replace(/\s+/g, ' ').trim());
          check(c.id + ' progress before fix is ' + i + ' of 3 fixed ' + tag, before === i + ' of 3 fixed', before);

          await page.$eval(checkSel, (el) => el.click());
          const resultText = await page.$eval(cardSel + ' .fixit-result', (el) => el.textContent.replace(/\s+/g, ' ').trim());
          check(c.id + ' result names failure type and explains ' + tag, resultText.toLowerCase().includes(c.failure) && resultText.length > 20, resultText.slice(0, 70));

          const wrongIndex = (c.answer + 1) % 3;
          const wrongSel = '.fixit-fix[data-fix-id="' + c.id + '"][data-fix-index="' + wrongIndex + '"]';
          const hasWrong = await page.$(wrongSel);
          check(c.id + ' has a wrong fix option ' + tag, !!hasWrong);
          if (hasWrong) {
            await page.$eval(wrongSel, (el) => el.click());
            const wrongState = await page.evaluate((sel) => {
              const card = document.querySelector(sel);
              const result = card ? card.querySelector('.fixit-result') : null;
              return {
                fixed: !!(card && card.classList.contains('is-fixed')),
                result: result ? result.textContent.replace(/\s+/g, ' ').trim() : ''
              };
            }, cardSel);
            const stillBefore = await page.$eval('#fixitProgress', (el) => el.textContent.replace(/\s+/g, ' ').trim());
            check(c.id + ' wrong fix gives a gentle hint ' + tag, /not quite/i.test(wrongState.result) && wrongState.result.length > 20, wrongState.result.slice(0, 70));
            check(c.id + ' wrong fix keeps the card unsolved ' + tag, !wrongState.fixed && stillBefore === i + ' of 3 fixed', stillBefore);
          }

          await page.$eval(fixSel, (el) => el.click());
          const after = await page.$eval('#fixitProgress', (el) => el.textContent.replace(/\s+/g, ' ').trim());
          check(c.id + ' progress becomes ' + (i + 1) + ' of 3 fixed ' + tag, after === (i + 1) + ' of 3 fixed', after);

          const state = await page.evaluate((sel) => {
            const card = document.querySelector(sel);
            if (!card) return null;
            const code = card.querySelector('pre code');
            const result = card.querySelector('.fixit-result');
            return {
              fixedClass: card.classList.contains('is-fixed'),
              code: code ? code.textContent : '',
              result: result ? result.textContent.replace(/\s+/g, ' ').trim() : ''
            };
          }, cardSel);
          check(c.id + ' card marked is-fixed ' + tag, !!(state && state.fixedClass));
          check(c.id + ' code replaced with the repair ' + tag, !!(state && state.code === c.fixedCode));
          check(c.id + ' result clears the failure ' + tag, !!(state && /zero failures/i.test(state.result) && !state.result.toLowerCase().includes(c.failure)), state ? state.result.slice(0, 70) : '');
        }

        const storedIds = api.challenges.map((c) => c.id);
        const stored = await page.evaluate((key) => {
          const raw = localStorage.getItem(key);
          let parsed = null;
          try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { parsed = null; }
          return { raw, parsed };
        }, STORAGE_KEY);
        const list = Array.isArray(stored.parsed) ? stored.parsed : (stored.parsed && Array.isArray(stored.parsed.solved) ? stored.parsed.solved : []);
        const allSaved = storedIds.every((id) => list.indexOf(id) !== -1);
        check('solved ids saved in localStorage ' + STORAGE_KEY + ' ' + tag, allSaved, String(stored.raw));

        await navigate(base + PAGE);
        await page.waitForSelector('#fixitProgress', { timeout: 10000 }).catch(() => {});

        const persisted = await page.evaluate((ids) => {
          const raw = localStorage.getItem('jvds_godot_fixit_v1');
          let parsed = null;
          try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { parsed = null; }
          const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.solved) ? parsed.solved : []);
          const cards = ids.map((id) => {
            const card = document.querySelector('[data-fixit-card="' + id + '"]');
            return { id, fixed: !!(card && card.classList.contains('is-fixed')) };
          });
          const progress = document.querySelector('#fixitProgress');
          return {
            list,
            cards,
            progress: progress ? progress.textContent.replace(/\s+/g, ' ').trim() : ''
          };
        }, storedIds);

        check('solved ids persist after reload ' + tag, storedIds.every((id) => persisted.list.indexOf(id) !== -1), String(persisted.list));
        check('all cards still fixed after reload ' + tag, persisted.cards.every((c) => c.fixed), JSON.stringify(persisted.cards));
        check('progress says 3 of 3 fixed after reload ' + tag, persisted.progress === '3 of 3 fixed', persisted.progress);

        const outcome = await page.evaluate(() => !!document.querySelector('.ws-outcome'));
        check('outcome panel visible ' + tag, outcome);

        const finalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        check('no horizontal overflow ' + tag, finalOverflow <= 2, finalOverflow + 'px');

        const pageErrors = errors.filter((e) => e.startsWith('pageerror'));
        const consoleErrors = errors.filter((e) => e.startsWith('console'));
        check('no page errors ' + tag, pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
        check('no console errors ' + tag, consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));
      }

      await page.close();
    }
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  if (failures) {
    console.log('\n' + failures + ' FAILED for ' + PAGE);
    process.exit(1);
  }
  console.log('\nPASS: ' + PAGE + ' Fix-It arc');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
