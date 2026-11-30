(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'Every Godot game starts with a scene and a node tree. Placing your Player and Coin nodes now gives you a mental map of the whole game -- everything that follows just adds behaviour to these nodes.',
      mistake: 'Setting position values before you understand the coordinate system. In Godot (200, 200) is the centre of a 400x400 canvas; if you use 0,0 the sprite starts in the top-left corner and players wonder if the game broke.'
    },
    2: {
      why: 'Input is the first thing players notice. Getting movement right before adding any other feature means you can test everything else with a playable character, not just a static sprite.',
      mistake: 'Checking one key at a time with separate if-else blocks instead of reading all four at once. The result is that diagonal movement is impossible because only the last key wins.'
    },
    3: {
      why: 'Rotating to face the direction of movement is what separates a shape sliding around from a character that feels alive. It is one line of maths (atan2) but it makes the whole game feel intentional.',
      mistake: 'Applying rotation before updating position, so the arrow always lags one frame behind. Update velocity and position first, then rotate based on the new direction.'
    },
    4: {
      why: 'A trail is visual feedback that answers "where have I been?" for the player without any extra UI. It also teaches you how ring buffers work -- the trail array grows to a fixed size then overwrites old entries.',
      mistake: 'Pushing to the trail array every single frame without a size limit. The array grows forever, the game slows down, and older trail points are never cleared.'
    },
    5: {
      why: 'Collision detection is the heart of almost every game mechanic -- not just coins but enemies, walls, pickups and triggers all use the same distance-check pattern you write here.',
      mistake: 'Using strict equality (px === coin.x) instead of a distance check. Sprites move in floating-point steps so they almost never land exactly on a coin\'s position.'
    },
    6: {
      why: 'A win condition gives the player a reason to keep going. Without it, collecting coins does nothing and the game feels pointless. The gameWon flag also shows you how to gate all further input once a goal is reached.',
      mistake: 'Checking score every frame inside the draw loop without a flag. Once the win screen shows, the game keeps running underneath it and the player can keep collecting nothing.'
    },
    7: {
      why: 'The rainy day card is your design document for the real Godot editor. Writing down one change and one addition before you leave the browser locks in a concrete next step, which makes the transition to the full engine far less daunting.',
      mistake: 'Leaving the fields blank or writing "make it better." Specific plans ("change the trail colour to orange", "add a second enemy") are the ones you actually carry out.'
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
