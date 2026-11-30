(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'The core loop of every idle game is a single interaction that produces a resource. Getting the click-to-score mechanic working first gives you something satisfying to build on -- every later feature multiplies this one thing.',
      mistake: 'Connecting the click signal to a function that does not update the displayed score. The counter increments internally but the player sees nothing change, which feels like a bug.'
    },
    2: {
      why: 'Passive income is what makes idle games work when the player is away. The timer-based increment pattern you write here appears in almost every game that has health regeneration, XP trickle, or resource gathering.',
      mistake: 'Using delta time incorrectly by multiplying the per-second rate by the raw delta value instead of accumulating it. The result is a rate that changes with frame rate.'
    },
    3: {
      why: 'Automation transforms a clicker into an idle game. The auto tapper teaches you how game objects can act independently of player input -- the same pattern drives enemy AI, spawners, and timers.',
      mistake: 'Starting the auto tapper before the player has bought it. If the passive income starts immediately, there is no sense of progression and the upgrade feels meaningless.'
    },
    4: {
      why: 'A shop is a decision space. Even with one item, it teaches players to plan: "do I buy now or save up?" The UI also shows you how to conditionally enable and disable buttons based on game state.',
      mistake: 'Letting the player buy when they cannot afford it. Always check that the resource total is greater than or equal to the cost before deducting; negative balances break the economy and confuse players.'
    },
    5: {
      why: 'Upgrades are the core progression loop. Faster tappers reward players for investing resources, which drives the cycle of clicking, buying and watching numbers grow faster. Without this the game has no midgame.',
      mistake: 'Applying the speed multiplier to the wrong variable. If you change the display rate but not the actual income rate (or vice versa) the upgrade appears to work but has no real effect.'
    },
    6: {
      why: 'A rare bonus event creates a moment of excitement in a genre that is mostly watching numbers. The golden biscuit teaches you about probability (Math.random), timed events, and conditional rewards.',
      mistake: 'Spawning the golden biscuit every frame by checking a random number each tick. The correct approach is to roll once at a fixed interval, not once per frame, otherwise it appears almost constantly.'
    },
    7: {
      why: 'The take-home card commits your design to paper before you close the browser. Naming the one upgrade you will add in the real Godot editor turns an abstract idea into a plan you will actually follow.',
      mistake: 'Skipping this step because "I will remember." You will not. Write down one specific number to change and one feature to add before you close the tab.'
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
