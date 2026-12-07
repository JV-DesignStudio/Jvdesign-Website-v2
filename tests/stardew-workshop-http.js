const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'..');
const EPISODES=[
  'stardew-world-ep1-setup.html','stardew-world-ep2-mods-folder.html','stardew-world-ep3-first-tile.html',
  'stardew-world-ep4-layers.html','stardew-world-ep5-tile-properties.html','stardew-world-ep6-build-and-decorate.html',
  'stardew-world-ep7-warps.html','stardew-world-ep8-new-area.html','stardew-world-ep9-package-mod.html',
  'stardew-world-ep10-troubleshoot.html','stardew-world-ep11-play-share.html','stardew-world-ep12-design.html'
];
let failures=0;
function check(name,ok,detail=''){console.log((ok?'PASS ':'FAIL ')+name+(detail?' , '+detail:''));if(!ok)failures++;}
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.zip':'application/zip','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://x').pathname);
  const f=path.join(root,u);
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('missing '+u);}
  res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});
  fs.createReadStream(f).pipe(res);
});
(async()=>{
  server.listen(0);
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await puppeteer.launch({headless:true,args:['--no-sandbox']});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request',r=>r.url().startsWith(base)||r.url().startsWith('data:')?r.continue():r.abort());
    await page.setViewport({width:1440,height:900});

    // Hub
    await page.goto(base+'/workshops/stardew-world-workshop.html',{waitUntil:'load'});
    const hub=await page.evaluate(()=>({
      episodes:document.querySelectorAll('a[href*="stardew-world-ep"]').length,
      hero:!!document.getElementById('sdHero'),
      prog:!!document.getElementById('sdProgText'),
      planner:!!document.getElementById('sdPlanner'),
      staleStudio:/browser studio|open the Studio|Start walk test|Download your mod/i.test(document.body.innerText),
      dashes:(document.body.innerText.match(/[\u2013\u2014]/g)||[]).length,
      sw:document.documentElement.scrollWidth
    }));
    check('hub lists the episode links',hub.episodes>=10,'links '+hub.episodes);
    check('hub has the living-world hero',hub.hero);
    check('hub has the progress dashboard',hub.prog);
    check('hub keeps the no-install map planner',hub.planner);
    check('hub has no stale browser-studio promise',!hub.staleStudio);
    check('hub has no dashes',hub.dashes===0);
    check('hub desktop no overflow',hub.sw<=1442,hub.sw+'');
    check('hub no browser errors',errors.length===0,errors.slice(0,2).join(' | '));

    // Engine hub
    errors.length=0;
    await page.goto(base+'/workshops/engine-stardew-valley.html',{waitUntil:'load'});
    const engine=await page.evaluate(()=>({
      setup:!!document.querySelector('.hub-setup'),
      gameLink:!!document.querySelector('.hub-setup a[href="https://www.stardewvalley.net/"]'),
      smapiLink:!!document.querySelector('.hub-setup a[href="https://smapi.io/"]'),
      desc:(document.querySelector('meta[name="description"]')||{}).content||'',
      paidFact:Array.from(document.querySelectorAll('.hub-fact')).some((f)=>/Free guides, paid game/i.test(f.textContent)),
      sw:document.documentElement.scrollWidth
    }));
    check('engine hub has the what-you-need setup panel',engine.setup);
    check('engine hub setup links the paid game',engine.gameLink);
    check('engine hub setup links SMAPI',engine.smapiLink);
    check('engine hub description names the paid game',/paid game/i.test(engine.desc),engine.desc);
    check('engine hub fact names the paid game',engine.paidFact);
    check('engine hub no browser errors',errors.length===0,errors.slice(0,2).join(' | '));
    check('engine hub desktop no overflow',engine.sw<=1442,engine.sw+'');

    // Episodes
    for(let i=0;i<EPISODES.length;i++){
      const file=EPISODES[i];
      const prev=i>0?EPISODES[i-1]:'stardew-world-workshop.html';
      const next=i<EPISODES.length-1?EPISODES[i+1]:'stardew-world-workshop.html';
      errors.length=0;
      await page.goto(base+'/workshops/'+file,{waitUntil:'load'});
      if(await page.$('#cookie-decline'))await page.click('#cookie-decline');
      const m=await page.evaluate(()=>({
        steps:document.querySelectorAll('.step-card').length,
        quizzes:document.querySelectorAll('.quiz-gate').length,
        firstOpen:!!document.querySelector('.step-card.open'),
        engine:!!window.WORKSHOP_KEY,
        nav:!!document.querySelector('.ep-nav'),
        navPrev:document.querySelector('.ep-nav-prev')?.getAttribute('href')||null,
        navNext:document.querySelector('.ep-nav-next')?.getAttribute('href')||null,
        needs:!!document.querySelector('.ws-needs'),
        gameLink:!!document.querySelector('.ws-needs a[href="https://www.stardewvalley.net/"]'),
        smapiLink:!!document.querySelector('.ws-needs a[href="https://smapi.io/"]'),
        finishHref:document.querySelector('.ws-finish-next')?.getAttribute('href')||null,
        dashes:(document.body.innerText.match(/[\u2013\u2014]/g)||[]).length,
        sw:document.documentElement.scrollWidth
      }));
      check(file+': 6 steps',m.steps===6,'steps '+m.steps);
      check(file+': 6 quiz gates',m.quizzes===6,'quizzes '+m.quizzes);
      check(file+': first step open',m.firstOpen);
      check(file+': engine key set',m.engine);
      check(file+': episode nav',m.nav);
      check(file+': prev episode link',m.navPrev===prev,'got '+m.navPrev);
      check(file+': next episode link',m.navNext===next,'got '+m.navNext);
      check(file+': what-you-need box',m.needs);
      check(file+': needs links the paid game',m.gameLink);
      check(file+': needs links SMAPI',m.smapiLink);
      check(file+': finish CTA goes to next episode',m.finishHref===next,'got '+m.finishHref);
      check(file+': no dashes',m.dashes===0,'dashes '+m.dashes);
      check(file+': no browser errors',errors.length===0,errors.slice(0,2).join(' | '));
      check(file+': desktop no overflow',m.sw<=1442,m.sw+'');
      await page.setViewport({width:390,height:844,isMobile:true});
      await page.reload({waitUntil:'load'});
      const mob=await page.evaluate(()=>document.documentElement.scrollWidth);
      check(file+': 390px no overflow',mob<=392,'scrollWidth '+mob);
      await page.setViewport({width:1440,height:900});
    }

    // Cheat sheet
    errors.length=0;
    await page.goto(base+'/workshops/stardew-modding-cheatsheet.html',{waitUntil:'load'});
    const cs=await page.evaluate(()=>({blocks:document.querySelectorAll('.code-block').length,dashes:(document.body.innerText.match(/[\u2013\u2014]/g)||[]).length}));
    check('cheat sheet has code blocks',cs.blocks>=6,'blocks '+cs.blocks);
    check('cheat sheet has no dashes',cs.dashes===0);
    check('cheat sheet no browser errors',errors.length===0,errors.slice(0,2).join(' | '));
  } finally { await browser.close(); await new Promise(r=>server.close(r)); }
  console.log(failures?('\n'+failures+' FAILED'):'\nALL PASS');
  process.exit(failures?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
