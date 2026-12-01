/* roblox-sim-lockdown-3-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A <strong>Tool</strong> in Roblox is a special object that players can hold and equip. Using a Tool for the Gauntlet (rather than a plain Part) gives you built-in Activate/Deactivate events  -  no need to wire mouse click detection yourself. The Handle Part inside the Tool defines the grip point and the physics anchor.',
      mistake: 'Trying to make a "weapon" by attaching a Script directly to a Part and listening for click events. This works for simple interactions but misses the Tool benefits: inventory system, arm animation, equip/unequip logic, and the standard Roblox input pipeline. Use Tool for anything players "hold".'
    },
    2: {
      why: '<strong>Tool.Activated</strong> fires when the player clicks while holding the tool. Using <code>Humanoid:ApplyDescription</code> with a physics impulse, or directly setting the target Humanoid\'s <code>PlatformStand</code> to <code>true</code>, creates the shove effect. Detecting the target with a region check (the tool\'s Handle position + a radius) keeps the shove range tight and fair.',
      mistake: 'Applying the shove force from the client instead of routing it through a RemoteEvent to the server. Client-sided physics changes are only local  -  the target player never actually moves on the server. All physics impulses that affect other players must run on the server.'
    },
    3: {
      why: 'Ranking players by remaining health or survival time and assigning a numeric rank on elimination makes the leaderboard update-free until the round ends. When a player is eliminated, their rank is set and frozen  -  only surviving players continue to rank. This prevents leaderboard churn mid-round.',
      mistake: 'Updating the leaderboard position every second during the round. Frequent leaderboard writes trigger ValueChanged events across all clients, causing network traffic spikes. Update rank only on elimination events, not on a timer.'
    },
    4: {
      why: 'The Final Arena is a grid of numbered tiles. Each tile is a Part with a <strong>ring number</strong> attribute (1 = outermost, N = centre). The ring number tells the shrink script which tiles to destroy first. Using attributes instead of naming conventions (<code>RingPart_1_A</code>) keeps the destruction logic generic  -  it reads the ring number regardless of tile name.',
      mistake: 'Placing arena tiles manually in Studio and naming them by ring number. When the arena size changes, you must rename dozens of parts. Generate the tile grid programmatically with a Script  -  the ring number is computed from position and assigned as an attribute automatically.'
    },
    5: {
      why: 'The arena shrinks by destroying ring N tiles every few seconds, using a looping <code>task.wait</code> and incrementing the ring counter. This creates the closing-ring tension. The speed of shrink (seconds per ring) is a tunable value  -  faster at the end of the round forces confrontation.',
      mistake: 'Destroying all tiles simultaneously at a certain time rather than ring by ring. All-at-once removal means a lag spike as dozens of parts are destroyed together and no progressive tension. Destroy one ring per tick spread across several seconds.'
    },
    6: {
      why: 'Showing the champion and publishing follows the same pattern as any game\'s win screen: listen for the last-player-standing event, display their name, award prizes, then restart the loop. Publishing lets the world see the game  -  Roblox\'s social feed drives organic discovery when friends play.',
      mistake: 'Hard-coding "Player1 Wins!" as the win message instead of reading the actual winner\'s <code>Player.Name</code>. If the game ever runs with a real audience, the winner is never the person you expected. Always read the value dynamically.'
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
