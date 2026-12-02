/* roblox-horror-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A dark maze is built from opaque Parts with <strong>Lighting.Brightness = 0</strong> and <strong>Lighting.Ambient = Color3.fromRGB(0,0,0)</strong>. Making walls slightly taller than a player (5 - 6 studs) prevents them from jumping over. Using a <strong>ColorCorrectionEffect</strong> with <code>Contrast = 0.3</code> deepens shadows without requiring custom shaders.',
      mistake: 'Setting Lighting.FogEnd too close, making walls invisible instead of just dark. Players navigate by seeing the nearest wall  -  if everything is black, the maze becomes trial-and-error rather than tense exploration. Keep FogEnd at 30 - 50 studs so the nearest 2 - 3 corridors are visible.'
    },
    2: {
      why: 'The player torch is a <strong>SpotLight</strong> parented to the character\u0027s HumanoidRootPart via a LocalScript. The SpotLight has <code>Range = 15, Angle = 50, Brightness = 2</code>. Using a LocalScript means only the local player sees their own torch  -  in multiplayer, the torch is visible to others because a SpotLight in Workspace replicates automatically.',
      mistake: 'Parenting the SpotLight to a Part inside the character from a Script (server-side). Server Scripts can add the light, but its position will update with the character on the server and replicate to clients  -  which is actually fine. However, using a LocalScript gives more responsive movement since it updates at the client\u0027s frame rate.'
    },
    3: {
      why: 'Hidden keys are small Parts scattered through the maze, each with a <strong>PointLight</strong> and a subtle glow particle. They use <code>Touched</code> → check Humanoid → increment a NumberValue in the player (e.g. <code>player:SetAttribute(\u0027Keys\u0027, keys + 1)</code>) → destroy Part. A total of 3 keys creates enough tension without excessive backtracking.',
      mistake: 'Making keys so small they are impossible to find. Use PointLight glow and particles to hint at their location  -  finding a barely-visible key is satisfying but finding an invisible one is frustrating. Balance hidden with hinted.'
    },
    4: {
      why: 'The escape door checks whether the player has collected all required keys (<code>player:GetAttribute(\u0027Keys\u0027) >= 3</code>) when they touch the door Part. If not, a GUI message says \u0027You need 3 keys\u0027. If so, the door becomes Transparent and CanCollide = false, and a <strong>RemoteEvent</strong> fires the win screen.',
      mistake: 'Only checking key count when the player first spawns in. The check must run when the player touches the door  -  if the door is not interactive at that moment, players can run through the door area collecting keys and the door never opens. Trigger the check inside a Touched event on the door Part.'
    },
    5: {
      why: 'The ghost is a Model with a semi-transparent Humanoid and a Script that uses <code>Pathfinding Service:CreatePath()</code> to navigate toward the player. When the ghost reaches the player, it fires a RemoteEvent to trigger a game-over screen and respawns the player at the start. Using pathfinding means the ghost navigates the maze correctly.',
      mistake: 'Moving the ghost by directly setting its CFrame toward the player each frame. CFrame teleportation makes the ghost walk through walls. Use PathfindingService so the ghost actually follows the corridors  -  it makes the chase feel genuinely threatening.'
    },
    6: {
      why: 'The countdown timer uses a NumberValue in <strong>ReplicatedStorage</strong> that counts down from 120. A Script decrements it each second with <code>task.wait(1)</code>. A LocalScript watches the value with <code>Changed</code> and updates a TextLabel in the ScreenGui. When it reaches 0, the server fires a RemoteEvent to trigger a loss.',
      mistake: 'Running the timer in a LocalScript. The timer only counts down on the local client  -  if the client lags or the script is interrupted, the server never knows the timer reached zero. Run the authoritative timer on the server and sync the display to the client.'
    },
    7: {
      why: 'The key counter GUI is a TextLabel in a <strong>ScreenGui</strong> that updates whenever the player\u0027s Keys attribute changes. A LocalScript uses <code>player:GetAttributeChangedSignal(\u0027Keys\u0027):Connect(...)</code> to get updates efficiently. Format as \u0027🔑 2 / 3\u0027 to give clear progress feedback.',
      mistake: 'Polling <code>player:GetAttribute(\u0027Keys\u0027)</code> every 0.5 seconds in a while loop. <code>GetAttributeChangedSignal</code> fires only when the attribute actually changes  -  no wasted cycles. Always prefer event-driven updates over polling.'
    },
    8: {
      why: 'Horror depends on audio more than visuals. Add a low ambient hum (looping Sound in Workspace), footstep sounds (Sounds in the character\u0027s HumanoidRootPart triggered by <code>Humanoid.Running:Connect</code>), and a jump-scare sound when the ghost gets within 20 studs. Volume should be calibrated so footsteps are quiet and the jump-scare is loud.',
      mistake: 'Using the same sound file for all audio events. Each sound should be distinct: ambient vs footsteps vs jump-scare need different frequency profiles. Having one loud sound for everything trains players to ignore it.'
    },
    9: {
      why: 'Atmosphere in a horror maze uses <strong>Atmosphere</strong> (Density, Offset, Color) and <strong>BlurEffect</strong> (locked at 2 - 3) inside Lighting. Add cobwebs (thin cylinder Parts with low Transparency), dripping water particles and broken props (tilted Parts with rough SurfaceAppearances) for environmental storytelling.',
      mistake: 'Spending hours on decoration before the core mechanics work. If the ghost doesn\u0027t chase or the door doesn\u0027t open, no amount of atmosphere matters. Finalise all mechanics first, then layer in visual and audio polish.'
    },
    10: {
      why: 'Win and lose screens are <strong>ScreenGui</strong>s set to Enabled = false. A server-fired <code>RemoteEvent</code> (with \u0027win\u0027 or \u0027lose\u0027 as the argument) lets a single LocalScript handle both: check the argument and enable the matching screen. Include a time display on the win screen and a \u0027Try Again\u0027 button.',
      mistake: 'Kicking the player on a loss. Disconnecting players who fail horror games feels punitive and prevents them from sharing the experience. Respawn at the start with keys = 0 and a \u0027The ghost got you!\u0027 message  -  it keeps players trying.'
    },
    11: {
      why: 'Before publishing, run a full playthrough with the lights off and your headphones on. The atmosphere reads completely differently at the designed experience level. Check that the ghost correctly pathfinds through every corridor, that all 3 keys are reachable, and that the door opens reliably.',
      mistake: 'Publishing without testing from the perspective of a first-time player who doesn\u0027t know where the keys are. Have someone else play it cold. If they get lost or bored within 60 seconds without finding a key, add a subtle visual hint (a distant glow, a sound cue) to that key\u0027s location.'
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
