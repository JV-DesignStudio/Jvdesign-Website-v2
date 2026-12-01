/* cpp-tower-part1-workshop-extras.js  -  Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Waypoints are just an ordered array of (x, y) coordinates. The path is the data; enemies will follow it by moving toward each waypoint in turn. Storing the path as data instead of hardcoding movement logic means redesigning the level is just editing an array.',
      mistake: 'Drawing the path as a visual decoration only without storing the waypoints as data. If the path exists only as canvas draw calls, enemies have no data to follow. Always define waypoints as an array of objects first, then draw from that array.'
    },
    2: {
      why: 'Each enemy tracks which waypoint it is currently heading toward. Moving toward that waypoint by normalising the direction vector and multiplying by speed is the core of all path-following AI. When the enemy is close enough to the current waypoint, advance the index to the next one.',
      mistake: 'Advancing to the next waypoint only when the enemy exactly hits the waypoint coordinates. With floating-point positions the enemy may never be exactly at a waypoint. Use a distance threshold: if distance to waypoint is less than speed, snap to the waypoint and advance.'
    },
    3: {
      why: 'The placement preview snaps to the nearest grid cell on mouse move. Showing the tower "ghost" before placing it lets the player see coverage before committing. Storing the grid as a 2D array of booleans makes occupied-cell checks O(1).',
      mistake: 'Placing towers on cells that overlap the path. Enemies walk grid cells that belong to the path, and a tower on those cells makes the game unwinnable. Keep a separate "is path cell" array and prevent placement on those cells.'
    },
    4: {
      why: 'Towers cost gold to place, and enemies drop gold when they reach the end (or die in later steps). The economy creates decisions: spend now on a weak tower or save for a strong one. Tracking gold as a single integer and gating all purchases behind an affordability check is the whole economy.',
      mistake: 'Deducting gold before checking if the player can afford the tower. If the gold check is in the wrong order, the player can go negative. Always check <code>gold &gt;= cost</code> before deducting, and only deduct on a successful placement.'
    },
    5: {
      why: 'Each tower has a range radius. Drawing a range circle on hover tells the player what coverage they are buying. The targeting query loops all enemies and picks the one that has advanced furthest along the path -- the most urgent threat.',
      mistake: 'Drawing range circles for every tower every frame even when not hovering. This clutters the screen with overlapping circles. Only draw the circle for the tower the mouse is over, using a hover index variable set during the mouse-move handler.'
    },
    6: {
      why: 'The lives counter decrements each time an enemy reaches the end of the path. When lives reach zero, the game ends. Balancing the starting gold, enemy count, and lives is what transforms a tech demo into a playable game -- the economy must put the player in real jeopardy.',
      mistake: 'Setting lives too high (20+) for the first playtest. The game will feel trivial and you will not notice balance problems. Start with 3-5 lives so every leaked enemy matters, then adjust upward if needed.'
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
