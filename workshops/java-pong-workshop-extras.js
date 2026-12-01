/* java-pong-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'You are creating the core visual space and input loop. Without a stable frame and paddles that respond instantly, every other mechanic will feel broken.',
      mistake: 'Using absolute pixel positions that only work at one screen size. Calculate paddle position relative to panel height so the layout adapts.'
    },
    2: {
      why: 'The bouncing logic defines the entire feel of the game. Getting the angle and speed right here makes every rally satisfying.',
      mistake: 'Flipping velocity with vy = -vy before checking which edge caused the collision. Check the wall first, then flip - otherwise the ball can tunnel through.'
    },
    3: {
      why: 'Accurate collision detection separates a satisfying game from a frustrating one. Players feel every hit even before they see it.',
      mistake: 'Checking only the ball center instead of its full radius. The ball appears to pass through paddles. Use a rectangle overlap check instead.'
    },
    4: {
      why: 'Score-keeping converts a toy into a winnable game, giving players a reason to stay focused and keep rallying.',
      mistake: 'Incrementing the score on every frame the ball is off-screen instead of once per exit event. Gate the increment with a scored flag.'
    },
    5: {
      why: 'A well-tuned AI opponent challenges players without feeling unfair, making every match feel earned.',
      mistake: 'Moving the AI paddle at full ball speed - it becomes unbeatable. Add a speed cap lower than the ball speed so players can win with clever angles.'
    },
    6: {
      why: 'A win screen and smooth animations tell players their effort was noticed, turning a tech demo into a real game.',
      mistake: 'Checking the win condition inside the draw loop without a flag. The win screen flickers on and off every frame. Use a gameState variable.'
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
