/* roblox-obby-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Roblox Studio opens with a default baseplate. The <strong>Explorer</strong> panel (top-right) shows every object in the game, and the <strong>Properties</strong> panel lets you edit them. Getting familiar with these two panels is the foundation of every future Roblox project  -  they never go away.',
      mistake: 'Starting to build before anchoring the baseplate. If the baseplate is not <strong>Anchored</strong>, physics can send it falling when you playtest. Always confirm Anchored = true in Properties before placing anything on top.'
    },
    2: {
      why: 'A <strong>SpawnLocation</strong> is a special Part that tells Roblox where to place each player on join. Its <code>TeamColor</code> and <code>AllowTeamChangeOnTouch</code> properties control respawn logic. Putting it at the very start of the obby ensures players always restart from the beginning after falling.',
      mistake: 'Using a plain Part as a spawn instead of a SpawnLocation. Players will still spawn somewhere, but Roblox chooses a random location. Only a SpawnLocation Part tells the engine exactly where to put each player.'
    },
    3: {
      why: 'The first section teaches the core loop: jump, dodge, land. Using <strong>contrasting materials</strong> (Neon bricks for safe, SmoothPlastic for unstable-looking) gives players instant visual feedback. Keeping the first few platforms generously wide reduces frustration and builds confidence before the difficulty ramps.',
      mistake: 'Making the first section too hard. Players who fail in the first 30 seconds quit. The opening 3 - 5 platforms should be impossible to miss  -  save the challenge for section 2 onwards.'
    },
    4: {
      why: 'A kill brick is just a Part with a <strong>Script</strong> that fires on <code>Touched</code>. When a character touches it, the script calls <code>character:FindFirstChild(\u0027Humanoid\u0027).Health = 0</code>. Setting the Part\u0027s <strong>Material</strong> to Neon and colour to orange or red signals danger visually before the player even reads a label.',
      mistake: 'Forgetting to check that the touched object is actually a player character. The <code>Touched</code> event fires for ANY Part that touches the brick  -  including other bricks when they fall. Always check for <code>Humanoid</code> before dealing damage.'
    },
    5: {
      why: 'Moving platforms use a <strong>Script</strong> with a <code>while true do</code> loop that tweens the Part\u0027s CFrame back and forth using <code>TweenService:Create</code>. Setting <code>Part.Anchored = true</code> and moving by CFrame (not physics) keeps the motion perfectly predictable. Players can then time their jumps consistently.',
      mistake: 'Moving the platform with BodyPosition or a physics constraint instead of CFrame tween. Physics-based movement jiggles and drifts over time. For predictable timing that learners can practice, always tween the CFrame directly on an Anchored Part.'
    },
    6: {
      why: 'A jump pad launches the player by setting <code>Humanoid.JumpPower</code> temporarily, or by directly adding an upward impulse to the <strong>HumanoidRootPart</strong> via <code>:ApplyImpulse</code>. Using a <code>Touched</code> event with a <code>debounce</code> (a boolean that blocks re-firing for 1 second) prevents the pad from firing multiple times in one jump.',
      mistake: 'Applying the jump force from a LocalScript. The force runs only on the jumping player\u0027s client  -  if you later add anti-cheat or remote mechanics, server-side forces are more robust. Use a Script in the Part and apply the impulse server-side.'
    },
    7: {
      why: 'The finish checkpoint uses a <strong>Script</strong> with <code>Touched</code> that fires a <code>RemoteEvent</code> to the client, triggering a win screen GUI. Using Roblox\u0027s built-in <strong>Checkpoint</strong> (a SpawnLocation set to <code>Neutral</code>) lets players respawn at the finish area instead of the start if they quit and rejoin.',
      mistake: 'Using a plain ProximityPrompt for the finish instead of a Touched event. ProximityPrompts require the player to press a key  -  if they just run through, nothing happens. Touched fires automatically, which is the right feel for an obby finish line.'
    },
    8: {
      why: 'Before publishing, test with <strong>Play Solo</strong> (one client) and <strong>Local Server</strong> (simulates multiple players). The <code>File → Publish to Roblox As…</code> dialog sets the game name, description and thumbnail. Setting the <strong>Place</strong> to Public lets friends find and play it immediately.',
      mistake: 'Publishing without playtesting the full course. It is easy to forget one kill brick that is not Anchored and falls at runtime, breaking the course. Always run a full test from Start to Finish before publishing.'
    },
  };

  function injectAllFoldouts() {
    document.querySelectorAll('.step-card[data-step]').forEach(function (card) {
      var stepNum = parseInt(card.getAttribute('data-step'), 10);
      var d = INSIGHTS[stepNum];
      if (!d) return;
      var body = card.querySelector('.step-body');
      if (!body) return;
      if (body.querySelector('.step-insights')) return;
      var anchor = body.querySelector('.quiz-gate') || body.querySelector('.concept-fill') ||
        body.querySelector('.order-challenge') || body.querySelector('.code-challenge') || body.querySelector('.tf-round');
      var html = '<div class="step-insights">' +
        (d.why ? '<details class="step-insight step-insight--why"><summary><span class="si-icon">&#x1F4A1;</span><span class="si-label">Why does this work?</span></summary><p>' + d.why + '</p></details>' : '') +
        (d.mistake ? '<details class="step-insight step-insight--mistake"><summary><span class="si-icon">&#x26A0;&#xFE0F;</span><span class="si-label">Common mistake</span></summary><p>' + d.mistake + '</p></details>' : '') +
        '</div>';
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      if (anchor) body.insertBefore(tmp.firstChild, anchor);
      else body.appendChild(tmp.firstChild);
    });
  }
  document.addEventListener('DOMContentLoaded', injectAllFoldouts);
})();
