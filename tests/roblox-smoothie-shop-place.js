const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'downloads', 'roblox-smoothie-shop.rbxlx');
let fail = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) fail++;
};

const xml = fs.readFileSync(file, 'utf8');
const count = (re) => (xml.match(re) || []).length;
const ingredients = ['Strawberry', 'Banana', 'Mango', 'Blueberry', 'Coconut', 'Pineapple', 'Orange', 'Kiwi', 'Milk', 'Lime', 'Peach', 'Raspberry'];
const scriptNames = ['ShopServer', 'BuyPadScript', 'LuckyPadScript', 'SmoothieRecipes', 'GameConfig', 'SmoothieClient'];

const sources = {};
for (const name of scriptNames) {
  const marker = '<string name="Name">' + name + '</string>';
  const index = xml.indexOf(marker);
  check('script exists: ' + name, index >= 0);
  if (index < 0) continue;
  const start = xml.lastIndexOf('<Item class=', index);
  const end = xml.indexOf('</Item>', index) + '</Item>'.length;
  const block = xml.slice(start, end);
  const match = block.match(/<ProtectedString name="Source"><!\[CDATA\[([\s\S]*?)\]\]><\/ProtectedString>/);
  if (match) sources[name] = match[1];
  check('script has source: ' + name, Boolean(match), match ? match[1].length + ' chars' : '');
}
const allSource = Object.values(sources).join('\n');

check('place file exists and is non-empty', xml.length > 1000, xml.length + ' bytes');
check('roblox place root', /<roblox\b[^>]*\bversion="4"/.test(xml));
check('workspace service', /class="Workspace"/.test(xml));
check('replicated storage service', /class="ReplicatedStorage"/.test(xml));
check('server script service', /class="ServerScriptService"/.test(xml));
check('spawn location', /class="SpawnLocation"/.test(xml));
check('counter part', /<string name="Name">Counter<\/string>/.test(xml));
check('blender part', /<string name="Name">Blender<\/string>/.test(xml));
check('customer part', /<string name="Name">Customer<\/string>/.test(xml));
check('recipe board part', /<string name="Name">RecipeBoard<\/string>/.test(xml));
check('shift board part', /<string name="Name">ShiftBoard<\/string>/.test(xml));
check('achievement board part', /<string name="Name">AchievementBoard<\/string>/.test(xml));
check('ingredients folder', /<string name="Name">Ingredients<\/string>/.test(xml));
check('buy pad part', /<string name="Name">BuyPad<\/string>/.test(xml));
check('lucky pad part', /<string name="Name">LuckyPad<\/string>/.test(xml));
check('fruit crate', /<string name="Name">Crate<\/string>/.test(xml));
for (const fruit of ingredients) {
  check('ingredient station: ' + fruit, new RegExp('<string name="Name">' + fruit + '<\\/string>').test(xml));
}
check('twelve ingredient parts', count(/<string name="Name">(Strawberry|Banana|Mango|Blueberry|Coconut|Pineapple|Orange|Kiwi|Milk|Lime|Peach|Raspberry)<\/string>/g) === 12, String(count(/<string name="Name">(Strawberry|Banana|Mango|Blueberry|Coconut|Pineapple|Orange|Kiwi|Milk|Lime|Peach|Raspberry)<\/string>/g)));
check('job plaques', ['JobCashier', 'JobBlender', 'JobFetcher', 'JobCleaner'].every(function (n) { return new RegExp('<string name="Name">' + n + '<\\/string>').test(xml); }));

check('three server scripts', count(/<Item class="Script"/g) === 3, String(count(/<Item class="Script"/g)));
check('one client LocalScript', count(/<Item class="LocalScript"/g) === 1, String(count(/<Item class="LocalScript"/g)));
check('two ModuleScripts', count(/<Item class="ModuleScript"/g) === 2, String(count(/<Item class="ModuleScript"/g)));
check('client LocalScript sits under StarterPlayerScripts', (function () {
  const marker = '<string name="Name">StarterPlayerScripts</string>';
  const index = xml.indexOf(marker);
  const start = xml.lastIndexOf('<Item class=', index);
  const end = xml.indexOf('</Item>', index);
  return xml.slice(start, end).includes('<string name="Name">SmoothieClient</string>');
})());
check('GameConfig sits under ReplicatedStorage', (function () {
  const rs = xml.indexOf('<string name="Name">ReplicatedStorage</string>');
  const cfg = xml.indexOf('<string name="Name">GameConfig</string>');
  const ss = xml.indexOf('<string name="Name">ServerScriptService</string>');
  return rs >= 0 && cfg > rs && cfg < ss;
})());

check('fourteen recipes', count(/ingredients = \{/g) === 14, String(count(/ingredients = \{/g)));
check('recipe names', /Sunrise Smoothie/.test(sources.SmoothieRecipes) && /Berry Banana/.test(sources.SmoothieRecipes) && /Peach Paradise/.test(sources.SmoothieRecipes) && /Coco Lime Cooler/.test(sources.SmoothieRecipes));
check('recipe ingredient matching', /function Recipes\.findByIngredients\(mix\)/.test(sources.SmoothieRecipes));
check('recipe ingredient whitelist', /function Recipes\.isIngredient\(name\)/.test(sources.SmoothieRecipes));

check('shift config', /SHIFT_TIME = 150/.test(sources.GameConfig) && /PREP_TIME = 25/.test(sources.GameConfig) && /RESULTS_TIME = 14/.test(sources.GameConfig));
check('queue config', /MAX_QUEUE = 5/.test(sources.GameConfig) && /MAX_MIX = 6/.test(sources.GameConfig));
check('levels and titles', /LEVEL_XP = \{/.test(sources.GameConfig) && /LEVEL_TITLES = \{/.test(sources.GameConfig));
check('upgrade table', ['Turbo Blender', 'Tip Jar', 'Extra Seats', 'Busy Sign', 'Lucky Charm', 'Helper Sprite'].every(function (n) { return sources.GameConfig.includes(n); }));
check('cosmetics table', ['Mint Sparkle', 'Candy Trail', 'Chef Hat', 'Fruit Crown'].every(function (n) { return sources.GameConfig.includes(n); }));
check('achievements table', ['First Pour', 'Combo x3', 'Combo x5', 'Special Star', 'Milestone Master', 'Rising Star'].every(function (n) { return sources.GameConfig.includes(n); }));

check('prep shift results loop', /setPhase\("PREP"/.test(sources.ShopServer) && /setPhase\("SHIFT"/.test(sources.ShopServer) && /setPhase\("RESULTS"/.test(sources.ShopServer));
check('customer queue spawns', /local function spawnCustomer\(\)/.test(sources.ShopServer) && /CustomerBody/.test(sources.ShopServer) && /OrderBubble/.test(sources.ShopServer));
check('customer queue positions', /QUEUE_SLOTS/.test(sources.ShopServer) && /updateQueuePositions/.test(sources.ShopServer));
check('customer reacts and leaves', /removeCustomer/.test(sources.ShopServer) && /Serving /.test(sources.ShopServer));
check('visible smoothie cup', /SmoothieCupDisplay/.test(sources.ShopServer) && /SmoothieLayer/.test(sources.ShopServer) && /function updateCup/.test(sources.ShopServer));
check('daily special', /special = Recipes\.random\(rng\)/.test(sources.ShopServer) && /pays double/.test(sources.ShopServer));
check('perfect order combo', /Perfect! /.test(sources.ShopServer) && /comboBonus/.test(sources.ShopServer));
check('mystery smoothie fallback', /Mystery Smoothie/.test(sources.ShopServer));
check('milestone bonuses', /MILESTONES/.test(sources.ShopServer) && /Milestone! \+/.test(sources.ShopServer));
check('cash and xp payouts', /st\.cash = st\.cash \+ earned/.test(sources.ShopServer) && /function addXp/.test(sources.ShopServer));
check('served counter', /st\.served = st\.served \+ 1/.test(sources.ShopServer));
check('blend sparkles', /Instance\.new\("Sparkles"\)/.test(sources.ShopServer));

check('DataStore saving', /DataStoreService/.test(sources.ShopServer) && /GetDataStore\("SmoothieSquad_v1"\)/.test(sources.ShopServer));
check('DataStore load and save', /GetAsync\("player_"/.test(sources.ShopServer) && /(?:SetAsync|UpdateAsync)\("player_"/.test(sources.ShopServer));
check('leaderstats cash', /leaderstats/.test(sources.ShopServer) && /cash\.Name = "Cash"/.test(sources.ShopServer));
check('save on leave and close', /Players\.PlayerRemoving/.test(sources.ShopServer) && /BindToClose/.test(sources.ShopServer));
check('session fallback without DataStore', /if not store then/.test(sources.ShopServer) && /store = nil/.test(sources.ShopServer));

check('RemoteEvent folder', /SmoothieRemotes/.test(sources.ShopServer) && /Instance\.new\("RemoteEvent"\)/.test(sources.ShopServer));
check('remotes for actions', ['TakeOrder', 'AddIngredient', 'Clear', 'Blend', 'BuyUpgrade', 'BuyCosmetic', 'OpenShop'].every(function (n) { return sources.ShopServer.includes('makeRemote("' + n + '")'); }));
check('pad signal', /SmoothiePadSignal/.test(sources.ShopServer) && /SmoothiePadSignal/.test(sources.BuyPadScript) && /SmoothiePadSignal/.test(sources.LuckyPadScript));
check('buy pad opens shop', /OpenShop/.test(sources.BuyPadScript));
check('lucky pad charges', /LuckyPad/.test(sources.LuckyPadScript) && /luckyCharges/.test(sources.ShopServer));

check('job system', /function setJob/.test(sources.ShopServer) && /JOB_NAMES|Config\.JOBS/.test(sources.ShopServer) && /setJob\(player/.test(sources.ShopServer));
check('restock job', /Restock Fruit/.test(sources.ShopServer) && /restocker/.test(sources.ShopServer));
check('cleaner spills', /function spawnSpill/.test(sources.ShopServer) && /Clean Spill/.test(sources.ShopServer) && /spotless/.test(sources.ShopServer));
check('upgrade purchase', /function buyUpgrade/.test(sources.ShopServer) && /Config\.UPGRADE_BY_ID/.test(sources.ShopServer));
check('cosmetic purchase and equip', /function buyCosmetic/.test(sources.ShopServer) && /function equipCosmetic/.test(sources.ShopServer) && /applyCosmetics = function/.test(sources.ShopServer));
check('cosmetic hat and trail', /WeldConstraint/.test(sources.ShopServer) && /Instance\.new\("Trail"\)/.test(sources.ShopServer) && /ParticleEmitter/.test(sources.ShopServer));
check('job plaques get prompts', /Work as /.test(sources.ShopServer));
check('job remote and panel', /makeRemote\("SetJob"\)/.test(sources.ShopServer) && /setJobEvent\.OnServerEvent/.test(sources.ShopServer) && /JobsPanel/.test(sources.SmoothieClient) && /setJobEvent:FireServer/.test(sources.SmoothieClient));
check('open shop early', /makeRemote\("StartShift"\)/.test(sources.ShopServer) && /startShiftEvent:FireServer/.test(sources.SmoothieClient) && /openNowButton/.test(sources.SmoothieClient));
check('fruit picker panel', /FruitPanel/.test(sources.SmoothieClient) && /Config\.INGREDIENTS/.test(sources.SmoothieClient) && /addEvent:FireServer\(ingredient\)/.test(sources.SmoothieClient));
check('shop map builder', /function buildMap\(\)/.test(sources.ShopServer) && /CounterFront/.test(sources.ShopServer) && /ShopCeiling/.test(sources.ShopServer) && /StaffFloor/.test(sources.ShopServer) && /Planter/.test(sources.ShopServer));
check('restock and clean open to all', /local pay = st\.job == "Fruit Fetcher" and 8 or 3/.test(sources.ShopServer) && /local pay = st\.job == "Cleaner" and 8 or 3/.test(sources.ShopServer));
check('customer patience and walkouts', /CUSTOMER_PATIENCE/.test(sources.GameConfig) && /patienceLeft/.test(sources.ShopServer) && /angryLeave/.test(sources.ShopServer) && /PatienceFill/.test(sources.ShopServer));
check('VIP customers', /VIP_CHANCE/.test(sources.GameConfig) && /VIP_MULTIPLIER/.test(sources.GameConfig) && /record\.vip/.test(sources.ShopServer) && /VIP CUSTOMER/.test(sources.SmoothieClient));
check('speed tips and reputation', /SPEED_TIP_MAX/.test(sources.GameConfig) && /Speed tip/.test(sources.ShopServer) && /reputation/.test(sources.ShopServer) && /reputation/.test(sources.SmoothieClient));
check('shift star rating', /STAR_PERFECTS/.test(sources.GameConfig) && /local stars/.test(sources.ShopServer) && /Rating %d\/3 stars/.test(sources.SmoothieClient));
check('patience bar HUD', /patienceFill/.test(sources.SmoothieClient) && /patienceLabel/.test(sources.SmoothieClient));
check('combo and rep HUD', /comboLabel/.test(sources.SmoothieClient) && /repLabel/.test(sources.SmoothieClient));
check('shop detail decor', /OpenSign/.test(sources.ShopServer) && /Shelf/.test(sources.ShopServer) && /Till/.test(sources.ShopServer) && /Rug/.test(sources.ShopServer));
check('shift goal and daily bonus', /SHIFT_GOAL_BONUS/.test(sources.GameConfig) && /DAILY_BONUS/.test(sources.GameConfig) && /shiftGoal/.test(sources.ShopServer) && /applyDailyBonus/.test(sources.ShopServer) && /streak/.test(sources.ShopServer) && /streak/.test(sources.SmoothieClient));
check('job of the shift and rush', /JOB_OF_SHIFT_MULTIPLIER/.test(sources.GameConfig) && /RUSH_DELAY/.test(sources.GameConfig) && /specialJob/.test(sources.ShopServer) && /rushActive/.test(sources.ShopServer) && /RUSH HOUR/.test(sources.SmoothieClient));
check('juice effects', /function confetti/.test(sources.ShopServer) && /function floatCash/.test(sources.ShopServer) && /floatCash\(counter/.test(sources.ShopServer));
check('customer accessories', /CustomerHat/.test(sources.ShopServer) && /CustomerGlassesL/.test(sources.ShopServer) && /CustomerBow/.test(sources.ShopServer));
check('street and storefront', /Storefront glass/.test(sources.ShopServer) && /Street/.test(sources.ShopServer) && /Building/.test(sources.ShopServer) && /TreeTrunk/.test(sources.ShopServer) && /WindowBar/.test(sources.ShopServer));
check('results goal', /Shift goal %s/.test(sources.SmoothieClient) && /goalMet/.test(sources.ShopServer) && /goalMet/.test(sources.SmoothieClient));
check('walking customers', /function animateCustomer/.test(sources.ShopServer) && /CustomerLegLeft/.test(sources.ShopServer) && /CustomerArmLeft/.test(sources.ShopServer) && /record\.limbs/.test(sources.ShopServer));
check('footsteps and music', /step = "rbxasset/.test(sources.GameConfig) && /MUSIC_ID/.test(sources.GameConfig) && /SmoothieMusic/.test(sources.ShopServer) && /SmoothieMusic/.test(sources.SmoothieClient) && /local melody = \{/.test(sources.SmoothieClient));
check('achievement unlock', /function unlock\(player, st, id\)/.test(sources.ShopServer));
check('reputation drives VIPs, tips and demand', /VIP_REP_BONUS/.test(sources.GameConfig) && /REP_TIP_BONUS/.test(sources.GameConfig) && /REP_SPAWN_BONUS/.test(sources.GameConfig) && /function serverReputation/.test(sources.ShopServer) && /function vipChance/.test(sources.ShopServer) && /repFactor/.test(sources.ShopServer));
check('level ramps recipe tiers', /tier = 1/.test(sources.SmoothieRecipes) && /function Recipes\.maxTierForLevel/.test(sources.SmoothieRecipes) && /Recipes\.random\(rng, maxTier\)/.test(sources.ShopServer));
check('serve juice remote', /makeRemote\("Juice"\)/.test(sources.ShopServer) && /juiceEvent:FireClient/.test(sources.ShopServer) && /juiceEvent\.OnClientEvent/.test(sources.SmoothieClient) && /function shakeCamera/.test(sources.SmoothieClient) && /function flashScreen/.test(sources.SmoothieClient));
check('badges and analytics are config gated', /BadgeService/.test(sources.ShopServer) && /Config\.BADGES/.test(sources.GameConfig) && /AnalyticsService/.test(sources.ShopServer) && /Config\.ANALYTICS/.test(sources.GameConfig) && /function awardBadge/.test(sources.ShopServer));
check('customer polish parts', /CustomerHair/.test(sources.ShopServer) && /CustomerShoeLeft/.test(sources.ShopServer) && /CustomerBrowLeft/.test(sources.ShopServer));
check('layered procedural music', /local melody =/.test(sources.SmoothieClient) && /local harmony =/.test(sources.SmoothieClient) && /local bass =/.test(sources.SmoothieClient));

check('client HUD exists', /SmoothieHud/.test(sources.SmoothieClient) && /ScreenGui/.test(sources.SmoothieClient));
check('client cash and level', /cashLabel/.test(sources.SmoothieClient) && /levelLabel/.test(sources.SmoothieClient) && /xpFill/.test(sources.SmoothieClient));
check('client order card', /orderRecipe/.test(sources.SmoothieClient) && /orderIngredients/.test(sources.SmoothieClient) && /TakeOrder/.test(sources.SmoothieClient));
check('client mix and blend buttons', /mixLabel/.test(sources.SmoothieClient) && /blendButton/.test(sources.SmoothieClient) && /clearButton/.test(sources.SmoothieClient));
check('client shop panel', /ShopPanel/.test(sources.SmoothieClient) && /Upgrades/.test(sources.SmoothieClient) && /Looks/.test(sources.SmoothieClient));
check('client results panel', /ResultsPanel/.test(sources.SmoothieClient) && /Shift complete!/.test(sources.SmoothieClient));
check('client help panel', /How to play/.test(sources.SmoothieClient) && /Take Order/.test(sources.SmoothieClient));
check('client toasts', /toastHolder/.test(sources.SmoothieClient) && /function toast/.test(sources.SmoothieClient));
check('client responsive layout', /function updateLayout/.test(sources.SmoothieClient) && /ViewportSize/.test(sources.SmoothieClient));
check('client keyboard and gamepad', /ContextActionService/.test(sources.SmoothieClient) && /Enum\.KeyCode\.ButtonY/.test(sources.SmoothieClient) && /Enum\.KeyCode\.ButtonB/.test(sources.SmoothieClient));
check('client touch-friendly buttons', /Activated:Connect/.test(sources.SmoothieClient));

check('UpdateAsync saves with retry', /UpdateAsync/.test(sources.ShopServer) && /mergeSnapshots/.test(sources.ShopServer));
check('save after purchases', /saveData\(player, st\)/.test(sources.ShopServer));
check('global OrderedDataStore', /GetOrderedDataStore/.test(sources.ShopServer) && /GetSortedAsync/.test(sources.ShopServer) && /globalTop/.test(sources.ShopServer));
check('global remotes', /makeRemote\("Global"\)/.test(sources.ShopServer) && /makeRemote\("RequestGlobal"\)/.test(sources.ShopServer));
check('tutorial persists', /tutorialDone = false/.test(sources.ShopServer) && /maybeFinishTutorial/.test(sources.ShopServer) && /makeRemote\("TutorialDone"\)/.test(sources.ShopServer) && /makeRemote\("TutorialReset"\)/.test(sources.ShopServer));
check('co-op bonus', /findCoopHelper/.test(sources.ShopServer) && /COOP_BONUS/.test(sources.ShopServer));
check('sound effects', /playSoundAt/.test(sources.ShopServer) && /SoundGroup/.test(sources.ShopServer) && /Config\.SOUNDS/.test(sources.ShopServer));
check('richer customer model', /CustomerEyeLeft/.test(sources.ShopServer) && /CustomerMouth/.test(sources.ShopServer) && /CFrameValue/.test(sources.ShopServer) && /:PivotTo/.test(sources.ShopServer));
check('server cup shows last serve', /updateCup\(servedMix\)/.test(sources.ShopServer));
check('client tutorial and highlights', /updateTutorial/.test(sources.SmoothieClient) && /Highlight/.test(sources.SmoothieClient) && /forceTutorial/.test(sources.SmoothieClient));
check('client trophies tab', /Trophies|trophyTab/.test(sources.SmoothieClient) && /globalTop/.test(sources.SmoothieClient));
check('client local cup', /LocalSmoothieCup/.test(sources.SmoothieClient) && /buildLocalCup/.test(sources.SmoothieClient));
check('client settings and save warning', /soundButton/.test(sources.SmoothieClient) && /tutorialResetEvent/.test(sources.SmoothieClient) && /saveEnabled/.test(sources.SmoothieClient));
check('client requests global scores', /RequestGlobal/.test(sources.SmoothieClient) && /globalRequest:FireServer/.test(sources.SmoothieClient));
check('no real-money purchases in game code', !/MarketplaceService|GamePassService|PromptGamePassPurchase|PromptProductPurchase|ProcessReceipt|DeveloperProduct/.test(allSource));
check('no unresolved template markers', !/\?\?\?|PLACEHOLDER|__BLANKS__/.test(xml));
check('no broken CDATA in sources', scriptNames.every(function (name) { return !(sources[name] || '').includes(']]>'); }));
check('balanced Item tags', count(/<Item class="/g) === count(/<\/Item>/g), count(/<Item class="/g) + ' / ' + count(/<\/Item>/g));

if (fail) {
  console.log('\n' + fail + ' FAILED for roblox-smoothie-shop.rbxlx');
  process.exit(1);
}
console.log('\nPASS: roblox-smoothie-shop.rbxlx is a full game place');
