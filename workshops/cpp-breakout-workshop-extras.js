/* cpp-breakout-workshop-extras.js  -  Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Paddle and input are the first thing to build because they are the only part the player controls directly. Getting keyboard response working immediately lets you verify that your event listeners fire and your movement constants feel right before adding any other objects.',
      mistake: 'Moving the paddle with <code>+=</code> using a large step value like 20. The paddle will visibly jump across the screen. Start with 5-6 units per frame; adjust once everything is working and you can judge the feel.'
    },
    2: {
      why: 'The ball bouncing off top and side walls is just one rule: invert the matching velocity component when the ball reaches an edge. A single moving ball with wall bounce is enough to test that your game loop, draw calls, and variable updates are all wired correctly.',
      mistake: 'Letting the ball escape off the bottom before you have written the lose condition. Add a temporary "reset ball to centre" block below the top/side bounce so you can keep testing without the game breaking every few seconds.'
    },
    3: {
      why: 'Paddle-to-ball collision is an AABB (rectangle overlap) test. Adding spin based on where the ball hits the paddle -- left edge angles it left, right edge angles it right -- gives the player control over direction and makes the game strategic rather than random.',
      mistake: 'Applying spin by multiplying bvx directly. If the ball is already moving left and you multiply by a negative spin factor, it may accidentally reverse to positive and head right. Always use the absolute value of bvx times the spin direction, or cap the result.'
    },
    4: {
      why: 'The brick grid is a 2D array of objects, each holding position, colour and an alive flag. Using a nested loop to both create and draw bricks keeps the code compact. Only drawing bricks where the alive flag is true is the entire visibility system.',
      mistake: 'Hardcoding brick positions by hand. With 5 rows and 8 columns that is 40 coordinate pairs. Use two nested for loops to calculate each brick x and y from row/column index, padding, and brick size.'
    },
    5: {
      why: 'Brick collision checks whether the ball rectangle overlaps any alive brick. Setting the brick\'s alive flag to false removes it visually and from future collision checks. No array splice needed -- the draw loop skips it, the collision loop skips it.',
      mistake: 'Continuing to check the same brick after it has been hit. Without a <code>break</code> or early return inside the collision loop, the ball can destroy multiple bricks in one frame and pass straight through a row. Break out of both loops after the first hit each frame.'
    },
    6: {
      why: 'The win condition is simply when every brick\'s alive flag is false. The lose condition triggers when the ball passes the bottom edge. Adding a restart function that reinitialises all bricks, the ball, and the score closes the game loop completely.',
      mistake: 'Checking for win on every frame by looping all bricks. For 40 bricks this is fine, but it is cleaner to decrement a live brick counter when a brick is destroyed and check if the counter reaches zero -- O(1) instead of O(n) every tick.'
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
