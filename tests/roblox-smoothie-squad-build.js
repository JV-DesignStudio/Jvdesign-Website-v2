const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const builder = require(path.join(root, 'roblox', 'smoothie-squad', 'build.js'));
const sourceDir = builder.SRC;
const sourceFiles = ['ShopServer.lua', 'SmoothieClient.lua', 'GameConfig.lua', 'SmoothieRecipes.lua', 'BuyPadScript.lua', 'LuckyPadScript.lua'];

let fail = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) fail++;
};

check('base place exists', fs.existsSync(builder.BASE));
for (const file of sourceFiles) {
  const full = path.join(sourceDir, file);
  check('source exists: ' + file, fs.existsSync(full));
}

const expected = builder.build();
const actual = fs.readFileSync(builder.OUTPUT, 'utf8');
check('built place matches checked-in sources', actual === expected, actual.length + ' bytes');
check('build is deterministic', builder.build() === expected);

let combined = '';
for (const file of sourceFiles) {
  const text = fs.readFileSync(path.join(sourceDir, file), 'utf8');
  combined += text + '\n';
  check('no CDATA break in ' + file, !text.includes(']]>'));
}
check('no real-money purchases', !/MarketplaceService|GamePassService|PromptGamePassPurchase|PromptProductPurchase|ProcessReceipt|DeveloperProduct/.test(combined));
check('client uses gamepad bindings', /ContextActionService/.test(combined) && /Enum\.KeyCode\.ButtonY/.test(combined));
check('server validates ingredient names', /Recipes\.isIngredient/.test(combined));
check('server saves progress', /DataStoreService/.test(combined) && /BindToClose/.test(combined));

try {
  assert.strictEqual(actual, expected);
} catch (error) {
  fail++;
}

if (fail) {
  console.log('\n' + fail + ' FAILED for the Smoothie Squad build');
  process.exit(1);
}
console.log('\nPASS: Smoothie Squad builds from source and is up to date');
