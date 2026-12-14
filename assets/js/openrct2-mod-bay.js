/* JVDesignStudio - OpenRCT2 World Workshop live Mod Bay.
   Runs a small, safe interpreter for a taught subset of the real OpenRCT2
   plugin API (context, park, map, ui). No eval or new Function, so it works
   under the site CSP. The park is drawn on a canvas in a low-poly style. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function money(n) {
    n = Math.round(n);
    var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + '\u00a3' + s;
  }

  /* ------------------------------------------------------------------ */
  /*  Mod Bay                                                            */
  /* ------------------------------------------------------------------ */
  var DEFAULT_SRC = [
    '// main.js - this runs against the live park below.',
    'park.postMessage("Ember\'s park is open!");',
    '',
    '// Charge each shop. Ride 0 is the Burger Bar.',
    'context.executeAction("ridesetprice", { ride: 0, price: 6, isPrimaryPrice: true });',
    'context.executeAction("ridesetprice", { ride: 1, price: 4, isPrimaryPrice: true });',
    '',
    '// Add a button to the game menu.',
    'ui.registerMenuItem("Free balloons", function () {',
    '  park.cash -= 250;',
    '  park.rating += 15;',
    '});'
  ].join('\n');

  function initModBay() {
    var canvas = $('rctBayCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;

    var SHOP_NAMES = ['Burger Bar', 'Ice Cream', 'Balloons'];
    var SHOP_COLORS = ['#e0a63a', '#e56a8a', '#7c6ad9'];

    var state, menuItems, tickFns, logLines, toast, frame, lastEconomy;
    var running = false;

    function newPark() {
      state = {
        name: "Ember's Park",
        cash: 50000,
        rating: 520,
        day: 1,
        shops: SHOP_NAMES.map(function (name, i) {
          return { id: i, name: name, price: i === 0 ? 6 : 4, sales: 0, color: SHOP_COLORS[i] };
        }),
        guests: (function () {
          var g = [];
          for (var i = 0; i < 26; i++) {
            g.push({ p: Math.random(), dir: Math.random() < 0.5 ? -1 : 1, mood: 0.62, speed: 0.02 + Math.random() * 0.02 });
          }
          return g;
        })()
      };
      menuItems = [];
      tickFns = [];
      logLines = [];
      toast = null;
      lastEconomy = 0;
    }

    function log(text) {
      logLines.push(text);
      if (logLines.length > 60) logLines.shift();
      var el = $('rctBayLog');
      if (el) {
        el.textContent = logLines.slice(-12).join('\n');
        el.scrollTop = el.scrollHeight;
      }
    }

    function toastMsg(text) { toast = { text: text, until: performance.now() + 2600 }; }

    function status(text) {
      var el = $('rctBayStatus');
      if (el) el.textContent = text;
    }

    /* ----- tiny safe interpreter ----- */
    function stripComments(src) {
      return src
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/\/\/[^\n]*/g, ' ');
    }

    function applyPrice(obj) {
      var ride = /ride\s*:\s*(-?\d+)/.exec(obj);
      var price = /price\s*:\s*(-?\d+(?:\.\d+)?)/.exec(obj);
      if (!ride || !price) throw new Error('ridesetprice needs ride and price.');
      var shop = state.shops[+ride[1]];
      if (!shop) throw new Error('No shop with ride id ' + ride[1] + '.');
      shop.price = clamp(+price[1], 0, 20);
      log('ridesetprice -> ' + shop.name + ' now ' + money(shop.price));
      toastMsg(shop.name + ' price set to ' + money(shop.price));
    }

    function applyStatements(str, top) {
      str = str.replace(/park\.postMessage\(\s*(["'])([\s\S]*?)\1\s*\)/g, function (m, q, msg) {
        toastMsg(msg);
        log('park.postMessage("' + msg + '")');
        return ' ';
      });
      if (top) {
        str = str.replace(/context\.executeAction\(\s*(["'])ridesetprice\1\s*,\s*\{([^}]*)\}\s*\)/g, function (m, q, obj) {
          applyPrice(obj);
          return ' ';
        });
      }
      str = str.replace(/park\.cash\s*(\+=|-=|=)\s*(-?\d+(?:\.\d+)?)/g, function (m, op, n) {
        n = +n;
        if (op === '+=') state.cash += n;
        else if (op === '-=') state.cash -= n;
        else state.cash = n;
        log('park.cash ' + op + ' ' + n + ' -> ' + money(state.cash));
        return ' ';
      });
      str = str.replace(/park\.rating\s*(\+=|-=|=)\s*(-?\d+(?:\.\d+)?)/g, function (m, op, n) {
        n = +n;
        if (op === '+=') state.rating += n;
        else if (op === '-=') state.rating -= n;
        else state.rating = n;
        state.rating = clamp(state.rating, 0, 999);
        log('park.rating ' + op + ' ' + n + ' -> ' + Math.round(state.rating));
        return ' ';
      });
      str = str.replace(/park\.name\s*=\s*(["'])([^"']*)\1/g, function (m, q, name) {
        state.name = name;
        log('park.name = "' + name + '"');
        return ' ';
      });
      str = str.replace(/console\.log\(\s*(["'])([\s\S]*?)\1\s*\)/g, function (m, q, msg) {
        log('console.log("' + msg + '")');
        return ' ';
      });
      return str;
    }

    function interpret(src) {
      src = stripComments(src);
      var unsupported = [];

      src = src.replace(/ui\.registerMenuItem\(\s*(["'])([\s\S]*?)\1\s*,\s*function\s*\([^)]*\)\s*\{([\s\S]*?)\}\s*\)/g, function (m, q, name, body) {
        menuItems.push({
          name: name,
          run: function () {
            var left = applyStatements(body, false);
            if (left.replace(/\s/g, '').length) throw new Error('Only park.cash, park.rating and park.postMessage work inside a button.');
            toastMsg(name);
          }
        });
        return ' ';
      });

      src = src.replace(/context\.subscribe\(\s*(["'])interval\.(tick|day)\1\s*,\s*function\s*\([^)]*\)\s*\{([\s\S]*?)\}\s*\)/g, function (m, q, kind, body) {
        tickFns.push({
          kind: kind,
          run: function () {
            var left = applyStatements(body, false);
            if (left.replace(/\s/g, '').length) throw new Error('Only park.cash, park.rating and park.postMessage work inside a tick.');
          }
        });
        return ' ';
      });

      src = applyStatements(src, true);

      var leftover = src.replace(/[{}\s;]/g, ' ');
      if (/context\.|ui\.|park\.|map\./.test(leftover)) {
        unsupported.push(leftover.trim().slice(0, 60));
      }

      renderMenu();
      return unsupported;
    }

    function runPlugin() {
      var box = $('rctBaySource');
      if (!box) return;
      newPark();
      var unsupported;
      try {
        unsupported = interpret(box.value);
        status('Plugin loaded. The park is reacting.');
        log('Loaded plugin.');
      } catch (e) {
        status('Error: ' + e.message);
        log('Error: ' + e.message);
        renderMenu();
        return;
      }
      if (unsupported && unsupported.length) {
        status('Loaded the calls it understands. Check the console for anything skipped.');
        log('Skipped (not in this Mod Bay): ' + unsupported.join(' | '));
      }
      running = true;
    }

    function renderMenu() {
      var wrap = $('rctBayMenu');
      if (!wrap) return;
      wrap.innerHTML = '';
      if (!menuItems.length) {
        var empty = document.createElement('span');
        empty.className = 'rct-bay-menu-empty';
        empty.textContent = 'Add ui.registerMenuItem(...) to get a button here.';
        wrap.appendChild(empty);
        return;
      }
      menuItems.forEach(function (item, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'rct-bay-menu-btn';
        b.textContent = item.name;
        b.addEventListener('click', function () {
          try { item.run(); }
          catch (e) { status('Button error: ' + e.message); log('Button error: ' + e.message); }
        });
        wrap.appendChild(b);
      });
    }

    /* ----- drawing ----- */
    function guestsMood() {
      var avg = state.shops.reduce(function (a, s) { return a + s.price; }, 0) / state.shops.length;
      var target = clamp(1.05 - (avg - 5) * 0.09 + (state.rating - 520) / 2200, 0.15, 1);
      return target;
    }

    function economy(dt) {
      var mood = guestsMood();
      state.guests.forEach(function (g) {
        g.mood += (mood - g.mood) * 0.04;
        g.p += g.dir * g.speed * dt;
        if (g.p > 1) { g.p = 1; g.dir = -1; }
        if (g.p < 0) { g.p = 0; g.dir = 1; }
      });
      var total = 0;
      state.shops.forEach(function (s) {
        var fair = clamp(1 - (s.price - 5) * 0.11, 0.05, 1);
        var sold = Math.max(0, Math.round(state.guests.length * 0.05 * fair));
        s.sales = sold;
        total += s.price * sold;
      });
      state.cash += total;
      state.guests.forEach(function (g) { g.mood = clamp(g.mood, 0.05, 1); });
      var happy = state.guests.reduce(function (a, g) { return a + g.mood; }, 0) / state.guests.length;
      state.rating += (happy * 900 - state.rating) * 0.05;
      state.rating = clamp(state.rating, 0, 999);
    }

    function poly(pts, color) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function drawTrack() {
      var base = H * 0.62;
      function trackY(x) { return base - 46 - 30 * Math.sin(x * 0.011) - 18 * Math.sin(x * 0.027 + 1.2); }
      ctx.strokeStyle = '#c14433';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (var x = 0; x <= W; x += 8) {
        var y = trackY(x);
        if (x === 0) ctx.moveTo(0, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#f0a08f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (x = 0; x <= W; x += 8) {
        y = trackY(x);
        if (x === 0) ctx.moveTo(0, y - 4); else ctx.lineTo(x, y - 4);
      }
      ctx.stroke();
      for (x = 40; x < W; x += 90) {
        ctx.strokeStyle = '#8a3a2e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, trackY(x) + 3);
        ctx.lineTo(x, base + 20);
        ctx.stroke();
      }
      var tx = ((performance.now() * 0.06) % (W + 120)) - 60;
      var ty = trackY(tx);
      ctx.fillStyle = '#28303e';
      ctx.fillRect(tx - 12, ty - 12, 24, 12);
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(tx - 8, ty - 16, 16, 5);
    }

    function drawShop(shop, i) {
      var x = (0.2 + i * 0.26) * W;
      var ground = H * 0.86;
      var w = 96, bodyH = 62;
      ctx.fillStyle = shop.color;
      ctx.fillRect(x - w / 2, ground - bodyH, w, bodyH);
      poly([[x - w / 2 - 8, ground - bodyH], [x, ground - bodyH - 34], [x + w / 2 + 8, ground - bodyH]], '#8a5a2e');
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.fillRect(x - w / 2, ground - 22, w, 22);
      ctx.fillStyle = '#fff8ea';
      ctx.fillRect(x - 26, ground - 34, 52, 18);
      ctx.fillStyle = '#2b2118';
      ctx.font = 'bold 14px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(money(shop.price), x, ground - 21);
      ctx.fillStyle = '#2b2118';
      ctx.font = 'bold 13px Inter, system-ui, sans-serif';
      ctx.fillText(shop.name, x, ground - bodyH - 44);
    }

    function drawGuests() {
      var pathY = H * 0.9;
      state.guests.forEach(function (g) {
        var x = 30 + g.p * (W - 60);
        var y = pathY + Math.sin((g.p + g.dir) * 6) * 4;
        var mood = g.mood;
        var shirt = mood > 0.62 ? '#3f8a2f' : mood > 0.4 ? '#e0a63a' : '#c14433';
        ctx.fillStyle = shirt;
        ctx.fillRect(x - 3, y - 10, 6, 10);
        ctx.beginPath();
        ctx.arc(x, y - 13, 3.4, 0, Math.PI * 2);
        ctx.fillStyle = '#f0c9a0';
        ctx.fill();
      });
    }

    function drawHud() {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(20,30,20,.55)';
      ctx.fillRect(14, 14, 236, 66);
      ctx.fillStyle = '#fff8ea';
      ctx.font = 'bold 18px Inter, system-ui, sans-serif';
      ctx.fillText(state.name, 26, 40);
      ctx.font = '13px Inter, system-ui, sans-serif';
      ctx.fillText('Cash ' + money(state.cash), 26, 61);
      var rw = 150, rx = 26, ry = 68;
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.fillRect(rx, ry, rw, 7);
      ctx.fillStyle = '#7fd35f';
      ctx.fillRect(rx, ry, rw * (state.rating / 999), 7);
    }

    function drawToast() {
      if (!toast || performance.now() > toast.until) return;
      ctx.font = 'bold 15px Inter, system-ui, sans-serif';
      var text = toast.text;
      var w = Math.min(W - 40, ctx.measureText(text).width + 36);
      var x = W / 2 - w / 2, y = 92;
      ctx.fillStyle = 'rgba(255,248,234,.96)';
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, 34, 10);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, w, 34);
      }
      ctx.fillStyle = '#2b2118';
      ctx.textAlign = 'center';
      ctx.fillText(text, W / 2, y + 22);
    }

    function draw() {
      frame = requestAnimationFrame(draw);
      if (!running) return;
      var now = performance.now();
      var dt = Math.min(0.05, (now - (draw.last || now)) / 1000);
      draw.last = now;

      var sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
      sky.addColorStop(0, '#6fb7e8');
      sky.addColorStop(1, '#cbE6f7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H * 0.62);
      ctx.beginPath();
      ctx.arc(W * 0.84, H * 0.15, 30, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe06a';
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,.8)';
      var t = now * 0.01;
      for (var i = 0; i < 3; i++) {
        var cx = ((t * (0.6 + i * 0.4)) % (W + 200)) - 100;
        ctx.fillRect(cx, 40 + i * 26, 92, 20);
        ctx.fillRect(cx + 18, 26 + i * 26, 54, 18);
      }

      ctx.fillStyle = '#5aa63f';
      ctx.fillRect(0, H * 0.62, W, H * 0.38);
      poly([[0, H * 0.62], [W * 0.25, H * 0.62], [W * 0.12, H * 0.75]], '#4f9636');
      poly([[W * 0.55, H * 0.62], [W, H * 0.62], [W, H * 0.8]], '#4f9636');

      drawTrack();

      ctx.fillStyle = '#e7d3a8';
      ctx.fillRect(0, H * 0.83, W, H * 0.1);
      ctx.fillStyle = '#d8c093';
      for (var px = 0; px < W; px += 46) ctx.fillRect(px, H * 0.83, 22, H * 0.1);

      state.shops.forEach(drawShop);
      drawGuests();
      drawHud();
      drawToast();

      if (now - lastEconomy > 1000) {
        lastEconomy = now;
        economy(dt + 1);
        var cashEl = $('rctBayCash'), ratingEl = $('rctBayRating'), guestsEl = $('rctBayGuests');
        if (cashEl) cashEl.textContent = money(state.cash);
        if (ratingEl) ratingEl.textContent = Math.round(state.rating);
        if (guestsEl) guestsEl.textContent = state.guests.length;
      }
      var tickNow = now;
      tickFns.forEach(function (fn) {
        var gap = fn.kind === 'day' ? 5000 : 1000;
        if (!fn.last || tickNow - fn.last >= gap) {
          fn.last = tickNow;
          try { fn.run(); } catch (e) { log('Tick error: ' + e.message); }
        }
      });
    }

    newPark();
    var box = $('rctBaySource');
    if (box) box.value = DEFAULT_SRC;
    running = true;
    renderMenu();
    try { interpret(DEFAULT_SRC); } catch (e) { /* ignore default errors */ }
    log('Ready. Edit the code, then press Run plugin.');
    draw();

    var runBtn = $('rctBayRun');
    if (runBtn) runBtn.addEventListener('click', runPlugin);
    var resetBtn = $('rctBayReset');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      if (box) box.value = DEFAULT_SRC;
      runPlugin();
    });
    var copyBtn = $('rctBayCopy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (!box) return;
      var done = function () { status('Plugin code copied. Paste it into main.js in your plugin folder.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(box.value).then(done, function () { status('Select the code and copy it with Ctrl+C.'); });
      } else {
        box.select();
        try { document.execCommand('copy'); done(); } catch (e) { status('Select the code and copy it with Ctrl+C.'); }
      }
    });

    var presets = document.querySelectorAll('[data-rct-preset]');
    Array.prototype.forEach.call(presets, function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.getAttribute('data-rct-preset');
        if (!box) return;
        box.value = presetSource(p);
        runPlugin();
      });
    });

    function presetSource(p) {
      if (p === 'cheap') {
        return [
          '// A cheap day out. Low prices make guests happy.',
          'park.postMessage("Cheap day! Everything half price.");',
          'context.executeAction("ridesetprice", { ride: 0, price: 2, isPrimaryPrice: true });',
          'context.executeAction("ridesetprice", { ride: 1, price: 2, isPrimaryPrice: true });',
          'context.executeAction("ridesetprice", { ride: 2, price: 2, isPrimaryPrice: true });'
        ].join('\n');
      }
      if (p === 'premium') {
        return [
          '// Premium park. High prices, grumpy guests.',
          'park.postMessage("Premium prices are in.");',
          'context.executeAction("ridesetprice", { ride: 0, price: 10, isPrimaryPrice: true });',
          'context.executeAction("ridesetprice", { ride: 1, price: 9, isPrimaryPrice: true });',
          'context.executeAction("ridesetprice", { ride: 2, price: 11, isPrimaryPrice: true });'
        ].join('\n');
      }
      if (p === 'rain') {
        return [
          '// Money rain. This runs every game tick.',
          'park.postMessage("Money rain started!");',
          'context.subscribe("interval.tick", function () {',
          '  park.cash += 20;',
          '});'
        ].join('\n');
      }
      return DEFAULT_SRC;
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Echo's Garage (debug challenges)                                   */
  /* ------------------------------------------------------------------ */
  function initGarage() {
    var cards = document.querySelectorAll('.rct-garage-card');
    if (!cards.length) return;
    var cleared = 0;
    var progress = $('rctGarageProgress');

    function refresh() {
      if (progress) progress.textContent = cleared + ' of ' + cards.length + ' cleared';
    }

    Array.prototype.forEach.call(cards, function (card) {
      var opts = card.querySelectorAll('.rct-garage-opt');
      var fb = card.querySelector('.rct-garage-feedback');
      var done = false;
      Array.prototype.forEach.call(opts, function (opt) {
        opt.addEventListener('click', function () {
          if (done) return;
          var ok = opt.getAttribute('data-ok') === '1';
          Array.prototype.forEach.call(opts, function (o) { o.classList.remove('is-ok', 'is-no'); });
          if (ok) {
            done = true;
            opt.classList.add('is-ok');
            fb.textContent = 'Yes! That is the bug. ' + card.getAttribute('data-fix');
            fb.className = 'rct-garage-feedback is-ok';
            cleared++;
            refresh();
          } else {
            opt.classList.add('is-no');
            fb.textContent = 'Not that one. Try again and read the clue.';
            fb.className = 'rct-garage-feedback is-no';
          }
        });
      });
    });
    refresh();
  }

  /* ------------------------------------------------------------------ */
  /*  Lumo's your-turn write-code check                                  */
  /* ------------------------------------------------------------------ */
  function initWriteCode() {
    var check = $('rctWriteCheck');
    if (!check) return;
    var box = $('rctWriteSource');
    var fb = $('rctWriteFeedback');
    var items = document.querySelectorAll('#rctWriteChecklist li');
    var refBtn = $('rctWriteReference');
    var ref = $('rctWriteRef');

    var tests = {
      data: /park\.(name|guests|cash|rating)|map\.getAllEntities/,
      subscribe: /context\.subscribe/,
      message: /park\.postMessage/,
      change: /park\.cash|ridesetprice|park\.rating/,
      fn: /function|=>/
    };

    check.addEventListener('click', function () {
      var src = box ? box.value : '';
      var passed = 0;
      Array.prototype.forEach.call(items, function (li) {
        var key = li.getAttribute('data-check');
        var ok = tests[key] ? tests[key].test(src) : false;
        li.classList.toggle('is-done', ok);
        if (ok) passed++;
      });
      if (fb) {
        if (passed === items.length) {
          fb.textContent = 'All five ideas are there. That is a real plugin shape. Try it in the Mod Bay above.';
          fb.className = 'rct-garage-feedback is-ok';
        } else {
          fb.textContent = 'You have ' + passed + ' of ' + items.length + ' ideas. Look at the checklist and add the missing ones.';
          fb.className = 'rct-garage-feedback';
        }
      }
    });

    if (refBtn && ref) {
      refBtn.addEventListener('click', function () {
        var show = ref.hidden;
        ref.hidden = !show;
        refBtn.setAttribute('aria-expanded', show ? 'true' : 'false');
        refBtn.textContent = show ? 'Hide reference' : 'Show reference';
      });
    }
  }

  function boot() {
    initModBay();
    initGarage();
    initWriteCode();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
