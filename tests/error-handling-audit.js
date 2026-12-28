#!/usr/bin/env node
/* A3626: V6 checklist - Error handling.
 * Runs the save, export and import failure scenarios from
 * content/error-handling-audit.json against shared modules and real pages,
 * checks that failures are visible, that nothing is half-written, and that
 * every audited file-input reader reports read errors. */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const audit = JSON.parse(read('content/error-handling-audit.json'));
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.map': 'application/json', '.txt': 'text/plain'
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

async function waitFor(page, fn, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { if (await page.evaluate(fn)) return true; } catch (e) {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Timed out');
}

async function importMyStuff(page, text) {
  await page.evaluate((body) => {
    const file = new File([body], 'test-import.jvds', { type: 'application/json' });
    window.myStuffImportFile({ files: [file], value: '' });
  }, text);
  await new Promise((r) => setTimeout(r, 500));
  return page.evaluate(() => {
    const el = document.getElementById('myStuffStatus');
    return el ? el.textContent : '';
  });
}

(async () => {
  // ---- Static: the audit sheet and the files it names -------------------
  const areas = audit.scenarioAreas || {};
  const requiredAreas = ['save', 'export', 'import', 'malformedFiles', 'offline', 'messages'];
  check('audit sheet records every required error area', requiredAreas.every((a) => areas[a]), Object.keys(areas).join(', '));

  const scenarios = Array.isArray(audit.scenarios) ? audit.scenarios : [];
  check('audit sheet has scenario rows', scenarios.length >= 12, String(scenarios.length));
  check('scenario ids are unique', new Set(scenarios.map((s) => s.id)).size === scenarios.length);
  check('every scenario has area, where, expected and result',
    scenarios.every((s) => s.area && s.where && s.expected && /^(pass|fail|open)$/.test(s.result || '')),
    scenarios.filter((s) => !(s.area && s.where && s.expected && /^(pass|fail|open)$/.test(s.result || ''))).map((s) => s.id).join(', '));
  check('every required area has at least one passing scenario',
    requiredAreas.every((a) => scenarios.some((s) => s.area === a && s.result === 'pass')),
    requiredAreas.filter((a) => !scenarios.some((s) => s.area === a && s.result === 'pass')).join(', '));
  check('every file named in a scenario exists',
    scenarios.every((s) => !s.file || fs.existsSync(path.join(ROOT, s.file))),
    scenarios.filter((s) => s.file && !fs.existsSync(path.join(ROOT, s.file))).map((s) => s.file).join(', '));

  const files = Array.isArray(audit.fixed) ? audit.fixed : [];
  check('fixed defects are listed', files.length >= 4, String(files.length));
  check('every fixed defect names an existing file and a severity',
    files.every((f) => f.file && fs.existsSync(path.join(ROOT, f.file)) && /^(high|medium|low)$/.test(f.severity || '')),
    files.filter((f) => !(f.file && fs.existsSync(path.join(ROOT, f.file)) && /^(high|medium|low)$/.test(f.severity || ''))).map((f) => f.id).join(', '));

  const defects = Array.isArray(audit.openDefects) ? audit.openDefects : [];
  check('every open defect has a severity and a board card',
    defects.every((d) => /^(high|medium|low)$/.test(d.severity || '') && /^A\d+$/.test(d.card || '')),
    defects.filter((d) => !(/^(high|medium|low)$/.test(d.severity || '') && /^A\d+$/.test(d.card || ''))).map((d) => d.id).join(', '));

  // Every audited file-input reader must report a read error.
  const readerFiles = Object.keys(audit.readers || {});
  check('audit lists file readers', readerFiles.length >= 6, String(readerFiles.length));
  const missingOnerror = readerFiles.filter((rel) => {
    const html = read(rel);
    const readers = (html.match(/new FileReader\(/g) || []).length;
    const errors = (html.match(/\.onerror\s*=/g) || []).length;
    return !readers || errors < readers;
  });
  check('every audited FileReader has an onerror message', missingOnerror.length === 0, missingOnerror.join(', '));

  // Offline fallback exists and is precached.
  const sw = read('sw.js');
  check('service worker precaches the offline page', sw.includes("'/offline.html'"));
  check('service worker falls back to the offline page on navigation', /cache\.match\('\/offline\.html'\)/.test(sw));
  const offline = read('offline.html');
  check('offline page explains what happened and offers a retry', /offline/i.test(offline) && /location\.reload|try again|reload/i.test(offline));

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });

  try {
    // ---- My Stuff: import and export error handling --------------------
    const page = await browser.newPage();
    await page.goto(base + '/pages/dev-tools.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(page, () => typeof window.myStuffImportFile === 'function');
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(page, () => typeof window.myStuffImportFile === 'function');

    const shelfStatus = await page.evaluate(() => {
      const el = document.createElement('span');
      return { hasToast: typeof window.showToast === 'function' };
    });

    const corruptMsg = await importMyStuff(page, '{not json');
    check('My Stuff corrupt JSON shows a visible error',
      /not valid JSON/i.test(corruptMsg) && /nothing was changed/i.test(corruptMsg), corruptMsg);

    const randomMsg = await importMyStuff(page, '{"hello":"world"}');
    check('My Stuff rejects a random JSON file with a visible message',
      /no saved work|not a My Stuff backup/i.test(randomMsg), randomMsg);

    const unknownMsg = await page.evaluate(async () => {
      const file = new File([JSON.stringify({ v: 1, app: 'jvds-my-stuff', items: { evil_key: { x: 1 } } })], 'x.jvds', { type: 'application/json' });
      window.myStuffImportFile({ files: [file], value: '' });
      await new Promise((r) => setTimeout(r, 400));
      return { msg: (document.getElementById('myStuffStatus') || {}).textContent || '', evil: localStorage.getItem('evil_key') };
    });
    check('My Stuff ignores unknown import keys and says nothing was imported',
      unknownMsg.evil === null && /no saved work/i.test(unknownMsg.msg), JSON.stringify(unknownMsg));

    const quotaImport = await page.evaluate(async () => {
      localStorage.setItem('jvds_pixel', JSON.stringify({ cW: 1 }));
      localStorage.setItem('jvds_gdd', JSON.stringify({ gameTitle: 'Old' }));
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'jvds_gdd') throw new DOMException('full', 'QuotaExceededError');
        return real.call(this, k, v);
      };
      const file = new File([JSON.stringify({ v: 1, app: 'jvds-my-stuff', items: {
        jvds_pixel: { cW: 9 }, jvds_gdd: { gameTitle: 'New' }
      } })], 'full.jvds', { type: 'application/json' });
      window.myStuffImportFile({ files: [file], value: '' });
      await new Promise((r) => setTimeout(r, 500));
      Storage.prototype.setItem = real;
      const out = {
        pixel: JSON.parse(localStorage.getItem('jvds_pixel') || 'null'),
        gdd: JSON.parse(localStorage.getItem('jvds_gdd') || 'null'),
        msg: (document.getElementById('myStuffStatus') || {}).textContent || ''
      };
      const prompt = document.getElementById('jvds-quota-prompt');
      if (prompt) prompt.remove();
      return out;
    });
    check('My Stuff quota failure rolls back a partial import',
      quotaImport.pixel && quotaImport.pixel.cW === 1 && quotaImport.gdd && quotaImport.gdd.gameTitle === 'Old',
      JSON.stringify(quotaImport));
    check('My Stuff quota failure says storage is full, not Imported',
      /storage is full|storage is blocked/i.test(quotaImport.msg) && !/^Imported/i.test(quotaImport.msg), quotaImport.msg);

    const emptyExport = await page.evaluate(async () => {
      try { localStorage.clear(); } catch (e) {}
      let calls = 0;
      const real = URL.createObjectURL;
      URL.createObjectURL = function (b) { calls++; return real.call(URL, b); };
      window.myStuffExportAll();
      await new Promise((r) => setTimeout(r, 600));
      URL.createObjectURL = real;
      return { calls, msg: (document.getElementById('myStuffStatus') || {}).textContent || '' };
    });
    check('My Stuff export with no work says so and downloads nothing',
      emptyExport.calls === 0 && /no saved work/i.test(emptyExport.msg), JSON.stringify(emptyExport));

    const failedExport = await page.evaluate(async () => {
      localStorage.setItem('jvds_pixel', JSON.stringify({ cW: 2 }));
      const real = URL.createObjectURL;
      URL.createObjectURL = function () { throw new Error('blocked'); };
      window.myStuffExportAll();
      await new Promise((r) => setTimeout(r, 600));
      URL.createObjectURL = real;
      return (document.getElementById('myStuffStatus') || {}).textContent || '';
    });
    check('My Stuff failed export shows a visible error', /could not export/i.test(failedExport), failedExport);

    const liveStatus = await page.evaluate(() => {
      const el = document.getElementById('myStuffStatus');
      return { exists: !!el, role: el && el.getAttribute('role'), live: el && el.getAttribute('aria-live') };
    });
    check('My Stuff status is an aria-live region on the page',
      liveStatus.exists && liveStatus.role === 'status' && liveStatus.live === 'polite', JSON.stringify(liveStatus));
    check('My Stuff page does not rely on a missing showToast helper', shelfStatus.hasToast === false);

    // FileReader read error in My Stuff.
    const readerMsg = await page.evaluate(async () => {
      const realRead = FileReader.prototype.readAsText;
      FileReader.prototype.readAsText = function () { setTimeout(() => { if (this.onerror) this.onerror(new ProgressEvent('error')); }, 0); };
      const file = new File(['x'], 'x.jvds', { type: 'application/json' });
      window.myStuffImportFile({ files: [file], value: '' });
      await new Promise((r) => setTimeout(r, 300));
      FileReader.prototype.readAsText = realRead;
      return (document.getElementById('myStuffStatus') || {}).textContent || '';
    });
    check('My Stuff file read error is shown to the learner', /could not be read/i.test(readerMsg), readerMsg);
    await page.close();

    // ---- Tool project code: atomic load and friendly quota error --------
    const palette = await browser.newPage();
    await palette.goto(base + '/tools/colour-palette.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(palette, () => !!window.JVDSToolProject);

    const codeLoad = await palette.evaluate(() => {
      try { localStorage.clear(); } catch (e) {}
      localStorage.setItem('jvds_pc_a', 'old-a');
      localStorage.setItem('jvds_pc_b', 'old-b');
      localStorage.setItem('jvds_pc_a2', 'new-a');
      localStorage.setItem('jvds_pc_b2', 'new-b');
      const code = window.JVDSToolProject.toCode();
      localStorage.setItem('jvds_pc_a', 'old-a');
      localStorage.setItem('jvds_pc_b', 'old-b');
      localStorage.removeItem('jvds_pc_a2');
      localStorage.removeItem('jvds_pc_b2');
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'jvds_pc_b2') throw new DOMException('full', 'QuotaExceededError');
        return real.call(this, k, v);
      };
      let error = '';
      try { window.JVDSToolProject.load(code); } catch (e) { error = e.message; }
      Storage.prototype.setItem = real;
      const out = {
        error,
        a: localStorage.getItem('jvds_pc_a'),
        b: localStorage.getItem('jvds_pc_b'),
        a2: localStorage.getItem('jvds_pc_a2'),
        b2: localStorage.getItem('jvds_pc_b2')
      };
      try { localStorage.clear(); } catch (e) {}
      return out;
    });
    check('project code load reports a friendly storage-full error',
      /storage is full or blocked/i.test(codeLoad.error), codeLoad.error);
    check('project code load rolls back a partial write',
      codeLoad.a === 'old-a' && codeLoad.b === 'old-b' && codeLoad.a2 === null && codeLoad.b2 === null,
      JSON.stringify(codeLoad));

    // Studio core quota hook on a tool page.
    const hook = await palette.evaluate(async () => {
      try { localStorage.clear(); } catch (e) {}
      let event = false;
      const onQuota = () => { event = true; };
      document.addEventListener('jvds:quota-exceeded', onQuota);
      let caught = '';
      try {
        let i = 0;
        for (; i < 40; i++) localStorage.setItem('__fill_' + i, 'x'.repeat(512 * 1024));
      } catch (e) { caught = e.name || 'error'; }
      await new Promise((r) => setTimeout(r, 100));
      document.removeEventListener('jvds:quota-exceeded', onQuota);
      // Welcome dialogs hold the toast in the overlay queue; closing them lets it show.
      document.querySelectorAll('[role="dialog"][aria-modal="true"], .modal-overlay.open').forEach((d) => { d.style.display = 'none'; });
      await new Promise((r) => setTimeout(r, 500));
      const toasts = [...document.querySelectorAll('.jvs-toast')].map((t) => t.textContent).join(' | ');
      for (let i = 0; i < 40; i++) { try { localStorage.removeItem('__fill_' + i); } catch (e) {} }
      const box = document.getElementById('jvds-quota-prompt');
      if (box) box.remove();
      return { event, caught, toasts };
    });
    check('filling localStorage fires the shared quota warning', hook.event && /Storage is nearly full/i.test(hook.toasts),
      JSON.stringify(hook));
    await palette.close();

    // ---- Quest board: save, export and import errors --------------------
    const quest = await browser.newPage();
    await quest.goto(base + '/tools/quest-board.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(quest, () => typeof window.save === 'function');

    const questSave = await quest.evaluate(() => {
      try { localStorage.clear(); } catch (e) {}
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
      let threw = '';
      let ok = null;
      try { ok = window.save(); } catch (e) { threw = e.message; }
      Storage.prototype.setItem = real;
      return { ok, threw, savedLine: (document.getElementById('savedLine') || {}).textContent || '' };
    });
    check('Game Planner storage-full save does not throw and says storage is full',
      questSave.threw === '' && questSave.ok === false && /storage is full/i.test(questSave.savedLine), JSON.stringify(questSave));
    await new Promise((r) => setTimeout(r, 1900));

    const questExport = await quest.evaluate(async () => {
      const real = URL.createObjectURL;
      URL.createObjectURL = function () { throw new Error('blocked'); };
      window.exportData();
      URL.createObjectURL = real;
      await new Promise((r) => setTimeout(r, 100));
      return (document.getElementById('toast') || {}).textContent || '';
    });
    check('Game Planner failed export shows a visible error', /could not export/i.test(questExport), questExport);
    await new Promise((r) => setTimeout(r, 1900));

    const questImport = await quest.evaluate(async () => {
      const realRead = FileReader.prototype.readAsText;
      FileReader.prototype.readAsText = function () { setTimeout(() => { if (this.onerror) this.onerror(new ProgressEvent('error')); }, 0); };
      window.importData();
      await new Promise((r) => setTimeout(r, 100));
      const input = document.getElementById('importFile');
      const dt = new DataTransfer();
      dt.items.add(new File(['{"cards":[]}'], 'x.json', { type: 'application/json' }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change'));
      await new Promise((r) => setTimeout(r, 300));
      FileReader.prototype.readAsText = realRead;
      return (document.getElementById('toast') || {}).textContent || '';
    });
    check('Game Planner file read error is shown to the learner', /could not read/i.test(questImport), questImport);
    await quest.close();

    // ---- A3971: remaining tool autosaves show a storage-full message ---
    {
      const cases = [
        {
          name: 'Lap Pad',
          url: '/tools/lap-pad.html',
          ready: () => document.querySelectorAll('#lpBoard .lp-cell').length > 0,
          act: () => { document.querySelector('#lpBoard .lp-cell').click(); },
          read: () => (document.getElementById('lpStatus') || {}).textContent || '',
          hint: /Save my picture/i
        },
        {
          name: 'Sprite Frame Playground',
          url: '/tools/sprite-frame-playground.html',
          ready: () => !!document.querySelector('#sfpMoves button') && !!document.getElementById('sfpStatus'),
          act: () => { document.querySelector('#sfpMoves button').click(); },
          read: () => (document.getElementById('sfpStatus') || {}).textContent || '',
          hint: /Copy frame data/i
        },
        {
          name: 'Save File Lab',
          url: '/tools/save-file-lab.html',
          ready: () => !!document.querySelector('#saveRules button'),
          act: () => { [...document.querySelectorAll('#saveRules button')].find((b) => /Check every value/.test(b.textContent)).click(); },
          read: () => (document.getElementById('saveRuleStatus') || {}).textContent || '',
          hint: /Download safe save starter/i
        }
      ];
      for (const c of cases) {
        const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.createIncognitoBrowserContext();
        const p = await ctx.newPage();
        await p.goto(base + c.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await waitFor(p, c.ready, 12000);
        await p.evaluate((actionSource) => {
          const real = Storage.prototype.setItem;
          Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
          try { (new Function('return (' + actionSource + ')()'))(); } catch (e) {}
          Storage.prototype.setItem = real;
        }, c.act.toString());
        await new Promise((r) => setTimeout(r, 300));
        const text = await p.evaluate((readSource) => (new Function('return (' + readSource + ')()'))(), c.read.toString());
        check(c.name + ' storage-full save shows what happened and what to do', /storage is full/i.test(text) && c.hint.test(text), text);
        await ctx.close();
      }
    }

    // ---- My Studio: malformed backup and rollback on quota --------------
    const me = await browser.newPage();
    await me.goto(base + '/me.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitFor(me, () => !!(window.JVDS && window.JVDS.backpack));
    const backup = await me.evaluate(async () => {
      const file = new File(['{not json'], 'bad.json', { type: 'application/json' });
      let badMsg = '';
      try { await window.JVDS.backpack.restoreFile(file); } catch (e) { badMsg = e.message; }

      localStorage.setItem('jvds_px', 'old');
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'jvds_px2') throw new DOMException('full', 'QuotaExceededError');
        return real.call(this, k, v);
      };
      let quotaMsg = '';
      let quotaThrew = false;
      try {
        window.JVDS.backpack.restore({ format: 'jvds-backpack', v: 1, keys: { jvds_px: 'new', jvds_px2: 'new2' } });
      } catch (e) { quotaThrew = true; quotaMsg = e.message; }
      Storage.prototype.setItem = real;
      const out = { badMsg, quotaThrew, quotaMsg, px: localStorage.getItem('jvds_px'), px2: localStorage.getItem('jvds_px2') };
      localStorage.removeItem('jvds_px');
      localStorage.removeItem('jvds_px2');
      return out;
    });
    check('My Studio rejects malformed backup JSON with a friendly message',
      /not valid JSON/i.test(backup.badMsg) && /nothing was changed/i.test(backup.badMsg), backup.badMsg);
    check('My Studio backup restore rolls back when storage is full',
      backup.quotaThrew && /storage is full or blocked/i.test(backup.quotaMsg) && backup.px === 'old' && backup.px2 === null,
      JSON.stringify(backup));
    await me.close();
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }

  console.log(failures ? `\n${failures} FAILURE(S)` : '\nError handling audit: all checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
