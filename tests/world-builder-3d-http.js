const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'..');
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
    page.on('request',r=>{const u=r.url();(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))?r.continue():r.abort();});
    await page.setViewport({width:1440,height:1200});
    await page.goto(base+'/workshops/world-builder-3d.html',{waitUntil:'load'});
    if(await page.$('#cookie-decline'))await page.click('#cookie-decline');
    const click=(sel)=>page.evaluate(s=>{var e=document.querySelector(s); if(e) e.click();},sel);

    const st=await page.evaluate(()=>({
      tabs:document.querySelectorAll('.wbs-tab').length,
      canvas:!!document.getElementById('vxCanvas'),
      swatches:document.querySelectorAll('#gmPalette .wbs-swatch').length,
      cheat:!!document.querySelector('a[href*="godot-cheatsheet.html"]'),
      dashes:(document.body.innerText.match(/[\u2013\u2014]/g)||[]).length,
      sw:document.documentElement.scrollWidth
    }));
    check('studio has 5 tabs',st.tabs===5,'tabs '+st.tabs);
    check('studio has the 3D canvas',st.canvas);
    check('palette has 8 pieces',st.swatches===8,'swatches '+st.swatches);
    check('studio links the Godot cheat sheet',st.cheat);
    check('studio has no dashes',st.dashes===0,'dashes '+st.dashes);
    check('studio desktop no overflow',st.sw<=1442,st.sw+'');

    await click('.wbs-tab[data-tab="scripts"]');
    const onScripts=await page.evaluate(()=>document.getElementById('panel-scripts').classList.contains('is-active'));
    check('tabs switch panels',onScripts);

    await click('.wbs-tab[data-tab="scene"]');
    await click('#vxExample');
    await new Promise(r=>setTimeout(r,150));
    const count=await page.evaluate(()=>window.WLD_count&&window.WLD_count());
    check('example builds a level',count>0,'pieces '+count);
    const obj=await page.evaluate(()=>window.WLD_buildOBJ&&window.WLD_buildOBJ());
    check('builds a textured OBJ mesh',/^mtllib /m.test(obj)&&/^o /m.test(obj)&&/^usemtl palette/m.test(obj)&&/^v /m.test(obj)&&/^vt /m.test(obj)&&/^f \d+\/\d+ \d+\/\d+ \d+\/\d+$/m.test(obj),'len '+(obj||'').length);
    const vCount=(obj.match(/^v /gm)||[]).length, fCount=(obj.match(/^f /gm)||[]).length;
    check('OBJ has vertices and faces',vCount>0&&fCount>0,vCount+'v '+fCount+'f for '+count+' pieces');
    const mtl=await page.evaluate(()=>window.WLD_buildMTL&&window.WLD_buildMTL());
    check('MTL samples the palette texture',/^newmtl palette/m.test(mtl)&&/^map_Kd \S*_palette\.png/m.test(mtl),'map '+((mtl.match(/^map_Kd .*/m)||[''])[0]));
    const pal=await page.evaluate(()=>window.WLD_palette&&window.WLD_palette());
    check('exports a palette atlas',!!pal&&/\.png$/.test(pal.name)&&pal.colours>0,JSON.stringify(pal));
    const man=await page.evaluate(()=>window.WLD_manifest&&window.WLD_manifest());
    check('exports a manifest with parts and palette',!!man&&man.counts.triangles>0&&Array.isArray(man.palette),JSON.stringify(man&&{tris:man.counts.triangles}));
    const col=await page.evaluate(()=>window.WLD_collision&&window.WLD_collision());
    check('exports a collision proxy',/^o collision_/m.test(col)&&/^f /m.test(col),'len '+(col||'').length);
    const stl=await page.evaluate(()=>window.WLD_buildSTL&&window.WLD_buildSTL());
    const fbx=await page.evaluate(()=>window.WLD_buildFBX&&window.WLD_buildFBX());
    check('STL and FBX are produced for engines',/^solid /m.test(stl)&&/FBXHeaderExtension/.test(fbx),'stl '+(stl||'').length+' fbx '+(fbx||'').length);
    const heights=await page.evaluate(()=>window.WLD_pieceHeights&&window.WLD_pieceHeights());
    check('every piece fills its grid cell so stacking is flush',Array.isArray(heights)&&heights.every(h=>h===1),JSON.stringify(heights));
    const ys=(obj.match(/^v \S+ (\S+) /gm)||[]).map(l=>parseFloat(l.split(/\s+/)[2]));
    const minY=Math.min(...ys), maxY=Math.max(...ys);
    check('example sits on the floor with no vertical gap',Math.abs(minY)<1e-6&&Math.abs(maxY-2)<1e-6,'minY '+minY+' maxY '+maxY);
    const glb=await page.evaluate(()=>window.WLD_buildGLB&&window.WLD_buildGLB());
    let glbOk=false,glbTris=0;
    try{const buf=Buffer.from(glb);glbOk=buf.slice(0,4).toString('ascii')==='glTF';const jl=buf.readUInt32LE(12);const j=JSON.parse(buf.slice(20,20+jl).toString('utf8'));glbTris=(j.nodes||[]).reduce((a,n)=>{const me=j.meshes[n.mesh];if(!me)return a;return a+(me.primitives||[]).reduce((b,p)=>b+(p.indices!=null?j.accessors[p.indices].count:j.accessors[p.attributes.POSITION].count)/3,0);},0);}catch(e){}
    check('GLB exports and round-trips a real glTF',glbOk&&glbTris===fCount,'glb tris '+glbTris+' obj '+fCount+' len '+(glb&&glb.length));
    const json=await page.evaluate(()=>window.WLD_buildLevelJson&&window.WLD_buildLevelJson());
    let parsed=null; try{parsed=JSON.parse(json);}catch(e){}
    check('level.json lists every piece and the units',parsed&&Array.isArray(parsed.pieces)&&parsed.pieces.length===count&&parsed.units==='metres'&&parsed.cell===1,json?('pieces '+(parsed&&parsed.pieces&&parsed.pieces.length)+' units '+(parsed&&parsed.units)):'no json');
    const sum=await page.evaluate(()=>window.WLD_exportSummary&&window.WLD_exportSummary());
    check('export declares units and triangles',!!sum&&sum.units==='m'&&sum.triangles>0,JSON.stringify(sum&&{units:sum.units,tris:sum.triangles,axis:sum.axis}));
    const names=await page.evaluate(()=>window.WLD_methodNames&&window.WLD_methodNames());
    check('lists the used pieces',Array.isArray(names)&&names.length>0,JSON.stringify(names));

    await click('.wbs-tab[data-tab="debug"]');
    await click('#gmLog .err');
    await click('#gmOptions .wbs-dbg-opt');
    const dbg=await page.evaluate(()=>({correct:!!document.querySelector('#gmOptions .is-correct'),next:document.getElementById('gmNext').style.display}));
    check('debug accepts a correct fix',dbg.correct&&dbg.next!=='none');

    check('studio no browser errors',errors.length===0,errors.slice(0,2).join(' | '));

    await page.setViewport({width:390,height:844,isMobile:true});
    await page.goto(base+'/workshops/world-builder-3d.html',{waitUntil:'load'});
    const mob=await page.evaluate(()=>document.documentElement.scrollWidth);
    check('studio 390px no overflow',mob<=392,'scrollWidth '+mob);
  } finally { await browser.close(); await new Promise(r=>server.close(r)); }
  console.log(failures?('\n'+failures+' FAILED'):'\nALL PASS');
  process.exit(failures?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
