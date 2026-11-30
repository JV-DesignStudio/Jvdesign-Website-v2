(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: 'Variables are the memory of your program. Without them, every calculation is a one-time throw-away. Getting the distinction between int, float, String and bool right here prevents hours of type-mismatch bugs later.',
      mistake: 'Declaring a variable as int when you need a float for a speed or position value. GDScript will silently truncate 3.7 to 3, and your sprite will only ever move in whole-pixel jumps.'
    },
    2: {
      why: 'Functions break a program into named, reusable chunks. Without them, every script is one enormous block of code that is impossible to debug. Functions are also how Godot talks to your script -- _ready(), _process() and _physics_process() are all functions Godot calls for you.',
      mistake: 'Putting game logic directly in _process() without defining helper functions. As soon as you add more features, _process() becomes hundreds of lines and you cannot find anything.'
    },
    3: {
      why: 'Loops let you do the same thing to many items without copying and pasting. Spawning coins, checking every enemy, drawing a grid -- any time you have a "for each" situation, a loop is the tool.',
      mistake: 'Modifying the array you are looping over inside the loop. Removing items from a list while iterating it skips elements because the indices shift. Collect items to remove in a separate list, then remove them after the loop.'
    },
    4: {
      why: 'Conditions are the decision-making core of every game. "Is the player touching a wall?", "Has the score reached 100?", "Is the game paused?" -- all of these are if/elif/else checks. Getting them right here makes every future mechanic easier.',
      mistake: 'Using a single = for comparison instead of ==. In GDScript, = assigns a value and == tests equality. Writing if score = 10 is an assignment, not a check, and will cause a parse error.'
    },
    5: {
      why: 'Arrays hold ordered collections (like a list of enemies) and Dictionaries hold key-value data (like a player\'s stats). Together they cover almost every data-storage problem you will meet in game development.',
      mistake: 'Accessing an array index that does not exist. If your array has 5 items, valid indices are 0 to 4. Accessing index 5 crashes the game with an "index out of bounds" error.'
    },
    6: {
      why: 'Signals are Godot\'s event system. Instead of one node reaching into another and calling its functions directly (tight coupling), a signal lets a node broadcast "something happened" and other nodes react. This keeps your code modular and reusable.',
      mistake: 'Emitting a signal that nothing is connected to and wondering why the receiver code never runs. Always check the Node panel\'s signals tab to confirm the connection exists before testing.'
    },
    7: {
      why: 'The take-home card turns what you practised in the browser into a real GDScript file you can open in the Godot editor. Writing one script you want to try (even just changing a variable) gives you a concrete starting point.',
      mistake: 'Trying to rewrite everything at once in the real editor. Pick the single smallest thing you want to change, change only that, press Run and confirm it works before touching anything else.'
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
