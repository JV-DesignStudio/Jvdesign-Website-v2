/* java-breakout-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A responsive paddle is the first thing players feel. Lag or missed input immediately kills trust in the whole game.',
      mistake: 'Reading key state inside paintComponent. Move input handling to keyPressed/keyReleased events for crisp, lag-free paddle movement.'
    },
    2: {
      why: 'Physics that feel right are more important than physics that are real. Getting the bounce angle right makes every hit satisfying.',
      mistake: 'Updating position and checking collision in the same step. Clamp the ball inside the panel boundaries first, then check edges.'
    },
    3: {
      why: 'A grid of bricks is your first proper 2D data structure - a great chance to link data to visuals through a loop.',
      mistake: 'Drawing bricks with hard-coded pixel positions. Use loops with column and row indices so changing grid size updates everything automatically.'
    },
    4: {
      why: 'Collision detection with the brick grid is where most beginners first meet the boundary-versus-center problem.',
      mistake: 'Marking a brick destroyed on every frame the ball overlaps it. Destroy on the first frame of contact only, then stop checking that brick.'
    },
    5: {
      why: 'A lives system teaches players to play carefully and creates meaningful stakes - making every ball drop feel important.',
      mistake: 'Resetting the ball inside the collision handler. Create a dedicated resetBall() method so you only have one place to change that logic.'
    },
    6: {
      why: 'Detecting all bricks cleared turns your loop into a game with a proper ending, giving players a goal to aim for.',
      mistake: 'Checking the win condition before the last brick is marked destroyed. Run the win check after the collision loop so the count is accurate.'
    }
  };
  var _orig = window.renderSteps;
  if (typeof _orig === 'function') {
    window.renderSteps = function () { _orig.apply(this, arguments); injectInsights(); };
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
    if (explain) { explain.parentNode.insertBefore(div, explain.nextSibling); }
    else { card.appendChild(div); }
  }
})();
