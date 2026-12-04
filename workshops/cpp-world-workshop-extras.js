/* cpp-world-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'C++ is the language that runs most commercial game engines and AAA games. Learning to build games in C++ directly - without an engine layer - shows you exactly what an engine does for you, and makes every engine you use later feel less like magic.',
      mistake: 'Trying to build everything in one giant file. Split the game into logical units from the start: one file for the window and loop, one for each game object. It is much easier to fix a bug in a 60-line file than to find it in 600 lines.'
    },
    2: {
      why: 'Each episode in this series introduces one new programming idea through a game you can actually play. Pong teaches the loop. Snake teaches data structures. Platformer teaches physics. Building the idea inside a game means you remember it because you felt it working.',
      mistake: 'Skipping episodes because the game looks simple. The game is simple on purpose - the complexity is in the concept being introduced. Pong\'s game loop and Snake\'s data structure show up in every game you will ever write.'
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
