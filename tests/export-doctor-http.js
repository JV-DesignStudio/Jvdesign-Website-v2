/* Export Doctor runtime checks: sprite, WAV, OBJ and JSON validation at 390/1440. */
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.normalize(path.join(root, u));
  if (!f.startsWith(path.normalize(root)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

let failures = 0;
function check(name, ok, detail = '') { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); if (!ok) failures++; }
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function drop(page, payload) {
  await page.evaluate(async (p) => {
    document.getElementById('resetBtn').click();
    const sel = document.getElementById('target');
    sel.value = p.target || 'auto';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    function makeWav(sec) {
      const rate = 44100, bits = 16, ch = 1, n = Math.max(1, Math.floor(rate * sec)), dataSize = n * ch * bits / 8;
      const buf = new ArrayBuffer(44 + dataSize), v = new DataView(buf);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + dataSize, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * ch * bits / 8, true);
      v.setUint16(32, ch * bits / 8, true); v.setUint16(34, bits, true);
      w(36, 'data'); v.setUint32(40, dataSize, true);
      return buf;
    }
    let blob;
    if (p.kind === 'png') {
      const c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
      const x = c.getContext('2d');
      x.fillStyle = '#ff0044'; x.fillRect(0, 0, Math.min(16, p.w), Math.min(16, p.h));
      blob = await new Promise(r => c.toBlob(r, 'image/png'));
    } else if (p.kind === 'wav') {
      blob = new Blob([makeWav(p.seconds)], { type: 'audio/wav' });
    } else {
      blob = new Blob([p.text], { type: p.mime || 'application/json' });
    }
    const file = new File([blob], p.name, { type: blob.type });
    const dt = new DataTransfer(); dt.items.add(file);
    document.getElementById('dropZone').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, payload);
  await page.waitForFunction(() => !document.getElementById('results').hidden, { timeout: 8000 });
  return page.evaluate(() => ({
    verdict: (document.getElementById('verdict').textContent || '').trim(),
    checks: [...document.querySelectorAll('#checkList li')].map(li => li.textContent),
    next: [...document.querySelectorAll('#nextSteps a')].map(a => a.textContent)
  }));
}

const level = { schemaVersion: '1.1', meta: { width: 16, height: 8 }, layers: [{ name: 'Ground', data: Array(128).fill(0) }], tileDefs: [{ id: 1 }], collision: Array(128).fill(0) };
const tileset = { app: 'jvds-tileset', version: 1, tileSize: 16, columns: 2, rows: 2, image: 'data:image/png;base64,AA', tiles: [{ solid: true }, { solid: false }, { solid: false }, { solid: false }] };
const obj = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvn 0 0 1\nf 1/1/1 2/1/1 3/1/1\n';

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    for (const vp of [{ name: '390', w: 390, h: 844, m: true }, { name: '1440', w: 1440, h: 900, m: false }]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      page.on('console', m => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|ERR_ABORTED/i.test(t)) return;
        errors.push('console: ' + t.slice(0, 100));
      });
      await page.setViewport({ width: vp.w, height: vp.h, isMobile: vp.m, hasTouch: vp.m });
      await page.evaluateOnNewDocument(() => {
        try {
          if (!sessionStorage.getItem('__ed_seeded')) {
            localStorage.clear();
            localStorage.setItem('jvds-cookie-consent', 'accepted');
            localStorage.setItem('jvds_mascot_coach_dismissed', '1');
            sessionStorage.setItem('__ed_seeded', '1');
          }
        } catch (e) {}
      });
      await page.goto(base + '/tools/export-doctor.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForSelector('#dropZone', { timeout: 15000 });
      await sleep(500);
      if (await page.$('#cookie-decline')) await page.click('#cookie-decline').catch(() => {});

      const shell = await page.evaluate(() => ({
        title: document.title,
        echo: /Echo/i.test(document.body.textContent),
        overflow: document.documentElement.scrollWidth - window.innerWidth
      }));
      check(vp.name + ': title names the tool', /Export Doctor/i.test(shell.title), shell.title);
      check(vp.name + ': Echo is present', shell.echo);
      check(vp.name + ': no horizontal overflow', shell.overflow <= 2, String(shell.overflow));

      if (vp.name === '1440') {
        const p1 = await drop(page, { kind: 'png', w: 32, h: 16, name: 'sheet.png' });
        check('sprite sheet: ready', p1.verdict === 'Ready to use', p1.verdict);
        check('sprite sheet: counts 2 frames', p1.checks.join(' ').indexOf('2 frames') >= 0, p1.checks.join(' | '));
        check('sprite sheet: suggests Pixel Studio', p1.next.includes('Open Pixel Studio'), p1.next.join(', '));

        const p2 = await drop(page, { kind: 'png', w: 30, h: 20, name: 'odd.png' });
        check('odd image: needs a fix', p2.verdict === 'Needs a fix', p2.verdict);
        check('odd image: explains the tile mismatch', p2.checks.join(' ').indexOf('does not divide by 16') >= 0, p2.checks.join(' | '));

        const w = await drop(page, { kind: 'wav', seconds: 0.2, name: 'blip.wav' });
        check('wav: ready', w.verdict === 'Ready to use', w.verdict);
        check('wav: reports duration', w.checks.join(' ').indexOf('Length: 0.20 seconds') >= 0, w.checks.join(' | '));

        const o = await drop(page, { kind: 'text', text: obj, mime: 'text/plain', name: 'tri.obj' });
        check('obj: ready', o.verdict === 'Ready to use', o.verdict);
        check('obj: reports geometry', o.checks.join(' ').indexOf('3 vertices') >= 0 && o.checks.join(' ').indexOf('1 faces') >= 0, o.checks.join(' | '));

        const lv = await drop(page, { kind: 'text', text: JSON.stringify(level), name: 'level.json', target: 'level' });
        check('world level JSON: ready', lv.verdict === 'Ready to use', lv.verdict);
        check('world level JSON: reports size', lv.checks.join(' ').indexOf('16 x 8') >= 0, lv.checks.join(' | '));

        const ts = await drop(page, { kind: 'text', text: JSON.stringify(tileset), name: 'tileset.json', target: 'tileset' });
        check('tileset JSON: ready', ts.verdict === 'Ready to use', ts.verdict);
        check('tileset JSON: reports tiles', ts.checks.join(' ').indexOf('4 tiles') >= 0, ts.checks.join(' | '));

        const bad = await drop(page, { kind: 'text', text: '{not json', name: 'broken.json' });
        check('broken JSON: needs a fix', bad.verdict === 'Needs a fix', bad.verdict);
        check('broken JSON: explains why', bad.checks.join(' ').indexOf('not valid JSON') >= 0, bad.checks.join(' | '));
      } else {
        const p1 = await drop(page, { kind: 'png', w: 32, h: 16, name: 'sheet.png' });
        check('390 sprite sheet: ready', p1.verdict === 'Ready to use', p1.verdict);
        const w = await drop(page, { kind: 'wav', seconds: 0.2, name: 'blip.wav' });
        check('390 wav: ready', w.verdict === 'Ready to use', w.verdict);
      }

      check(vp.name + ': no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
  console.log(failures ? '\n' + failures + ' FAILURE(S)' : '\nALL EXPORT DOCTOR CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
