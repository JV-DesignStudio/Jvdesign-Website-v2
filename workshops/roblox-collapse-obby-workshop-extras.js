/* roblox-collapse-obby-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The Glitch World uses a palette of dark backgrounds with bright accent colours per world (e.g. World 1 = cyan, World 2 = magenta, World 3 = red). Planning the three worlds on paper before building prevents scale mismatches and ensures the transitions between worlds feel intentional rather than jarring.',
      mistake: 'Jumping straight into building without a world map. When you add the collapse mechanic in step 4, you will need to know exactly where World 1 ends and World 2 begins. A rough sketch (even on paper) saves significant rework.'
    },
    2: {
      why: 'Each world is a <strong>Model</strong> (World1, World2, World3) containing all its platforms. Using <code>CollectionService:AddTag(part, \u0027World1\u0027)</code> on each Part in a world makes it easy to destroy all parts of that world at once using <code>CollectionService:GetTagged(\u0027World1\u0027)</code> and looping the results.',
      mistake: 'Putting all three worlds in a flat list in Workspace with no grouping. When the collapse logic runs, it needs to destroy \u0027World 1 only\u0027. Without grouping (a Model or CollectionService tag), the script has no reliable way to identify which parts belong to which world.'
    },
    3: {
      why: 'Coins use a <strong>Script</strong> with <code>Part.Touched</code> → check Humanoid → add to leaderstats → destroy Part. Relics (rarer pickups) can store a higher value in an Attribute (<code>Part:SetAttribute(\u0027Value\u0027, 10)</code>), so the same collection script works for both by reading the attribute value.',
      mistake: 'Using coin-specific variable names in the script (<code>coinValue = 1</code> hard-coded). When you add relics worth 10, you must write a second script. Use an Attribute on the Part to store the value  -  one generic collection script then handles all pickup types.'
    },
    4: {
      why: 'The 30-second collapse wall is a vertical plane of Parts that moves forward (CFrame tween) at a steady speed. If a player is behind the wall when it reaches their platform, the platform is destroyed. Using <code>TweenService</code> with <code>EasingStyle.Linear</code> ensures constant speed with no acceleration at the ends.',
      mistake: 'Making the collapse wall too fast or too slow. Playtest with both and time how long it takes for a player to reach the next safe zone. The wall speed should create tension but always give a skilled player just enough time  -  roughly 20 - 25 seconds to cross each section.'
    },
    5: {
      why: 'Crumbling platforms start as full-opacity Parts. When a player stands on them (<code>Touched</code> event + debounce), a script tweens <code>Transparency</code> from 0 to 1 over 2 seconds, then destroys the Part. Cloning the Part from a template and re-spawning it after 5 seconds keeps the section replayable on the same run.',
      mistake: 'Using <code>BasePart.Transparency</code> animation without also setting <code>CanCollide = false</code> at the right moment. If CanCollide stays true while Transparency reaches 1, the platform is invisible but still solid  -  the player stands on air. Set CanCollide = false at the same time Transparency reaches 1.'
    },
    6: {
      why: 'Enemies are <strong>Models</strong> with a Humanoid, HumanoidRootPart and a patrol Script that tweens between two waypoints using CFrame. When a player enters the enemy\u0027s detection radius (<code>(playerPos - enemyPos).Magnitude < 15</code>), the enemy changes direction toward the player for a few seconds then resumes patrol.',
      mistake: 'Giving enemies direct control over the player\u0027s Humanoid (setting Health = 0 immediately on contact). This feels instant and unfair. Instead, trigger a knockback effect and brief invincibility window  -  the standard action-game approach that makes contact feel impactful without being frustrating.'
    },
    7: {
      why: 'Power-ups are <strong>Parts</strong> with a <code>Touched</code> Script that apply a timed effect. Boost sets <code>Humanoid.WalkSpeed = 32</code> for 5 seconds then resets. Trampoline increases jump power. Pause Time uses a <code>RemoteEvent</code> to pause all enemy and collapsing-platform Scripts for 3 seconds. Each has a cooldown (a BoolValue flag).',
      mistake: 'Applying power-ups directly from a LocalScript. LocalScript changes to WalkSpeed or JumpPower are overridden by the server in multiplayer  -  other players still see the character moving at the default speed. Apply movement stat changes from a Script on the server.'
    },
    8: {
      why: 'Timer UI is a <strong>TextLabel</strong> in a ScreenGui updated from a <strong>LocalScript</strong> every frame via <code>RunService.RenderStepped</code>. Glitch effects are achieved by randomly offsetting the TextLabel position by ±3 pixels every 0.1 seconds using a tweened UIStroke. The same glitch effect can be applied to the whole screen\u0027s ColorCorrectionEffect.',
      mistake: 'Using <code>while true do task.wait(1) end</code> in a LocalScript to update the timer. This gives 1-second resolution and misses rendering frames. For smooth countdown timers, use <code>RunService.Heartbeat</code> and subtract elapsed time each frame.'
    },
    9: {
      why: 'Win and lose screens are <strong>ScreenGui</strong>s set to Enabled = false by default. A <code>RemoteEvent</code> fires from the server when the player reaches the finish or falls behind the collapse wall, and a LocalScript enables the matching GUI. Including a <strong>retry button</strong> that calls <code>TeleportService:TeleportToPlaceInstance</code> keeps players engaged.',
      mistake: 'Using Kick() to send the player out of the game on a loss. Kicking disconnects the player entirely  -  they must reload from scratch. Instead, teleport them back to the start SpawnLocation and reset their progress values so they can try again instantly.'
    },
    10: {
      why: 'Sound adds enormous atmosphere: a ticking clock loop that speeds up as the collapse wall approaches, a crumble sound when platforms fall, and a victory jingle. All ambient sounds should be <strong>looped</strong> Sounds parented to <code>workspace</code> so they are positional, while UI sounds are non-positional Sounds in a LocalScript.',
      mistake: 'Adding sounds after the game is built and trying to synchronise them with events that already fire. Build sound hooks into each system as you create it  -  a crumble script should include the sound trigger from the start. Retrofitting audio is tedious and easy to miss.'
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
