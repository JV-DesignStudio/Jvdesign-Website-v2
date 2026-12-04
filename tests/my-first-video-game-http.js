/* A2522: Hub + visual aids checks for My First Video Game (Godot 4 series).
   Verifies ENGINE-FEEL canvas removed, Godot Lab card present, node tree diagram,
   script template copy button at 390px + 1440px, all 9 episodes linked, no overflow. */
const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'..');
const EPISODES=[
  'godot-racing-workshop.html','jump-jump-mario-workshop.html','nuclear-throne-guide.html',
  'fairy-survivors-guide.html','barrel-blast-workshop.html','pixel-quest-workshop.html',
  'night-watch-workshop.html','night-watch-part2-workshop.html','night-watch-part3-workshop.html'
];
let failures=0;
function check(name,ok,detail=''){console.log((ok?'PASS ':'FAIL ')+name+(detail?' , '+detail:''));if(!ok)failures++;}
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.zip':'application/zip','.ico':'image/x-icon','.cjs':'application/javascript'};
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
  const browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--enable-features=Permissions-ClipboardWriteWithoutPermission']});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await browser.defaultBrowserContext().overridePermissions(base,['clipboard-read','clipboard-write']);
    await page.setRequestInterception(true);
    page.on('request',r=>r.url().startsWith(base)||r.url().startsWith('data:')?r.continue():r.abort());

    // Desktop checks
    await page.setViewport({width:1440,height:900});
    await page.goto(base+'/workshops/my-first-video-game.html',{waitUntil:'load'});
    if(await page.$('#cookie-decline'))await page.click('#cookie-decline');

    const hub=await page.evaluate((eps)=>({
      noEngineFeel:!document.querySelector('[data-engine-feel="godot"]'),
      labCard:!!document.querySelector('.godot-lab-card'),
      labCardHref:(document.querySelector('.glc-btn')||{}).href||'',
      gvsSection:!!document.querySelector('.gvs-section'),
      copyBtn:!!document.querySelector('.gvs-copy-btn'),
      codeEl:!!document.getElementById('gvs-code-1'),
      gravityText:/const GRAVITY/.test(document.body.innerText),
      defyGravity:/Defy Gravity/.test(document.body.innerText),
      isOnFloor:/is_on_floor/.test(document.body.innerText),
      links:eps.filter(f=>!!document.querySelector('a[href="'+f+'"]')).length,
      dashes:(document.body.innerText.match(/[\u2013\u2014]/g)||[]).length,
      sw:document.documentElement.scrollWidth
    }),EPISODES);

    check('no ENGINE-FEEL canvas',hub.noEngineFeel);
    check('Godot Lab launch card present',hub.labCard);
    check('lab card links starter project',hub.labCardHref.includes('project=starter'));
    check('node tree diagram section present',hub.gvsSection);
    check('script copy button present at 1440px',hub.copyBtn);
    check('copy target element present',hub.codeEl);
    check('GRAVITY constant in script template',hub.gravityText);
    check('Defy Gravity quest present',hub.defyGravity);
    check('is_on_floor check in quest',hub.isOnFloor);
    check('all 9 episodes linked',hub.links===EPISODES.length,'links '+hub.links);
    check('hub no dashes',hub.dashes===0,'dashes '+hub.dashes);
    check('hub 1440px no overflow',hub.sw<=1442,hub.sw+'');
    check('hub no browser errors',errors.length===0,errors.slice(0,2).join(' | '));

    // Copy button click at 1440px - mock clipboard so test does not depend on browser security model
    await page.evaluate(()=>{ Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.resolve()},writable:true,configurable:true}); });
    await page.click('.gvs-copy-btn');
    await page.waitForFunction(()=>(document.querySelector('.gvs-copy-btn')||{}).textContent==='Copied!',{timeout:2000}).catch(()=>{});
    const copiedText=await page.$eval('.gvs-copy-btn',el=>el.textContent);
    check('copy button shows Copied! feedback at 1440px',copiedText==='Copied!',copiedText);

    // Mobile checks
    await page.setViewport({width:390,height:844,isMobile:true});
    await page.reload({waitUntil:'load'});
    const mob=await page.evaluate(()=>({
      sw:document.documentElement.scrollWidth,
      copyBtn:!!document.querySelector('.gvs-copy-btn')
    }));
    check('hub 390px no overflow',mob.sw<=392,'scrollWidth '+mob.sw);
    check('copy button present at 390px',mob.copyBtn);

    // Copy button click at 390px - mock clipboard
    await page.evaluate(()=>{ Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.resolve()},writable:true,configurable:true}); });
    await page.click('.gvs-copy-btn');
    await page.waitForFunction(()=>(document.querySelector('.gvs-copy-btn')||{}).textContent==='Copied!',{timeout:2000}).catch(()=>{});
    const copiedMob=await page.$eval('.gvs-copy-btn',el=>el.textContent);
    check('copy button shows Copied! feedback at 390px',copiedMob==='Copied!',copiedMob);

  } finally { await browser.close(); await new Promise(r=>server.close(r)); }
  console.log(failures?('\n'+failures+' FAILED'):'\nALL PASS');
  process.exit(failures?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
