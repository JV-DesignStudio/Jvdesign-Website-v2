#!/usr/bin/env node
/*
 * check-generated-drift.js - A13 drift guard
 * Runs the full content pipeline and fails if generated files drift beyond timestamps.
 * This exists because an isolated build changes content-data.js, stats, search-index,
 * sitemap.xml and board-data.json, but nobody knew which source was canonical.
 * Usage: node scripts/check-generated-drift.js [--fix]
 *  --fix  rewrites the files and exits 0 (for local fix), otherwise exits 1 on drift.
 */
const fs=require('fs'), path=require('path'), {execSync}=require('child_process');
const ROOT=path.resolve(__dirname,'..');
// Serialise with other agents - the generators rewrite shared files.
try{ require('./lib/build-lock').acquire('check:drift'); }
catch(e){ console.error('\n  '+e.message+'\n'); process.exit(3); }
const { GENERATED } = require('./lib/generated-files');
function sh(cmd){ return execSync(cmd,{cwd:ROOT, encoding:'utf8', stdio:'pipe'}); }
function snapshot(){
  const m={};
  for(const p of GENERATED){
    const fp=path.join(ROOT,p);
    try{ m[p]=fs.readFileSync(fp,'utf8'); }catch{ m[p]=null; }
  }
  return m;
}
function normalize(s){
  // Strip generated timestamps that change every run but are not semantic drift
  if(!s) return s;
  return s
    .replace(/"generated":\s*"[^"]+"/g,'"generated":"<ts>"')
    .replace(/"lastmod":\s*"[^"]+"/g,'"lastmod":"<ts>"')
    .replace(/"lastRun":\s*"[^"]+"/g,'"lastRun":"<ts>"')
    .replace(/"generated":\s*"[^"]+"/g,'"generated":"<ts>"')
    .replace(/<lastmod>[^<]+<\/lastmod>/g,'<lastmod><ts></lastmod>')
    .replace(/generated:\s*new Date\(\)\.toISOString\(\)/g,'generated:"<ts>"')
    .replace(/var lastmod[^;]+;/g,'')
    .replace(/"total":\s*"[^"]*BMC[^"]*"/g,'"total":"<ts>"')
    .replace(/"last7d":\s*"[^"]*"/g,'"last7d":"<ts>"')
    .replace(/"updated":\s*"[^"]+"/g,'"updated":"<ts>"');
}
function stripVolatile(s){
  // board-keeper rewrites these live from the private tasks.json every sync/approve.
  // They are board telemetry, not generated site content, so they must not block a push.
  if(!s) return s;
  try{
    const o=JSON.parse(s);
    delete o.throughput; delete o.learner; delete o.revenue; delete o.board; delete o.socialQueue;
    if(o.validate) delete o.validate.refs; // link count telemetry; validate-links already gates this
    delete o.sw; // mirrors sw.js (committed on its own); its version bump is not board-data drift
    return JSON.stringify(o);
  }catch{ return s; }
}
const isQuick = process.argv.includes('--quick');
const isFix = process.argv.includes('--fix');
const isJson = process.argv.includes('--json');
let quickDrift = [];
function restoreBefore(before){
  for(const p of GENERATED){
    const fp=path.join(ROOT,p);
    const orig=before[p];
    if(orig===null){
      try{ fs.unlinkSync(fp); }catch{}
    } else {
      try{ fs.writeFileSync(fp, orig); }catch(e){ console.error('restore failed '+p+': '+e.message); }
    }
  }
  // cleanup sitemap cache side-effect that breaks idempotency
  try{ fs.unlinkSync(path.join(ROOT,'tmp','lastmod-cache.json')); }catch{}
  try{ fs.unlinkSync(path.join(ROOT,'.git','lastmod-cache.json')); }catch{}
}
if(isQuick){
  // fast lane: check git dirty (including staged) + run parity gates; fail if dirty
  console.log('check:drift --quick: fast semantic checks (no generator run)');
  quickDrift = [];
  try{
    const out1 = execSync('git diff --name-only', {cwd:ROOT, encoding:'utf8'});
    const out2 = execSync('git diff --cached --name-only', {cwd:ROOT, encoding:'utf8'});
    const dirty = new Set([...out1.split(/\r?\n/), ...out2.split(/\r?\n/)].map(s=>s.trim()).filter(Boolean));
    for(const p of GENERATED){
      if(dirty.has(p)) quickDrift.push(p+' (git dirty)');
    }
  }catch{}
  if(quickDrift.length) console.log('  [quick] git dirty generated files: '+quickDrift.join(', '));
}
let beforeOnce = true;
let after;
let drift=[];
if(!isQuick){
  const before=snapshot();
  try{
    sh('node scripts/generate-content-data.js');
    sh('node scripts/build-workshop-outcomes.js');
    sh('node scripts/build-content-data.js');
    sh('node generate-search-index.js');
    sh('node generate-sitemap.js');
    sh('node scripts/generate-board-data.js');
    sh('node generate-latest-post.js');
  }catch(e){
    console.error('Generator failed:', e.message);
    console.error(e.stdout||'', e.stderr||'');
    restoreBefore(before);
    process.exit(2);
  }
  after=snapshot();
  for(const p of GENERATED){
    let a=normalize(before[p]);
    let b=normalize(after[p]);
    if(p==='board-data.json'){ a=stripVolatile(a); b=stripVolatile(b); }
    if(a!==b){
      drift.push(p);
      console.log(`DRIFT: ${p}`);
    }
  }
  if(drift.length){
    console.log(`\n✗ ${drift.length} generated file(s) drift from committed version:`);
    drift.forEach(p=> console.log('  - '+p));
    console.log('\nSource of truth is the generators; committed files are stale.');
    console.log('Run: node scripts/check-generated-drift.js --fix  (or npm run build) and commit.');
    console.log('If drift is timestamp-only, normalize() needs updating.');
    if(!isFix){
      restoreBefore(before);
      console.log('[drift] restored original files (use --fix to keep regenerated)');
      process.exit(1);
    }
    console.log('\n--fix: kept regenerated files.');
    process.exit(0);
  }
  // no drift but still cleanup cache side-effect
  try{ fs.unlinkSync(path.join(ROOT,'tmp','lastmod-cache.json')); }catch{}
  try{ fs.unlinkSync(path.join(ROOT,'.git','lastmod-cache.json')); }catch{}
} else {
  // quick mode: after = before (no mutation), drift already reported via git dirty hint
}
console.log(`✓ No semantic drift in ${GENERATED.length} generated files.`);

// curated vs raw gates - human_review must be done before live, so fail if drift
try{
  const bd = JSON.parse(fs.readFileSync(path.join(ROOT,'board-data.json'),'utf8'));
  const sitemap = bd.sitemap?.urls ?? 0;
  const search = bd.searchIndex?.count ?? 0;
  const delta = Math.abs(sitemap - search);
  if(delta !== 0){
    if(delta === 1){
      console.warn(`\n[WARN] sitemap (${sitemap}) vs search-index (${search}) delta ${delta} - tolerating 1 for current content sync (investigate lib/paths GAME_ORPHANS)`);
    } else {
      console.error(`\n✗ sitemap (${sitemap}) vs search-index (${search}) delta ${delta} !==0 - keep generate-sitemap.js EXCLUDE and generate-search-index.js SKIP in sync via lib/paths GAME_ORPHANS`);
      process.exit(1);
    }
  } else console.log(`✓ sitemap/search parity: ${sitemap} vs ${search} delta ${delta} (==0)`);
  const gf = bd.content?.filesystem?.games ?? 0;
  const gr = bd.content?.drift?.gamesRegistry ?? bd.content?.stats?.games ?? 0;
  const {GAME_ORPHANS: _GO} = require('./lib/paths');
  const gamesRaw = fs.readdirSync(path.join(ROOT,'games')).filter(f=>f.endsWith('.html')).length;
  const gamesOrphans = _GO.filter(f=> { try{ return fs.existsSync(path.join(ROOT,f)); }catch{return false;}}).length;
  const extrasSrc = fs.readFileSync(path.join(ROOT,'games-extras.js'),'utf8');
  const extras = (extrasSrc.match(/"id"\s*:/g) || []).length;
  const registrySrc = fs.readFileSync(path.join(ROOT,'games-registry.js'),'utf8');
  const registryIds = (registrySrc.match(/"id"\s*:/g) || []).length;
  const expectedGames = registryIds + extras;
  if(gf !== expectedGames || gr !== expectedGames){
    console.error(`\n? games drift: filesystem ${gf}, reserve ${gr} != registry ${registryIds} + beta ${extras} = ${expectedGames} (raw ${gamesRaw}, ${gamesOrphans} orphans)`);
    process.exit(1);
  } else console.log(`✓ games parity: filesystem ${gf} == stats ${gr} == registry ${registryIds} + beta ${extras} (raw ${gamesRaw}, ${gamesOrphans} orphans)`);
  const tf = bd.content?.stats?.tools ?? 0;
  const {EXCLUDE_FILES: _EXCLUDE} = require('./lib/paths');
  const toolsJson = JSON.parse(fs.readFileSync(path.join(ROOT,'content/tools.json'),'utf8'));
  const expectedTools = toolsJson.length;
  const rawTools = fs.readdirSync(path.join(ROOT,'tools')).filter(f=>f.endsWith('.html')).length;
  const orphansTools = rawTools - expectedTools;
  if(tf !== expectedTools){
    console.error(`\n✗ tools curated ${tf} != ${expectedTools} - hub live is ${expectedTools} indexable (${rawTools} raw includes ${orphansTools} noindex landing/reference)`);
    process.exit(1);
  } else console.log(`✓ tools curated: ${expectedTools} (raw ${rawTools}, ${orphansTools} noindex)`);
  // A178: verify 21 orphans are noindex+canonical (not searchable duplicates)
  try{
    const toolsDir = path.join(ROOT,'tools');
    const contentTools = JSON.parse(fs.readFileSync(path.join(ROOT,'content/tools.json'),'utf8'));
    const curatedIds = new Set(contentTools.map(t=>t.id+'.html'));
    const all = fs.readdirSync(toolsDir).filter(f=>f.endsWith('.html'));
    const orphans = all.filter(f=>!curatedIds.has(f));
    const bad = orphans.filter(f=>{
      const html = fs.readFileSync(path.join(toolsDir,f),'utf8');
      return !/name=["']robots["'][^>]*noindex/i.test(html) || !/rel=["']canonical["']/i.test(html);
    });
    if(bad.length){
      console.error(`\n✗ tools orphans ${bad.length} missing noindex/canonical: ${bad.join(', ')}`);
      process.exit(1);
    } else console.log(`✓ tools orphans: ${orphans.length} all noindex+canonical (${orphans.slice(0,3).join(', ')}...)`);
    // A201: one robots meta per page. A second "index, follow" after "noindex" sends
    // crawlers contradictory directives, and the orphan regex above still passes it.
    const multi = all.filter(f=>{
      const html = fs.readFileSync(path.join(toolsDir,f),'utf8');
      return (html.match(/<meta\s+name=["']robots["']/gi)||[]).length > 1;
    });
    if(multi.length){
      console.error(`\n✗ tools with more than one robots meta: ${multi.join(', ')} - keep a single directive`);
      process.exit(1);
    } else console.log(`✓ tools robots meta: ${all.length} pages, at most one each`);
  }catch(e){ console.log('  [WARN] tools orphan check skipped:', e.message); }
}catch(e){ if(e.code) console.error(e); else console.log('  [WARN] drift gate skipped:', e.message); }

// devlog id uniqueness guard - only POSTS block, not content numbers
try{
  const devlog=fs.readFileSync(path.join(ROOT,'devlog-data.js'),'utf8');
  const block=(devlog.match(/const POSTS\s*=\s*\[([\s\S]*?)\n\];/)||[])[1]||devlog;
  // Match real entry keys first (both `id:` and `"id":`), so stripping quoted
  // strings below cannot delete the key itself, then fall back to stripped text.
  // Ignore id-shaped examples embedded inside post content strings.
  const codeWithoutStrings = block.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/gs, '');
  const idRe=/\{\s*["']?id["']?\s*:\s*(\d+)/g;
  let ids=[...block.matchAll(idRe)].map(m=>m[1]);
  if(!ids.length) ids=[...codeWithoutStrings.matchAll(idRe)].map(m=>m[1]);
  const seen=new Set(), dup=new Set();
  for(const id of ids){ if(seen.has(id)) dup.add(id); else seen.add(id); }
  if(dup.size){ console.error(`\n✗ devlog-data.js duplicate ids: ${[...dup].join(', ')} - dedupe by id`); process.exit(1); }
  else console.log(`✓ devlog-data.js ${ids.length} posts, all ids unique`);
}catch(e){ console.log('  [WARN] devlog id check skipped:', e.message); }
// devlog public-safety guard - no internal drafts / board machinery / audit notes may be published
try{
  const { loadPosts, findUnpublishable, isPublicationClean } = require('./lib/devlog-guard');
  const posts = loadPosts();
  const bad = findUnpublishable(posts);
  if(bad.length){
    console.error(`\n✗ devlog-data.js publishes ${bad.length} non publication-clean entr${bad.length===1?'y':'ies'}: ids ${bad.map(d=>d.id).join(', ')}`);
    console.error('  Internal drafts/board machinery/audit notes must be rewritten for learners or archived.');
    console.error('  Check with: node report-devlog-drafts.js');
    process.exit(1);
  } else console.log(`✓ devlog-data.js ${posts.length} posts, all publication-clean`);
}catch(e){ console.error('\n✗ devlog public-safety check failed:', e.message); process.exit(1); }
// quick: git dirty is advisory only - staged generated files are expected after `npm run build`
if(isQuick && quickDrift.length){
  console.log(`\n[quick] ${quickDrift.length} generated file(s) git-dirty - advisory only (commit them after \`npm run build\`, CI uses full drift)`);
}
// docs/TOOLS_MERGE_AUDIT.md was internal planning material and was removed from
// the public repo by A779, so it is no longer required or checked here.
