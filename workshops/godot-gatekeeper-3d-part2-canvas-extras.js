(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'Multiple guards transform a solvable puzzle into an emergent challenge. The player must track two independent patrol routes simultaneously, which creates the read-and-react loop that defines stealth games.',
      mistake: 'Placing all guards with the same patrol interval and speed. They quickly sync up into a single moving wall with no gaps. Give each guard a different patrol_time or patrol_speed variable so their routes stay out of phase.'
    },
    2: {
      why: 'Independent patrols are the difference between guards that feel like a wall of enemies and guards that feel like individuals. Separating the patrol data into per-instance variables (not shared constants) is a core object-oriented design practice.',
      mistake: 'Using a global array for patrol waypoints that all guards share. Every guard then visits the same two points in the same order. Each guard needs its own waypoints array defined on its own node.'
    },
    3: {
      why: 'Multiple overlapping vision cones create gaps and blind spots the player must find and exploit. This is what makes stealth levels feel like puzzles to solve rather than obstacles to run past.',
      mistake: 'Setting all vision cones to the same angle and range on every guard. The level becomes a uniform grid of detection with no variety. Vary the cone angle (narrow forward vs. wide peripheral) to create guards with different roles.'
    },
    4: {
      why: 'Distraction items introduce agency: the player can shape the guards\' behaviour. A thrown bottle that redirects a patrol is the same mechanic as a lure in a fishing game or a flare in a combat game -- player-controlled AI manipulation.',
      mistake: 'Having the guard investigate the distraction and then immediately return to its original patrol position. Add a short "investigate" state where the guard lingers at the distraction point for a few seconds before resuming, giving the player time to pass.'
    },
    5: {
      why: 'A detection system with levels (unaware, suspicious, alerted) gives the player feedback and recovery options. Pure binary detection (safe or caught) is frustrating; a suspicion meter lets players know they are pushing their luck.',
      mistake: 'Resetting the suspicion meter to zero the instant the player leaves the guard\'s cone. Suspicion should decay gradually so near-misses still feel consequential and players cannot repeatedly duck in and out of sight.'
    },
    6: {
      why: 'Multiple levels prove your systems are reusable, not one-offs. The same guard, detection and distraction code working in a second level with a different layout confirms your architecture is modular -- a key software engineering principle.',
      mistake: 'Hardcoding level-specific positions and guard counts in the game script. Use Godot\'s scene instancing instead: each level is its own scene with guards and exits placed in the editor, so the game script works without changes in every level.'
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
