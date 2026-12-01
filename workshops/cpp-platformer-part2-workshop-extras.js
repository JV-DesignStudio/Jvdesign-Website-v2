/* cpp-platformer-part2-workshop-extras.js  -  Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Extracting enemy behaviour into a class makes it reusable and testable. The class holds its own x, y, velocity and alive state. The main game loop calls <code>enemy.update()</code> and <code>enemy.draw()</code> without caring how the enemy moves internally -- this separation is what lets you have ten different enemy types with one loop.',
      mistake: 'Naming the enemy class the same as the player object. If both are called <code>Entity</code> or <code>Character</code>, the second definition overwrites the first in JavaScript. Use distinct names like <code>Player</code> and <code>Enemy</code>.'
    },
    2: {
      why: 'Stomping an enemy (landing on its top) is the same AABB check used for platforms, filtered to only fire when the player is above and falling. Setting the enemy\'s alive flag to false and giving the player a small upward bounce creates the satisfying pogo mechanic in one block of code.',
      mistake: 'Triggering damage in both the stomp check and the general body-contact check. If the player lands on an enemy and the stomp check runs first, but the body-contact damage check runs in the same frame, the player takes damage on the same frame they stomp. Run stomp first with an early return.'
    },
    3: {
      why: 'A scrolling camera shifts every drawn object by an offset calculated from the player\'s position. No objects move -- only their draw coordinates change. Keeping the player in the horizontal centre (or left-centre) of the screen gives the feeling of exploring a large world without storing a large world.',
      mistake: 'Moving the actual object coordinates instead of using a camera offset. If you subtract the camera from enemy.x, the enemy\'s logical position changes every frame, breaking collision. Store camera as a pure draw offset; never modify object positions with it.'
    },
    4: {
      why: 'Spikes are static hazards: if the player overlaps one, they die or restart from the last checkpoint. A checkpoint saves the player\'s spawn position and resets it on death. This is the simplest possible save system -- one variable -- and it makes hard sections feel learnable rather than punishing.',
      mistake: 'Placing the checkpoint respawn at the top of the spike, inside the spike\'s hitbox. The player will respawn directly on the spike and die in a loop. Offset the respawn position left of or above the checkpoint, clear of all hazards.'
    },
    5: {
      why: 'Storing levels as data (arrays of platform coordinates, enemy positions, coin locations) separates content from code. Switching levels becomes loading a new data array -- the draw and collision logic stays identical. This is how every commercial platformer stores its levels.',
      mistake: 'Hardcoding level 2 as a copy of the level 1 draw function with different numbers. Any change to how platforms are drawn now requires editing two functions. Store both levels as data arrays and use one shared draw function.'
    },
    6: {
      why: 'Polish -- particle effects, screen shake, sound -- comes last because it depends on working mechanics. Screen shake is a draw offset nudge applied for a few frames. Each polish feature can be wrapped in a boolean flag so you can toggle it off during debugging.',
      mistake: 'Adding screen shake by modifying <code>player.x</code> and <code>player.y</code>. This warps the player\'s actual position and breaks collision. Apply shake as a temporary canvas transform (<code>ctx.translate(shakeX, shakeY)</code>) inside the draw phase only.'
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
