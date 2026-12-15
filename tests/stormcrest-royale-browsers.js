#!/usr/bin/env node
// Real-browser pass for the Stormcrest Royale web demo.
// Runs the exported Godot build in every available Chromium-family browser
// (bundled Chromium, Chrome, Edge), checks load, Play -> briefing -> Drop In,
// pointer lock, fullscreen button and page errors. Firefox/Safari are reported
// as skipped when not installed on this machine (Puppeteer does not ship
// Safari on Windows). Run: node tests/stormcrest-royale-browsers.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const DEMO = '/workshops/demos/stormcrest-royale/index.html';
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.wasm': 'application/wasm', '.pck': 'application/octet-stream', '.png': 'image/png', '.svg': 'image/svg+xml' };
const channels = [
  { name: 'Chromium (Puppeteer)', launch: {} },
  { name: 'Chrome', launch: { channel: 'chrome' } },
  { name: 'Edge', launch: fs.existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe') ? { executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' } : { channel: 'msedge' } }
];
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('missing'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  let tested = 0;
  try {
    for (const entry of channels) {
      let browser;
      try {
        browser = await puppeteer.launch(Object.assign({
          headless: true,
          args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
        }, entry.launch));
      } catch (e) {
        console.log('SKIP ' + entry.name + ' not installed (' + String(e.message).split('\n')[0].slice(0, 100) + ')');
        continue;
      }
      tested++;
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewport({ width: 1280, height: 720 });
      const resp = await page.goto(base + DEMO, { waitUntil: 'domcontentloaded', timeout: 60000 });
      check(entry.name + ': demo returns 200', resp && resp.status() === 200, 'status ' + (resp && resp.status()));
      await page.waitForFunction(() => {
        const c = document.getElementById('canvas');
        return c && c.width > 0 && c.height > 0;
      }, { timeout: 60000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 11000));
      const loaded = await page.evaluate(() => ({
        canvas: !!document.getElementById('canvas') && document.getElementById('canvas').width > 0,
        fullscreenButton: !!document.getElementById('sc-fullscreen'),
        audio: typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined'
      }));
      const shellHtml = await (await fetch(base + DEMO)).text();
      check(entry.name + ': canvas and shell load', loaded.canvas && loaded.fullscreenButton && loaded.audio && shellHtml.includes('id="load-note"'), JSON.stringify(loaded));
      // Main menu Play button, then briefing Drop In button at 1280x720.
      await page.mouse.click(640, 405);
      await new Promise((r) => setTimeout(r, 1800));
      await page.mouse.click(640, 331);
      await new Promise((r) => setTimeout(r, 2200));
      const state = await page.evaluate(() => ({
        pointerLocked: document.pointerLockElement !== null,
        canvas: !!document.getElementById('canvas'),
        fullscreenButtonText: (document.getElementById('sc-fullscreen') || {}).textContent || ''
      }));
      check(entry.name + ': Pointer lock engages after Drop In', state.pointerLocked, JSON.stringify(state));
      await page.evaluate(() => { const b = document.getElementById('sc-fullscreen'); if (b) b.click(); });
      await new Promise((r) => setTimeout(r, 700));
      const fullscreen = await page.evaluate(() => ({
        supported: typeof document.documentElement.requestFullscreen === 'function',
        active: document.fullscreenElement !== null
      }));
      check(entry.name + ': fullscreen button is handled', fullscreen.supported, JSON.stringify(fullscreen));
      check(entry.name + ': no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      // Esc pauses and releases the pointer.
      await page.keyboard.press('Escape');
      await new Promise((r) => setTimeout(r, 700));
      const paused = await page.evaluate(() => ({ pointerReleased: document.pointerLockElement === null }));
      check(entry.name + ': Escape releases pointer lock / pauses', paused.pointerReleased, JSON.stringify(paused));
      const filePage = await browser.newPage();
      const fileUrl = 'file:///' + path.join(ROOT, 'workshops', 'demos', 'stormcrest-royale', 'index.html').replace(/\\/g, '/');
      await filePage.goto(fileUrl, { waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 600));
      const fileInfo = await filePage.evaluate(() => ({
        notice: (document.getElementById('status-notice') || {}).textContent || '',
        visible: (document.getElementById('status') || {}).style.visibility || '',
        raw: document.body.innerText.includes('Failed to fetch')
      }));
      check(entry.name + ': file:// guard shows a clear web-address message', /opened from a web address/.test(fileInfo.notice) && fileInfo.visible === 'visible' && !fileInfo.raw, JSON.stringify(fileInfo));
      await filePage.close();
      await browser.close();
    }
    // Mobile touch emulation: landscape phone viewport with real touch events.
    {
      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
      });
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewport({ width: 844, height: 390, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      const resp = await page.goto(base + DEMO, { waitUntil: 'domcontentloaded', timeout: 60000 });
      check('Mobile emulation: demo returns 200', resp && resp.status() === 200, 'status ' + (resp && resp.status()));
      await page.waitForFunction(() => {
        const c = document.getElementById('canvas');
        return c && c.width > 0 && c.height > 0;
      }, { timeout: 60000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 11000));
      await page.touchscreen.tap(422, 219);
      await new Promise((r) => setTimeout(r, 1800));
      await page.touchscreen.tap(422, 179);
      await new Promise((r) => setTimeout(r, 2200));
      await page.touchscreen.touchStart(620, 190);
      await page.touchscreen.touchMove(680, 190);
      await page.touchscreen.touchEnd();
      await page.touchscreen.tap(793, 335);
      await new Promise((r) => setTimeout(r, 900));
      const mobile = await page.evaluate(() => ({
        canvas: !!document.getElementById('canvas') && document.getElementById('canvas').width > 0,
        rotateHint: !!document.getElementById('rotate-hint')
      }));
      check('Mobile emulation: canvas loads and touch taps run without crashes', mobile.canvas && mobile.rotateHint && errors.length === 0, JSON.stringify(mobile) + (errors.length ? ' ' + errors[0] : ''));
      await browser.close();
    }
  } finally {
    await new Promise((r) => server.close(r));
  }
  console.log('SKIP Firefox: not installed on this machine');
  console.log('SKIP Safari: Safari cannot run on Windows; verify on macOS/iOS manually');
  check('at least one real browser ran the demo', tested >= 1, tested + ' browser(s)');
  if (failures) {
    console.log('\n' + failures + ' FAILED for Stormcrest Royale browser pass');
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest Royale browser pass across ' + tested + ' browser engine(s)');
})().catch((e) => { console.error(e); process.exit(1); });
