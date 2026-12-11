#!/usr/bin/env node
/* tests/3d-builder-extras.js (A3468)
 *
 * Locks the shell extras that the old standalone pages used to provide:
 *   - the globals the builder modules call (builderPushUndo, auto-save, track)
 *   - applying a rocket preset no longer throws
 *   - per-preset auto-save + resume after a reload
 *   - undo / redo round trip
 *   - the keyboard-shortcut sheet opens with ? and closes with Escape
 *   - no horizontal overflow and the help button is keyboard-only on phones
 *
 * Run: node tests/3d-builder-extras.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.json':'application/json',
  '.zip':'application/zip', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.avif':'image/avif',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.ico':'image/x-icon', '.woff2':'font/woff2', '.wasm':'application/wasm' };

const server = http.createServer((req, res) => {
  let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u.endsWith('/')) u += 'index.html';
  const f = path.resolve(ROOT, '.' + u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push(e.message.split('\n')[0]));
    page.on('console', (m) => { if (m.type() === 'error' && !/Content Security Policy/.test(m.text())) errors.push(m.text()); });
    await page.setViewport({ width: 1440, height: 900 });

    // Clean slate, then a fresh load.
    await page.goto(base + '/workshops/3d-builder.html?preset=rocket', { waitUntil: 'load', timeout: 30000 });
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await page.reload({ waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window._builderGetState && document.querySelector('#bsHost .bs-stage'), { timeout: 20000 });

    const globals = await page.evaluate(() => ['builderPushUndo','builderUndo','builderRedo','builderScheduleAutoSave','builderLoadAutoSave','builderFlushAutoSave','builderTrack','builderShowShortcuts','builderToggleFullscreen']
      .filter((k) => typeof window[k] !== 'function'));
    assert.deepEqual(globals, [], 'shell extras expose every builder global, missing: ' + globals.join(','));
    console.log('PASS shell exposes builderPushUndo / auto-save / track / shortcuts');

    // Applying a rocket preset used to throw on the unguarded builderPushUndo().
    const preset = await page.evaluate(() => {
      const before = window._builderGetState().params.primaryCol;
      window.applyRocketPreset('Ares');
      return { before: before, after: window._builderGetState().params.primaryCol };
    });
    assert.notEqual(preset.after, preset.before, 'preset apply changed the build');
    console.log('PASS applying a rocket preset no longer throws');

    // Undo / redo round trip.
    const undo = await page.evaluate(() => {
      const original = window._builderGetState();
      window.builderPushUndo();
      const changed = JSON.parse(JSON.stringify(original));
      changed.params.name = 'UNDO TEST';
      window._builderSetState(changed);
      const afterApply = window._builderGetState().params.name;
      window.builderUndo();
      const afterUndo = window._builderGetState().params.name;
      window.builderRedo();
      const afterRedo = window._builderGetState().params.name;
      return { original: original.params.name, afterApply: afterApply, afterUndo: afterUndo, afterRedo: afterRedo };
    });
    assert.equal(undo.afterApply, 'UNDO TEST');
    assert.equal(undo.afterUndo, undo.original);
    assert.equal(undo.afterRedo, 'UNDO TEST');
    console.log('PASS undo / redo round trip');

    // Local tracking.
    const tracked = await page.evaluate(() => {
      window.builderTrack('extras_test', { ok: true });
      const events = window.builderGetAnalytics();
      return events[events.length - 1];
    });
    assert.equal(tracked.event, 'extras_test');
    assert.equal(tracked.preset, 'rocket');
    console.log('PASS builderTrack records a preset-scoped event');

    // Per-preset auto-save, then resume on reload.
    await page.evaluate(() => {
      const s = window._builderGetState();
      s.params.name = 'TESTBUILD';
      window._builderSetState(s);
      window.builderScheduleAutoSave();
    });
    await wait(1600);
    const saved = await page.evaluate(() => {
      const raw = localStorage.getItem('jvds-autosave-rocket');
      return raw ? JSON.parse(raw).params.name : null;
    });
    assert.equal(saved, 'TESTBUILD', 'auto-save wrote the build');

    await page.reload({ waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window._builderGetState && document.querySelector('#bsHost .bs-stage'), { timeout: 20000 });
    await page.waitForFunction(() => window._builderGetState && window._builderGetState().params.name === 'TESTBUILD', { timeout: 10000 });
    console.log('PASS auto-save is preset-scoped and resumes after reload');

    // Shortcut sheet opens with ? and closes with Escape.
    const sheet = await page.evaluate(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
      const el = document.getElementById('shortcutsOverlay');
      const card = el && el.querySelector('.bs-shortcuts-card');
      const bg = card ? getComputedStyle(card).backgroundColor : null;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return { opened: !!el, bg: bg, closed: !document.getElementById('shortcutsOverlay') };
    });
    assert.ok(sheet.opened, 'shortcut sheet opened');
    assert.ok(sheet.bg && sheet.bg !== 'rgba(0, 0, 0, 0)', 'shortcut sheet is themed (bg=' + sheet.bg + ')');
    assert.ok(sheet.closed, 'shortcut sheet closed on Escape');
    console.log('PASS ? opens a themed shortcut sheet and Escape closes it');

    // First-creation funnel: Save, export and share controls feed the ledger.
    const funnelReady = await page.evaluate(() => typeof window.JVDSFunnel === 'object' && typeof window.JVDSFunnel.localOnce === 'function');
    assert.ok(funnelReady, 'JVDSFunnel loaded on the builder');

    await page.evaluate(() => { const b = document.querySelector('[data-on="openSaveModal"]'); if (b) b.click(); });
    await wait(300);
    const savedFunnel = await page.evaluate(() => { try { const o = JSON.parse(localStorage.getItem('jvds_funnel_local') || '{}'); return (o.counts && o.counts.first_save) || 0; } catch (e) { return 0; } });
    assert.ok(savedFunnel >= 1, 'Save control records first_save (' + savedFunnel + ')');
    await page.evaluate(() => {
      const m = document.querySelector('#modalOverlay.open, .mo.open, .modal-overlay.open');
      if (!m) return;
      const x = m.querySelector('.mbc, .btn-cancel, [data-on="closeModal"]');
      if (x) x.click(); else m.classList.remove('open');
    });

    await page.evaluate(() => { const b = document.querySelector('[data-jv-export]'); if (b) b.click(); });
    await wait(300);
    const handoff = await page.evaluate(() => Array.from(document.querySelectorAll('.jv-next-card')).map((a) => a.getAttribute('href')));
    assert.ok(
      handoff.some((h) => /buildlab/.test(h)) && handoff.some((h) => /engine-blender/.test(h)) &&
      handoff.some((h) => /world-builder-3d/.test(h)) && handoff.some((h) => /engine-godot/.test(h)),
      'export dialog offers cross-tool handoff links (' + handoff.join(', ') + ')'
    );
    await page.evaluate(() => { const b = document.querySelector('.jv-fmt[data-fmt="obj"]'); if (b) b.click(); });
    await wait(700);
    const exportedFunnel = await page.evaluate(() => { try { const o = JSON.parse(localStorage.getItem('jvds_funnel_local') || '{}'); return (o.counts && o.counts.first_export) || 0; } catch (e) { return 0; } });
    assert.ok(exportedFunnel >= 1, 'export records first_export (' + exportedFunnel + ')');

    await page.evaluate(() => { const b = document.querySelector('#jvShareCode'); if (b) b.click(); });
    await wait(300);
    const sharedFunnel = await page.evaluate(() => { try { const o = JSON.parse(localStorage.getItem('jvds_funnel_local') || '{}'); return (o.counts && o.counts.first_share) || 0; } catch (e) { return 0; } });
    assert.ok(sharedFunnel >= 1, 'share code records first_share (' + sharedFunnel + ')');
    await page.evaluate(() => { const b = document.querySelector('.jv-export-x'); if (b) b.click(); });

    // Canvas is labelled for assistive tech and the stats text is readable.
    const a11y = await page.evaluate(() => {
      const c = document.querySelector('#bsHost #viewport canvas');
      const stats = document.querySelector('#bsHost [class$="-stats"]');
      return {
        label: c ? c.getAttribute('aria-label') : null,
        tab: c ? c.getAttribute('tabindex') : null,
        statsSize: stats ? parseFloat(getComputedStyle(stats).fontSize) : 0
      };
    });
    assert.ok(a11y.label && /preview/i.test(a11y.label), 'canvas has a descriptive aria-label');
    assert.equal(a11y.tab, '0', 'canvas is keyboard focusable');
    assert.ok(a11y.statsSize >= 10, 'stats text is at least 10px (' + a11y.statsSize + ')');
    console.log('PASS funnel records save/export/share and the canvas is labelled');

    // Switching presets uses a different auto-save key.
    await page.evaluate(() => {
      const chip = Array.prototype.find.call(document.querySelectorAll('.bs-chip'), (b) => b.dataset.id === 'robot');
      chip.click();
    });
    await page.waitForFunction(() => window._builderGetState && document.querySelector('#bsHost .bs-stage') && location.search.indexOf('robot') >= 0, { timeout: 20000 });
    await wait(400);
    const keys = await page.evaluate(() => {
      const s = window._builderGetState();
      window._builderSetState(s);
      window.builderScheduleAutoSave();
      return { rocket: !!localStorage.getItem('jvds-autosave-rocket') };
    });
    await wait(1600);
    const robotKey = await page.evaluate(() => !!localStorage.getItem('jvds-autosave-robot'));
    assert.ok(keys.rocket, 'rocket auto-save kept after switching');
    assert.ok(robotKey, 'robot auto-save uses its own key');
    console.log('PASS switching presets keeps each build in its own auto-save slot');

    await page.close();

    // Phone: no overflow and the shortcut button is hidden (keyboard-only).
    const mob = await browser.newPage();
    await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await mob.goto(base + '/workshops/3d-builder.html?preset=rocket', { waitUntil: 'load', timeout: 30000 });
    await mob.waitForFunction(() => window._builderGetState && document.querySelector('#bsHost .bs-stage'), { timeout: 20000 });
    const mobile = await mob.evaluate(() => {
      const help = document.querySelector('.bs-help');
      return {
        globals: typeof window.builderScheduleAutoSave === 'function',
        help: help ? getComputedStyle(help).display : 'missing',
        overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
      };
    });
    assert.ok(mobile.globals, 'extras load on mobile');
    assert.equal(mobile.help, 'none', 'help button is hidden on phones');
    assert.ok(mobile.overflow <= 2, 'no horizontal overflow (' + mobile.overflow + ')');
    await mob.close();

    assert.deepEqual(errors, [], 'console/page errors: ' + errors.slice(0, 2).join(' | '));
    console.log('PASS no console or page errors');
    console.log('\nALL 3D BUILDER EXTRAS CHECKS PASSED');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
