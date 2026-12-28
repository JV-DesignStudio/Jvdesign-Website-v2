#!/usr/bin/env node
/* tests/workshop-signature.js (A3934)
 * Covers the five signature studio touches:
 *   1. Family Fridge finish card (client-side PNG + SVG, no account, no network)
 *   2. Grown-Up's 2-Minute Brief (collapsible details at Episode 1)
 *   3. See It in the Wild (playable pages and sheets)
 *   4. Pack for the Road zip (offline-first)
 *   5. Break It on Purpose micro-box (before the Pip stage)
 * Checks the reusable components, the stamping script, the zip builder and the
 * pilot workshop (workshops/js-flappy-workshop.html) at 390, 768 and 1440.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const { spawnSync } = require('child_process');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const PILOT = 'workshops/js-flappy-workshop.html';
const PILOT_ID = 'js-flappy-workshop';
const CSS_REL = 'assets/css/workshop-signature.css';
const JS_REL = 'assets/js/workshop-signature.js';
const ZIP_REL = 'downloads/road-packs/js-flappy-workshop-road-pack.zip';

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

function readZip(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('no end of central directory');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error('bad central header');
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOffset = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nameLen);
    if (buf.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('bad local header for ' + name);
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + lNameLen + lExtraLen;
    const raw = buf.slice(start, start + compSize);
    entries[name] = method === 8 ? zlib.inflateRawSync(raw) : raw;
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function staticChecks() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshop-signature.json'), 'utf8'));
  const entry = (data.workshops || []).find((w) => w.id === PILOT_ID);
  check('config lists the pilot workshop', !!entry);
  check('config defines all five touches', !!(entry && entry.grownUpBrief && entry.seeInTheWild && entry.roadPack && entry.breakIt));
  check('config lists at least three See It in the Wild links', !!(entry && entry.seeInTheWild && entry.seeInTheWild.links && entry.seeInTheWild.links.length >= 3));
  (entry && entry.seeInTheWild ? entry.seeInTheWild.links : []).forEach((link) => {
    const clean = String(link.url).split(/[?#]/)[0].replace(/^\//, '');
    check('See It in the Wild link exists: ' + link.url, fs.existsSync(path.join(ROOT, clean)));
  });

  const cssPath = path.join(ROOT, CSS_REL);
  const jsPath = path.join(ROOT, JS_REL);
  check('shared stylesheet exists', fs.existsSync(cssPath));
  check('shared script exists', fs.existsSync(jsPath));
  const css = fs.readFileSync(cssPath, 'utf8');
  const js = fs.readFileSync(jsPath, 'utf8');
  check('stylesheet covers all five components', ['.wsx-card', '.wsx-grownup', '.wsx-wild', '.wsx-road', '.wsx-breakit'].every((sel) => css.includes(sel)));
  const jsNoNs = js.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
  check('finish card script makes no network calls', !/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/.test(js), 'network API token found');
  check('finish card script has no external URLs', !/https?:\/\//.test(jsNoNs), 'external URL found');
  check('finish card script needs no account', !/password|sign in|log in|login|account\b/i.test(js.replace(/no account/gi, '')));

  const apply = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'apply-workshop-signature.js'), '--check'], { cwd: ROOT, encoding: 'utf8' });
  check('apply-workshop-signature --check passes', apply.status === 0, (apply.stdout + apply.stderr).trim().split('\n').pop());
  const zips = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-workshop-road-zips.js'), '--check'], { cwd: ROOT, encoding: 'utf8' });
  check('build-workshop-road-zips --check passes', zips.status === 0, (zips.stdout + zips.stderr).trim().split('\n').pop());

  const html = fs.readFileSync(path.join(ROOT, PILOT), 'utf8');
  const names = ['GROWNUP', 'SEEWILD', 'ROADZIP', 'BREAKIT', 'FINISH'];
  names.forEach((name) => {
    const s = html.indexOf('<!-- WSX-' + name + ':START -->');
    const e = html.indexOf('<!-- WSX-' + name + ':END -->');
    check('pilot page carries the ' + name + ' block', s >= 0 && e > s);
  });
  check('pilot page links the signature stylesheet', html.includes('href="/assets/css/workshop-signature.css"'));
  check('pilot page loads the signature script', html.includes('src="/assets/js/workshop-signature.js"'));

  const iBreak = html.indexOf('<!-- WSX-BREAKIT:START -->');
  const iRelease = html.indexOf('<!-- WS-RELEASE:START -->');
  const iSee = html.indexOf('data-stage="see"');
  check('Break It on Purpose sits before the Pip stage', iBreak >= 0 && iRelease > iBreak && iSee > iRelease, iBreak + ' < ' + iRelease + ' < ' + iSee);
  const iGrown = html.indexOf('<!-- WSX-GROWNUP:START -->');
  const iWild = html.indexOf('<!-- WSX-SEEWILD:START -->');
  const iRoad = html.indexOf('<!-- WSX-ROADZIP:START -->');
  check('brief, wild links and road zip sit in reading order', iGrown >= 0 && iWild > iGrown && iRoad > iWild);
  const iFinishTag = html.search(/<section[^>]*data-wsx-finish-card/);
  const iFinishWrap = html.indexOf('id="wsFinish"');
  check('finish card sits at the finish line', iFinishTag > iFinishWrap && iFinishWrap >= 0);
  const grownTag = (html.match(/<details[^>]*data-wsx-grownup[^>]*>/) || [''])[0];
  check('grown-up brief is collapsible and closed by default', !!grownTag && !/\bopen\b/.test(grownTag), grownTag);
  check('road zip link points at the built pack', html.includes('href="/downloads/road-packs/js-flappy-workshop-road-pack.zip"') && html.includes('download="js-flappy-workshop-road-pack.zip"'));

  const dash = /[\u2013\u2014]/;
  check('new assets avoid em and en dashes', !dash.test(css) && !dash.test(js) && !dash.test(fs.readFileSync(path.join(ROOT, 'content', 'workshop-signature.json'), 'utf8')));
  const stamped = names.map((name) => {
    const s = html.indexOf('<!-- WSX-' + name + ':START -->');
    const e = html.indexOf('<!-- WSX-' + name + ':END -->');
    return s >= 0 && e > s ? html.slice(s, e) : '';
  }).join('\n');
  check('stamped pilot copy avoids em and en dashes', !dash.test(stamped));

  const zipPath = path.join(ROOT, ZIP_REL);
  check('road pack zip exists', fs.existsSync(zipPath));
  const entries = readZip(zipPath);
  const namesInZip = Object.keys(entries).sort();
  check('road zip holds START-HERE, README and the finished game', ['README.txt', 'START-HERE.html', 'finished-game.html'].every((n) => namesInZip.includes(n)), namesInZip.join(', '));
  const startHere = entries['START-HERE.html'] ? entries['START-HERE.html'].toString('utf8') : '';
  check('START-HERE is self-contained for offline use', !!startHere && !/<script\b/i.test(startHere) && !/<link\b/i.test(startHere) && !/<img\b/i.test(startHere) && !/src\s*=\s*["']https?:/i.test(startHere) && !/url\(\s*["']?https?:/i.test(startHere));
  check('START-HERE carries the brief, break-it box and step plan', /Grown-Up/.test(startHere) && /2-Minute Brief/.test(startHere) && /Break It on Purpose/.test(startHere) && /Step 6: Game Over/.test(startHere) && /five moves/i.test(startHere));
  const demo = fs.readFileSync(path.join(ROOT, 'workshops', 'demos', 'js-flappy-workshop.html'));
  check('road zip finished game matches the demo', entries['finished-game.html'] && entries['finished-game.html'].equals(demo));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.zip': 'application/zip'
};

(async () => {
  staticChecks();

  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, urlPath);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('missing ' + urlPath);
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });

  try {
    for (const width of [1440, 768, 390]) {
      const page = await browser.newPage();
      const errors = [];
      const netRequests = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push('console: ' + m.text());
      });
      page.on('request', (r) => { if (/^https?:/i.test(r.url())) netRequests.push(r.url()); });
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')) ? r.continue() : r.abort());
      await page.setViewport({ width, height: 900 });
      await page.goto(base + '/' + PILOT, { waitUntil: 'load' });
      await page.waitForFunction(() => {
        const api = window.JVDSWorkshopSignature;
        const preview = document.querySelector('[data-wsx-preview]');
        return !!api && !!preview && !!preview.querySelector('svg');
      }, { timeout: 8000 }).catch(() => {});

      const before = await page.evaluate(() => {
        const q = (s) => document.querySelector(s);
        const grown = q('details[data-wsx-grownup]');
        const breakit = q('details[data-wsx-break-it]');
        const stage = q('[data-stage="see"]');
        const finish = q('[data-wsx-finish-card]');
        const finishWrap = q('#wsFinish');
        const wildLinks = Array.from(document.querySelectorAll('[data-wsx-see-wild] a[href]')).map((a) => a.getAttribute('href'));
        const comps = Array.from(document.querySelectorAll('.wsx'));
        return {
          present: {
            finish: !!finish,
            grownup: !!grown,
            wild: !!q('[data-wsx-see-wild]'),
            road: !!q('[data-wsx-road-zip]'),
            breakit: !!breakit
          },
          grownClosed: !!grown && !grown.open,
          breakClosed: !!breakit && !breakit.open,
          breakBeforePip: !!breakit && !!stage && !!(breakit.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING),
          finishAtFinishLine: !!finish && !!finishWrap && finishWrap.contains(finish),
          finishHiddenUntilDone: !!finishWrap && finishWrap.hidden,
          roadHref: (q('[data-wsx-road-zip] a[download]') || {}).getAttribute ? q('[data-wsx-road-zip] a[download]').getAttribute('href') : '',
          wildLinks,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          compOverflow: comps.filter((el) => el.scrollWidth > el.clientWidth + 2).length
        };
      });

      check('[' + width + '] all five touches are on the pilot page', Object.values(before.present).every(Boolean), JSON.stringify(before.present));
      check('[' + width + '] grown-up brief starts collapsed', before.grownClosed);
      check('[' + width + '] break-it box starts collapsed', before.breakClosed);
      check('[' + width + '] break-it box comes before the Pip stage', before.breakBeforePip);
      check('[' + width + '] finish card sits inside the finish line', before.finishAtFinishLine && before.finishHiddenUntilDone);
      check('[' + width + '] road zip link matches the built pack', before.roadHref === '/' + ZIP_REL, before.roadHref);
      check('[' + width + '] See It in the Wild has playable and sheet links', before.wildLinks.length >= 3 && before.wildLinks.every((h) => /^\/(games|tools|workshops)\//.test(h)), before.wildLinks.join(' '));
      check('[' + width + '] no horizontal page overflow', before.overflow <= 2, String(before.overflow));
      check('[' + width + '] no signature component overflows', before.compOverflow === 0, String(before.compOverflow));

      const opened = await page.evaluate(() => {
        const grown = document.querySelector('details[data-wsx-grownup]');
        const breakit = document.querySelector('details[data-wsx-break-it]');
        grown.querySelector('summary').click();
        breakit.querySelector('summary').click();
        const grownBody = grown.querySelector('.wsx-grownup-body');
        const breakBody = breakit.querySelector('.wsx-break-body');
        return {
          grownOpen: grown.open,
          breakOpen: breakit.open,
          grownText: grown.textContent,
          breakText: breakBody.textContent,
          grownVisible: grownBody.getBoundingClientRect().height > 20,
          breakVisible: breakBody.getBoundingClientRect().height > 20,
          grownSummaryH: grown.querySelector('summary').getBoundingClientRect().height,
          breakSummaryH: breakit.querySelector('summary').getBoundingClientRect().height,
          overflowAfter: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      check('[' + width + '] grown-up brief expands on click', opened.grownOpen && opened.grownVisible);
      check('[' + width + '] grown-up brief is the 2-Minute Brief with how-to-help', /2-Minute Brief/.test(opened.grownText) && /How you can help/.test(opened.grownText));
      check('[' + width + '] break-it box expands and explains what happens', opened.breakOpen && opened.breakVisible && /What happens/.test(opened.breakText) && /Pip/.test(opened.breakText));
      check('[' + width + '] collapsible headers are touch sized', opened.grownSummaryH >= 44 && opened.breakSummaryH >= 44, Math.round(opened.grownSummaryH) + ' / ' + Math.round(opened.breakSummaryH));
      check('[' + width + '] opening both keeps no horizontal overflow', opened.overflowAfter <= 2, String(opened.overflowAfter));

      // Reveal the finish line and exercise the finish card.
      await page.evaluate(() => {
        const wrap = document.getElementById('wsFinish');
        if (wrap) wrap.hidden = false;
        localStorage.removeItem('jvds_signature_finish_js-flappy-workshop');
      });
      const netBefore = netRequests.length;
      const card = await page.evaluate(async () => {
        const api = window.JVDSWorkshopSignature;
        const calls = { fetch: 0, xhr: 0, beacon: 0 };
        const realFetch = window.fetch;
        window.fetch = function () { calls.fetch++; return realFetch.apply(this, arguments); };
        const realOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function () { calls.xhr++; return realOpen.apply(this, arguments); };
        if (navigator.sendBeacon) {
          const realBeacon = navigator.sendBeacon.bind(navigator);
          navigator.sendBeacon = function () { calls.beacon++; return realBeacon.apply(this, arguments); };
        }
        const events = [];
        const onEvent = (e) => events.push(e.detail);
        window.addEventListener('jvds:finish-card', onEvent);
        document.querySelector('[data-wsx-download="png"]').click();
        document.querySelector('[data-wsx-download="svg"]').click();
        await new Promise((r) => setTimeout(r, 250));
        window.removeEventListener('jvds:finish-card', onEvent);

        const png = api.composePng('js-flappy-workshop');
        const svg = api.composeSvg('js-flappy-workshop');
        const info = api.cardFor('js-flappy-workshop');
        const preview = document.querySelector('[data-wsx-preview]');
        const previewHtml = preview ? preview.innerHTML : '';
        const status = (document.querySelector('[data-wsx-status]') || {}).textContent || '';

        const input = document.querySelector('[data-wsx-project]');
        input.value = 'My Flappy Bird';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const svgEdited = api.composeSvg('js-flappy-workshop');
        const previewEdited = preview ? preview.innerHTML : '';
        let savedRaw = '';
        try { savedRaw = localStorage.getItem('jvds_signature_finish_js-flappy-workshop') || ''; } catch (e) {}

        let printed = 0;
        const realPrint = window.print;
        window.print = function () { printed++; };
        document.querySelector('[data-wsx-print]').click();
        window.print = realPrint;

        return {
          calls,
          events,
          pngPrefix: png.slice(0, 22),
          pngLen: png.length,
          svgPrefix: svg.slice(0, 4),
          svgHasTitle: svg.includes('JavaScript Flappy'),
          svgHasCharacter: svg.includes('Stardust') && svg.includes('Own it with Stardust'),
          svgHasDate: svg.includes('2') && /20\d\d/.test(svg),
          previewRendered: /<svg[\s>]/.test(previewHtml) && /FAMILY FRIDGE FINISH CARD/.test(previewHtml),
          status,
          svgEditedHasTitle: svgEdited.includes('My Flappy Bird'),
          previewEditedHasTitle: previewEdited.includes('My Flappy Bird'),
          savedRaw,
          printed,
          dateText: info ? info.dateText : '',
          cardTitle: info ? info.projectTitle : ''
        };
      });

      check('[' + width + '] PNG finish card is made on the device', card.pngPrefix === 'data:image/png;base64,' && card.pngLen > 4000, card.pngPrefix + ' len ' + card.pngLen);
      check('[' + width + '] SVG finish card is made on the device', card.svgPrefix === '<svg' && card.svgHasTitle && card.svgHasCharacter && card.svgHasDate);
      check('[' + width + '] finish card preview uses the same card', card.previewRendered);
      check('[' + width + '] both download buttons fire the finish-card event', card.events.length === 2 && card.events.some((e) => e.format === 'png') && card.events.some((e) => e.format === 'svg'), JSON.stringify(card.events));
      check('[' + width + '] download status confirms the card was saved', /downloaded/i.test(card.status), card.status);
      check('[' + width + '] finish card makes zero fetch, XHR or beacon calls', card.calls.fetch === 0 && card.calls.xhr === 0 && card.calls.beacon === 0, JSON.stringify(card.calls));
      check('[' + width + '] finish card made zero new HTTP requests', netRequests.length === netBefore, (netRequests.length - netBefore) + ' new');
      check('[' + width + '] project name edits redraw the card', card.svgEditedHasTitle && card.previewEditedHasTitle);
      check('[' + width + '] finish card date uses the local date', /\d{4}/.test(card.dateText), card.dateText);
      check('[' + width + '] edited title saves locally with no account', /My Flappy Bird/.test(card.savedRaw), card.savedRaw.slice(0, 80));
      check('[' + width + '] print button calls print once', card.printed === 1, String(card.printed));
      check('[' + width + '] no browser errors', errors.length === 0, errors.slice(0, 2).join(' | '));

      if (width === 1440) {
        await page.reload({ waitUntil: 'load' });
        const restored = await page.evaluate(() => {
          const input = document.querySelector('[data-wsx-project]');
          const value = input ? input.value : '';
          try { localStorage.removeItem('jvds_signature_finish_js-flappy-workshop'); } catch (e) {}
          return value;
        });
        check('finish card project name survives a reload', restored === 'My Flappy Bird', restored);
      }
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }

  if (failures) {
    console.log('\n' + failures + ' check(s) failed');
    process.exit(1);
  }
  console.log('\nPASS workshop-signature: all five touches, offline pack and finish card checks passed at 390, 768 and 1440');
})().catch((e) => { console.error('FAIL workshop-signature: ' + e.stack); process.exit(1); });
