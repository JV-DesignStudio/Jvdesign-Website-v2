/* roblox-simulator-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A simulator world typically has a main island with zones that unlock as the player progresses. Using distinct <strong>biome colours</strong> and terrain textures per zone (grass → desert → snow) gives players a visual progress map without any UI. Setting <strong>Workspace.StreamingEnabled = true</strong> lets the server load only nearby terrain for better performance.',
      mistake: 'Building the entire unlockable world visible from the start. Players see everything they can\u0027t yet reach, which feels like a wall rather than a horizon. Occlude later-game zones behind terrain features (hills, fog) so discovery feels earned.'
    },
    2: {
      why: 'Leaderboard stats use <code>player.leaderstats</code> (a Folder of IntValues/NumberValues) which the Roblox engine reads automatically for the built-in scoreboard. Creating the leaderstats in <code>PlayerAdded</code> on a Script in <strong>ServerScriptService</strong> ensures every player gets them on join.',
      mistake: 'Creating leaderstats inside a LocalScript. The local leaderstats update only on that player\u0027s screen. The global Roblox leaderboard reads server-side values only. Always create leaderstats on the server in a Script.'
    },
    3: {
      why: 'A clickable coin uses a <strong>ClickDetector</strong> (child of the coin Part) with a Script that listens to <code>ClickDetector.MouseClick:Connect(function(player) ... end)</code>. Each click increments <code>player.leaderstats.Coins.Value</code>. The ClickDetector\u0027s <code>MaxActivationDistance</code> limits the click range to prevent cross-map clicking.',
      mistake: 'Using <code>Touched</code> instead of ClickDetector for a \u0027click to collect\u0027 mechanic. Touched fires when any Part touches the coin, including the floor, other coins, and the player\u0027s character  -  it fires repeatedly and uncontrollably. ClickDetector fires only on deliberate player mouse click.'
    },
    4: {
      why: 'The egg is a visual Part or Model with a ProximityPrompt. When the player holds the prompt, a Script checks if the player has enough coins (<code>leaderstats.Coins.Value >= eggCost</code>), deducts the cost and sets a <code>player:SetAttribute(\u0027HasPet\u0027, true)</code> flag. The egg Model can tween-scale from 0 to 1 on purchase for a satisfying pop.',
      mistake: 'Making the egg free or skipping the cost check entirely. The whole point of a simulator is the progression loop: click → earn → spend → unlock. Without a cost gate, the pet spawn step becomes pointless and players have nothing to work toward.'
    },
    5: {
      why: 'The pet appears by cloning a pet Model from <strong>ServerStorage</strong> and parenting it to the player\u0027s character. A <strong>Script</strong> inside the pet Model runs a follow behaviour: each heartbeat it lerps the pet\u0027s CFrame toward the HumanoidRootPart + an offset (<code>CFrame.new(2, 0, 0)</code>). The pet is destroyed on <code>PlayerRemoving</code> or when the player resets.',
      mistake: 'Keeping the pet Model in Workspace and moving it toward the player via CFrame. When the player moves fast, the pet teleports rather than smoothly following. Use <code>TweenService</code> or lerp each frame for smooth movement, and move the pet to the character hierarchy so it respawns correctly.'
    },
    6: {
      why: 'The coins GUI uses a <strong>ScreenGui</strong> with a TextLabel parented to StarterGui. A <strong>LocalScript</strong> listens to <code>leaderstats.Coins.Changed</code> and updates the label. Adding a brief <strong>TweenService</strong> animation (the label scales up slightly then back) on each coin collection makes the UI feel reactive and rewarding.',
      mistake: 'Polling the coin count every 0.1 seconds with a while loop in a LocalScript. <code>Changed</code> events fire only when the value actually changes  -  a polling loop runs constantly even when nothing happens, wasting CPU. Always use event-driven updates for reactive UIs.'
    },
    7: {
      why: 'The upgrade shop uses a <strong>ScreenGui</strong> with a Frame per upgrade. Each frame shows the current level, cost and benefit. A <strong>RemoteEvent</strong> fires from the client (buy button clicked) to the server, which validates the purchase (re-checks the player has enough coins server-side) and applies the upgrade (increases click multiplier stored as an Attribute).',
      mistake: 'Applying the purchase directly in the client (LocalScript) without a server-side validation step. A client can send false RemoteEvent data  -  always re-validate purchase conditions on the server before deducting coins or granting upgrades.'
    },
    8: {
      why: 'Coin pop animations use a <strong>BillboardGui</strong> that appears above a coin when collected, tweens upward and fades out. Creating it from a template stored in <strong>ReplicatedStorage</strong> (clone + position + tween + destroy) keeps the visual effect lightweight. Each pop should auto-destroy after 1 second.',
      mistake: 'Creating the pop animation with a Script in ServerScriptService. The animation is purely cosmetic  -  only the collecting player needs to see it. Trigger it via RemoteEvent from the server to the specific client, then run the tween from a LocalScript on that player\u0027s screen only.'
    },
    9: {
      why: 'DataStore uses <code>game:GetService(\u0027DataStoreService\u0027):GetDataStore(\u0027PlayerData\u0027)</code>. Save a Lua table (<code>{coins=100, petLevel=2}</code>) under the player\u0027s UserId. Load on <strong>PlayerAdded</strong>, save on <strong>PlayerRemoving</strong> and every 60 seconds. Wrapping in <code>pcall</code> handles DataStore failures gracefully.',
      mistake: 'Storing individual IntValues in separate DataStore keys instead of one table. If a player has 10 stat values, that is 10 DataStore calls on every load/save  -  each call counts against the per-server rate limit. Bundle all values into one table and make one call.'
    },
    10: {
      why: 'Decoration makes the simulator feel like a world, not a prototype. Add <strong>trees</strong> (Part trunk + sphere leaves), animated water (tween a Part\u0027s UV offset), a custom SkyBox in Lighting and ambient particles near the coin spawners. These are all visual-only and can be added without touching any game logic.',
      mistake: 'Skipping decoration and publishing a grey-box prototype. Players compare your simulator to the most polished ones on the platform. Even basic colour-coding, a sky gradient and a few trees dramatically increases perceived quality and time spent in the game.'
    },
    11: {
      why: 'Before publishing, run a full playthrough: click to 100 coins, buy the egg, check the pet follows, buy an upgrade, leave and rejoin to confirm DataStore loaded correctly. Set the game to <strong>Public</strong> and add a game icon and thumbnail  -  they are the first impression and directly affect click-through rate.',
      mistake: 'Publishing with the default Roblox icon and no thumbnail. The thumbnail is the most important marketing asset for a Roblox game  -  a custom image showing your pet simulator in action will consistently outperform the default grey icon.'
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
