/* cpp-platformer-workshop-extras.js  -  Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The player rectangle on a solid ground is the foundation every platformer mechanic builds on. Defining the player as a simple object with x, y, width and height means every other system (gravity, collision, animation) can read and write those same four properties.',
      mistake: 'Drawing the player without storing its position in variables. If you hardcode the draw coordinates, you have no way to move the character. Always store the position in <code>player.x</code> and <code>player.y</code> and draw from those.'
    },
    2: {
      why: 'Gravity is just adding a downward velocity every frame. Without a floor check, the player falls off the screen. Applying <code>player.vy += gravity</code> then <code>player.y += player.vy</code> in the right order is the entire physics engine for a platformer.',
      mistake: 'Adding gravity inside the jump condition. Gravity should apply every frame unconditionally. If you only add gravity when the player is not jumping, the character will hover at peak jump height instead of arcing back down.'
    },
    3: {
      why: 'Jumping sets a negative vertical velocity. The player shoots upward, gravity decelerates them, they pause at the apex, then fall. This parabolic arc comes entirely from the interaction of a one-time velocity set and per-frame gravity -- no special "jump physics" needed.',
      mistake: 'Allowing the player to jump while already in the air (infinite jump). Add a boolean <code>player.onGround</code> flag and only allow jumping when it is true. Set it to false when the jump starts and back to true when landing is detected.'
    },
    4: {
      why: 'Platform collision is a bounding box overlap test: if the player rectangle intersects a platform rectangle and the player was above it last frame, land them on top. Storing the previous Y position lets you distinguish falling-onto from falling-through.',
      mistake: 'Snapping the player to the top of a platform without checking which side the collision came from. The player will also "land" when jumping into the bottom of a platform from below. Check that <code>prevY + height &lt;= platform.y</code> to only land from above.'
    },
    5: {
      why: 'Coins are collected by the same AABB check used for platforms. Marking a coin as collected removes it from the draw and collision loop. Incrementing a score counter on collection is the entire coin system -- simple data, simple rules.',
      mistake: 'Removing coins from the array immediately by splicing inside the loop. Array splice inside a for loop changes the indices mid-iteration, skipping every other coin after a removal. Use an alive flag and filter the array after the loop ends.'
    },
    6: {
      why: 'A win condition (collect all coins) and a restart function (reset all positions and states) close the game loop. The restart function does not need to reload the page -- just reassign the same starting values to every variable and the game is fresh.',
      mistake: 'Reloading the page to restart. <code>location.reload()</code> works but drops all state and flickers. Write a dedicated <code>resetGame()</code> function that resets player position, coin states and score, and call it on restart.'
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
