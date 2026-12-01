/* my-first-scratch-game-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Your basket sprite is the player\'s only tool. Getting the costume, size and starting position right before writing any code makes every step after this easier.',
      mistake: 'Placing the basket at a hard-coded position using go to x/y in the script. Set up the starting position in the sprite panel instead so it is always correct on green flag.'
    },
    2: {
      why: 'Arrow key movement is the first interactive moment of the game. If it feels responsive and smooth, players immediately trust the game.',
      mistake: 'Moving with glide so the basket slides between positions. Use change x by for instant, snappy movement that matches the player\'s key presses directly.'
    },
    3: {
      why: 'A falling star creates the whole game challenge. Its random starting position and controlled fall speed define how fun and fair the game is.',
      mistake: 'Using a fixed wait time for the fall speed. Store fall speed in a variable from the start so the Speed Ramp step can increase it without rewriting the loop.'
    },
    4: {
      why: 'The catch moment is the payoff the whole game is built around. Getting the collision reliable here makes every successful catch feel great.',
      mistake: 'Using touching color to detect the catch. The edge of the star may not share a color with the basket. Use touching <basket sprite> for a reliable hit box.'
    },
    5: {
      why: 'A speed ramp keeps the game challenging as players get better. Without it, players master the game in one go and never return.',
      mistake: 'Increasing speed after every single catch. Players see the difficulty spike too sharply. Ramp speed at score milestones (every 5 points) for a smoother curve.'
    },
    6: {
      why: 'A score display and a clean restart confirm that this is a finished, playable game - not just a moving sprite. It is the difference between a demo and a game.',
      mistake: 'Resetting the game by clicking the green flag. Create a restart broadcast that resets all variables and sprite positions so players can restart without leaving the page.'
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
