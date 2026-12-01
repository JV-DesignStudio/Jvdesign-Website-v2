/* cpp-pong-workshop-extras.js  -  Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The game loop runs every frame and is the heartbeat of every real-time game. Drawing the paddles first -- before any movement logic -- gives you visual feedback immediately. Getting something on screen is the fastest way to verify your coordinates and size constants are correct.',
      mistake: 'Setting paddle height to a large value like 400 so it fills the canvas. The paddle will immediately clip the top and bottom walls, making movement impossible. Start with a height around 70 and adjust once movement is working.'
    },
    2: {
      why: 'A moving ball needs both position and velocity variables. Adding velocity to position each frame creates smooth motion. The wall bounce inverts the Y component of velocity -- the ball does not "know" it hit a wall, it just reflects off it mechanically.',
      mistake: 'Inverting velocity on the wrong axis. Hitting the top wall should flip <code>bvy</code>, not <code>bvx</code>. A common error is flipping X when the ball passes the top/bottom edges, which sends it sideways instead of bouncing back.'
    },
    3: {
      why: 'Paddle collision uses an AABB (axis-aligned bounding box) check -- if the ball rectangle overlaps the paddle rectangle, reverse X velocity. Adding spin based on where the ball hits the paddle (centre vs edge) makes rallies unpredictable and fun, with no extra physics needed.',
      mistake: 'Checking collision against the wrong edge of the paddle. The ball should bounce when it enters the paddle from the front face, not when it passes through the back. Check <code>bx &lt; padX + padW</code> and <code>bx &gt; padX</code> together to avoid the ball tunnelling through.'
    },
    4: {
      why: 'Scoring fires when the ball passes the left or right edge. Tracking two independent score variables lets you display both and compare them against a win condition. Resetting the ball to the centre after each point keeps the game playable.',
      mistake: 'Resetting ball position but not velocity after a score. The ball starts moving in the same direction every serve, which always advantages the same player. Randomise the serve direction with <code>Math.random() &lt; 0.5 ? 1 : -1</code>.'
    },
    5: {
      why: 'A simple AI paddle chases the ball by moving toward it each frame. Clamping the AI speed below the ball speed keeps it beatable -- if the AI reacts perfectly at any speed, the player can never score. The dead zone prevents the AI from twitching when it is already aligned.',
      mistake: 'Setting AI speed equal to or greater than ball speed. The AI becomes unbeatable -- it always reaches the ball before it arrives at the paddle. Keep AI speed at roughly 60-70% of ball speed for a fair challenge.'
    },
    6: {
      why: 'Increasing ball speed after each paddle hit is the classic Pong progression curve -- rallies start slow and become frantic. A win screen and serve reset give the game a complete loop: start, play, finish, restart.',
      mistake: 'Applying the speed increase multiplicatively every hit without a cap. After a long rally the ball becomes a pixel blur moving at 30+ units per frame, tunnelling through paddles entirely. Cap maximum speed and apply a fixed increment instead.'
    }
  };

  var _orig = window.renderSteps;
  if (typeof _orig === 'function') {
    window.renderSteps = function () {
      _orig.apply(this, arguments);
      injectInsights();
    };
  }
  injectInsights();

  function injectInsights() {
    var card = document.querySelector('#stepsPanel .cw-step.active');
    if (!card) return;
    var numEl = card.querySelector('.cw-step-num');
    if (!numEl) return;
    var stepNum = parseInt(numEl.textContent, 10);
    var d = INSIGHTS[stepNum];
    if (!d) return;
    var existing = card.querySelector('.step-insights');
    if (existing) existing.remove();
    var div = document.createElement('div');
    div.className = 'step-insights';
    div.innerHTML =
      '<details class="si-why"><summary>&#x1F4A1; Why this step matters</summary><p>' + d.why + '</p></details>' +
      '<details class="si-mistake"><summary>&#x26A0;&#xFE0F; Common mistake</summary><p>' + d.mistake + '</p></details>';
    var explain = card.querySelector('ul.cw-explain');
    if (explain) {
      explain.parentNode.insertBefore(div, explain.nextSibling);
    } else {
      card.appendChild(div);
    }
  }
})();
