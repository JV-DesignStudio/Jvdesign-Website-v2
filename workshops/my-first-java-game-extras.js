/* my-first-java-game-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Java runs on every operating system without recompiling, which means your game works on Windows, Mac and Linux the moment it compiles. The object-oriented model - classes, objects, methods - is the same mental model you will use in Unity, Godot and every other engine.',
      mistake: 'Putting all game logic in the main method. The main method should only create the game object and call start. Everything else - the loop, input, drawing, entities - belongs in separate classes. One method doing everything is impossible to debug.'
    },
    2: {
      why: 'Each episode builds on the last, introducing one new concept through a game you can play. The platformer teaches the game loop and gravity. Breakout teaches arrays. The RPG ties everything together. Finishing the series in order means each new concept has real context.',
      mistake: 'Copying code without typing it. Muscle memory for syntax matters more than it seems. Typing an if statement fifty times is how it stops feeling foreign. Read the step, close the guide, type it from memory, then check.'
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
