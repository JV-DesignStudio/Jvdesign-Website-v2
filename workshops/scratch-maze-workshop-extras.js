/* scratch-maze-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Your player sprite is the cursor of the game. Its costume, size and starting position need to fit the maze precisely before anything else works.',
      mistake: 'Making the player sprite too large to navigate tight corridors. Shrink it to roughly one tile wide so it can pass through maze passages cleanly.'
    },
    2: {
      why: 'Four-way movement is the simplest form of player control in Scratch and sets the pace and feel of the whole game.',
      mistake: 'Moving with glide instead of change x/y. Glide is not interruptable and players slide through walls when they press another key mid-move.'
    },
    3: {
      why: 'Wall collision is what makes a maze a maze. Without it, the player can walk through every wall and the puzzle has no meaning.',
      mistake: 'Checking wall collision only at the sprite center. The player clips through corners. Check all four edges by testing touching color after each small move.'
    },
    4: {
      why: 'The goal sprite is the reason the maze exists. Reaching it delivers the payoff of all the navigation the player just did.',
      mistake: 'Placing the goal too close to the start. The first time through should feel like an achievement - put it in the furthest corner of the maze.'
    },
    5: {
      why: 'A move counter gives players a personal best to beat and turns a one-off puzzle into a replayable challenge.',
      mistake: 'Counting moves inside the key-press block so diagonal hold counts twice. Count once per movement cycle, not once per key check.'
    },
    6: {
      why: 'A win screen that shows the move count gives players closure and something to share or beat on the next run.',
      mistake: 'Showing the win screen on the same backdrop as the maze. Switch to a new backdrop so the win state is clearly separate from the game state.'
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
