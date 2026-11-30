(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'A well-structured 3D scene hierarchy is the foundation of every 3D Godot project. Getting the Camera3D, Light3D, StaticBody3D floor, and CharacterBody3D player set up in the right parent-child relationships here prevents transform confusion for every step that follows.',
      mistake: 'Nesting the camera as a child of the player node when you want a fixed overhead view. A camera that is a child of the player rotates and moves with the player. For a fixed top-down view, keep the camera as a sibling of the player under the root node.'
    },
    2: {
      why: 'First-person and top-down movement both use the same velocity-based pattern in Godot: read input, set velocity, call move_and_slide. The difference is only which axes you use. Learning this in a top-down context first makes the 3D step feel familiar.',
      mistake: 'Forgetting to call move_and_slide() after setting the velocity. Velocity is a property, not an action -- without move_and_slide the player never actually moves, even if the velocity value is correct.'
    },
    3: {
      why: 'A patrolling guard is your first autonomous AI with a path. The waypoint-loop pattern here (move to point A, then to point B, repeat) is the simplest form of a navigation graph and scales to full NavMesh pathfinding in later projects.',
      mistake: 'Checking if the guard has reached a waypoint by testing position equality. Floating-point positions almost never match exactly. Use a distance threshold (e.g. less than 0.5 units) to trigger the waypoint switch.'
    },
    4: {
      why: 'The vision cone introduces a critical concept: a guard does not need to be psychic. It can only see what is within a shaped area in front of it. The cone is built from a distance check and an angle check -- the same maths used for flashlights, turret fire arcs and line-of-sight in strategy games.',
      mistake: 'Checking vision without accounting for the guard\'s current facing direction. If you only check distance, the guard has 360-degree vision and the game is impossible. The angle check (dot product or atan2) is essential to make the cone behave correctly.'
    },
    5: {
      why: 'Detection converts the vision cone into a game mechanic. The guard transitions from "patrolling" to "alerted" when the player enters the cone -- a two-state finite state machine. This pattern is the backbone of stealth games.',
      mistake: 'Triggering detection the instant any part of the player\'s bounding box overlaps the cone. Add a short "suspicion" delay (0.5 to 1 second) before the guard becomes fully alerted, so near-misses feel tense rather than instant-fail.'
    },
    6: {
      why: 'The escape condition is the win state of the whole stealth loop. It also teaches you how to change scenes in Godot, which is how you transition between levels, menus and game-over screens in every Godot project.',
      mistake: 'Placing the escape zone (Area3D) at a position the player cannot reach without crossing a guard patrol path. Playtest the default guard positions and make sure at least one route to the exit is possible before you call the level done.'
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
