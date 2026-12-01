/* cpp-tower-part2-workshop-extras.js  -  Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Towers firing is a cooldown pattern: each tower stores a timer, decrements it every frame, and fires when the timer hits zero then resets it. Separating "find target" from "fire at target" lets you change either behaviour independently -- homing towers, burst towers, and sniper towers all reuse the same fire trigger.',
      mistake: 'Firing a new bullet every frame without a cooldown. The tower will spawn hundreds of bullets per second, the game slows to a crawl, and each bullet has almost no travel time. Always gate firing behind a cooldown timer.'
    },
    2: {
      why: 'Homing bullets update their direction every frame toward the current enemy position. This means they cannot miss -- they are guaranteed hits. The tradeoff is that homing bullets feel less satisfying to watch and can be gamed by fast enemies. Giving them a turn-speed limit makes them dodge-able.',
      mistake: 'Storing the target by reference and not checking if the target is still alive each frame. When the enemy dies, its reference becomes a dead object with undefined position. Always check that the target is still alive before using its coordinates, and find a new target if it is not.'
    },
    3: {
      why: 'The wave system controls the pacing of the game. Sending enemies in waves with a countdown between them gives the player time to build and think. Tracking wave number and enemy count per wave as data (an array of wave objects) makes adding new waves trivial.',
      mistake: 'Spawning all enemies at once from a timer interval. This creates a steady stream with no breathing room. Use a wave spawn queue: a list of enemies to spawn with per-enemy delays, plus a longer gap between waves.'
    },
    4: {
      why: 'Tower upgrades are just changing the values on an existing tower object -- increase damage, decrease cooldown, expand range. Storing upgrade level as an integer index into an upgrades array keeps the data clean. Showing the upgrade cost and stat change before purchase is good UX and comes free if your data is structured.',
      mistake: 'Creating an entirely new tower object for each upgrade level. The original tower\'s ID, position and accumulated fire history are lost. Mutate the existing tower object in place: <code>tower.damage = upgrades[tower.level].damage</code>.'
    },
    5: {
      why: 'The boss is an enemy with a large health pool and special visuals. Health bars drawn as two overlapping rectangles (background and foreground scaled by health fraction) are the standard. The boss reaching the end deducts multiple lives at once to signal its threat.',
      mistake: 'Drawing the health bar using <code>ctx.fillRect</code> with a negative width when health goes below zero. A negative width is a canvas error. Clamp the health fraction: <code>Math.max(0, health / maxHealth)</code> before multiplying by bar width.'
    },
    6: {
      why: 'A victory screen on the final wave and a defeat screen when lives hit zero close the game loop. Showing the final score (wave reached, gold remaining, enemies stopped) gives the player a number to beat on the next run, which is the entire replay motivation for a tower defence.',
      mistake: 'Continuing to run the game loop after game over. Enemy spawning, bullet movement and tower targeting will keep running off-screen, consuming CPU. Add an <code>if (gameOver) return;</code> guard at the top of the update function.'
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
