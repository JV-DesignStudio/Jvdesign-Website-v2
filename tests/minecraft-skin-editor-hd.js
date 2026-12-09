const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'..');
let failures=0;
function check(name,ok,detail=''){console.log((ok?'PASS ':'FAIL ')+name+(detail?' , '+detail:''));if(!ok)failures++;}
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.zip':'application/zip','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff'};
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
  const browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-setuid-sandbox']});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'){const t=m.text();if(!/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|WebGL/.test(t))errors.push('console: '+t);}});
    await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await page.goto(base+'/tools/minecraft-skin-editor.html',{waitUntil:'domcontentloaded',timeout:15000});
    // Switch to the 128 HD grid (applied on reload).
    await page.evaluate(()=>{try{localStorage.setItem('jvds_minecraft_skin_hd','1');}catch(e){}});
    await page.reload({waitUntil:'domcontentloaded'});
    await new Promise(r=>setTimeout(r,1500));

    const d=await page.evaluate(()=>{
      const api=window.JVDSMinecraftSkin;
      if(!api) return {err:'no api'};
      api.setMode('full');
      api.setColor('#ff0000'); api.setTool('pencil'); api.setBrush(1);
      api.paintPixel(64,64);
      const data=api.getData();
      const i=(64*128+64)*4;
      const painted={r:data[i],g:data[i+1],b:data[i+2],a:data[i+3]};
      const uv=api.uvToPixel({x:0.5,y:0.5});
      const tg=document.getElementById('msTemplateGrid');
      const card=tg&&tg.closest?tg.closest('.ms-card'):null;
      return {
        size:api.size,
        hd:api.getHD(),
        dataLen:data.length,
        canvasW:document.getElementById('msSkin').width,
        painted,
        uv,
        templateBtns:document.querySelectorAll('#msTemplateGrid .ms-template-btn').length,
        dressUpHidden:!card||getComputedStyle(card).display==='none',
        check:api.checkSkin(),
        hdStarterFilled:(function(){ api.applyTemplate('ember'); var hd=api.getData(),n=0; for(var k=3;k<hd.length;k+=4) if(hd[k]>0) n++; return n; })(),
        scrollWidth:document.documentElement.scrollWidth,
        clientWidth:document.documentElement.clientWidth
      };
    });
    if(d.err){ check('HD page exposes API', false, d.err); }
    else{
      check('HD mode is 128x128', d.size===128 && d.hd===true, String(d.size));
      check('HD pixel buffer is 128x128x4', d.dataLen===128*128*4, String(d.dataLen));
      check('HD paint canvas is sized to the 128 grid', d.canvasW % 128 === 0 && d.canvasW >= 512, String(d.canvasW));
      check('painting works on the 128 grid', d.painted.r>200 && d.painted.a>200, JSON.stringify(d.painted));
      check('UV centre maps to pixel 64,64', d.uv[0]===64 && d.uv[1]===64, JSON.stringify(d.uv));
      check('HD offers the starter skins', d.templateBtns>=17 && d.dressUpHidden===false && d.hdStarterFilled>2000, JSON.stringify({btns:d.templateBtns,hidden:d.dressUpHidden,filled:d.hdStarterFilled}));
      check('ready-check runs at 128', d.check && d.check.total>0 && d.check.model, JSON.stringify(d.check));
      check('HD no overflow', d.scrollWidth<=d.clientWidth+2, d.scrollWidth+'/'+d.clientWidth);
    }
    check('HD no runtime errors', errors.length===0, errors.slice(0,2).join(' | '));
    await page.evaluate(()=>{try{localStorage.setItem('jvds_minecraft_skin_hd','0');}catch(e){}});
  } finally { await browser.close(); await new Promise(r=>server.close(r)); }
  console.log(failures?('\n'+failures+' FAILED'):'\nALL HD CHECKS PASSED');
  process.exit(failures?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
