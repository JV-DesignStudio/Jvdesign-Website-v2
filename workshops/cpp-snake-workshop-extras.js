/* cpp-snake-workshop-extras.js  -  Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Snake\'s world is a grid. Storing the head as a grid cell (column, row) and drawing it as a pixel rectangle makes all future collision checks trivial -- comparing two integers instead of two floating-point rectangles. The grid abstraction is the core design decision for the whole game.',
      mistake: 'Using floating-point pixel coordinates for the snake head instead of integer grid cells. When you later check if the head equals a food cell, floating-point rounding will cause the comparison to fail even when they look aligned on screen. Keep everything in grid units.'
    },
    2: {
      why: 'Snake moves by advancing the head one cell in the current direction every tick. The key insight is that the direction variable only changes on input, but movement happens on a fixed timer. Separating input (continuous) from movement (discrete ticks) is what creates Snake\'s characteristic grid-locked feel.',
      mistake: 'Applying input immediately to <code>head.x</code> and <code>head.y</code> without buffering. If the player presses Down while moving Right, then quickly presses Up in the same frame, the snake reverses 180 degrees and hits itself. Buffer input and apply it at the start of each movement tick.'
    },
    3: {
      why: 'Growing the snake is storing the history of past head positions. Each tick, unshift the new head position onto the front of an array and pop from the back -- the tail naturally disappears. When food is eaten, skip the pop for one tick and the snake is one cell longer.',
      mistake: 'Using a copy of the entire segment array for growth detection. Instead, use a simple <code>grow</code> counter: increment it on food eaten, check it each tick, and decrement it instead of popping when it is greater than zero. Much simpler than tracking the array length difference.'
    },
    4: {
      why: 'Wall collision is a single bounds check: if head.x is less than 0 or greater than the grid width, game over. This is O(1) -- it never gets slower no matter how long the snake is. Many Snake variants allow wrapping through walls instead; both are equally simple to implement.',
      mistake: 'Checking for wall collision using pixel coordinates after converting from grid. The mismatch between grid units and pixel units can cause the death check to trigger one cell early or late. Keep wall checks in grid units: <code>head.col &lt; 0 || head.col &gt;= COLS</code>.'
    },
    5: {
      why: 'Self-collision checks whether the head\'s grid position matches any body segment. Using <code>Array.some()</code> iterates the body array and returns true as soon as a match is found -- no manual loop needed. This is the most expensive check in Snake and justifies the grid abstraction that makes it fast.',
      mistake: 'Including the last tail segment in the self-collision check. That segment is about to be removed (it moves each tick), so if the head reaches that cell the same tick the tail leaves it, it is not actually a collision. Skip the last segment in the check, or run removal before collision detection.'
    },
    6: {
      why: 'Score is simply the snake\'s length minus the starting length. Displaying the high score (stored in localStorage) gives the player a goal to beat across sessions. Speed increases every few points by reducing the timer interval -- classic Snake difficulty scaling with zero extra logic.',
      mistake: 'Increasing speed by increasing the movement amount per tick. This breaks the grid alignment -- the snake starts moving fractional cells. Increase speed by decreasing the tick interval instead: shorter timer, same one-cell-per-tick movement.'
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
