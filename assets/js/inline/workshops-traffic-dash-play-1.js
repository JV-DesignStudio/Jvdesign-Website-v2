/* Traffic Dash browser demo (A3369).
   A browser version of the Godot Lab project in
   workshops/godot-lab/projects-src/traffic-dash. The numbers match game.gd,
   player.gd and traffic.gd so a learner can play the web demo first, then open
   the real project and see the same rules in GDScript. */
(function () {
  'use strict';

  var canvas = document.getElementById('tdCanvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');

  var W = 640;
  var H = 360;
  var RUN_TIME = 45;
  var FINISH_BONUS = 500;
  var BASE_SPEED = 150;
  var SPEED_GAIN = 1.6;
  var LANES = [214, 320, 426];
  var SPAWN_MIN = 0.55;
  var SPAWN_MAX = 1.1;
  var CASH_PER_SECOND = 40;
  var PASS_POINTS = 25;
  var PLAYER_SPEED = 280;
  var MIN_X = 192;
  var MAX_X = 448;
  var PLAYER_Y = 304;

  var COLORS = {
    background: '#171f1e',
    road: '#292b30',
    edge: '#ebdcb2',
    line: 'rgba(235,220,178,.8)',
    playerBody: '#458fb3',
    playerCabin: '#214d59',
    playerStripe: '#ebb333',
    light: '#f2e6b3',
    roof: '#2e333d',
    traffic: ['#db514c', '#e6a838', '#5c8fdb', '#b86bc7', '#d9d9d1']
  };

  var timeEl = document.getElementById('tdTime');
  var scoreEl = document.getElementById('tdScore');
  var startBtn = document.getElementById('tdStart');
  var overlay = document.getElementById('tdOverlay');
  var overlayTitle = document.getElementById('tdOverlayTitle');
  var overlayText = document.getElementById('tdOverlayText');
  var overlayBtn = document.getElementById('tdOverlayBtn');
  var liveEl = document.getElementById('tdLive');

  var state = 'ready';
  var timeLeft = RUN_TIME;
  var score = 0;
  var spawnTimer = 0.8;
  var roadSpeed = BASE_SPEED;
  var roadOffset = 0;
  var playerX = 320;
  var cars = [];
  var lastLane = -1;
  var keys = { left: false, right: false };
  var touchDir = 0;
  var lastTime = 0;
  var rafId = 0;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function randInt(max) {
    return Math.floor(Math.random() * max);
  }

  function formatTime(value) {
    return Math.max(0, value).toFixed(1);
  }

  function setHud() {
    if (timeEl) timeEl.textContent = formatTime(timeLeft);
    if (scoreEl) scoreEl.textContent = String(Math.floor(score));
  }

  function announce(message) {
    if (liveEl) liveEl.textContent = message || '';
  }

  function showOverlay(title, text, buttonLabel) {
    if (!overlay) return;
    overlay.hidden = false;
    if (overlayTitle) overlayTitle.textContent = title;
    if (overlayText) overlayText.textContent = text;
    if (overlayBtn) overlayBtn.textContent = buttonLabel || 'Start';
    if (startBtn) startBtn.textContent = state === 'running' ? 'Racing' : (buttonLabel || 'Start');
  }

  function hideOverlay() {
    if (overlay) overlay.hidden = true;
    if (startBtn) startBtn.textContent = 'Racing';
  }

  function resetRun() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    state = 'ready';
    timeLeft = RUN_TIME;
    score = 0;
    spawnTimer = 0.8;
    roadSpeed = BASE_SPEED;
    roadOffset = 0;
    playerX = 320;
    cars = [];
    lastLane = -1;
    keys.left = false;
    keys.right = false;
    touchDir = 0;
    setHud();
    draw();
    showOverlay('Ready?', 'Dodge the traffic for 45 seconds, then bank the finish bonus. Use the arrow keys or A and D.', 'Start');
    announce('Traffic Dash ready. Press Start.');
  }

  function startRun() {
    if (state === 'running') return;
    if (state !== 'ready') resetRun();
    state = 'running';
    hideOverlay();
    lastTime = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
    announce('Go. Dodge the traffic.');
  }

  function restartRun() {
    resetRun();
    startRun();
  }

  function pauseRun() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    if (state === 'running') state = 'ready';
  }

  function finishRun() {
    if (state !== 'running') return;
    timeLeft = 0;
    endRun('finished');
  }

  function endRun(kind) {
    cancelAnimationFrame(rafId);
    rafId = 0;
    if (kind === 'finished') {
      score += FINISH_BONUS;
      state = 'finished';
      setHud();
      draw();
      showOverlay(
        'YOU MADE IT!',
        '+' + FINISH_BONUS + ' finish bonus. Score ' + Math.floor(score) + '. Press R or Enter to play again.',
        'Play again'
      );
      announce('You made it. Finish bonus added. Score ' + Math.floor(score) + '.');
      return;
    }
    state = 'crashed';
    setHud();
    draw();
    showOverlay(
      'CRASH!',
      'Score ' + Math.floor(score) + '. Press R or Enter to try again.',
      'Try again'
    );
    announce('Crash. Score ' + Math.floor(score) + '. Press R or Enter to try again.');
  }

  function spawnCar(laneIndex, y) {
    var lane = LANES[laneIndex] || LANES[1];
    cars.push({
      x: lane,
      y: typeof y === 'number' ? y : -50,
      speed: rand(roadSpeed * 0.8, roadSpeed * 1.25),
      tint: COLORS.traffic[randInt(COLORS.traffic.length)],
      passed: false
    });
  }

  function spawnTraffic() {
    var laneIndex = randInt(LANES.length);
    if (laneIndex === lastLane && Math.random() < 0.5) {
      laneIndex = (laneIndex + 1) % LANES.length;
    }
    lastLane = laneIndex;
    spawnCar(laneIndex);
  }

  function update(dt) {
    timeLeft = Math.max(timeLeft - dt, 0);
    score += CASH_PER_SECOND * dt;
    roadSpeed = BASE_SPEED + (RUN_TIME - timeLeft) * SPEED_GAIN;
    roadOffset = (roadOffset + roadSpeed * dt) % 80;

    if (timeLeft <= 0) {
      endRun('finished');
      return;
    }

    var direction = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (touchDir) direction = touchDir;
    if (direction < -1) direction = -1;
    if (direction > 1) direction = 1;
    playerX += direction * PLAYER_SPEED * dt;
    if (playerX < MIN_X) playerX = MIN_X;
    if (playerX > MAX_X) playerX = MAX_X;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTraffic();
      spawnTimer = rand(SPAWN_MIN, SPAWN_MAX);
    }

    for (var i = cars.length - 1; i >= 0; i--) {
      var car = cars[i];
      car.y += car.speed * dt;
      if (car.y > 410) {
        if (!car.passed) score += PASS_POINTS;
        cars.splice(i, 1);
        continue;
      }
      if (Math.abs(playerX - car.x) < 29 && Math.abs(PLAYER_Y - car.y) < 49) {
        endRun('crashed');
        return;
      }
    }
  }

  function carPath() {
    ctx.beginPath();
    ctx.moveTo(-14, -26);
    ctx.lineTo(14, -26);
    ctx.lineTo(16, -10);
    ctx.lineTo(16, 26);
    ctx.lineTo(-16, 26);
    ctx.lineTo(-16, -10);
    ctx.closePath();
  }

  function drawCar(x, y, tint, isPlayer) {
    ctx.save();
    ctx.translate(x, y);

    carPath();
    ctx.fillStyle = tint;
    ctx.fill();

    ctx.beginPath();
    ctx.rect(-10, -8, 20, 18);
    ctx.fillStyle = COLORS.roof;
    ctx.fill();

    if (isPlayer) {
      ctx.beginPath();
      ctx.rect(-3, 6, 6, 16);
      ctx.fillStyle = COLORS.playerStripe;
      ctx.fill();

      ctx.fillStyle = COLORS.light;
      ctx.fillRect(-11, -25, 7, 5);
      ctx.fillRect(4, -25, 7, 5);
    } else {
      ctx.fillStyle = COLORS.light;
      ctx.fillRect(-11, 20, 7, 5);
      ctx.fillRect(4, 20, 7, 5);
    }

    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = COLORS.road;
    ctx.fillRect(160, 0, 320, H);

    ctx.fillStyle = COLORS.edge;
    ctx.fillRect(156, 0, 6, H);
    ctx.fillRect(478, 0, 6, H);

    ctx.fillStyle = COLORS.line;
    var start = -80 + (roadOffset % 80);
    for (var y = start; y < H + 80; y += 80) {
      ctx.fillRect(265, y, 4, 26);
      ctx.fillRect(371, y, 4, 26);
    }

    for (var i = 0; i < cars.length; i++) {
      drawCar(cars[i].x, cars[i].y, cars[i].tint, false);
    }

    drawCar(playerX, PLAYER_Y, COLORS.playerBody, true);
  }

  function loop(now) {
    if (state !== 'running') return;
    if (!lastTime) lastTime = now;
    var dt = (now - lastTime) / 1000;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    lastTime = now;
    update(dt);
    if (state !== 'running') return;
    draw();
    setHud();
    rafId = requestAnimationFrame(loop);
  }

  function isSteerKey(key) {
    return key === 'ArrowLeft' || key === 'ArrowRight' || key === 'a' || key === 'A' || key === 'd' || key === 'D';
  }

  function restartKey(key) {
    return key === 'r' || key === 'R' || key === 'Enter';
  }

  window.addEventListener('keydown', function (event) {
    var key = event.key;
    if (isSteerKey(key)) {
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') keys.left = true;
      else keys.right = true;
      event.preventDefault();
      return;
    }
    if (restartKey(key)) {
      if (state === 'crashed' || state === 'finished') {
        event.preventDefault();
        restartRun();
      } else if (state === 'ready') {
        event.preventDefault();
        startRun();
      }
    }
  });

  window.addEventListener('keyup', function (event) {
    var key = event.key;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') keys.left = false;
    if (key === 'ArrowRight' || key === 'd' || key === 'D') keys.right = false;
  });

  var touchButtons = document.querySelectorAll('[data-td-move]');
  Array.prototype.forEach.call(touchButtons, function (button) {
    var direction = Number(button.getAttribute('data-td-move')) || 0;
    var clear = function () {
      if (touchDir === direction) touchDir = 0;
    };
    button.addEventListener('pointerdown', function (event) {
      if (event.button && event.button !== 0) return;
      touchDir = direction;
      button.setPointerCapture && button.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    button.addEventListener('pointerup', clear);
    button.addEventListener('pointercancel', clear);
    button.addEventListener('pointerleave', clear);
    button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  });

  function startFromButton(event) {
    if (event) event.preventDefault();
    if (state === 'crashed' || state === 'finished') restartRun();
    else startRun();
  }

  if (startBtn) startBtn.addEventListener('click', startFromButton);
  if (overlayBtn) overlayBtn.addEventListener('click', startFromButton);

  window.TRAFFIC_DASH = {
    start: startRun,
    restart: restartRun,
    finish: finishRun,
    pause: pauseRun,
    spawnTraffic: function (lane, y) { spawnCar(lane, y); },
    getState: function () {
      return {
        state: state,
        timeLeft: timeLeft,
        score: score,
        playerX: playerX,
        cars: cars.length,
        runTime: RUN_TIME,
        finishBonus: FINISH_BONUS,
        lanes: LANES.slice()
      };
    }
  };

  resetRun();
})();
