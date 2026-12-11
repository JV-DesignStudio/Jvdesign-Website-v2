/* Game-count single source of truth.
   The public "N games" total is the Arcade line-up: the curated registry plus
   the Beta shelf in games-extras.js. Noindex pages that are not in either list
   are NOT counted. This guard keeps the data, homepage stat and marketing lines
   from drifting apart. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '..');
let failures = 0;
const check = (n, ok, d = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' , ' + d : '')); if (!ok) failures++; };

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'games-registry.js'), 'utf8'), ctx);
const registry = (ctx.window.JVDS_GAMES || []).length;
const extraCtx = { window: {} };
vm.createContext(extraCtx);
vm.runInContext(fs.readFileSync(path.join(root, 'games-extras.js'), 'utf8'), extraCtx);
const extras = (extraCtx.window.JVDS_EXTRA_GAMES || []).length;
const publicGames = registry + extras;
check('games-registry.js loads and lists games', publicGames > 0, 'registry=' + registry + ' + beta=' + extras);

const gdir = path.join(root, 'games');
const files = fs.readdirSync(gdir).filter(f => f.endsWith('.html'));
const noindex = new Set(files.filter(f => /name="robots"[^>]*noindex/i.test(fs.readFileSync(path.join(gdir, f), 'utf8'))));
const indexable = files.filter(f => !noindex.has(f));
const registryFiles = (ctx.window.JVDS_GAMES || []).concat(extraCtx.window.JVDS_EXTRA_GAMES || []).map(g => g.file).filter(Boolean);
const missing = registryFiles.filter(f => !files.includes(f));
check('every registry game has a page on disk', missing.length === 0, missing.join(', '));
const unregistered = indexable.filter(f => !registryFiles.includes(f));
check('every indexable game page is in the registry', unregistered.length === 0, unregistered.join(', '));

const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const m = idx.match(/<div class="stat-num">(\d+)<\/div>\s*<div class="stat-label">Games<\/div>/);
check('homepage games stat derives from the public game count', !!m && +m[1] === publicGames, m ? ('about stat ' + m[1]) : 'missing about games stat');
check('homepage loads games-registry.js', /games-registry\.js/.test(idx));

const statFiles = ['pages/press.html', 'pages/discovery_session.html', 'pages/about.html'];
const re = /(\d+)\s+(?:free\s+|listed\s+|playable\s+|browser\s+)*games/gi;
for (const rel of statFiles) {
  const h = fs.readFileSync(path.join(root, rel), 'utf8');
  let mm; const nums = [];
  while ((mm = re.exec(h))) nums.push(+mm[1]);
  const bad = nums.filter(n => n !== publicGames);
  check(rel + ' game totals match the public game count', bad.length === 0, bad.length ? ('found ' + [...new Set(bad)].join('/')) : ('numbers ' + ([...new Set(nums)].join('/') || 'none')));
}

console.log(failures ? ('\n' + failures + ' FAILED') : '\nALL PASS');
process.exit(failures ? 1 : 0);
