/* demo-shell.js  -  shared runtime for all workshop demo pages
   Inlined by build-workshop-demos.js into every generated demo. */
(function () {
  'use strict';

  /* ---- Loading overlay ---- */
  var loading = document.querySelector('.demo-loading');
  if (loading) {
    requestAnimationFrame(function () {
      setTimeout(function () { loading.classList.add('is-hidden'); }, 400);
    });
  }

  /* ---- Fullscreen ---- */
  var stage = document.querySelector('.demo-stage');
  var fsBtn = document.querySelector('.demo-fs-corner');
  if (fsBtn && stage) {
    fsBtn.addEventListener('click', function () {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else if (stage.requestFullscreen) {
        stage.requestFullscreen();
      } else if (stage.webkitRequestFullscreen) {
        stage.webkitRequestFullscreen();
      }
    });
  }

  /* ---- Code panel toggle ---- */
  var codeBtn = document.getElementById('demoCodeBtn');
  var code = document.getElementById('demoCode');
  if (codeBtn && code) {
    codeBtn.addEventListener('click', function () {
      var open = !code.hidden;
      code.hidden = open;
      codeBtn.setAttribute('aria-pressed', open ? 'false' : 'true');
    });
  }

  /* ---- Touch pad ---- */
  function fireKey(type, keyCode) {
    try {
      document.dispatchEvent(new KeyboardEvent(type, {
        code: keyCode, key: keyCode === 'Space' ? ' ' : keyCode,
        bubbles: true, cancelable: true
      }));
    } catch (e) { /* old browser */ }
  }
  document.querySelectorAll('.demo-key').forEach(function (btn) {
    var pressed = false;
    function down(e) {
      if (e && e.preventDefault) e.preventDefault();
      if (pressed) return;
      pressed = true;
      btn.classList.add('is-down');
      fireKey('keydown', btn.dataset.key);
    }
    function up() {
      if (!pressed) return;
      pressed = false;
      btn.classList.remove('is-down');
      fireKey('keyup', btn.dataset.key);
    }
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('keydown', function (e) {
      if (e.code === 'Enter' || e.code === ' ') down(e);
    });
    btn.addEventListener('keyup', function (e) {
      if (e.code === 'Enter' || e.code === ' ') up();
    });
  });
  if (stage) {
    stage.addEventListener('pointerdown', function () {
      try { window.focus(); } catch (e) {}
    });
  }

  /* ---- Score pop ---- */
  var scorePop = document.querySelector('.demo-score-pop');
  var lastScore = null;
  window._demoScorePop = function (val) {
    if (!scorePop || val === lastScore) return;
    lastScore = val;
    scorePop.textContent = '+1';
    scorePop.classList.remove('is-pop');
    void scorePop.offsetWidth;
    scorePop.classList.add('is-pop');
  };

  /* ---- High score / new best ---- */
  var bestEl = document.querySelector('.demo-new-best');
  window._demoNewBest = function () {
    if (!bestEl) return;
    bestEl.classList.remove('is-show');
    void bestEl.offsetWidth;
    bestEl.classList.add('is-show');
  };

  /* ---- Confetti ---- */
  var confettiCanvas = document.querySelector('.demo-confetti');
  window._demoConfetti = function () {
    if (!confettiCanvas) return;
    var cctx = confettiCanvas.getContext('2d');
    var w = confettiCanvas.width = confettiCanvas.parentElement.offsetWidth;
    var h = confettiCanvas.height = confettiCanvas.parentElement.offsetHeight;
    var particles = [];
    var colors = ['#fbbf24', '#f43f5e', '#06d6a0', '#3b82f6', '#c084fc', '#fb923c', '#22d3ee'];
    for (var i = 0; i < 60; i++) {
      particles.push({
        x: w / 2 + (Math.random() - 0.5) * w * 0.6,
        y: h * 0.4,
        vx: (Math.random() - 0.5) * 8,
        vy: -Math.random() * 8 - 2,
        size: Math.random() * 6 + 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * 360,
        rv: (Math.random() - 0.5) * 10,
        life: 1
      });
    }
    var frame = 0;
    function tick() {
      frame++;
      cctx.clearRect(0, 0, w, h);
      var alive = false;
      for (var j = 0; j < particles.length; j++) {
        var p = particles[j];
        p.x += p.vx;
        p.vy += 0.18;
        p.y += p.vy;
        p.rot += p.rv;
        p.life -= 0.012;
        if (p.life <= 0) continue;
        alive = true;
        cctx.save();
        cctx.translate(p.x, p.y);
        cctx.rotate(p.rot * Math.PI / 180);
        cctx.globalAlpha = p.life;
        cctx.fillStyle = p.color;
        cctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.5);
        cctx.restore();
      }
      if (alive && frame < 180) requestAnimationFrame(tick);
      else cctx.clearRect(0, 0, w, h);
    }
    requestAnimationFrame(tick);
  };
})();
