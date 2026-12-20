/* pico8-sprite-grid.js (A3931)
   Interactive PICO-8 8x8 pixel-sprite reference grid with the 16-colour
   palette. Each lesson paints into its own starter pattern, shows a live
   pixel preview and prints the eight hex rows. Vanilla JS, no network. */
(function () {
  'use strict';

  var PALETTE = [
    '#000000', '#1D2B53', '#7E2553', '#008751',
    '#AB5236', '#5F574F', '#C2C3C7', '#FFF1E8',
    '#FF004D', '#FFA300', '#FFEC27', '#00E436',
    '#29ADFF', '#83769C', '#FF77A8', '#FFCCAA'
  ];
  var NAMES = [
    'black', 'dark blue', 'dark purple', 'dark green',
    'brown', 'dark grey', 'light grey', 'white',
    'red', 'orange', 'yellow', 'green',
    'blue', 'indigo', 'pink', 'peach'
  ];
  var HEX = '0123456789abcdef';

  function parsePattern(value) {
    var raw = String(value || '').toLowerCase().replace(/[^0-9a-f]/g, '');
    var cells = [];
    for (var i = 0; i < 64; i++) {
      cells.push(i < raw.length ? HEX.indexOf(raw.charAt(i)) : 0);
    }
    return cells;
  }

  function initGrid(box) {
    var grid = box.querySelector('[data-p8-grid]');
    var paletteBox = box.querySelector('[data-p8-palette]');
    var preview = box.querySelector('[data-p8-preview]');
    var rowsBox = box.querySelector('[data-p8-rows]');
    var status = box.querySelector('[data-p8-status]');
    var resetBtn = box.querySelector('[data-p8-reset]');
    var clearBtn = box.querySelector('[data-p8-clear]');
    if (!grid || !paletteBox) return;

    var starter = parsePattern(box.getAttribute('data-p8-pattern'));
    var cells = starter.slice();
    var selected = 8;
    var paintButtons = [];
    var swatches = [];
    var dragging = false;
    var ctx = preview && preview.getContext ? preview.getContext('2d') : null;

    function say(text) {
      if (status) status.textContent = text;
    }

    function drawPreview() {
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      for (var i = 0; i < 64; i++) {
        var x = i % 8;
        var y = Math.floor(i / 8);
        ctx.fillStyle = PALETTE[cells[i]];
        ctx.fillRect(x, y, 1, 1);
      }
      if (preview) {
        preview.setAttribute('aria-label', '8 by 8 sprite preview, ' + NAMES[selected] + ' selected');
      }
    }

    function drawRows() {
      if (!rowsBox) return;
      var lines = [];
      for (var y = 0; y < 8; y++) {
        var row = '';
        for (var x = 0; x < 8; x++) row += HEX.charAt(cells[y * 8 + x]);
        lines.push(row);
      }
      rowsBox.textContent = lines.join('\n');
    }

    function paintButton(button, index) {
      var value = cells[index];
      button.style.backgroundColor = PALETTE[value];
      var x = index % 8;
      var y = Math.floor(index / 8);
      button.setAttribute('aria-label', 'Row ' + (y + 1) + ' column ' + (x + 1) + ', colour ' + value + ' ' + NAMES[value]);
      button.setAttribute('data-p8-value', String(value));
    }

    function refreshCells() {
      for (var i = 0; i < paintButtons.length; i++) paintButton(paintButtons[i], i);
      drawPreview();
      drawRows();
    }

    function setSelected(value) {
      selected = value;
      for (var i = 0; i < swatches.length; i++) {
        swatches[i].setAttribute('aria-pressed', i === value ? 'true' : 'false');
      }
      say('Colour ' + value + ' (' + NAMES[value] + ') ready. Tap or drag on the 8x8 grid.');
    }

    function paintCell(button) {
      var index = parseInt(button.getAttribute('data-p8-cell'), 10);
      if (isNaN(index) || index < 0 || index > 63) return;
      if (cells[index] === selected) return;
      cells[index] = selected;
      paintButton(button, index);
      drawPreview();
      drawRows();
      var x = index % 8;
      var y = Math.floor(index / 8);
      say('Row ' + (y + 1) + ', column ' + (x + 1) + ' painted colour ' + selected + ' (' + NAMES[selected] + ').');
    }

    function cellFromEvent(event) {
      var el = document.elementFromPoint(event.clientX, event.clientY);
      if (!el || !el.closest) return null;
      var cell = el.closest('.p8-cell');
      return cell && grid.contains(cell) ? cell : null;
    }

    for (var c = 0; c < 16; c++) {
      (function (value) {
        var swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'p8-swatch';
        swatch.style.backgroundColor = PALETTE[value];
        swatch.setAttribute('data-p8-color', String(value));
        swatch.setAttribute('aria-label', 'Colour ' + value + ' ' + NAMES[value]);
        swatch.setAttribute('aria-pressed', 'false');
        swatch.addEventListener('click', function () { setSelected(value); });
        paletteBox.appendChild(swatch);
        swatches.push(swatch);
      })(c);
    }

    for (var i = 0; i < 64; i++) {
      (function (index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'p8-cell';
        button.setAttribute('data-p8-cell', String(index));
        button.setAttribute('role', 'gridcell');
        button.addEventListener('click', function () { paintCell(button); });
        grid.appendChild(button);
        paintButtons.push(button);
      })(i);
    }

    grid.addEventListener('pointerdown', function (event) {
      var cell = cellFromEvent(event);
      if (!cell) return;
      dragging = true;
      paintCell(cell);
      if (grid.setPointerCapture) {
        try { grid.setPointerCapture(event.pointerId); } catch (e) {}
      }
      event.preventDefault();
    });
    grid.addEventListener('pointermove', function (event) {
      if (!dragging) return;
      var cell = cellFromEvent(event);
      if (cell) paintCell(cell);
      event.preventDefault();
    });
    function endDrag() { dragging = false; }
    grid.addEventListener('pointerup', endDrag);
    grid.addEventListener('pointercancel', endDrag);

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        cells = starter.slice();
        refreshCells();
        say('Sprite reset to the starter pattern.');
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        cells = [];
        for (var n = 0; n < 64; n++) cells.push(0);
        refreshCells();
        say('Grid cleared. Pick a colour and paint a new sprite.');
      });
    }

    setSelected(selected);
    refreshCells();
    say('Starter sprite loaded. Tap a colour, then tap or drag on the 8x8 grid.');
  }

  function boot() {
    var boxes = document.querySelectorAll('[data-pico8-sprite-grid]');
    for (var i = 0; i < boxes.length; i++) initGrid(boxes[i]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
