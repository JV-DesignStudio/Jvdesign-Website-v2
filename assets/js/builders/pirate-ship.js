/* assets/js/builders/pirate-ship.js
 * Pirate Ship preset module for the 3D Builder shell (workshops/3d-builder.html).
 * Extracted from workshops/pirate-ship-builder.html: mount(container) injects the
 * builder markup + CSS, runs the original builder core in a guarded scope
 * (window/document listeners and animation frames are tracked so unmount() can
 * tear it down), and exposes only the data-on/data-action handlers the shared
 * delegation needs. No other builder internals leak (module scope).
 */
export const ID = 'pirate-ship';
export const LABEL = 'Pirate Ship';
export const STYLES = ['../style-workshop-pirate-ship-builder.css?v=17', '../style-workshop-builder-shared.css?v=1'];
const HTML = "<div id=\"app\">\n  <header class=\"hdr\">\n\n    <h1 class=\"logo\">🏴‍☠️ Pirate Ship Builder</h1>\n<div class=\"callout tip\" style=\"border-left:3px solid #22c55e;background:rgba(34,197,94,.07);\"><div class=\"callout-icon\">📦</div><div><strong>Workshop reference pack:</strong> download an offline copy of the notes for this workshop: <a href=\"/downloads/pirate-ship-builder-reference.zip\" download style=\"color:#16a34a;font-weight:800;text-decoration:underline;\">⬇ pirate-ship-builder-reference.zip</a>. Every code block also has a <strong>Copy</strong> button.</div></div>\n\n    <div class=\"hdr-right\"><a href=\"../pages/workshop.html\" class=\"back-link\">← Workshop</a><a href=\"../pages/3d-builders.html\" class=\"back-link\" style=\"margin-left:8px\">🏗️ All Builders</a>\n      <button class=\"quick-btn\" data-on=\"randomShip\" data-on-plain>🎲 Random</button>\n      <button class=\"quick-btn\" data-on=\"openSaveModal\" data-on-plain>💾 Save</button>\n      <button class=\"quick-btn\" data-on=\"openLoadModal\" data-on-plain>📂 Load</button>\n    </div>\n  </header>\n  <!-- ── Ember Tip Bar ── -->\n  <div class=\"ember-builder-bar\" id=\"emberBar\" style=\"--ca-rgb:212,168,67\">\n    <svg viewBox=\"0 0 80 90\" width=\"26\" height=\"29\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n      <path d=\"M20 52 Q10 80 15 88 H65 Q70 80 60 52 Q50 60 40 60 Q30 60 20 52Z\" fill=\"#12102a\"/>\n      <ellipse cx=\"40\" cy=\"36\" rx=\"16\" ry=\"17\" fill=\"#8B5CF6\"/>\n      <polygon points=\"24,22 19,8 30,18\" fill=\"#7C3AED\"/>\n      <polygon points=\"56,22 61,8 50,18\" fill=\"#7C3AED\"/>\n      <ellipse cx=\"40\" cy=\"40\" rx=\"10\" ry=\"8\" fill=\"#DDD6FE\"/>\n      <ellipse cx=\"35\" cy=\"34\" rx=\"3.5\" ry=\"4\" fill=\"#1e1a40\"/>\n      <ellipse cx=\"45\" cy=\"34\" rx=\"3.5\" ry=\"4\" fill=\"#1e1a40\"/>\n      <circle cx=\"36\" cy=\"33\" r=\"1.2\" fill=\"#fff\"/>\n      <circle cx=\"46\" cy=\"33\" r=\"1.2\" fill=\"#fff\"/>\n      <ellipse cx=\"40\" cy=\"39\" rx=\"2\" ry=\"1.4\" fill=\"#7C3AED\"/>\n    </svg>\n    <span><strong style=\"color:#d4a843\">Ember says:</strong> Start with <strong>hull width</strong> , everything else scales from it. The animated ocean appears once you finish all 22 steps!</span>\n    <button class=\"ember-bar-dismiss\" aria-label=\"Dismiss tip\" data-session-set=\"ember-bar-pirate-ship-builder:1\" data-remove-id=\"emberBar\">✕</button>\n  </div>\n\n  <!-- ── /Ember Tip Bar ── -->\n  <div id=\"sidebar\">\n    <div class=\"prog-section\">\n      <div class=\"prog-lbl\">Shipyard Progress</div>\n      <div class=\"prog-track\"><div class=\"prog-fill\" id=\"progFill\"></div></div>\n      <div class=\"prog-ct\" id=\"progCount\">Step 1 of 22</div>\n    </div>\n    <div class=\"slist\" id=\"stepList\"></div>\n    <div class=\"cpan\" id=\"cpanel\"></div>\n    <div class=\"snav\">\n      <button class=\"btn-p\" id=\"bPrev\" data-on=\"prev\" data-on-plain aria-label=\"Previous step\">◀ Prev</button>\n      <button class=\"btn-n\" id=\"bNext\" data-on=\"next\" data-on-plain aria-label=\"Next step\">Next ?</button>\n    </div>\n  </div>\n  <div id=\"viewport\" role=\"application\" aria-label=\"3D ship preview viewport\"><div class=\"scene-top\"><span class=\"scene-top-l\">🎥 Live 3D Preview</span><div class=\"scene-top-r\"><div class=\"live-wrap\"><span class=\"live-dot\"></span><span id=\"liveStatus\" aria-live=\"polite\">Drag to orbit</span></div></div></div><div class=\"scene-wrap\">\n    <div class=\"toast\" id=\"toast\" aria-live=\"polite\"></div>\n    <div class=\"builder-stats\" id=\"shipStats\"></div>\n    <div class=\"dims\">Ship: <span id=\"dL\">12</span>m × <span id=\"dW\">4</span>m × <span id=\"dH\">3</span>m</div>\n    <div class=\"vhint\">Drag to orbit · Scroll to zoom</div></div><div class=\"obar\" id=\"obar\" aria-live=\"polite\">Drag to orbit · Scroll to zoom</div></div>\n  <div id=\"rightbar\" aria-label=\"Quick controls\"></div>\n</div>\n<div class=\"mo\" id=\"modalO\"><div class=\"md\" id=\"modalC\"></div></div>\n<canvas id=\"pcardOffscreen\" style=\"display:none;position:absolute\"></canvas>\n<div class=\"pcard-overlay\" id=\"profileCard\">\n  <div class=\"pcard-box\">\n    <div class=\"pcard-head\">\n      <span class=\"pcard-title\">⭐⚓ Ship Profile Card</span>\n      <button class=\"pcard-close\" data-cls-remove-id=\"profileCard:show\">?</button>\n    </div>\n    <img loading=\"lazy\" decoding=\"async\" id=\"pcardImg\" src=\"\" alt=\"Ship profile card\">\n    <button class=\"pcard-dl\" id=\"pcardDl\">⬇ Download Profile Card</button>\n  </div>\n</div>\n\n";
const CSS = "/* ── Ember builder tip strip ─────────────── */\n.hdr-step-chip {\n  display: inline-flex;\n  align-items: center;\n  font-family: 'Nunito', sans-serif;\n  font-size: .72rem;\n  font-weight: 800;\n  letter-spacing: .05em;\n  padding: 3px 10px;\n  border-radius: 999px;\n  background: rgba(var(--ca-rgb, 255,255,255), .12);\n  border: 1px solid rgba(var(--ca-rgb, 255,255,255), .25);\n  color: rgba(255,255,255,.85);\n  margin-left: 10px;\n  vertical-align: middle;\n  flex-shrink: 0;\n}\n.ember-builder-bar {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 8px 16px;\n  background: rgba(var(--ca-rgb,139,92,246), .07);\n  border-bottom: 1px solid rgba(var(--ca-rgb,139,92,246), .18);\n  position: relative;\n  font-size: .8rem;\n  line-height: 1.45;\n  color: rgba(255,255,255,.65);\n}\n.ember-builder-bar strong { color: rgba(255,255,255,.9); }\n.ember-builder-bar svg { flex-shrink: 0; margin-top: 1px; }\n.ember-bar-dismiss {\n  position: absolute;\n  right: 10px;\n  top: 50%;\n  transform: translateY(-50%);\n  background: none;\n  border: none;\n  color: rgba(255,255,255,.3);\n  cursor: pointer;\n  font-size: 1rem;\n  line-height: 1;\n  padding: 2px 6px;\n  border-radius: 4px;\n  transition: color .2s;\n}\n.ember-bar-dismiss:hover { color: rgba(255,255,255,.7); }\n";
const ACTIONS = ["applyLivery","closeModal","doDel","doLoad","doSave","downloadPNG","go","next","openLoadModal","openSaveModal","prev","randomShip","resetAll","setSail","showProfileCard","updChecked","updFloat","updRaw"];

export function mount(container) {
  var ac = new AbortController();
  var rafs = [];
  var winAdd = window.addEventListener.bind(window);
  var docAdd = document.addEventListener.bind(document);
  var origRaf = window.requestAnimationFrame.bind(window);
  function opt(o) { return Object.assign({}, (o && typeof o === 'object') ? o : {}, { signal: ac.signal }); }
  window.addEventListener = function (t, fn, o) { return winAdd(t, fn, opt(o)); };
  document.addEventListener = function (t, fn, o) {
    var r = docAdd(t, fn, opt(o));
    // Modules mount after the page has finished loading, so a builder that waits
    // for DOMContentLoaded would never initialise. Run that handler now instead.
    if (t === 'DOMContentLoaded' && document.readyState !== 'loading') { try { fn.call(document, new Event('DOMContentLoaded')); } catch (e) {} }
    return r;
  };
  window.requestAnimationFrame = function (fn) { var id = origRaf(fn); rafs.push(id); return id; };

  var stage = document.createElement('div');
  stage.id = 'bsStage';
  stage.className = 'bs-stage';
  stage.innerHTML = HTML;
  container.appendChild(stage);
  var sheet = document.createElement('style');
  sheet.setAttribute('data-bs-css', ID);
  sheet.textContent = CSS;
  document.head.appendChild(sheet);

  try {
// ---------------------------------------
// DATA
// ---------------------------------------
const STEPS=[
  {id:'name',name:'Name Your Ship',d:'Give your pirate vessel a fearsome name'},
  {id:'hull',name:'Hull Shape',d:'Length, beam width and depth of the hull'},
  {id:'hullCurve',name:'Hull Curvature',d:'Bow sharpness, stern width and keel depth'},
  {id:'deck',name:'Main Deck',d:'Deck thickness and plank style'},
  {id:'bowsprit',name:'Bowsprit',d:'The spar extending forward from the bow'},
  {id:'stern',name:'Stern Castle',d:'The raised platform at the rear'},
  {id:'forecastle',name:'Forecastle',d:'The raised section at the bow'},
  {id:'mainMast',name:'Main Mast',d:'The tallest central mast'},
  {id:'foreMast',name:'Fore Mast',d:'The forward mast'},
  {id:'mizzenMast',name:'Mizzen Mast',d:'The rear mast'},
  {id:'sails',name:'Sails',d:'Sail size and billowing'},
  {id:'crowsNest',name:"Crow's Nest",d:'Lookout platform on the main mast'},
  {id:'railings',name:'Railings & Gunwale',d:'Side railings and rail posts'},
  {id:'cannons',name:'Cannon Ports',d:'Gun ports along the hull'},
  {id:'rudder',name:'Rudder',d:'Steering rudder at the stern'},
  {id:'anchor',name:'Anchor',d:'The ship anchor'},
  {id:'figurehead',name:'Figurehead',d:'Decorative bow sculpture'},
  {id:'flags',name:'Flags & Jolly Roger',d:'Flags atop the masts'},
  {id:'windows',name:'Stern Windows',d:'Captain cabin windows'},
  {id:'colors',name:'Colors & Materials',d:'Paint and wood colors'},
  {id:'details',name:'Final Details',d:'Rope, lanterns, finishing touches'},
  {id:'setSail',name:'Set Sail!',d:'Launch your ship and watch it sail'},
];

let P={
  // Name
  shipName: 'Black Pearl',
  // Hull
  hullLen:12, hullBeam:4, hullDepth:3,
  bowSharp:0.7, sternW:0.6, keelDepth:0.8,
  // Deck
  deckThick:0.15,
  // Bowsprit
  bspritLen:4, bspritR:0.08, bspritAngle:25,
  // Stern castle
  sternH:1.8, sternLen:3,
  // Forecastle
  fcH:1.2, fcLen:2,
  // Masts
  mainMastH:10, mainMastR:0.12, mainMastPos:0.05,
  foreMastH:8, foreMastR:0.1, foreMastPos:0.32,
  mizzenMastH:7, mizzenMastR:0.09, mizzenMastPos:-0.35,
  // Sails
  sailW:1.0, sailBillow:0.4, sailCount:2,
  // Crow's nest
  nestR:0.5, nestH:0.3, nestPos:0.7,
  // Railings
  railH:0.4, railPosts:12,
  // Cannons
  cannonCount:5, cannonR:0.06,
  // Rudder
  rudderW:1.0, rudderH:2.0,
  // Anchor
  anchorSize:0.8,
  // Figurehead
  figSize:0.6, showFigure:true,
  // Flags
  flagW:1.5, flagH:1.0, showJolly:true,
  // Windows
  winCount:3, winR:0.25,
  // Colors
  hullColor:'#3a2010', deckColor:'#8b6b3a', sailColor:'#e8dcc8',
  mastColor:'#6b4a2a', metalColor:'#555555', flagColor:'#1a1a1a',
  trimColor:'#c9a84c', waterColor:'#0a3060',
  // Details
  showRopes:true, showLanterns:true,
};

let curStep=0;
let activated = false;
let particles = null;
let particleVels = [];
let particleLife = 0;
let activationTime = 0;
let scene,camera,renderer,shipGroup,waterMesh;
let isDrag=false,mX=0,mY=0,cTheta=0.5,cPhi=0.75,cDist=20;

// ---------------------------------------
// THREE SETUP
// ---------------------------------------
function initThree(){
  const vp=document.querySelector('#viewport .scene-wrap')||document.getElementById('viewport');
  scene=new THREE.Scene();
  scene.fog=new THREE.FogExp2(0x0a1628,0.012);
  camera=new THREE.PerspectiveCamera(40,vp.clientWidth/vp.clientHeight,0.1,200);
  renderer=new THREE.WebGLRenderer({antialias: (window.JVBuilderQuality ? JVBuilderQuality.antialias : true)});
  renderer.useLegacyLights = true; // r160: keep the original r128 lighting look
  renderer.setSize(vp.clientWidth,vp.clientHeight);
  renderer.setPixelRatio(window.JVBuilderQuality ? JVBuilderQuality.pixelRatio : Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = (window.JVBuilderQuality ? JVBuilderQuality.shadows : true);
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.0;
  vp.appendChild(renderer.domElement);

  // Lights
  scene.add(new THREE.AmbientLight(0x4466aa,0.45));
  const sun=new THREE.DirectionalLight(0xffeedd,0.9);
  sun.position.set(10,20,10); sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.near=0.5; sun.shadow.camera.far=60;
  sun.shadow.camera.left=-20; sun.shadow.camera.right=20;
  sun.shadow.camera.top=20; sun.shadow.camera.bottom=-20;
  scene.add(sun);
  const fillLight=new THREE.DirectionalLight(0x88aacc,0.25); fillLight.position.set(-10,8,-5); scene.add(fillLight);
  const pl=new THREE.PointLight(0xffcc77,0.3,30); pl.position.set(0,10,0); scene.add(pl);

  // Water
  const wGeo=new THREE.PlaneGeometry(120,120,60,60);
  const wMat=new THREE.MeshStandardMaterial({color:0x0a3060,roughness:0.3,metalness:0.6,transparent:true,opacity:0.85});
  waterMesh=new THREE.Mesh(wGeo,wMat);
  waterMesh.rotation.x=-Math.PI/2;
  waterMesh.position.y=-0.1;
  waterMesh.receiveShadow=true;
  scene.add(waterMesh);

  shipGroup=new THREE.Group();
  scene.add(shipGroup);

  // Controls
  const c=renderer.domElement;
  c.addEventListener('mousedown',e=>{isDrag=true;mX=e.clientX;mY=e.clientY;});
  c.addEventListener('mousemove',e=>{if(!isDrag)return;cTheta-=(e.clientX-mX)*0.004;cPhi=Math.max(0.1,Math.min(Math.PI-0.1,cPhi-(e.clientY-mY)*0.004));mX=e.clientX;mY=e.clientY;});
  window.addEventListener('mouseup',()=>isDrag=false);
  c.addEventListener('wheel',e=>{cDist=Math.max(3,Math.min(300,cDist+e.deltaY*0.015));e.preventDefault();},{passive:false});
  BuilderGestures.polishScene(scene, renderer);
  BuilderGestures.attachTapSelect(c, camera, function(){ return shipGroup; }, {
    onOrbit: function(dx,dy){ cTheta-=dx*0.004; cPhi=Math.max(0.1,Math.min(Math.PI-0.1,cPhi-dy*0.004)); },
    onPinch: function(ratio,dist,prev){ cDist=Math.max(3,Math.min(300,cDist-(dist-prev)*0.03)); }
  });
  window.addEventListener('resize',()=>{camera.aspect=vp.clientWidth/vp.clientHeight;camera.updateProjectionMatrix();renderer.setSize(vp.clientWidth,vp.clientHeight);});

  let time=0;
  (function anim(){
    requestAnimationFrame(anim);
    time+=0.01;
    // Animate water
    const wp=waterMesh.geometry.attributes.position;
    for(let i=0;i<wp.count;i++){
      const x=wp.getX(i),y=wp.getY(i);
      wp.setZ(i,Math.sin(x*0.3+time)*0.15+Math.cos(y*0.2+time*0.7)*0.1);
    }
    wp.needsUpdate=true;
    // Camera
    const cx=cDist*Math.sin(cPhi)*Math.cos(cTheta);
    const cy=cDist*Math.cos(cPhi);
    const cz=cDist*Math.sin(cPhi)*Math.sin(cTheta);
    camera.position.set(cx,cy+2,cz);
    camera.lookAt(0,1.5,0);
    // Activation animation
    if (activated && shipGroup) {
      activationTime += 0.016;
      shipGroup.position.y = Math.sin(activationTime * 1.5) * 0.15;
      shipGroup.rotation.z = Math.sin(activationTime * 0.8) * 0.03;
      shipGroup.rotation.x = Math.sin(activationTime * 0.6) * 0.02;
    }
    // Particle update
    if (particles && particleLife > 0) {
      particleLife--;
      particles.material.opacity = Math.pow(particleLife / 80, 0.5);
      const pos = particles.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, pos.getX(i) + particleVels[i].x, pos.getY(i) + particleVels[i].y, pos.getZ(i) + particleVels[i].z);
        particleVels[i].y -= 0.0008;
      }
      pos.needsUpdate = true;
      if (particleLife <= 0) { scene.remove(particles); particles = null; }
    }
    renderer.render(scene,camera);
  })();
}

// ---------------------------------------
// SHIP BUILDER
// ---------------------------------------
function rebuildShip(){
  shipGroup.name = 'pirate_ship';
  const part = (mesh, name) => { mesh.name = name; return mesh; };
  while(shipGroup.children.length)shipGroup.remove(shipGroup.children[0]);
  const p=P;
  const hullMat=new THREE.MeshStandardMaterial({color:p.hullColor,roughness:0.7,metalness:0.05});
  const deckMat=new THREE.MeshStandardMaterial({color:p.deckColor,roughness:0.8,metalness:0.02});
  const sailMat=new THREE.MeshStandardMaterial({color:p.sailColor,roughness:0.9,metalness:0,side:THREE.DoubleSide});
  const mastMat=new THREE.MeshStandardMaterial({color:p.mastColor,roughness:0.7,metalness:0.05});
  const metalMat=new THREE.MeshStandardMaterial({color:p.metalColor,roughness:0.35,metalness:0.85});
  const flagMat=new THREE.MeshStandardMaterial({color:p.flagColor,roughness:0.9,metalness:0,side:THREE.DoubleSide});
  const trimMat=new THREE.MeshStandardMaterial({color:p.trimColor,roughness:0.4,metalness:0.6});

  const HL=p.hullLen, HB=p.hullBeam, HD=p.hullDepth;

  // --- HULL (custom shape using lathe-like cross sections) ---
  const hullG=new THREE.Group();
  shipGroup.add(hullG);

  // Build hull using extruded cross-sections
  const hullShape=new THREE.Shape();
  const slices=24;
  const hullVerts=[];
  const hullFaces=[];
  const rings=[];

  for(let i=0;i<=slices;i++){
    const t=i/slices; // 0=bow, 1=stern
    const z=(t-0.5)*HL; // centered
    // Width at this slice
    let w;
    if(t<0.3) w=HB*0.5*Math.pow(t/0.3,p.bowSharp);
    else if(t>0.75) w=HB*0.5*p.sternW+(HB*0.5*(1-p.sternW))*Math.pow(1-(t-0.75)/0.25,0.5);
    else w=HB*0.5;
    // Cross-section: U-shape
    const pts=[];
    const cSegs=12;
    for(let j=0;j<=cSegs;j++){
      const a=j/cSegs; // 0=port gunwale, 1=starboard gunwale
      let x,y;
      if(a<=0.15){
        // Port side upper
        x=-w+w*2*(a/0.15)*0;
        x=-w;
        y=0-(a/0.15)*0;
        y=0;
      }
      // Simpler: semicircle bottom + straight sides
      if(a<0.1){ x=-w; y=0-a/0.1*0; y=0; }
      else if(a<0.2){ x=-w; y=-(a-0.1)/0.1*HD*(0.5+0.5*p.keelDepth); }
      else if(a<=0.5){
        const ba=(a-0.2)/0.3;
        const angle=Math.PI*0.5+Math.PI*ba;
        const kw=w*0.8;
        const kd=HD*p.keelDepth;
        x=Math.cos(angle)*kw;
        y=-HD*0.5-Math.sin(angle)*kd*0.5+kd*0.2;
      }
      else if(a<=0.8){
        const ba=(a-0.5)/0.3;
        const angle=Math.PI*1.5+Math.PI*ba;
        const kw=w*0.8;
        const kd=HD*p.keelDepth;
        x=Math.cos(angle)*kw;
        y=-HD*0.5-Math.sin(angle)*kd*0.5+kd*0.2;
      }
      else if(a<0.9){ x=w; y=-(0.9-a)/0.1*HD*(0.5+0.5*p.keelDepth); y=-(1-(a-0.8)/0.1)*HD*(0.5+0.5*p.keelDepth); }
      else { x=w; y=0; }
      pts.push({x,y,z});
    }
    rings.push(pts);
  }

  // Build geometry from rings
  const hullGeo=new THREE.BufferGeometry();
  const verts=[],indices=[],normals=[];
  for(let i=0;i<rings.length;i++){
    for(let j=0;j<rings[i].length;j++){
      const pt=rings[i][j];
      verts.push(pt.x,pt.y,pt.z);
      normals.push(pt.x,pt.y*0.3,0); // rough normals
    }
  }
  const ringLen=rings[0].length;
  for(let i=0;i<rings.length-1;i++){
    for(let j=0;j<ringLen-1;j++){
      const a=i*ringLen+j, b=a+1, c=(i+1)*ringLen+j, d=c+1;
      indices.push(a,c,b, b,c,d);
    }
  }
  hullGeo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();
  const hullMesh=new THREE.Mesh(hullGeo,hullMat);
  hullMesh.castShadow=true;
  hullMesh.receiveShadow=true;
  hullG.add(part(hullMesh, 'hull'));

  // Keel strip
  const keelGeo=new THREE.BoxGeometry(0.12,HD*p.keelDepth*0.3,HL*0.9);
  const keel=new THREE.Mesh(keelGeo,new THREE.MeshStandardMaterial({color:'#1a0e05',roughness:0.8}));
  keel.position.y=-HD*0.5-HD*p.keelDepth*0.15;
  hullG.add(part(keel, 'keel'));

  // --- DECK ---
  const deckGeo=new THREE.BoxGeometry(HB*0.85,p.deckThick,HL*0.88);
  const deck=new THREE.Mesh(deckGeo,deckMat);
  deck.position.y=0;
  deck.castShadow=true;
  deck.receiveShadow=true;
  shipGroup.add(part(deck, 'deck'));

  // Deck plank lines
  for(let i=-4;i<=4;i++){
    const lineGeo=new THREE.BoxGeometry(0.02,p.deckThick+0.01,HL*0.85);
    const line=new THREE.Mesh(lineGeo,new THREE.MeshStandardMaterial({color:'#5a4020',roughness:0.9}));
    line.position.set(i*HB*0.09,0.001,0);
    shipGroup.add(part(line, `deck_plank_${i}`));
  }

  // --- BOWSPRIT ---
  const bAng=p.bspritAngle*Math.PI/180;
  const bGeo=new THREE.CylinderGeometry(p.bspritR*0.5,p.bspritR,p.bspritLen,8);
  const bowsprit=new THREE.Mesh(bGeo,mastMat);
  bowsprit.rotation.z=Math.PI/2+bAng;
  bowsprit.position.set(0,0.3,HL*0.5+p.bspritLen*0.4*Math.cos(bAng));
  bowsprit.position.y+=p.bspritLen*0.4*Math.sin(bAng);
  bowsprit.castShadow=true;
  shipGroup.add(part(bowsprit, 'bowsprit'));

  // --- STERN CASTLE ---
  const scGeo=new THREE.BoxGeometry(HB*0.78,p.sternH,p.sternLen);
  const sc=new THREE.Mesh(scGeo,hullMat);
  sc.position.set(0,p.sternH/2,-HL*0.5+p.sternLen*0.5);
  sc.castShadow=true;
  shipGroup.add(part(sc, 'stern_castle'));
  // Stern castle deck
  const scdGeo=new THREE.BoxGeometry(HB*0.82,p.deckThick,p.sternLen+0.1);
  const scd=new THREE.Mesh(scdGeo,deckMat);
  scd.position.set(0,p.sternH,-HL*0.5+p.sternLen*0.5);
  scd.castShadow=true;
  shipGroup.add(part(scd, 'stern_deck'));
  // Stern railing
  const srGeo=new THREE.BoxGeometry(HB*0.82,p.railH*0.8,0.08);
  const sr=new THREE.Mesh(srGeo,trimMat);
  sr.position.set(0,p.sternH+p.railH*0.4,-HL*0.5);
  shipGroup.add(part(sr, 'stern_rail'));

  // --- FORECASTLE ---
  const fcGeo=new THREE.BoxGeometry(HB*0.7,p.fcH,p.fcLen);
  const fc=new THREE.Mesh(fcGeo,hullMat);
  fc.position.set(0,p.fcH/2,HL*0.5-p.fcLen*0.5);
  fc.castShadow=true;
  shipGroup.add(part(fc, 'forecastle'));
  const fcdGeo=new THREE.BoxGeometry(HB*0.74,p.deckThick,p.fcLen+0.1);
  const fcd=new THREE.Mesh(fcdGeo,deckMat);
  fcd.position.set(0,p.fcH,HL*0.5-p.fcLen*0.5);
  fcd.castShadow=true;
  shipGroup.add(part(fcd, 'forecastle_deck'));

  // --- MASTS ---
  function buildMast(height,radius,zPos,name){
    const mastG=new THREE.Group();
    // Main pole
    const mGeo=new THREE.CylinderGeometry(radius*0.4,radius,height,8);
    const mast=new THREE.Mesh(mGeo,mastMat);
    mast.position.y=height/2;
    mast.castShadow=true;
    mastG.add(part(mast, `mast_pole_${name}`));
    // Yards (horizontal spars)
    const yardCount=Math.min(p.sailCount,3);
    for(let i=0;i<yardCount;i++){
      const yh=height*(0.45+i*0.22);
      const yw=HB*(1.1-i*0.15)*p.sailW;
      const yGeo=new THREE.CylinderGeometry(0.03,0.03,yw,6);
      const yard=new THREE.Mesh(yGeo,mastMat);
      yard.rotation.z=Math.PI/2;
      yard.position.y=yh;
      yard.castShadow=true;
      mastG.add(part(yard, `yard_${name}_${i}`));

      // Sail
      const sw=yw*0.9, sh=height*0.2;
      const sailGeo=new THREE.PlaneGeometry(sw,sh,8,4);
      // Billow the sail
      const sPos=sailGeo.attributes.position;
      for(let v=0;v<sPos.count;v++){
        const sx=sPos.getX(v), sy=sPos.getY(v);
        const billow=Math.sin((sx/sw+0.5)*Math.PI)*Math.sin((sy/sh+0.5)*Math.PI)*p.sailBillow;
        sPos.setZ(v,billow);
      }
      sailGeo.computeVertexNormals();
      const sail=new THREE.Mesh(sailGeo,sailMat);
      sail.position.y=yh-sh*0.5;
      sail.castShadow=true;
      mastG.add(part(sail, `sail_${name}_${i}`));
    }
    mastG.position.z=HL*zPos;
    shipGroup.add(mastG);
    return mastG;
  }

  const mainM=buildMast(p.mainMastH,p.mainMastR,p.mainMastPos,'main');
  const foreM=buildMast(p.foreMastH,p.foreMastR,p.foreMastPos,'fore');
  const mizzenM=buildMast(p.mizzenMastH,p.mizzenMastR,p.mizzenMastPos,'mizzen');

  // --- CROW'S NEST ---
  const nestY=p.mainMastH*p.nestPos;
  const nestGeo=new THREE.CylinderGeometry(p.nestR,p.nestR*0.85,p.nestH,12,1,true);
  const nest=new THREE.Mesh(nestGeo,mastMat);
  nest.position.set(0,nestY,HL*p.mainMastPos);
  shipGroup.add(part(nest, 'crows_nest'));
  // Nest floor
  const nfGeo=new THREE.CylinderGeometry(p.nestR*0.95,p.nestR*0.95,0.05,12);
  const nf=new THREE.Mesh(nfGeo,deckMat);
  nf.position.set(0,nestY-p.nestH*0.4,HL*p.mainMastPos);
  shipGroup.add(part(nf, 'crows_nest_floor'));

  // --- RAILINGS ---
  [-1,1].forEach(side=>{
    // Top rail
    const rGeo=new THREE.BoxGeometry(0.05,0.05,HL*0.7);
    const rail=new THREE.Mesh(rGeo,trimMat);
    rail.position.set(side*HB*0.43,p.railH,0);
    shipGroup.add(part(rail, `rail_${side>0?'starboard':'port'}`));
    // Posts
    for(let i=0;i<p.railPosts;i++){
      const t=i/(p.railPosts-1);
      const z=(t-0.5)*HL*0.65;
      const pGeo=new THREE.CylinderGeometry(0.02,0.02,p.railH,6);
      const post=new THREE.Mesh(pGeo,trimMat);
      post.position.set(side*HB*0.43,p.railH*0.5,z);
      shipGroup.add(part(post, `rail_post_${side>0?'starboard':'port'}_${i}`));
    }
  });

  // --- CANNON PORTS ---
  [-1,1].forEach(side=>{
    for(let i=0;i<p.cannonCount;i++){
      const t=(i+1)/(p.cannonCount+1);
      const z=(t-0.5)*HL*0.6;
      // Port hole
      const phGeo=new THREE.BoxGeometry(0.02,0.22,0.22);
      const ph=new THREE.Mesh(phGeo,new THREE.MeshStandardMaterial({color:'#111'}));
      ph.position.set(side*HB*0.44,-HD*0.15,z);
      shipGroup.add(part(ph, `cannon_port_${side>0?'starboard':'port'}_${i}`));
      // Cannon barrel
      const cbGeo=new THREE.CylinderGeometry(p.cannonR*0.6,p.cannonR,0.5,8);
      const cb=new THREE.Mesh(cbGeo,metalMat);
      cb.rotation.z=side*Math.PI/2;
      cb.position.set(side*(HB*0.44+0.15),-HD*0.15,z);
      cb.castShadow=true;
      shipGroup.add(part(cb, `cannon_barrel_${side>0?'starboard':'port'}_${i}`));
    }
  });

  // --- RUDDER ---
  const rudGeo=new THREE.BoxGeometry(0.12,p.rudderH,p.rudderW);
  const rudder=new THREE.Mesh(rudGeo,hullMat);
  rudder.position.set(0,-p.rudderH*0.3,-HL*0.5-0.1);
  rudder.castShadow=true;
  shipGroup.add(part(rudder, 'rudder'));
  // Rudder post
  const rpGeo=new THREE.CylinderGeometry(0.04,0.04,p.rudderH*1.1,6);
  const rp=new THREE.Mesh(rpGeo,metalMat);
  rp.position.set(0,-p.rudderH*0.3+p.rudderH*0.55,-HL*0.5-0.05);
  shipGroup.add(part(rp, 'rudder_post'));

  // --- ANCHOR ---
  const aS=p.anchorSize;
  // Shank
  const ashGeo=new THREE.CylinderGeometry(0.03*aS,0.03*aS,1.2*aS,6);
  const ash=new THREE.Mesh(ashGeo,metalMat);
  ash.position.set(HB*0.35,-HD*0.3,HL*0.35);
  ash.castShadow=true;
  shipGroup.add(part(ash, 'anchor_shank'));
  // Ring
  const arGeo=new THREE.TorusGeometry(0.12*aS,0.025*aS,8,16);
  const ar=new THREE.Mesh(arGeo,metalMat);
  ar.position.set(HB*0.35,-HD*0.3+0.6*aS,HL*0.35);
  shipGroup.add(part(ar, 'anchor_ring'));
  // Arms
  [-1,1].forEach(s=>{
    const armGeo=new THREE.CylinderGeometry(0.025*aS,0.025*aS,0.5*aS,6);
    const arm=new THREE.Mesh(armGeo,metalMat);
    arm.rotation.z=s*Math.PI/4;
    arm.position.set(HB*0.35+s*0.15*aS,-HD*0.3-0.5*aS,HL*0.35);
    shipGroup.add(part(arm, `anchor_arm_${s>0?'starboard':'port'}`));
    // Fluke
    const flGeo=new THREE.ConeGeometry(0.08*aS,0.2*aS,6);
    const fl=new THREE.Mesh(flGeo,metalMat);
    fl.rotation.z=s*Math.PI/3;
    fl.position.set(HB*0.35+s*0.28*aS,-HD*0.3-0.65*aS,HL*0.35);
    shipGroup.add(part(fl, `anchor_fluke_${s>0?'starboard':'port'}`));
  });

  // --- FIGUREHEAD ---
  if(p.showFigure){
    const fhG=new THREE.Group();
    // Body
    const fbGeo=new THREE.CylinderGeometry(0.08*p.figSize,0.15*p.figSize,0.8*p.figSize,8);
    const fb=new THREE.Mesh(fbGeo,trimMat);
    fb.rotation.x=Math.PI/6;
    fhG.add(part(fb, 'figurehead_body'));
    // Head
    const fhdGeo=new THREE.SphereGeometry(0.1*p.figSize,8,8);
    const fhd=new THREE.Mesh(fhdGeo,trimMat);
    fhd.position.y=0.45*p.figSize;
    fhd.position.z=0.1*p.figSize;
    fhG.add(part(fhd, 'figurehead_head'));
    fhG.position.set(0,-HD*0.2,HL*0.52);
    fhG.rotation.x=-0.3;
    shipGroup.add(fhG); fhG.name = 'figurehead';
  }

  // --- FLAGS ---
  function addFlag(mastGroup,h,mat){
    const fGeo=new THREE.PlaneGeometry(p.flagW,p.flagH,6,3);
    const fPos=fGeo.attributes.position;
    for(let v=0;v<fPos.count;v++){
      const fx=fPos.getX(v);
      fPos.setZ(v,Math.sin((fx/p.flagW+0.5)*Math.PI*2)*0.15);
    }
    fGeo.computeVertexNormals();
    const flag=new THREE.Mesh(fGeo,mat);
    flag.position.set(p.flagW*0.5,h-p.flagH*0.5,0);
    mastGroup.add(part(flag, `flag_${h.toFixed(1)}`));
  }
  if(p.showJolly) addFlag(mainM,p.mainMastH+0.2,flagMat);
  addFlag(foreM,p.foreMastH+0.2,new THREE.MeshStandardMaterial({color:p.trimColor,roughness:0.9,side:THREE.DoubleSide}));

  // --- STERN WINDOWS ---
  for(let i=0;i<p.winCount;i++){
    const x=(i-(p.winCount-1)/2)*0.7;
    // Window frame
    const wfGeo=new THREE.TorusGeometry(p.winR,0.03,8,16);
    const wf=new THREE.Mesh(wfGeo,trimMat);
    wf.position.set(x,p.sternH*0.5,-HL*0.5-0.01);
    shipGroup.add(part(wf, `window_frame_${i}`));
    // Glass
    const wgGeo=new THREE.CircleGeometry(p.winR*0.9,16);
    const wg=new THREE.Mesh(wgGeo,new THREE.MeshStandardMaterial({color:'#88aacc',roughness:0.1,metalness:0.3,transparent:true,opacity:0.6}));
    wg.position.set(x,p.sternH*0.5,-HL*0.5-0.005);
    shipGroup.add(part(wg, `window_glass_${i}`));
  }

  // --- ROPES (shrouds from mast to railings) ---
  if(p.showRopes){
    [
      {mz:p.mainMastPos,mh:p.mainMastH},
      {mz:p.foreMastPos,mh:p.foreMastH},
      {mz:p.mizzenMastPos,mh:p.mizzenMastH}
    ].forEach(m=>{
      [-1,1].forEach(side=>{
        const curve=new THREE.CatmullRomCurve3([
          new THREE.Vector3(side*HB*0.42,0.1,HL*m.mz),
          new THREE.Vector3(side*HB*0.25,m.mh*0.4,HL*m.mz),
          new THREE.Vector3(0,m.mh*0.75,HL*m.mz),
        ]);
        const rGeo=new THREE.TubeGeometry(curve,12,0.015,4,false);
        const rope=new THREE.Mesh(rGeo,new THREE.MeshStandardMaterial({color:'#8a7550',roughness:0.9}));
        shipGroup.add(part(rope, `rigging_rope_${m.mz.toFixed(2)}_${side>0?'starboard':'port'}`));
      });
    });
  }

  // --- LANTERNS ---
  if(p.showLanterns){
    [[-HL*0.48,p.sternH+0.5],[HL*0.48,p.fcH+0.5]].forEach(([z,y])=>{
      [-1,1].forEach(side=>{
        const lGeo=new THREE.CylinderGeometry(0.06,0.08,0.2,6);
        const lantern=new THREE.Mesh(lGeo,new THREE.MeshStandardMaterial({color:'#cc8800',emissive:'#aa6600',emissiveIntensity:0.5,roughness:0.4}));
        lantern.position.set(side*HB*0.38,y,z);
        shipGroup.add(part(lantern, `lantern_${z.toFixed(1)}_${side>0?'starboard':'port'}`));
        // Hook
        const hGeo=new THREE.TorusGeometry(0.04,0.01,4,8,Math.PI);
        const hook=new THREE.Mesh(hGeo,metalMat);
        hook.position.set(side*HB*0.38,y+0.12,z);
        shipGroup.add(part(hook, `lantern_hook_${z.toFixed(1)}_${side>0?'starboard':'port'}`));
      });
    });
    // Stern lantern
    const slGeo=new THREE.CylinderGeometry(0.1,0.12,0.3,6);
    const sLantern=new THREE.Mesh(slGeo,new THREE.MeshStandardMaterial({color:'#cc8800',emissive:'#aa6600',emissiveIntensity:0.6,roughness:0.4}));
    sLantern.position.set(0,p.sternH+0.6,-HL*0.5);
    shipGroup.add(part(sLantern, 'stern_lantern'));
  }

  // Trim strip along hull
  [-1,1].forEach(side=>{
    const tsGeo=new THREE.BoxGeometry(0.04,0.08,HL*0.85);
    const ts=new THREE.Mesh(tsGeo,trimMat);
    ts.position.set(side*HB*0.44,-HD*0.05,0);
    shipGroup.add(part(ts, `trim_${side>0?'starboard':'port'}`));
  });

  // Update water color
  waterMesh.material.color.set(p.waterColor);

  // Update dims
  document.getElementById('dL').textContent=HL.toFixed(1);
  document.getElementById('dW').textContent=HB.toFixed(1);
  document.getElementById('dH').textContent=(HD+p.sternH).toFixed(1);
  fitView();
  updateStats();
}

function fitView(){
  if(typeof BuilderGestures==='undefined'||!BuilderGestures.fitRadius||!shipGroup)return;
  const cv=renderer.domElement;
  if(cv.clientWidth&&cv.clientHeight){camera.aspect=cv.clientWidth/cv.clientHeight;camera.updateProjectionMatrix();}
  const fitR=BuilderGestures.fitRadius(camera,shipGroup,{x:0,y:1.5,z:0},1.16);
  if(fitR>0)cDist=Math.max(3,Math.min(300,fitR));
}

// ---------------------------------------
// STEP CONTROLS
// ---------------------------------------
function ctrlsFor(i){
  const s=STEPS[i].id;
  switch(s){
    case'name':return[{t:'text',k:'shipName',l:'Ship Name'}];
    case 'hull': return [
      {t:'range',k:'hullLen',l:'Length (m)',mn:5,mx:25,s:0.5},
      {t:'range',k:'hullBeam',l:'Beam Width (m)',mn:2,mx:8,s:0.2},
      {t:'range',k:'hullDepth',l:'Hull Depth (m)',mn:1,mx:6,s:0.2},
    ];
    case 'hullCurve': return [
      {t:'range',k:'bowSharp',l:'Bow Sharpness',mn:0.2,mx:1.5,s:0.05},
      {t:'range',k:'sternW',l:'Stern Width',mn:0.2,mx:1.0,s:0.05},
      {t:'range',k:'keelDepth',l:'Keel Depth',mn:0.2,mx:1.5,s:0.05},
    ];
    case 'deck': return [
      {t:'range',k:'deckThick',l:'Deck Thickness',mn:0.05,mx:0.4,s:0.02},
    ];
    case 'bowsprit': return [
      {t:'range',k:'bspritLen',l:'Bowsprit Length (m)',mn:1,mx:8,s:0.2},
      {t:'range',k:'bspritR',l:'Bowsprit Thickness',mn:0.03,mx:0.2,s:0.01},
      {t:'range',k:'bspritAngle',l:'Angle (°)',mn:5,mx:45,s:1},
    ];
    case 'stern': return [
      {t:'range',k:'sternH',l:'Stern Castle Height',mn:0.5,mx:4,s:0.1},
      {t:'range',k:'sternLen',l:'Stern Castle Length',mn:1,mx:6,s:0.2},
    ];
    case 'forecastle': return [
      {t:'range',k:'fcH',l:'Forecastle Height',mn:0.3,mx:3,s:0.1},
      {t:'range',k:'fcLen',l:'Forecastle Length',mn:0.5,mx:5,s:0.2},
    ];
    case 'mainMast': return [
      {t:'range',k:'mainMastH',l:'Height (m)',mn:4,mx:18,s:0.5},
      {t:'range',k:'mainMastR',l:'Thickness',mn:0.05,mx:0.25,s:0.01},
      {t:'range',k:'mainMastPos',l:'Position (bow?stern)',mn:-0.2,mx:0.25,s:0.01},
    ];
    case 'foreMast': return [
      {t:'range',k:'foreMastH',l:'Height (m)',mn:3,mx:15,s:0.5},
      {t:'range',k:'foreMastR',l:'Thickness',mn:0.04,mx:0.2,s:0.01},
      {t:'range',k:'foreMastPos',l:'Position',mn:0.15,mx:0.45,s:0.01},
    ];
    case 'mizzenMast': return [
      {t:'range',k:'mizzenMastH',l:'Height (m)',mn:3,mx:14,s:0.5},
      {t:'range',k:'mizzenMastR',l:'Thickness',mn:0.04,mx:0.2,s:0.01},
      {t:'range',k:'mizzenMastPos',l:'Position',mn:-0.45,mx:-0.15,s:0.01},
    ];
    case 'sails': return [
      {t:'range',k:'sailW',l:'Sail Width',mn:0.4,mx:1.5,s:0.05},
      {t:'range',k:'sailBillow',l:'Billow Amount',mn:0,mx:1.2,s:0.05},
      {t:'range',k:'sailCount',l:'Sails per Mast',mn:1,mx:3,s:1},
    ];
    case 'crowsNest': return [
      {t:'range',k:'nestR',l:'Nest Radius',mn:0.2,mx:1.0,s:0.05},
      {t:'range',k:'nestH',l:'Nest Height',mn:0.15,mx:0.6,s:0.02},
      {t:'range',k:'nestPos',l:'Height on Mast',mn:0.5,mx:0.9,s:0.02},
    ];
    case 'railings': return [
      {t:'range',k:'railH',l:'Rail Height',mn:0.15,mx:0.8,s:0.02},
      {t:'range',k:'railPosts',l:'Number of Posts',mn:4,mx:24,s:1},
    ];
    case 'cannons': return [
      {t:'range',k:'cannonCount',l:'Cannons per Side',mn:1,mx:12,s:1},
      {t:'range',k:'cannonR',l:'Cannon Size',mn:0.03,mx:0.12,s:0.005},
    ];
    case 'rudder': return [
      {t:'range',k:'rudderW',l:'Rudder Width',mn:0.4,mx:2.0,s:0.1},
      {t:'range',k:'rudderH',l:'Rudder Height',mn:0.8,mx:4.0,s:0.1},
    ];
    case 'anchor': return [
      {t:'range',k:'anchorSize',l:'Anchor Scale',mn:0.3,mx:1.5,s:0.05},
    ];
    case 'figurehead': return [
      {t:'toggle',k:'showFigure',l:'Show Figurehead'},
      {t:'range',k:'figSize',l:'Figurehead Size',mn:0.2,mx:1.2,s:0.05},
    ];
    case 'flags': return [
      {t:'toggle',k:'showJolly',l:'Show Jolly Roger'},
      {t:'range',k:'flagW',l:'Flag Width',mn:0.5,mx:3,s:0.1},
      {t:'range',k:'flagH',l:'Flag Height',mn:0.3,mx:2,s:0.1},
    ];
    case 'windows': return [
      {t:'range',k:'winCount',l:'Window Count',mn:1,mx:7,s:1},
      {t:'range',k:'winR',l:'Window Size',mn:0.1,mx:0.5,s:0.02},
    ];
    case 'colors': return [
      {t:'presets',l:'Livery Presets'},
      {t:'color',k:'hullColor',l:'Hull'},
      {t:'color',k:'deckColor',l:'Deck'},
      {t:'color',k:'sailColor',l:'Sails'},
      {t:'color',k:'mastColor',l:'Masts'},
      {t:'color',k:'metalColor',l:'Metal'},
      {t:'color',k:'flagColor',l:'Flags'},
      {t:'color',k:'trimColor',l:'Trim / Gold'},
      {t:'color',k:'waterColor',l:'Water'},
    ];
    case 'details': return [
      {t:'toggle',k:'showRopes',l:'Show Rigging Ropes'},
      {t:'toggle',k:'showLanterns',l:'Show Lanterns'},
    ];
    case'setSail':return[];
    default: return [];
  }
}

function renderCtrls(){
  const cp=document.getElementById('cpanel');
  const cs=ctrlsFor(curStep);
  const FACTS={
    name:'Every famous ship had a name. The Mayflower carried settlers to America. Blackbeard\'s flagship was Queen Anne\'s Revenge.',
    hull:'The hull is the main body. Its shape determines speed and stability. A narrower hull cuts through water faster.',
    hullCurve:'The bow curve affects how the ship pushes through waves. A sharp bow is faster; a rounded bow carries more cargo.',
    deck:'The deck is the ship\'s floor. On real ships, wooden planks were caulked with tar to make them waterproof.',
    bowsprit:'The bowsprit extends forward and holds rigging for the front sails. It helps balance the ship\'s sail plan.',
    stern:'The stern castle was the captain\'s quarters and command deck. Higher stern castles were common in galleons.',
    forecastle:'The forecastle (pronounced "foe-castle") is the raised deck at the bow. It housed crew and later became a gun platform.',
    mainMast:'The main mast is the tallest. It carries the largest sail (the mainsail) and the crow\'s nest lookout.',
    foreMast:'The fore mast sits near the bow. Its sails help push the ship forward and balance the helm.',
    mizzenMast:'The mizzen mast at the stern carries a smaller sail that helps with steering and balance.',
    sails:'Sails catch the wind. Their shape and billow determine how much power the ship gets from the wind.',
    crowsNest:'From the crow\'s nest, a lookout could spot land, enemy ships and storms long before the deck crew.',
    railings:'Railings (gunwales) prevent crew and cargo from falling overboard. On warships, they also mounted swivel guns.',
    cannons:'Broadside cannons fired from gun ports along the hull. A ship of the line could fire 60+ guns in a single volley.',
    rudder:'The rudder hangs off the stern and pivots to turn the ship. Larger ships needed bigger rudders and more force to steer.',
    anchor:'The anchor holds the ship in place. A ship typically carried 2-3 anchors of different sizes.',
    figurehead:'Figureheads were carved wooden sculptures on the bow. They often depicted lions, mermaids or mythological figures.',
    flags:'Flags identified a ship\'s nationality and allegiance. The Jolly Roger was flown by pirates to terrify prey.',
    windows:'Stern windows lit the captain\'s great cabin. More windows meant higher status and wealth.',
    colors:'Ship colours were practical: dark hulls hid wear, white sails reflected heat, copper bottoms prevented barnacles.',
    details:'Ropes (rigging) controlled the sails. Lanterns guided fleet formations at night.',
    setSail:'Your ship is ready! In the age of sail, a crew of 200+ would work together to operate a vessel like this.',
  };
  const fact=FACTS[STEPS[curStep].id]||'';
  let h=`<div class="step-tag">Step ${curStep+1}</div><div class="step-title">${STEPS[curStep].name}</div><div class="step-intro">${STEPS[curStep].d}</div>`;
  if(fact)h+=`<div class="box box-c"><span><strong>Did you know?</strong> ${fact}</span></div>`;
  cs.forEach(c=>{
    if(c.t==='presets'){
      h += `<div style="margin-bottom:10px"><label style="display:block;font-size:10px;color:var(--parchment-dim);margin-bottom:4px;letter-spacing:1px">Quick liveries</label><div class="preset-row">${Object.keys(LIVERY_PRESETS).map(n=>`<button class="preset-btn" data-action="applyLivery" data-arg="${n}">${n}</button>`).join('')}</div></div>`;
    } else if(c.t==='range'){
      h+=`<div class="cg"><label>${c.l} <span class="rv" id="v_${c.k}">${P[c.k]}</span><input type="range" min="${c.mn}" max="${c.mx}" step="${c.s}" value="${P[c.k]}" data-action-input="updFloat" data-arg="${c.k}"></label></div>`;
    } else if(c.t==='color'){
      h+=`<div class="cg"><label>${c.l}<input type="color" value="${P[c.k]}" data-action-input="updRaw" data-arg="${c.k}"></label></div>`;
    } else if(c.t==='toggle'){
      h+=`<div class="cg"><label><input type="checkbox" ${P[c.k]?'checked':''} data-action-change="updChecked" data-arg="${c.k}"> ${c.l}</label></div>`;
    } else if(c.t==='text'){
      h+=`<div class="cg"><label>${c.l}<input type="text" value="${P[c.k]||''}" data-action-input="updRaw" data-arg="${c.k}" style="width:100%;padding:6px 8px;background:rgba(0,0,0,.3);border:1px solid rgba(212,168,67,.25);color:var(--parchment);font-family:'IM Fell English SC',serif;font-size:12px;border-radius:3px;outline:none"></label></div>`;
    }
  });
  if(STEPS[curStep].id==='setSail'){
    cp.innerHTML=`<div class="ct">Your ship is ready to sail!</div><button data-action="setSail" style="width:100%;padding:12px;background:var(--gold);color:var(--sea);font-family:'Pirata One',cursive;font-size:16px;border:none;border-radius:5px;cursor:pointer;letter-spacing:2px;box-shadow:0 3px 0 var(--gold-dim);transition:transform .1s,filter .15s" data-hover="filter:brightness(1.12);transform:translateY(-2px)" data-hover-out="filter:;transform:">⭐??? Set Sail!</button>`;
    return;
  }
  cp.innerHTML=h;
  renderQuick();
}

function renderQuick(){
  const rb=document.getElementById('rightbar'); if(!rb) return;
  const color=(k,l)=>`<div class="rb-row"><label>${l}</label><input type="color" value="${P[k]}" data-action-input="updRaw" data-arg="${k}"></div>`;
  const range=(k,l,mn,mx,st)=>`<div class="rb-row"><label>${l}</label><input type="range" min="${mn}" max="${mx}" step="${st}" value="${P[k]}" data-action-input="updFloat" data-arg="${k}"><span class="rv" data-quick-val="${k}">${P[k]}</span></div>`;
  rb.innerHTML=`
    <div class="rb-section"><div class="rb-title">🎨 Colors</div>
      ${color('hullColor','Hull')}${color('deckColor','Deck')}${color('sailColor','Sails')}${color('trimColor','Trim')}${color('waterColor','Water')}
    </div>
    <div class="rb-section"><div class="rb-title">📐 Size</div>
      ${range('hullLen','Length',6,20,1)}${range('hullBeam','Beam',2,7,0.5)}${range('hullDepth','Depth',1.5,5,0.5)}
    </div>
    <div class="rb-section"><div class="rb-title">🏴 Livery</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">${Object.keys(LIVERY_PRESETS).map(n=>`<button class="preset-btn" data-action="applyLivery" data-arg="${n}">${n}</button>`).join('')}</div>
    </div>
    <div class="rb-section"><div class="rb-title">⚡ Actions</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px"><button class="preset-btn" data-on="downloadPNG" data-on-plain>🖼️ PNG</button><button class="preset-btn" data-on="showProfileCard" data-on-plain>💳 Card</button><button class="preset-btn" data-on="resetAll" data-on-plain>🔄 Reset</button></div>
    </div>
    <div style="padding:4px 2px"><button class="run-btn" style="font-size:.78rem;padding:9px;margin-top:0" data-action="setSail">⛵ Set Sail</button></div>`;
}

function updFloat(v){ upd(this.getAttribute('data-arg'), parseFloat(v)); }
function updRaw(v){ upd(this.getAttribute('data-arg'), v); }
function updChecked(){ upd(this.getAttribute('data-arg'), this.checked); }
function upd(k,v){
  P[k]=v;
  const ve=document.getElementById('v_'+k);
  if(ve) ve.textContent=typeof v==='number'?(Number.isInteger(v)?v:v.toFixed(3)):v;
  const qv=typeof v==='number'?(Number.isInteger(v)?v:v.toFixed(2)):v;
  document.querySelectorAll('[data-quick-val="'+k+'"]').forEach(function(e){e.textContent=qv;});
  rebuildShip();
}

// ---------------------------------------
// STEP NAV
// ---------------------------------------
function renderSteps(){
  document.getElementById('stepList').innerHTML=STEPS.map((s,i)=>`<div class="si ${i===curStep?'active':''} ${i<curStep?'done':''}" data-action="go" data-arg="${i}"><div class="sn">${i<curStep?'?':(i+1)}</div><div class="sl">${s.name}</div></div>`).join('');
}
function go(i){curStep=i;updateUI();toast(STEPS[i].name);}
function next(){if(curStep<STEPS.length-1)go(curStep+1);}
function prev(){if(curStep>0)go(curStep-1);}
function updateUI(){
  renderSteps();renderCtrls();
  document.getElementById('progFill').style.width=((curStep+1)/STEPS.length*100)+'%';
  document.getElementById('progCount').textContent=`Step ${curStep+1} of ${STEPS.length}`;
  document.getElementById('bPrev').disabled=curStep===0;
  document.getElementById('bNext').disabled=curStep===STEPS.length-1;
  const ae=document.querySelector('.si.active');
  if(ae) ae.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function toast(m){const t=document.getElementById('toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),1600);}

// ---------------------------------------
// SAVE / LOAD / EXPORT
// ---------------------------------------
function getSaves(){try{return JSON.parse(localStorage.getItem('shipSaves')||'{}');}catch{return {};}}
function setSaves(s){localStorage.setItem('shipSaves',JSON.stringify(s));}

function openSaveModal(){
  document.getElementById('modalC').innerHTML=`<h2>💾 Save Ship</h2><input type="text" id="saveName" placeholder="Name your vessel..."><div class="mb"><button class="mbc" data-on="closeModal" data-on-plain>Cancel</button><button class="mbs" data-action="doSave">Save</button></div>`;
  document.getElementById('modalO').classList.add('open');
  setTimeout(()=>document.getElementById('saveName').focus(),100);
}
function openLoadModal(){
  const sv=getSaves(),ks=Object.keys(sv);
  let h='';
  if(!ks.length) h='<p style="color:var(--parchment-dim);font-size:12px;padding:8px 0">No saved ships yet.</p>';
  else h='<div class="saves-list">'+ks.map(k=>{const d=new Date(sv[k].date).toLocaleDateString();return `<div class="se" data-action="doLoad" data-arg="${k.replace(/"/g,'&quot;')}"><div><div class="sname">${k}</div><div class="sdate">${d}</div></div><button class="dbtn" data-action="doDel" data-arg="${k.replace(/"/g,'&quot;')}" data-stop>?</button></div>`;}).join('')+'</div>';
  document.getElementById('modalC').innerHTML=`<h2>📂 Load Ship</h2>${h}<div class="mb"><button class="mbc" data-on="closeModal" data-on-plain>Close</button></div>`;
  document.getElementById('modalO').classList.add('open');
}
function closeModal(){document.getElementById('modalO').classList.remove('open');}
function doSave(){
  const n=document.getElementById('saveName').value.trim();
  if(!n)return;
  const sv=getSaves();sv[n]={params:{...P},step:curStep,date:Date.now()};setSaves(sv);
  closeModal();toast('Ship saved!');
  if(window.builderTrack)builderTrack('save');
}
function doLoad(n){
  const sv=getSaves();if(!sv[n])return;
  P={...sv[n].params};curStep=sv[n].step||0;
  closeModal();rebuildShip();updateUI();toast(`Loaded: ${n}`);
}
function doDel(n){const sv=getSaves();delete sv[n];setSaves(sv);openLoadModal();}

function resetAll(){
  if(!confirm('Reset all parameters to defaults?'))return;
  Object.assign(P,{shipName:'Black Pearl',hullLen:12,hullBeam:4,hullDepth:3,bowSharp:0.7,sternW:0.6,keelDepth:0.8,deckThick:0.15,bspritLen:4,bspritR:0.08,bspritAngle:25,sternH:1.8,sternLen:3,fcH:1.2,fcLen:2,mainMastH:10,mainMastR:0.12,mainMastPos:0.05,foreMastH:8,foreMastR:0.1,foreMastPos:0.32,mizzenMastH:7,mizzenMastR:0.09,mizzenMastPos:-0.35,sailW:1.0,sailBillow:0.4,sailCount:2,nestR:0.5,nestH:0.3,nestPos:0.7,railH:0.4,railPosts:12,cannonCount:5,cannonR:0.06,rudderW:1.0,rudderH:2.0,anchorSize:0.8,figSize:0.6,showFigure:true,flagW:1.5,flagH:1.0,showJolly:true,winCount:3,winR:0.25,hullColor:'#3a2010',deckColor:'#8b6b3a',sailColor:'#e8dcc8',mastColor:'#6b4a2a',metalColor:'#555555',flagColor:'#1a1a1a',trimColor:'#c9a84c',waterColor:'#0a3060',showRopes:true,showLanterns:true});
  curStep=0;rebuildShip();updateStats();updateUI();toast('Reset to defaults');
}




// STATE HOOKS (for share/undo)
window._builderGetState = function() { return { params: { ...P }, step: curStep }; };
window._builderApplyState = function(s) {
  if (s.params) Object.assign(P, s.params);
  if (typeof s.step === 'number') curStep = s.step;
  rebuildShip(); updateStats(); updateUI();
  if (window.builderScheduleAutoSave) builderScheduleAutoSave();
};

// ---------------------------------------
// STATS SYSTEM
// ---------------------------------------
function computeStats(){
  const speed=Math.min(10,Math.round((P.hullLen/25*3)+(P.sailCount*0.8)+(P.sailBillow*1.2)-(P.hullDepth*0.3)-(P.cannonCount*0.2)+(P.mainMastH/18*2)));
  const firepower=Math.min(10,Math.round(P.cannonCount*1.2+P.cannonR*15));
  const cargo=Math.min(10,Math.round((P.hullLen/25*4)+(P.hullBeam/8*3)+(P.hullDepth/6*2)-(P.sternH*0.3)));
  const crew=Math.min(10,Math.round((P.hullLen/25*2)+(P.hullBeam/8*2)+(P.railPosts/24*2)+(P.winCount*0.5)));
  return{speed:Math.max(1,speed),firepower:Math.max(1,firepower),cargo:Math.max(1,cargo),crew:Math.max(1,crew)};
}

function updateStats(){
  const s=computeStats();
  const el=document.getElementById('shipStats');
  if(!el)return;
  const bar=(v,c)=>`<div class="stat-track"><div class="stat-fill" style="width:${v*10}%;background:${c}"></div></div>`;
  el.innerHTML=`<div class="stat-title">Ship Stats</div>`+
    `<div class="stat-row"><span class="stat-lbl">Speed</span>${bar(s.speed,'#d4a843')}<span class="stat-val">${s.speed}</span></div>`+
    `<div class="stat-row"><span class="stat-lbl">Fire</span>${bar(s.firepower,'#8b1a1a')}<span class="stat-val">${s.firepower}</span></div>`+
    `<div class="stat-row"><span class="stat-lbl">Cargo</span>${bar(s.cargo,'#4a7a4a')}<span class="stat-val">${s.cargo}</span></div>`+
    `<div class="stat-row"><span class="stat-lbl">Crew</span>${bar(s.crew,'#4466aa')}<span class="stat-val">${s.crew}</span></div>`;
}

// ---------------------------------------
// RANDOM BUILD
// ---------------------------------------
function randomShip(){
  const rnd=(mn,mx,s)=>{const v=mn+Math.random()*(mx-mn);return s?Math.round(v/s)*s:Math.round(v*100)/100;};
  const names=['Black Pearl','Queen Anne\'s Revenge','The Flying Dutchman','Red Death','Night\'s Revenge','Sea Serpent','Devil\'s Luck','Storm Chaser','Crimson Tide','Golden Hind','Molly May','The Dreadnought','Rogue Wave','Dark Horizon','Jolly Roger'];
  Object.assign(P,{
    shipName:names[Math.floor(Math.random()*names.length)],
    hullLen:rnd(6,20,0.5),hullBeam:rnd(2.5,6,0.2),hullDepth:rnd(1.5,4.5,0.2),
    bowSharp:rnd(0.3,1.2,0.05),sternW:rnd(0.3,0.9,0.05),keelDepth:rnd(0.3,1.2,0.05),
    deckThick:rnd(0.08,0.3,0.02),
    bspritLen:rnd(1.5,6,0.2),bspritR:rnd(0.04,0.15,0.01),bspritAngle:rnd(10,35,1),
    sternH:rnd(0.8,3,0.1),sternLen:rnd(1.5,4.5,0.2),
    fcH:rnd(0.5,2.5,0.1),fcLen:rnd(1,4,0.2),
    mainMastH:rnd(6,16,0.5),mainMastR:rnd(0.06,0.2,0.01),mainMastPos:rnd(-0.1,0.2,0.01),
    foreMastH:rnd(4,13,0.5),foreMastR:rnd(0.05,0.18,0.01),foreMastPos:rnd(0.2,0.4,0.01),
    mizzenMastH:rnd(4,12,0.5),mizzenMastR:rnd(0.05,0.16,0.01),mizzenMastPos:rnd(-0.4,-0.2,0.01),
    sailW:rnd(0.5,1.3,0.05),sailBillow:rnd(0.1,1,0.05),sailCount:Math.round(1+Math.random()*2),
    nestR:rnd(0.3,0.8,0.05),nestH:rnd(0.2,0.5,0.02),nestPos:rnd(0.55,0.85,0.02),
    railH:rnd(0.2,0.6,0.02),railPosts:Math.round(6+Math.random()*16),
    cannonCount:Math.round(2+Math.random()*8),cannonR:rnd(0.04,0.1,0.005),
    rudderW:rnd(0.6,1.6,0.1),rudderH:rnd(1,3,0.1),
    anchorSize:rnd(0.5,1.2,0.05),
    figSize:rnd(0.3,1,0.05),showFigure:Math.random()>0.3,
    flagW:rnd(0.8,2.5,0.1),flagH:rnd(0.5,1.5,0.1),showJolly:Math.random()>0.2,
    winCount:Math.round(1+Math.random()*5),winR:rnd(0.15,0.4,0.02),
    showRopes:Math.random()>0.2,showLanterns:Math.random()>0.2,
  });
  rebuildShip();updateStats();updateUI();toast('Random ship generated!');
  if(window.builderTrack)builderTrack('random_build');
}

function downloadPNG() {
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a'); a.href = url; a.download = 'pirate-ship.png'; a.click();
  toast('Screenshot saved!');
}

function showProfileCard() {
  renderer.render(scene, camera);
  const stats = computeStats();
  const oc = document.getElementById('pcardOffscreen');
  oc.width = 400; oc.height = 540;
  const ctx = oc.getContext('2d');
  ctx.fillStyle = '#0a1628';
  ctx.fillRect(0, 0, 400, 540);
  const grd = ctx.createRadialGradient(200, 130, 10, 200, 130, 160);
  grd.addColorStop(0, 'rgba(212,168,67,0.15)');
  grd.addColorStop(1, 'rgba(212,168,67,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 400, 280);
  ctx.strokeStyle = 'rgba(212,168,67,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, 398, 538);
  const img = new Image();
  img.onload = function() {
    ctx.drawImage(img, 40, 16, 320, 240);
    ctx.fillStyle = '#e8d5b0';
    ctx.font = 'bold 30px "Pirata One", cursive';
    ctx.textAlign = 'center';
    ctx.fillText(P.shipName || 'Pirate Ship', 200, 284);
    ctx.fillStyle = '#d4a843';
    ctx.font = '10px monospace';
    ctx.fillText('SHIP PROFILE  ·  JVDESIGNSTUDIO.CO.UK', 200, 302);
    ctx.fillStyle = 'rgba(212,168,67,0.3)';
    ctx.fillRect(40, 312, 320, 1);
    _drawStatBar(ctx, 40, 326, 320, 'SPEED', stats.speed, '#d4a843');
    _drawStatBar(ctx, 40, 352, 320, 'FIRE', stats.firepower, '#8b1a1a');
    _drawStatBar(ctx, 40, 378, 320, 'CARGO', stats.cargo, '#4a7a4a');
    _drawStatBar(ctx, 40, 404, 320, 'CREW', stats.crew, '#4466aa');
    ctx.fillStyle = 'rgba(232,213,176,0.22)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('jvdesignstudio.co.uk  ·  Pirate Ship Shipyard  ·  Free', 200, 520);
    const cardUrl = oc.toDataURL('image/png');
    document.getElementById('pcardImg').src = cardUrl;
    document.getElementById('pcardDl').onclick = function() {
      const a = document.createElement('a'); a.href = cardUrl;
      a.download = 'pirate-ship-profile-card.png'; a.click();
    };
    document.getElementById('profileCard').classList.add('show');
  };
  img.src = renderer.domElement.toDataURL('image/png');
}

function _drawStatBar(ctx, x, y, w, label, value, color) {
  ctx.fillStyle = 'rgba(232,213,176,0.5)';
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 11);
  const bx = x + 60, bw = w - 100;
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(bx, y + 2, bw, 12);
  ctx.fillStyle = color;
  ctx.fillRect(bx, y + 2, bw * value / 10, 12);
  ctx.fillStyle = 'rgba(232,213,176,0.7)';
  ctx.textAlign = 'right';
  ctx.fillText(value + '/10', x + w, y + 12);
}

const LIVERY_PRESETS = {
  'Royal Navy': {hullColor:'#1a1a2e',deckColor:'#8b7355',sailColor:'#e8e0d0',mastColor:'#5a3a1a',metalColor:'#888888',flagColor:'#002868',trimColor:'#c9a84c',waterColor:'#0a3060'},
  'Jolly Roger': {hullColor:'#1a0a00',deckColor:'#3a2a1a',sailColor:'#f5f0e8',mastColor:'#2a1a0a',metalColor:'#333333',flagColor:'#111111',trimColor:'#8b6b3a',waterColor:'#0a2040'},
  'Crimson Fleet': {hullColor:'#4a0a0a',deckColor:'#6b3a2a',sailColor:'#f0e8d8',mastColor:'#3a1a0a',metalColor:'#aa6633',flagColor:'#8b1a1a',trimColor:'#d4a843',waterColor:'#0a2848'},
  'Golden Horde': {hullColor:'#2a1a0a',deckColor:'#8b6b3a',sailColor:'#f5e8c8',mastColor:'#4a3a1a',metalColor:'#d4a843',flagColor:'#d4a843',trimColor:'#f0c850',waterColor:'#1a3050'},
  'Ghost Ship': {hullColor:'#1a1a2e',deckColor:'#2a2a3e',sailColor:'#c8c8d8',mastColor:'#3a3a4e',metalColor:'#666688',flagColor:'#8888aa',trimColor:'#aaaacc',waterColor:'#0a1830'},
  'Emerald Isles': {hullColor:'#1a3a1a',deckColor:'#4a6a3a',sailColor:'#e8f0e0',mastColor:'#2a4a1a',metalColor:'#557744',flagColor:'#228b22',trimColor:'#88aa44',waterColor:'#0a4050'},
  'Storm Chaser': {hullColor:'#3a3a3a',deckColor:'#6b6b6b',sailColor:'#f5f5f0',mastColor:'#5a5a5a',metalColor:'#888888',flagColor:'#333333',trimColor:'#aaaaaa',waterColor:'#0a2848'},
  'Golden Galleon': {hullColor:'#5a3a1a',deckColor:'#8b6b3a',sailColor:'#f5e8c8',mastColor:'#4a3a1a',metalColor:'#d4a843',flagColor:'#c9a84c',trimColor:'#f0c850',waterColor:'#1a3050'},
  'Crimson Tide': {hullColor:'#5a0a0a',deckColor:'#3a1a1a',sailColor:'#1a1a1a',mastColor:'#2a0a0a',metalColor:'#b87333',flagColor:'#8b1a1a',trimColor:'#cc4444',waterColor:'#0a1830'},
  'Emerald Spirit': {hullColor:'#1a4a2a',deckColor:'#3a6a3a',sailColor:'#f5f5f0',mastColor:'#2a5a2a',metalColor:'#d4a843',flagColor:'#228b22',trimColor:'#d4a843',waterColor:'#0a4050'},
};
function applyLivery(name) {
  const p = LIVERY_PRESETS[name];
  if (!p) return;
  Object.assign(P, p);
  rebuildShip();
  updateStats();
  renderCtrls();
  toast((P.shipName||'Ship') + ' ? ' + name);
}

function spawnParticles() {
  if (particles) { scene.remove(particles); particles = null; }
  const count = 80;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  particleVels = [];
  const goldC = new THREE.Color(0xd4a843);
  const whiteC = new THREE.Color(0xe8d5b0);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const elev = (Math.random() - 0.2) * Math.PI * 0.5;
    pos[i*3] = (Math.random()-0.5) * 4;
    pos[i*3+1] = 2 + Math.random() * 3;
    pos[i*3+2] = (Math.random()-0.5) * 8;
    const spd = 0.02 + Math.random() * 0.05;
    particleVels.push({ x: Math.cos(angle) * spd * 0.5, y: Math.abs(Math.sin(elev)) * spd + 0.01, z: Math.sin(angle) * spd * 0.3 });
    const useGold = Math.random() > 0.5;
    col[i*3]   = useGold ? goldC.r : whiteC.r;
    col[i*3+1] = useGold ? goldC.g : whiteC.g;
    col[i*3+2] = useGold ? goldC.b : whiteC.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.08, vertexColors: true, transparent: true, opacity: 1, depthWrite: false });
  particles = new THREE.Points(geo, mat);
  scene.add(particles);
  particleLife = 80;
}

function setSail() {
  activated = true;
  activationTime = 0;
  if(window.builderTrack)builderTrack('activate');
  rebuildShip();
  spawnParticles();
  toast('🏴‍☠️ Set sail! ' + (P.shipName || 'Ship') + ' is underway!');
}

// ---------------------------------------
// INIT
// ---------------------------------------
document.addEventListener('DOMContentLoaded',()=>{initThree();rebuildShip();updateStats();updateUI();});
document.getElementById('modalO').addEventListener('click',e=>{if(e.target===e.currentTarget)closeModal();});
document.getElementById('profileCard').addEventListener('click',e=>{if(e.target===e.currentTarget)e.target.classList.remove('show');});
document.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.key==='ArrowRight'||e.key==='ArrowDown')next();if(e.key==='ArrowLeft'||e.key==='ArrowUp')prev();});

/* -------------------------------
   TEMPLATES + EXPORT
   Both are shared modules. This block only says where the ship lives, so
   the dialog always reads the ship that is actually on screen.
------------------------------- */
const SHIP_TEMPLATES = [
  { id: 'pearl', emoji: '🏴‍☠️', name: 'Black Pearl', note: 'Classic three-mast frigate  -  the house favourite.',
    data: { shipName: 'Black Pearl', hullLen: 12, hullBeam: 4, hullDepth: 3, cannonCount: 5, sailColor: '#e8dcc8', hullColor: '#3a2010', flagColor: '#1a1a1a', showJolly: true } },
  { id: 'crimson', emoji: '🔴', name: 'Crimson Tide', note: 'Red sails and gold trim  -  fast and flashy.',
    data: { shipName: 'Crimson Tide', hullLen: 11, hullBeam: 3.6, hullDepth: 2.8, cannonCount: 6, sailColor: '#c53030', hullColor: '#4a1010', flagColor: '#c9a84c', trimColor: '#c9a84c', showJolly: false } },
  { id: 'ghost', emoji: '👻', name: 'Ghost Galleon', note: 'Pale sails and weathered hull  -  haunted seas.',
    data: { shipName: 'Ghost Galleon', hullLen: 13, hullBeam: 4.2, hullDepth: 3.2, cannonCount: 4, sailColor: '#d1d5db', hullColor: '#2d2d2d', flagColor: '#e5e7eb', sailCount: 2, showFigure: true } },
  { id: 'sunset', emoji: '☀️', name: 'Sunset Runner', note: 'Light hull, many sails  -  built for speed.',
    data: { shipName: 'Sunset Runner', hullLen: 10, hullBeam: 3.2, hullDepth: 2.5, cannonCount: 3, sailColor: '#fef3c7', hullColor: '#8b6b3a', flagColor: '#38bdf8', sailCount: 3, showRopes: true } },
  { id: 'ironclad', emoji: '⚓', name: 'Ironclad', note: 'Short, wide and heavily armed.',
    data: { shipName: 'Ironclad', hullLen: 9, hullBeam: 4.5, hullDepth: 3, cannonCount: 8, sailColor: '#9ca3af', hullColor: '#374151', flagColor: '#111827', sailCount: 1, showLanterns: true } },
  { id: 'explorer', emoji: '🧭', name: 'Explorer', note: 'Blue flag, extra lanterns and a tall main mast.',
    data: { shipName: 'Explorer', hullLen: 12, hullBeam: 3.8, hullDepth: 2.8, cannonCount: 4, sailColor: '#e0f2fe', hullColor: '#6b4a2a', flagColor: '#2563eb', mainMastH: 11, showFigure: true } }
];
function loadShipTemplate(t) {
  Object.assign(P, t.data);
  rebuildShip(); updateStats();
  toast('Template: ' + t.data.shipName);
  if (window.builderTrack) builderTrack('quick_build');
}
if (window.BuilderTemplates) {
  BuilderTemplates.install({
    mount: '.hdr-right',
    templates: SHIP_TEMPLATES.map(function (t) { return { id: t.id, emoji: t.emoji, name: t.name, note: t.note, apply: function () { loadShipTemplate(t); } }; }),
    random: randomShip,
    onApply: function () { if (typeof go === 'function') go(0); }
  });
}
window._builderSetState = window._builderSetState || window._builderApplyState;
if (window.JVExporter) {
  JVExporter.installUI({
    tool: 'Pirate Ship Shipyard',
    units: 'm',
    accent: '#d4a843',
    getGroup: function () { return shipGroup; },
    getName: function () { return P.shipName || 'pirate-ship'; },
    say: toast,
    png: downloadPNG,
    track: function () { if (window.builderTrack) window.builderTrack.apply(null, arguments); }
  });
}

  try { window.randomShip = randomShip; } catch (e) { /* not a local handler */ }
  try { window.downloadPNG = downloadPNG; } catch (e) { /* not a local handler */ }
  try { window.showProfileCard = showProfileCard; } catch (e) { /* not a local handler */ }
  try { window.openSaveModal = openSaveModal; } catch (e) { /* not a local handler */ }
  try { window.openLoadModal = openLoadModal; } catch (e) { /* not a local handler */ }
  try { window.resetAll = resetAll; } catch (e) { /* not a local handler */ }
  try { window.prev = prev; } catch (e) { /* not a local handler */ }
  try { window.next = next; } catch (e) { /* not a local handler */ }
  try { window.closeModal = closeModal; } catch (e) { /* not a local handler */ }
  try { window.applyLivery = applyLivery; } catch (e) { /* not a local handler */ }
  try { window.setSail = setSail; } catch (e) { /* not a local handler */ }
  try { window.go = go; } catch (e) { /* not a local handler */ }
  try { window.doSave = doSave; } catch (e) { /* not a local handler */ }
  try { window.doLoad = doLoad; } catch (e) { /* not a local handler */ }
  try { window.doDel = doDel; } catch (e) { /* not a local handler */ }
  try { window.updFloat = updFloat; } catch (e) { /* not a local handler */ }
  try { window.updRaw = updRaw; } catch (e) { /* not a local handler */ }
  try { window.updChecked = updChecked; } catch (e) { /* not a local handler */ }
  } finally {
    window.addEventListener = winAdd;
    document.addEventListener = docAdd;
    window.requestAnimationFrame = origRaf;
  }

  return function unmount() {
    try { ac.abort(); } catch (e) {}
    rafs.forEach(function (id) { try { cancelAnimationFrame(id); } catch (e) {} });
    window._builderGetState = null;
    window._builderApplyState = null;
    window._builderSetState = null;
    try { delete window.randomShip; } catch (e) {}
    try { delete window.downloadPNG; } catch (e) {}
    try { delete window.showProfileCard; } catch (e) {}
    try { delete window.openSaveModal; } catch (e) {}
    try { delete window.openLoadModal; } catch (e) {}
    try { delete window.resetAll; } catch (e) {}
    try { delete window.prev; } catch (e) {}
    try { delete window.next; } catch (e) {}
    try { delete window.closeModal; } catch (e) {}
    try { delete window.applyLivery; } catch (e) {}
    try { delete window.setSail; } catch (e) {}
    try { delete window.go; } catch (e) {}
    try { delete window.doSave; } catch (e) {}
    try { delete window.doLoad; } catch (e) {}
    try { delete window.doDel; } catch (e) {}
    try { delete window.updFloat; } catch (e) {}
    try { delete window.updRaw; } catch (e) {}
    try { delete window.updChecked; } catch (e) {}
    stage.remove();
    sheet.remove();
  };
}
