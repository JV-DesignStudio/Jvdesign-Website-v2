/* java-rpg-part1-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Your Hero class is the template for every character in the game. A clean structure now means far less rewriting when you add monsters and NPCs.',
      mistake: 'Storing hero stats as loose variables scattered across the class. Group them inside the Hero constructor so methods can read and change them together.'
    },
    2: {
      why: 'A working inventory makes items real. Without it you can describe items but players can never interact with them or feel the reward of picking them up.',
      mistake: 'Using a fixed-size array for inventory. A List<Item> expands dynamically as more items are added and simplifies the add and remove logic.'
    },
    3: {
      why: 'A tile map separates what the world looks like from how the world works - the foundation of every 2D RPG ever made.',
      mistake: 'Drawing tiles with hard-coded screen positions. Use tileSize * col and tileSize * row so the entire grid redraws correctly from the data alone.'
    },
    4: {
      why: 'Smooth tile-by-tile movement tied to arrow keys gives the classic RPG feel that players instantly recognise from their favourite games.',
      mistake: 'Moving the hero on keyPressed without checking the destination tile first. The hero walks through walls. Always validate the target tile before moving.'
    },
    5: {
      why: 'A chest that rewards exploration is one of the oldest and most satisfying game interactions, teaching players that curiosity pays off.',
      mistake: 'Checking chest collision at the hero\'s center pixel. Use a tile-based proximity check instead for consistent and forgiving pickup range.'
    },
    6: {
      why: 'A heads-up display turns raw data into readable feedback. Saving lets players leave and return without losing the progress they worked for.',
      mistake: 'Saving inside actionPerformed every timer tick. Only write to storage when state actually changes to avoid performance hits.'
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
