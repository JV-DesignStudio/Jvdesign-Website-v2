/* scratch-catch-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Your basket sprite is the player\'s hand in the game. Getting the size and starting position right here saves repositioning everything later.',
      mistake: 'Placing the basket at a fixed X position in the script. Set x to 0 and y to the bottom of the stage so it always starts centered no matter the screen.'
    },
    2: {
      why: 'Smooth arrow key movement is the first thing players feel. If the basket stutters or skips, the whole game feels broken from the start.',
      mistake: 'Checking one key at a time with separate if blocks that can\'t both run. Use two parallel if checks (not if/else) so left and right both respond at once.'
    },
    3: {
      why: 'A falling object creates the core challenge. The randomness of where it appears keeps every play-through fresh and unpredictable.',
      mistake: 'Setting the falling speed as a fixed number. Use a variable so you can ramp it up in the Speed step without changing the core loop.'
    },
    4: {
      why: 'The catch collision is the moment of success that makes the game rewarding. Getting it right makes every caught fruit feel great.',
      mistake: 'Using touching color instead of touching the basket sprite. Color detection breaks when sprites overlap at the edge. Use touching <sprite> instead.'
    },
    5: {
      why: 'Lives and a miss condition transform a toy into a game with stakes. Players slow down and focus once there is something to lose.',
      mistake: 'Detecting a miss inside the fruit\'s fall loop. Check if the fruit reaches the bottom of the stage using y position, not a timer or broadcast.'
    },
    6: {
      why: 'A speed ramp keeps the game challenging as players improve. Without it, once you can catch fruit at one speed, the game is solved.',
      mistake: 'Increasing speed every time a fruit is caught. Ramp speed at set score milestones instead so the difficulty curve feels smooth and fair.'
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
