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
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const R = path.normalize(root);
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.normalize(path.join(root, u));
  if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const seed = () => { try { localStorage.setItem('jvds_studio_settings', JSON.stringify({ seenWalkthrough: true })); localStorage.setItem('jvds_trading_card_seen_v1', '1'); } catch (e) {} };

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

    const art = await page.evaluate(() => {
      const fit = document.getElementById('artFitBtn'); fit.click();
      const fitLabel = fit.textContent;
      const sticker = document.querySelector('#stickerRow .sticker-btn');
      if (sticker) sticker.click();
      return { fitLabel, emoji: document.getElementById('artEmoji').value };
    });
    check('art fit toggle and sticker picker work', /Fit: Fit/.test(art.fitLabel) && art.emoji.length > 0, JSON.stringify(art));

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

    const savedName = await page.evaluate(() => document.getElementById('cardName').value);
    const lib = await page.evaluate(async () => {
      const orig = window.prompt; window.prompt = () => 'Test Card';
      try { localStorage.removeItem('jvds_trading_card_library'); } catch (e) {}
      const btn = document.querySelector('[data-on="saveToLibrary"]');
      if (btn) btn.click();
      window.prompt = orig;
      await new Promise(r => setTimeout(r, 600));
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
      series: (document.getElementById('cardSeries') || {}).value,
      illust: (document.getElementById('cardIllust') || {}).value,
      foil: !!(document.getElementById('foilOn') || {}).checked
    }));
    check('share link keeps moves', sharedState.movesVisible && sharedState.move === 'Test Strike' && sharedState.dmg === '42', JSON.stringify(sharedState));
    check('share link keeps font and identity', sharedState.font === 'Cinzel,serif' && sharedState.series === 'Test Set' && sharedState.illust === 'Tester', JSON.stringify(sharedState));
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
    await fresh.close();
    await ctx.close();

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
