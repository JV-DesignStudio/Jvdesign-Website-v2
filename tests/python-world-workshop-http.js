const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'..');
const STUB='/workshops/python-world-workshop.html';
const TARGET='/workshops/my-first-python-game.html';
const EPISODES=['python-catch-workshop.html','python-platformer-workshop.html','python-dodge-workshop.html','python-maze-workshop.html','python-breakout-workshop.html','python-breakout-part2-workshop.html','python-platformer-part2-workshop.html'];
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
  // Static contract: python-world is retired as a redirect stub to the single hub.
  const stubHtml=fs.readFileSync(path.join(root,'workshops','python-world-workshop.html'),'utf8');
  check('stub redirects to the canonical hub',/http-equiv=["']refresh["'][^>]*url=\/workshops\/my-first-python-game\.html/i.test(stubHtml));
  check('stub canonical points at the canonical hub',/<link\s+rel=["']canonical["']\s+href=["']https:\/\/jvdesignstudio\.co\.uk\/workshops\/my-first-python-game\.html["']/i.test(stubHtml));
  check('stub is noindex so it leaves the sitemap/search',/<meta\s+name=["']robots["'][^>]*noindex/i.test(stubHtml));
  check('stub has a clickable fallback link',/href="\/workshops\/my-first-python-game\.html"/.test(stubHtml));
  check('stub is not a second workshop hub',!/py-ep/.test(stubHtml));

  server.listen(0);
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await puppeteer.launch({headless:true,args:['--no-sandbox']});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request',r=>{const u=r.url();(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))?r.continue():r.abort();});

    // The retired URL should send a real browser to the canonical hub.
    await page.goto(base+STUB,{waitUntil:'domcontentloaded'});
    let landed=false;
    try{await page.waitForFunction(t=>location.pathname.endsWith(t),{timeout:4000},TARGET.slice(TARGET.lastIndexOf('/')));landed=true;}catch{}
    check('browser follows the redirect to the canonical hub',landed,page.url());

    await page.setViewport({width:1440,height:1200});
    await page.goto(base+TARGET,{waitUntil:'load'});
    if(await page.$('#cookie-decline'))await page.click('#cookie-decline');
    const hub=await page.evaluate(()=>({
      episodeLinks:Array.from(document.querySelectorAll('a[href$="-workshop.html"]')).filter(a=>/python-(catch|platformer|dodge|maze|breakout)/.test(a.getAttribute('href')||'')).length,
      studio:!!document.querySelector('a[href*="python-studio.html"]'),
      sw:document.documentElement.scrollWidth
    }));
    check('canonical hub links every python episode',hub.episodeLinks>=7,'links '+hub.episodeLinks);
    check('canonical hub links the Python Studio',hub.studio);
    check('canonical hub desktop no overflow',hub.sw<=1442,hub.sw+'');
    await page.setViewport({width:390,height:844,isMobile:true});
    await page.reload({waitUntil:'load'});
    const mh=await page.evaluate(()=>document.documentElement.scrollWidth);
    check('canonical hub 390px no overflow',mh<=392,'scrollWidth '+mh);
    await page.setViewport({width:1440,height:900});

    // Episode pages keep their two-path handoff and build-your-own CTA.
    for(const file of EPISODES){
      errors.length=0;
      const exists=fs.existsSync(path.join(root,'workshops',file));
      check(file+' exists',exists);
      if(!exists)continue;
      await page.goto(base+'/workshops/'+file,{waitUntil:'load'});
      if(await page.$('#cookie-decline'))await page.click('#cookie-decline');
      const ep=await page.evaluate(()=>({
        handoff:/Two ways to follow along/.test(document.body.innerHTML)&&/python-studio\.html/.test(document.body.innerHTML),
        buildOwn:/Now build your own version/.test(document.body.innerHTML),
        dashes:(document.body.innerText.match(/[\u2013\u2014]/g)||[]).length,
        sw:document.documentElement.scrollWidth
      }));
      check(file+': shows the two-path CTA and links the Python Studio',ep.handoff);
      check(file+': ends with a build-your-own CTA',ep.buildOwn);
      check(file+': no dashes',ep.dashes===0,'dashes '+ep.dashes);
      check(file+': desktop no overflow',ep.sw<=1442,ep.sw+'');
      await page.setViewport({width:390,height:844,isMobile:true});
      await page.reload({waitUntil:'load'});
      const mob=await page.evaluate(()=>document.documentElement.scrollWidth);
      check(file+': 390px no overflow',mob<=392,'scrollWidth '+mob);
      await page.setViewport({width:1440,height:900});
    }
  } finally { await browser.close(); await new Promise(r=>server.close(r)); }
  console.log(failures?('\n'+failures+' FAILED'):'\nALL PASS');
  process.exit(failures?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
