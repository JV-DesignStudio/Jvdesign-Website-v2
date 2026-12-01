/* my-first-cpp-game-extras.js  -  Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The catcher is just a rectangle with an x position. Drawing it immediately gives you something visible and confirms your canvas dimensions and coordinate system are correct before you write a single line of movement logic. Start simple: position, width, height, colour.',
      mistake: 'Setting the catcher width to a large value like 200 to make testing easier, then forgetting to reduce it later. A wide catcher makes the game trivially easy. Set it to a reasonable gameplay width (80-100px) from the start.'
    },
    2: {
      why: 'Keyboard movement listens for <code>keydown</code> and <code>keyup</code> events to set a "held" boolean. The game loop moves the catcher each frame based on that boolean -- not by a jump each keypress. This is how smooth input works in every real game: event updates state, loop reads state.',
      mistake: 'Moving the catcher directly inside the keydown handler. The catcher will stutter because keydown fires at the OS key-repeat rate (slow at first, then fast), not at frame rate. Use held booleans and move in <code>requestAnimationFrame</code>.'
    },
    3: {
      why: 'Falling stars are objects with x, y and vy properties. Spawning them on a timer (not every frame) and moving them down each frame is the repeating-object pattern used in every shoot-em-up, rhythm game and endless runner. Removing them when they leave the screen keeps the array from growing forever.',
      mistake: 'Storing stars in an array but never removing them when they fall below the canvas. After a few minutes the array contains thousands of off-screen objects that are still being updated and drawn, slowing the game to a halt.'
    },
    4: {
      why: 'Catching is an AABB overlap check between the catcher rectangle and each star rectangle. When caught, remove the star and increment the score. The "miss" condition fires when a star passes below the catcher without being caught -- the same removal logic, just without the score increment.',
      mistake: 'Only checking if the star\'s centre point is inside the catcher. A star that clips the edge of the catcher looks like it was caught but registers as a miss. Use full rectangle overlap: check all four edges of the star against all four edges of the catcher.'
    },
    5: {
      why: 'Lives and score are just integer variables decremented or incremented on specific events. Displaying them with <code>ctx.fillText</code> each frame keeps the HUD in sync automatically. Game over fires when lives reach zero -- guard the update loop with a boolean flag so nothing continues to run.',
      mistake: 'Drawing the lives counter inside the star loop. If there are no stars on screen, the lives text will not be drawn. Draw all HUD elements unconditionally at the end of the draw phase, independent of any game object loops.'
    },
    6: {
      why: 'Polish -- larger stars, speed ramps, a colour change on game over -- is added last because it depends on working mechanics. Increasing fall speed every 10 catches is a one-line change (<code>if (score % 10 === 0) starSpeed += 0.5</code>) that makes the difficulty curve without any extra code architecture.',
      mistake: 'Applying speed increase inside the spawn function instead of on the catch event. If stars spawn at a fixed interval, more stars appear over time regardless of player skill. Tie difficulty to the score so skilled players face harder challenges, not just patient ones.'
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
