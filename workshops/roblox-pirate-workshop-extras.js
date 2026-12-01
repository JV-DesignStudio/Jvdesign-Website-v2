/* roblox-pirate-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A pirate world needs a consistent scale: Roblox\'s default stud is roughly 28 cm, so a ship should be ~40 studs long to feel right. Setting <strong>Workspace.Gravity</strong> to around 50 (half default) makes jumping feel floaty and nautical. Using a <strong>Water</strong> terrain type fills the ocean cheaply without custom scripts.',
      mistake: 'Building everything at the wrong scale  -  tiny ships, giant players, or vast empty seas. Scale early and lock it. Building at the wrong scale and rescaling later breaks all collision boxes and animation offsets. Decide your stud-to-metre ratio in step 1 and stick to it.'
    },
    2: {
      why: 'A good pirate ship has three layers: the <strong>Hull</strong> (UnionOperation of several parts for the curved bottom), the <strong>Deck</strong> (flat Parts the player walks on), and <strong>Masts</strong> with cylinder Parts. Using <code>Model:SetPrimaryPart</code> on the deck makes the whole ship move as one rigid body when you anchor or CFrame the PrimaryPart.',
      mistake: 'Welding ship parts together with WeldConstraints but forgetting to set the PrimaryPart. When you CFrame the ship, Roblox doesn\'t know which part is the reference anchor. Without a PrimaryPart, <code>Model:SetPrimaryPartCFrame</code> throws an error and the ship doesn\'t move correctly.'
    },
    3: {
      why: 'Ship sailing can be driven by <strong>LinearVelocity</strong> (a constraint) on the hull or by modifying the hull\'s <code>AssemblyLinearVelocity</code> each frame. Reading <code>UserInputService</code> for WASD keys and mapping them to ship direction (with the ship\'s lookVector) lets the player steer naturally. <code>AlignOrientation</code> keeps the ship upright on the water.',
      mistake: 'Moving the ship by setting <code>CFrame</code> every Tick instead of using physics. CFrame teleportation bypasses collision  -  the ship walks through islands and other ships. Use BodyVelocity (deprecated) or LinearVelocity so the physics engine handles obstacle response.'
    },
    4: {
      why: 'Cannonballs are <strong>projectiles</strong>: spawn a sphere Part, give it a <code>LinearVelocity</code> in the fire direction, set <code>CanCollide = true</code>, and add a <code>Touched</code> event. When the cannonball touches an enemy ship\'s hull, deal damage and destroy the cannonball. Using <code>task.delay(5, Destroy)</code> removes missed shots automatically.',
      mistake: 'Applying the launch force from the client. The cannonball will appear to launch on the shooter\'s screen but won\'t register hits for other players. All damaging projectiles must be spawned by a ServerScript, optionally using a RemoteEvent to trigger the spawn from client input.'
    },
    5: {
      why: 'Islands are pre-built Models placed at fixed locations (or scattered with a seed-based spawner). Adding a buried treasure (a Part with a <code>ProximityPrompt</code>) gives players a goal. <code>ProximityPrompt.Triggered</code> fires when a player digs  -  a simple reward loop. Variable treasure values on different islands encourage exploration.',
      mistake: 'Making all islands identical. Players explore once and stop. Even small visual differences (a volcano island, a lagoon island, a ruined fort island) dramatically increase engagement time. Vary the island shapes, colours, and reward types.'
    },
    6: {
      why: 'Teams in Roblox use the <strong>Teams</strong> service. Assigning players to Team.Red or Team.Blue on join controls spawn points and leaderboard grouping. A kill leaderboard sorted by crew score (team combined gold) creates a cooperative dynamic. Using <code>TeamService.AutoAssignable</code> balances teams automatically.',
      mistake: 'Tracking crew scores in a Script variable instead of a leaderstat. Script variables are server-only  -  the leaderboard GUI cannot read them. Store scores as <code>player.leaderstats</code> IntValues so the built-in Roblox leaderboard displays them automatically.'
    },
    7: {
      why: 'Polish in Roblox comes from small details: coin collection sound, ship creak ambience, cannon smoke particle, and a compass GUI. Using <code>TweenService</code> for the ship\'s gentle bobbing (a small Y offset sine wave on a timer) adds life without physics overhead. Each polish element should be testable independently.',
      mistake: 'Adding all polish in one pass at the very end. When one effect breaks, debugging is harder because everything changed at once. Add one effect per test cycle  -  confirm it works, then add the next. Smaller changes = faster debugging.'
    }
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
