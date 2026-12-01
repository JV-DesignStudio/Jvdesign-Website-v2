/* scratch-platformer-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Your player sprite is the first thing players see and the character they will identify with. Getting the costume and size right sets the tone of the whole game.',
      mistake: 'Using a large sprite that fills most of the stage. Keep the player small enough to stand on a platform with clear space above and to the sides.'
    },
    2: {
      why: 'Left and right running is the foundation of every platformer. It needs to feel instant and smooth before gravity and jumping make sense.',
      mistake: 'Using point in direction and move steps for running. This makes diagonal movement possible. Use change x by for horizontal movement only.'
    },
    3: {
      why: 'Gravity pulling the player down and platforms pushing back up is what makes a platformer feel grounded and satisfying to navigate.',
      mistake: 'Setting y velocity to a fixed negative number for gravity. Use a velocity variable that grows each frame so the player accelerates downward naturally.'
    },
    4: {
      why: 'Jumping is the defining action of a platformer. It needs to feel floaty but controlled - too fast and it feels like a hop, too slow and it feels heavy.',
      mistake: 'Letting the player jump while already in the air. Check that the player is touching the platform color before accepting jump input.'
    },
    5: {
      why: 'Collectible coins give movement purpose. Every coin becomes a small goal that encourages players to explore every corner of the level.',
      mistake: 'Hiding the coin sprite when collected without resetting it. If the game restarts, hidden coins stay hidden. Send a reset broadcast to restore all coins.'
    },
    6: {
      why: 'A win screen confirms the journey is over and celebrates the player\'s success. Without it, reaching the end feels anticlimactic.',
      mistake: 'Ending the game by switching backdrop without stopping the player movement scripts. Broadcast win first, then stop other scripts, so movement freezes cleanly.'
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
