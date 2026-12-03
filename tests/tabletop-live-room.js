/* Tabletop Studio live room proof.

   Runs a small local WebSocket relay that speaks the same protocol as the
   Cloudflare Durable Object, then checks two browser pages share one board.

   Covers:
   - live room block is hidden until a backend is configured
   - Start live room creates a code and puts ?room= in the URL
   - a second page joins and receives the board
   - an edit on one page reaches the other
   - presence counts 2, then 1 after a page closes
   - no browser errors

   Run: node tests/tabletop-live-room.js
*/
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const { WebSocketServer } = require('ws');

const root = path.resolve(__dirname, '..');
const R = path.normalize(root);
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : ''));
  if (!ok) failures++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const mime = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg'
};

// One origin serves the site and the room relay, so the test avoids the
// loopback address-space permission prompt that Chrome shows for two ports.
const rooms = new Map();
function roomFor(code) {
  if (!rooms.has(code)) rooms.set(code, { board: null, rev: 0, clients: new Set() });
  return rooms.get(code);
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/room') {
    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 'TEST01', ws: '/room/TEST01/ws' }));
    return;
  }
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.normalize(path.join(root, u));
  if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404);
    return res.end('missing');
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const match = (req.url || '').match(/^\/room\/([A-Z0-9]{4,8})\/ws$/);
  if (!match) return socket.destroy();
  const room = roomFor(match[1]);
  wss.handleUpgrade(req, socket, head, (ws) => {
    room.clients.add(ws);
    ws.send(JSON.stringify({ type: 'hello', rev: room.rev, board: room.board, clients: room.clients.size }));
    for (const peer of room.clients) {
      if (peer !== ws) peer.send(JSON.stringify({ type: 'presence', clients: room.clients.size }));
    }
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(String(raw)); } catch (e) { return; }
      if (!msg || msg.type !== 'state' || !msg.board) return;
      room.rev += 1;
      room.board = msg.board;
      const text = JSON.stringify({ type: 'state', rev: room.rev, board: room.board, from: msg.from || null });
      for (const peer of room.clients) {
        if (peer !== ws) peer.send(text);
      }
    });
    ws.on('close', () => {
      room.clients.delete(ws);
      for (const peer of room.clients) {
        peer.send(JSON.stringify({ type: 'presence', clients: room.clients.size }));
      }
    });
  });
});

async function prepare(page, base) {
  await page.setViewport({ width: 1024, height: 800 });
  await page.evaluateOnNewDocument((backend) => {
    try {
      localStorage.setItem('jv_room_backend', backend);
      localStorage.setItem('jvds-tabletop-simple', '0');
      localStorage.setItem('jvds_studio_settings', JSON.stringify({ seenWalkthrough: true }));
      localStorage.setItem('jvds-cookie-consent', 'declined');
      if (!sessionStorage.getItem('__tt_room_cleared')) {
        sessionStorage.setItem('__tt_room_cleared', '1');
        localStorage.removeItem('jvds-tabletop-v1');
        localStorage.removeItem('jvds-tabletop-v2');
      }
    } catch (e) {}
  }, base);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (req.isNavigationRequest() && /\/tools\/tabletop-studio\.html/.test(url)) {
      let html = fs.readFileSync(path.join(root, 'tools', 'tabletop-studio.html'), 'utf8');
      html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/i, '');
      req.respond({ status: 200, contentType: 'text/html', body: html });
      return;
    }
    if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) {
      req.continue();
      return;
    }
    req.abort();
  });
}

(async () => {
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  // Local Network Access checks block ws:// between two test ports in headless
  // Chrome even when both are loopback. Production uses https, so disable only
  // for this local proof.
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-features=LocalNetworkAccessChecks']
  });

  try {
    const errors = [];
    const pageA = await browser.newPage();
    pageA.on('pageerror', (e) => errors.push('A pageerror: ' + e.message));
    pageA.on('console', (m) => {
      if (m.type() !== 'error') return;
      const text = m.text();
      if (/ERR_NETWORK|Failed to load resource|ERR_ABORTED|ERR_FAILED|net::ERR/.test(text)) return;
      errors.push('A console: ' + text.slice(0, 200));
    });
    await prepare(pageA, base);

    await pageA.goto(base + '/tools/tabletop-studio.html', { waitUntil: 'load', timeout: 30000 });
    await pageA.waitForSelector('#ttTerrain .tt-swatch', { timeout: 15000 });
    await wait(400);

    const sheetClosedAtStart = await pageA.evaluate(() => document.getElementById('ttQrModal').hidden);
    check('share sheet starts closed', sheetClosedAtStart);

    await pageA.evaluate(() => document.querySelector('[data-template="snakes"]').click());
    await wait(500);
    await pageA.evaluate(() => document.getElementById('ttSyncBtn').click());
    await wait(500);
    const roomVisible = await pageA.evaluate(() => ({
      open: !document.getElementById('ttQrModal').hidden,
      room: !document.getElementById('ttRoom').hidden,
      start: !!document.getElementById('ttRoomStart') && !document.getElementById('ttRoomStart').hidden
    }));
    check('share sheet shows the Play together block', roomVisible.open && roomVisible.room && roomVisible.start, JSON.stringify(roomVisible));

    await pageA.evaluate(() => document.getElementById('ttRoomStart').click());
    await pageA.waitForFunction(() => /[?&]room=TEST01/.test(location.search), { timeout: 8000 }).catch(() => {});
    await wait(700);
    const started = await pageA.evaluate(() => ({
      url: location.search,
      chip: !document.getElementById('ttLiveChip').hidden,
      status: document.getElementById('ttRoomStatus').textContent,
      leave: !document.getElementById('ttRoomLeave').hidden
    }));
    check('Start live room puts the room code in the URL', /room=TEST01/.test(started.url), started.url);
    check('live chip appears while in a room', started.chip, JSON.stringify(started));
    check('share sheet offers Leave room', started.leave);
    const shareUrl = await pageA.evaluate(() => document.getElementById('ttQrUrl').textContent);
    check('share sheet link switches to the room link', /room=TEST01/.test(shareUrl), shareUrl);
    if (!/room=TEST01/.test(started.url)) throw new Error('room did not start: ' + JSON.stringify(started) + ' errors: ' + errors.join(' | '));

    const pageB = await browser.newPage();
    pageB.on('pageerror', (e) => errors.push('B pageerror: ' + e.message));
    pageB.on('console', (m) => {
      if (m.type() !== 'error') return;
      const text = m.text();
      if (/ERR_NETWORK|Failed to load resource|ERR_ABORTED|ERR_FAILED|net::ERR/.test(text)) return;
      errors.push('B console: ' + text.slice(0, 200));
    });
    await prepare(pageB, base);

    await pageB.goto(base + '/tools/tabletop-studio.html?room=TEST01', { waitUntil: 'load', timeout: 30000 });
    await pageB.waitForSelector('#ttTerrain .tt-swatch', { timeout: 15000 });
    await pageB.waitForFunction(() => {
      const chip = document.getElementById('ttLiveChip');
      return chip && !chip.hidden;
    }, { timeout: 8000 });
    await wait(900);

    const joined = await pageB.evaluate(() => ({
      url: location.search,
      chip: document.getElementById('ttLiveChip').textContent,
      name: document.getElementById('ttBoardName').value
    }));
    check('a second page joins the room from the link', /room=TEST01/.test(joined.url), joined.url);
    check('the joiner receives the shared board', joined.name === 'Snakes and Ladders', joined.name);

    const presenceA = await pageA.evaluate(() => document.getElementById('ttRoomStatus').textContent);
    check('presence shows two people', /2 people/.test(presenceA), presenceA);

    await pageB.evaluate(() => {
      const el = document.getElementById('ttBoardName');
      el.value = 'Live Room Test';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await wait(1600);
    const receivedOnA = await pageA.evaluate(() => ({
      name: document.getElementById('ttBoardName').value,
      chip: document.getElementById('ttLiveChip').textContent
    }));
    check('an edit on one page reaches the other', receivedOnA.name === 'Live Room Test', JSON.stringify(receivedOnA));

    await pageB.close();
    await pageA.waitForFunction(() => /1 person/.test(document.getElementById('ttRoomStatus').textContent), { timeout: 8000 }).catch(() => {});
    const presenceAfter = await pageA.evaluate(() => document.getElementById('ttRoomStatus').textContent);
    check('presence drops when someone leaves', /1 person/.test(presenceAfter), presenceAfter);

    await pageA.evaluate(() => document.getElementById('ttRoomLeave').click());
    await wait(500);
    const left = await pageA.evaluate(() => ({
      url: location.search,
      chip: document.getElementById('ttLiveChip').hidden,
      start: !document.getElementById('ttRoomStart').hidden
    }));
    check('Leave room clears the room code', !/room=/.test(left.url), left.url);
    check('Leave room hides the live chip and offers Start again', left.chip && left.start, JSON.stringify(left));

    check('no browser errors', errors.length === 0, errors.slice(0, 3).join(' | '));

    const offPage = await browser.newPage();
    await offPage.setViewport({ width: 1024, height: 800 });
    await offPage.evaluateOnNewDocument(() => {
      try { localStorage.removeItem('jv_room_backend'); } catch (e) {}
    });
    await offPage.setRequestInterception(true);
    offPage.on('request', (req) => {
      const url = req.url();
      if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) req.continue();
      else req.abort();
    });
    await offPage.goto(base + '/tools/tabletop-studio.html', { waitUntil: 'load', timeout: 30000 });
    await offPage.waitForSelector('#ttTerrain .tt-swatch', { timeout: 15000 });
    await wait(400);
    const off = await offPage.evaluate(() => ({
      hidden: document.getElementById('ttRoom').hidden,
      backend: localStorage.getItem('jv_room_backend')
    }));
    check('live room block stays hidden when no backend is configured', off.hidden && !off.backend, JSON.stringify(off));
    await offPage.close();

    await pageA.close();
  } finally {
    await browser.close();
    server.close();
    if (server.closeAllConnections) server.closeAllConnections();
    wss.close();
  }

  if (failures) {
    console.log('\n' + failures + ' check(s) failed');
    process.exit(1);
  }
  console.log('\nPASS tabletop-live-room: start, join, sync, presence and leave');
})().catch((err) => {
  console.error(err);
  try { server.close(); } catch (e) {}
  process.exit(1);
});
