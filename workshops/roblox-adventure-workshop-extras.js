/* roblox-adventure-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'An island world uses <strong>Terrain:FillBall</strong> or the Terrain brush to sculpt landmasses. Setting <code>Lighting.ClockTime = 10</code>, <code>Lighting.Ambient = Color3.fromRGB(80,80,80)</code> and an Atmosphere Effect with <code>Density = 0.3</code> creates a soft, inviting outdoor feel. Using biomes (grassland, forest, beach, mountain) gives the island visual variety.',
      mistake: 'Making the island too large. A 500×500 stud island for a 14-step tutorial is overwhelming  -  players spend all their time walking and none of it discovering content. Keep the island at 150×150 studs and use height variation (hills, cliffs) rather than horizontal sprawl for a sense of scale.'
    },
    2: {
      why: 'Player stats use the leaderstats folder pattern: <code>Coins</code>, <code>Level</code> and <code>XP</code> as IntValues. When XP reaches a threshold (100 × level), level increments and the threshold scales. Stats are created in a ServerScript on <code>PlayerAdded</code> and loaded from DataStore on the same event.',
      mistake: 'Using global variables to track player stats across scripts. If a Script in ServerScriptService stores <code>playerCoins[player] = 0</code> and a second Script tries to read it, the second Script doesn\u0027t have access to the first\u0027s variables. Store stats in IntValues under the player or in a ModuleScript cache shared by reference.'
    },
    3: {
      why: 'An NPC is a character Model (Rig) with a <strong>Humanoid</strong> and a <strong>Script</strong> that keeps it anchored at its spawn point. The Script also sets up a <strong>ProximityPrompt</strong> above the NPC\u0027s head so players know it\u0027s interactive. Using Roblox\u0027s built-in R15 rig as the base saves hours of custom rigging.',
      mistake: 'Placing an NPC without a Humanoid. The Humanoid is what makes a Model behave as a character  -  without it, the NPC has no health, no animations and no built-in name display. Always use a rig (R6 or R15) as the NPC base.'
    },
    4: {
      why: 'Dialogue GUI is a <strong>ScreenGui</strong> with a <strong>Frame</strong> containing a portrait image, a TextLabel for speech text and \u0027Next\u0027/\u0027Accept Quest\u0027 buttons. It opens via <code>RemoteEvent:FireClient(player)</code> when the player triggers the NPC\u0027s ProximityPrompt. The dialogue text should type out character by character using a coroutine and string.sub.',
      mistake: 'Showing all dialogue at once in one large TextLabel. Reading a wall of text in a game feels like reading a novel. Use typewriter animation (reveal text character by character) and limit each dialogue panel to 2 - 3 short sentences  -  it creates rhythm and keeps players engaged.'
    },
    5: {
      why: 'Collectible crystals are small Parts with a PointLight glow and a Script: <code>Touched</code> → check Humanoid → increment <code>player.leaderstats.Crystals</code> → destroy + play collect sound. Store the total required in a game configuration table so the quest system can read the goal without hard-coding it.',
      mistake: 'Using ClickDetector on crystals instead of Touched. In a 3D adventure game, players expect to walk into collectibles to pick them up (Touched), not click them one at a time (ClickDetector). Match the interaction style to the genre convention.'
    },
    6: {
      why: 'The quest tracker GUI is a <strong>Frame</strong> in a <strong>ScreenGui</strong> that shows active quests. Each quest has a name, description and a progress bar (Frame with scaled X width). A LocalScript updates the bar when <code>leaderstats.Crystals.Changed</code> fires. Completed quests should check with a green tick before clearing.',
      mistake: 'Putting the quest tracker in a Script (server-side). Quest tracker GUI updates must run on the client  -  a Script cannot modify a player\u0027s ScreenGui directly. Use RemoteEvent or leaderstats.Changed signals in a LocalScript for all GUI updates.'
    },
    7: {
      why: 'Quest turn-in uses a ProximityPrompt on the NPC. When triggered, the server checks if quest conditions are met (<code>Crystals >= 10</code>), awards coins and XP, and resets the crystal counter. The item shop is a separate ProximityPrompt that opens a shop GUI with item cards (using a <strong>GridLayout</strong> inside a ScrollingFrame).',
      mistake: 'Opening the item shop from the same ProximityPrompt as quest turn-in. Players who haven\u0027t finished the quest accidentally open the shop. Use separate ProximityPrompts with clear labels (\u0027Turn In Quest\u0027 vs \u0027Open Shop\u0027) even if they are on the same NPC.'
    },
    8: {
      why: 'The boss fight uses a Humanoid NPC with a patrol Script that switches to attack mode when the player is within range. The boss has a health bar (a BillboardGui above its head). Three attack phases (idle → charge → slam) each trigger different particle/sound effects. The player wins by reducing health to 0.',
      mistake: 'Making the boss fight a pure damage race with no mechanic to learn. A boss that just walks toward the player and deals damage is boring. Add one telegraphed attack (a warning animation before slam) that the player must dodge  -  it makes the fight feel skillful rather than random.'
    },
    9: {
      why: 'The win condition checks: quest completed + boss defeated + a final trigger Part (a glowing portal). When all three flags are set on the player (<code>player:GetAttribute(\u0027QuestDone\u0027) and player:GetAttribute(\u0027BossDefeated\u0027)</code>), the portal becomes enterable and the win screen fires. Having multiple required conditions prevents accidental wins.',
      mistake: 'Using only one win condition. A single-condition win (just touch the portal) is too easy to reach accidentally. Multiple conditions create a satisfying checklist and ensure the player has experienced the full content of the workshop before \u0027finishing\u0027.'
    },
    10: {
      why: 'Inventory items are stored as a table attribute (<code>player:SetAttribute(\u0027Inventory\u0027, HttpService:JSONEncode(items))</code>). Each item has an id, name and effect. Equipping an item from the inventory GUI fires a RemoteEvent that applies the effect server-side (e.g. a Potion raises MaxHealth by 20 until the player respawns). Loot tables in a ModuleScript define drop chances.',
      mistake: 'Storing inventory as separate Attributes for each item. If the player can hold 20 items, that is 20 Attributes to manage. Use one JSON-encoded table Attribute and decode it when you need to read it  -  one Attribute, clean structure, easy to extend.'
    },
    11: {
      why: 'DataStore saves: <code>{coins=100, level=3, xp=240, inventory=\u0027[{id:1}]\u0027, questDone=false}</code> as a single table under UserId. Load on PlayerAdded, save on PlayerRemoving and every 120 seconds. Wrapping all DataStore calls in <code>pcall</code> handles rate-limit errors gracefully with a retry after 5 seconds.',
      mistake: 'Saving DataStore on every stat change. A simulator might fire coin changes 10 times per second  -  10 DataStore writes per second per player will immediately hit the write rate limit. Throttle saves to a maximum of once every 30 - 60 seconds for a changed-data autosave.'
    },
    12: {
      why: 'Polish layers: ambient birdsong Sound (looping, global, low volume), wind particles near hilltops, water ripple particles at lake edges, light shafts in Lighting (SunRaysEffect), and idle NPC animations (a looping AnimationTrack on the NPC\u0027s Animator). Each effect adds feel without touching game logic.',
      mistake: 'Adding visual effects that obscure gameplay. A heavy FogEffect that makes enemies invisible, or particles that cover the crystal spawn points, harms the experience. Visual polish should frame and enhance gameplay, never obstruct it.'
    },
    13: {
      why: 'Full playthrough test: spawn → talk to NPC → collect 10 crystals → turn in quest → buy an item → reach the boss → defeat it → enter portal → win screen. Time each section and note where you feel bored or rushed. Adjust enemy patrol speed, crystal density and boss health based on feel, not theory.',
      mistake: 'Only testing the game yourself. You know the map, the item locations and the boss patterns  -  you are the worst tester for your own game. Have someone who has never seen the game try it and watch where they get stuck or confused. Their experience is the product.'
    },
    14: {
      why: 'Publishing: set game to Public, write a description that explains the hook in one sentence (\u0027Collect crystals, fight the boss, escape the island!\u0027), upload a thumbnail showing the boss fight, and set the max players to 10 - 20 for a smooth server experience. Share the game link with friends for immediate feedback.',
      mistake: 'Writing a vague description (\u0027A fun adventure game!\u0027). Players on Roblox make decisions in under 3 seconds based on title, thumbnail and first line of description. Be specific: name the core mechanic and the win condition. \u0027Find 10 crystals and defeat the forest boss to escape the island\u0027 outperforms \u0027fun adventure\u0027.'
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
