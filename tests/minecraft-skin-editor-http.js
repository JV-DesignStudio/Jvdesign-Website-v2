const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');
const root = path.join(__dirname, '..');
const port = 19271;
const mime = {'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff'};
const server = http.createServer((req,res)=>{let url=decodeURIComponent(req.url.split('?')[0]);if(url==='/')url='/index.html';const file=path.normalize(path.join(root,url));if(!file.startsWith(path.normalize(root))){res.writeHead(403);res.end('Forbidden');return;}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);res.end('Not found');return;}res.writeHead(200, {'Content-Type': mime[path.extname(file)] || 'application/octet-stream'});res.end(data);});});
function listen(){return new Promise(resolve=>server.listen(port, resolve));}
let failures=0;function check(name, ok, detail=''){console.log((ok?'PASS ':'FAIL ')+name+(detail?' , '+detail:''));if(!ok)failures++;}
(async()=>{
 await listen();
 const browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-setuid-sandbox']});
 const page=await browser.newPage();
 const errors=[];
 function watchErrors(){page.on('pageerror',e=>errors.push('pageerror: '+e.message));page.on('console',m=>{if(m.type()==='error'){const text=m.text();if(!/ERR_NETWORK_ACCESS_DENIED|Failed to load resource|net::ERR|WebGL/.test(text))errors.push('console: '+text);}});}
 watchErrors();
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await page.goto(`http://127.0.0.1:${port}/tools/minecraft-skin-editor.html`,{waitUntil:'domcontentloaded',timeout:15000});
 await new Promise(r=>setTimeout(r,1400));
 const data=await page.evaluate(async()=>{
   const api=window.JVDSMinecraftSkin;
   const sleep=ms=>new Promise(r=>setTimeout(r,ms));
   const downloads=[];
   window.downloadBlob=(blob,name)=>{downloads.push({name,size:blob&&blob.size});};
   // default view is the kid "digital toy": 3D first, big crayons, 3 tools, mirror on
   const kidDefaults={
     mode:api.getMode(),
     appKid:document.querySelector('.ms-app').classList.contains('ms-kid'),
     paintHidden:getComputedStyle(document.querySelector('.ms-paintwrap')).display==='none',
     view:api.getView(),
     crayons:document.querySelectorAll('#msCrayons .ms-crayon').length,
     stripCrayons:document.querySelectorAll('#msCrayonsStrip .ms-crayon').length,
     kidTools:document.querySelectorAll('.ms-kid-tool[data-tool]').length,
     stamps:document.querySelectorAll('#msStampGrid .ms-stamp').length,
     symmetry:api.getState().symmetry,
     brush:api.getState().brush,
     autoRotate:api.getState().autoRotate,
     kidUndo:!!document.getElementById('msKidUndo'),
     kidBrush:!!document.getElementById('msKidBrush'),
     kidSpin:!!document.getElementById('msKidSpin'),
     wash:!!document.getElementById('msKidWash'),
     soundBtn:!!document.getElementById('msSoundBtn'),
     sound:api.getState().sound,
     oopsText:((document.getElementById('msKidUndo')||{}).textContent||'').trim(),
     templateLabels:Array.from(document.querySelectorAll('#msTemplateGrid .ms-template-btn span')).map(s=>s.textContent),
     partStripHidden:getComputedStyle(document.getElementById('msPartStrip')).display==='none',
     hasTarget:api.has3DTarget()
   };
   const uvMap=api.uvToPixel({x:0.5,y:0.5});
   api.setMode('full');
   await sleep(90);
   const overlay=document.getElementById('msOverlay');
   const paintAt=(px,py,id=1,type='mouse')=>{
     const r=overlay.getBoundingClientRect();
     const clientX=r.left+(px+0.5)/64*r.width;
     const clientY=r.top+(py+0.5)/64*r.height;
     const opts={bubbles:true,cancelable:true,clientX,clientY,pointerId:id,pointerType:type,isPrimary:id===1,button:0};
     overlay.dispatchEvent(new PointerEvent('pointerdown',opts));
     overlay.dispatchEvent(new PointerEvent('pointerup',opts));
   };
   // deterministic state: blank base, red pencil, 1px
   api.applyTemplate('blank');
   api.setColor('#ff0000');
   api.setTool('pencil');
   api.setBrush(1);
   paintAt(10,10);
   const d=api.getData();
   const i=(10*64+10)*4;
   const painted={r:d[i],g:d[i+1],b:d[i+2],a:d[i+3]};
   const kidUndoEnabled=!document.getElementById('msKidUndo').disabled;

   // template thumbnails and mini player
   const templateThumbs=Array.from(document.querySelectorAll('#msTemplateGrid canvas'));
   let thumbHasPixels=false;
   if(templateThumbs[0]){
     const td2=templateThumbs[0].getContext('2d').getImageData(0,0,templateThumbs[0].width,templateThumbs[0].height).data;
     for(let k=3;k<td2.length;k+=4){ if(td2[k]>0){ thumbHasPixels=true; break; } }
   }
   const mini=document.getElementById('msMini');
   const miniData=mini.getContext('2d').getImageData(0,0,mini.width,mini.height).data;
   let miniHasPixels=false;
   for(let k=3;k<miniData.length;k+=4){ if(miniData[k]>0){ miniHasPixels=true; break; } }

   // touch targets + layout metrics
   const stage=document.getElementById('msPaintStage');
   const stageRect=stage.getBoundingClientRect();
   const view=api.getView();
   const pxPerSkinPixel=+(stageRect.width/64*view.scale).toFixed(1);
   const strip=document.getElementById('bottom-bar');
   const stripRect=strip.getBoundingClientRect();
   const stripPos=getComputedStyle(strip).position;
   const exportRect=document.getElementById('msStripExport').getBoundingClientRect();
   const stripBtns=Array.from(document.querySelectorAll('.ms-strip-btn')).map(b=>+b.getBoundingClientRect().height.toFixed(1));
   const partBtns=Array.from(document.querySelectorAll('.ms-part-btn')).map(b=>+b.getBoundingClientRect().height.toFixed(1));
   const hintFont=parseFloat(getComputedStyle(document.querySelector('.ms-hint')).fontSize);

   // template fills the whole texture
   api.applyTemplate('classic');
   const td=api.getData();
   let filled=0; for(let k=3;k<td.length;k+=4){ if(td[k]>0) filled++; }

   // legacy 64x32 import keeps the top half and mirrors the right limbs
   const legacy=await (async()=>{
     const c=document.createElement('canvas'); c.width=64; c.height=32;
     const cx=c.getContext('2d');
     cx.fillStyle='#123456'; cx.fillRect(0,0,64,32);
     cx.fillStyle='#ff0000'; cx.fillRect(44,20,4,12);
     const blob=await new Promise(r=>c.toBlob(r,'image/png'));
     const file=new File([blob],'legacy.png',{type:'image/png'});
     const dt=new DataTransfer(); dt.items.add(file);
     const input=document.getElementById('msFile'); input.files=dt.files;
     input.dispatchEvent(new Event('change',{bubbles:true}));
     await new Promise(r=>setTimeout(r,500));
     const ld=api.getData();
     const px=(x,y)=>{const i=(y*64+x)*4;return [ld[i],ld[i+1],ld[i+2],ld[i+3]];};
     return { rightArm:px(45,21), leftArm:px(38,53), body:px(21,21), lower:px(45,50) };
   })();

   // fill stays inside the tapped face instead of leaking across the UV seam
   api.applyTemplate('blank');
   api.setColor('#43a047');
   api.setTool('fill');
   api.paintPixel(10,12);
   const fillData=api.getData();
   const fillAt=(x,y)=>fillData[(y*64+x)*4+3];
   const fillClip={front:fillAt(10,12),seam:fillAt(7,12),outside:fillAt(46,21)};

   // kid fill covers the whole face, even around different coloured pixels
   api.setMode('kid');
   await sleep(70);
   api.applyTemplate('blank');
   api.setColor('#43a047');
   api.setTool('fill');
   api.paintPixel(25,25);
   const kidFill=api.getData();
   const kf=(x,y)=>kidFill[(y*64+x)*4+3];
   let wholeFaceFilled=true;
   for(let y=20;y<32;y++){ for(let x=20;x<28;x++){ if(kf(x,y)<200) wholeFaceFilled=false; } }
   const kidFillChecks={bodyWhole:wholeFaceFilled,neighbour:kf(16,20)};
   api.setMode('full');
   await sleep(70);

   // guided starter mask: detail pixels are blocked, armour pixels are open
   api.applyTemplate('knight');
   const maskOn=!!api.getMask();
   api.setColor('#e53935'); api.setTool('pencil'); api.setBrush(1);
   const beforeMask=Uint8ClampedArray.from(api.getData());
   api.paintPixel(10,12);
   const afterBlocked=api.getData();
   let blockedChanged=false;
   for(let k=0;k<afterBlocked.length;k++){ if(afterBlocked[k]!==beforeMask[k]){ blockedChanged=true; break; } }
   api.paintPixel(21,26);
   const afterAllowed=api.getData();
   let allowedChanged=false;
   for(let k=0;k<afterAllowed.length;k++){ if(afterAllowed[k]!==beforeMask[k]){ allowedChanged=true; break; } }
   const maskChecks={on:maskOn,blocked:blockedChanged,allowed:allowedChanged};

   // Oops button undoes the last paint
   api.applyTemplate('blank');
   api.setColor('#e53935'); api.setTool('pencil'); api.setBrush(1);
   api.paintPixel(24,24);
   const oopsBefore=api.getData()[((24*64)+24)*4+3];
   document.getElementById('msKidUndo').click();
   const oopsAfter=api.getData()[((24*64)+24)*4+3];
   const oopsWorks=oopsBefore>0&&oopsAfter===0;

   // Wash button removes every pixel and the mask
   document.getElementById('msKidWash').click();
   const washed=api.getData();
   let washClear=true;
   for(let k=3;k<washed.length;k+=4){ if(washed[k]!==0){ washClear=false; break; } }
   const washChecks={clear:washClear,mask:api.getMask()===null};

   // direct paint helper mirrors to the other arm, and stickers land on the model
   api.applyTemplate('blank');
   api.setColor('#1e88e5');
   api.setTool('pencil');
   api.paintPixel(45,21);
   const symmetryData=api.getData();
   const symAt=(x,y)=>{const i=(y*64+x)*4;return [symmetryData[i],symmetryData[i+1],symmetryData[i+2],symmetryData[i+3]];};
   const symmetryPaint={right:symAt(45,21),left:symAt(38,53)};

   api.applyTemplate('blank');
   api.setStamp('heart');
   api.applyStamp('heart',11,12);
   const stampData=api.getData();
   let stampPainted=false;
   for(let k=3;k<stampData.length;k+=4){ if(stampData[k]>0){ stampPainted=true; break; } }
   api.setStamp(null);

   // hand tool pans the view without painting
   api.applyTemplate('blank');
   api.setTool('hand');
   const viewBeforeHand=api.getView();
   const ovH=overlay.getBoundingClientRect();
   const handAt=(px,py)=>({clientX:ovH.left+(px+0.5)/64*ovH.width,clientY:ovH.top+(py+0.5)/64*ovH.height});
   const handEv=(type,id,p)=>new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,pointerType:'mouse',button:0,...p});
   const h1=handAt(20,20), h2=handAt(36,30);
   overlay.dispatchEvent(handEv('pointerdown',7,h1));
   overlay.dispatchEvent(handEv('pointermove',7,h2));
   overlay.dispatchEvent(handEv('pointerup',7,h2));
   const hd=api.getData();
   let handPainted=false;
   for(let k=3;k<hd.length;k+=4){ if(hd[k]>0){ handPainted=true; break; } }
   const viewAfterHand=api.getView();
   const handPanned=viewAfterHand.panX!==viewBeforeHand.panX||viewAfterHand.panY!==viewBeforeHand.panY;
   api.setTool('pencil');
   api.focusPart('HEAD');

   // pinch (two touch pointers held together) must not paint: the first finger's
   // dot is rolled back when the second finger lands.
   api.applyTemplate('blank');
   const ovR=overlay.getBoundingClientRect();
   const at=(px,py)=>({clientX:ovR.left+(px+0.5)/64*ovR.width,clientY:ovR.top+(py+0.5)/64*ovR.height});
   const touchEv=(type,id,p)=>new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,pointerType:'touch',isPrimary:id===101,button:0,...p});
   const f1=at(8,8), f2=at(40,40);
   overlay.dispatchEvent(touchEv('pointerdown',101,f1));
   overlay.dispatchEvent(touchEv('pointerdown',102,f2));
   overlay.dispatchEvent(touchEv('pointerup',101,f1));
   overlay.dispatchEvent(touchEv('pointerup',102,f2));
   const pd=api.getData();
   const alphaAt=(x,y)=>pd[(y*64+x)*4+3];
   const pinchPainted=alphaAt(8,8)>0||alphaAt(40,40)>0;

    // export from the thumb bar saves and downloads
    document.getElementById('msStripExport').click();
    await sleep(450);
    document.getElementById('msExport3DBtn').click();
    await sleep(350);
    const confetti=document.querySelectorAll('.ms-confetti-piece').length;
   const reducedMotion=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
   let saved=null; try{ saved=localStorage.getItem('jvds_minecraft_skin'); }catch(e){}
   const savedOk=!!saved&&saved.indexOf('data:image/png')===0;

   // more sheet holds the hidden file/edit cards
   document.getElementById('msTabMore').click();
   await sleep(320);
   const side=document.getElementById('msSide');
   const sheetOpen=side.classList.contains('open')&&side.getBoundingClientRect().height>0;
   const exportCardVisible=document.getElementById('msExportBtn').getBoundingClientRect().height>0;
   document.getElementById('msSheetClose').click();
   await sleep(280);
   const sheetClosed=!side.classList.contains('open');

   // tapping the mini player opens the 3D preview
   document.getElementById('msMiniBtn').click();
   await sleep(350);
   const miniOpens3D=document.querySelector('.ms-main').getAttribute('data-view')==='3d'&&api.getView().threeVisible;
   document.getElementById('msTab2D').click();
   await sleep(120);

   // 3D tab shows the preview, 2D tab pauses the render loop
   document.getElementById('msTab3D').click();
   await sleep(500);
   const c3=document.getElementById('ms3D');
   const stage3=document.getElementById('ms3DStage');
   const previewVisible=!!c3&&c3.style.display!=='none'&&stage3.clientWidth>0&&api.getView().threeVisible;

   // tapping the 3D player paints the texture (raycast → 64x64 pixel)
   let threeDTapPainted=false;
   if(previewVisible&&!document.querySelector('.ms-prev-fallback')){
     api.applyTemplate('blank');
     api.setColor('#e53935');
     api.setTool('pencil');
     api.setBrush(1);
     const before3=Uint8ClampedArray.from(api.getData());
     const rr=c3.getBoundingClientRect();
     const tapOpts={bubbles:true,cancelable:true,clientX:rr.left+rr.width*0.5,clientY:rr.top+rr.height*0.45,pointerId:41,pointerType:'mouse',isPrimary:true,button:0};
     c3.dispatchEvent(new PointerEvent('pointerdown',tapOpts));
     c3.dispatchEvent(new PointerEvent('pointerup',tapOpts));
     await sleep(140);
     const after3=api.getData();
     let diff=0; for(let k=0;k<after3.length;k++){ if(after3[k]!==before3[k]) diff++; }
     threeDTapPainted=diff>0;
   }

   // touch rules: one finger paints, two fingers turn and never paint
   let oneFingerPainted=false, twoFingerClean=false, twoFingerTurned=false, doubleTouchIso=false;
   if(previewVisible&&!document.querySelector('.ms-prev-fallback')){
     const rr2=c3.getBoundingClientRect();
     const tx=rr2.left+rr2.width*0.5, ty=rr2.top+rr2.height*0.45;
     const te=(type,id,x,y)=>new PointerEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:id,pointerType:'touch',isPrimary:id===51,button:0});

     api.applyTemplate('blank');
     api.setColor('#43a047'); api.setTool('pencil'); api.setBrush(1);
     const beforeTouch=Uint8ClampedArray.from(api.getData());
     c3.dispatchEvent(te('pointerdown',51,tx,ty));
     c3.dispatchEvent(te('pointerup',51,tx,ty));
     await sleep(150);
     const touch1=api.getData();
     let d1=0; for(let k=0;k<touch1.length;k++){ if(touch1[k]!==beforeTouch[k]) d1++; }
     oneFingerPainted=d1>0;

     api.applyTemplate('blank');
     const before2=Uint8ClampedArray.from(api.getData());
     const rot0=api.getView().rotationY;
     c3.dispatchEvent(te('pointerdown',61,tx-30,ty));
     c3.dispatchEvent(te('pointerdown',62,tx+30,ty));
     c3.dispatchEvent(te('pointermove',61,tx+10,ty));
     c3.dispatchEvent(te('pointermove',62,tx+70,ty));
     c3.dispatchEvent(te('pointerup',61,tx+10,ty));
     c3.dispatchEvent(te('pointerup',62,tx+70,ty));
     await sleep(130);
     const after2=api.getData();
     let d2=0; for(let k=0;k<after2.length;k++){ if(after2[k]!==before2[k]) d2++; }
     twoFingerClean=d2===0;
     twoFingerTurned=Math.abs(api.getView().rotationY-rot0)>0.02;

     // double-tap a part to isolate it (touch path)
     api.clearIsolation();
     api.applyTemplate('blank');
     const isoBefore=api.getIsolated();
     c3.dispatchEvent(te('pointerdown',71,tx,ty));
     c3.dispatchEvent(te('pointerup',71,tx,ty));
     await sleep(60);
     c3.dispatchEvent(te('pointerdown',72,tx,ty));
     c3.dispatchEvent(te('pointerup',72,tx,ty));
     await sleep(140);
     doubleTouchIso=isoBefore===null&&api.getIsolated()!==null;
     api.clearIsolation();
   }

   // the parent handoff card is 800x600
   let cardOk=false;
   try{ const card=api.buildPolaroid(); cardOk=card.width===800&&card.height===600; }catch(e){}

    document.getElementById('msTab2D').click();
    await sleep(120);
    const pausedOn2D=api.getView().threeVisible===false;

    // share code, HD export and smart tones
    api.setMode('full');
    await sleep(70);
    api.applyTemplate('blank');
    api.setColor('#123456'); api.setTool('pencil'); api.setBrush(1);
    api.paintPixel(5,5);
    const shareCode = api.buildShareCode();
    api.applyTemplate('blank');
    api.applyShareCode(shareCode);
    await sleep(450);
    const sd = api.getData(); const si = (5*64+5)*4;
    const shareRoundTrip = sd[si]>0 && Math.abs(sd[si]-0x12)<6 && Math.abs(sd[si+1]-0x34)<6 && Math.abs(sd[si+2]-0x56)<6;
    api.setColor('#336699'); await sleep(30);
    const toneCount = document.querySelectorAll('#msToneRow .ms-swatch').length;
    const hdCanvas = api.buildHD(); const hdW = hdCanvas ? hdCanvas.width : 0;
    document.getElementById('msExportHDBtn').click();
    await sleep(300);

    // ready check + surprise + model + drop import
    api.setMode('full'); await sleep(50);
    api.applyTemplate('blank');
    const checkBefore = api.checkSkin();
    api.setColor('#c9905f');
    document.getElementById('msCheckBtn').click();
    await sleep(120);
    const checkAfter = api.checkSkin();
    api.applyTemplate('surprise');
    const sd2 = api.getData(); let surpriseFilled = 0;
    for (let k=3;k<sd2.length;k+=4){ if (sd2[k]>0) surpriseFilled++; }
    const modelInitial = api.getModel();
    document.getElementById('msAlexBtn').click(); await sleep(50);
    const modelSlim = api.getModel();
    document.getElementById('msAlexBtn').click(); await sleep(30);
    await (async () => {
      const dc=document.createElement('canvas'); dc.width=dc.height=64;
      const dg=dc.getContext('2d'); dg.fillStyle='#00ff00'; dg.fillRect(0,0,64,64);
      const blob=await new Promise(r=>dc.toBlob(r,'image/png'));
      const file=new File([blob],'drop.png',{type:'image/png'});
      const dt=new DataTransfer(); dt.items.add(file);
      const stage=document.getElementById('msPaintStage');
      const ev=new Event('drop',{bubbles:true,cancelable:true});
      Object.defineProperty(ev,'dataTransfer',{value:dt});
      stage.dispatchEvent(ev);
      await sleep(450);
    })();
    const dd = api.getData(); const di=(10*64+10)*4;
    const dropImported = dd[di+1]>200 && dd[di+3]>200;

    // shade/light brush + colourblind palette
    api.setMode('full'); await sleep(40);
    api.applyTemplate('classic'); api.setBrush(1);
    const shadeBefore = api.getData()[(10*64+10)*4];
    api.setTool('shade'); api.paintPixel(10,10);
    const shadeAfter = api.getData()[(10*64+10)*4];
    const shadeDarkened = shadeAfter < shadeBefore;
    api.setTool('light'); api.paintPixel(10,10);
    const lightAfter = api.getData()[(10*64+10)*4];
    const lightLightened = lightAfter > shadeAfter;
    api.setTool('pencil');
    const crayonFirst = () => { const e=document.querySelector('#msCrayons .ms-crayon'); return e ? (e.getAttribute('data-color')||'') : ''; };
    const crayonFirstBefore = crayonFirst();
    document.getElementById('msCbBtn').click(); await sleep(40);
    const cbOn = api.getCbPalette();
    const crayonFirstCb = crayonFirst();
    const crayonAfter = document.querySelectorAll('#msCrayons .ms-crayon').length;
    document.getElementById('msCbBtn').click(); await sleep(20);
    const cbOff = api.getCbPalette();
    const paletteChanged = crayonFirstBefore && crayonFirstCb && crayonFirstBefore !== crayonFirstCb;

    return {
      title:document.title,
     apiSize:api.size,
     kidDefaults,
     uvMap,
     fillClip,
     kidFillChecks,
     kidUndoEnabled,
     threeDTapPainted,
     maskChecks,
     oopsWorks,
     washChecks,
     oneFingerPainted,
     twoFingerClean,
     twoFingerTurned,
     doubleTouchIso,
     cardOk,
     symmetryPaint,
     stampPainted,
     confetti,
     reducedMotion,
     paintCanvas:document.getElementById('msSkin').width+'x'+document.getElementById('msSkin').height,
     painted,
     filled,
     legacy,
     view,
     pxPerSkinPixel,
     pill:api.getView().part,
     stripPos,
     stripAtBottom:stripRect.bottom>=innerHeight-2&&stripRect.height>=90,
     exportVisible:exportRect.width>0&&exportRect.height>0,
     stripBtns, partBtns, hintFont,
     downloads:downloads.map(x=>x.name),
     savedOk,
     pinchPainted,
     handPainted, handPanned,
     sheetOpen, exportCardVisible, sheetClosed,
     templateCount:templateThumbs.length,
     thumbHasPixels,
     miniHasPixels,
     miniOpens3D,
      previewVisible,
      pausedOn2D,
      shareRoundTrip,
      shareCodePrefix: shareCode.slice(0, 6),
      toneCount,
      hdW,
      checkBeforeOk: checkBefore.ok,
      checkTransparent: checkBefore.transparent,
      checkAfterOk: checkAfter.ok,
      surpriseFilled,
      modelInitial,
      modelSlim,
      dropImported,
      shadeDarkened,
      lightLightened,
      cbOn,
      cbOff,
      crayonAfter,
      paletteChanged,
     fallbackPresent:!!document.querySelector('.ms-prev-fallback'),
     cleanText:!/â|Ã|ï|�|\?\?/.test(document.body.innerText),
     scrollWidth:document.documentElement.scrollWidth,
     clientWidth:document.documentElement.clientWidth
   };
 });
 check('title loads', data.title.includes('Minecraft Skin Editor'), data.title);
 check('paint canvas initialized', !data.paintCanvas.startsWith('0x'), data.paintCanvas);
 check('public API exposes 64px sketch', data.apiSize===64, String(data.apiSize));
 check('opens as the kid toy by default', data.kidDefaults.mode==='kid' && data.kidDefaults.appKid===true, JSON.stringify(data.kidDefaults));
 check('3D player is the default paint view', data.kidDefaults.view.threeVisible===true && data.kidDefaults.paintHidden===true, JSON.stringify(data.kidDefaults.view));
 check('kid mode shows 24 crayons in both boxes', data.kidDefaults.crayons===24 && data.kidDefaults.stripCrayons===24, JSON.stringify({side:data.kidDefaults.crayons,strip:data.kidDefaults.stripCrayons}));
 check('kid mode exposes 3 big tools', data.kidDefaults.kidTools===3, String(data.kidDefaults.kidTools));
 check('kid mode shows 6 stickers', data.kidDefaults.stamps===6, String(data.kidDefaults.stamps));
 check('mirror painting is on by default', data.kidDefaults.symmetry===true, String(data.kidDefaults.symmetry));
 check('UV centre maps to the middle pixel', data.uvMap[0]===32 && data.uvMap[1]===32, JSON.stringify(data.uvMap));
 check('direct paint mirrors to the other arm', data.symmetryPaint.right[2]>200 && data.symmetryPaint.left[2]>200 && data.symmetryPaint.right[3]>200 && data.symmetryPaint.left[3]>200, JSON.stringify(data.symmetryPaint));
 check('a sticker paints the model', data.stampPainted===true);
 check('export fires confetti', data.reducedMotion || data.confetti>0, String(data.confetti));
 check('kid mode starts with a 2px brush and no spin', data.kidDefaults.brush===2 && data.kidDefaults.autoRotate===false, JSON.stringify({brush:data.kidDefaults.brush,autoRotate:data.kidDefaults.autoRotate}));
 check('kid toolbar has undo, brush and spin', data.kidDefaults.kidUndo && data.kidDefaults.kidBrush && data.kidDefaults.kidSpin);
 check('kid mode hides the 2D part strip', data.kidDefaults.partStripHidden===true);
 check('3D tap target helpers are ready', data.kidDefaults.hasTarget || data.fallbackPresent);
 check('undo lights up after painting', data.kidUndoEnabled===true);
 check('fill is clipped to the tapped face', data.fillClip.front>200 && data.fillClip.seam===0 && data.fillClip.outside===0, JSON.stringify(data.fillClip));
 check('kid fill covers the whole face', data.kidFillChecks.bodyWhole===true && data.kidFillChecks.neighbour===0, JSON.stringify(data.kidFillChecks));
 check('tapping the 3D player paints', data.threeDTapPainted===true || data.fallbackPresent, String(data.threeDTapPainted));
 check('kid mode shows Oops and Wash', data.kidDefaults.wash===true && /Oops/.test(data.kidDefaults.oopsText), JSON.stringify({wash:data.kidDefaults.wash,undo:data.kidDefaults.oopsText}));
 check('sound is on with a visible toggle', data.kidDefaults.soundBtn===true && data.kidDefaults.sound===true);
 check('dress-up starters include hero, dino and space', ['Superhero','Dino','Space'].every(n=>data.kidDefaults.templateLabels.indexOf(n)!==-1), JSON.stringify(data.kidDefaults.templateLabels));
 check('starter mask blocks details and allows armour', data.maskChecks.on===true && data.maskChecks.blocked===false && data.maskChecks.allowed===true, JSON.stringify(data.maskChecks));
 check('Oops button undoes the last paint', data.oopsWorks===true);
 check('wash clears paint and mask', data.washChecks.clear===true && data.washChecks.mask===true, JSON.stringify(data.washChecks));
 check('parent card is 800x600', data.cardOk===true);
 check('one finger touch paints', data.oneFingerPainted===true);
 check('two fingers turn without painting', data.twoFingerClean===true && data.twoFingerTurned===true, JSON.stringify({clean:data.twoFingerClean,turned:data.twoFingerTurned}));
 check('double-tap a part to isolate it on touch', data.doubleTouchIso===true || data.fallbackPresent);
 check('export downloads the parent card', data.downloads.includes('minecraft-skin-card.png'), data.downloads.join(', '));
 check('mobile opens on a body part, not the whole texture', data.view.part==='HEAD' && data.view.scale>=3, JSON.stringify(data.view));
 check('each skin pixel is finger sized on mobile', data.pxPerSkinPixel>=30, data.pxPerSkinPixel+' CSS px');
 check('pencil paints the chosen colour', data.painted.r>200 && data.painted.g<60 && data.painted.b<60 && data.painted.a>200, JSON.stringify(data.painted));
 check('base template fills the texture', data.filled>1200, String(data.filled));
 check('legacy 64x32 import keeps the top half', data.legacy.body[0]===18 && data.legacy.body[1]===52 && data.legacy.body[2]===86, JSON.stringify(data.legacy.body));
 check('legacy 64x32 import mirrors the left arm', data.legacy.rightArm[0]>200 && data.legacy.leftArm[0]>200, JSON.stringify({r:data.legacy.rightArm,l:data.legacy.leftArm}));
 check('legacy 64x32 import leaves outer layers clear', data.legacy.lower[3]===0, JSON.stringify(data.legacy.lower));
 check('action bar is fixed to the bottom', data.stripPos==='fixed' && data.stripAtBottom, data.stripPos);
 check('Save and Export is always visible', data.exportVisible);
 check('primary strip targets are at least 44px', data.stripBtns.every(h=>h>=44), data.stripBtns.join(','));
 check('part buttons are at least 44px', data.partBtns.every(h=>h>=44), data.partBtns.join(','));
 check('hint text is readable at 12px or more', data.hintFont>=12, data.hintFont+'px');
  check('export downloads minecraft-skin.png', data.downloads.includes('minecraft-skin.png'), data.downloads.join(', '));
  check('export downloads a 3D keepsake picture', data.downloads.includes('minecraft-skin-3d.png'), data.downloads.join(', '));
  check('share code round-trips the skin', data.shareRoundTrip===true, 'prefix '+data.shareCodePrefix);
  check('HD export is 128x128', data.hdW===128, String(data.hdW));
  check('export downloads an HD skin', data.downloads.includes('minecraft-skin-hd.png'), data.downloads.join(', '));
  check('smart tones derive from the colour', data.toneCount>=5, String(data.toneCount));
  check('check flags a see-through blank skin', data.checkBeforeOk===false && data.checkTransparent>0, 'transparent '+data.checkTransparent);
  check('check & fix fills the base layer', data.checkAfterOk===true);
  check('Surprise fills a whole skin', data.surpriseFilled>1200, String(data.surpriseFilled));
  check('model type follows the Slim toggle', data.modelInitial==='classic' && data.modelSlim==='slim', data.modelInitial+'/'+data.modelSlim);
  check('dropping a PNG imports it', data.dropImported===true);
  check('Shade brush darkens painted pixels', data.shadeDarkened===true);
  check('Light brush brightens painted pixels', data.lightLightened===true);
  check('Colourblind palette toggles and stays 24 crayons', data.cbOn===true && data.cbOff===false && data.crayonAfter===24 && data.paletteChanged===true, JSON.stringify({on:data.cbOn,off:data.cbOff,n:data.crayonAfter,changed:data.paletteChanged}));
 check('save writes the skin to localStorage', data.savedOk);
 check('two-finger pinch does not paint', data.pinchPainted===false, JSON.stringify(data.pinchPainted));
 check('hand tool pans without painting', data.handPainted===false && data.handPanned===true, JSON.stringify({painted:data.handPainted,panned:data.handPanned}));
  check('base skin thumbnails render', data.templateCount===17 && data.thumbHasPixels===true, JSON.stringify({count:data.templateCount,pixels:data.thumbHasPixels}));
 check('mini player renders the current skin', data.miniHasPixels===true);
 check('mini player opens the 3D preview', data.miniOpens3D===true);
 check('More opens the controls sheet with the file card', data.sheetOpen && data.exportCardVisible, JSON.stringify({open:data.sheetOpen,card:data.exportCardVisible}));
 check('controls sheet closes', data.sheetClosed);
 check('3D preview renders when its tab is open (or shows WebGL fallback)', data.previewVisible || data.fallbackPresent, JSON.stringify({previewVisible:data.previewVisible, fallbackPresent:data.fallbackPresent}));
 check('3D render loop pauses on the 2D tab', data.pausedOn2D);
 check('visible text has no broken placeholders', data.cleanText);
 check('mobile does not overflow viewport', data.scrollWidth<=data.clientWidth+2, `${data.scrollWidth}/${data.clientWidth}`);

 // ---- desktop baseline ----
 await page.setViewport({width:1440,height:900,isMobile:false,hasTouch:false});
 await page.reload({waitUntil:'domcontentloaded'});
 await new Promise(r=>setTimeout(r,1400));
 const desk=await page.evaluate(async()=>{
   const api=window.JVDSMinecraftSkin;
   const downloads=[];
   window.downloadBlob=(blob,name)=>{downloads.push(name);};
   api.setMode('full');
   await new Promise(r=>setTimeout(r,90));
   const overlay=document.getElementById('msOverlay');
   const paintAt=(px,py)=>{
     const r=overlay.getBoundingClientRect();
     const opts={bubbles:true,cancelable:true,clientX:r.left+(px+0.5)/64*r.width,clientY:r.top+(py+0.5)/64*r.height,pointerId:1,pointerType:'mouse',isPrimary:true,button:0};
     overlay.dispatchEvent(new PointerEvent('pointerdown',opts));
     overlay.dispatchEvent(new PointerEvent('pointerup',opts));
   };
   api.applyTemplate('blank');
   api.setColor('#0000ff');
   api.setTool('pencil');
   paintAt(20,20);
   const d=api.getData();
   const i=(20*64+20)*4;
   const painted={r:d[i],g:d[i+1],b:d[i+2],a:d[i+3]};
   document.getElementById('msExportBtn').click();
   await new Promise(r=>setTimeout(r,450));
   return {
     view:api.getView(),
     stageW:+document.getElementById('msPaintStage').getBoundingClientRect().width.toFixed(1),
     painted,
     downloads,
     mobileBar:getComputedStyle(document.getElementById('bottom-bar')).display,
     partStrip:getComputedStyle(document.getElementById('msPartStrip')).display,
     sheetHead:getComputedStyle(document.querySelector('.ms-sheet-head')).display,
     c3:document.getElementById('ms3D').style.display,
     scrollWidth:document.documentElement.scrollWidth,
     clientWidth:document.documentElement.clientWidth
   };
 });
 check('desktop shows the whole texture', desk.view.scale===1 && desk.view.part==='WHOLE', JSON.stringify(desk.view));
 check('desktop paint stage is 520px wide', desk.stageW===520, String(desk.stageW));
 check('desktop pencil paints the chosen colour', desk.painted.b>200 && desk.painted.r<60, JSON.stringify(desk.painted));
 check('desktop export downloads a skin', desk.downloads.includes('minecraft-skin.png'), desk.downloads.join(','));
 check('mobile-only chrome stays hidden on desktop', desk.mobileBar==='none' && desk.partStrip==='none' && desk.sheetHead==='none', JSON.stringify({bar:desk.mobileBar,part:desk.partStrip,sheet:desk.sheetHead}));
 check('desktop 3D preview stays visible', desk.c3!=='none');
 check('desktop does not overflow viewport', desk.scrollWidth<=desk.clientWidth+2, `${desk.scrollWidth}/${desk.clientWidth}`);

 // ---- phone landscape: paint and 3D side by side ----
 await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await page.reload({waitUntil:'domcontentloaded'});
 await new Promise(r=>setTimeout(r,1400));
 const land=await page.evaluate(async()=>{
   const api=window.JVDSMinecraftSkin;
   api.setMode('full');
   await new Promise(r=>setTimeout(r,90));
   const disp=s=>getComputedStyle(document.querySelector(s)).display;
   const rect=s=>{const b=document.querySelector(s).getBoundingClientRect();return {w:+b.width.toFixed(0),h:+b.height.toFixed(0),top:+b.top.toFixed(0),bottom:+b.bottom.toFixed(0)};};
   const overlay=document.getElementById('msOverlay');
   const r=overlay.getBoundingClientRect();
   const opts={bubbles:true,cancelable:true,clientX:r.left+(20.5/64)*r.width,clientY:r.top+(20.5/64)*r.height,pointerId:1,pointerType:'mouse',isPrimary:true,button:0};
   api.applyTemplate('blank');
   api.setColor('#0000ff');
   api.setTool('pencil');
   overlay.dispatchEvent(new PointerEvent('pointerdown',opts));
   overlay.dispatchEvent(new PointerEvent('pointerup',opts));
   const d=api.getData();
   const i=(20*64+20)*4;
   return {
     brief:disp('.ms-brief'),
     paint:disp('.ms-paintwrap'),
     preview:disp('.ms-previewwrap'),
     side:disp('#msSide'),
     bar:disp('#bottom-bar'),
     stage:rect('#msPaintStage'),
     previewStage:rect('#ms3DStage'),
     c3:document.getElementById('ms3D').style.display,
     painted:{r:d[i],g:d[i+1],b:d[i+2],a:d[i+3]},
     view:api.getView(),
     innerH:window.innerHeight,
     scrollWidth:document.documentElement.scrollWidth,
     clientWidth:document.documentElement.clientWidth
   };
 });
 check('landscape shows paint and 3D together', land.paint!=='none' && land.preview!=='none', JSON.stringify({paint:land.paint,preview:land.preview}));
 check('landscape keeps the tool rail and hides the thumb bar', land.side==='flex' && land.bar==='none', JSON.stringify({side:land.side,bar:land.bar}));
 check('landscape hides the brief', land.brief==='none', land.brief);
 check('landscape canvas fits the viewport', land.stage.w===land.previewStage.w && land.stage.w>=160 && land.stage.w<=400 && land.stage.bottom<=land.innerH, JSON.stringify({stage:land.stage,preview:land.previewStage,h:land.innerH}));
 check('landscape pencil paints', land.painted.b>200 && land.painted.r<60, JSON.stringify(land.painted));
 check('landscape does not overflow viewport', land.scrollWidth<=land.clientWidth+2, `${land.scrollWidth}/${land.clientWidth}`);
 check('zero runtime errors', errors.length===0, errors.join(' | '));

 await browser.close(); server.close();
 if(failures){console.log(`\n${failures} FAILURE(S)`);process.exit(1);} console.log('\nALL MINECRAFT SKIN EDITOR CHECKS PASSED');
})().catch(e=>{console.error(e);server.close();process.exit(1);});
