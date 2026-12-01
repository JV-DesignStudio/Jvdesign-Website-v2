/* A2303: print-first poster of the current sprite.
   A keepsake a learner can put on the classroom wall or take home. It shows the
   sprite large, the learner's name and a QR code that opens the same #art= remix
   link on any phone, so work printed on a school PC can be picked up again later.
   Loaded on tools/pixel-studio.html. Exposes window.printPixelPoster. */
(function () {
  'use strict';
  if (window.printPixelPoster) return;
  var STYLE_ID = 'pixel-poster-style';
  var OVERLAY_ID = 'pixel-poster-overlay';
  var NAME_KEY = 'jvds_poster_name';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css =
      '#' + OVERLAY_ID + '{position:fixed;inset:0;z-index:9500;background:rgba(12,14,20,.78);display:flex;flex-direction:column;align-items:center;overflow:auto;padding:16px;font-family:Inter,system-ui,sans-serif;}' +
      '#' + OVERLAY_ID + ' .pp-controls{background:#fffdf8;color:#1a1208;border-radius:12px;padding:12px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;max-width:700px;width:100%;box-shadow:0 10px 30px rgba(0,0,0,.3);}' +
      '#' + OVERLAY_ID + ' .pp-controls h2{margin:0;font:800 1rem/1.2 Inter,system-ui,sans-serif;flex:1 1 160px;}' +
      '#' + OVERLAY_ID + ' .pp-controls label{display:flex;align-items:center;gap:6px;font-size:.8rem;font-weight:600;color:#3d3224;}' +
      '#' + OVERLAY_ID + ' .pp-controls input{font:inherit;padding:8px 10px;border:1.5px solid rgba(64,59,51,.28);border-radius:8px;min-width:150px;background:#fff;color:#1a1208;}' +
      '#' + OVERLAY_ID + ' .pp-btn{border:none;border-radius:999px;padding:10px 18px;font:800 .82rem/1 Inter,system-ui,sans-serif;cursor:pointer;min-height:44px;}' +
      '#' + OVERLAY_ID + ' .pp-btn-print{background:#4e7d80;color:#fff;}' +
      '#' + OVERLAY_ID + ' .pp-btn-close{background:#f3efe6;color:#3d3224;border:1px solid rgba(64,59,51,.22);}' +
      '#' + OVERLAY_ID + ' .pp-page{background:#fffdf8;color:#1a1208;width:min(680px,96vw);margin:14px auto 32px;border-radius:8px;box-shadow:0 14px 40px rgba(0,0,0,.4);padding:clamp(18px,4vw,44px);box-sizing:border-box;display:flex;flex-direction:column;align-items:center;text-align:center;}' +
      '#' + OVERLAY_ID + ' .pp-eyebrow{font:800 .68rem/1 Inter,system-ui,sans-serif;letter-spacing:.18em;color:#70a3a7;text-transform:uppercase;}' +
      '#' + OVERLAY_ID + ' .pp-title{font-family:Fredoka,Inter,system-ui,sans-serif;font-weight:700;font-size:clamp(1.4rem,4.6vw,2.2rem);margin:.35em 0 .1em;color:#1a1208;line-height:1.1;}' +
      '#' + OVERLAY_ID + ' .pp-sprite-wrap{width:min(340px,80%);aspect-ratio:1;display:flex;align-items:center;justify-content:center;background:repeating-conic-gradient(#ece7db 0% 25%,#fffdf8 0% 50%) 0 0/22px 22px;border:2px solid rgba(64,59,51,.15);border-radius:12px;margin:14px 0;padding:10px;box-sizing:border-box;}' +
      '#' + OVERLAY_ID + ' .pp-sprite{max-width:100%;max-height:100%;image-rendering:pixelated;image-rendering:crisp-edges;}' +
      '#' + OVERLAY_ID + ' .pp-byline{font-size:.9rem;color:#3d3224;margin:2px 0 16px;}' +
      '#' + OVERLAY_ID + ' .pp-byline strong{color:#1a1208;}' +
      '#' + OVERLAY_ID + ' .pp-qr-row{display:flex;align-items:center;gap:14px;justify-content:center;flex-wrap:wrap;border-top:1px dashed rgba(64,59,51,.3);padding-top:16px;width:100%;}' +
      '#' + OVERLAY_ID + ' .pp-qr{width:120px;height:120px;image-rendering:pixelated;border:1px solid rgba(64,59,51,.18);border-radius:8px;background:#fff;padding:6px;box-sizing:border-box;}' +
      '#' + OVERLAY_ID + ' .pp-qr-cap{max-width:220px;text-align:left;font-size:.8rem;color:#3d3224;line-height:1.4;}' +
      '#' + OVERLAY_ID + ' .pp-qr-cap strong{display:block;color:#1a1208;}' +
      '#' + OVERLAY_ID + ' .pp-foot{margin-top:18px;font:700 .7rem/1 Inter,system-ui,sans-serif;color:#70a3a7;letter-spacing:.04em;}' +
      '@media print{' +
      '  @page{size:A4;margin:14mm;}' +
      '  body > *:not(#' + OVERLAY_ID + '){display:none !important;}' +
      '  #' + OVERLAY_ID + '{position:static;background:#fff;padding:0;overflow:visible;display:block;}' +
      '  #' + OVERLAY_ID + ' .pp-controls{display:none !important;}' +
      '  #' + OVERLAY_ID + ' .pp-page{box-shadow:none;border-radius:0;width:auto;max-width:none;margin:0;padding:0;page-break-inside:avoid;}' +
      '  #' + OVERLAY_ID + ' .pp-sprite-wrap{width:92mm;padding:6mm;}' +
      '  #' + OVERLAY_ID + ' .pp-qr{width:38mm;height:38mm;}' +
      '}';
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = css;
    document.head.appendChild(style);
  }

  function spriteDataUrl() {
    try {
      if (typeof flattenFrame !== 'function' || typeof currentFrame === 'undefined') return null;
      var src = flattenFrame(currentFrame);
      if (!src || !src.width || !src.height) return null;
      var d;
      try { d = src.getContext('2d').getImageData(0, 0, src.width, src.height).data; }
      catch (e) { d = null; }
      if (d) {
        var any = false;
        for (var i = 3; i < d.length; i += 4) { if (d[i] !== 0) { any = true; break; } }
        if (!any) return null;
      }
      var maxSide = Math.max(src.width, src.height);
      var scale = Math.max(1, Math.floor(360 / maxSide));
      var big = document.createElement('canvas');
      big.width = src.width * scale;
      big.height = src.height * scale;
      var bx = big.getContext('2d');
      bx.imageSmoothingEnabled = false;
      bx.drawImage(src, 0, 0, big.width, big.height);
      return big.toDataURL('image/png');
    } catch (e) { return null; }
  }

  function remixLink() {
    try { return (typeof pixelShareLink === 'function') ? pixelShareLink() : ''; }
    catch (e) { return ''; }
  }

  function qrDataUrl(link) {
    if (!link) return '';
    try {
      if (typeof qrcode !== 'function') return '';
      var qr = qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      return qr.createDataURL(6, 6);
    } catch (e) { return ''; }
  }

  function toast(msg) {
    try {
      if (typeof window.showToast === 'function') { window.showToast(msg); return; }
    } catch (e) {}
    try { window.alert(msg); } catch (e) {}
  }

  function close() {
    var old = document.getElementById(OVERLAY_ID);
    if (old) old.remove();
  }

  function build(spriteUrl, qrUrl, link) {
    injectStyle();
    close();
    var overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'pp-title');

    var controls = document.createElement('div');
    controls.className = 'pp-controls';
    var h = document.createElement('h2');
    h.textContent = 'Print your sprite poster';
    var label = document.createElement('label');
    label.textContent = 'Your name';
    var input = document.createElement('input');
    input.type = 'text';
    input.id = 'pp-name-input';
    input.maxLength = 40;
    input.placeholder = 'e.g. Alex';
    input.autocomplete = 'off';
    try { input.value = localStorage.getItem(NAME_KEY) || ''; } catch (e) {}
    label.appendChild(input);
    var printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'pp-btn pp-btn-print';
    printBtn.textContent = 'Print poster';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pp-btn pp-btn-close';
    closeBtn.textContent = 'Close';
    controls.appendChild(h);
    controls.appendChild(label);
    controls.appendChild(printBtn);
    controls.appendChild(closeBtn);

    var page = document.createElement('div');
    page.className = 'pp-page';

    var eyebrow = document.createElement('div');
    eyebrow.className = 'pp-eyebrow';
    eyebrow.textContent = 'Made at JVDesignStudio';

    var title = document.createElement('h1');
    title.className = 'pp-title';
    title.id = 'pp-title';
    title.textContent = 'My Pixel Sprite';

    var wrap = document.createElement('div');
    wrap.className = 'pp-sprite-wrap';
    var img = document.createElement('img');
    img.className = 'pp-sprite';
    img.alt = 'The sprite I made';
    img.src = spriteUrl;
    wrap.appendChild(img);

    var byline = document.createElement('p');
    byline.className = 'pp-byline';
    function renderByline() {
      var name = (input.value || '').trim();
      byline.innerHTML = name ? 'Made by <strong></strong>' : 'Made by a young creator';
      if (name) byline.querySelector('strong').textContent = name;
      try { localStorage.setItem(NAME_KEY, name); } catch (e) {}
    }
    input.addEventListener('input', renderByline);

    var qrRow = document.createElement('div');
    qrRow.className = 'pp-qr-row';
    if (qrUrl) {
      var qrImg = document.createElement('img');
      qrImg.className = 'pp-qr';
      qrImg.alt = 'QR code that opens this sprite to remix';
      qrImg.src = qrUrl;
      var cap = document.createElement('div');
      cap.className = 'pp-qr-cap';
      var capStrong = document.createElement('strong');
      capStrong.textContent = 'Scan to remix this sprite';
      var capRest = document.createElement('span');
      capRest.textContent = 'Point a phone camera at the code. It opens this exact sprite in Pixel Studio so you can keep working on it at home.';
      cap.appendChild(capStrong);
      cap.appendChild(capRest);
      qrRow.appendChild(qrImg);
      qrRow.appendChild(cap);
    } else {
      var noQr = document.createElement('div');
      noQr.className = 'pp-qr-cap';
      noQr.style.maxWidth = '320px';
      noQr.style.textAlign = 'center';
      noQr.textContent = 'Draw a sprite and the poster will add a QR code that links to it.';
      qrRow.appendChild(noQr);
    }

    var foot = document.createElement('div');
    foot.className = 'pp-foot';
    foot.textContent = 'jvdesignstudio.co.uk';

    page.appendChild(eyebrow);
    page.appendChild(title);
    page.appendChild(wrap);
    page.appendChild(byline);
    page.appendChild(qrRow);
    page.appendChild(foot);

    overlay.appendChild(controls);
    overlay.appendChild(page);
    document.body.appendChild(overlay);

    renderByline();

    printBtn.addEventListener('click', function () {
      renderByline();
      try { window.print(); }
      catch (e) { toast('Printing is not available here. Save as PDF from the browser menu.'); }
    });
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
    });
    try { input.focus(); } catch (e) {}
    return overlay;
  }

  window.printPixelPoster = function () {
    var spriteUrl = spriteDataUrl();
    if (!spriteUrl) { toast('Draw something first, then print a poster'); return null; }
    var link = remixLink();
    var qrUrl = qrDataUrl(link);
    return build(spriteUrl, qrUrl, link);
  };
})();
