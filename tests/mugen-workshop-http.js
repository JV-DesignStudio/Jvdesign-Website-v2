const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'..');
let failures=0;
function check(name,ok,detail=''){console.log((ok?'PASS ':'FAIL ')+name+(detail?' , '+detail:''));if(!ok)failures++;}
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.zip':'application/zip','.pptx':'application/octet-stream','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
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
    const page=await browser.newPage();
    page.setDefaultNavigationTimeout(45000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request',r=>r.url().startsWith(base)||r.url().startsWith('data:')?r.continue():r.abort());
    await page.setViewport({width:1440,height:900});

    await page.goto(base+'/workshops/mugen-workshop.html',{waitUntil:'domcontentloaded'});
    const d=await page.evaluate(()=>({
      download:!!document.querySelector('.dl-desc'),
      desc:(document.querySelector('.dl-desc')||{}).textContent||'',
      headings:document.querySelectorAll('h1,h2').length,
      dashes:(document.body.innerText.match(/[\u2013\u2014]/g)||[]).length,
      banned:/\b(teacher|teachers|teaching|tutor|mentor|mentoring|curriculum)\b/i.test(document.body.innerText),
      sw:document.documentElement.scrollWidth
    }));
    check('page loads with the download card',d.download);
    check('download copy is present',/MUGEN/i.test(d.desc)||d.desc.length>10,'desc '+d.desc.slice(0,40));
    check('page has headings',d.headings>=2,'headings '+d.headings);
    check('no dashes',d.dashes===0,'dashes '+d.dashes);
    check('no banned terminology',!d.banned);
    check('desktop no overflow',d.sw<=1442,d.sw+'');
    check('no browser errors',errors.length===0,errors.slice(0,2).join(' | '));

    errors.length=0;
    await page.setViewport({width:390,height:844,isMobile:true});
    await page.reload({waitUntil:'domcontentloaded'});
    const mob=await page.evaluate(()=>document.documentElement.scrollWidth);
    check('390px no overflow',mob<=392,'scrollWidth '+mob);
    check('390px no browser errors',errors.length===0,errors.slice(0,2).join(' | '));
  } finally { await browser.close(); await new Promise(r=>server.close(r)); }
  console.log(failures?('\n'+failures+' FAILED'):'\nALL PASS');
  process.exit(failures?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
