(function () {
  'use strict';

  var source = document.getElementById('tune-source');
  var runBtn = document.getElementById('tune-run');
  var statusEl = document.getElementById('tune-status');
  var canvas = document.getElementById('tune-canvas');
  var speedEl = document.getElementById('tune-speed');
  var accelEl = document.getElementById('tune-accel');
  var whyEl = document.getElementById('tune-why');
  var snippetEl = document.getElementById('tune-snippet');
  var copyBtn = document.getElementById('tune-copy');
  var surfaceEl = document.getElementById('tune-surface');
  var pads = document.querySelectorAll('.tune-pad');
  var presetBtns = document.querySelectorAll('.tune-preset');
  var soundBtn = document.getElementById('tune-sound');
  var replayBtn = document.getElementById('tune-replay');

  if (!source || !runBtn || !statusEl || !canvas || !canvas.getContext || !speedEl || !accelEl || !whyEl || !snippetEl || !copyBtn || !surfaceEl) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var SURFACE = {
    tarmac: { grip: 1.0, road: '#1b2330', kerb: '#2b3545', speck: null },
    gravel: { grip: 0.75, road: '#3a3326', kerb: '#5a4a2e', speck: '#6b5a37' },
    mud: { grip: 0.55, road: '#2e2419', kerb: '#4a3622', speck: '#553f27' }
  };

  var TUNE_STORE = 'jvds_rally_tune_v1';
  var STOCK = { mass: 1200, engine_power: 4200, brake_power: 600, reverse_power: 2500, handbrake_grip: 1.2, base_grip: 3.0 };
  var LIMITS = {
    mass: [400, 2000],
    engine_power: [1000, 8000],
    brake_power: [100, 2000],
    reverse_power: [500, 4000],
    handbrake_grip: [0.5, 3.0],
    base_grip: [1.0, 5.0]
  };

  var PRESETS = {
    stock: { mass: 1200, engine_power: 4200, brake_power: 600, reverse_power: 2500, handbrake_grip: 1.2, base_grip: 3.0, note: 'Stock: balanced and easy to learn.' },
    rocket: { mass: 700, engine_power: 8000, brake_power: 600, reverse_power: 2500, handbrake_grip: 1.2, base_grip: 3.0, note: 'Rocket: a tiny car with a huge engine. Massive fun, very hard to stop.' },
    feather: { mass: 450, engine_power: 5000, brake_power: 500, reverse_power: 2500, handbrake_grip: 1.4, base_grip: 3.0, note: 'Featherweight: so light it skips over bumps and turns like a go-kart.' },
    butter: { mass: 1200, engine_power: 4200, brake_power: 600, reverse_power: 2500, handbrake_grip: 0.5, base_grip: 1.0, note: 'Butter tyres: every corner turns into a drift. Silly, but a great lesson in grip.' },
    tank: { mass: 2000, engine_power: 2500, brake_power: 2000, reverse_power: 2500, handbrake_grip: 1.2, base_grip: 4.0, note: 'Tank: heavy, steady, and it stops on a coin.' }
  };

  var config = Object.assign({}, STOCK);
  var surface = 'tarmac';

  var state = {
    v: 0,
    x: 0,
    yaw: 0,
    distance: 0,
    skids: [],
    zeroStart: null,
    zeroTime: null,
    history: []
  };

  var replaying = false;
  var replayFrames = [];
  var replayIndex = 0;
  var replayAccum = 0;
  var liveSnapshot = null;

  var input = { accelerate: false, brake: false, left: false, right: false, handbrake: false };
  var running = false;
  var lastTime = 0;
  var rafId = 0;

  var audioCtx = null;
  var masterGain = null;
  var engineOsc = null;
  var engineGain = null;
  var squealGain = null;
  var audioOn = false;

  var ROAD_LEFT = 220;
  var ROAD_RIGHT = 740;
  var ROAD_MID = 480;
  var CAR_Y = 392;
  var MAXV = 42;
  var DRAG = 0.002;
  var BRAKE_K = 6;

  function clamp(value, lo, hi) { return Math.max(lo, Math.min(hi, value)); }

  function estimate(engine, mass, grip) {
    var v = 0;
    var t = 0;
    var dt = 0.005;
    var target = 100 / 3.6;
    var a;
    while (t < 25 && v < target) {
      a = (engine / mass) * grip - DRAG * v * v;
      if (a <= 0) return null;
      v += a * dt;
      t += dt;
    }
    return v >= target ? t : null;
  }

  function parseSource(text) {
    var values = {};
    var errors = [];
    String(text || '').split(/\r?\n/).forEach(function (raw, index) {
      var line = raw.replace(/#.*$/, '').trim();
      if (!line) return;
      line = line.replace(/^@export\s+var\s+/, '').replace(/^var\s+/, '');
      var match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(?::=|=)\s*(-?\d+(?:\.\d+)?)\s*;?$/);
      if (!match) {
        errors.push('Line ' + (index + 1) + ': write name = number, like engine_power = 4200');
        return;
      }
      var key = match[1];
      if (!Object.prototype.hasOwnProperty.call(LIMITS, key)) {
        errors.push('Line ' + (index + 1) + ': unknown setting "' + key + '"');
        return;
      }
      values[key] = parseFloat(match[2]);
    });
    return { values: values, errors: errors };
  }

  function validate(values) {
    var next = Object.assign({}, config);
    var errors = [];
    Object.keys(values).forEach(function (key) {
      var range = LIMITS[key];
      var value = values[key];
      if (!isFinite(value)) {
        errors.push(key + ' needs a number');
        return;
      }
      if (value < range[0] || value > range[1]) {
        errors.push(key + ' should be between ' + range[0] + ' and ' + range[1]);
        return;
      }
      next[key] = value;
    });
    return { next: next, errors: errors };
  }

  function applyConfig(next) {
    config = next;
    resetRun();
    var accel = config.engine_power / config.mass;
    var mine = estimate(config.engine_power, config.mass, SURFACE[surface].grip);
    var stock = estimate(STOCK.engine_power, STOCK.mass, SURFACE[surface].grip);
    var parts = [];
    parts.push('Push ' + Math.round(config.engine_power) + ' N on ' + Math.round(config.mass) + ' kg gives about ' + accel.toFixed(1) + ' m/s of gain each second before drag.');
    parts.push('Stock 0-100: ' + (stock ? stock.toFixed(1) + ' s' : 'over 25 s') + '. Your tune: ' + (mine ? mine.toFixed(1) + ' s' : 'over 25 s') + '.');
    if (config.mass > 1400) parts.push('A heavy car holds the road but takes longer to stop.');
    else if (config.mass < 900) parts.push('A light car feels eager and darty.');
    if (SURFACE[surface].grip < 0.8) parts.push('On this surface every input is softer, so brake earlier.');
    whyEl.textContent = parts.join(' ');

    var snippet = '# Car node Mass = ' + Math.round(config.mass) + '\n' +
      '@export var engine_power := ' + Number(config.engine_power).toFixed(1) + '\n' +
      '@export var brake_power := ' + Number(config.brake_power).toFixed(1) + '\n' +
      '@export var reverse_power := ' + Number(config.reverse_power).toFixed(1) + '\n' +
      '@export var handbrake_grip := ' + Number(config.handbrake_grip).toFixed(1) + '\n' +
      '@export var base_grip := ' + Number(config.base_grip).toFixed(1);
    snippetEl.textContent = snippet;

    setStatus('Car updated. Click the track, then drive.', 'good');
    draw();
    canvas.setAttribute('data-ready', '1');
  }

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.className = 'tune-status' + (kind ? ' ' + kind : '');
  }

  function formatValues(values) {
    return [
      'mass = ' + values.mass,
      'engine_power = ' + values.engine_power,
      'brake_power = ' + values.brake_power,
      'reverse_power = ' + values.reverse_power,
      'handbrake_grip = ' + values.handbrake_grip,
      'base_grip = ' + values.base_grip
    ].join('\n');
  }

  function clearPresetActive() {
    Array.prototype.forEach.call(presetBtns, function (button) {
      button.classList.remove('active');
    });
  }

  function saveTune() {
    try { localStorage.setItem(TUNE_STORE, source.value); } catch (error) { /* private mode */ }
  }

  function initAudio() {
    if (audioCtx) return true;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    try {
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0;
      masterGain.connect(audioCtx.destination);

      engineOsc = audioCtx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 50;
      var filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = audioCtx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc.start();

      var buffer = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.5), audioCtx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
      var noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      var band = audioCtx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1800;
      band.Q.value = 1.2;
      squealGain = audioCtx.createGain();
      squealGain.gain.value = 0;
      noise.connect(band);
      band.connect(squealGain);
      squealGain.connect(masterGain);
      noise.start();
      return true;
    } catch (error) {
      return false;
    }
  }

  function setSound(on) {
    if (on && !initAudio()) {
      setStatus('Sound is not available in this browser.', 'bad');
      return;
    }
    audioOn = on;
    if (audioOn && audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    if (masterGain) masterGain.gain.setTargetAtTime(audioOn ? 0.8 : 0, audioCtx.currentTime, 0.05);
    if (!audioOn && audioCtx) {
      if (engineGain) engineGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.03);
      if (squealGain) squealGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.03);
    }
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', audioOn ? 'true' : 'false');
      soundBtn.textContent = audioOn ? 'Sound on' : 'Sound off';
    }
  }

  function chime() {
    if (!audioOn || !audioCtx) return;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, audioCtx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.45);
  }

  function resetRun() {
    if (replaying) stopReplay();
    state.v = 0;
    state.x = 0;
    state.yaw = 0;
    state.distance = 0;
    state.skids = [];
    state.zeroStart = null;
    state.zeroTime = null;
    state.history = [];
    accelEl.textContent = '--';
    speedEl.textContent = '0';
    if (squealGain && audioCtx) squealGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.03);
  }

  function runFromSource() {
    var parsed = parseSource(source.value);
    if (parsed.errors.length) {
      setStatus(parsed.errors[0], 'bad');
      return;
    }
    var checked = validate(parsed.values);
    if (checked.errors.length) {
      setStatus(checked.errors[0], 'bad');
      return;
    }
    clearPresetActive();
    saveTune();
    applyConfig(checked.next);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw() {
    var surf = SURFACE[surface];
    ctx.clearRect(0, 0, 960, 540);

    var sky = ctx.createLinearGradient(0, 0, 0, 540);
    sky.addColorStop(0, '#0d131d');
    sky.addColorStop(1, '#090d13');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 960, 540);

    ctx.fillStyle = surf.road;
    ctx.fillRect(ROAD_LEFT, 0, ROAD_RIGHT - ROAD_LEFT, 540);

    ctx.fillStyle = surf.kerb;
    ctx.fillRect(ROAD_LEFT - 18, 0, 18, 540);
    ctx.fillRect(ROAD_RIGHT, 0, 18, 540);

    if (surf.speck) {
      ctx.fillStyle = surf.speck;
      var seed = Math.floor(state.distance * 6) % 37;
      for (var i = 0; i < 70; i++) {
        var px = ROAD_LEFT + 14 + ((i * 97 + seed * 13) % (ROAD_RIGHT - ROAD_LEFT - 28));
        var py = ((i * 61 + seed * 29 + state.distance * 40) % 560) - 10;
        ctx.fillRect(px, py, 2, 2);
      }
    }

    var offset = (state.distance * 12) % 64;
    ctx.fillStyle = 'rgba(240,245,255,.72)';
    for (var y = -64 + offset; y < 560; y += 64) {
      ctx.fillRect(ROAD_MID - 3, y, 6, 30);
    }

    for (var s = 0; s < state.skids.length; s++) {
      var mark = state.skids[s];
      ctx.fillStyle = 'rgba(10,12,16,' + (mark.life * 0.5).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(mark.x, mark.y, 7, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    var carX = ROAD_MID + state.x;
    ctx.save();
    ctx.translate(carX, CAR_Y);
    ctx.rotate(state.yaw);

    ctx.fillStyle = '#141a23';
    ctx.fillRect(-32, -38, 10, 24);
    ctx.fillRect(22, -38, 10, 24);
    ctx.fillRect(-32, 20, 10, 24);
    ctx.fillRect(22, 20, 10, 24);

    var body = ctx.createLinearGradient(-26, 0, 26, 0);
    body.addColorStop(0, '#ff8a3d');
    body.addColorStop(1, '#d9480f');
    ctx.fillStyle = body;
    roundRect(-26, -50, 52, 100, 12);
    ctx.fill();

    ctx.fillStyle = 'rgba(15,20,28,.9)';
    roundRect(-20, -30, 40, 26, 6);
    ctx.fill();
    roundRect(-20, 14, 40, 22, 6);
    ctx.fill();

    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(-14, -46, 8, 4);
    ctx.fillRect(6, -46, 8, 4);
    ctx.restore();

    if (replaying) {
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#f2c14e';
      ctx.font = 'bold 28px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SLOW-MO REPLAY', 480, 60);
      ctx.textAlign = 'left';
    }
  }

  function update(dt) {
    var surf = SURFACE[surface];
    var grip = surf.grip;
    var accel = 0;

    if (input.accelerate) {
      accel = (config.engine_power / config.mass) * grip;
      if (state.zeroStart === null && state.v < 1) state.zeroStart = performance.now();
    }
    if (input.brake && state.v > 0.1) {
      state.v -= (config.brake_power / config.mass) * BRAKE_K * grip * dt;
    }

    state.v += accel * dt;
    state.v -= DRAG * state.v * state.v * dt;

    if (input.handbrake) {
      state.v -= 3.2 * dt;
    }
    state.v = clamp(state.v, 0, MAXV * (0.72 + 0.28 * grip));

    var steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    var lateralGrip = input.handbrake ? (config.handbrake_grip / Math.max(config.base_grip, 0.1)) : 1;
    lateralGrip = clamp(lateralGrip, 0.15, 1);
    var targetYaw = steer * 0.32 * clamp(0.35 + lateralGrip, 0, 1);
    state.yaw += (targetYaw - state.yaw) * Math.min(1, dt * 8);

    var speedFactor = state.v / 20;
    state.x += (state.yaw * speedFactor * 120 + steer * (input.handbrake ? 1.6 : 0.7) * speedFactor * 55) * dt;
    state.x = clamp(state.x, -(ROAD_MID - ROAD_LEFT) + 34, (ROAD_RIGHT - ROAD_MID) - 34);

    state.distance += state.v * dt;

    state.history.push({ x: state.x, yaw: state.yaw, v: state.v, distance: state.distance });
    if (state.history.length > 240) state.history.shift();

    if ((input.handbrake && state.v > 2) || Math.abs(state.x) > (ROAD_MID - ROAD_LEFT) - 60) {
      state.skids.push({ x: ROAD_MID + state.x, y: CAR_Y + 20, life: 1 });
    }
    for (var i = state.skids.length - 1; i >= 0; i--) {
      state.skids[i].life -= dt * 0.5;
      if (state.skids[i].life <= 0) state.skids.splice(i, 1);
    }
    if (state.skids.length > 70) state.skids.shift();

    if (state.zeroTime === null && state.zeroStart !== null && state.v * 3.6 >= 100) {
      state.zeroTime = (performance.now() - state.zeroStart) / 1000;
      accelEl.textContent = state.zeroTime.toFixed(1);
      chime();
    }

    speedEl.textContent = String(Math.round(state.v * 3.6));

    if (audioOn && audioCtx) {
      var now = audioCtx.currentTime;
      var load = input.accelerate ? 1 : 0.55;
      engineOsc.frequency.setTargetAtTime(48 + state.v * 4.2, now, 0.03);
      engineGain.gain.setTargetAtTime(0.012 + Math.min(state.v / MAXV, 1) * 0.05 * load, now, 0.05);
      var squeal = (input.handbrake && state.v > 3) ? Math.min((state.v - 3) / 20, 1) * 0.05 : 0;
      squealGain.gain.setTargetAtTime(squeal, now, 0.04);
    }
  }

  function snapshotState() {
    return { x: state.x, yaw: state.yaw, v: state.v, distance: state.distance, zeroStart: state.zeroStart, zeroTime: state.zeroTime };
  }

  function restoreState(snap) {
    state.x = snap.x;
    state.yaw = snap.yaw;
    state.v = snap.v;
    state.distance = snap.distance;
    state.zeroStart = snap.zeroStart;
    state.zeroTime = snap.zeroTime;
    speedEl.textContent = String(Math.round(state.v * 3.6));
  }

  function startReplay() {
    if (!state.history.length) {
      setStatus('Drive a little first, then replay.', 'bad');
      return;
    }
    replayFrames = state.history.slice(-90);
    replayIndex = 0;
    replayAccum = 0;
    liveSnapshot = snapshotState();
    replaying = true;
    canvas.setAttribute('data-replaying', '1');
    if (replayBtn) replayBtn.classList.add('active');
    setStatus('Slow-mo replay. Watch what the car did.', 'good');
  }

  function stopReplay() {
    replaying = false;
    if (liveSnapshot) restoreState(liveSnapshot);
    liveSnapshot = null;
    canvas.setAttribute('data-replaying', '0');
    if (replayBtn) replayBtn.classList.remove('active');
  }

  function advanceReplay(dt) {
    replayAccum += dt;
    while (replayAccum >= 0.04 && replayIndex < replayFrames.length - 1) {
      replayAccum -= 0.04;
      replayIndex++;
    }
    var frameState = replayFrames[replayIndex];
    if (frameState) {
      state.x = frameState.x;
      state.yaw = frameState.yaw;
      state.v = frameState.v;
      state.distance = frameState.distance;
      speedEl.textContent = String(Math.round(frameState.v * 3.6));
    }
    if (replayIndex >= replayFrames.length - 1) stopReplay();
  }

  function frame(now) {
    if (!running) return;
    var dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016;
    lastTime = now;
    if (replaying) advanceReplay(dt);
    else update(dt);
    draw();
    rafId = window.requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    lastTime = 0;
    rafId = window.requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    if (audioCtx) {
      if (engineGain) engineGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
      if (squealGain) squealGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
    }
  }

  function setPad(name, on) {
    input[name] = on;
    Array.prototype.forEach.call(pads, function (pad) {
      if (pad.getAttribute('data-drive') === name) pad.classList.toggle('on', on);
    });
  }

  Array.prototype.forEach.call(pads, function (pad) {
    var name = pad.getAttribute('data-drive');
    pad.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      setPad(name, true);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (type) {
      pad.addEventListener(type, function () { setPad(name, false); });
    });
  });

  Array.prototype.forEach.call(presetBtns, function (button) {
    button.addEventListener('click', function () {
      var preset = PRESETS[button.getAttribute('data-preset')];
      if (!preset) return;
      source.value = formatValues(preset);
      saveTune();
      applyConfig(Object.assign({}, preset));
      setStatus(preset.note, 'good');
      Array.prototype.forEach.call(presetBtns, function (other) {
        other.classList.toggle('active', other === button);
      });
    });
  });

  if (soundBtn) {
    soundBtn.addEventListener('click', function () { setSound(!audioOn); });
  }

  if (replayBtn) {
    replayBtn.addEventListener('click', function () {
      if (replaying) stopReplay();
      else startReplay();
    });
  }

  var KEYMAP = {
    KeyW: 'accelerate', ArrowUp: 'accelerate',
    KeyS: 'brake', ArrowDown: 'brake',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    Space: 'handbrake'
  };

  canvas.addEventListener('keydown', function (e) {
    var name = KEYMAP[e.code];
    if (!name) return;
    e.preventDefault();
    setPad(name, true);
  });
  canvas.addEventListener('keyup', function (e) {
    var name = KEYMAP[e.code];
    if (!name) return;
    e.preventDefault();
    setPad(name, false);
  });
  canvas.addEventListener('blur', function () {
    Object.keys(input).forEach(function (key) { setPad(key, false); });
  });
  canvas.addEventListener('pointerdown', function () { canvas.focus(); });

  runBtn.addEventListener('click', runFromSource);

  surfaceEl.addEventListener('change', function () {
    surface = surfaceEl.value in SURFACE ? surfaceEl.value : 'tarmac';
    clearPresetActive();
    applyConfig(config);
  });

  copyBtn.addEventListener('click', function () {
    var text = snippetEl.textContent;
    function done() {
      copyBtn.textContent = 'Copied';
      copyBtn.classList.add('copied');
      setStatus('Copied. Paste it into car.gd in step 3.', 'good');
      setTimeout(function () {
        copyBtn.textContent = 'Copy for car.gd';
        copyBtn.classList.remove('copied');
      }, 2000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        setStatus('Select the code and copy it by hand.', 'bad');
      });
    } else {
      var field = document.createElement('textarea');
      field.value = text;
      field.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(field);
      field.select();
      try { document.execCommand('copy'); done(); }
      catch (error) { setStatus('Select the code and copy it by hand.', 'bad'); }
      document.body.removeChild(field);
    }
  });

  if ('IntersectionObserver' in window) {
    var seen = false;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          seen = true;
          start();
        } else if (seen) {
          stop();
        }
      });
    }, { threshold: 0.1 });
    observer.observe(canvas);
  } else {
    start();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else if (canvas.getBoundingClientRect().top < window.innerHeight) start();
  });

  var restored = false;
  try {
    var savedTune = localStorage.getItem(TUNE_STORE);
    if (savedTune) {
      source.value = savedTune;
      var parsedSaved = parseSource(savedTune);
      var checkedSaved = validate(parsedSaved.values);
      if (!parsedSaved.errors.length && !checkedSaved.errors.length) {
        config = checkedSaved.next;
        restored = true;
      }
    }
  } catch (error) { /* private mode */ }
  applyConfig(config);
  setStatus(restored ? 'Your saved car is ready. Press Run to change it.' : 'Stock car ready. Press Run or start driving.');
})();
