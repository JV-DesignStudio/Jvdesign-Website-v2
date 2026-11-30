(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'The car and road setup establishes the visual language of the game. A top-down racer with a scrolling road is a classic pattern for introducing transform-based movement without physics complexity.',
      mistake: 'Drawing the car below the road layer. In Godot and most 2D engines the last thing drawn appears on top. Draw the road first, then the car, so the car appears to drive on the road.'
    },
    2: {
      why: 'Steering a car feels different from moving a character because the car has a heading (the direction it faces) that changes independently of movement. This step teaches you angular velocity -- the foundation of every vehicle in every game.',
      mistake: 'Applying left-right input directly to position.x instead of to the car\'s rotation. The car slides sideways like a crab instead of turning, which breaks the steering feel entirely.'
    },
    3: {
      why: 'The moving road creates the illusion of speed without the car ever leaving the screen. This technique -- moving the background rather than the player -- is used in endless runners, bullet-hell shooters and side-scrollers worldwide.',
      mistake: 'Moving the road without resetting it when it scrolls off screen. The road scrolls out of view after a few seconds, leaving an empty background. Reset the road\'s y-position when it reaches the bottom boundary.'
    },
    4: {
      why: 'Obstacles test the player\'s reflexes and create tension. The spawner pattern used here -- spawn at the top, move down, remove when off screen -- is exactly how bullet-hell games, endless runners and tower defence waves work.',
      mistake: 'Never removing obstacles once they pass the bottom of the screen. The obstacle array grows forever, the game slows down, and the collision checks run against hundreds of off-screen objects.'
    },
    5: {
      why: 'Crash detection closes the feedback loop: take a risk, suffer a consequence. Without it, players can ignore all obstacles and the racing feel is lost. The same collision pattern is reused for pickups and power-ups in the next step.',
      mistake: 'Using a pixel-perfect collision check instead of a bounding-box check. Pixel-perfect is expensive and usually not needed; a simple rectangle overlap check gives accurate-enough results at a fraction of the cost.'
    },
    6: {
      why: 'A lap timer gives the player a goal to beat: not just survive, but survive faster. Personal bests drive replayability in racing games far more effectively than leaderboards, because they give every player a winnable target.',
      mistake: 'Starting the timer before the first input or before the game is fully loaded. Start the timer on the first steering input or on a "GO!" countdown so the first lap time is always fairly measured.'
    },
    7: {
      why: 'The take-home card plans your first real Godot change. Even something small -- adjusting car speed or the obstacle spawn rate -- gives you a concrete goal for your first session in the full editor.',
      mistake: 'Writing a vague goal like "make it harder." Write a specific number: "change car_speed from 200 to 300" or "spawn an obstacle every 0.8 seconds instead of 1.2."'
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
