/* roblox-smoothie-shop-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'The smoothie shop layout needs three clear zones: <strong>Customer Area</strong> (where orders appear), <strong>Work Area</strong> (blender and ingredients) and <strong>Cashier Area</strong> (where orders are delivered). Using <strong>contrasting floor colours</strong> per zone gives players instant spatial orientation. Anchoring all Props ensures nothing moves when playtested.',
      mistake: 'Building all three zones as one open area without visual separation. When the game logic refers to \u0027the blender zone\u0027, players don\u0027t know where it is. Use coloured floor tiles, signs or barriers to make each zone\u0027s purpose obvious at a glance.'
    },
    2: {
      why: 'The blender is a Model with a collision Part and a visual cylinder. Ingredient stations are Parts (one per ingredient) with <strong>ProximityPrompts</strong>. When the player holds a prompt, the ingredient name is stored in a table in the player\u0027s leaderstats. Each station has a cooldown after use to prevent spam-collecting.',
      mistake: 'Using Touched events for ingredient collection instead of ProximityPrompts. A player running past a station will accidentally pick up ingredients. ProximityPrompts require deliberate interaction (hold E / hold the button) which matches the intentional workflow of a cooking game.'
    },
    3: {
      why: 'The recipe book is a <strong>ScreenGui</strong> opened by a ProximityPrompt on a book Model. It displays a grid of recipes  -  each recipe shows the required ingredients and reward. Recipe data lives in a <strong>ModuleScript</strong> in ReplicatedStorage so both the server and client can read the same list without duplication.',
      mistake: 'Hard-coding recipe data inside the blender Script. When you add or change a recipe, you must edit the blender Script, the recipe book Script and the order generator Script separately. A central ModuleScript with one recipe table means one edit updates everything.'
    },
    4: {
      why: 'Taking an order uses a <strong>BillboardGui</strong> above an NPC (or a ScreenGui queue panel) showing the requested smoothie. The order is generated randomly from the recipe list. A Script stores the active order per customer and sets a timer  -  if the order isn\u0027t fulfilled in 60 seconds, the customer leaves and the player loses the sale.',
      mistake: 'Showing all possible orders at once. Players need focus  -  displaying one active order at a time (or a small queue of 2 - 3) makes the task manageable. A full wall of orders is overwhelming and makes prioritising impossible.'
    },
    5: {
      why: 'Adding ingredients uses ProximityPrompts on each station. When the player collects an ingredient, it is added to a <code>player:SetAttribute(\u0027BlenderIngredients\u0027, ...)</code> value (a comma-separated string or a JSON table). A visual indicator (ingredient icon appears in the blender GUI) confirms the add.',
      mistake: 'Requiring the player to remember ingredient combinations mentally. A blender GUI showing \u0027Added: Strawberry, Mango  -  still need: Banana\u0027 gives clear working memory support. This is a learning game  -  reduce cognitive load with clear feedback.'
    },
    6: {
      why: 'Blending fires a <strong>RemoteEvent</strong> to the server. The server checks the player\u0027s BlenderIngredients attribute against the active order\u0027s recipe. If it matches, cash is awarded and the order is marked complete. A blend animation (rotating cylinder tween + whirring sound) plays while the check runs.',
      mistake: 'Validating the recipe on the client. A client can send a \u0027match\u0027 event even if the ingredients don\u0027t match. Always validate the blend server-side by checking the ingredients attribute against the recipe list yourself  -  never trust the client\u0027s claim that the recipe matched.'
    },
    7: {
      why: 'Upgrade systems in a shop game typically speed up processes (faster blending, shorter customer timers, more simultaneous orders). Storing the upgrade level in a DataStore entry ensures it persists between sessions. Each upgrade level scales the base values by a multiplier stored in a ModuleScript.',
      mistake: 'Adding upgrades that make the game trivially easy at high levels. An upgrade that reduces blend time from 3 seconds to 0.1 seconds eliminates all the challenge. Cap upgrades at a maximum that makes the game fast but still engaging  -  test each upgrade tier before making it purchasable.'
    },
    8: {
      why: 'Extra stations (juice press, garnish station, blender 2) are built the same way as the initial stations  -  ProximityPrompt + Script + GUI feedback. Building them as separate Models means they can be unlocked/enabled by showing/hiding them based on a shop-tier attribute on the player.',
      mistake: 'Building all stations and hiding them from the start. A new player seeing a large empty shop with \u0027LOCKED\u0027 overlays everywhere feels overwhelmed. Unlock stations progressively  -  show only the first station until the player has used it 10 times, then reveal the second.'
    },
    9: {
      why: 'The full shop wires together: customer NPC spawner → order generator → blender logic → cash award → upgrade shop. Testing each piece in isolation first (can I collect ingredients? does the blend validate?) before wiring them together prevents hard-to-diagnose cross-system bugs.',
      mistake: 'Wiring all systems at once and testing the complete flow from scratch. When something breaks in a fully wired system, there are too many suspects. Build and test one system at a time, then connect them. A broken isolated system is easy to debug; a broken 5-system chain is not.'
    },
    10: {
      why: 'The shift and queue system uses a Script that spawns one customer per minute, up to a queue cap (e.g. 5). Each customer is an NPC Model with a BillboardGui order display and a countdown timer. If the queue is full, new customers stop spawning. When a customer is served, they walk to a \u0027leave\u0027 waypoint and are destroyed.',
      mistake: 'Spawning customers at a fixed rate without a queue cap. After 10 minutes, dozens of NPC customers pile up in the shop, tanking performance and making the visual space unreadable. Always cap the active customer count and prevent new spawns when the cap is reached.'
    },
    11: {
      why: 'The job board is a ProximityPrompt Part showing available side tasks (clean the spill, restock ingredient X). Spills are BillboardGui-labelled Parts spawned by a Script when certain events fire (blend overflow, customer drops their cup). A cleanup ProximityPrompt on the spill removes it and awards bonus XP.',
      mistake: 'Adding spills without a cleanup mechanic. Visual clutter that players can\u0027t interact with trains them to ignore it. Every visual element in a game should either be decorative (and clearly so) or interactive. If a spill appears, give the player a reason and means to clean it up.'
    },
    12: {
      why: 'A full shift playthrough tests: order generated → ingredients collected → blend validated → cash credited → upgrade purchased → DataStore saved. Time the full loop  -  a single order should take 20 - 40 seconds at the base level. Under 20 seconds feels rushed; over 60 seconds feels slow for a shop game.',
      mistake: 'Testing only the happy path (correct order, correct ingredients). Test the fail paths too: wrong ingredients → reject message, timer expires → customer leaves with negative feedback, server lag during blend. Failure paths are the ones that frustrate players if not handled gracefully.'
    },
    13: {
      why: 'Shops are data plus one shared active id. The server owns activeShopId so every player sees the same shop, and the client only sends a request. Colours and pace read from Config.SHOPS, so adding a shop is one table entry rather than new code everywhere.',
      mistake: 'Letting the client decide the shop or the perk values. A player could unlock every shop locally. Keep the unlock check and the pace values on the server.'
    },
    14: {
      why: 'Decor is built into a folder you can clear, so switching shops is just destroy and rebuild. Anchored, non-colliding parts keep decor visual only and stop players getting stuck.',
      mistake: 'Leaving decor parts collidable or unanchored. A parasol you can walk into, or one that falls over, breaks the shop the moment a customer walks through.'
    },
    15: {
      why: 'A menu keeps the game closed until the player is ready, and a career map turns a flat list into a path. Stars come from shift results, so the map shows progress the player actually earned.',
      mistake: 'Trusting the client for unlocks. Always check careerStars on the server before switching the shared shop.'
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
