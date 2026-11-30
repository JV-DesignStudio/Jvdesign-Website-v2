(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'The player-ground relationship is the foundation of every 2D platformer. Getting the collision layer and CharacterBody2D set up correctly here means every future movement feature works on a solid base instead of fighting the physics engine.',
      mistake: 'Placing the player and ground on the same collision layer. If they share a layer they can pass through each other. The player should be on its own layer and the ground on another, then set them to detect each other.'
    },
    2: {
      why: 'Smooth left-right movement depends on reading input every physics frame and setting velocity directly. The velocity-based approach works naturally with Godot\'s move_and_slide, which handles wall collisions for you.',
      mistake: 'Updating the position directly (position.x += speed) instead of setting velocity.x. Direct position changes bypass the physics engine and cause the player to clip through walls instead of sliding along them.'
    },
    3: {
      why: 'Gravity and jumping are what make a platformer feel like a platformer. The on-the-floor check before allowing a jump prevents double-jumping (unless you want it) and gravity applied to velocity is the standard pattern across Unity, Unreal and Godot.',
      mistake: 'Applying gravity every frame including when the player is on the floor. This makes the player stick harder than expected and prevents small slopes from registering as ground. Use is_on_floor() to skip gravity when grounded.'
    },
    4: {
      why: 'Coin collection introduces the Area2D-body-entered signal pattern that you will use for every pickup, trigger zone and damage area in every Godot game you ever make. Learning it on coins makes it automatic for the harder cases later.',
      mistake: 'Connecting the signal in the script with connect() but forgetting to also set the monitoring property to true on the Area2D. Without monitoring enabled, the signal never fires even though the connection exists.'
    },
    5: {
      why: 'A patrolling enemy is your first example of autonomous AI. The turn-at-wall pattern (check for a wall, flip the direction) is a simple finite state machine -- the same concept scales up to bosses with multiple states.',
      mistake: 'Detecting the wall and immediately flipping direction without moving the enemy away from the wall first. The enemy stays touching the wall, flips every frame, and vibrates in place instead of turning.'
    },
    6: {
      why: 'A win condition and a restart give the player a complete loop: attempt, outcome, try again. Without restart the player has to manually reload the page, which breaks immersion and means you cannot test your game without refreshing.',
      mistake: 'Loading the scene with get_tree().reload_current_scene() before resetting all state variables. Some singletons or autoload nodes persist across reloads, so resetting them manually before reloading is safer.'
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
