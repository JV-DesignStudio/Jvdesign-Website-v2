/* workshop-signature.js (A3934)
 * Shared client-side behaviour for the signature studio touches. The finish
 * card is drawn entirely on this device (canvas for PNG, inline SVG for SVG)
 * so it needs no account, no upload and no network request.
 *
 * API: window.JVDSWorkshopSignature = {
 *   version, composePng(id), composeSvg(id), download(id, 'png' | 'svg'),
 *   printCard(id), refresh(id), cardFor(id), formatDate(date)
 * }
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.top !== window.self) return;
  if (window.JVDSWorkshopSignature) return;

  var VERSION = 1;
  var W = 1000;
  var H = 700;

  var INK = '#1a1208';
  var MUTED = '#3d3224';
  var PAPER = '#fbf8f2';
  var CARD = '#ffffff';
  var TEAL = '#2f6f73';
  var GOLD = '#8a5d17';
  var LINE = '#e4dccb';

  var CHARACTER_COLOURS = {
    Stardust: '#FFD23C',
    Lumo: '#7C6CF0',
    Ember: '#F2637A',
    Echo: '#2EB5A5',
    Pip: '#7AC74F'
  };

  var cards = [];

  function findCard(id) {
    if (!id) return cards[0] || null;
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].id === id) return cards[i];
    }
    return null;
  }

  function storageKey(id) {
    return 'jvds_signature_finish_' + id;
  }

  function readSavedTitle(id) {
    try {
      var raw = localStorage.getItem(storageKey(id));
      var data = raw ? JSON.parse(raw) : null;
      return data && typeof data.title === 'string' ? data.title : '';
    } catch (e) {
      return '';
    }
  }

  function writeSavedTitle(id, title) {
    try {
      localStorage.setItem(storageKey(id), JSON.stringify({ version: VERSION, title: title, savedAt: new Date().toISOString() }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function formatDate(date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    try {
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fitText(text, maxWidth, fontSize, bold) {
    var value = String(text == null ? '' : text);
    var factor = bold ? 0.58 : 0.52;
    var maxChars = Math.max(4, Math.floor(maxWidth / (fontSize * factor)));
    if (value.length <= maxChars) return value;
    return value.slice(0, Math.max(1, maxChars - 1)).replace(/[\s,;:.-]+$/, '') + '.';
  }

  function wrapText(text, maxWidth, fontSize, bold) {
    var factor = bold ? 0.58 : 0.52;
    var maxChars = Math.max(6, Math.floor(maxWidth / (fontSize * factor)));
    var words = String(text == null ? '' : text).trim().split(/\s+/);
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      if (word.length > maxChars) {
        if (line) { lines.push(line); line = ''; }
        while (word.length > maxChars) {
          lines.push(word.slice(0, maxChars));
          word = word.slice(maxChars);
        }
        line = word;
        continue;
      }
      var test = line ? line + ' ' + word : word;
      if (test.length > maxChars && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    if (!lines.length) lines.push('My workshop project');
    if (lines.length > 3) {
      lines = lines.slice(0, 3);
      lines[2] = fitText(lines[2] + '...', maxWidth, fontSize, bold);
    }
    return lines;
  }

  function starPath(cx, cy, outer, inner) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var angle = -Math.PI / 2 + (i * Math.PI) / 5;
      var r = i % 2 === 0 ? outer : inner;
      var x = cx + Math.cos(angle) * r;
      var y = cy + Math.sin(angle) * r;
      pts.push((i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1));
    }
    return pts.join(' ') + ' Z';
  }

  function buildModel(card) {
    var typed = card.input ? String(card.input.value || '').trim() : '';
    var title = typed || card.defaultTitle || 'My workshop project';
    var character = card.character || 'Stardust';
    var titleFont = 60;
    var titleStartY = 186;
    var lineHeight = 66;
    var titleLines = wrapText(title, W - 128, titleFont, true);
    var titleLastY = titleStartY + (titleLines.length - 1) * lineHeight;
    var dividerY = titleLastY + 42;
    return {
      width: W,
      height: H,
      title: title,
      titleLines: titleLines,
      titleFont: titleFont,
      titleStartY: titleStartY,
      lineHeight: lineHeight,
      titleLastY: titleLastY,
      dividerY: dividerY,
      workshop: card.title || 'a JVDS workshop',
      stageLine: (card.stage || 'Own it') + ' with ' + character,
      character: character,
      characterColour: CHARACTER_COLOURS[character] || CHARACTER_COLOURS.Stardust,
      dateText: formatDate(new Date()),
      footer: 'Made at JVDesignStudio',
      site: 'jvdesignstudio.co.uk'
    };
  }

  function renderSvg(model) {
    var lines = model.titleLines.map(function (line, index) {
      return '<text x="72" y="' + (model.titleStartY + index * model.lineHeight) + '" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="' + model.titleFont + '" font-weight="800" fill="' + INK + '">' + esc(line) + '</text>';
    }).join('');

    var labelOneY = model.dividerY + 48;
    var valueOneY = model.dividerY + 78;
    var labelTwoY = model.dividerY + 124;
    var valueTwoY = model.dividerY + 154;
    var badgeCx = 838;
    var badgeCy = model.dividerY + 108;
    var badgeR = 74;
    var darkText = model.character === 'Stardust' || model.character === 'Pip';
    var starFill = darkText ? INK : '#ffffff';
    var workshopLine = fitText(model.workshop, 590, 30, false);

    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc('Family Fridge finish card for ' + model.title + ', dated ' + model.dateText) + '">');
    parts.push('<rect width="' + W + '" height="' + H + '" fill="' + CARD + '"/>');
    parts.push('<rect x="26" y="40" width="' + (W - 52) + '" height="' + (H - 76) + '" rx="22" fill="' + PAPER + '" stroke="' + LINE + '" stroke-width="3" stroke-dasharray="14 10"/>');
    parts.push('<rect x="0" y="0" width="' + W + '" height="18" fill="' + TEAL + '"/>');
    parts.push('<text x="72" y="112" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="24" font-weight="800" letter-spacing="3" fill="' + GOLD + '">FAMILY FRIDGE FINISH CARD</text>');
    parts.push(lines);
    parts.push('<line x1="72" y1="' + model.dividerY + '" x2="928" y2="' + model.dividerY + '" stroke="' + LINE + '" stroke-width="3"/>');
    parts.push('<text x="72" y="' + labelOneY + '" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="800" letter-spacing="2" fill="' + TEAL + '">WORKSHOP</text>');
    parts.push('<text x="72" y="' + valueOneY + '" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="30" font-weight="600" fill="' + MUTED + '">' + esc(workshopLine) + '</text>');
    parts.push('<text x="72" y="' + labelTwoY + '" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="800" letter-spacing="2" fill="' + TEAL + '">STAGE</text>');
    parts.push('<text x="72" y="' + valueTwoY + '" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="30" font-weight="800" fill="' + INK + '">' + esc(model.stageLine) + '</text>');
    parts.push('<circle cx="' + badgeCx + '" cy="' + badgeCy + '" r="' + badgeR + '" fill="' + model.characterColour + '" stroke="' + INK + '" stroke-opacity="0.18" stroke-width="3"/>');
    parts.push('<path d="' + starPath(badgeCx, badgeCy, badgeR * 0.56, badgeR * 0.25) + '" fill="' + starFill + '"/>');
    parts.push('<text x="' + badgeCx + '" y="' + (badgeCy + badgeR + 30) + '" text-anchor="middle" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="24" font-weight="800" fill="' + MUTED + '">' + esc(model.character) + '</text>');
    parts.push('<line x1="72" y1="588" x2="928" y2="588" stroke="' + LINE + '" stroke-width="3"/>');
    parts.push('<text x="72" y="622" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="24" font-weight="800" fill="' + TEAL + '">' + esc(model.footer) + '</text>');
    parts.push('<text x="72" y="652" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600" fill="' + MUTED + '">' + esc(model.site) + '</text>');
    parts.push('<text x="928" y="622" text-anchor="end" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" font-size="26" font-weight="800" fill="' + INK + '">' + esc(model.dateText) + '</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  function drawCanvas(model) {
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return canvas;

    function font(weight, size) {
      return weight + ' ' + size + 'px Inter, system-ui, -apple-system, "Segoe UI", sans-serif';
    }

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = CARD;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = PAPER;
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 3;
    if (ctx.setLineDash) ctx.setLineDash([14, 10]);
    var r = 22;
    var x0 = 26;
    var y0 = 40;
    var w0 = W - 52;
    var h0 = H - 76;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x0 + w0 - r, y0);
    ctx.quadraticCurveTo(x0 + w0, y0, x0 + w0, y0 + r);
    ctx.lineTo(x0 + w0, y0 + h0 - r);
    ctx.quadraticCurveTo(x0 + w0, y0 + h0, x0 + w0 - r, y0 + h0);
    ctx.lineTo(x0 + r, y0 + h0);
    ctx.quadraticCurveTo(x0, y0 + h0, x0, y0 + h0 - r);
    ctx.lineTo(x0, y0 + r);
    ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);

    ctx.fillStyle = TEAL;
    ctx.fillRect(0, 0, W, 18);

    ctx.fillStyle = GOLD;
    ctx.font = font(800, 24);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('FAMILY FRIDGE FINISH CARD', 72, 112);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    ctx.fillStyle = INK;
    ctx.font = font(800, model.titleFont);
    for (var t = 0; t < model.titleLines.length; t++) {
      ctx.fillText(model.titleLines[t], 72, model.titleStartY + t * model.lineHeight);
    }

    ctx.strokeStyle = LINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(72, model.dividerY);
    ctx.lineTo(928, model.dividerY);
    ctx.stroke();

    ctx.fillStyle = TEAL;
    ctx.font = font(800, 20);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
    ctx.fillText('WORKSHOP', 72, model.dividerY + 48);
    ctx.fillText('STAGE', 72, model.dividerY + 124);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    ctx.fillStyle = MUTED;
    ctx.font = font(600, 30);
    ctx.fillText(fitText(model.workshop, 590, 30, false), 72, model.dividerY + 78);

    ctx.fillStyle = INK;
    ctx.font = font(800, 30);
    ctx.fillText(model.stageLine, 72, model.dividerY + 154);

    var badgeCx = 838;
    var badgeCy = model.dividerY + 108;
    var badgeR = 74;
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = model.characterColour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(26,18,8,0.18)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = model.character === 'Stardust' || model.character === 'Pip' ? INK : '#ffffff';
    ctx.beginPath();
    for (var s = 0; s < 10; s++) {
      var angle = -Math.PI / 2 + (s * Math.PI) / 5;
      var rad = s % 2 === 0 ? badgeR * 0.56 : badgeR * 0.25;
      var px = badgeCx + Math.cos(angle) * rad;
      var py = badgeCy + Math.sin(angle) * rad;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = MUTED;
    ctx.font = font(800, 24);
    ctx.textAlign = 'center';
    ctx.fillText(model.character, badgeCx, badgeCy + badgeR + 30);
    ctx.textAlign = 'left';

    ctx.beginPath();
    ctx.moveTo(72, 588);
    ctx.lineTo(928, 588);
    ctx.stroke();

    ctx.fillStyle = TEAL;
    ctx.font = font(800, 24);
    ctx.fillText(model.footer, 72, 622);

    ctx.fillStyle = MUTED;
    ctx.font = font(600, 20);
    ctx.fillText(model.site, 72, 652);

    ctx.fillStyle = INK;
    ctx.font = font(800, 26);
    ctx.textAlign = 'right';
    ctx.fillText(model.dateText, 928, 622);
    ctx.textAlign = 'left';

    return canvas;
  }

  function setStatus(card, message, tone) {
    if (!card.statusEl) return;
    card.statusEl.textContent = message;
    if (tone) card.statusEl.setAttribute('data-tone', tone);
    else card.statusEl.removeAttribute('data-tone');
  }

  function dataUrlToBlob(dataUrl) {
    try {
      var parts = String(dataUrl || '').split(',');
      var mimeMatch = /data:([^;]+)/.exec(parts[0] || '');
      var mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
      var binary = atob(parts[1] || '');
      var len = binary.length;
      var bytes = new Uint8Array(len);
      for (var i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    } catch (e) {
      return null;
    }
  }

  function triggerDownload(blob, filename, fallbackDataUrl) {
    var url = '';
    var revoke = false;
    if (blob && window.URL && typeof URL.createObjectURL === 'function') {
      try {
        url = URL.createObjectURL(blob);
        revoke = true;
      } catch (e) {
        url = '';
      }
    }
    if (!url) url = fallbackDataUrl || '';
    if (!url) return false;
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    try { a.click(); } catch (e) {}
    document.body.removeChild(a);
    if (revoke) setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return true;
  }

  function refreshCard(card) {
    if (!card) return;
    var model = buildModel(card);
    if (card.previewEl) {
      try { card.previewEl.innerHTML = renderSvg(model); } catch (e) {}
    }
    return model;
  }

  function refresh(id) {
    return refreshCard(findCard(id));
  }

  function composeSvg(id) {
    var card = findCard(id);
    if (!card) return '';
    return renderSvg(buildModel(card));
  }

  function composePng(id) {
    var card = findCard(id);
    if (!card) return '';
    var canvas = drawCanvas(buildModel(card));
    try {
      return canvas.toDataURL('image/png');
    } catch (e) {
      return '';
    }
  }

  function announce(card, format) {
    try {
      window.dispatchEvent(new CustomEvent('jvds:finish-card', {
        detail: { workshop: card.id, format: format }
      }));
    } catch (e) {}
  }

  function download(id, format) {
    var card = findCard(id);
    if (!card) return false;
    var kind = format === 'svg' ? 'svg' : 'png';
    var model = refreshCard(card);
    writeSavedTitle(card.id, card.input ? String(card.input.value || '').trim() : '');
    announce(card, kind);

    if (kind === 'svg') {
      var svg = renderSvg(model);
      var svgBlob = new Blob([svg], { type: 'image/svg+xml' });
      var okSvg = triggerDownload(svgBlob, 'jvds-' + card.id + '-finish-card.svg', 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
      setStatus(card, okSvg ? 'SVG card downloaded. Print it or put it on the fridge.' : 'This browser would not download the card. Try the PNG button.', okSvg ? 'good' : 'warn');
      return okSvg;
    }

    var canvas = drawCanvas(model);
    var fallback = '';
    try { fallback = canvas.toDataURL('image/png'); } catch (e) { fallback = ''; }
    var finish = function (blob) {
      var okPng = triggerDownload(blob, 'jvds-' + card.id + '-finish-card.png', fallback);
      setStatus(card, okPng ? 'PNG card downloaded. Print it or put it on the fridge.' : 'This browser would not download the card. Try the SVG button.', okPng ? 'good' : 'warn');
    };
    try {
      if (canvas.toBlob) canvas.toBlob(function (blob) { finish(blob); }, 'image/png');
      else finish(dataUrlToBlob(fallback));
    } catch (e) {
      finish(dataUrlToBlob(fallback));
    }
    return true;
  }

  function printCard(id) {
    var card = findCard(id);
    if (!card) return false;
    refreshCard(card);
    document.body.classList.add('wsx-print-card');
    var cleanup = function () {
      document.body.classList.remove('wsx-print-card');
    };
    try {
      if (typeof window.print === 'function') window.print();
    } catch (e) {}
    window.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(cleanup, 1200);
    setStatus(card, 'Print view sent to your printer. Only the card is printed.', 'good');
    return true;
  }

  function setup(box) {
    var id = box.getAttribute('data-wsx-finish-card');
    if (!id) return;
    var card = {
      id: id,
      box: box,
      title: box.getAttribute('data-wsx-workshop') || '',
      character: box.getAttribute('data-wsx-character') || 'Stardust',
      stage: box.getAttribute('data-wsx-stage') || 'Own it',
      defaultTitle: box.getAttribute('data-wsx-title') || 'My workshop project',
      input: box.querySelector('[data-wsx-project]'),
      previewEl: box.querySelector('[data-wsx-preview]'),
      statusEl: box.querySelector('[data-wsx-status]'),
      pngBtn: box.querySelector('[data-wsx-download="png"]'),
      svgBtn: box.querySelector('[data-wsx-download="svg"]'),
      printBtn: box.querySelector('[data-wsx-print]')
    };
    var saved = readSavedTitle(id);
    if (card.input) {
      if (!card.input.value) card.input.value = card.defaultTitle;
      if (saved) card.input.value = saved;
    }

    if (card.pngBtn) card.pngBtn.addEventListener('click', function () { download(id, 'png'); });
    if (card.svgBtn) card.svgBtn.addEventListener('click', function () { download(id, 'svg'); });
    if (card.printBtn) card.printBtn.addEventListener('click', function () { printCard(id); });

    var onEdit = function () {
      refreshCard(card);
      if (card.input) writeSavedTitle(id, String(card.input.value || '').trim());
    };
    if (card.input) {
      card.input.addEventListener('input', onEdit);
      card.input.addEventListener('change', onEdit);
    }

    cards.push(card);
    refreshCard(card);
  }

  function init() {
    var boxes = document.querySelectorAll('[data-wsx-finish-card]');
    for (var i = 0; i < boxes.length; i++) setup(boxes[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.JVDSWorkshopSignature = {
    version: VERSION,
    composePng: composePng,
    composeSvg: composeSvg,
    download: download,
    printCard: printCard,
    refresh: refresh,
    formatDate: formatDate,
    cardFor: function (id) {
      var card = findCard(id);
      if (!card) return null;
      var model = buildModel(card);
      return {
        id: card.id,
        projectTitle: model.title,
        workshop: model.workshop,
        character: model.character,
        stageLine: model.stageLine,
        dateText: model.dateText
      };
    },
    count: function () { return cards.length; }
  };
})();
