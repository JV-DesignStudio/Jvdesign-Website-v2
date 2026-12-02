/* roblox-corruption-obby-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The Failing Simulation theme is established by the <strong>Lighting</strong> service: set <code>Ambient</code> to a sickly green, <code>OutdoorAmbient</code> to dark, and <code>ClockTime</code> to midnight. Adding a <strong>ColorCorrectionEffect</strong> inside Lighting with <code>Saturation = -0.4</code> gives the whole world a corrupted greyscale tint.',
      mistake: 'Setting atmosphere effects before the geometry is built. Lighting changes make the viewport dark and hard to build in. Build the level first, then tweak Lighting at the end when you can judge the full effect.'
    },
    2: {
      why: 'The Neon World uses Parts with <strong>Material = Neon</strong> and a palette of cyan/purple/pink. Neon parts glow even without additional PointLights. Keeping all structural parts the same colour and only varying accent parts creates a cohesive sci-fi aesthetic without overwhelming the player.',
      mistake: 'Using too many Neon colours at once. When every Part is a different glowing colour, the scene looks like random noise. Pick two or three accent colours and use them consistently across the whole level.'
    },
    3: {
      why: 'Data Shards are small floating Parts with a <strong>ClickDetector</strong> and a Script that fires a <code>RemoteEvent</code> when clicked. Storing the shard count in <code>player.leaderstats.Shards</code> (an IntValue) means the built-in leaderboard shows each player\u0027s progress automatically.',
      mistake: 'Using <code>ClickDetector.MouseClick:Connect</code> inside a LocalScript. The shard count will only update on the clicking player\u0027s client  -  it won\u0027t save or be visible to other players. Put the shard increment logic in a Script on the server.'
    },
    4: {
      why: 'Self-destructing platforms use a <strong>Script</strong> that starts a timer when <code>Touched</code> fires. After 1 - 2 seconds (<code>task.wait(1.5)</code>), the Part\u0027s <code>Transparency</code> tweens to 1 and then it is destroyed. Cloning the Part from ReplicatedStorage and re-spawning it after a few seconds keeps the section replayable.',
      mistake: 'Destroying the Part immediately on touch. The player has no reaction time and the destruction feels unfair. A short delay (1 - 2 seconds) of flashing before destruction is the standard design pattern  -  it telegraphs the event and gives skilled players a chance to dash off.'
    },
    5: {
      why: 'The Corruption Zone is a region (a large transparent Part with <code>CanCollide = false</code>) that triggers a persistent screen effect when entered. Using a <strong>Part.Touched</strong> → RemoteEvent → LocalScript to toggle a <strong>ColorCorrectionEffect</strong> inside the player\u0027s Camera creates the in-zone visual.',
      mistake: 'Applying the corruption effect globally (to Lighting) instead of per-player (Camera). If you change Lighting, all players see the effect even outside the zone. For player-specific effects, always use an effect inside <code>workspace.CurrentCamera</code> from a LocalScript.'
    },
    6: {
      why: 'Corrupted Obstacles are standard kill bricks with added flair: a <strong>ParticleEmitter</strong> (green sparks), a <strong>Sound</strong> (electrical hum) and a randomly rotating <code>CFrame</code> set by a tween. Combining the visual, audio and motion cues makes the hazard feel alive and thematic.',
      mistake: 'Adding too many particle emitters at once. Each ParticleEmitter has a particle budget  -  too many in one place cause frame-rate drops. Keep particle emitters sparse (one or two per obstacle cluster) and set low <code>Rate</code> values (5 - 15 particles/sec).'
    },
    7: {
      why: 'The corrupted screen effect is a <strong>ScreenGui</strong> with a full-screen Frame set to a semi-transparent green, plus a <strong>UIGradient</strong> to fake scan lines. Toggling this GUI from a LocalScript via <code>RemoteEvent</code> gives the client-side visual without touching the server or other players.',
      mistake: 'Using a <code>SurfaceGui</code> on a Part in front of the camera instead of a ScreenGui. SurfaceGuis are attached to world-space Parts and move with the camera only if you parent them to the HumanoidRootPart  -  which is fragile. ScreenGui is always screen-aligned, which is what you want.'
    },
    8: {
      why: 'A speed timer uses a <strong>os.clock()</strong> timestamp stored when the player reaches the start, and a subtraction when they reach the finish. Displaying it as a TextLabel in a ScreenGui with <code>:format(\u0027%.2f\u0027, elapsed)</code> shows two decimal places. Storing the best time in a DataStore lets it persist between sessions.',
      mistake: 'Starting the timer on the server instead of the client. Server-side timers add network latency to the reading and can jitter. For a display-only speedrun timer, record the start time on the server for anti-cheat but update the display label from a LocalScript using <code>os.clock()</code>.'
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
