/* scratch-quiz-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The question display is the whole interface of a quiz game. Clear, readable text on a clean background makes or breaks the player experience.',
      mistake: 'Writing question text directly in a say block. Use a variable for the question so you can swap in any question from a list without rewriting the script.'
    },
    2: {
      why: 'Accepting an answer by click or key press makes the quiz accessible to everyone - mouse users and keyboard users alike.',
      mistake: 'Using Scratch\'s built-in ask and wait for user input. It creates an ugly text box. Use sprite click or key press events with preset answer sprites instead.'
    },
    3: {
      why: 'Instant right or wrong feedback tells players whether their answer was correct before they forget what the question was.',
      mistake: 'Showing feedback for a fixed time with wait seconds. The feedback duration depends on reading speed. Wait for a click or key press to continue instead.'
    },
    4: {
      why: 'A per-question timer creates pressure and prevents players from looking answers up. It is the most common mechanic that separates quiz apps from real quiz games.',
      mistake: 'Running one global timer for the whole quiz. Run a separate timer variable for each question so the clock resets cleanly when the next question appears.'
    },
    5: {
      why: 'A running score visible during the quiz keeps players motivated and lets them track their progress question by question.',
      mistake: 'Storing score as a list position rather than a variable. A simple score variable that increments on correct answers is easier to display and reset.'
    },
    6: {
      why: 'A results screen showing the final score and a replay option gives players a satisfying end point and encourages them to beat their own score.',
      mistake: 'Ending on the last question\'s feedback screen. Switch to a dedicated results backdrop with the final score large and clear, so the end feels different from the game.'
    }
  };
  var _orig = window.renderSteps;
  if (typeof _orig === 'function') {
    window.renderSteps = function () { _orig.apply(this, arguments); injectInsights(); };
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
    if (explain) { explain.parentNode.insertBefore(div, explain.nextSibling); }
    else { card.appendChild(div); }
  }
})();
