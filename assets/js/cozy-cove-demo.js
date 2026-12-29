(function () {
  'use strict';

  var canvas = document.getElementById('cozyCoveDemo');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var W = 640;
  var H = 360;
  var POOL_SIZE = 180;
  var FIREFLIES_PER_CLICK = 14;

  var state = {
    caught: 0,
    night: false,
    nightMix: 0,
    fireflies: 0,
    inventory: [],
    particles: [],
    calm: false,
    time: 0,
    fishX: 320,
    fishY: 252,
    jump: 0
  };

  function makePool() {
    var i;
    for (i = 0; i < POOL_SIZE; i++) {
      state.particles.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 2,
        kind: 'spark',
        seed: Math.random() * Math.PI * 2
      });
    }
  }

  function freeParticle() {
    var i;
    var best = null;
    for (i = 0; i < state.particles.length; i++) {
      var p = state.particles[i];
      if (p.life <= 0) return p;
      if (!best || p.life < best.life) best = p;
    }
    return best;
  }

  function countFireflies() {
    var total = 0;
    var i;
    for (i = 0; i < state.particles.length; i++) {
      var p = state.particles[i];
      if (p.kind === 'firefly' && p.life > 0) total++;
    }
    return total;
  }

  function setStatus(text) {
    var el = document.getElementById('cozyDemoStatus');
    if (el) el.textContent = text;
  }

  function updateReadout() {
    var el = document.getElementById('cozyInventory');
    if (!el) return;
    if (!state.inventory.length) {
      el.textContent = '0 fish';
      return;
    }
    var counts = {};
    var i;
    for (i = 0; i < state.inventory.length; i++) {
      var name = state.inventory[i];
      counts[name] = (counts[name] || 0) + 1;
    }
    var parts = [];
    for (var key in counts) {
      if (Object.prototype.hasOwnProperty.call(counts, key)) {
        parts.push(key + ' x' + counts[key]);
      }
    }
    el.textContent = state.caught + ' fish: ' + parts.join(', ');
  }

  function burst(x, y) {
    var i;
    for (i = 0; i < 22; i++) {
      var p = freeParticle();
      if (!p) break;
      var angle = (Math.PI * 2 * i) / 22 + Math.random() * 0.3;
      var speed = 30 + Math.random() * 70;
      p.kind = 'spark';
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed * 0.55 - 18;
      p.life = 0.7 + Math.random() * 0.6;
      p.maxLife = p.life;
      p.size = 1.6 + Math.random() * 2.2;
      p.seed = Math.random() * Math.PI * 2;
    }
    for (i = 0; i < 2; i++) {
      var r = freeParticle();
      if (!r) break;
      r.kind = 'ripple';
      r.x = x;
      r.y = y;
      r.vx = 0;
      r.vy = 0;
      r.life = 1.1 + i * 0.35;
      r.maxLife = r.life;
      r.size = 10 + i * 8;
      r.seed = 0;
    }
  }

  function spawnFireflies(amount) {
    var added = 0;
    var i;
    for (i = 0; i < amount; i++) {
      var p = freeParticle();
      if (!p) break;
      p.kind = 'firefly';
      p.x = 70 + Math.random() * (W - 140);
      p.y = 70 + Math.random() * 200;
      p.vx = (Math.random() - 0.5) * 18;
      p.vy = (Math.random() - 0.5) * 10;
      p.life = 14 + Math.random() * 8;
      p.maxLife = p.life;
      p.size = 2 + Math.random() * 1.6;
      p.seed = Math.random() * Math.PI * 2;
      added++;
    }
    state.fireflies = countFireflies();
    return added;
  }

  function addFireflies() {
    var added = spawnFireflies(FIREFLIES_PER_CLICK);
    if (added > 0) {
      setStatus('Fireflies drift over the pond. ' + state.fireflies + ' glowing.');
    } else {
      setStatus('The pond is full of sparkles for now.');
    }
    draw();
    return added;
  }

  function pickFishName() {
    var roll = Math.random();
    if (roll < 0.45) return 'Minnow';
    if (roll < 0.7) return 'Perch';
    if (roll < 0.9) return 'Bass';
    return 'Golden Carp';
  }

  function catchFish(x, y) {
    var name = pickFishName();
    state.caught++;
    state.inventory.push(name);
    var px = typeof x === 'number' ? Math.max(20, Math.min(W - 20, x)) : state.fishX;
    var py = typeof y === 'number' ? Math.max(20, Math.min(H - 20, y)) : state.fishY;
    burst(px, py);
    state.jump = 0.9;
    updateReadout();
    setStatus('You caught a ' + name + '! The pond sparkles.');
    draw();
    return name;
  }

  function toggleNight() {
    state.night = !state.night;
    var btn = document.getElementById('cozyNightBtn');
    if (btn) btn.setAttribute('aria-pressed', state.night ? 'true' : 'false');
    if (state.calm) {
      state.nightMix = state.night ? 1 : 0;
      draw();
    }
    setStatus(state.night ? 'Night falls over the cove. Fireflies glow brighter.' : 'The sun comes back over the pond.');
    return state.night;
  }

  function update(delta) {
    var i;
    state.time += delta;

    var target = state.night ? 1 : 0;
    var step = delta * 1.4;
    if (state.nightMix < target) {
      state.nightMix = Math.min(target, state.nightMix + step);
    } else if (state.nightMix > target) {
      state.nightMix = Math.max(target, state.nightMix - step);
    }

    if (state.jump > 0) state.jump = Math.max(0, state.jump - delta);

    state.fishX = W * 0.5 + Math.sin(state.time * 0.55) * 120;
    state.fishY = 252 + Math.sin(state.time * 0.9) * 8;

    for (i = 0; i < state.particles.length; i++) {
      var p = state.particles[i];
      if (p.life <= 0) continue;
      p.life -= delta;

      if (p.kind === 'firefly') {
        p.vx += Math.cos(state.time * 0.8 + p.seed) * 9 * delta;
        p.vy += Math.sin(state.time * 0.6 + p.seed) * 6 * delta;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx * delta;
        p.y += p.vy * delta;
        if (p.x < 44) { p.x = 44; p.vx = Math.abs(p.vx); }
        if (p.x > W - 44) { p.x = W - 44; p.vx = -Math.abs(p.vx); }
        if (p.y < 54) { p.y = 54; p.vy = Math.abs(p.vy); }
        if (p.y > 268) { p.y = 268; p.vy = -Math.abs(p.vy); }
      } else if (p.kind === 'spark') {
        p.vy += 55 * delta;
        p.x += p.vx * delta;
        p.y += p.vy * delta;
      }
    }
    state.fireflies = countFireflies();
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mix(day, night, t) {
    return [
      Math.round(lerp(day[0], night[0], t)),
      Math.round(lerp(day[1], night[1], t)),
      Math.round(lerp(day[2], night[2], t))
    ];
  }

  function rgb(c) {
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }

  function drawPad(x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw() {
    var n = state.nightMix;
    var t = state.time;
    var i;

    var skyTop = mix([176, 226, 240], [16, 27, 54], n);
    var skyBottom = mix([253, 240, 213], [30, 47, 86], n);
    var skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, rgb(skyTop));
    skyGrad.addColorStop(1, rgb(skyBottom));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    if (n > 0.02) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.7 * n).toFixed(3) + ')';
      for (i = 0; i < 24; i++) {
        var sx = (i * 97 + 40) % W;
        var sy = (i * 53 + 18) % 150;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.2 + (i % 3) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    var orbColour = mix([255, 216, 132], [226, 233, 248], n);
    ctx.fillStyle = rgb(orbColour);
    ctx.beginPath();
    ctx.arc(520, 62, lerp(26, 19, n), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgb(mix([150, 198, 168], [34, 62, 82], n));
    ctx.beginPath();
    ctx.ellipse(140, 208, 220, 78, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(520, 214, 240, 84, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgb(mix([96, 149, 106], [22, 44, 54], n));
    ctx.fillRect(0, 206, W, H - 206);

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(320, 268, 282, 86, 0, 0, Math.PI * 2);
    ctx.clip();

    var waterGrad = ctx.createLinearGradient(0, 182, 0, 354);
    waterGrad.addColorStop(0, rgb(mix([128, 202, 214], [36, 78, 118], n)));
    waterGrad.addColorStop(1, rgb(mix([74, 152, 186], [22, 52, 92], n)));
    ctx.fillStyle = waterGrad;
    ctx.fillRect(30, 170, 580, 190);

    ctx.strokeStyle = 'rgba(255,255,255,' + (0.16 - 0.06 * n).toFixed(3) + ')';
    ctx.lineWidth = 2;
    for (i = 0; i < 4; i++) {
      var ry = 224 + i * 26;
      var wob = Math.sin(t * 0.9 + i) * 10;
      ctx.beginPath();
      ctx.ellipse(320 + wob, ry, 190 - i * 22, 12 - i * 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    var jumpLift = 0;
    if (state.jump > 0) {
      var jt = 1 - state.jump / 0.9;
      jumpLift = Math.sin(jt * Math.PI) * 34;
    }
    var fx = state.fishX;
    var fy = state.fishY - jumpLift;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(Math.sin(t * 1.8) * 0.12);
    ctx.fillStyle = 'rgba(18,44,72,' + (0.34 - 0.08 * n).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-38, -10);
    ctx.lineTo(-38, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    for (i = 0; i < state.particles.length; i++) {
      var rp = state.particles[i];
      if (rp.kind !== 'ripple' || rp.life <= 0) continue;
      var prog = 1 - rp.life / rp.maxLife;
      var radius = rp.size + prog * 46;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * (1 - prog)).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, radius, radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    ctx.fillStyle = rgb(mix([92, 160, 104], [28, 64, 62], n));
    drawPad(172, 288, 26, 10);
    drawPad(462, 300, 30, 11);
    drawPad(520, 248, 20, 8);
    ctx.fillStyle = rgb(mix([255, 214, 224], [196, 172, 220], n));
    ctx.beginPath();
    ctx.arc(170, 285, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(520, 245, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rgb(mix([62, 118, 82], [18, 42, 46], n));
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    var reedXs = [36, 48, 60, 580, 594, 608];
    for (i = 0; i < reedXs.length; i++) {
      var hgt = 38 + (i % 3) * 14;
      var sway = Math.sin(t * 1.1 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(reedXs[i], 300);
      ctx.quadraticCurveTo(reedXs[i] + sway, 300 - hgt * 0.6, reedXs[i] + sway * 1.4, 300 - hgt);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';

    for (i = 0; i < state.particles.length; i++) {
      var sp = state.particles[i];
      if (sp.kind !== 'spark' || sp.life <= 0) continue;
      var lifeA = Math.max(0, sp.life / sp.maxLife);
      var spark = mix([255, 224, 150], [255, 242, 190], n);
      ctx.fillStyle = 'rgba(' + spark[0] + ',' + spark[1] + ',' + spark[2] + ',' + (lifeA * 0.9).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    for (i = 0; i < state.particles.length; i++) {
      var ff = state.particles[i];
      if (ff.kind !== 'firefly' || ff.life <= 0) continue;
      var fade = Math.min(1, ff.life / 1.5);
      var pulse = 0.55 + 0.45 * Math.sin(t * 2.6 + ff.seed);
      var glow = (0.35 + 0.65 * n) * pulse * fade;
      var grd = ctx.createRadialGradient(ff.x, ff.y, 0, ff.x, ff.y, ff.size * 5);
      grd.addColorStop(0, 'rgba(255,246,176,' + Math.min(1, glow + 0.25).toFixed(3) + ')');
      grd.addColorStop(1, 'rgba(255,246,176,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, ff.size * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,200,' + Math.min(1, glow + 0.2).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, ff.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var targetW = Math.round(W * dpr);
    var targetH = Math.round(H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  var lastNow = 0;
  var rafId = 0;
  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function frame(now) {
    if (state.calm) return;
    if (!lastNow) lastNow = now;
    var delta = (now - lastNow) / 1000;
    if (delta < 0) delta = 0;
    if (delta > 0.05) delta = 0.05;
    lastNow = now;
    update(delta);
    draw();
    rafId = window.requestAnimationFrame(frame);
  }

  function applyMotion() {
    state.calm = !!(motionQuery && motionQuery.matches);
    if (state.calm) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastNow = 0;
      state.nightMix = state.night ? 1 : 0;
      draw();
    } else if (!rafId) {
      lastNow = 0;
      rafId = window.requestAnimationFrame(frame);
    }
  }

  var catchBtn = document.getElementById('cozyCatchBtn');
  if (catchBtn) catchBtn.addEventListener('click', function () { catchFish(); });

  var firefliesBtn = document.getElementById('cozyFirefliesBtn');
  if (firefliesBtn) firefliesBtn.addEventListener('click', function () { addFireflies(); });

  var nightBtn = document.getElementById('cozyNightBtn');
  if (nightBtn) nightBtn.addEventListener('click', function () { toggleNight(); });

  canvas.addEventListener('click', function (ev) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var x = ((ev.clientX - rect.left) / rect.width) * W;
    var y = ((ev.clientY - rect.top) / rect.height) * H;
    catchFish(x, y);
  });

  window.addEventListener('resize', resize);

  if (motionQuery) {
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', applyMotion);
    else if (motionQuery.addListener) motionQuery.addListener(applyMotion);
  }

  makePool();
  spawnFireflies(6);
  updateReadout();
  resize();
  applyMotion();

  window.JVDS_CozyDemo = {
    state: state,
    catchFish: catchFish,
    toggleNight: toggleNight,
    addFireflies: addFireflies
  };
})();
