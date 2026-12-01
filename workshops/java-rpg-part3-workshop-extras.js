/* java-rpg-part3-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Dialogue boxes are the voice of your world. A reusable DialogBox class means every NPC can speak without duplicating code.',
      mistake: 'Rendering dialogue directly in paintComponent without a flag. The dialogue flickers because it redraws every frame. Use a dialogActive boolean.'
    },
    2: {
      why: 'A quest log organises goals so players always know what to do next, turning aimless wandering into purposeful exploration.',
      mistake: 'Using a boolean flag per quest. A Quest object with a status field scales to dozens of quests without code changes or extra variables.'
    },
    3: {
      why: 'Lock-and-key puzzles teach players that items have power beyond combat - the simplest and most satisfying form of world gating.',
      mistake: 'Checking inventory by object reference instead of item type. A newly created Key never matches the door\'s check. Compare item names or IDs.'
    },
    4: {
      why: 'A multi-phase boss rewards the skills players built across all three parts. Enrage mechanics add urgency and make the climax memorable.',
      mistake: 'Triggering enrage every time HP drops below the threshold. The boss attacks stack uncontrollably. Use a boolean enraged flag set only once.'
    },
    5: {
      why: 'A proper ending sequence tells players their journey mattered and makes the whole game memorable - never skip the ending.',
      mistake: 'Using Thread.sleep() to pause before the credits. It freezes the UI thread completely. Use a javax.swing.Timer delay instead.'
    },
    6: {
      why: 'Reflecting on the skills you gained cements them in memory and shows you how far you have come as a developer.',
      mistake: 'Skipping this step and jumping straight to the next project. Take five minutes to list three things you can now build that you could not before.'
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
