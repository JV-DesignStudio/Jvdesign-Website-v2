/* java-space-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A smoothly moving ship sets the tone for the whole game. Choppy input makes everything feel unfinished, so nail this first.',
      mistake: 'Moving the ship inside paintComponent. Handle input in keyPressed events for crisp, lag-free movement that players will immediately notice.'
    },
    2: {
      why: 'Instant visual feedback from shooting is the most satisfying mechanic in any space shooter. This is the moment the game feels alive.',
      mistake: 'Creating one laser per keyPressed event with no delay. Holding the key floods the list with hundreds of bullets per second.'
    },
    3: {
      why: 'A grid of aliens is your first real 2D data structure. Getting the spacing right makes the game look polished immediately.',
      mistake: 'Hard-coding alien count without a spawn gap. Aliens overlap on small panels. Calculate positions from grid index times cell size.'
    },
    4: {
      why: 'Bullet-alien collision is the core loop of the game. Nailing it makes every shot satisfying and every miss meaningful.',
      mistake: 'Continuing to check a bullet after it already hit an alien. Use break or a flag to stop the inner loop once a hit is confirmed.'
    },
    5: {
      why: 'Scaling difficulty keeps players in a flow state - challenged but not overwhelmed. This is the difference between fun and frustrating.',
      mistake: 'Increasing alien speed directly instead of shortening their move timer. Speed changes become unpredictable. Reduce the timer interval each wave.'
    },
    6: {
      why: 'A polished game-over screen with a restart button respects the player\'s time and encourages them to try one more time.',
      mistake: 'Restarting by calling main() again. Create an initGame() method that resets all state cleanly - speed, positions, lists and score.'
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
