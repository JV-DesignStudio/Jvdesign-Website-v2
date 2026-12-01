/* roblox-sim-lockdown-1-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'Roblox Lua scripts live inside <strong>ServerScriptService</strong> for server-side logic and <strong>ReplicatedStorage</strong> for shared code. The <code>Players.PlayerAdded</code> event fires once per new player  -  it is the correct hook for one-time player setup. Keeping the project organised from step 1 means adding new features later never breaks existing ones.',
      mistake: 'Putting all game code in one giant Script inside Workspace. When the script grows, finding the right section is slow and unrelated code runs in the wrong context. Use separate Scripts in ServerScriptService for each major system  -  Match, Lobby, Round  -  from the start.'
    },
    2: {
      why: 'The Lobby is a separate <strong>Place</strong> (or a designated area in the same Place) where players wait safely between matches. Using a <code>TeleportService:TeleportToPlace</code> call moves players atomically  -  everyone lands at the same time. Roblox\'s <code>TeleportOptions</code> can carry data (like team assignment) across the teleport.',
      mistake: 'Moving players by setting <code>RootPart.CFrame</code> instead of using TeleportService. CFrame teleportation bypasses character respawn logic and can place characters inside geometry. Always use TeleportService for cross-place or long-distance moves.'
    },
    3: {
      why: 'The Match Loop runs as one <code>coroutine</code> or <code>task.spawn</code> that steps through states: Waiting → Countdown → Playing → Results → Reset. Using a <strong>single loop</strong> rather than many event bindings means the game state is always predictable  -  the loop is on a known step and cannot skip phases.',
      mistake: 'Triggering phase changes from multiple separate events (player join, timer expiry, kill count) without a central state machine. When two events fire at once, the game can transition twice in one frame  -  players teleport to the lobby while the match is still ticking. Funnel all transitions through the loop\'s state variable.'
    },
    4: {
      why: '<code>task.wait(seconds)</code> pauses the current thread without blocking the entire server. Chaining it inside the loop (<strong>Wait</strong> → update status GUI → <strong>Launch</strong>) creates the countdown with one clean sequence. Using <code>task.wait</code> rather than <code>wait</code> is the modern Roblox approach  -  it schedules exactly, avoiding the old 1/30-second minimum delay.',
      mistake: 'Using a <code>while</code> loop with <code>wait(1)</code> inside a Bindable Event handler instead of <code>task.wait</code> in the main loop. Bindable Events are synchronous  -  a long wait inside them stalls the caller. Use <code>task.spawn</code> or <code>task.delay</code> for deferred timing.'
    },
    5: {
      why: 'A single round function (<code>RunRound()</code>) encapsulates everything: teleport players to map, start timer, detect elimination, return winner. Calling it from the loop keeps the loop readable  -  the loop says WHAT happens (Wait, RunRound, ShowResults, Reset), and RunRound says HOW. Single responsibility makes testing each part in isolation easy.',
      mistake: 'Nesting the entire round logic inside the loop directly. As rounds get more complex (teams, multiple maps, sudden death), the loop function grows to hundreds of lines. Extract each phase into named functions  -  the loop becomes a table of contents for the game\'s flow.'
    },
    6: {
      why: 'Testing with two Roblox clients (Play → Local Server in Roblox Studio) is essential for any multiplayer loop. The local server simulates the real server/client split  -  events that work in single-player sometimes fail in multiplayer because they fire on the wrong side (RemoteEvent not being fired from server to client correctly).',
      mistake: 'Only testing with one player in Play Solo. Many bugs (player count checks, TeleportService, leaderboards) only appear with multiple clients. Always run the final test with the minimum player count the game requires, using Studio\'s "Start Server" feature.'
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
        body.querySelector('.order-challenge') || body.querySelector('.code-challenge') ||
        body.querySelector('.tf-round');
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
