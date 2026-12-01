/* unreal-clicker-builder-extras.js
   Boot.dev-beater: fold-out INSIGHTS (monkey-patched renderStep). */
(function () {
  'use strict';

  var INSIGHTS = {
    1: {
      why: '<strong>Event BeginPlay</strong> fires exactly once when the Actor enters the game world  -  after all Actors are spawned and the World is ready. It is the correct place to run first-time setup code (initialise variables, create widgets, start timers). <strong>Print String</strong> is the cheapest debugging tool in Blueprint: it costs nothing to remove and confirms execution flow visually on screen.',
      mistake: 'Putting setup logic outside any event node  -  floating nodes with no exec wire never fire. Every Blueprint action chain must start from an event (BeginPlay, Tick, an Input event, etc.). A chain that starts mid-graph is silent and invisible; it will never run no matter how many nodes are connected.'
    },
    2: {
      why: 'Blueprint <strong>variables</strong> store data for the lifetime of the Blueprint instance. <strong>Integer</strong> for Coins (whole numbers only) and <strong>Float</strong> for multipliers (decimals) are the right types  -  mixing types causes pin colour mismatches and forces Truncate/Round conversions. Setting default values in the Details panel means variables start correctly even if BeginPlay\'s Set nodes are skipped.',
      mistake: 'Naming the variable "coins" (lowercase). Unreal\'s Blueprint convention is PascalCase: <strong>Coins</strong>, <strong>CoinsPerClick</strong>. While it won\'t break anything, lowercase names make variable pins look like function outputs and slow down reading the graph. Follow conventions from the start  -  it costs nothing.'
    },
    3: {
      why: '<strong>OnClicked</strong> is a component event (button or static mesh) that fires when the player clicks. Routing the click through a <strong>Custom Event</strong> called "Add Coins" rather than inlining the logic gives you a named entry point  -  the timer\'s idle tick, keyboard shortcuts, and the click button can all call "Add Coins" from anywhere without duplicating nodes.',
      mistake: 'Connecting OnClicked directly to Set Coins without a Custom Event in between. When idle income, keyboard shortcuts, and prestige all need to add coins, you must duplicate the same Set Coins chain. A Custom Event named "Add Coins" is the single source of truth  -  connect everything to it.'
    },
    4: {
      why: '<strong>GET Coins</strong> → <strong>GET CoinsPerClick</strong> → <strong>ADD (int)</strong> → <strong>SET Coins</strong> is the fundamental increment loop. Keeping the read-modify-write as three separate nodes (GET, math, SET) makes each step visible and debuggable. The add node outputs the result  -  wire that directly to the SET without storing in an intermediate variable.',
      mistake: 'Trying to wire "Set Coins" into itself to increment. Set nodes take an input value  -  they don\'t read the current value. You must Get the current value first, add to it, then Set the result. Forgetting the Get means you always set Coins to CoinsPerClick instead of Coins + CoinsPerClick.'
    },
    5: {
      why: '<strong>ToText (int)</strong> converts an integer to a text value. <strong>Set Text</strong> on a Widget updates the UI text block at runtime. Separating the conversion (ToText) from the display (Set Text) means you can format the number (<strong>Format Text</strong>: "Coins: {0}") before displaying it without changing the core increment logic.',
      mistake: 'Trying to wire an Integer pin directly into the Set Text "In Text" pin. Integer and Text are different types  -  the connection will turn red and refuse to compile. Always use <strong>ToText (int)</strong> (or Format Text) as the bridge between integer variables and text widgets.'
    },
    6: {
      why: '<strong>Set Timer by Event</strong> calls a Custom Event repeatedly at a fixed interval. The <strong>Looping</strong> flag set to True means the timer fires every N seconds until cleared. Storing the returned <strong>Timer Handle</strong> lets you cancel the timer later (e.g. on game over) with <strong>Clear and Invalidate Timer by Handle</strong>. Idle income starts at a low rate and scales as upgrades are purchased.',
      mistake: 'Setting the timer interval to 0.0 seconds hoping it fires every frame. A 0-second looping timer fires as fast as the CPU allows  -  essentially every frame, turning your 1 coins-per-second idle into thousands per second. Use at least 0.5 seconds for a relaxed idle; adjust the CPS rate instead of the interval.'
    },
    7: {
      why: 'The <strong>IdleTick</strong> Custom Event is called by the timer. Inside, GET Coins + GET CoinsPerSecond → ADD → SET Coins creates the same increment loop as clicking, but driven by the timer. Keeping this in a named Custom Event means you can call it once manually in BeginPlay to give the player their first coins instantly, before the first timer tick.',
      mistake: 'Putting the idle income logic directly in <strong>Event Tick</strong> instead of a timer. Event Tick fires every frame (60 times per second at 60 fps). Without multiplying by DeltaTime, idle income runs 60× faster than intended. Using a 1-second timer and CPS as a whole number is far simpler and frame-rate independent.'
    },
    8: {
      why: '<strong>GET Coins</strong> ≥ <strong>GET UpgradeCost</strong> → <strong>Branch</strong> is the classic affordability check. The comparison node (>=) returns a boolean; the Branch routes exec flow to True (apply upgrade) or False (do nothing). Both values come from variables  -  this means changing either value elsewhere automatically updates the check without touching this branch.',
      mistake: 'Hard-coding the upgrade cost as a literal number inside the comparison. When the cost scales (Step 11), you must find and update every literal occurrence. Store UpgradeCost in a variable; the Branch node reads it automatically every time it fires.'
    },
    9: {
      why: '<strong>GET Coins − GET UpgradeCost → SET Coins</strong> deducts the cost immediately on purchase. Running this only on the True branch of the affordability check (Step 8) prevents deducting more than the player has. Calling <strong>Update HUD</strong> (or Set Text) right after the SET ensures the UI reflects the new balance without a frame delay.',
      mistake: 'Applying the upgrade effect before deducting the cost, leaving a window where rapid clicks can purchase the upgrade multiple times before the balance updates. Always deduct cost FIRST, then apply the effect, so a second rapid click on the True branch finds insufficient coins.'
    },
    10: {
      why: '<strong>GET CoinsPerSecond + GET UpgradeValue → ADD → SET CoinsPerSecond</strong> permanently increases the idle income. Each upgrade purchased stacks  -  the new CPS carries forward into every future IdleTick. Storing UpgradeValue in a variable (not a literal) lets you define upgrade tiers with different values in a data table later.',
      mistake: 'Setting CoinsPerSecond to a fixed value instead of adding to it. <code>Set CoinsPerSecond = 5</code> means buying the same upgrade ten times always gives 5 CPS. Use <code>Set CoinsPerSecond = GET CoinsPerSecond + UpgradeValue</code> so each purchase stacks on top of previous ones.'
    },
    11: {
      why: 'Multiplying UpgradeCost by 1.5 each purchase makes the shop an exponential curve  -  typical clicker game design. <strong>MULTIPLY (float) → Truncate → SET UpgradeCost</strong> rounds down to a whole number after scaling. Truncate (not Round) is used intentionally: it always produces a whole number and slightly favours the player (they never pay a fraction more).',
      mistake: 'Storing UpgradeCost as a float for scaling but displaying it without converting to integer. The UI shows "14.999999" instead of "14". Always Truncate or Round before displaying and before the affordability check  -  floating-point arithmetic is imprecise and comparisons like "Coins >= 14.999999" fail when Coins is exactly 15.'
    },
    12: {
      why: 'A <strong>PrestigeMultiplier</strong> float applied to CoinsPerClick (GET CoinsPerClick × GET PrestigeMultiplier → Truncate → effective click value) multiplies the entire economy when the player prestiges. Keeping it as a float stored in a variable means the first prestige gives ×2, the second ×4, and so on without changing any node  -  only the multiplier value changes.',
      mistake: 'Applying the prestige multiplier inside every Tick or every click instead of baking it into CoinsPerClick at prestige time. Computing <code>CoinsPerClick × PrestigeMultiplier</code> 60 times per second (or on every click) is wasteful. Update CoinsPerClick once at prestige, store the new value, and all future adds use the baked result.'
    },
    13: {
      why: '<strong>Format Text</strong> takes a template string with <code>{0}</code>, <code>{1}</code> placeholders and fills them from input pins. <code>"Coins: {0} | CPS: {1}"</code> produces a single text update from two values. This is cleaner than concatenating text nodes  -  Format Text also handles locale-aware number formatting if you ever need it.',
      mistake: 'Using <strong>Append</strong> (string concatenation) instead of Format Text for multi-value HUD strings. Append works but produces the entire string in memory every frame if placed in Tick. Format Text is better readable and separates the template from the values  -  changing the display format only requires editing the template string.'
    },
    14: {
      why: '<strong>Create Save Game Object</strong> instantiates a Blueprint that extends <strong>SaveGame</strong>. Casting the return value to your specific save class gives you typed access to its variables. Set the variables you want to persist (Coins, CPS, UpgradeCost, PrestigeMultiplier) on the save object before passing it to <strong>Save Game to Slot</strong>.',
      mistake: 'Trying to save the Game Mode Blueprint itself instead of a dedicated SaveGame Blueprint. You cannot serialize an Actor directly with Save Game to Slot  -  it expects a SaveGame object. Create a Blueprint that extends SaveGame, add your persistent variables there, and copy the values across before saving.'
    },
    15: {
      why: '<strong>Save Game to Slot</strong> writes the SaveGame object to disk under a named slot string (e.g. "ClickerSave_0"). The Boolean return value is <code>true</code> on success; checking it with a Branch lets you display a "Save failed" message if disk space is full or the slot name is invalid. Use a constant slot name  -  a dynamic one based on date/session leads to orphaned saves.',
      mistake: 'Calling Save Game to Slot every Tick or every click. Disk writes are slow and trigger hitches. Throttle saves to every 30 seconds via a timer, on every significant event (upgrade purchased, prestige), or when the player quits. Never save every frame.'
    },
    16: {
      why: '<strong>Does Save Game Exist</strong> checks before loading so you never load an empty slot. If it exists, <strong>Load Game from Slot</strong> returns the SaveGame object; Cast it to your type and read the variables back into the Game Mode or character. If it does not exist, skip the load  -  variable defaults handle the fresh start.',
      mistake: 'Loading without checking <strong>Does Save Game Exist</strong> first. Loading an empty slot returns null. Casting null to your SaveGame type triggers a Cast Failed output, and any downstream Get on a null reference crashes with "Accessed None". Always branch on Does Save Game Exist.'
    },
    17: {
      why: '<strong>TArray</strong> (a Blueprint Array) stores an ordered list of same-type items. An array of Strings for upgrade names (<code>["Auto Miner", "Click Farm", "Robot"]</code>) lets you fill the UI dynamically instead of hard-coding each button label. <strong>GET (Array)</strong> with index 0 retrieves the first element. The array length tells you how many buttons to create.',
      mistake: 'Hard-coding upgrade names directly in Set Text nodes scattered across the graph. When a name changes you must track down every Set Text that references it. Putting all names in a single array variable means one place to edit, and the for loop (Step 18) distributes them automatically.'
    },
    18: {
      why: '<strong>For Loop</strong> iterates from 0 to (Array Length − 1), calling Create Upgrade Button each pass. The <strong>Loop Body</strong> fires once per element; <strong>Completed</strong> fires after all iterations. Using the <strong>Index</strong> output to fetch both the name (UpgradeNames[Index]) and cost (UpgradeCosts[Index]) keeps all upgrade data in parallel arrays  -  same index, different data.',
      mistake: 'Setting Last Index in the For Loop to a literal number. When you add a new upgrade, you must remember to update the literal. Use <code>GET Array Length → Subtract 1</code> as the Last Index input so the loop automatically adjusts when the array grows.'
    },
    19: {
      why: '<strong>Event Dispatchers</strong> (called delegates in C++) broadcast a signal that any other Blueprint can listen to. <strong>Bind Event to OnUpgradePurchased</strong> in a Widget Blueprint means the widget updates automatically when any upgrade is bought  -  without the Game Mode needing a direct reference to the widget. This is the Blueprint equivalent of the Observer pattern.',
      mistake: 'Calling Set Text on the widget directly from the Game Mode every time an upgrade is purchased. This requires the Game Mode to hold a reference to every widget that cares about upgrades. With a dispatcher, the Game Mode just fires the event and the widgets handle their own updates  -  adding a new widget requires no changes to Game Mode.'
    },
    20: {
      why: '<strong>Timeline</strong> nodes play a curve over time, outputting a float on each frame. Mapping a 0→1→0 "bounce" curve to the coin button\'s Render Scale gives a satisfying pop animation on each click. Timelines live inside the Blueprint and do not need a separate Anim asset  -  perfect for small, responsive UI feedback.',
      mistake: 'Playing the Timeline animation in <strong>Event Tick</strong> every frame instead of triggering it from the click event. A Timeline triggered by Play from Start each click plays once and stops automatically. In Tick, the animation restarts every frame, making the button permanently stuck in the bounce pose.'
    },
    21: {
      why: '<strong>Play Sound 2D</strong> plays a sound with no position in 3D space  -  correct for UI clicks that should sound the same regardless of camera angle. Storing the Sound Cue in a <code>UPROPERTY</code> variable (<code>ClickSFX</code>) exposes it to the Details panel, so you can swap the sound in the editor without changing Blueprint nodes.',
      mistake: 'Hard-coding a sound asset reference directly in the Play Sound 2D node. When you want to try a different click sound, you must open the Blueprint, find the node, and change the asset. Store it in a variable  -  asset swaps become a one-click Details panel change, testable without Blueprint recompile.'
    },
    22: {
      why: 'Prestige resets Coins to 0, sets CoinsPerSecond to 0, and multiplies PrestigeMultiplier by 2. The player trades all current progress for a permanent multiplier boost. Using a <strong>Sequence</strong> node for the reset chain (Set Coins, Set CPS, Set PrestigeMultiplier, Update HUD) keeps all prestige logic in one readable chain rather than a nest of wires.',
      mistake: 'Resetting CoinsPerClick to its base value (forgetting to apply the new PrestigeMultiplier). After prestige, CoinsPerClick should be <code>Base × NewPrestigeMultiplier</code>. If you only reset to the base value, the prestige bonus is lost until the player rediscovers it. Apply the multiplier as part of the reset sequence.'
    },
    23: {
      why: '<strong>Enable Input</strong> (called with the Player Controller) activates keyboard events on this Actor. Keyboard shortcuts (pressing C to click) duplicate the existing "Add Coins" call  -  connecting the C key event to the same Custom Event means zero code duplication. This keeps accessibility high and the design consistent: one action, multiple inputs.',
      mistake: 'Calling Enable Input on the wrong Actor. Enable Input must be called on the Actor that owns the keyboard event nodes. If the event is in BP_GameMode but Enable Input targets BP_CoinButton, the keyboard events never fire. The target of Enable Input must be the same Blueprint where the keyboard events live.'
    },
    24: {
      why: '<strong>Spawn Niagara System at Location</strong> fires a one-shot particle burst at a world position. Getting the button\'s actor location first (or the mouse cursor position) places the effect where the click happened  -  not at world origin. Exposing a <code>Colour</code> parameter in the Niagara system lets Blueprint set different burst colours for different upgrade tiers without duplicating assets.',
      mistake: 'Spawning the particle system BEFORE getting the click location. If you cache the click location lazily (fetching it inside the system\'s Activate call), and the click position changes between click and spawn, the burst appears in the wrong place. Get Actor Location first, store it, then pass it to the Spawn node.'
    },
    25: {
      why: 'The full purchase flow is: <strong>Branch (Can Afford?) → Subtract Cost → Add CPS → Update Cost → Save → Dispatch OnUpgradePurchased</strong>. Each step calls the Custom Events from earlier steps  -  the full flow is clean because every piece was designed as a named, reusable block. This is why Custom Events matter: assembly at the end is trivial.',
      mistake: 'Placing the full shop flow logic inside the button\'s OnClicked event directly. When you add a second way to buy upgrades (a "bulk buy 10" button, an auto-prestige), you must duplicate the entire chain. Putting the flow in a Custom Event named "BuyUpgrade" lets both buttons call the same logic with one node.'
    }
  };

  if (typeof window.renderStep === 'function') {
    var _origRender = window.renderStep;
    window.renderStep = function () {
      _origRender.apply(this, arguments);
      injectFoldout();
    };
  }

  function injectFoldout() {
    var activeTab = document.querySelector('#stepsTabs .tab-btn.active');
    var idx = activeTab ? parseInt(activeTab.dataset.arg, 10) : 0;
    var d = INSIGHTS[idx + 1];
    if (!d) return;
    var body = document.getElementById('stepBody');
    if (!body) return;
    var existing = body.querySelector('.step-insights');
    if (existing) existing.remove();
    var anchor =
      body.querySelector('.quiz-gate') ||
      body.querySelector('.concept-fill') ||
      body.querySelector('.predict-challenge') ||
      body.querySelector('.code-challenge') ||
      body.querySelector('.tf-round') ||
      body.querySelector('.order-challenge');
    var html =
      '<div class="step-insights">' +
      (d.why
        ? '<details class="step-insight step-insight--why"><summary><span class="si-icon">&#x1F4A1;</span><span class="si-label">Why does this work?</span></summary><p>' + d.why + '</p></details>'
        : '') +
      (d.mistake
        ? '<details class="step-insight step-insight--mistake"><summary><span class="si-icon">&#x26A0;&#xFE0F;</span><span class="si-label">Common mistake</span></summary><p>' + d.mistake + '</p></details>'
        : '') +
      '</div>';
    var tmp = document.createElement('div');
    tmp.innerHTML = html;
    if (anchor) { body.insertBefore(tmp.firstChild, anchor); }
    else { body.appendChild(tmp.firstChild); }
  }

  document.addEventListener('DOMContentLoaded', function () { injectFoldout(); });
})();
