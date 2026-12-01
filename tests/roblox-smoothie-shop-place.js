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

check('place file exists and is non-empty', xml.length > 1000, xml.length + ' bytes');
check('roblox place root', /<roblox\b[^>]*\bversion="4"/.test(xml));
check('workspace service', /class="Workspace"/.test(xml));
check('replicated storage service', /class="ReplicatedStorage"/.test(xml));
check('spawn location', /class="SpawnLocation"/.test(xml));
check('counter part', /<string name="Name">Counter<\/string>/.test(xml));
check('blender part', /<string name="Name">Blender<\/string>/.test(xml));
check('customer part', /<string name="Name">Customer<\/string>/.test(xml));
check('recipe board part', /<string name="Name">RecipeBoard<\/string>/.test(xml));
check('ingredients folder', /<string name="Name">Ingredients<\/string>/.test(xml));
for (const fruit of ingredients) {
  check('ingredient station: ' + fruit, new RegExp('<string name="Name">' + fruit + '<\\/string>').test(xml));
}
check('twelve ingredient parts', count(/<string name="Name">(Strawberry|Banana|Mango|Blueberry|Coconut|Pineapple|Orange|Kiwi|Milk|Lime|Peach|Raspberry)<\/string>/g) === 12, String(count(/<string name="Name">(Strawberry|Banana|Mango|Blueberry|Coconut|Pineapple|Orange|Kiwi|Milk|Lime|Peach|Raspberry)<\/string>/g)));
check('buy pad part', /<string name="Name">BuyPad<\/string>/.test(xml));
check('shop server script', /<string name="Name">ShopServer<\/string>/.test(xml));
check('buy pad script', /<string name="Name">BuyPadScript<\/string>/.test(xml));
check('recipes module script', /<string name="Name">SmoothieRecipes<\/string>/.test(xml));
check('fourteen recipes', count(/ingredients = \{/g) === 14, String(count(/ingredients = \{/g)));
check('new recipe names', /Sunrise Smoothie/.test(xml) && /Berry Banana/.test(xml) && /Peach Paradise/.test(xml) && /Coco Lime Cooler/.test(xml));
check('milestone bonuses', /local MILESTONES = \{ 5, 10, 25, 50 \}/.test(xml) && /Milestone! \+\$/.test(xml));
check('recipe ingredient matching', /function Recipes\.findByIngredients\(mix\)/.test(xml));
check('take order prompt is created', /makePrompt\(counter, "TakeOrder"/.test(xml));
check('blend prompt is created', /makePrompt\(blender, "Blend"/.test(xml));
check('clear prompt is created', /makePrompt\(blender, "Clear"/.test(xml));
check('ingredient prompts are created', /makePrompt\(station, "Add"/.test(xml));
check('mix tracks added ingredients', /table\.insert\(mix, ingredient\)/.test(xml));
check('blend finds the smoothie from the mix', /Recipes\.findByIngredients\(mix\)/.test(xml));
check('blend pays cash', /cash\.Value = cash\.Value \+ earned/.test(xml));
check('mystery smoothie fallback', /Mystery Smoothie/.test(xml));
check('perfect order bonus', /Perfect! Combo x/.test(xml));
check('daily special doubles a recipe', /local special = Recipes\.list/.test(xml) && /Daily special:/.test(xml) && /base = base \* 2/.test(xml));
check('combo streak', /GetAttribute\("Combo"\)/.test(xml) && /math\.min\(combo, 5\)/.test(xml));
check('served counter', /served\.Name = "Served"/.test(xml) && /served\.Value = served\.Value \+ 1/.test(xml));
check('recipe book board', /recipeLabel\.Text = "Daily special: "/.test(xml));
check('blend sparkles', /Instance\.new\("Sparkles"\)/.test(xml));
check('customer reacts', /customerLabel\.Text = "🧑 Thanks!"/.test(xml));
check('leaderstats cash setup', /leaderstats/.test(xml) && /cash\.Name = "Cash"/.test(xml));
check('buy pad raises tip bonus', /player:SetAttribute\("TipBonus"/.test(xml));
check('shift board part', /<string name="Name">ShiftBoard<\/string>/.test(xml));
check('achievement board part', /<string name="Name">AchievementBoard<\/string>/.test(xml));
check('lucky pad part', /<string name="Name">LuckyPad<\/string>/.test(xml));
check('lucky pad script', /<string name="Name">LuckyPadScript<\/string>/.test(xml));
check('shift timer', /local SHIFT_TIME = 120/.test(xml) && /Shift %d:%02d/.test(xml));
check('customer queue', /local MAX_QUEUE = 5/.test(xml) && /queue = queue \+ 1/.test(xml));
check('achievements', /First Pour/.test(xml) && /Milestone Master/.test(xml) && /local function unlock/.test(xml));
check('lucky double pay', /GetAttribute\("Lucky"\)/.test(xml) && /math\.random\(1, 4\) == 1/.test(xml));
check('job plaques', ['JobCashier', 'JobBlender', 'JobFetcher', 'JobCleaner'].every(function (n) { return new RegExp('<string name="Name">' + n + '<\\/string>').test(xml); }));
check('fruit crate', /<string name="Name">Crate<\/string>/.test(xml));
check('job system', /player:SetAttribute\("Job"/.test(xml) && /setJobUi/.test(xml) && /JOB_NAMES/.test(xml));
check('restock job', /Restock Fruit/.test(xml) && /unlock\("restocker"\)/.test(xml));
check('cleaner spills', /spawnSpill/.test(xml) && /Clean Spill/.test(xml) && /unlock\("spotless"\)/.test(xml));
check('eight achievements', count(/label = "[^"]+", unlocked = false/g) === 8, String(count(/label = "[^"]+", unlocked = false/g)));
check('three server scripts', count(/<Item class="Script"/g) === 3, String(count(/<Item class="Script"/g)));
check('no unresolved template markers', !/\?\?\?|PLACEHOLDER|__BLANKS__/.test(xml));

if (fail) { console.log('\n' + fail + ' FAILED for roblox-smoothie-shop.rbxlx'); process.exit(1); }
console.log('\nPASS: roblox-smoothie-shop.rbxlx place structure');
