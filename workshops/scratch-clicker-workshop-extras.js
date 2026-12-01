/* scratch-clicker-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The target sprite is the whole game. Its size, costume and starting position set the visual language players will stare at for every session.',
      mistake: 'Setting the target size too large at the start. Clicker games need a satisfying gap between easy early targets and the tiny ones later. Start at 100% and shrink from there.'
    },
    2: {
      why: 'Jumping to a random position on click is the core loop of the game. If this feels instant and accurate, the whole game feels responsive.',
      mistake: 'Moving the target using glide instead of go to x/y. Glide creates a delay between click and movement, breaking the rapid-fire clicking feel.'
    },
    3: {
      why: 'A score counter turns clicking into an achievement. Without it players have no reason to click faster or aim more carefully.',
      mistake: 'Storing score as a local variable invisible to the stage. Create a global variable set to show on screen so the score is always visible.'
    },
    4: {
      why: 'A countdown timer creates urgency and gives the game a natural end. Players compete against themselves and push for one more point.',
      mistake: 'Running the timer inside a forever loop with wait 1 second. Use a separate script checking every frame so the timer does not drift when other code runs.'
    },
    5: {
      why: 'A shrinking target raises the difficulty naturally over time, rewarding players who improve their aim without changing any rules.',
      mistake: 'Shrinking the target below a minimum size where it becomes impossible to click reliably. Clamp size with an if check so the minimum stays fair.'
    },
    6: {
      why: 'A game-over screen that shows the final score gives the round closure and motivates players to beat their own record.',
      mistake: 'Stopping all scripts to end the game. Use a gameOver broadcast instead so the score display and final message scripts can still run.'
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
