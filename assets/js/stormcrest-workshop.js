/* Stormcrest Royale workshop: progress tracking, copy buttons, four live labs and Echo's debug quiz. */
(function () {
  'use strict';

  var STORAGE_KEY = 'jvds-stormcrest-royale-v1';

  function byId(id) { return document.getElementById(id); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function pct(v) { return Math.round(v * 100); }

  function loadState() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveState(state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage may be off */ }
  }

  /* ---------- Progress tracking, quizzes and explain-back ---------- */
  function initProgress() {
    var state = loadState();
    if (!Array.isArray(state.steps)) state.steps = [];
    if (!Array.isArray(state.debug)) state.debug = [];
    if (!state.quizzes || typeof state.quizzes !== 'object') state.quizzes = {};
    if (!state.explain || typeof state.explain !== 'object') state.explain = {};
    var checks = Array.prototype.slice.call(document.querySelectorAll('input[data-step-check]'));
    var total = Number(document.body && document.body.getAttribute('data-workshop-total')) || 5;
  if (document.body && document.body.getAttribute('data-workshop-archived') === 'true' && !document.getElementById('brArchivedNote')) {
    var note = document.createElement('div');
    note.id = 'brArchivedNote';
    note.className = 'br-archived-note';
    note.style.cssText = 'max-width:900px;margin:16px auto 0;padding:12px 16px;border-radius:12px;background:#faf1e0;border:1px solid #c98a2e;color:#3d3224;font-size:.9rem;line-height:1.5';
    note.innerHTML = '<strong>Archived stage:</strong> the Stormcrest Royale workshop now ends at Stage 5. The full game lives in its own standalone project. <a href="stormcrest-royale-workshop.html#continue">See the full game handoff</a>.';
    var main = document.querySelector('main');
    if (main) main.insertBefore(note, main.firstChild);
  }

    function quizSolved(n) {
      var cp = document.querySelector('.br-checkpoint[data-checkpoint="' + n + '"]');
      if (!cp) return true;
      return state.quizzes[String(n)] === cp.getAttribute('data-answer');
    }

    function refreshCheckpoints() {
      document.querySelectorAll('.br-checkpoint').forEach(function (cp) {
        var n = Number(cp.getAttribute('data-checkpoint'));
        var solved = quizSolved(n);
        cp.classList.toggle('is-solved', solved);
        var fb = cp.querySelector('.br-quiz-fb');
        if (fb) {
          if (solved) {
            fb.textContent = 'Checkpoint passed. You can tick Stage done below.';
            fb.className = 'br-quiz-fb ok';
          } else if (state.quizzes[String(n)]) {
            fb.textContent = 'Not quite. Read the stage again and try a different answer.';
            fb.className = 'br-quiz-fb bad';
          } else {
            fb.textContent = 'Answer this checkpoint to unlock the Stage done tick.';
            fb.className = 'br-quiz-fb';
          }
        }
        cp.querySelectorAll('.br-quiz-opt input[type="radio"]').forEach(function (radio) {
          radio.checked = state.quizzes[String(n)] === radio.value;
        });
        var cb = document.querySelector('input[data-step-check="' + n + '"]');
        if (cb) {
          cb.disabled = !solved;
          cb.title = solved ? '' : 'Pass the checkpoint quiz first';
        }
      });
    }

    function validSteps() {
      var seen = {};
      return (state.steps || []).map(Number).filter(function (n) {
        if (!isFinite(n) || n < 1 || n > total || seen[n]) return false;
        seen[n] = true;
        return true;
      });
    }

    function apply() {
      var doneSteps = validSteps();
      var done = doneSteps.length;
      checks.forEach(function (cb) {
        var n = Number(cb.getAttribute('data-step-check'));
        var isDone = doneSteps.indexOf(n) !== -1;
        cb.checked = isDone;
        var card = byId('step-' + n);
        if (card) card.classList.toggle('is-done', isDone);
      });
      for (var sn = 1; sn <= total; sn++) {
        var stageDone = doneSteps.indexOf(sn) !== -1;
        document.querySelectorAll('[data-stage-link="' + sn + '"]').forEach(function (link) {
          link.classList.toggle('is-done', stageDone);
        });
        var chip = document.querySelector('.br-jump a[href="#step-' + sn + '"]');
        if (chip) chip.classList.toggle('is-done', stageDone);
      }
      var pctDone = Math.round((done / total) * 100);
      document.querySelectorAll('#brProgressFill, [data-progress-fill]').forEach(function (fill) {
        fill.style.width = pctDone + '%';
      });
      document.querySelectorAll('#brProgressCount, [data-progress-count]').forEach(function (count) {
        count.textContent = done + ' / ' + total + ' stages done';
      });
      document.querySelectorAll('.br-progress-track').forEach(function (track) {
        track.setAttribute('aria-valuenow', String(done));
      });
      var banner = byId('finishBanner');
      if (banner) banner.classList.toggle('show', done === total);
    }

    function setStep(n, on) {
      n = Number(n);
      if (on && !quizSolved(n)) {
        refreshCheckpoints();
        return;
      }
      var idx = state.steps.indexOf(n);
      if (on && idx === -1) state.steps.push(n);
      if (!on && idx !== -1) state.steps.splice(idx, 1);
      saveState(state);
      apply();
    }

    checks.forEach(function (cb) {
      cb.addEventListener('change', function () {
        setStep(cb.getAttribute('data-step-check'), cb.checked);
      });
    });

    document.querySelectorAll('.br-checkpoint').forEach(function (cp) {
      var n = Number(cp.getAttribute('data-checkpoint'));
      var answer = cp.getAttribute('data-answer');
      cp.querySelectorAll('.br-quiz-opt input[type="radio"]').forEach(function (radio) {
        radio.addEventListener('change', function () {
          if (!radio.checked) return;
          if (radio.value === answer) {
            state.quizzes[String(n)] = radio.value;
            saveState(state);
          } else if (state.quizzes[String(n)] !== answer) {
            state.quizzes[String(n)] = radio.value;
            saveState(state);
          }
          refreshCheckpoints();
        });
      });
    });

    document.querySelectorAll('textarea[data-explain]').forEach(function (ta) {
      var n = ta.getAttribute('data-explain');
      if (typeof state.explain[n] === 'string') ta.value = state.explain[n];
      ta.addEventListener('input', function () {
        state.explain[n] = ta.value;
        saveState(state);
      });
    });

    var reset = byId('brProgressReset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.steps = [];
        state.debug = [];
        state.quizzes = {};
        state.explain = {};
        saveState(state);
        document.querySelectorAll('textarea[data-explain]').forEach(function (ta) { ta.value = ''; });
        refreshCheckpoints();
        apply();
        document.querySelectorAll('.dbg-card').forEach(function (card) {
          card.classList.remove('is-solved');
          var sel = card.querySelector('.dbg-blank');
          if (sel) { sel.selectedIndex = 0; sel.disabled = false; }
          var fb = card.querySelector('.dbg-feedback');
          if (fb) { fb.textContent = ''; fb.className = 'dbg-feedback'; }
        });
      });
    }

    window.toggleStep = function (n) { setStep(n, state.steps.indexOf(Number(n)) === -1); };
    window.completeStep = function (n) { setStep(n, true); };
    refreshCheckpoints();
    apply();

    document.querySelectorAll('.dbg-card').forEach(function (card) {
      var id = card.getAttribute('data-dbg');
      if (id && state.debug.indexOf(id) !== -1) {
        card.classList.add('is-solved');
        var sel = card.querySelector('.dbg-blank');
        if (sel) sel.value = sel.getAttribute('data-answer');
        var fb = card.querySelector('.dbg-feedback');
        if (fb) { fb.textContent = 'Solved earlier. Nice debugging.'; fb.className = 'dbg-feedback ok'; }
      }
    });
  }

  /* ---------- Copy buttons ---------- */
  function initCopyButtons() {
    document.querySelectorAll('.br-code-wrap').forEach(function (wrap) {
      var code = wrap.querySelector('code');
      if (!code) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'br-copy';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', 'Copy this code block');
      btn.addEventListener('click', function () {
        var text = code.textContent;
        function done() {
          btn.textContent = 'Copied';
          setTimeout(function () { btn.textContent = 'Copy'; }, 1400);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
        } else {
          fallbackCopy(text, done);
        }
      });
      wrap.appendChild(btn);
    });
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
    done();
  }

    /* ---------- Lab 1: Weapon Tuning ---------- */
  function initWeaponLab() {
    var canvas = byId('wpn-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var els = {
      damage: byId('wpn-damage'), fire: byId('wpn-fire'), mag: byId('wpn-mag'), recoil: byId('wpn-recoil'),
      range: byId('wpn-range'), falloff: byId('wpn-falloff'), reload: byId('wpn-reload'), distance: byId('wpn-distance'),
      damageVal: byId('wpn-damage-val'), fireVal: byId('wpn-fire-val'), magVal: byId('wpn-mag-val'), recoilVal: byId('wpn-recoil-val'),
      rangeVal: byId('wpn-range-val'), falloffVal: byId('wpn-falloff-val'), reloadVal: byId('wpn-reload-val'), distanceVal: byId('wpn-distance-val'),
      fireBtn: byId('wpn-fire-btn'), resetBtn: byId('wpn-reset-btn'),
      dps: byId('wpn-dps'), ttk: byId('wpn-ttk'), magtime: byId('wpn-magtime'), live: byId('wpn-live'),
      effective: byId('wpn-effective'), reloadStat: byId('wpn-reload-stat')
    };
    if (!els.damage) return;
    var sim = { firing: false, cooldown: 0, ammo: 30, shots: 0, dummyHp: 100, deadTimer: 0, heat: 0, flash: 0, reload: 0, tracers: [], last: 0 };

    function cfg() {
      return {
        damage: Number(els.damage.value), fire: Number(els.fire.value),
        mag: Math.round(Number(els.mag.value)), recoil: Number(els.recoil.value),
        range: Number(els.range ? els.range.value : 65), falloff: Number(els.falloff ? els.falloff.value : 50),
        reload: Number(els.reload ? els.reload.value : 1.3), distance: Number(els.distance ? els.distance.value : 25)
      };
    }
    function falloffFactor(c) {
      var minMult = Math.max(0, 1 - c.falloff / 100);
      return clamp(1 - (c.distance / Math.max(c.range, 1)) * (c.falloff / 100), minMult, 1);
    }
    function effectiveDamage(c) { return c.damage * falloffFactor(c); }
    function updateStats() {
      var c = cfg();
      var dps = c.damage * c.fire;
      var eff = effectiveDamage(c);
      var ttk = (eff * c.fire) > 0 ? 100 / (eff * c.fire) : Infinity;
      var magTime = c.fire > 0 ? c.mag / c.fire : Infinity;
      els.damageVal.textContent = String(c.damage);
      els.fireVal.textContent = c.fire.toFixed(1) + '/s';
      els.magVal.textContent = String(c.mag);
      els.recoilVal.textContent = c.recoil.toFixed(1) + '%';
      if (els.rangeVal) els.rangeVal.textContent = c.range + ' m';
      if (els.falloffVal) els.falloffVal.textContent = c.falloff + '%';
      if (els.reloadVal) els.reloadVal.textContent = c.reload.toFixed(1) + ' s';
      if (els.distanceVal) els.distanceVal.textContent = c.distance + ' m';
      if (els.dps) els.dps.textContent = dps.toFixed(0);
      if (els.ttk) els.ttk.textContent = isFinite(ttk) ? ttk.toFixed(2) + ' s' : 'never';
      if (els.magtime) els.magtime.textContent = isFinite(magTime) ? magTime.toFixed(2) + ' s' : 'never';
      if (els.effective) els.effective.textContent = eff.toFixed(1);
      if (els.reloadStat) els.reloadStat.textContent = c.reload.toFixed(1) + ' s';
    }
    function resetSim() {
      var c = cfg();
      sim.firing = false; sim.cooldown = 0; sim.ammo = c.mag; sim.shots = 0; sim.dummyHp = 100;
      sim.deadTimer = 0; sim.heat = 0; sim.flash = 0; sim.reload = 0; sim.tracers = [];
      if (els.fireBtn) els.fireBtn.classList.remove('is-active');
      updateStats();
    }
    function fireShot(c) {
      if (sim.reload > 0) return;
      if (sim.ammo <= 0) { sim.reload = c.reload; return; }
      sim.ammo--;
      sim.shots++;
      if (sim.deadTimer <= 0) {
        sim.dummyHp -= effectiveDamage(c);
        if (sim.dummyHp <= 0) { sim.dummyHp = 0; sim.deadTimer = 0.85; }
      }
      sim.heat = Math.min(1.6, sim.heat + (c.recoil / 100) * 0.34 + 0.02);
      sim.flash = 0.06;
      var spread = 4 + sim.heat * 46;
      sim.tracers.push({ life: 0.08, ox: (Math.random() * 2 - 1) * spread, oy: (Math.random() * 2 - 1) * spread });
    }
    [els.damage, els.fire, els.mag, els.recoil, els.range, els.falloff, els.reload, els.distance].forEach(function (el) {
      if (el) el.addEventListener('input', function () { resetSim(); });
    });
    if (els.fireBtn) {
      els.fireBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); sim.firing = true; els.fireBtn.classList.add('is-active'); });
      var stop = function () { sim.firing = false; if (els.fireBtn) els.fireBtn.classList.remove('is-active'); };
      els.fireBtn.addEventListener('pointerup', stop);
      els.fireBtn.addEventListener('pointercancel', stop);
      els.fireBtn.addEventListener('pointerleave', stop);
    }
    canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); sim.firing = true; });
    window.addEventListener('pointerup', function () { sim.firing = false; if (els.fireBtn) els.fireBtn.classList.remove('is-active'); });
    if (els.resetBtn) els.resetBtn.addEventListener('click', resetSim);

    function update(dt) {
      var c = cfg();
      if (sim.firing) {
        sim.cooldown -= dt;
        var guard = 0;
        while (sim.cooldown <= 0 && sim.reload <= 0 && guard < 4) {
          if (sim.ammo <= 0) { sim.reload = c.reload; break; }
          fireShot(c);
          sim.cooldown += 1 / Math.max(c.fire, 0.1);
          guard++;
        }
      } else {
        sim.cooldown = Math.max(0, sim.cooldown - dt);
      }
      if (sim.reload > 0) {
        sim.reload -= dt;
        if (sim.reload <= 0) { sim.reload = 0; sim.ammo = c.mag; }
      }
      if (sim.deadTimer > 0) {
        sim.deadTimer -= dt;
        if (sim.deadTimer <= 0) sim.dummyHp = 100;
      }
      sim.heat = Math.max(0, sim.heat - dt * (1.1 - Math.min(0.9, c.recoil * 0.07)));
      sim.flash = Math.max(0, sim.flash - dt);
      for (var i = sim.tracers.length - 1; i >= 0; i--) {
        sim.tracers[i].life -= dt;
        if (sim.tracers[i].life <= 0) sim.tracers.splice(i, 1);
      }
      if (els.live) {
        els.live.textContent = 'Shots fired: ' + sim.shots + ' | Ammo: ' + (sim.reload > 0 ? 'reloading ' + Math.max(0, sim.reload).toFixed(1) + 's' : sim.ammo) + ' | Dummy HP: ' + Math.max(0, Math.round(sim.dummyHp));
      }
    }

    function draw() {
      var w = canvas.width, h = canvas.height;
      var c = cfg();
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#15234a'); bg.addColorStop(0.6, '#1b3a5e'); bg.addColorStop(1, '#122033');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(10,16,30,0.55)'; ctx.fillRect(0, h * 0.62, w, h * 0.38);
      ctx.strokeStyle = 'rgba(103,217,208,0.25)'; ctx.lineWidth = 2;
      for (var i = 1; i <= 5; i++) {
        var x = 90 + i * 90;
        ctx.beginPath(); ctx.moveTo(x, h * 0.62); ctx.lineTo(x - 40, h); ctx.stroke();
      }
      ctx.fillStyle = '#b3bfdc'; ctx.font = '12px Segoe UI, sans-serif';
      ctx.fillText('0 m', 118, h * 0.58); ctx.fillText(c.range + ' m max', 490, h * 0.58);
      var tx = 510, ty = 156;
      ctx.fillStyle = 'rgba(255,215,104,0.18)'; ctx.fillRect(tx - 2, 20, 4, ty + 40);
      ctx.save();
      if (sim.deadTimer > 0) { ctx.translate(tx, ty); ctx.rotate(-0.35); ctx.translate(-tx, -ty); ctx.globalAlpha = 0.45; }
      ctx.fillStyle = '#3a2a1e'; ctx.fillRect(tx - 5, ty, 10, 100);
      ctx.fillStyle = '#e8eefc'; ctx.beginPath(); ctx.arc(tx, ty, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e35d5d'; ctx.beginPath(); ctx.arc(tx, ty, 31, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eef2ff'; ctx.beginPath(); ctx.arc(tx, ty, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e35d5d'; ctx.beginPath(); ctx.arc(tx, ty, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(5,8,16,0.7)'; ctx.fillRect(tx - 48, ty - 62, 96, 10);
      ctx.fillStyle = sim.dummyHp > 35 ? '#6fe39a' : '#ff7d9c'; ctx.fillRect(tx - 48, ty - 62, 96 * (sim.dummyHp / 100), 10);
      sim.tracers.forEach(function (t) {
        ctx.strokeStyle = 'rgba(255,225,120,' + clamp(t.life / 0.08, 0, 1) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(70, h - 52); ctx.lineTo(tx + t.ox, ty + t.oy); ctx.stroke();
      });
      ctx.fillStyle = '#1b2545'; ctx.fillRect(40, h - 66, 110, 24);
      ctx.fillStyle = '#ffd768'; ctx.fillRect(145, h - 60, 36, 12);
      if (sim.flash > 0) {
        ctx.fillStyle = 'rgba(255,230,120,0.9)';
        ctx.beginPath(); ctx.arc(186, h - 54, 12 + Math.random() * 5, 0, Math.PI * 2); ctx.fill();
      }
      var cx = 190, cy = 150 - sim.heat * 44;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy); ctx.lineTo(cx - 4, cy); ctx.moveTo(cx + 4, cy); ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy - 4); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy + 12);
      ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(238,242,255,0.9)'; ctx.font = '700 13px Segoe UI, sans-serif';
      ctx.fillText(sim.reload > 0 ? 'RELOADING...' : (sim.firing ? 'FIRING' : 'HOLD TO FIRE'), 30, 30);
      ctx.font = '12px Segoe UI, sans-serif'; ctx.fillStyle = '#b3bfdc';
      ctx.fillText('Damage ' + c.damage + ' | ' + c.fire.toFixed(1) + '/s | mag ' + c.mag + ' | range ' + c.range + ' m | target ' + c.distance + ' m', 30, 50);
      ctx.fillText('Falloff ' + falloffFactor(c).toFixed(2) + 'x at target -> ' + effectiveDamage(c).toFixed(1) + ' dmg | reload ' + c.reload.toFixed(1) + ' s', 30, 68);
    }

    function loop(ts) {
      if (!sim.last) sim.last = ts;
      var dt = Math.min(0.05, (ts - sim.last) / 1000);
      sim.last = ts;
      update(dt);
      draw();
      requestAnimationFrame(loop);
    }
    resetSim();
    requestAnimationFrame(loop);
  }

  /* ---------- Lab 2: AI Behaviour ---------- */
  function initAiLab() {
    var canvas = byId('ai-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var personas = {
      aggressive: { name: 'Aggressive', color: '#ff6b5e', accuracy: 0.34, view: 58, engage: 44, preferred: 12, speed: 5.3, loot: 16, healAt: 0.32, desc: 'Pushes fights, closes distance and rarely backs off. Accuracy 34%, views 58 m.' },
      defensive: { name: 'Defensive', color: '#4fa8ef', accuracy: 0.42, view: 54, engage: 34, preferred: 24, speed: 4.5, loot: 15, healAt: 0.62, desc: 'Keeps its distance, strafes at range and heals early. Accuracy 42%, views 54 m.' },
      explorer: { name: 'Explorer', color: '#58cf78', accuracy: 0.30, view: 56, engage: 30, preferred: 17, speed: 5.7, loot: 26, healAt: 0.40, desc: 'Roams widely, checks loot within 26 m and fights when someone gets close. Accuracy 30%.' },
      scavenger: { name: 'Scavenger', color: '#b879f2', accuracy: 0.29, view: 50, engage: 27, preferred: 14, speed: 5.0, loot: 38, healAt: 0.48, desc: 'Hunts loot first (38 m search) and only fights at short range. Accuracy 29%.' }
    };
    var S = 5;
    var CX = 330, CY = 160, PLAYER_X = 480, PLAYER_Y = 160;
    var blocks = [
      { x: 270, y: 82, w: 42, h: 58 },
      { x: 288, y: 212, w: 54, h: 40 },
      { x: 386, y: 112, w: 30, h: 58 }
    ];
    var state = {};
    var personaKey = 'aggressive';
    var lootSpots = [{ x: 220, y: 72 }, { x: 390, y: 245 }, { x: 150, y: 250 }];
    var els = {
      desc: byId('ai-desc'), state: byId('ai-state'), dist: byId('ai-dist'), shots: byId('ai-shots'),
      loot: byId('ai-loot'), hp: byId('ai-hp'), php: byId('ai-php')
    };

    function pointInBlock(x, y, pad) {
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad) return true;
      }
      return false;
    }
    function segmentBlocked(x1, y1, x2, y2) {
      for (var s = 1; s < 24; s++) {
        var t = s / 24;
        if (pointInBlock(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 0)) return true;
      }
      return false;
    }
    function moveWithBlocks(x, y, dx, dy) {
      var nx = clamp(x + dx, 26, 614), ny = clamp(y + dy, 26, 294);
      if (!pointInBlock(nx, ny, 10)) return { x: nx, y: ny };
      if (!pointInBlock(nx, y, 10)) return { x: nx, y: y };
      if (!pointInBlock(x, ny, 10)) return { x: x, y: ny };
      return { x: x, y: y };
    }
    function findCover(ax, ay) {
      var best = null, bestScore = -Infinity;
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        var bcx = b.x + b.w * 0.5, bcy = b.y + b.h * 0.5;
        var vx = bcx - PLAYER_X, vy = bcy - PLAYER_Y;
        var len = Math.hypot(vx, vy) || 1;
        var candX = clamp(bcx + (vx / len) * 38, 26, 614), candY = clamp(bcy + (vy / len) * 38, 26, 294);
        if (pointInBlock(candX, candY, 12)) continue;
        if (!segmentBlocked(PLAYER_X, PLAYER_Y, candX, candY)) continue;
        var score = -Math.hypot(candX - ax, candY - ay);
        if (score > bestScore) { bestScore = score; best = { x: candX, y: candY }; }
      }
      return best;
    }

    function reset() {
      var p = personas[personaKey];
      state = {
        ai: { x: 190, y: 160, hp: 100, ammo: 30, medkits: 1, reload: 0, fireCd: 0, strafeDir: 1, strafeTimer: 0, healTimer: 0 },
        playerHp: 100, playerReset: 0, shots: 0, lootCount: 0, state: 'explore',
        target: { x: 220, y: 72 }, strafeTimer: 0, tracers: [], flash: 0, msg: p.name + ' ranger', time: 0,
        lootTaken: [false, false, false], lootTimer: [0, 0, 0], last: 0,
        cover: null, coverTimer: 0, coverCooldown: 0
      };
      if (els.desc) els.desc.textContent = p.desc;
      document.querySelectorAll('.ai-persona').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-persona') === personaKey);
      });
    }

    document.querySelectorAll('.ai-persona').forEach(function (btn) {
      btn.addEventListener('click', function () {
        personaKey = btn.getAttribute('data-persona') || 'aggressive';
        reset();
      });
    });
    var resetBtn = byId('ai-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', reset);

    function pickLoot(p) {
      var best = null, bestD = p.loot * S + 1;
      for (var i = 0; i < lootSpots.length; i++) {
        if (state.lootTaken[i]) continue;
        var d = Math.hypot(lootSpots[i].x - state.ai.x, lootSpots[i].y - state.ai.y);
        if (d < bestD) { bestD = d; best = { i: i, x: lootSpots[i].x, y: lootSpots[i].y }; }
      }
      return best;
    }

    function update(dt) {
      var p = personas[personaKey];
      var st = state;
      st.time += dt;
      var cycle = st.time % 30;
      var safeR = cycle < 18 ? 195 : 195 - ((cycle - 18) / 12) * 75;
      var cx = CX, cy = CY;
      var dPlayer = Math.hypot(PLAYER_X - st.ai.x, PLAYER_Y - st.ai.y);
      var distFromCenter = Math.hypot(st.ai.x - cx, st.ai.y - cy);
      for (var li = 0; li < 3; li++) {
        if (st.lootTaken[li]) {
          st.lootTimer[li] -= dt;
          if (st.lootTimer[li] <= 0) st.lootTaken[li] = false;
        }
      }
      if (st.playerReset > 0) {
        st.playerReset -= dt;
        if (st.playerReset <= 0) { st.playerHp = 100; }
      }
      if (st.ai.reload > 0) {
        st.ai.reload -= dt;
        if (st.ai.reload <= 0) st.ai.ammo = 30;
      }
      if (st.ai.fireCd > 0) st.ai.fireCd -= dt;
      st.coverCooldown = Math.max(0, st.coverCooldown - dt);
      st.flash = Math.max(0, st.flash - dt);
      for (var t = st.tracers.length - 1; t >= 0; t--) {
        st.tracers[t].life -= dt;
        if (st.tracers[t].life <= 0) st.tracers.splice(t, 1);
      }
      var moveX = 0, moveY = 0;
      var speed = p.speed * S;
      var losClear = !segmentBlocked(st.ai.x, st.ai.y, PLAYER_X, PLAYER_Y);
      if (distFromCenter > safeR - 8) {
        st.state = 'storm';
        var toC = Math.hypot(cx - st.ai.x, cy - st.ai.y) || 1;
        moveX = (cx - st.ai.x) / toC; moveY = (cy - st.ai.y) / toC;
        st.msg = 'Running from the storm';
      } else {
        var loot = (personaKey === 'scavenger' || personaKey === 'explorer') ? pickLoot(p) : null;
        if (st.playerHp > 0 && dPlayer <= p.engage * S && st.state !== 'retreat' && st.state !== 'cover') {
          if (st.ai.hp / 100 <= p.healAt && st.ai.medkits > 0 && dPlayer > 8 * S) {
            st.state = 'retreat';
            st.healTimer = 2.4;
            st.msg = 'Retreat and heal';
          } else {
            st.state = 'combat';
            st.msg = 'Fighting: ' + p.name.toLowerCase();
          }
        }
        if (st.state === 'retreat') {
          st.healTimer -= dt;
          var awayX = st.ai.x - PLAYER_X, awayY = st.ai.y - PLAYER_Y;
          var awayLen = Math.hypot(awayX, awayY) || 1;
          moveX = awayX / awayLen; moveY = awayY / awayLen;
          speed *= 1.05;
          if (st.healTimer <= 0) {
            st.ai.medkits--;
            st.ai.hp = Math.min(100, st.ai.hp + 50);
            st.state = 'explore';
          }
        } else if (st.state === 'cover') {
          st.coverTimer -= dt;
          var cov = st.cover;
          if (cov) {
            var cvx = cov.x - st.ai.x, cvy = cov.y - st.ai.y;
            var cvl = Math.hypot(cvx, cvy) || 1;
            moveX = cvx / cvl; moveY = cvy / cvl;
            if (cvl < 12) {
              moveX = 0; moveY = 0;
              st.msg = 'In cover (safe)';
              if (st.ai.hp < 70 && st.ai.medkits > 0 && st.ai.reload <= 0) {
                st.ai.medkits--; st.ai.hp = Math.min(100, st.ai.hp + 45);
              }
            } else {
              st.msg = 'Taking cover';
            }
          }
          if (st.coverTimer <= 0) { st.state = losClear ? 'combat' : 'explore'; st.msg = losClear ? 'Fighting: ' + p.name.toLowerCase() : 'Exploring the island'; }
        } else if (st.state === 'combat') {
          var dx = PLAYER_X - st.ai.x, dy = PLAYER_Y - st.ai.y;
          var len = Math.hypot(dx, dy) || 1;
          var nx = dx / len, ny = dy / len;
          var pref = p.preferred * S;
          var hurt = st.ai.hp / 100 <= p.healAt + 0.16;
          if ((st.ai.reload > 0.7 || hurt) && st.coverCooldown <= 0) {
            var covSpot = findCover(st.ai.x, st.ai.y);
            if (covSpot) {
              st.cover = covSpot; st.coverTimer = 2.6; st.coverCooldown = 5.0; st.state = 'cover'; st.msg = 'Taking cover';
            }
          }
          if (st.state === 'combat') {
            if (!losClear) {
              moveX = nx; moveY = ny;
              st.msg = 'Moving to line of sight';
            } else if (dPlayer > pref + 16) { moveX = nx; moveY = ny; }
            else if (dPlayer < pref * 0.55) { moveX = -nx; moveY = -ny; }
            else {
              if (st.strafeTimer <= 0) { st.strafeTimer = 1.6; if (Math.random() < 0.55) st.ai.strafeDir = -st.ai.strafeDir; }
              moveX = -ny * st.ai.strafeDir; moveY = nx * st.ai.strafeDir;
              speed *= 0.82;
            }
            st.strafeTimer -= dt;
            if (losClear && st.ai.reload <= 0 && st.ai.fireCd <= 0) {
              if (st.ai.ammo <= 0) { st.ai.reload = 1.5; }
              else {
                st.ai.ammo--;
                st.shots++;
                st.ai.fireCd = 0.34;
                st.flash = 0.07;
                var hitChance = p.accuracy * clamp(1 - dPlayer / (p.view * S * 1.7), 0.3, 1);
                var hit = Math.random() < hitChance;
                var jitterX = hit ? 0 : (Math.random() * 2 - 1) * 26;
                var jitterY = hit ? 0 : (Math.random() * 2 - 1) * 22;
                st.tracers.push({ life: 0.09, x1: st.ai.x, y1: st.ai.y, x2: PLAYER_X + jitterX, y2: PLAYER_Y + jitterY });
                if (hit && st.playerHp > 0) {
                  st.playerHp = Math.max(0, st.playerHp - (6 + p.accuracy * 14));
                  if (st.playerHp <= 0) st.playerReset = 1.3;
                }
              }
            }
          }
        } else if (loot) {
          st.state = 'loot';
          st.msg = 'Searching for loot';
          var lx = loot.x - st.ai.x, ly = loot.y - st.ai.y;
          var ll = Math.hypot(lx, ly) || 1;
          moveX = lx / ll; moveY = ly / ll;
          if (ll < 14) {
            st.lootTaken[loot.i] = true;
            st.lootTimer[loot.i] = 9;
            st.lootCount++;
            st.ai.medkits = Math.min(2, st.ai.medkits + (loot.i % 2 === 0 ? 1 : 0));
            st.ai.ammo = 30;
            st.state = 'explore';
          }
        } else {
          st.state = 'explore';
          st.msg = 'Exploring the island';
          if (!st.target) st.target = { x: cx + (Math.random() * 2 - 1) * 80, y: cy + (Math.random() * 2 - 1) * 80 };
          var tx = st.target.x - st.ai.x, ty = st.target.y - st.ai.y;
          var tl = Math.hypot(tx, ty) || 1;
          if (tl < 16) { st.target = { x: cx + (Math.random() * 2 - 1) * 90, y: cy + (Math.random() * 2 - 1) * 90 }; }
          moveX = tx / tl; moveY = ty / tl;
          speed *= 0.7;
        }
      }
      var moved = moveWithBlocks(st.ai.x, st.ai.y, moveX * speed * dt, moveY * speed * dt);
      st.ai.x = moved.x; st.ai.y = moved.y;
      if (els.state) els.state.textContent = st.msg;
      if (els.dist) els.dist.textContent = (Math.hypot(PLAYER_X - st.ai.x, PLAYER_Y - st.ai.y) / S).toFixed(1) + ' m';
      if (els.shots) els.shots.textContent = String(st.shots);
      if (els.loot) els.loot.textContent = String(st.lootCount);
      if (els.hp) els.hp.textContent = Math.round(st.ai.hp) + '%';
      if (els.php) els.php.textContent = Math.round(st.playerHp) + '%';
    }

    function draw() {
      var w = canvas.width, h = canvas.height;
      var p = personas[personaKey];
      var st = state;
      var cycle = st.time % 30;
      var safeR = cycle < 18 ? 195 : 195 - ((cycle - 18) / 12) * 75;
      var cx = CX, cy = CY;
      var stormR = cycle < 18 ? 330 : 330 - ((cycle - 18) / 12) * 135;
      ctx.fillStyle = '#0b1425'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(67,168,95,0.28)';
      ctx.beginPath(); ctx.arc(cx, cy, 155, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(103,217,208,0.25)'; ctx.lineWidth = 2;
      for (var r = 1; r <= 3; r++) { ctx.beginPath(); ctx.arc(cx, cy, 40 * r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(181,140,255,0.9)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(30, stormR), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(181,140,255,0.07)'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, safeR, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#b3bfdc'; ctx.font = '11px Segoe UI, sans-serif';
      ctx.fillText('Safe zone', cx - 26, cy - safeR - 6);
      blocks.forEach(function (b) {
        ctx.fillStyle = 'rgba(124,140,170,0.75)'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = 'rgba(230,238,255,0.65)'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = 'rgba(240,244,255,0.8)'; ctx.font = '9px Segoe UI, sans-serif';
        ctx.fillText('cover', b.x + 5, b.y + b.h * 0.5 + 3);
      });
      lootSpots.forEach(function (spot, i) {
        if (st.lootTaken[i]) return;
        var cols = ['#ffd768', '#b58cff', '#67d9d0'];
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath(); ctx.arc(spot.x, spot.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(10,16,30,0.6)';
        ctx.fillRect(spot.x - 3, spot.y - 26, 6, 14);
        ctx.fillStyle = '#fff'; ctx.font = '10px Segoe UI, sans-serif';
        ctx.fillText('loot', spot.x - 11, spot.y + 20);
      });
      if (st.state === 'explore' && st.target) {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(st.ai.x, st.ai.y); ctx.lineTo(st.target.x, st.target.y); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (st.cover) {
        ctx.strokeStyle = 'rgba(111,227,154,0.65)'; ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(st.ai.x, st.ai.y); ctx.lineTo(st.cover.x, st.cover.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#6fe39a'; ctx.beginPath(); ctx.arc(st.cover.x, st.cover.y, 4, 0, Math.PI * 2); ctx.fill();
      }
      st.tracers.forEach(function (t) {
        ctx.strokeStyle = 'rgba(255,180,120,' + clamp(t.life / 0.09, 0, 1) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke();
      });
      ctx.fillStyle = '#4fa8ef'; ctx.beginPath(); ctx.arc(PLAYER_X, PLAYER_Y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '700 11px Segoe UI, sans-serif'; ctx.fillText('YOU', PLAYER_X - 15, PLAYER_Y - 20);
      ctx.fillStyle = 'rgba(5,8,16,0.7)'; ctx.fillRect(PLAYER_X - 28, PLAYER_Y + 16, 56, 8);
      ctx.fillStyle = '#4fa8ef'; ctx.fillRect(PLAYER_X - 28, PLAYER_Y + 16, 56 * (st.playerHp / 100), 8);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(st.ai.x, st.ai.y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0b1425'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(5,8,16,0.7)'; ctx.fillRect(st.ai.x - 22, st.ai.y - 34, 44, 8);
      ctx.fillStyle = '#6fe39a'; ctx.fillRect(st.ai.x - 22, st.ai.y - 34, 44 * (st.ai.hp / 100), 8);
      if (st.flash > 0) {
        ctx.fillStyle = 'rgba(255,230,120,0.9)';
        ctx.beginPath(); ctx.arc(st.ai.x + 14, st.ai.y, 6, 0, Math.PI * 2); ctx.fill();
      }
      if (st.state === 'combat' && !segmentBlocked(st.ai.x, st.ai.y, PLAYER_X, PLAYER_Y)) {
        ctx.strokeStyle = 'rgba(255,125,156,0.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(st.ai.x, st.ai.y); ctx.lineTo(PLAYER_X, PLAYER_Y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(5,8,16,0.62)'; ctx.fillRect(10, h - 30, 300, 22);
      ctx.fillStyle = p.color; ctx.font = '700 12px Segoe UI, sans-serif';
      ctx.fillText(p.name + ' ranger | safe radius ' + Math.round(safeR / S) + ' m', 20, h - 15);
    }

    function loop(ts) {
      if (!state.last) state.last = ts;
      var dt = Math.min(0.05, (ts - state.last) / 1000);
      state.last = ts;
      update(dt);
      draw();
      requestAnimationFrame(loop);
    }
    reset();
    requestAnimationFrame(loop);
  }

  /* ---------- Lab 3: Storm Simulator ---------- */
  function initStormLab() {
    var canvas = byId('storm-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var els = {
      start: byId('storm-start'), shrink: byId('storm-shrink'), dps: byId('storm-dps'), final: byId('storm-final'),
      startVal: byId('storm-start-val'), shrinkVal: byId('storm-shrink-val'), dpsVal: byId('storm-dps-val'), finalVal: byId('storm-final-val'),
      play: byId('storm-play-btn'), reset: byId('storm-reset-btn'),
      phase: byId('storm-phase'), radius: byId('storm-radius'), zone: byId('storm-zone'), total: byId('storm-total'), ranger: byId('storm-ranger')
    };
    if (!els.start) return;
    var S = 1.4;
    var GAME_STAGES = [
      { wait: 90, shrink: 40, radius: 100, dps: 1 },
      { wait: 80, shrink: 38, radius: 72, dps: 2 },
      { wait: 65, shrink: 32, radius: 48, dps: 4 },
      { wait: 52, shrink: 28, radius: 30, dps: 7 },
      { wait: 40, shrink: 24, radius: 14, dps: 12 },
      { wait: 30, shrink: 18, radius: 4, dps: 22 }
    ];
    var zones = GAME_STAGES.length;
    var sim = { running: false, idx: 0, phase: 'wait', timer: 90, radius: 100, centerR: 100, ranger: { x: 440, y: 200, hp: 100 }, last: 0, fromR: 100, toR: 100 };

    function params() {
      return {
        start: Number(els.start.value), timeScale: Number(els.shrink.value),
        dpsScale: Number(els.dps.value), final: Number(els.final.value)
      };
    }
    function radiusScale(p) { return p.start / 100; }
    function stageTargetRadius(i, p) {
      if (i >= zones) return p.final;
      if (i === zones - 1) return p.final;
      return GAME_STAGES[i].radius * radiusScale(p);
    }
    function stageDps(i, p) {
      var idx = clamp(i, 0, zones - 1);
      return GAME_STAGES[idx].dps * p.dpsScale;
    }
    function totalSeconds(p) {
      var t = 0;
      for (var i = 0; i < zones; i++) t += (GAME_STAGES[i].wait + GAME_STAGES[i].shrink) * p.timeScale;
      return Math.round(t);
    }
    function updateLabels() {
      var p = params();
      els.startVal.textContent = p.start + ' m';
      els.shrinkVal.textContent = p.timeScale.toFixed(2) + 'x';
      els.dpsVal.textContent = p.dpsScale.toFixed(2) + 'x';
      els.finalVal.textContent = p.final + ' m';
      var total = totalSeconds(p);
      if (els.total) els.total.textContent = Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
    }
    function reset() {
      var p = params();
      sim.idx = 0; sim.phase = 'wait'; sim.timer = GAME_STAGES[0].wait * p.timeScale;
      sim.centerR = p.start; sim.radius = p.start * S;
      sim.ranger = { x: 320 + 120, y: 160 + 70, hp: 100 };
      sim.fromR = p.start; sim.toR = stageTargetRadius(0, p);
      sim.last = 0;
      updateLabels();
    }
    function startStop() {
      sim.running = !sim.running;
      if (els.play) els.play.textContent = sim.running ? 'Pause' : 'Play';
      if (els.play) els.play.classList.toggle('is-active', sim.running);
    }
    [els.start, els.shrink, els.dps, els.final].forEach(function (el) {
      el.addEventListener('input', function () {
        var wasRunning = sim.running;
        reset();
        sim.running = wasRunning;
        if (els.play) els.play.textContent = sim.running ? 'Pause' : 'Play';
        if (els.play) els.play.classList.toggle('is-active', sim.running);
      });
    });
    if (els.play) els.play.addEventListener('click', startStop);
    if (els.reset) els.reset.addEventListener('click', function () {
      sim.running = false;
      if (els.play) { els.play.textContent = 'Play'; els.play.classList.remove('is-active'); }
      reset();
    });

    function update(dt) {
      var p = params();
      if (sim.running) {
        sim.timer -= dt;
        if (sim.phase === 'wait') {
          if (sim.timer <= 0) {
            sim.phase = 'shrink';
            sim.timer = GAME_STAGES[sim.idx].shrink * p.timeScale;
            sim.fromR = sim.centerR;
            sim.toR = stageTargetRadius(sim.idx, p);
          }
        } else if (sim.phase === 'shrink') {
          var dur = GAME_STAGES[sim.idx].shrink * p.timeScale;
          var t = 1 - clamp(sim.timer / Math.max(dur, 0.01), 0, 1);
          sim.centerR = sim.fromR + (sim.toR - sim.fromR) * t;
          if (sim.timer <= 0) {
            sim.centerR = sim.toR;
            sim.idx++;
            if (sim.idx >= zones) {
              sim.phase = 'final';
              sim.centerR = p.final;
            } else {
              sim.phase = 'wait';
              sim.timer = GAME_STAGES[sim.idx].wait * p.timeScale;
            }
          }
        }
        sim.radius = sim.centerR * S;
      }
      var cx = 320, cy = 160;
      var dx = cx - sim.ranger.x, dy = cy - sim.ranger.y;
      var len = Math.hypot(dx, dy);
      if (len > 4) {
        var sp = 38 * dt;
        sim.ranger.x += (dx / len) * Math.min(sp, len);
        sim.ranger.y += (dy / len) * Math.min(sp, len);
      }
      var outside = Math.hypot(sim.ranger.x - cx, sim.ranger.y - cy) > sim.radius;
      if (sim.running) {
        if (outside) {
          sim.ranger.hp -= stageDps(sim.idx, p) * dt;
          if (sim.ranger.hp <= 0) {
            sim.ranger.hp = 100;
            sim.ranger.x = cx + 128; sim.ranger.y = cy + 70;
          }
        } else {
          sim.ranger.hp = Math.min(100, sim.ranger.hp + 12 * dt);
        }
      }
      if (els.phase) els.phase.textContent = sim.phase === 'wait' ? 'Waiting' : (sim.phase === 'shrink' ? 'Shrinking' : 'Final storm');
      if (els.radius) els.radius.textContent = sim.centerR.toFixed(0) + ' m';
      if (els.zone) els.zone.textContent = Math.min(sim.idx + 1, zones) + ' / ' + zones;
      if (els.ranger) els.ranger.textContent = Math.round(sim.ranger.hp) + '%' + (outside && sim.running ? ' (outside!)' : '');
    }

    function draw() {
      var w = canvas.width, h = canvas.height;
      var p = params();
      var cx = 320, cy = 160;
      ctx.fillStyle = '#0b1425'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(32,88,140,0.6)';
      ctx.beginPath(); ctx.arc(cx, cy, 148, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(67,168,95,0.85)';
      ctx.beginPath(); ctx.arc(cx, cy, 100 * S, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(226,208,151,0.85)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, 98 * S, 0, Math.PI * 2); ctx.stroke();
      var sx = 320, sy = 160;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.arc(sx, sy, Math.max(sim.radius, 1), 0, Math.PI * 2, true); ctx.clip('evenodd');
      ctx.fillStyle = 'rgba(181,140,255,0.22)'; ctx.fillRect(0, 0, w, h);
      ctx.restore();
      ctx.strokeStyle = 'rgba(181,140,255,0.95)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(sim.radius, 1), 0, Math.PI * 2); ctx.stroke();
      var targetR = stageTargetRadius(Math.min(sim.idx, zones - 1), p) * S;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(targetR, 1), 0, Math.PI * 2); ctx.stroke();
      var outside = Math.hypot(sim.ranger.x - cx, sim.ranger.y - cy) > sim.radius;
      ctx.fillStyle = outside ? '#ff7d9c' : '#4fa8ef';
      ctx.beginPath(); ctx.arc(sim.ranger.x, sim.ranger.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(5,8,16,0.72)'; ctx.fillRect(sim.ranger.x - 20, sim.ranger.y - 20, 40, 6);
      ctx.fillStyle = outside ? '#ff7d9c' : '#6fe39a'; ctx.fillRect(sim.ranger.x - 20, sim.ranger.y - 20, 40 * (sim.ranger.hp / 100), 6);
      ctx.fillStyle = '#eef2ff'; ctx.font = '700 14px Segoe UI, sans-serif';
      var phaseText = sim.phase === 'wait' ? 'Zone ' + (sim.idx + 1) + ' waits: safe zone closes in ' + Math.max(0, sim.timer).toFixed(1) + ' s' : (sim.phase === 'shrink' ? 'Storm closing! ' + Math.max(0, sim.timer).toFixed(1) + ' s' : 'Final storm: ' + p.final + ' m');
      ctx.fillText(phaseText, 20, 28);
      ctx.font = '12px Segoe UI, sans-serif'; ctx.fillStyle = '#b3bfdc';
      ctx.fillText('Purple ring = storm boundary. White ring = next safe zone. 6 zones match scripts/storm.gd.', 20, 48);
      ctx.fillStyle = '#ff7d9c'; ctx.fillText('Damage outside: ' + stageDps(sim.idx, p).toFixed(1) + ' hp per second', 20, h - 18);
    }

    function loop(ts) {
      if (!sim.last) sim.last = ts;
      var dt = Math.min(0.05, (ts - sim.last) / 1000);
      sim.last = ts;
      update(dt);
      draw();
      requestAnimationFrame(loop);
    }
    reset();
    requestAnimationFrame(loop);
  }

  /* ---------- Lab 4: Loot Designer ---------- */
  function initLootLab() {
    var canvas = byId('loot-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var rarityIds = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    var rarityNames = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
    var rarityCols = ['#c9d1e0', '#5ee37a', '#4f9df2', '#b879f2', '#ffc63d'];
    var typeIds = ['weapon', 'ammo', 'medkit', 'bandage', 'shield'];
    var typeNames = ['Weapon', 'Ammo', 'Medkit', 'Bandage', 'Shield'];
    var typeCols = ['#ffd768', '#67d9d0', '#f28b8b', '#e8d6a8', '#4f9df2'];
    var els = {
      ammoQty: byId('loot-ammo-qty'), ammoQtyVal: byId('loot-ammo-qty-val'),
      roll: byId('loot-roll-btn'),
      legChance: byId('loot-legendary-chance'), weaponChance: byId('loot-weapon-chance'),
      ammoAvg: byId('loot-ammo-avg'), rolls: byId('loot-rolls')
    };
    var rollSeed = 7;
    var sample = { rarity: [0, 0, 0, 0, 0], type: [0, 0, 0, 0, 0], n: 0 };

    function readWeights() {
      var rw = rarityIds.map(function (id) { var el = byId('loot-' + id); return el ? Number(el.value) : 0; });
      var tw = typeIds.map(function (id) { var el = byId('loot-' + id); return el ? Number(el.value) : 0; });
      return { rw: rw, tw: tw };
    }
    function rng() {
      rollSeed = (rollSeed * 1664525 + 1013904223) >>> 0;
      return rollSeed / 4294967296;
    }
    function pick(weights) {
      var total = weights.reduce(function (a, b) { return a + b; }, 0);
      if (total <= 0) return 0;
      var r = rng() * total, acc = 0;
      for (var i = 0; i < weights.length; i++) { acc += weights[i]; if (r < acc) return i; }
      return weights.length - 1;
    }
    function recalc() {
      var w = readWeights();
      var ammoQty = els.ammoQty ? Number(els.ammoQty.value) : 30;
      if (els.ammoQtyVal) els.ammoQtyVal.textContent = String(ammoQty);
      var rolls = 500;
      sample = { rarity: [0, 0, 0, 0, 0], type: [0, 0, 0, 0, 0], n: rolls };
      var ammoTotal = 0;
      for (var i = 0; i < rolls; i++) {
        sample.rarity[pick(w.rw)]++;
        var ti = pick(w.tw);
        sample.type[ti]++;
        if (ti === 1) ammoTotal += ammoQty + (Math.floor(rng() * 5) - 1);
      }
      var rTotal = w.rw.reduce(function (a, b) { return a + b; }, 0) || 1;
      var tTotal = w.tw.reduce(function (a, b) { return a + b; }, 0) || 1;
      if (els.legChance) els.legChance.textContent = (w.rw[4] / rTotal * 100).toFixed(1) + '%';
      if (els.weaponChance) els.weaponChance.textContent = (w.tw[0] / tTotal * 100).toFixed(1) + '%';
      if (els.ammoAvg) els.ammoAvg.textContent = Math.round(ammoTotal / Math.max(1, sample.type[1])) + ' per ammo drop';
      if (els.rolls) els.rolls.textContent = rolls + ' drops | legendary drops: ' + sample.rarity[4];
      draw();
    }
    function drawBars(title, names, cols, counts, total, y, maxH) {
      var x0 = 60, barW = 52, gap = 22;
      ctx.fillStyle = '#eef2ff'; ctx.font = '700 12px Segoe UI, sans-serif';
      ctx.fillText(title, 20, y - 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1;
      for (var g = 0; g <= 4; g++) {
        var gy = y + maxH - (maxH * g / 4);
        ctx.beginPath(); ctx.moveTo(x0 - 6, gy); ctx.lineTo(590, gy); ctx.stroke();
      }
      for (var i = 0; i < names.length; i++) {
        var p = total > 0 ? counts[i] / total : 0;
        var bh = Math.max(2, p * maxH);
        var bx = x0 + i * (barW + gap);
        ctx.fillStyle = cols[i];
        ctx.fillRect(bx, y + maxH - bh, barW, bh);
        ctx.fillStyle = '#eef2ff'; ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.fillText(Math.round(p * 100) + '%', bx + 10, y + maxH - bh - 5);
        ctx.fillStyle = '#b3bfdc'; ctx.font = '11px Segoe UI, sans-serif';
        ctx.fillText(names[i], bx - 2, y + maxH + 16);
      }
    }
    function draw() {
      var w = canvas.width, h = canvas.height;
      ctx.fillStyle = '#0b1425'; ctx.fillRect(0, 0, w, h);
      var rTotal = sample.rarity.reduce(function (a, b) { return a + b; }, 0);
      var tTotal = sample.type.reduce(function (a, b) { return a + b; }, 0);
      drawBars('Rarity out of 500 drops', rarityNames, rarityCols, sample.rarity, rTotal, 46, 62);
      drawBars('Item type out of 500 drops (5 exact game types)', typeNames, typeCols, sample.type, tTotal, 168, 62);
    }
    rarityIds.concat(typeIds).forEach(function (id) {
      var el = byId('loot-' + id);
      if (el) el.addEventListener('input', recalc);
    });
    if (els.ammoQty) els.ammoQty.addEventListener('input', recalc);
    if (els.roll) els.roll.addEventListener('click', function () { rollSeed = (rollSeed * 7919 + 104729) >>> 0; recalc(); });
    recalc();
  }

/* ---------- Lab 5: Weapon Mastery and Skin Picker ---------- */
  function initMasteryLab() {
    var canvas = byId('mastery-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var SKINS = [
      { id: 'standard', name: 'Standard', points: 0, accent: '#dbe7ff', body: '#3a4a6b' },
      { id: 'gilded', name: 'Gilded', points: 300, accent: '#ffd14d', body: '#574529' },
      { id: 'crimson', name: 'Crimson Edge', points: 800, accent: '#ff4d47', body: '#522426' },
      { id: 'arctic', name: 'Arctic Camo', points: 1500, accent: '#ccf2ff', body: '#47617a' },
      { id: 'storm', name: 'Stormforged', points: 2500, accent: '#b86bff', body: '#382957' }
    ];
    var WEAPONS = {
      pistol: { name: 'Pepper Pistol', tint: '#ffd768' },
      smg: { name: 'Zippy SMG', tint: '#67d9d0' },
      ar: { name: 'Ranger AR', tint: '#6fe39a' },
      shotgun: { name: 'Boomstick', tint: '#ff7d9c' },
      sniper: { name: 'Starlight Sniper', tint: '#b58cff' }
    };
    var weaponSel = byId('mastery-weapon');
    var pointsEl = byId('mastery-points');
    var pointsVal = byId('mastery-points-val');
    var nextEl = byId('mastery-next');
    var levelEl = byId('mastery-level');
    var activeEl = byId('mastery-active');
    var unlockedEl = byId('mastery-unlocked');
    var resetBtn = byId('mastery-reset-btn');
    if (!weaponSel || !pointsEl) return;
    var buttons = Array.prototype.slice.call(document.querySelectorAll('.br-skin-btn'));
    var activeSkin = 'standard';

    function skinById(id) {
      for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i];
      return SKINS[0];
    }
    function isOpen(skin, pts) { return pts >= skin.points; }

    function refresh() {
      var pts = Math.max(0, Number(pointsEl.value) || 0);
      var weapon = WEAPONS[weaponSel.value] || WEAPONS.pistol;
      var unlockedCount = 0;
      var nextSkin = null;
      SKINS.forEach(function (skin) {
        if (isOpen(skin, pts)) unlockedCount++;
        else if (!nextSkin) nextSkin = skin;
      });
      if (!isOpen(skinById(activeSkin), pts)) activeSkin = 'standard';
      buttons.forEach(function (btn) {
        var skin = skinById(btn.getAttribute('data-skin'));
        var open = isOpen(skin, pts);
        btn.disabled = !open;
        btn.classList.toggle('is-active', skin.id === activeSkin);
        var meta = btn.querySelector('span');
        if (meta) meta.textContent = open ? (skin.points === 0 ? 'Unlocked at 0 points' : 'Unlocked') : skin.points + ' points';
      });
      if (pointsVal) pointsVal.textContent = String(pts);
      if (levelEl) levelEl.textContent = unlockedCount + ' / 5';
      if (unlockedEl) unlockedEl.textContent = unlockedCount + ' / 5';
      if (activeEl) activeEl.textContent = skinById(activeSkin).name;
      if (nextEl) {
        nextEl.textContent = nextSkin
          ? 'Next skin: ' + nextSkin.name + ' at ' + nextSkin.points + ' points (' + (nextSkin.points - pts) + ' more).'
          : 'All five skins unlocked. Pick any skin to equip it.';
      }
      draw(pts, weapon, skinById(activeSkin), unlockedCount, nextSkin);
    }

    function draw(pts, weapon, skin, unlockedCount, nextSkin) {
      var w = canvas.width, h = canvas.height;
      var grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#111c38');
      grad.addColorStop(1, '#0a1020');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#eef2ff';
      ctx.font = '700 18px Segoe UI, sans-serif';
      ctx.fillText(weapon.name + ' - ' + skin.name, 26, 34);
      ctx.fillStyle = '#b3bfdc';
      ctx.font = '12px Segoe UI, sans-serif';
      ctx.fillText('Weapon level ' + unlockedCount + ' / 5  |  ' + pts + ' mastery points', 26, 54);
      // Weapon bench card
      ctx.fillStyle = 'rgba(8,13,28,.72)';
      ctx.fillRect(22, 72, w - 44, 122);
      ctx.strokeStyle = 'rgba(103,217,208,.25)';
      ctx.strokeRect(22, 72, w - 44, 122);
      // Silhouette built from simple low-poly blocks
      var cx = w * 0.5, cy = 136;
      ctx.save();
      ctx.shadowColor = skin.accent;
      ctx.shadowBlur = skin.id === 'standard' ? 0 : 18;
      ctx.fillStyle = skin.body;
      ctx.fillRect(cx - 138, cy - 14, 232, 26);
      ctx.fillRect(cx + 86, cy - 30, 46, 58);
      ctx.fillRect(cx - 72, cy + 10, 40, 46);
      ctx.fillStyle = skin.accent;
      ctx.fillRect(cx - 148, cy - 8, 18, 14);
      ctx.fillRect(cx - 34, cy - 26, 76, 12);
      ctx.fillRect(cx + 94, cy - 22, 26, 8);
      ctx.fillStyle = weapon.tint;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(cx + 114, cy - 20, 8, 38);
      ctx.restore();
      ctx.fillStyle = '#b3bfdc';
      ctx.font = '11px Segoe UI, sans-serif';
      ctx.fillText('Viewmodel and HUD colours match Settings.get_weapon_visuals()', 26, 214);
      // Skin unlock pips
      var bx = 26, by = 232, bw = 112, gap = 8;
      SKINS.forEach(function (s) {
        var open = isOpen(s, pts);
        ctx.fillStyle = open ? s.accent : '#1b2545';
        ctx.fillRect(bx, by, bw - gap, 8);
        ctx.fillStyle = open ? '#eef2ff' : '#7d89a8';
        ctx.font = '10px Segoe UI, sans-serif';
        ctx.fillText(s.name, bx, by + 22);
        bx += bw;
      });
      if (nextSkin) {
        var barW = w - 52;
        var prevReq = 0;
        for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === nextSkin.id) prevReq = i > 0 ? SKINS[i - 1].points : 0;
        var frac = nextSkin.points > prevReq ? clamp((pts - prevReq) / (nextSkin.points - prevReq), 0, 1) : 1;
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(26, 62, barW, 5);
        ctx.fillStyle = '#ffd768';
        ctx.fillRect(26, 62, barW * frac, 5);
      }
    }

    weaponSel.addEventListener('change', refresh);
    pointsEl.addEventListener('input', refresh);
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-skin');
        if (!btn.disabled) { activeSkin = id; refresh(); }
      });
    });
    if (resetBtn) resetBtn.addEventListener('click', function () { pointsEl.value = '0'; activeSkin = 'standard'; refresh(); });
    refresh();
  }

/* ---------- Lab 6: Classroom Lobby Simulator ---------- */
  function initLobbyLab() {
    var canvas = byId('lobby-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var els = {
      code: byId('lobby-code-input'), name: byId('lobby-name-input'),
      create: byId('lobby-create-btn'), join: byId('lobby-join-btn'), start: byId('lobby-start-btn'),
      finish: byId('lobby-finish-btn'), reset: byId('lobby-reset-btn'),
      status: byId('lobby-status'), room: byId('lobby-room-code'), count: byId('lobby-player-count'),
      seed: byId('lobby-seed'), link: byId('lobby-link'), players: byId('lobby-players'), standings: byId('lobby-standings')
    };
    if (!els.create || !els.code) return;
    var state = { host: false, code: '', players: [], started: false, seed: null, finished: false, standings: [] };

    function hashStr(str) {
      var h = 2166136261;
      for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    }
    function seedFor(code) { return (hashStr('stormcrest-' + code) % 899999) + 100000; }
    function listItems(ul, items) {
      if (!ul) return;
      ul.textContent = '';
      items.forEach(function (line) {
        var li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      });
    }
    function draw() {
      var w = canvas.width, h = canvas.height;
      ctx.fillStyle = '#0b1425';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#eef2ff';
      ctx.font = '700 16px Segoe UI, sans-serif';
      ctx.fillText('Classroom Lobby relay (in-page simulation)', 20, 28);
      ctx.fillStyle = '#b3bfdc';
      ctx.font = '12px Segoe UI, sans-serif';
      ctx.fillText(state.code ? 'Room ' + state.code + '  |  share link ?room=' + state.code : 'No room yet - create a room to start', 20, 48);
      ctx.fillStyle = '#ffd768';
      ctx.font = '700 14px Segoe UI, sans-serif';
      ctx.fillText(state.seed ? 'Shared seed: ' + state.seed : 'Shared seed: -', 20, 74);
      // Player chips
      ctx.font = '12px Segoe UI, sans-serif';
      var px = 20;
      state.players.slice(0, 8).forEach(function (p) {
        var label = p.name + (p.host ? ' (host)' : '');
        var wLabel = Math.max(78, ctx.measureText(label).width + 18);
        if (px + wLabel > w - 12) return;
        ctx.fillStyle = p.host ? 'rgba(255,215,104,.18)' : 'rgba(103,217,208,.16)';
        ctx.fillRect(px, 88, wLabel, 24);
        ctx.fillStyle = '#eef2ff';
        ctx.fillText(label, px + 8, 104);
        px += wLabel + 6;
      });
      // Leaderboard bars
      ctx.fillStyle = '#b3bfdc';
      ctx.fillText(state.finished ? 'Class leaderboard (seeded match)' : 'Class leaderboard fills after Finish match', 20, 142);
      var barY = 154;
      state.standings.slice(0, 4).forEach(function (row, i) {
        var frac = row.kills / Math.max(1, state.standings[0].kills || 1);
        ctx.fillStyle = '#17233f';
        ctx.fillRect(20, barY, w - 40, 15);
        ctx.fillStyle = i === 0 ? '#6fe39a' : '#67d9d0';
        ctx.fillRect(20, barY, Math.max(12, (w - 40) * frac), 15);
        ctx.fillStyle = '#0b1425';
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.fillText('#' + row.placement + ' ' + row.name + ' - ' + row.kills + ' elims', 26, barY + 11);
        barY += 20;
      });
    }
    function render() {
      if (els.status) els.status.textContent = state.statusText || 'No room yet';
      if (els.room) els.room.textContent = state.code || '-';
      if (els.count) els.count.textContent = String(state.players.length);
      if (els.seed) els.seed.textContent = state.seed ? String(state.seed) : '-';
      if (els.link) els.link.textContent = state.code ? '?room=' + state.code : '-';
      listItems(els.players, state.players.length ? state.players.map(function (p) {
        return p.name + (p.host ? ' (host)' : '') + (p.me ? ' <- you' : '');
      }) : ['No one has joined yet.']);
      listItems(els.standings, state.standings.length ? state.standings.map(function (r) {
        return '#' + r.placement + ' ' + r.name + ' - ' + r.kills + ' elims' + (r.victory ? ' (win)' : '');
      }) : ['No results yet.']);
      if (els.code) els.code.disabled = !!state.code;
      if (els.create) els.create.disabled = !!state.code;
      if (els.join) els.join.disabled = !state.code || state.started;
      if (els.start) els.start.disabled = !(state.host && state.code && !state.started);
      if (els.finish) els.finish.disabled = !(state.started && !state.finished);
      draw();
    }
    function newState() { return { host: false, code: '', players: [], started: false, seed: null, finished: false, standings: [], statusText: 'No room yet' }; }

    if (els.create) els.create.addEventListener('click', function () {
      var code = (els.code.value || '').trim().toUpperCase();
      if (!/^[A-Za-z0-9_-]{3,12}$/.test(code)) { state.statusText = 'Use 3 to 12 letters or numbers for the room code'; render(); return; }
      var name = (els.name && els.name.value || '').trim() || 'Teacher';
      state = newState();
      state.host = true; state.code = code;
      state.players = [{ name: name, host: true, me: true }];
      state.statusText = 'Room ' + code + ' created. Share ?room=' + code + ' with your class.';
      els.code.value = code;
      render();
    });
    if (els.join) els.join.addEventListener('click', function () {
      if (!state.code) { state.statusText = 'Create a room first'; render(); return; }
      if (state.started) { state.statusText = 'The match already started - wait for the next round'; render(); return; }
      var n = state.players.length;
      var num = 10 + ((hashStr(state.code) + n * 17) % 80);
      state.players.push({ name: 'Ranger ' + num, host: false, me: false });
      state.statusText = 'Ranger ' + num + ' joined room ' + state.code + ' (' + state.players.length + ' players)';
      render();
    });
    if (els.start) els.start.addEventListener('click', function () {
      if (!state.host || !state.code || state.started) return;
      state.seed = seedFor(state.code);
      state.started = true;
      state.statusText = 'Match started in room ' + state.code + ' with shared seed ' + state.seed;
      render();
    });
    if (els.finish) els.finish.addEventListener('click', function () {
      if (!state.started || state.finished) return;
      state.standings = state.players.map(function (p) {
        return { name: p.name, kills: hashStr(state.seed + ':' + p.name) % 9 };
      }).sort(function (a, b) { return b.kills - a.kills || a.name.localeCompare(b.name); }).map(function (r, i) {
        return { name: r.name, kills: r.kills, placement: i + 1, victory: i === 0 };
      });
      state.finished = true;
      var win = state.standings[0];
      state.statusText = 'Round finished - ' + win.name + ' wins with ' + win.kills + ' eliminations';
      render();
    });
    if (els.reset) els.reset.addEventListener('click', function () {
      state = newState();
      if (els.code) els.code.disabled = false;
      if (els.name && !els.name.value) els.name.value = 'Teacher';
      render();
    });
    state = newState();
    render();
  }

/* ---------- Echo's debugging quiz ---------- */
  function initDebugQuiz() {
    var cards = document.querySelectorAll('.dbg-card');
    if (!cards.length) return;
    var state = loadState();
    if (!Array.isArray(state.debug)) state.debug = [];
    cards.forEach(function (card) {
      var id = card.getAttribute('data-dbg');
      var select = card.querySelector('.dbg-blank');
      var btn = card.querySelector('.dbg-check-btn');
      var fb = card.querySelector('.dbg-feedback');
      if (!select || !btn || !fb) return;
      if (state.debug.indexOf(id) !== -1) {
        card.classList.add('is-solved');
        select.value = select.getAttribute('data-answer');
        fb.textContent = 'Solved earlier. Nice debugging.';
        fb.className = 'dbg-feedback ok';
      }
      btn.addEventListener('click', function () {
        var answer = select.getAttribute('data-answer');
        if (select.value === answer) {
          card.classList.add('is-solved');
          fb.textContent = 'Correct! That fixes the bug. Press F5 and test it in your project.';
          fb.className = 'dbg-feedback ok';
          if (state.debug.indexOf(id) === -1) { state.debug.push(id); saveState(state); }
        } else {
          fb.textContent = 'Not quite. Read the clue, trace the code one line at a time, then try again.';
          fb.className = 'dbg-feedback bad';
        }
      });
    });
  }

  function init() {
    initProgress();
    initCopyButtons();
    initWeaponLab();
    initAiLab();
    initStormLab();
    initLootLab();
    initMasteryLab();
    initLobbyLab();
    initDebugQuiz();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
