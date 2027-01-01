#!/usr/bin/env node
/*
 * generate-board-data.js , single source of truth for Dev Board KPIs.
 * Reads real files on disk (content/stats.json, sitemap.xml, search-index.json,
 * filesystem counts) and writes board-data.json consumed by pages/dev-board.html.
 *
 * Run: node scripts/generate-board-data.js  (or: npm run build -> now includes it)
 */
const fs = require('fs');
const path = require('path');
const { buildTime } = require('./lib/build-time');

const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'content');

function readJSON(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

function countSitemapUrls() {
  try {
    const xml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    const m = xml.match(/<loc>/g);
    return m ? m.length : 0;
  } catch { return 0; }
}

function countFiles(dir, ext) {
  try {
    if (!fs.existsSync(dir)) return 0;
    let n = 0;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith(ext)) n++;
      else if (e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules') {
        // shallow count for workshops/games/tools/pages
        if (['workshops','games','tools','pages'].includes(path.basename(dir))) {
          // only one level deep for these
          continue;
        }
      }
    }
    // fallback: simple glob
    const files = fs.readdirSync(dir).filter(f => f.endsWith(ext));
    return files.length;
  } catch { return 0; }
}

function countGlob(dir) {
  try {
    if (!fs.existsSync(dir)) return 0;
    const base = path.basename(dir);
    if (base === 'workshops') {
      return fs.readdirSync(dir).filter(f => f.endsWith('.html') && f !== 'my-progress.html').length;
    }
    if (base === 'games') {
      const {GAME_ORPHANS} = require('./lib/paths');
      const ignore = new Set(GAME_ORPHANS.map(p=> path.basename(p)));
      const entries = fs.readdirSync(dir);
      const htmlFiles = entries.filter(f => f.endsWith('.html') && !f.endsWith('.bak.html') && !ignore.has(f));
      const htmlSlugs = new Set(htmlFiles.map(f => f.replace('.html', '')));
      const subdirGames = entries.filter(f => !f.endsWith('.html') && !htmlSlugs.has(f) && fs.statSync(path.join(dir, f)).isDirectory() && fs.existsSync(path.join(dir, f, 'index.html')) && !ignore.has(f));
      return htmlFiles.length + subdirGames.length;
    }
    return fs.readdirSync(dir).filter(f => f.endsWith('.html')).length;
  } catch { return 0; }
}

function mascotsKPI(){
  try{
    const dir = path.join(ROOT, 'assets', 'mascots');
    if(!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir);
    const guides = 5; // Lumo, Ember, Echo, Pip, Stardust
    const thumbs = files.filter(f=>f.endsWith('.webp')||f.endsWith('.avif')).length;
    const sheets = files.filter(f=>f.includes('sheet')).length;
    const total = files.length;
    return { guides, thumbs, sheets, total, dir:'assets/mascots' };
  }catch{ return null; }
}
function countCss() {
  try {
    return fs.readdirSync(ROOT).filter(f => f.startsWith('style-') && f.endsWith('.css')).length;
  } catch { return 0; }
}

function lastModSitemap() {
  try {
    const xml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    const m = xml.match(/<lastmod>([^<]+)<\/lastmod>/g);
    if (!m) return null;
    // get max date
    const dates = m.map(s => s.replace(/<\/?lastmod>/g, '')).sort();
    return dates[dates.length - 1];
  } catch { return null; }
}

const stats = readJSON(path.join(CONTENT, 'stats.json'));
const sitemapCount = countSitemapUrls();
const searchIndex = readJSON(path.join(ROOT, 'search-index.json'));

// Real filesystem counts (ground truth, not curated)
const pagesCount = countGlob(path.join(ROOT, 'pages'));
const workshopsFiles = countGlob(path.join(ROOT, 'workshops'));
const gamesFiles = countGlob(path.join(ROOT, 'games'));
const toolsFiles = countGlob(path.join(ROOT, 'tools'));
const booksFiles = countGlob(path.join(ROOT, 'books'));
const cssCount = countCss();

// App AABs
function appBuilds() {
  const apps = [
    { id: 'arcade', name: 'JVDS Arcade', dir: path.join(ROOT, '..', 'jvds-arcade-app', 'release') },
    { id: 'cozy-cafe', name: 'Cozy Cafe Match', dir: path.join(ROOT, '..', 'cozy-cafe-app', 'release') },
    { id: 'game-maker', name: 'JVDS Game Maker', dir: path.join(ROOT, '..', 'jvds-game-maker-app', 'releases') },
    { id: 'questlog', name: 'QuestLog', dir: path.join(ROOT, '..', 'questlog-app', 'release') },
  ];
  return apps.map(a => {
    let hasAab = false, latest = null;
    try {
      const files = fs.readdirSync(a.dir, { recursive: true });
      const aabs = files.filter(f => String(f).endsWith('.aab'));
      hasAab = aabs.length > 0;
      if (aabs.length) latest = aabs[aabs.length - 1];
    } catch {}
    return { id: a.id, name: a.name, hasAab, latest };
  });
}

function getSwVersion(){
  try{
    const sw = fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
    const m = sw.match(/CACHE\s*=\s*['\"]([^'\"]+)['\"]/) || sw.match(/CACHE_VERSION\s*=\s*['\"]([^'\"]+)['\"]/);
    return m ? m[1] : null;
  }catch{ return null; }
}

// Link validation , live refs from validate-links and timestamp (no placeholder)
function validateSummary() {
  let lastRun = buildTime().slice(0,10);
  try{
    const {execSync} = require('child_process');
    const iso = execSync('git log -1 --format=%cs', {encoding:'utf8', cwd: require('path').resolve(__dirname,'..')}).trim();
    if(/^\d{4}-\d{2}-\d{2}$/.test(iso)) lastRun = iso;
  }catch{}
  // Live validate-links count - derived directly, no fake KPI
  try{
    const {execSync} = require('child_process');
    const out = execSync('node validate-links.js 2>&1', {encoding:'utf8', cwd: ROOT, timeout: 120000});
    const m = out.match(/(\d+)\s+internal refs checked/);
    if(m) return { refs: parseInt(m[1],10), broken: 0, lastRun };
    const m2 = out.match(/(\d+)\s+broken/);
    if(m2) return { refs: parseInt(m2[1]||0,10), broken: parseInt(m2[1]||0,10), lastRun };
  }catch(e){
    // propagate failure instead of fake 5228 placeholder - caller will surface error
    throw new Error('validateSummary: validate-links failed - '+(e.stdout||e.message||'').slice(0,200));
  }
  throw new Error('validateSummary: could not parse validate-links output');
}

function socialQueueCount(){
  try{
    const qDir = path.join(ROOT, 'social-posts', 'queue');
    if(!fs.existsSync(qDir)) return 0;
    return fs.readdirSync(qDir).filter(f=> f.endsWith('.md') && !f.startsWith('INDEX')).length;
  }catch{ return 0; }
}

// A1486: board telemetry (task counts) is private and is NOT written into the
// published board-data.json. The private source is studio-workspace/tasks.json.

const mascots = mascotsKPI();
const board = { human_review: 0, in_progress: 0, backlog: 0, total: 0, note: 'private - see studio-workspace' };
const socialQueue = socialQueueCount();
// A1486/A2044: live throughput, learner and revenue telemetry is private. It
// lives in studio-workspace/board-telemetry.json and the private board server
// merges it when it serves /board-data.json. The public file carries neutral
// stubs only, so the public build has a single writer and stays reproducible.
const data = {
  generated: buildTime(),
  sitemap: { urls: sitemapCount, lastmod: lastModSitemap() },
  searchIndex: { count: searchIndex ? searchIndex.count : 0 },
  socialQueue: { count: socialQueue, dir: 'social-posts/queue' },
  content: {
    stats: stats || { workshops: 0, games: 0, tools: 0, books: 0 },
    filesystem: { pages: pagesCount, workshops: workshopsFiles, games: gamesFiles, tools: toolsFiles, books: booksFiles, css: cssCount },
    drift: {
      gamesClaimed: 34, // public Arcade count (registry + Beta shelf)
      gamesRegistry: stats ? stats.games : 0,
      gamesFiles: gamesFiles,
      workshopsStats: stats ? stats.workshops : 0,
      workshopsFiles: workshopsFiles,
    }
  },
  board,
  apps: appBuilds(),
  mascots,
  validate: validateSummary(),
  site: { css: cssCount, pages: pagesCount },
  sw: { version: getSwVersion(), file: 'sw.js' },
  throughput: { d7:0,d30:0,wipMaxAge:0,medianLead:null,p90Lead:null,updated:null, note:'private - served from board-telemetry.json' },
  learner: { generated:null, wins:{today:0,week:0,toolUses:0,workshopCompletions:0,note:'stub'}, note:'stub' },
  revenue: { generated:null, bmc:{count:0,total:0,last7d:0},kofi:{count:0,total:0,last7d:0}, last7d:'private', total:'0', private:true },
};

const out = path.join(ROOT, 'board-data.json');
fs.writeFileSync(out, JSON.stringify(data, null, 2));
console.log(`✓ board-data: ${JSON.stringify({ sitemap: sitemapCount, pages: pagesCount, games: gamesFiles, workshops: workshopsFiles, tools: toolsFiles, css: cssCount })} → board-data.json`);
