/* roblox-tycoon-workshop-extras.js  -  step fold-out INSIGHTS */
(function () {
  'use strict';
  var INSIGHTS = {
    1: {
      why: 'A tycoon plot uses a large flat Part as the base, with a <strong>Model</strong> hierarchy: <code>Plot → Owner (StringValue) → Buildings (folder)</code>. When a player claims the plot, their name is written to Owner. Using a consistent hierarchy from step 1 means all future scripts know exactly where to look for plot data.',
      mistake: 'Placing all tycoon Parts directly in Workspace without a Model hierarchy. When you later need to find \u0027this player\u0027s plot\u0027, you have no clean way to do it. Always group every element that belongs to one player\u0027s plot under a named Model from the start.'
    },
    2: {
      why: 'A dropper spawns Parts at a fixed rate using a <strong>Script</strong> with a <code>while true do task.wait(dropRate)</code> loop that clones a template Part from ReplicatedStorage and positions it above the collector bin. Using <code>task.wait</code> rather than <code>wait</code> gives precise timing even under server load.',
      mistake: 'Using a single Part that moves down and teleports back instead of cloning. When multiple droppers are active, tracking which Part belongs to which player becomes very complex. Always clone fresh Parts  -  it is cheap and keeps ownership simple.'
    },
    3: {
      why: 'The collector bin uses a Script with <code>Touched</code> that checks the Part for a <code>CashValue</code> attribute, adds it to the player\u0027s <code>leaderstats.Cash</code> IntValue, then destroys the Part. Destroying Parts on collection prevents the workspace from filling up with thousands of uncollected coins.',
      mistake: 'Forgetting to destroy collected Parts. After a few minutes of play the server accumulates thousands of Parts, which tanks performance. Always call <code>:Destroy()</code> on collected objects immediately after crediting the player.'
    },
    4: {
      why: 'A buy pad is a <code>Part</code> with a <code>Touched</code> Script that checks if the touching player has enough cash (<code>leaderstats.Cash.Value >= price</code>), deducts it, and sets a <code>BoolValue</code> (isPurchased) to true. When isPurchased changes, a separate <code>Changed</code> listener unhides the purchased building model.',
      mistake: 'Using ProximityPrompt for the buy pad instead of Touched. ProximityPrompts work well for intentional purchases, but Touched is simpler for automatic tycoon-style pads where players walk over them. Choose based on intent  -  ProximityPrompt for deliberate actions, Touched for automatic gates.'
    },
    5: {
      why: 'Unlocking a second dropper means cloning another dropper Model from a template folder in ServerStorage and parenting it to the player\u0027s plot. Each dropper Model contains its own Script  -  no additional wiring is needed because the Script is already inside the clone and runs automatically when the clone is parented to Workspace.',
      mistake: 'Writing one central Script that tracks all droppers across all players. This creates a complex web of references and breaks when players leave. Each dropper should be self-contained: its Script reads its own position and the name on the parent plot\u0027s Owner value.'
    },
    6: {
      why: 'The cash display GUI uses a TextLabel inside a ScreenGui in StarterGui. A <strong>LocalScript</strong> listens to <code>leaderstats.Cash.Changed</code> and updates the label text. Using <code>string.format(\u0027%d\u0027, cash)</code> for whole numbers and adding a comma separator function makes large amounts readable.',
      mistake: 'Using a Script (server-side) to update the GUI instead of a LocalScript. Server Scripts cannot directly modify GUIs in a player\u0027s PlayerGui  -  the change simply won\u0027t appear. All GUI updates must come from a LocalScript running on the client.'
    },
    7: {
      why: 'Price signs are <strong>SurfaceGui</strong> Parts attached to each buy pad\u0027s surface. A single Script iterates all buy pads and sets each SurfaceGui\u0027s TextLabel to the pad\u0027s <code>Price</code> attribute. Using Attributes (set in Studio\u0027s Properties panel) keeps the price data in the Part itself  -  no separate table needed.',
      mistake: 'Hard-coding prices as magic numbers inside the Script. When prices change, you must edit the Script. Using Attributes or a configuration ModuleScript keeps prices editable without touching logic code.'
    },
    8: {
      why: 'Decoration is non-functional but critical for feel. Adding <strong>SurfaceAppearances</strong> (PBR textures) to the factory floor, neon signs made from Neon Parts, and a matching SkyBox in Lighting turns a grey box into an inviting tycoon. Each decoration Part should be <code>Anchored = true</code> and <code>CanCollide = false</code> (if it is not a walkable surface).',
      mistake: 'Making decoration Parts with CanCollide = true when they are purely visual. Players get stuck on invisible collision edges around decorative trim pieces. Any Part that is not part of the floor, walls or functional gameplay should have CanCollide = false.'
    },
    9: {
      why: 'DataStore saves a Lua table (cash, owned buildings) under the player\u0027s UserId as a key. Load on <code>PlayerAdded</code>, save on <code>PlayerRemoving</code> and on a periodic <code>task.delay</code>. The periodic save prevents data loss if the server crashes before the player leaves.',
      mistake: 'Only saving on PlayerRemoving. If the server crashes or is shut down by Roblox before all players leave gracefully, the final session\u0027s data is lost. Add a periodic autosave every 60 - 120 seconds as a safety net.'
    },
    10: {
      why: 'Before publishing, test: does the buy pad deduct cash? Does the dropper keep running after 5 minutes? Does the DataStore save and reload? A <strong>Local Server</strong> test with 2 clients confirms that multiple players don\u0027t interfere with each other\u0027s plots.',
      mistake: 'Publishing without testing DataStore. DataStores are disabled in Studio\u0027s Play Solo mode. Use <strong>File → Publish to Roblox</strong> and test on a live private server to confirm save/load works correctly before making the game public.'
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
