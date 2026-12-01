/* java-rpg-part2-workshop-extras.js - Boot.dev-beater INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A Monster class that mirrors your Hero class means battle logic works consistently for every enemy type you add to the game.',
      mistake: 'Copy-pasting Hero fields into Monster. Consider a shared Character base class instead so shared methods like takeDamage() live in one place.'
    },
    2: {
      why: 'A clear battle screen with both characters visible removes guesswork and builds tension before the first hit lands.',
      mistake: 'Drawing HP bars with hard-coded pixel widths. Calculate width as (currentHP / maxHP) * barWidth so the bar scales correctly as HP changes.'
    },
    3: {
      why: 'Your attack and defence formulas define the difficulty curve of the entire game. Getting them right now saves painful rebalancing later.',
      mistake: 'Applying damage directly without clamping at zero. Negative HP breaks win-condition checks. Use Math.max(0, hp - damage) on every hit.'
    },
    4: {
      why: 'Defend and flee add strategy to combat. Without them every fight is just hammering attack until one side runs out of HP.',
      mistake: 'Applying the defend bonus for two turns by accident. Use a defendActive boolean that explicitly resets at the start of each monster turn.'
    },
    5: {
      why: 'XP and levelling up give players a sense of growth between battles - the core reward loop that makes RPGs feel meaningful.',
      mistake: 'Levelling up inside the XP gain method. Extract a checkLevelUp() call so the trigger is always explicit, readable and easy to test.'
    },
    6: {
      why: 'Respecting a player\'s loss with a proper defeat screen, rather than a silent freeze, maintains trust and encourages another attempt.',
      mistake: 'Ending the game immediately on zero HP. Show the defeat screen and wait for input before returning to the map so the player understands what happened.'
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
