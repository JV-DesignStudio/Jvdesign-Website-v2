/* java-platformer-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Gravity is the foundation of every platformer. Every jump and landing depends on getting this variable-velocity model right from the start.',
      mistake: 'Adding gravity as a fixed pixel nudge per frame. Use a velocityY variable instead so gravity accumulates naturally and falls feel weighty.'
    },
    2: {
      why: 'Jump feel is what players remember most. A properly clamped jump height with velocity makes the game joyful to control.',
      mistake: 'Allowing the player to jump again mid-air. Track an isOnGround boolean and only accept jump input when it is true.'
    },
    3: {
      why: 'Platform collision separates your movement axes - getting this right means no sticky walls and no falling through floors.',
      mistake: 'Checking X and Y collision together in one block. The player gets stuck on platform edges. Check Y first, resolve it, then check X.'
    },
    4: {
      why: 'Collectibles give movement purpose. Every coin becomes a micro-goal that keeps players engaged and exploring the level.',
      mistake: 'Removing coins from the list while iterating over it. Use an Iterator or collect indices to remove after the loop finishes.'
    },
    5: {
      why: 'Enemies turn a movement demo into a real game by creating risk and forcing players to make decisions about every jump.',
      mistake: 'Checking player-enemy overlap without accounting for approach direction. Use a stomp check - only kill enemies when falling onto them.'
    },
    6: {
      why: 'A camera that follows the player lets you build levels far larger than the screen, expanding the world dramatically.',
      mistake: 'Translating the entire graphics context without reversing it for the HUD. Score and lives scroll off with the world. Save and restore the transform.'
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
