(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'A grid is a 2D array of cells. Learning to build and address a grid here gives you the data structure behind tile maps, inventory systems, battle grids and match-3 boards. The pattern is the same in every genre.',
      mistake: 'Confusing row and column order. Grid[row][col] is correct -- row is the y-axis index and col is the x-axis index. Swapping them causes the grid to render transposed (flipped diagonally) in a way that is hard to spot.'
    },
    2: {
      why: 'Picking up and acting on a click is how every puzzle game handles player input. The pattern here -- get click position, convert to grid coordinates, change state, redraw -- is the core interaction loop of tile-based games.',
      mistake: 'Forgetting to redraw the grid after changing a cell\'s state. The data updates but the display does not, so the player sees no change and thinks the click did nothing.'
    },
    3: {
      why: 'Match detection is the win condition. Learning to scan a 2D array for a pattern here is the same logic used in Sudoku validators, chess check detection and line-clear logic in Tetris clones.',
      mistake: 'Checking matches immediately after a click before the state has fully updated. If the flip animation or state change is asynchronous, the match check runs on stale data. Check after the state is confirmed.'
    },
    4: {
      why: 'A move counter creates stakes. Without it, players can solve the puzzle by trial and error with no cost. With it, every move matters, difficulty increases naturally, and you have a score to compare and improve.',
      mistake: 'Incrementing the move counter before confirming the move is valid. If you count invalid clicks (cells that cannot be flipped), the counter rises faster than it should and the puzzle feels unfair.'
    },
    5: {
      why: 'The win screen closes the loop for the player. It confirms success, shows the move count, and gives a clear next action. Without it, players often do not realise they have won, especially in a puzzle where the goal is subtle.',
      mistake: 'Triggering the win check on every cell state change including the shuffle at the start. Add a flag (gameStarted = true) after the first valid player move so the initial random state cannot accidentally match and show the win screen immediately.'
    },
    6: {
      why: 'Shuffle and restart let players try the puzzle again without reloading the page. It also teaches you Fisher-Yates shuffling, the standard algorithm for randomising arrays, which appears in card games, quiz question order and level generation.',
      mistake: 'Shuffling the grid visually (swapping displayed values) without shuffling the underlying data array. The display looks shuffled but the match-check logic still uses the old data, causing instant wins or mismatches.'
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
