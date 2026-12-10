/* Trading Card Designer (tools/trading-card-designer.html) parity checks.

   The tool already has undo/redo, autosave and #card= share links. This proves
   they actually work on the device, which the existing http/HiDPI tests do not:
   - autosave restores the card on reload
   - undo/redo revert a change
   - Copy Share Link reopens the same card on a clean device
   - 390px layout stays inside the viewport

   Run: node tests/trading-card-designer-parity.js
*/
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '..');
let failures = 0;
function check(name, ok, detail = '') { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); if (!ok) failures++; }
async function answerCardDialog(page, { value, accept = true } = {}) {
  await page.waitForFunction(() => !!document.getElementById('cardDialogTitle'), { timeout: 5000 });
  if (value !== undefined) await page.$eval('#cardAskInput', (el, v) => { el.value = v; }, value);
  await page.evaluate((accept) => {
    const title = document.getElementById('cardDialogTitle');
    const overlay = title && title.closest('.modal-overlay');
    if (!overlay) return;
    const btn = overlay.querySelector(accept ? '.m-ok' : '.m-cancel');
    if (btn) btn.click();
  }, accept);
}
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const R = path.normalize(root);
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.normalize(path.join(root, u));
  if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const seed = () => { try { localStorage.setItem('jvds_studio_settings', JSON.stringify({ seenWalkthrough: true })); localStorage.setItem('jvds_trading_card_seen_v1', '1'); localStorage.setItem('jvds_mascot_coach_dismissed', '1'); localStorage.setItem('jvds-cookie-consent', 'accepted'); } catch (e) {} };

(async () => {
  server.listen(0);
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const pageUrl = base + '/tools/trading-card-designer.html';
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_NETWORK|Failed to load resource|ERR_ABORTED|ERR_FILE|ERR_FAILED/.test(m.text())) errors.push(m.text().slice(0, 80)); });
    page.on('dialog', d => d.dismiss().catch(() => {}));
    await page.setRequestInterception(true);
    page.on('request', r => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.evaluateOnNewDocument(seed);
    await page.goto(pageUrl, { waitUntil: 'load', timeout: 30000 });
    await new Promise(r => setTimeout(r, 900));

    const tabs = await page.evaluate(() => {
      const out = {};
      out.active = (document.querySelector('.ctrl-tab.on') || {}).textContent;
      out.visible = Array.from(document.querySelectorAll('#controls .ctrl-section')).filter(s => s.style.display !== 'none').length;
      const art = document.querySelector('.ctrl-tab[data-tab="art"]');
      if (art) art.click();
      out.afterArt = (document.querySelector('.ctrl-tab.on') || {}).textContent;
      const exportStep = document.querySelector('.qs-step[data-tab="export"]');
      if (exportStep) exportStep.click();
      out.afterStep = (document.querySelector('.ctrl-tab.on') || {}).textContent;
      const design = document.querySelector('.ctrl-tab[data-tab="design"]');
      if (design) design.click();
      out.afterDesign = (document.querySelector('.ctrl-tab.on') || {}).textContent;
      return out;
    });
    check('tabs show one group at a time', tabs.active === 'Design' && tabs.visible === 5 && tabs.afterArt === 'Art' && tabs.afterStep === 'Export' && tabs.afterDesign === 'Design', JSON.stringify(tabs));

    const surprise = await page.evaluate(() => {
      const b = document.querySelector('[data-on="surpriseMe"]');
      if (b) b.click();
      return { toast: document.getElementById('toast').textContent, name: document.getElementById('cardName').value };
    });
    check('surprise me builds a card', /Surprise/.test(surprise.toast) && surprise.name.length > 0, JSON.stringify(surprise));

    const buttons = await page.evaluate(() => {
      const moves = document.getElementById('modeMoves'); moves.click();
      const movesOn = document.getElementById('movesPanel').style.display !== 'none';
      const back = document.getElementById('viewBackBtn'); back.click();
      const backView = document.getElementById('viewBackBtn').classList.contains('on');
      const front = document.getElementById('viewFrontBtn'); front.click();
      const frontView = document.getElementById('viewFrontBtn').classList.contains('on');
      return { movesOn, backView, frontView };
    });
    check('button handlers work under CSP', buttons.movesOn && buttons.backView && buttons.frontView, JSON.stringify(buttons));

    const typeState = await page.evaluate(() => {
      const stats = document.getElementById('modeStats'); stats.click();
      const view = document.getElementById('viewFrontBtn'); view.click();
      const type = document.querySelectorAll('#typeGrid .type-btn')[1]; type.click();
      return {
        statsOn: stats.classList.contains('on'),
        viewOn: view.classList.contains('on'),
        typeOn: type.classList.contains('on'),
        labels: Array.from(document.querySelectorAll('#typeGrid .type-btn')).map(b => b.textContent).join('|')
      };
    });
    check('choosing a type keeps Stats and View selected', typeState.statsOn && typeState.viewOn && typeState.typeOn, JSON.stringify(typeState));
    check('type buttons use real symbols', !/🎮|\?/.test(typeState.labels), typeState.labels);

    const topBar = await page.evaluate(() => {
      const cv = document.getElementById('card-canvas');
      const ctx = cv.getContext('2d');
      const d = cv.width / 400;
      const sum = (x, y) => { const p = ctx.getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data; return p[0] + p[1] + p[2]; };
      return { top: sum(200, 12), below: sum(200, 64) };
    });
    check('name bar is drawn in the preview', topBar.top < topBar.below, JSON.stringify(topBar));

    const print = await page.evaluate(() => ({
      layouts: ['poker', 'mini', 'tarot'].map(k => window.printLayout(k, 3)),
      sheet: window.TCD_SHEET
    }));
    check('exact-size print fits every card size', print.layouts.every(l => l.dw <= l.W + 1 && l.dh <= l.H + 1), JSON.stringify(print.layouts));
    check('print sheet is 300 DPI A4', print.sheet && print.sheet.w === 2480 && print.sheet.h === 3508, JSON.stringify(print.sheet));

    const art = await page.evaluate(() => {
      const fit = document.getElementById('artFitBtn'); fit.click();
      const fitLabel = fit.textContent;
      const sticker = document.querySelector('#stickerRow .sticker-btn');
      if (sticker) sticker.click();
      return { fitLabel, emoji: document.getElementById('artEmoji').value };
    });
    check('art fit toggle and sticker picker work', /Fit: Fit/.test(art.fitLabel) && art.emoji.length > 0, JSON.stringify(art));

    const stickerLayers = await page.evaluate(() => {
      window.addSticker();
      const rows = document.querySelectorAll('#stickerLayers .sticker-layer-row').length;
      const count = (window.collectCardData().stickers || []).length;
      window.setStickerEmoji(0, '🔮');
      const emoji = window.collectCardData().stickers[0].emoji;
      window.removeSticker(0);
      return { rows, count, emoji, after: document.querySelectorAll('#stickerLayers .sticker-layer-row').length };
    });
    check('sticker layers add, edit and remove', stickerLayers.rows === 1 && stickerLayers.count === 1 && stickerLayers.emoji === '🔮' && stickerLayers.after === 0, JSON.stringify(stickerLayers));

    const pixel = await page.evaluate(async () => {
      try { localStorage.setItem('jvds_sprite_player', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='); } catch (e) {}
      const btn = document.querySelector('[data-on="usePixelArt"]');
      if (btn) btn.click();
      await new Promise(r => setTimeout(r, 250));
      return document.getElementById('toast').textContent;
    });
    check('pixel art import loads a sprite', /Pixel art/.test(pixel), pixel);

    const pinch = await page.evaluate(() => {
      const cv = document.getElementById('card-canvas');
      const box = cv.getBoundingClientRect();
      const base = +document.getElementById('artScale').value;
      const fire = (type, id, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }));
      fire('pointerdown', 1, box.left + 20, box.top + 20);
      fire('pointerdown', 2, box.left + 70, box.top + 70);
      fire('pointermove', 2, box.left + 160, box.top + 160);
      const after = +document.getElementById('artScale').value;
      fire('pointerup', 1, box.left + 20, box.top + 20);
      fire('pointerup', 2, box.left + 160, box.top + 160);
      return { base, after };
    });
    check('two-finger pinch zooms the art', pinch.after > pinch.base && pinch.after <= 2, JSON.stringify(pinch));

    const qr = await page.evaluate(async () => {
      const btn = document.querySelector('[data-on="showQR"]');
      if (btn) btn.click();
      await new Promise(r => setTimeout(r, 250));
      const img = document.getElementById('qrImg');
      const open = document.getElementById('qrModal').classList.contains('open');
      const src = (img && img.src) || '';
      if (window.closeQR) window.closeQR();
      return { open, isData: /^data:image/.test(src) };
    });
    check('QR code renders for the share link', qr.open && qr.isData, JSON.stringify(qr));

    const backExport = await page.evaluate(() => new Promise(resolve => {
      const origCreate = document.createElement.bind(document);
      let filename = '';
      document.createElement = function (tag) { const el = origCreate(tag); if (tag === 'a') { el.click = () => { filename = el.download; }; } return el; };
      const origURL = URL.createObjectURL; URL.createObjectURL = () => 'blob:mock';
      document.getElementById('viewBackBtn').click();
      window.exportPNG();
      setTimeout(() => {
        URL.createObjectURL = origURL; document.createElement = origCreate;
        document.getElementById('viewFrontBtn').click();
        resolve({ filename });
      }, 1000);
    }));
    check('downloading from Back exports the card back', /_back/.test(backExport.filename), backExport.filename);

    const savedName = await page.evaluate(() => document.getElementById('cardName').value);
    await page.evaluate(() => { try { localStorage.removeItem('jvds_trading_card_library'); } catch (e) {} });
    await page.evaluate(() => { const btn = document.querySelector('[data-on="saveToLibrary"]'); if (btn) btn.click(); });
    await answerCardDialog(page, { value: 'Test Card' });
    await new Promise(r => setTimeout(r, 600));
    const lib = await page.evaluate(() => {
      const list = JSON.parse(localStorage.getItem('jvds_trading_card_library') || '[]');
      const e = list[0];
      return { count: list.length, entryArt: !!(e && e.data && e.data.art), artKey: e && e.artKey, name: e && e.name, warnHidden: document.getElementById('storageWarn').hidden };
    });
    check('library keeps art outside localStorage', lib.count === 1 && lib.entryArt === false && !!lib.artKey && lib.warnHidden === true, JSON.stringify(lib));

    const loaded = await page.evaluate(async (n) => {
      const el = document.getElementById('cardName');
      el.value = 'Changed After Save'; el.dispatchEvent(new Event('input', { bubbles: true }));
      window.loadFromLibrary(0);
      await new Promise(r => setTimeout(r, 600));
      return { name: el.value, art: !!window.collectCardData().art, expected: n };
    }, savedName);
    check('library reload hydrates art from IndexedDB', loaded.name === loaded.expected && loaded.art === true, JSON.stringify(loaded));

    const set = await page.evaluate(async () => {
      const before = JSON.parse(localStorage.getItem('jvds_trading_card_library') || '[]').length;
      window.makeSet();
      await new Promise(r => setTimeout(r, 1200));
      const lib = JSON.parse(localStorage.getItem('jvds_trading_card_library') || '[]');
      const made = lib.slice(0, 9);
      return { added: lib.length - before, names: made.map(e => e.name), hasArt: made.some(e => e.artKey) };
    });
    check('make set adds nine cards', set.added >= 9 && set.hasArt, JSON.stringify(set));

    const setThumbs = await page.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem('jvds_trading_card_library') || '[]').slice(0, 9);
      return { allData: lib.every(e => /^data:image\//.test(e.thumb || '')), distinct: new Set(lib.map(e => e.thumb)).size > 1 };
    });
    check('set cards get individual thumbnails', setThumbs.allData && setThumbs.distinct, JSON.stringify(setThumbs));
    const fallbackThumb = await page.evaluate(() => window.miniThumbFromData({ cardColor: '#123456', artEmoji: '🐉', cardName: 'Imported' }));
    check('imported cards get a preview thumbnail', /^data:image\//.test(fallbackThumb), fallbackThumb.slice(0, 24));

    const tabletop = await page.evaluate(() => {
      const p = window.buildTabletopDeck();
      const ids = p.customCards.map(c => c.id);
      const idSet = new Set(ids);
      return {
        tiles: p.tiles.length === p.cols * p.rows,
        hasCards: p.customCards.length > 0,
        unique: idSet.size === ids.length,
        refs: p.deck.every(d => idSet.has(d.c)),
        hex: p.customCards.every(c => /^#[0-9a-f]{3,8}$/i.test(c.color)),
        names: p.customCards.every(c => c.name.length <= 24),
        text: p.customCards.every(c => c.text.length <= 60)
      };
    });
    check('tabletop export is a valid deck file', Object.keys(tabletop).every(k => tabletop[k] === true), JSON.stringify(tabletop));
    const tabletopColor = await page.evaluate(() => window.buildTabletopDeck().customCards[0].color);
    check('tabletop cards use their rarity colour', tabletopColor !== '#f472b6', tabletopColor);

    const layout = await page.evaluate(() => {
      const sel = document.getElementById('cardLayout');
      sel.value = 'big'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const big = window.collectCardData().cardLayout;
      sel.value = 'trainer'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const trainer = window.collectCardData().cardLayout;
      sel.value = 'item'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const item = window.collectCardData().cardLayout;
      sel.value = 'full'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const full = window.collectCardData().cardLayout;
      sel.value = 'classic'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      return { big, trainer, item, full, classic: window.collectCardData().cardLayout };
    });
    check('art size layouts are saved and applied', layout.big === 'big' && layout.trainer === 'trainer' && layout.item === 'item' && layout.full === 'full' && layout.classic === 'classic', JSON.stringify(layout));

    const starter = await page.evaluate(() => {
      const before = JSON.parse(localStorage.getItem('jvds_trading_card_library') || '[]').length;
      window.loadStarterDeck();
      const lib = JSON.parse(localStorage.getItem('jvds_trading_card_library') || '[]');
      return { added: lib.length - before, first: lib[0].name, thumb: /^data:image\//.test(lib[0].thumb || '') };
    });
    check('Starter deck adds nine ready cards', starter.added === 9 && starter.thumb, JSON.stringify(starter));

    const deckHint = await page.evaluate(() => {
      const d = document.getElementById('deckCopies');
      d.value = '3'; d.dispatchEvent(new Event('change', { bubbles: true }));
      const text = document.getElementById('deckHint').textContent;
      d.value = '1'; d.dispatchEvent(new Event('change', { bubbles: true }));
      return text;
    });
    check('deck sheet hint explains card count and copies', /3 copies each/.test(deckHint) && /Fills 9 slots/.test(deckHint), deckHint);

    const deckSlots = await page.evaluate(() => {
      const copies = document.getElementById('deckCopies');
      copies.value = '2';
      const slots = window.buildDeckSlots().map(s => s.name);
      copies.value = '1';
      return { length: slots.length, unique: new Set(slots).size };
    });
    check('deck sheet fills nine slots from the library', deckSlots.length === 9 && deckSlots.unique > 1, JSON.stringify(deckSlots));

    await page.evaluate(() => {
      document.querySelectorAll('.mascot-coach,#cookie-banner').forEach(e => { e.style.display = 'none'; });
      document.querySelector('.ctrl-tab[data-tab="export"]').click();
      window.__deckFile = '';
      const origCreate = document.createElement.bind(document);
      document.createElement = function (tag) {
        const el = origCreate(tag);
        if (tag === 'a') { el.click = () => { window.__deckFile = el.download; }; }
        return el;
      };
      window.__restoreDeck = () => { document.createElement = origCreate; };
    });
    await page.evaluate(() => document.querySelector('[data-on="exportDeckSheet"]').scrollIntoView({ block: 'center' }));
    await page.click('[data-on="exportDeckSheet"]');
    await new Promise(r => setTimeout(r, 12000));
    const deckSheet = await page.evaluate(() => {
      const filename = window.__deckFile || '';
      if (window.__restoreDeck) window.__restoreDeck();
      return { filename };
    });
    check('deck sheet downloads a PNG from a real click', /deck_sheet/.test(deckSheet.filename), deckSheet.filename);

    const libBefore = await page.evaluate(() => ({ name: window.getLibrary()[0].name, count: window.getLibrary().length, thumb: window.getLibrary()[0].thumb }));
    await page.evaluate(() => { window.renameLibrary(0); });
    await answerCardDialog(page, { value: 'Renamed Starter' });
    const libRenamed = await page.evaluate(() => window.getLibrary().map(e => e.name));
    await page.evaluate(() => window.duplicateLibrary(0));
    const libDup = await page.evaluate(() => ({ count: window.getLibrary().length, thumb: window.getLibrary()[0].thumb, names: window.getLibrary().map(e => e.name) }));
    await page.evaluate(() => window.moveLibrary(0, 1));
    const swapped = await page.evaluate((names) => {
      const l = window.getLibrary();
      return l[0].name === names[1] && l[1].name === names[0];
    }, libDup.names);
    const rows = await page.evaluate(() => {
      const q = document.getElementById('libSearch');
      q.value = 'Renamed'; q.dispatchEvent(new Event('input', { bubbles: true }));
      const n = document.querySelectorAll('#libraryList .lib-item').length;
      q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true }));
      return n;
    });
    const libMgmt = { before: libBefore.name, renamed: libRenamed[0], added: libDup.count - libBefore.count, swapped, rows, thumbCopied: !!libBefore.thumb && libDup.thumb === libBefore.thumb };
    check('library rename, duplicate, move and search work', libMgmt.renamed === 'Renamed Starter' && libMgmt.added === 1 && libMgmt.swapped && libMgmt.rows >= 1, JSON.stringify(libMgmt));
    check('duplicate keeps the original thumbnail', libMgmt.thumbCopied, JSON.stringify(libMgmt));

    const copyImg = await page.evaluate(() => new Promise(resolve => {
      let copied = false, filename = '';
      const origClipboard = navigator.clipboard;
      const origCI = window.ClipboardItem;
      try { Object.defineProperty(navigator, 'clipboard', { value: { write: () => { copied = true; return Promise.resolve(); } }, configurable: true }); } catch (e) {}
      window.ClipboardItem = function (o) { this.o = o; };
      const origCreate = document.createElement.bind(document);
      document.createElement = function (tag) { const el = origCreate(tag); if (tag === 'a') { el.click = () => { filename = el.download; }; } return el; };
      const origURL = URL.createObjectURL; URL.createObjectURL = () => 'blob:mock';
      window.copyCardImage();
      setTimeout(() => {
        try { Object.defineProperty(navigator, 'clipboard', { value: origClipboard, configurable: true }); } catch (e) {}
        window.ClipboardItem = origCI;
        URL.createObjectURL = origURL; document.createElement = origCreate;
        resolve({ copied, filename });
      }, 1200);
    }));
    check('Copy card image copies or downloads a PNG', copyImg.copied || /\.png$/.test(copyImg.filename), JSON.stringify(copyImg));

    const printed = await page.evaluate(() => new Promise(resolve => {
      let wrote = '', printed = false;
      const origOpen = window.open;
      window.open = () => ({ document: { write: s => { wrote += s; }, close: () => {} }, focus: () => {}, print: () => { printed = true; } });
      window.printCard();
      setTimeout(() => { window.open = origOpen; resolve({ len: wrote.length, front: /Card front/.test(wrote), back: /Card back/.test(wrote), printed }); }, 1800);
    }));
    check('Print front + back opens a printable page', printed.len > 200 && printed.front && printed.back && printed.printed, JSON.stringify(printed));

    const tarotPrint = await page.evaluate(() => {
      const ps = document.getElementById('printSize'), pb = document.getElementById('printBleed');
      ps.value = 'tarot'; pb.checked = false;
      const out = window.renderPrintCanvas(false);
      const ctx = out.cv.getContext('2d');
      const px = ctx.getImageData(2, 2, 1, 1).data;
      const white = px[0] > 250 && px[1] > 250 && px[2] > 250;
      ps.value = 'poker'; pb.checked = true;
      return { w: out.cv.width, h: out.cv.height, white };
    });
    check('tarot print fills the card box instead of white bars', tarotPrint.w > 800 && tarotPrint.h > 1400 && !tarotPrint.white, JSON.stringify(tarotPrint));

    const fullscreen = await page.evaluate(() => {
      window.toggleFullscreen();
      const on = document.getElementById('preview-wrap').classList.contains('fullscreen');
      window.toggleFullscreen();
      return { on, off: !document.getElementById('preview-wrap').classList.contains('fullscreen') };
    });
    check('Fullscreen preview toggles', fullscreen.on && fullscreen.off, JSON.stringify(fullscreen));

    const artEdit = await page.evaluate(() => new Promise(resolve => {
      const cv = document.createElement('canvas'); cv.width = 4; cv.height = 2;
      const cx = cv.getContext('2d'); cx.fillStyle = '#f00'; cx.fillRect(0, 0, 2, 2); cx.fillStyle = '#00f'; cx.fillRect(2, 0, 2, 2);
      window.setArtFromCanvas(cv);
      setTimeout(() => {
        const beforeW = artImage.width, beforeH = artImage.height;
        window.rotateArt();
        setTimeout(() => {
          const rotated = artImage.width === beforeH && artImage.height === beforeW;
          window.flipArtH();
          setTimeout(() => resolve({ rotated, has: !!artImage }), 300);
        }, 400);
      }, 300);
    }));
    check('Rotate and flip update the artwork', artEdit.rotated && artEdit.has, JSON.stringify(artEdit));
    const tolerance = await page.evaluate(() => {
      const t = document.getElementById('artBgTol'); t.value = '100';
      t.dispatchEvent(new Event('input', { bubbles: true }));
      return document.getElementById('vBgTol').textContent;
    });
    check('Background tolerance is adjustable', tolerance === '100', tolerance);

    const flood = await page.evaluate(() => new Promise(resolve => {
      const cv = document.createElement('canvas'); cv.width = 20; cv.height = 20;
      const cx = cv.getContext('2d');
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, 20, 20);
      cx.strokeStyle = '#000'; cx.lineWidth = 4; cx.strokeRect(2, 2, 16, 16);
      const im = new Image();
      im.onload = () => {
        window.removeBackgroundImage(im).then(({ cv: out, removed }) => {
          const ctx = out.getContext('2d');
          const edge = ctx.getImageData(0, 0, 1, 1).data;
          const centre = ctx.getImageData(10, 10, 1, 1).data;
          resolve({ removed, edgeAlpha: edge[3], centreAlpha: centre[3] });
        }).catch(() => resolve({ removed: 0, edgeAlpha: 255, centreAlpha: 0 }));
      };
      im.src = cv.toDataURL('image/png');
    }));
    check('background removal only clears the connected edge', flood.removed > 0 && flood.edgeAlpha === 0 && flood.centreAlpha > 0, JSON.stringify(flood));

    const frame = await page.evaluate(() => new Promise(resolve => {
      const cv = document.createElement('canvas'); cv.width = 40; cv.height = 56;
      const cx = cv.getContext('2d');
      cx.strokeStyle = '#ff00ff'; cx.lineWidth = 6; cx.strokeRect(3, 3, 34, 50);
      window.setFrameFromDataUrl(cv.toDataURL('image/png'));
      setTimeout(() => {
        const url = window.collectCardData().frameArt || '';
        const chk = document.getElementById('shareArt');
        chk.checked = true;
        const shared = window.shareFrameData();
        chk.checked = false;
        window.removeFrame();
        resolve({ url: /^data:image\//.test(url), shared: /^data:image\//.test(shared || ''), after: window.collectCardData().frameArt || null });
      }, 400);
    }));
    check('custom frame adds, shares and removes', frame.url && frame.shared && !frame.after, JSON.stringify(frame));

    const character = await page.evaluate(async () => {
      try { localStorage.setItem('jvds_character', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='); } catch (e) {}
      const btn = document.querySelector('[data-on="useCharacterArt"]');
      if (btn) btn.click();
      await new Promise(r => setTimeout(r, 250));
      return document.getElementById('toast').textContent;
    });
    check('character art import loads a character', /Character art/.test(character), character);

    const name = 'Upload Warden ' + Date.now();
    await page.evaluate(n => {
      const el = document.getElementById('cardName');
      el.value = n;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, name);
    await new Promise(r => setTimeout(r, 300));

    // Make the card more than a name so the share link has to carry style + moves.
    await page.evaluate(() => {
      window.setAbilityName(0, 'Test Strike');
      window.setAbilityDmg(0, 42);
      window.setAbilityDesc(0, 'Round trip me');
      window.setInfoMode('moves');
      const nf = document.getElementById('nameFont');
      nf.value = 'Cinzel,serif'; nf.dispatchEvent(new Event('change', { bubbles: true }));
      const cl = document.getElementById('cardLayout');
      cl.value = 'big'; cl.dispatchEvent(new Event('change', { bubbles: true }));
      const se = document.getElementById('cardSeries');
      se.value = 'Test Set'; se.dispatchEvent(new Event('input', { bubbles: true }));
      const il = document.getElementById('cardIllust');
      il.value = 'Tester'; il.dispatchEvent(new Event('input', { bubbles: true }));
      const fo = document.getElementById('foilOn');
      fo.checked = true; window.toggleFoil();
      const tl = document.getElementById('typeLabel');
      tl.value = 'Dragon'; tl.dispatchEvent(new Event('input', { bubbles: true }));
      const ts = document.getElementById('typeSymbol');
      ts.value = '🐲'; ts.dispatchEvent(new Event('input', { bubbles: true }));
      const tc = document.getElementById('typeColor');
      tc.value = '#22c55e'; tc.dispatchEvent(new Event('input', { bubbles: true }));
      window.useCustomType();
      const rn = document.getElementById('rarityName');
      rn.value = 'Divine'; rn.dispatchEvent(new Event('input', { bubbles: true }));
      const rc = document.getElementById('rarityColor');
      rc.value = '#ffd700'; rc.dispatchEvent(new Event('input', { bubbles: true }));
      const rs = document.getElementById('rarityStars');
      rs.value = '7'; rs.dispatchEvent(new Event('input', { bubbles: true }));
      window.useCustomRarity();
      const hp = document.getElementById('showHP');
      hp.checked = false; hp.dispatchEvent(new Event('change', { bubbles: true }));
      const ft = document.getElementById('showFooter');
      ft.checked = false; ft.dispatchEvent(new Event('change', { bubbles: true }));
      const frames = document.querySelectorAll('#frameGrid .frame-btn');
      if (frames[3]) frames[3].click();
      const fs = document.getElementById('foilStyle');
      fs.value = 'gold'; fs.dispatchEvent(new Event('change', { bubbles: true }));
      const bt = document.getElementById('cardBackText');
      bt.value = 'Test Back'; bt.dispatchEvent(new Event('input', { bubbles: true }));
      const bp = document.getElementById('backPattern');
      bp.value = 'stars'; bp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await new Promise(r => setTimeout(r, 200));

    const copied = await page.evaluate(async () => {
      const got = [];
      try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { got.push(t); return Promise.resolve(); } }, configurable: true }); } catch (e) {}
      const btn = document.querySelector('[data-on="copyShareLink"]');
      if (btn) btn.click();
      await new Promise(r => setTimeout(r, 80));
      return got[0] || '';
    });
    check('Copy Share Link produces a #card= link', /#card=/.test(copied) && copied.indexOf('/tools/trading-card-designer.html') >= 0, copied.slice(0, 60) + '...');

    // A clean device opens the link and sees the same card name.
    const ctx = await browser.createBrowserContext();
    const fresh = await ctx.newPage();
    const freshErrors = [];
    fresh.on('pageerror', e => freshErrors.push(e.message));
    await fresh.setRequestInterception(true);
    fresh.on('request', r => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await fresh.setViewport({ width: 390, height: 844, isMobile: true });
    await fresh.evaluateOnNewDocument(() => { try { localStorage.clear(); localStorage.setItem('jvds_trading_card_seen_v1', '1'); localStorage.setItem('jvds_studio_settings', JSON.stringify({ seenWalkthrough: true })); } catch (e) {} });
    await fresh.goto(copied, { waitUntil: 'load', timeout: 30000 });
    await new Promise(r => setTimeout(r, 900));
    const sharedName = await fresh.evaluate(() => (document.getElementById('cardName') || {}).value);
    check('shared link restores the card on a clean device', sharedName === name, 'name=' + sharedName);
    const sharedState = await fresh.evaluate(() => ({
      move: (document.querySelector('.ability-name-inp') || {}).value,
      dmg: (document.querySelector('.ability-dmg-inp') || {}).value,
      movesVisible: !!document.getElementById('movesPanel') && document.getElementById('movesPanel').style.display !== 'none',
      font: (document.getElementById('nameFont') || {}).value,
      layout: (document.getElementById('cardLayout') || {}).value,
      series: (document.getElementById('cardSeries') || {}).value,
      illust: (document.getElementById('cardIllust') || {}).value,
      foil: !!(document.getElementById('foilOn') || {}).checked
    }));
    check('share link keeps moves', sharedState.movesVisible && sharedState.move === 'Test Strike' && sharedState.dmg === '42', JSON.stringify(sharedState));
    check('share link keeps font and identity', sharedState.font === 'Cinzel,serif' && sharedState.series === 'Test Set' && sharedState.illust === 'Tester', JSON.stringify(sharedState));
    check('share link keeps art size', sharedState.layout === 'big', JSON.stringify(sharedState));
    check('share link keeps foil state', sharedState.foil === true, JSON.stringify(sharedState));
    const sharedCustom = await fresh.evaluate(() => ({
      typeLabel: (document.getElementById('typeLabel') || {}).value,
      rarityName: (document.getElementById('rarityName') || {}).value,
      rarityStars: (document.getElementById('rarityStars') || {}).value,
      showHP: !!(document.getElementById('showHP') || {}).checked,
      showFooter: !!(document.getElementById('showFooter') || {}).checked
    }));
    check('share link keeps custom type and rarity', sharedCustom.typeLabel === 'Dragon' && sharedCustom.rarityName === 'Divine' && sharedCustom.rarityStars === '7', JSON.stringify(sharedCustom));
    check('share link keeps hidden blocks', sharedCustom.showHP === false && sharedCustom.showFooter === false, JSON.stringify(sharedCustom));
    const sharedStyle = await fresh.evaluate(() => ({
      frame: (document.querySelector('#frameGrid .frame-btn.on span:last-child') || {}).textContent,
      foilStyle: (document.getElementById('foilStyle') || {}).value,
      backText: (document.getElementById('cardBackText') || {}).value,
      backPattern: (document.getElementById('backPattern') || {}).value
    }));
    check('share link keeps frame, foil style and card back', sharedStyle.frame === 'Ember' && sharedStyle.foilStyle === 'gold' && sharedStyle.backText === 'Test Back' && sharedStyle.backPattern === 'stars', JSON.stringify(sharedStyle));
    check('shared link page has no errors', freshErrors.length === 0, freshErrors.slice(0, 2).join(' | '));

    const shareArt = await page.evaluate(() => {
      const chk = document.getElementById('shareArt');
      chk.checked = true;
      const url = window.buildShareUrl();
      chk.checked = false;
      const m = url.match(/#card=(.+)$/);
      let hasArt = false;
      if (m) {
        let b = m[1].replace(/-/g, '+').replace(/_/g, '/');
        while (b.length % 4) b += '=';
        const payload = JSON.parse(decodeURIComponent(escape(atob(b))));
        hasArt = !!payload.a;
      }
      return { hasArt, length: url.length };
    });
    check('share link can carry compressed artwork', shareArt.hasArt, JSON.stringify(shareArt));

    await fresh.close();
    await ctx.close();

    // An incoming share link must clear its hash so later edits win on reload.
    const shareCtx = await browser.createBrowserContext();
    const sharePage = await shareCtx.newPage();
    await sharePage.setRequestInterception(true);
    sharePage.on('request', r => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
    await sharePage.setViewport({ width: 390, height: 844, isMobile: true });
    await sharePage.goto(copied, { waitUntil: 'load', timeout: 30000 });
    await new Promise(r => setTimeout(r, 900));
    const hashCleared = await sharePage.evaluate(() => location.hash === '');
    const editedAfterShare = name + ' after share';
    await sharePage.evaluate(n => {
      const el = document.getElementById('cardName');
      el.value = n;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, editedAfterShare);
    await new Promise(r => setTimeout(r, 750));
    await sharePage.reload({ waitUntil: 'load', timeout: 30000 });
    await new Promise(r => setTimeout(r, 900));
    const shareReloadName = await sharePage.evaluate(() => document.getElementById('cardName').value);
    check('shared link clears its card hash after loading', hashCleared);
    check('edits after a shared link survive reload', shareReloadName === editedAfterShare, shareReloadName);
    await sharePage.close();
    await shareCtx.close();

    // Same device: reload keeps the card (autosave).
    await page.goto(pageUrl, { waitUntil: 'load', timeout: 30000 });
    await new Promise(r => setTimeout(r, 900));
    const autoName = await page.evaluate(() => (document.getElementById('cardName') || {}).value);
    check('reload keeps the card via autosave', autoName === name, 'name=' + autoName);

    // Undo / redo a name change.
    const undoResult = await page.evaluate(n => {
      const el = document.getElementById('cardName');
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      el.value = n + ' (edited)';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      const edited = el.value;
      window.cardUndo();
      const afterUndo = el.value;
      window.cardRedo();
      const afterRedo = el.value;
      return { edited, afterUndo, afterRedo };
    }, name);
    check('undo reverts the edit', undoResult.afterUndo === name, undoResult.afterUndo);
    check('redo reapplies the edit', undoResult.afterRedo === undoResult.edited, undoResult.afterRedo);

    const undoButton = await page.evaluate(() => {
      const before = cardTemplate;
      const other = Array.from(document.querySelectorAll('#templateGrid .template-btn')).find(b => !b.classList.contains('on'));
      other.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      other.click();
      const changed = cardTemplate;
      cardUndo();
      return { before, changed, after: cardTemplate };
    });
    check('undo covers button-driven template changes', undoButton.changed !== undoButton.before && undoButton.after === undoButton.before, JSON.stringify(undoButton));

    const removeArt = await page.evaluate(() => new Promise(resolve => {
      if (!window.collectCardData().art) {
        try { localStorage.setItem('jvds_sprite_player', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='); } catch (e) {}
        document.querySelector('[data-on="usePixelArt"]').click();
        setTimeout(() => {
          const before = !!(window.collectCardData().art);
          document.querySelector('[data-on="removeArt"]').click();
          setTimeout(() => resolve({ before, after: !!(window.collectCardData().art) }), 120);
        }, 300);
      } else {
        const before = !!(window.collectCardData().art);
        document.querySelector('[data-on="removeArt"]').click();
        setTimeout(() => resolve({ before, after: !!(window.collectCardData().art) }), 120);
      }
    }));
    check('Remove art clears the uploaded image', removeArt.before && !removeArt.after, JSON.stringify(removeArt));

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('390 no horizontal overflow', overflow <= 2, 'overflow=' + overflow);
    check('no browser errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.log('\n' + failures + ' check(s) failed'); process.exit(1); }
  console.log('\nPASS trading-card-designer-parity: share link, autosave and undo/redo work');
})().catch(e => { console.error(e); process.exit(1); });
