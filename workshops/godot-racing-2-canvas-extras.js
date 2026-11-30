(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'AI opponents transform a solo race into a competition. Even simple AI that follows a fixed path with slight randomness feels alive to the player. This step teaches you how to model entities that have their own goals and move independently.',
      mistake: 'Placing all AI opponents at the same start position and speed. They will drive as a single pack the whole race. Give each one a slightly different starting x-position and a small random speed variation so they spread out naturally.'
    },
    2: {
      why: 'AI movement needs to feel believable without being perfect. If the AI always takes the ideal line, players can never win; if it is too random, it looks broken. A small random wobble applied to the steering is the standard technique for "rubber band" racing feel.',
      mistake: 'Setting AI speed to exactly the same value as the player\'s maximum speed. The player can never pull ahead because any lead is immediately erased. Set the AI\'s normal speed slightly below the player\'s maximum so skill wins races.'
    },
    3: {
      why: 'Power-up spawning introduces randomness and upheaval to the race order. The spawner pattern here -- periodic placement at random positions -- is the same technique used for item boxes in Mario Kart and health packs in battle royale games.',
      mistake: 'Spawning power-ups at a fixed rate without checking how many are already on track. The screen can fill with uncollected power-ups. Cap the maximum number on track at any time before spawning another.'
    },
    4: {
      why: 'A boost effect makes power-ups feel rewarding. Speed is doubled for a few seconds then returns to normal -- a temporary state change. This teaches you timer-based state resets, which are used for power-ups, invincibility frames and cooldowns everywhere.',
      mistake: 'Applying the boost multiplier on top of an already-boosted speed if the player grabs two power-ups quickly. Cap the speed at the boost maximum and restart the timer instead of stacking multipliers.'
    },
    5: {
      why: 'Drifting gives skilled players a movement advantage. It is a great example of separating the visual rotation (how the car looks) from the actual movement direction (where it goes) -- the gap between the two is what creates the drift feel.',
      mistake: 'Applying full friction immediately when the drift key is released. The car stops sliding instantly, which feels wrong. Gradually reduce the lateral velocity over several frames so the drift bleeds off smoothly.'
    },
    6: {
      why: 'A minimap and finish line complete the game loop. The minimap solves the "where am I?" question for the player in a race that is bigger than the screen, and the finish line gives a clear goal. Together they transform a demo into a playable game.',
      mistake: 'Drawing the minimap at full scale in a small area. Scale the positions by dividing by the track width and height so the entire track fits inside the minimap bounds, not just the visible section.'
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
