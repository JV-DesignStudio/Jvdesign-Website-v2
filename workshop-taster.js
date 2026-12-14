(function () {
  var stageEl = document.getElementById('wsTasterStage');
  var blocksEl = document.getElementById('wsTasterBlocks');
  var traysEl = document.getElementById('wsTasterTrays');
  if (!stageEl || !blocksEl || !traysEl) return;

  var titleEl = document.getElementById('ws-taster-title');
  var ledeEl = document.getElementById('wsTasterLede');
  var statusEl = document.getElementById('wsTasterStatus');
  var passEl = document.getElementById('wsTasterPass');
  var runBtn = document.getElementById('wsTasterRun');
  var resetBtn = document.getElementById('wsTasterReset');
  var nextStopBtn = document.getElementById('wsTasterNextStop');
  var nextLink = document.getElementById('wsTasterNext');
  var stepLink = document.getElementById('wsTasterStep');
  var rallyLink = document.getElementById('wsTasterRally');
  var actionsEl = document.getElementById('wsTasterActions');
  var labEl = document.getElementById('wsTasterLab');
  var labOpen = document.getElementById('wsTasterLabOpen');
  var labJump = document.getElementById('wsLabJump');
  var labGravity = document.getElementById('wsLabGravity');
  var labJumpOut = document.getElementById('wsLabJumpOut');
  var labGravityOut = document.getElementById('wsLabGravityOut');
  var labReadout = document.getElementById('wsLabReadout');
  var labRun = document.getElementById('wsLabRun');
  var labReset = document.getElementById('wsLabReset');
  var labBack = document.getElementById('wsLabBack');
  var keepBtn = document.getElementById('wsTasterKeep');
  var studioLink = document.getElementById('wsTasterStudio');
  var predictEl = document.getElementById('wsTasterPredict');
  var predictQ = document.getElementById('wsTasterPredictQ');
  var predictOpts = document.getElementById('wsTasterPredictOpts');
  if (!titleEl || !ledeEl || !statusEl || !passEl || !runBtn || !resetBtn || !nextStopBtn || !nextLink || !stepLink) return;
  if (!actionsEl || !labEl || !labOpen || !labJump || !labGravity || !labJumpOut || !labGravityOut || !labReadout || !labRun || !labReset || !labBack) return;
  if (!keepBtn || !studioLink || !predictEl || !predictQ || !predictOpts) return;
  var predicted = null;
  var labRAF = 0;
  var lastTrail = null;

  var spec = window.JVDS_PIT_PASS;
  if (!spec || !spec.labels || !Array.isArray(spec.stops) || !spec.stops.length) return;
  var PASS_KEY = spec.key || 'jvds_pit_pass';
  var DEFAULT = 'Tap a block, then tap a slot in a script.';
  var CAR = '<span class="ws-taster-car" id="wsTasterCar" aria-hidden="true"><img src="/assets/game-art/highway-dodge/pip-car.png" alt="" width="64" height="64" loading="lazy" decoding="async"></span>';

  function stageCar(options) {
    var html = '<span class="ws-taster-cloud" aria-hidden="true"></span>';
    if (options.ramp) html += '<span class="ws-taster-ramp" aria-hidden="true"></span>';
    if (options.coin) html += '<span class="ws-taster-coin" id="wsTasterCoin" aria-hidden="true"></span>';
    html += '<svg class="ws-taster-ghost" id="wsTasterGhost" aria-hidden="true"></svg>';
    html += CAR;
    if (options.bubble) html += '<span class="ws-taster-bubble" id="wsTasterBubble" aria-hidden="true">Finished!</span>';
    if (options.flag) html += '<span class="ws-taster-finish" aria-hidden="true">🏁</span>';
    html += '<span class="ws-taster-ground" aria-hidden="true"></span>';
    return html;
  }

  var LABELS = spec.labels;
  var STOPS = spec.stops;

  var pass = loadPass();
  var current = 0;
  var stop = STOPS[0];
  var placement = {};
  var selected = null;
  var solved = false;
  var slots = [];
  var blocks = [];

  passEl.querySelectorAll('[data-stop]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var index = STOPS.findIndex(function (item) { return item.id === btn.dataset.stop; });
      if (index !== -1) switchStop(index);
    });
  });

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', reset);
  nextStopBtn.addEventListener('click', function () {
    if (current < STOPS.length - 1) switchStop(current + 1);
    else switchStop(0);
  });
  labOpen.addEventListener('click', openLab);
  labRun.addEventListener('click', runLab);
  labReset.addEventListener('click', resetLab);
  labBack.addEventListener('click', closeLab);
  keepBtn.addEventListener('click', savePassCard);
  labJump.addEventListener('input', previewLab);
  labGravity.addEventListener('input', previewLab);

  if (spec.lab) {
    labJump.min = String(spec.lab.jump.min);
    labJump.max = String(spec.lab.jump.max);
    labJump.step = String(spec.lab.jump.step);
    labJump.value = String(spec.lab.jump.value);
    labGravity.min = String(spec.lab.gravity.min);
    labGravity.max = String(spec.lab.gravity.max);
    labGravity.step = String(spec.lab.gravity.step);
    labGravity.value = String(spec.lab.gravity.value);
    labJumpOut.textContent = String(spec.lab.jump.value);
    labGravityOut.textContent = Number(spec.lab.gravity.value).toFixed(1);
  }

  var firstIncomplete = STOPS.findIndex(function (item) { return !pass[item.id]; });
  switchStop(firstIncomplete === -1 ? 0 : firstIncomplete);

  function loadPass() {
    var base = { jump: false, coin: false, finish: false, best: null };
    try {
      var raw = window.localStorage.getItem(PASS_KEY);
      if (!raw) return base;
      var data = JSON.parse(raw);
      var best = data && data.best && typeof data.best === 'object' ? {
        jump: Number(data.best.jump) || 0,
        gravity: Number(data.best.gravity) || 0,
        peak: Number(data.best.peak) || 0,
        air: Number(data.best.air) || 0
      } : null;
      return {
        jump: data && data.jump === true,
        coin: data && data.coin === true,
        finish: data && data.finish === true,
        best: best
      };
    } catch (error) {
      return base;
    }
  }

  function savePass() {
    try {
      var out = { jump: pass.jump === true, coin: pass.coin === true, finish: pass.finish === true };
      if (pass.best) out.best = pass.best;
      window.localStorage.setItem(PASS_KEY, JSON.stringify(out));
    } catch (error) {
      // private mode still gets the in-page stamps
    }
  }

  function allDone() {
    return STOPS.every(function (item) { return pass[item.id] === true; });
  }

  function switchStop(index) {
    current = index;
    stop = STOPS[current];
    selected = null;
    solved = false;
    predicted = null;
    hideLab();
    placement = {};
    stop.trays.forEach(function (tray) {
      placement[tray.id] = new Array(tray.count).fill(null);
    });

    stageEl.className = 'ws-taster-stage';
    stageEl.innerHTML = stageCar(stop.stage);
    blocksEl.innerHTML = stop.blocks.map(function (block) {
      return '<button type="button" class="ws-taster-block ws-taster-block--' + block.kind + '" data-block="' + block.id + '">' + LABELS[block.id] + '</button>';
    }).join('');
    traysEl.innerHTML = stop.trays.map(function (tray) {
      var listId = 'wsTasterList' + tray.id.charAt(0).toUpperCase() + tray.id.slice(1);
      return '<div class="ws-taster-tray"><div class="ws-taster-tray-head"><strong>' + tray.name + '</strong><span>' + tray.sub + '</span></div><ol class="ws-taster-script" id="' + listId + '" data-tray="' + tray.id + '" aria-label="' + tray.name + '"></ol></div>';
    }).join('');
    traysEl.classList.toggle('is-single', stop.trays.length === 1);

    slots = [];
    stop.trays.forEach(function (tray) {
      var listId = 'wsTasterList' + tray.id.charAt(0).toUpperCase() + tray.id.slice(1);
      buildSlots(document.getElementById(listId), tray.id, tray.count);
    });
    blocks = Array.prototype.slice.call(blocksEl.querySelectorAll('[data-block]'));
    blocks.forEach(function (block) {
      block.addEventListener('click', function () {
        selectBlock(block.dataset.block);
      });
    });

    titleEl.textContent = stop.title;
    ledeEl.textContent = stop.lede;
    nextStopBtn.hidden = true;
    nextLink.hidden = true;
    stepLink.hidden = true;
    if (rallyLink) rallyLink.hidden = true;
    setStatus(DEFAULT);
    renderPass();
    render();

    if (allDone()) {
      nextLink.hidden = false;
      if (rallyLink) rallyLink.hidden = false;
      setStatus('Pass complete. Ready for the real build.');
    }
    labOpen.hidden = !allDone();
    keepBtn.hidden = !allDone();
    studioLink.hidden = !allDone();
  }

  function hideLab() {
    cancelLab();
    labEl.hidden = true;
    blocksEl.hidden = false;
    traysEl.hidden = false;
    actionsEl.hidden = false;
    stepLink.hidden = true;
    predictEl.hidden = true;
    lastTrail = null;
    drawGhost([]);
    if (stageEl.classList.contains('is-lab')) stageEl.className = 'ws-taster-stage';
    var car = document.getElementById('wsTasterCar');
    if (car) car.style.bottom = '';
  }

  function cancelLab() {
    if (labRAF) {
      cancelAnimationFrame(labRAF);
      labRAF = 0;
    }
  }

  function openLab() {
    if (!allDone()) return;
    cancelLab();
    blocksEl.hidden = true;
    traysEl.hidden = true;
    actionsEl.hidden = true;
    labEl.hidden = false;
    stageEl.className = 'ws-taster-stage is-lab';
    stageEl.innerHTML = stageCar({ ramp: true, flag: true });
    lastTrail = null;
    drawGhost([]);
    labOpen.hidden = true;
    titleEl.textContent = 'Tune the jump.';
    ledeEl.textContent = 'Change the jump force and gravity, then test. Small numbers make silly crashes. That is how you tune a real game.';
    setStatus('Bonus lab. Change one number, then test the jump.');
    predictEl.hidden = true;
    previewLab();
  }

  function closeLab() {
    cancelLab();
    labEl.hidden = true;
    blocksEl.hidden = false;
    traysEl.hidden = false;
    actionsEl.hidden = false;
    switchStop(current);
  }

  function labValues() {
    return { jump: Number(labJump.value), gravity: Number(labGravity.value) };
  }

  function labPeak(jump, gravity) {
    return (jump * jump) / (2 * Math.abs(gravity));
  }

  function labAir(jump, gravity) {
    return (2 * jump) / Math.abs(gravity) / 60;
  }

  function labLabel(peak, jump, gravity) {
    if (peak > 140) return 'Moon shot. The car left the track.';
    if (Math.abs(gravity) < 0.25 && jump > 10) return 'Float mode. It hangs in the air.';
    if (Math.abs(gravity) > 0.8) return 'Anvil gravity. It barely pops.';
    if (jump < 6) return 'Shy jump. Give it more push.';
    if (jump > 13) return 'Rocket. Big air, big landing.';
    return 'Nice pop. That matches the workshop jump.';
  }

  function previewLab() {
    var v = labValues();
    labJumpOut.textContent = String(v.jump);
    labGravityOut.textContent = v.gravity.toFixed(1);
    var peak = labPeak(v.jump, v.gravity);
    labReadout.textContent = 'Jump ' + v.jump + ', gravity ' + v.gravity.toFixed(1) + '. ' + labLabel(peak, v.jump, v.gravity);
  }

  function drawGhost(points) {
    var svg = document.getElementById('wsTasterGhost');
    if (!svg) return;
    if (!points || !points.length) {
      svg.innerHTML = '';
      return;
    }
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = '<polyline points="' + points.map(function (p) {
      return p[0].toFixed(2) + ',' + p[1].toFixed(2);
    }).join(' ') + '"></polyline>';
  }

  function staticTrail(jump, gravity, heightPx) {
    var air = labAir(jump, gravity);
    var frames = Math.max(2, Math.round(air * 60));
    var trail = [];
    for (var i = 0; i <= frames; i++) {
      var height = jump * i + 0.5 * gravity * i * i;
      if (height < 0) height = 0;
      var x = 14 + (i / frames) * 50;
      var y = 100 - ((24 + height) / heightPx) * 100;
      trail.push([x, Math.max(0, Math.min(100, y))]);
    }
    return trail;
  }

  function rememberBest(jump, gravity, peak, air) {
    if (!pass.best || peak > pass.best.peak) {
      pass.best = {
        jump: jump,
        gravity: gravity,
        peak: Math.round(peak),
        air: Number(air.toFixed(2))
      };
      savePass();
    }
  }

  function runLab() {
    cancelLab();
    var v = labValues();
    var peak = labPeak(v.jump, v.gravity);
    var air = labAir(v.jump, v.gravity);
    var car = document.getElementById('wsTasterCar');
    if (!car) return;
    car.style.transition = 'none';
    car.style.left = '14%';
    car.style.bottom = '24px';
    drawGhost(lastTrail || []);
    var result = 'Peak about ' + Math.round(peak) + ' px, air ' + air.toFixed(1) + 's. ' + labLabel(peak, v.jump, v.gravity);
    var stageHeight = stageEl.clientHeight || 180;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      lastTrail = staticTrail(v.jump, v.gravity, stageHeight);
      drawGhost(lastTrail);
      rememberBest(v.jump, v.gravity, peak, air);
      labReadout.textContent = result;
      return;
    }
    var height = 0;
    var vy = v.jump;
    var last = performance.now();
    var start = last;
    var airMs = air * 1000;
    var trail = [];
    labReadout.textContent = 'Testing jump ' + v.jump + ' with gravity ' + v.gravity.toFixed(1) + '.';
    function frame(now) {
      var step = Math.min((now - last) / 16.667, 2);
      last = now;
      vy += v.gravity * step;
      height += vy * step;
      var pct = Math.min((now - start) / airMs, 1) * 50;
      var x = 14 + pct;
      var y = 100 - ((24 + height) / stageHeight) * 100;
      car.style.left = x + '%';
      if (height <= 0) {
        car.style.bottom = '24px';
        trail.push([x, 100]);
        lastTrail = trail;
        drawGhost(lastTrail);
        rememberBest(v.jump, v.gravity, peak, air);
        labReadout.textContent = result;
        labRAF = 0;
        return;
      }
      car.style.bottom = (24 + Math.min(height, 300)) + 'px';
      trail.push([x, Math.max(0, Math.min(100, y))]);
      labRAF = requestAnimationFrame(frame);
    }
    labRAF = requestAnimationFrame(frame);
  }

  function resetLab() {
    cancelLab();
    labJump.value = '9';
    labGravity.value = '-0.5';
    lastTrail = null;
    drawGhost([]);
    var car = document.getElementById('wsTasterCar');
    if (car) {
      car.style.left = '14%';
      car.style.bottom = '24px';
    }
    previewLab();
  }

  function savePassCard() {
    if (!allDone()) return;
    var canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#1b1713';
    ctx.fillRect(0, 0, 1200, 630);
    ctx.strokeStyle = '#c98a2e';
    ctx.lineWidth = 6;
    ctx.strokeRect(26, 26, 1148, 578);
    ctx.fillStyle = '#f8e7c2';
    ctx.fillRect(60, 60, 250, 34);
    ctx.fillStyle = '#5a3a08';
    ctx.font = '800 16px Inter, sans-serif';
    ctx.fillText('PIT PASS \u00b7 RALLY LAB', 76, 84);
    ctx.fillStyle = '#f7e6c4';
    ctx.font = '700 62px Fredoka, Inter, sans-serif';
    ctx.fillText('Pit Pass', 60, 170);
    ctx.fillStyle = '#d8cfc0';
    ctx.font = '400 24px Inter, sans-serif';
    ctx.fillText('Three stops. One rally car.', 62, 210);
    var stops = [['1', 'Jump'], ['2', 'Coin'], ['3', 'Win']];
    for (var i = 0; i < stops.length; i++) {
      var x = 110 + i * 270;
      var y = 330;
      ctx.beginPath();
      ctx.arc(x, y, 42, 0, Math.PI * 2);
      ctx.fillStyle = '#c98a2e';
      ctx.fill();
      ctx.fillStyle = '#1b1713';
      ctx.font = '800 30px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stops[i][0], x, y + 10);
      ctx.fillStyle = '#f7e6c4';
      ctx.font = '700 24px Fredoka, Inter, sans-serif';
      ctx.fillText(stops[i][1], x, y + 86);
      ctx.textAlign = 'left';
    }
    var best = pass.best;
    ctx.fillStyle = '#d8cfc0';
    ctx.font = '700 24px Inter, sans-serif';
    ctx.fillText(best
      ? 'Best jump: pvy ' + best.jump + ' \u00b7 gravity ' + best.gravity + ' \u00b7 peak ' + best.peak + ' px'
      : 'Tune the jump in the lab to add your best arc.', 60, 500);
    ctx.fillStyle = '#b9afa1';
    ctx.font = '400 18px Inter, sans-serif';
    ctx.fillText('jvdesignstudio.co.uk/workshop  \u00b7  saved on this device  \u00b7  ' + new Date().toLocaleDateString('en-GB'), 60, 565);
    try { window.__pitPassCard = canvas.toDataURL('image/png'); } catch (error) { /* download still runs */ }
    canvas.toBlob(function (blob) {
      if (!blob) return;
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'jvds-pit-pass.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
      keepBtn.dataset.saved = '1';
      keepBtn.textContent = 'Pit Pass saved';
      setStatus('Pit Pass saved. Open My Studio to keep it with your makes.');
    }, 'image/png');
  }

  function buildSlots(list, tray, count) {
    for (var i = 0; i < count; i++) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ws-taster-slot';
      btn.dataset.tray = tray;
      btn.dataset.slot = String(i);
      btn.addEventListener('click', onSlotClick);
      var num = document.createElement('span');
      num.className = 'ws-taster-slot-num';
      num.textContent = String(i + 1);
      num.setAttribute('aria-hidden', 'true');
      var txt = document.createElement('span');
      txt.className = 'ws-taster-slot-text';
      txt.textContent = 'Tap a block';
      btn.appendChild(num);
      btn.appendChild(txt);
      li.appendChild(btn);
      list.appendChild(li);
      slots.push({ tray: tray, index: i, btn: btn, txt: txt });
    }
  }

  function onSlotClick(event) {
    var btn = event.currentTarget;
    placeAt(btn.dataset.tray, Number(btn.dataset.slot));
  }

  function selectBlock(id) {
    if (solved || isPlaced(id)) return;
    selected = selected === id ? null : id;
    render();
    setStatus(selected ? 'Selected ' + LABELS[id] + '. Tap a slot in a script.' : DEFAULT);
  }

  function placeAt(tray, index) {
    if (solved) return;
    var currentId = placement[tray][index];
    if (currentId) {
      placement[tray][index] = null;
      selected = null;
      render();
      setStatus('Removed. Pick it up again or choose another block.');
      focusBlock(currentId);
      return;
    }
    if (!selected) {
      setStatus('Pick a block first.');
      return;
    }
    if (isPlaced(selected)) {
      selected = null;
      render();
      return;
    }
    placement[tray][index] = selected;
    selected = null;
    render();
    if (allFilled()) {
      setStatus('All slots filled. Press Run my rally.');
      runBtn.focus();
    } else {
      setStatus('Placed. Keep building.');
      focusFreeBlock();
    }
  }

  function isPlaced(id) {
    return Object.keys(placement).some(function (tray) {
      return placement[tray].indexOf(id) !== -1;
    });
  }

  function allFilled() {
    return Object.keys(placement).every(function (tray) {
      return placement[tray].every(Boolean);
    });
  }

  function focusFreeBlock() {
    var next = blocks.filter(function (block) { return !block.disabled; })[0];
    if (next) next.focus();
  }

  function focusBlock(id) {
    var block = blocks.filter(function (item) { return item.dataset.block === id; })[0];
    if (block) block.focus();
  }

  function render() {
    slots.forEach(function (slot) {
      var id = placement[slot.tray][slot.index];
      slot.btn.classList.toggle('is-filled', !!id);
      slot.btn.dataset.kind = id || '';
      slot.txt.textContent = id ? LABELS[id] : 'Tap a block';
      slot.btn.setAttribute('aria-label', id
        ? 'Remove ' + LABELS[id] + ' from slot ' + (slot.index + 1)
        : 'Slot ' + (slot.index + 1) + ', empty');
    });
    blocks.forEach(function (block) {
      block.disabled = solved || isPlaced(block.dataset.block);
      block.classList.toggle('is-selected', selected === block.dataset.block);
    });
    runBtn.disabled = solved ? false : !allFilled();
    runBtn.textContent = solved ? 'Run again' : 'Run my rally';
    renderPredict();
  }

  function renderPredict() {
    if (!stop.predict || solved || !allFilled() || !labEl.hidden) {
      predictEl.hidden = true;
      return;
    }
    predictEl.hidden = false;
    predictQ.textContent = stop.predict.question;
    predictOpts.innerHTML = stop.predict.options.map(function (option, index) {
      return '<button type="button" class="ws-taster-predict-opt' + (predicted === index ? ' is-selected' : '') + '" data-predict="' + index + '" aria-pressed="' + (predicted === index ? 'true' : 'false') + '">' + option + '</button>';
    }).join('');
    Array.prototype.forEach.call(predictOpts.querySelectorAll('[data-predict]'), function (button) {
      button.addEventListener('click', function () {
        predicted = Number(button.dataset.predict);
        renderPredict();
        setStatus('Prediction locked. Press Run my rally.');
      });
    });
  }

  function predictionFeedback() {
    if (!stop.predict || predicted === null) return '';
    if (predicted === stop.predict.correct) return ' You predicted it.';
    return ' Your prediction was different: the script actually ' + stop.predict.options[stop.predict.correct].toLowerCase() + '.';
  }

  function renderPass() {
    passEl.querySelectorAll('[data-stop]').forEach(function (btn, index) {
      var item = STOPS[index];
      var done = pass[item.id] === true;
      btn.classList.toggle('is-done', done);
      btn.classList.toggle('is-active', index === current);
      if (index === current) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
      btn.setAttribute('aria-label', 'Stop ' + (index + 1) + ': ' + item.stamp + (done ? ' (done)' : ''));
    });
  }

  function setStatus(text) {
    statusEl.textContent = text;
  }

  function run() {
    if (!allFilled()) {
      setStatus('Every slot needs a block first.');
      bounce();
      return;
    }
    if (solved) {
      drive();
      return;
    }

    var expected = [];
    var actual = [];
    stop.trays.forEach(function (tray) {
      stop.order[tray.id].forEach(function (id) { expected.push(id); });
      placement[tray.id].forEach(function (id) { actual.push(id); });
    });

    var wrong = -1;
    for (var i = 0; i < expected.length; i++) {
      if (actual[i] !== expected[i]) { wrong = i; break; }
    }

    if (wrong === -1) {
      solved = true;
      pass[stop.id] = true;
      savePass();
      renderPass();
      render();
      drive();
      setStatus(stop.success);
      stepLink.href = spec.workshop.url + '?step=' + stop.step;
      stepLink.textContent = 'Open Step ' + stop.step + ' in the workshop \u2192';
      stepLink.hidden = false;
      if (allDone()) {
        nextStopBtn.hidden = true;
        nextLink.hidden = false;
        if (rallyLink) rallyLink.hidden = false;
        labOpen.hidden = false;
        keepBtn.hidden = false;
        studioLink.hidden = false;
        setStatus(stop.success + predictionFeedback() + ' Pass complete: three stamps. Pick a workshop and build your own rally.');
      } else {
        nextStopBtn.hidden = false;
        labOpen.hidden = true;
        keepBtn.hidden = true;
        studioLink.hidden = true;
        setStatus(stop.success + predictionFeedback() + ' Stamp ' + (current + 1) + ' earned. Next stop: ' + STOPS[current + 1].stamp + '.');
      }
      return;
    }

    crash();
    var hint = stop.hints[wrong] || 'Silly crash. Check each script and run it again.';
    if (stop.predict && predicted === stop.predict.correct) hint += ' Your prediction was right, so fix the block order.';
    setStatus(hint);
  }

  function clearStage() {
    stageEl.classList.remove('is-driving', 'is-crashing', 'is-bouncing');
  }

  function drive() {
    clearStage();
    void stageEl.offsetWidth;
    stageEl.classList.add('is-driving');
    if (stop.id === 'coin') {
      var coin = document.getElementById('wsTasterCoin');
      if (coin) coin.classList.add('is-collected');
    }
    if (stop.id === 'finish') {
      window.setTimeout(function () {
        var bubble = document.getElementById('wsTasterBubble');
        if (bubble) bubble.classList.add('is-said');
      }, 1050);
    }
    window.setTimeout(function () { stageEl.classList.remove('is-driving'); }, 1500);
  }

  function crash() {
    clearStage();
    void stageEl.offsetWidth;
    stageEl.classList.add('is-crashing');
    window.setTimeout(function () { stageEl.classList.remove('is-crashing'); }, 900);
  }

  function bounce() {
    clearStage();
    void stageEl.offsetWidth;
    stageEl.classList.add('is-bouncing');
    window.setTimeout(function () { stageEl.classList.remove('is-bouncing'); }, 500);
  }

  function reset() {
    objectReset();
    setStatus(DEFAULT);
    render();
    focusFreeBlock();
  }

  function objectReset() {
    stop.trays.forEach(function (tray) {
      placement[tray.id] = new Array(tray.count).fill(null);
    });
    selected = null;
    solved = false;
    predicted = null;
    clearStage();
    nextStopBtn.hidden = true;
    stepLink.hidden = true;
    if (!allDone()) {
      nextLink.hidden = true;
      if (rallyLink) rallyLink.hidden = true;
    }
  }
})();
