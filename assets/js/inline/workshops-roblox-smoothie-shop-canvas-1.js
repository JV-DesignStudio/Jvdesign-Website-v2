'use strict';

/* ===================================================
   IFRAME BUILDING BLOCKS (Roblox Smoothie Shop simulation)
   A shift-based shop: customers queue, you add fruit,
   the blend decides the smoothie, and upgrades/achievements
   keep the loop going.
   =================================================== */

var CSS_SMOOTHIE = `<style>
body{display:flex;flex-direction:column;align-items:center;background:radial-gradient(460px 280px at 50% 0%,rgba(236,72,153,.2),transparent 70%),#12061c;padding:10px;margin:0;font-family:system-ui,sans-serif;color:#ffe6f2;gap:8px;overflow:auto}
canvas{background:#12061c;border:2px solid #4a1a3a;border-radius:14px;touch-action:none;width:100%;height:auto;box-shadow:0 16px 38px rgba(0,0,0,.45)}
.row{display:flex;gap:8px;align-items:center;font-size:.8rem;flex-wrap:wrap;justify-content:center}
#hud{background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:7px 14px;font-weight:700;color:#ffe6f2}
.btn{background:linear-gradient(180deg,#4a215f,#32113f);border:1px solid #7a2f72;color:#ffe6f2;padding:6px 11px;border-radius:8px;cursor:pointer;font-size:.76rem;font-weight:700;transition:transform .15s,background .2s}
.btn:hover{background:linear-gradient(180deg,#5a2a73,#3b164a);transform:translateY(-1px)}
.btn:active{transform:translateY(0)}
#ingredients{gap:6px;max-width:680px}
#ingredients .btn{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.16)}
#ingredients .btn:hover{background:rgba(236,72,153,.18);border-color:#ec4899}
b{color:#f472b6}
details{font-size:.72rem;max-width:680px;width:100%;text-align:left;color:#ffd9ec;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:5px 10px}
summary{cursor:pointer;font-weight:700;color:#f472b6}
#recipeList div,#achievementList div{padding:2px 0;border-bottom:1px solid rgba(255,255,255,.08)}
</style>`;

var CANVAS_SMOOTHIE = `<div class="row" id="hud"><span>Cash: <b id="cash">$0</b></span><span>Served: <b id="served">0</b></span><span>Tip: <b id="tip">+$0</b></span><span>Shift: <b id="shift">2:00</b></span><span>Queue: <b id="queue">3</b></span><span>Shop: <b id="shopName">HQ</b></span><span>Stars: <b id="stars">0</b></span></div>
<canvas id="game" width="960" height="600" aria-label="Smoothie shop game preview. Use the buttons below to take orders, add fruit and blend."></canvas>
<div class="row" id="ingredients"></div>
<div class="row" id="shops"></div>
<div class="row"><button class="btn" id="orderBtn">Take Order</button><button class="btn" id="blendBtn">Blend Smoothie</button><button class="btn" id="upgradeBtn">Tip +$5 ($50)</button><button class="btn" id="luckyBtn">Lucky x2 ($150)</button></div>
<div class="row"><span>Job: <select id="jobSelect"><option>Cashier</option><option>Blender</option><option>Fruit Fetcher</option><option>Cleaner</option></select></span><button class="btn" id="restockBtn">Restock Fruit</button><button class="btn" id="cleanBtn">Clean Spill</button></div>
<details id="recipeBook"><summary>Recipe book</summary><div id="recipeList"></div></details>
<details id="achievementBook"><summary>Achievements</summary><div id="achievementList"></div></details>`;

var BASE = `
var canvas=document.getElementById("game"),ctx=canvas.getContext("2d");
var W=960,H=600;
var cash=0,tipBonus=0,served=0;
var mix=[];
var currentOrder=null;
var sparkles=[];
var floaters=[];
var lastCash=0,lastServed=0,lastCombo=0;
var recipes=[
  {name:"Berry Blast",price:15,ingredients:["Strawberry","Banana","Milk"]},
  {name:"Mango Sunrise",price:18,ingredients:["Mango","Orange","Milk"]},
  {name:"Green Glow",price:20,ingredients:["Kiwi","Banana","Strawberry"]},
  {name:"Tropical Twist",price:22,ingredients:["Mango","Orange","Kiwi"]},
  {name:"Blue Lagoon",price:24,ingredients:["Blueberry","Coconut","Lime"]},
  {name:"Sunset Cooler",price:26,ingredients:["Mango","Lime","Coconut"]},
  {name:"Pineapple Punch",price:20,ingredients:["Pineapple","Orange","Lime"]},
  {name:"Peach Melba",price:22,ingredients:["Peach","Raspberry","Milk"]},
  {name:"Raspberry Ripple",price:18,ingredients:["Raspberry","Banana","Milk"]},
  {name:"Island Dream",price:28,ingredients:["Pineapple","Coconut","Peach"]},
  {name:"Sunrise Smoothie",price:18,ingredients:["Banana","Mango","Orange"]},
  {name:"Berry Banana",price:20,ingredients:["Blueberry","Banana","Strawberry"]},
  {name:"Peach Paradise",price:24,ingredients:["Peach","Pineapple","Orange"]},
  {name:"Coco Lime Cooler",price:20,ingredients:["Coconut","Lime","Milk"]}
];
var INGREDIENTS=["Strawberry","Banana","Mango","Blueberry","Coconut","Pineapple","Orange","Kiwi","Milk","Lime","Peach","Raspberry"];
var ING_ICON={Strawberry:"🍓",Banana:"🍌",Mango:"🥭",Blueberry:"🫐",Coconut:"🥥",Pineapple:"🍍",Orange:"🍊",Kiwi:"🥝",Milk:"🥛",Lime:"🍈",Peach:"🍑",Raspberry:"🍒"};
var QUEUE_SHIRTS=["#f472b6","#60a5fa","#4ade80","#fbbf24","#c084fc"];
var QUEUE_SKINS=["#fcd5b5","#d9a066","#8d5524","#f1c27d"];
var QUEUE_HAIRS=["#3b2416","#111827","#7c2d12","#e5e7eb"];
var special=recipes[Math.floor(Math.random()*recipes.length)];
var combo=0;
var lucky=false;
var job="Cashier";
var specialMade=false;
var MILESTONES=[5,10,25,50];
var MILESTONE_BONUS=[25,50,100,200];
var milestoneIndex=0;
var milestoneMsg="",milestoneUntil=0;
var SHIFT_TIME=120,shiftTime=SHIFT_TIME,shiftServed=0,shiftCash=0,running=true;
var MAX_QUEUE=5,queue=3;
var shiftMsg="",shiftUntil=0;
var achievements=[
  {id:"first",label:"First Pour",unlocked:false},
  {id:"combo3",label:"Combo x3",unlocked:false},
  {id:"special",label:"Special Star",unlocked:false},
  {id:"ten",label:"Ten Served",unlocked:false},
  {id:"milestone",label:"Milestone Master",unlocked:false},
  {id:"spender",label:"Big Spender",unlocked:false}
];
function pad2(n){return n<10?"0"+n:""+n;}
function updateHUD(){
  var c=document.getElementById("cash"); if(c)c.textContent="$"+cash;
  var s=document.getElementById("served"); if(s)s.textContent=served;
  var t=document.getElementById("tip"); if(t)t.textContent="+$"+tipBonus;
  var sh=document.getElementById("shift"); if(sh)sh.textContent=Math.floor(shiftTime/60)+":"+pad2(shiftTime%60);
  var q=document.getElementById("queue"); if(q)q.textContent=queue;
  var sn=document.getElementById("shopName"); if(sn&&typeof activeShop!=="undefined"&&activeShop)sn.textContent=activeShop.name;
  var st=document.getElementById("stars"); if(st&&typeof careerStars!=="undefined")st.textContent=careerStars;
}
function findRecipe(list){
  var wanted=list.slice().sort();
  for(var i=0;i<recipes.length;i++){
    var target=recipes[i].ingredients.slice().sort();
    if(target.length!==wanted.length)continue;
    var same=true;
    for(var j=0;j<target.length;j++){if(target[j]!==wanted[j]){same=false;break;}}
    if(same)return recipes[i];
  }
  return null;
}
function makeOrder(){if(!running)return;if(queue<=0)return;queue--;currentOrder=recipes[Math.floor(Math.random()*recipes.length)];if(job==="Cashier"){cash+=3;shiftCash+=3;}updateHUD();}
function checkMilestone(){
  if(milestoneIndex<MILESTONES.length&&served>=MILESTONES[milestoneIndex]){
    cash=cash+MILESTONE_BONUS[milestoneIndex];
    shiftCash=shiftCash+MILESTONE_BONUS[milestoneIndex];
    milestoneMsg="Milestone! +$"+MILESTONE_BONUS[milestoneIndex];
    milestoneUntil=Date.now()+2500;
    milestoneIndex++;
  }
}
function unlock(id){
  for(var i=0;i<achievements.length;i++){
    if(achievements[i].id===id&&!achievements[i].unlocked){achievements[i].unlocked=true;updateAchievements();}
  }
}
function checkAchievements(){
  if(served>=1)unlock("first");
  if(combo>=3)unlock("combo3");
  if(specialMade)unlock("special");
  if(served>=10)unlock("ten");
  if(milestoneIndex>=3)unlock("milestone");
  if(tipBonus>0)unlock("spender");
}
function buyLucky(){if(lucky||cash<150)return;cash-=150;lucky=true;updateHUD();}
function restock(){if(job!=="Fruit Fetcher")return;cash+=6;shiftCash+=6;updateHUD();}
function clean(){if(job!=="Cleaner")return;cash+=6;shiftCash+=6;updateHUD();}
function rr(x,y,w,h,r){CWArt.roundRect(ctx,x,y,w,h,r);}
function mixColor(){
  if(!mix.length)return "rgba(255,255,255,.18)";
  if(mix.indexOf("Kiwi")!==-1||mix.indexOf("Lime")!==-1)return "#4ade80";
  if(mix.indexOf("Blueberry")!==-1||mix.indexOf("Coconut")!==-1)return "#60a5fa";
  if(mix.indexOf("Mango")!==-1||mix.indexOf("Orange")!==-1||mix.indexOf("Pineapple")!==-1)return "#fbbf24";
  if(mix.indexOf("Strawberry")!==-1||mix.indexOf("Raspberry")!==-1)return "#fb7185";
  return "#f9a8d4";
}
function drawQueuePerson(x,y,shirt,skin,hair){
  ctx.fillStyle=shirt;rr(x-18,y-26,36,48,14);ctx.fill();
  ctx.fillStyle=skin;ctx.beginPath();ctx.arc(x,y-40,17,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=hair;ctx.beginPath();ctx.arc(x,y-48,17,Math.PI,Math.PI*2);ctx.fill();
  ctx.fillStyle="#1f2937";ctx.beginPath();ctx.arc(x-5,y-40,2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x+5,y-40,2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#b45309";ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y-34,5,0.15*Math.PI,0.85*Math.PI);ctx.stroke();
}
function drawCrate(x,y,w,h,color,label){
  ctx.fillStyle="#3b164a";rr(x,y,w,h,6);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.08)";rr(x+4,y+4,w-8,h-8,4);ctx.fill();
  ctx.fillStyle=color;
  for(var i=0;i<6;i++){ctx.beginPath();ctx.arc(x+12+(i%3)*(w-24)/2,y+14+Math.floor(i/3)*((h-30)/2),6,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle="rgba(255,255,255,.65)";ctx.font="bold 9px system-ui";ctx.textAlign="center";ctx.fillText(label,x+w/2,y+h-6);
}
function drawBase(){
  var wall=ctx.createLinearGradient(0,0,0,H-120);
  wall.addColorStop(0,"#4a1a63");wall.addColorStop(.55,"#2a1040");wall.addColorStop(1,"#180a27");
  ctx.fillStyle=wall;ctx.fillRect(0,0,W,H-120);
  for(var px=30;px<W;px+=120){ctx.fillStyle="rgba(255,255,255,.03)";ctx.fillRect(px,0,64,H-120);}
  // window
  ctx.save();ctx.fillStyle="#0d1b34";rr(40,100,160,150,14);ctx.fill();
  var sky=ctx.createLinearGradient(0,108,0,242);sky.addColorStop(0,"#1e3a8a");sky.addColorStop(1,"#7c3aed");
  ctx.fillStyle=sky;rr(48,108,144,134,10);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.9)";ctx.beginPath();ctx.arc(154,148,19,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.18)";ctx.beginPath();ctx.arc(168,140,24,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.28)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(120,108);ctx.lineTo(120,242);ctx.stroke();
  ctx.restore();
  // menu board
  ctx.save();ctx.fillStyle="#1a0b2e";rr(780,100,150,230,14);ctx.fill();
  ctx.strokeStyle="rgba(244,114,182,.55)";ctx.lineWidth=2;rr(780,100,150,230,14);ctx.stroke();
  ctx.fillStyle="#f9a8d4";ctx.font="bold 15px Fredoka,system-ui";ctx.textAlign="center";ctx.fillText("TODAY'S MENU",855,128);
  ctx.fillStyle="rgba(255,255,255,.78)";ctx.font="12px system-ui";ctx.textAlign="left";
  ctx.fillText("Berry Blast   $15",796,160);
  ctx.fillText("Mango Sunrise $18",796,186);
  ctx.fillText("Green Glow    $20",796,212);
  ctx.fillText("Blue Lagoon   $24",796,238);
  ctx.fillText("Peach Melba   $22",796,264);
  ctx.fillStyle="#ffd166";ctx.font="bold 12px system-ui";ctx.fillText("Daily special x2",796,296);
  ctx.restore();
  // shelf + jars
  ctx.fillStyle="rgba(255,255,255,.07)";rr(250,270,460,14,7);ctx.fill();
  for(var j=0;j<6;j++){
    var jx=270+j*70,jc=["#fb7185","#fbbf24","#4ade80","#60a5fa","#f472b6","#c084fc"][j];
    ctx.fillStyle="rgba(255,255,255,.1)";rr(jx,215,40,55,8);ctx.fill();
    ctx.fillStyle=jc;rr(jx+5,250,30,15,5);ctx.fill();
    ctx.fillStyle="#3b164a";rr(jx+11,205,18,12,3);ctx.fill();
  }
  // floor
  var floor=ctx.createLinearGradient(0,H-150,0,H);
  floor.addColorStop(0,"#2a1040");floor.addColorStop(1,"#12061c");
  ctx.fillStyle=floor;ctx.fillRect(0,H-150,W,150);
  ctx.strokeStyle="rgba(255,255,255,.06)";ctx.lineWidth=1;
  for(var fy=H-150;fy<H;fy+=30){ctx.beginPath();ctx.moveTo(0,fy);ctx.lineTo(W,fy);ctx.stroke();}
  for(var fx=0;fx<W;fx+=60){ctx.beginPath();ctx.moveTo(fx,H-150);ctx.lineTo(fx,H);ctx.stroke();}
  // fruit crates
  drawCrate(100,360,62,64,"#fb7185","Berries");
  drawCrate(172,380,56,58,"#fbbf24","Mango");
  drawCrate(100,434,62,60,"#4ade80","Kiwi");
  // queue
  var waiting=currentOrder?queue:Math.max(0,queue-1);
  var faces=Math.min(waiting,5);
  for(var q=0;q<faces;q++){
    var qi=(q+served)%QUEUE_SHIRTS.length;
    drawQueuePerson(760+q*44,H-118+(Math.sin(Date.now()/480+q)*2),QUEUE_SHIRTS[qi],QUEUE_SKINS[qi%QUEUE_SKINS.length],QUEUE_HAIRS[qi%QUEUE_HAIRS.length]);
  }
  if(waiting>5){ctx.fillStyle="rgba(255,255,255,.72)";ctx.font="bold 12px system-ui";ctx.textAlign="center";ctx.fillText("+"+(waiting-5),940,H-170);}
  // lamps
  [220,480,740].forEach(function(x){
    ctx.strokeStyle="rgba(255,255,255,.18)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,20);ctx.stroke();
    ctx.fillStyle="#2b143d";rr(x-22,20,44,15,7);ctx.fill();
    ctx.save();ctx.shadowColor="rgba(255,209,102,.8)";ctx.shadowBlur=18;
    ctx.fillStyle="#ffd166";ctx.beginPath();ctx.arc(x,44,7,0,Math.PI*2);ctx.fill();ctx.restore();
  });
}
function drawOrderBubble(){
  if(!currentOrder)return;
  var text=(typeof orderText==="function")?orderText(currentOrder):currentOrder.name;
  var isSpecial=currentOrder===special;
  if(isSpecial)text="* Special: "+text;
  ctx.save();ctx.shadowColor="rgba(0,0,0,.35)";ctx.shadowBlur=18;ctx.shadowOffsetY=6;
  ctx.fillStyle="rgba(255,255,255,.97)";rr(W/2-260,60,520,84,18);ctx.fill();ctx.restore();
  ctx.fillStyle="rgba(255,255,255,.97)";ctx.beginPath();ctx.moveTo(W/2-18,144);ctx.lineTo(W/2+18,144);ctx.lineTo(W/2,166);ctx.closePath();ctx.fill();
  ctx.fillStyle=isSpecial?"#f59e0b":"#ec4899";rr(W/2-236,72,7,60,3);ctx.fill();
  ctx.fillStyle=isSpecial?"#b45309":"#3b0764";ctx.font="bold 20px system-ui";ctx.textAlign="center";
  ctx.fillText(text,W/2+8,110,470);
}
function drawMix(){
  var text=mix.length?("Blender: "+mix.join(" + ")):"Blender: empty";
  ctx.fillStyle="rgba(18,6,28,.74)";rr(W/2-220,H-42,440,30,15);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.88)";ctx.font="bold 15px system-ui";ctx.textAlign="center";
  ctx.fillText(text,W/2,H-22,410);
}
function drawPad(x,y,w,h,label,sub,color,active){
  ctx.save();ctx.shadowColor=color;ctx.shadowBlur=active?22:12;
  ctx.fillStyle="rgba(0,0,0,.3)";rr(x,y,w,h,14);ctx.fill();
  ctx.strokeStyle=color;ctx.lineWidth=active?3:2;rr(x,y,w,h,14);ctx.stroke();ctx.restore();
  ctx.fillStyle=color;ctx.font="bold 15px Fredoka,system-ui";ctx.textAlign="center";ctx.fillText(label,x+w/2,y+24);
  ctx.fillStyle="rgba(255,255,255,.72)";ctx.font="11px system-ui";ctx.fillText(sub,x+w/2,y+43);
}
function drawProps(){
  var top=H-200;
  // plant
  ctx.fillStyle="#3b164a";rr(224,top-30,38,30,6);ctx.fill();
  ctx.strokeStyle="#4ade80";ctx.lineWidth=4;
  for(var l=0;l<4;l++){ctx.beginPath();ctx.moveTo(243,top-30);ctx.quadraticCurveTo(224+l*12,top-54,212+l*19,top-70);ctx.stroke();}
  // blender
  ctx.fillStyle="#2b143d";rr(300,top-26,88,26,8);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.12)";rr(308,top-122,72,98,12);ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.35)";ctx.lineWidth=2;rr(308,top-122,72,98,12);ctx.stroke();
  ctx.fillStyle=mixColor();rr(313,top-62,62,38,8);ctx.fill();
  if(mix.length){ctx.fillStyle="rgba(255,255,255,.5)";ctx.beginPath();ctx.arc(331,top-70,5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(351,top-64,4,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle="#3b164a";rr(313,top-132,62,12,6);ctx.fill();
  ctx.fillStyle="#4ade80";ctx.beginPath();ctx.arc(344,top-13,5,0,Math.PI*2);ctx.fill();
  // fruit bowl
  ctx.fillStyle="#3b164a";ctx.beginPath();ctx.ellipse(500,top-8,60,19,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.1)";ctx.beginPath();ctx.ellipse(500,top-11,52,14,0,0,Math.PI*2);ctx.fill();
  var fruit=[["#fb7185",476,top-30],["#fbbf24",500,top-35],["#4ade80",524,top-30],["#f472b6",488,top-46],["#60a5fa",512,top-46]];
  fruit.forEach(function(f){ctx.fillStyle=f[0];ctx.beginPath();ctx.arc(f[1],f[2],9,0,Math.PI*2);ctx.fill();});
  // register
  ctx.fillStyle="#2b143d";rr(580,top-64,96,64,9);ctx.fill();
  ctx.fillStyle="#12061c";rr(590,top-54,76,30,5);ctx.fill();
  ctx.fillStyle="#4ade80";ctx.font="bold 12px monospace";ctx.textAlign="left";ctx.fillText("$"+cash,598,top-34,60);
  ctx.fillStyle="rgba(255,255,255,.22)";for(var k=0;k<3;k++){rr(592+k*22,top-16,16,6,2);ctx.fill();}
  // tip jar
  ctx.fillStyle="rgba(255,255,255,.12)";rr(680,top-46,38,46,8);ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.3)";ctx.lineWidth=1.5;rr(680,top-46,38,46,8);ctx.stroke();
  ctx.fillStyle="#ffd166";for(var c=0;c<3;c++){ctx.beginPath();ctx.arc(688+c*10,top-10-c*6,4,0,Math.PI*2);ctx.fill();}
  // upgrade pads
  if(typeof buyUpgrade==="function")drawPad(90,526,160,56,"TIP PAD","+$5  |  $50","#ffd166",tipBonus>0);
  else drawPad(90,526,160,56,"TIP PAD","Locked","#64748b",false);
  drawPad(710,526,160,56,"LUCKY PAD","x2 chance  $150","#f472b6",lucky);
}
function drawCashHUD(){
  ctx.fillStyle="rgba(244,114,182,.95)";ctx.font="bold 22px system-ui";ctx.textAlign="left";
  ctx.fillText("$"+cash,22,34);
  ctx.fillStyle="rgba(255,255,255,.55)";ctx.font="12px system-ui";
  ctx.fillText("Served: "+served+"  Tip +$"+tipBonus+"  Combo x"+combo+(lucky?"  Lucky":""),22,52);
  var bw=180,bx=W-210,by=24;
  ctx.fillStyle="rgba(255,255,255,.12)";rr(bx,by,bw,10,5);ctx.fill();
  ctx.fillStyle="#4ade80";rr(bx,by,bw*Math.max(0,shiftTime/SHIFT_TIME),10,5);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.55)";ctx.font="bold 11px system-ui";ctx.textAlign="right";ctx.fillText("SHIFT",bx-8,by+10);
  if(Date.now()<milestoneUntil){ctx.fillStyle="rgba(255,209,102,.95)";ctx.font="bold 18px system-ui";ctx.textAlign="center";ctx.fillText(milestoneMsg,W/2,H-64);}
  if(Date.now()<shiftUntil){ctx.fillStyle="rgba(255,209,102,.95)";ctx.font="bold 20px system-ui";ctx.textAlign="center";ctx.fillText(shiftMsg,W/2,H/2);}
}
function addFloat(text,color,dx){floaters.push({x:W/2+(dx||0),y:H-110,text:text,color:color||"#ffd166",born:Date.now(),until:Date.now()+1400});}
function drawFloaters(){
  var now=Date.now();
  for(var i=floaters.length-1;i>=0;i--){var f=floaters[i];var p=(now-f.born)/1400;
    if(p>=1){floaters.splice(i,1);continue;}
    f.y-=0.9;ctx.save();ctx.globalAlpha=Math.min(1,(1-p)*1.6);ctx.fillStyle=f.color;ctx.font="bold 22px Fredoka,system-ui";ctx.textAlign="center";ctx.fillText(f.text,f.x,f.y);ctx.restore();}
}
function drawSparkles(){
  for(var i=sparkles.length-1;i>=0;i--){var p=sparkles[i];p.x+=p.vx;p.y+=p.vy;p.life--;
    if(p.life<=0){sparkles.splice(i,1);continue;}
    ctx.save();ctx.globalAlpha=p.life/p.maxLife;ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);ctx.restore();}
}
var ingWrap=document.getElementById("ingredients");
if(ingWrap){
  INGREDIENTS.forEach(function(name){
    var b=document.createElement("button");
    b.type="button";
    b.className="btn";
    b.textContent=(ING_ICON[name]||"")+" "+name;
    b.onclick=function(){if(running&&typeof addIngredient==="function")addIngredient(name);};
    ingWrap.appendChild(b);
  });
}
var recipeList=document.getElementById("recipeList");
if(recipeList){
  recipes.forEach(function(r){
    var d=document.createElement("div");
    d.textContent=r.name+" ("+r.ingredients.join(" + ")+") $"+r.price+(r===special?"  [x2 special]":"");
    recipeList.appendChild(d);
  });
}
function updateAchievements(){
  var wrap=document.getElementById("achievementList");
  if(!wrap)return;
  wrap.innerHTML="";
  achievements.forEach(function(a){
    var d=document.createElement("div");
    d.textContent=(a.unlocked?"✓ ":"· ")+a.label;
    wrap.appendChild(d);
  });
}
updateAchievements();
var ob=document.getElementById("orderBtn");if(ob)ob.onclick=function(){if(running&&typeof makeOrder==="function")makeOrder();};
var bb=document.getElementById("blendBtn");if(bb)bb.onclick=function(){if(running&&typeof blend==="function")blend();};
var ub=document.getElementById("upgradeBtn");if(ub)ub.onclick=function(){if(typeof buyUpgrade==="function")buyUpgrade();};
var lb=document.getElementById("luckyBtn");if(lb)lb.onclick=function(){buyLucky();};
var js=document.getElementById("jobSelect");if(js){js.value=job;js.onchange=function(){job=js.value;};}
var rb=document.getElementById("restockBtn");if(rb)rb.onclick=restock;
var cb=document.getElementById("cleanBtn");if(cb)cb.onclick=clean;
canvas.addEventListener("click",function(e){
  var r=canvas.getBoundingClientRect();
  var x=(e.clientX-r.left)*(W/r.width);
  var y=(e.clientY-r.top)*(H/r.height);
  if(x>=90&&x<=250&&y>=526&&y<=582&&typeof buyUpgrade==="function")buyUpgrade();
  if(x>=710&&x<=870&&y>=526&&y<=582)buyLucky();
});
setInterval(function(){if(running&&queue<MAX_QUEUE){queue++;updateHUD();}},6000);
setInterval(function(){
  if(!running)return;
  shiftTime--;
  if(shiftTime<=0){
    running=false;
    shiftMsg="Shift over! Served "+shiftServed+"  Earned $"+shiftCash;
    shiftUntil=Date.now()+6000;
    setTimeout(function(){
      if(typeof addCareerStar==="function"&&shiftServed>=3)addCareerStar();
      shiftTime=SHIFT_TIME;shiftServed=0;shiftCash=0;queue=3;running=true;currentOrder=null;mix=[];combo=0;updateHUD();
    },6000);
  }
  updateHUD();
},1000);
`;

var DEFAULT_SHOP = `
function drawShop(){
  var cx=W/2,top=H-200;
  var bob=Math.sin(Date.now()/520)*3;
  var py=top+30+bob;
  if(queue>0||currentOrder){
    ctx.save();ctx.fillStyle="rgba(0,0,0,.3)";ctx.beginPath();ctx.ellipse(cx,H-96,240,20,0,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.fillStyle="#7c3aed";CWArt.roundRect(ctx,cx-48,py-100,96,126,30);ctx.fill();
    ctx.fillStyle="#a855f7";CWArt.roundRect(ctx,cx-66,py-84,24,74,12);ctx.fill();CWArt.roundRect(ctx,cx+42,py-84,24,74,12);ctx.fill();
    ctx.fillStyle="#ec4899";CWArt.roundRect(ctx,cx-34,py-40,68,66,16);ctx.fill();
    ctx.fillStyle="#fcd5b5";ctx.beginPath();ctx.arc(cx,py-130,40,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#4a2418";ctx.beginPath();ctx.arc(cx,py-146,41,Math.PI,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(cx-38,py-134,13,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(cx+38,py-134,13,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#1f2937";ctx.beginPath();ctx.arc(cx-13,py-132,4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(cx+13,py-132,4,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#b45309";ctx.lineWidth=3;ctx.beginPath();ctx.arc(cx,py-118,12,0.15*Math.PI,0.85*Math.PI);ctx.stroke();
    ctx.fillStyle="rgba(244,114,182,.5)";ctx.beginPath();ctx.arc(cx-24,py-116,5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(cx+24,py-116,5,0,Math.PI*2);ctx.fill();
  }
  var g=ctx.createLinearGradient(0,top,0,H-75);
  g.addColorStop(0,"#f8b4d9");g.addColorStop(.28,"#ec4899");g.addColorStop(1,"#9d174d");
  ctx.fillStyle=g;CWArt.roundRect(ctx,cx-240,top,480,120,20);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.22)";CWArt.roundRect(ctx,cx-240,top,480,14,7);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.08)";CWArt.roundRect(ctx,cx-216,top+40,432,58,12);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.9)";ctx.font="bold 24px Fredoka,system-ui";ctx.textAlign="center";ctx.fillText("SMOOTHIE SQUAD",cx,top+76);
  ctx.font="bold 12px system-ui";ctx.fillStyle="rgba(255,255,255,.58)";ctx.fillText("FRESH • BLENDED • ICE COLD",cx,top+96);
}
`;

var DEFAULT_ORDER = `
function orderText(order){return order.name+" · "+order.ingredients.join(" + ");}
`;

var DEFAULT_ADD = `
function addIngredient(name){
  if(mix.indexOf(name)!==-1)return;
  mix.push(name);
  updateHUD();
}
`;

var DEFAULT_BLEND = `
function blend(){
  if(mix.length===0)return;
  var recipe=findRecipe(mix);
  var earned=5;
  if(recipe){
    var base=recipe.price;
    if(recipe.name===special.name){base=base*2;specialMade=true;}
    earned=base+tipBonus;
    if(currentOrder&&currentOrder.name===recipe.name){
      combo++;
      earned=earned+10+Math.min(combo,5)*5;
      currentOrder=null;
      makeOrder();
    }else{
      combo=0;
    }
  }else{
    combo=0;
  }
  if(lucky&&Math.random()<0.25)earned=earned*2;
  if(job==="Blender")earned=earned+3;
  cash=cash+earned;
  served++;
  shiftServed++;
  shiftCash=shiftCash+earned;
  checkMilestone();
  checkAchievements();
  mix=[];
  updateHUD();
  if(typeof spawnSparkles==="function")spawnSparkles(W/2,H-120,"#f472b6");
}
`;

var DEFAULT_UPGRADE = `
function buyUpgrade(){if(cash<50)return;cash-=50;tipBonus+=5;updateHUD();}
`;

var CAREER_PRELUDE = `
var SHOPS=[{id:"hq",name:"Smoothie Squad HQ",tint:"#ec4899"},{id:"beach",name:"Beach Bar",tint:"#f59e0b"}];
var activeShop=SHOPS[0];
var careerStars=0;
function addCareerStar(){careerStars++;updateHUD();}
var shopWrap=document.getElementById("shops");
if(shopWrap){
  SHOPS.forEach(function(s){
    var b=document.createElement("button");
    b.type="button";b.className="btn";b.textContent=s.name;
    b.onclick=function(){if(typeof selectShop==="function")selectShop(s.id);};
    shopWrap.appendChild(b);
  });
}
updateHUD();
`;

var AFTER = `
updateHUD();
function loop(){
  ctx.clearRect(0,0,W,H);
  drawBase();
  if(typeof drawShop==="function")drawShop();
  if(typeof drawProps==="function")drawProps();
  drawOrderBubble();
  drawMix();
  drawCashHUD();
  drawSparkles();
  if(cash>lastCash)addFloat("+$"+(cash-lastCash),"#ffd166",70);
  if(served>lastServed)addFloat("Served","#86efac",-90);
  if(combo>lastCombo)addFloat("Combo x"+combo,"#f472b6",-180);
  lastCash=cash;lastServed=served;lastCombo=combo;
  drawFloaters();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
`;

function makeStep(presetup, userCode) {
  return window.cwBlobWrap(CSS_SMOOTHIE, CANVAS_SMOOTHIE, presetup, userCode, AFTER);
}

/* ===================================================
   CW_CONFIG - Smoothie Squad canvas steps
   =================================================== */
window.CW_CONFIG = {
  storageKey: 'jvds-roblox-smoothie-shop-canvas',
  downloadName: 'my-smoothie-shop.html',
  engineProject: { href: '/workshops/roblox-smoothie-shop-workshop.html', label: 'Open the full Roblox Studio workshop' },

  hints: [
    'Pick a job: Cashier, Blender, Fruit Fetcher or Cleaner',
    'Customers queue at the counter and a 2-minute shift runs',
    'The recipe book lists every smoothie and the x2 special',
    'Click a fruit to add it, then Blend Smoothie',
    'Match the order, catch the special, build a combo',
    'Every 5, 10, 25 and 50 served pays a milestone bonus',
    'Buy the tip pad and the LuckyPad to earn more',
    'Pick a career shop and earn a star each good shift'
  ],

  templates: {
    1: function (u) { return makeStep(BASE, u); },
    2: function (u) { return makeStep(BASE + DEFAULT_SHOP, u); },
    3: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER, u); },
    4: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER + DEFAULT_ADD, u); },
    5: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER + DEFAULT_ADD + DEFAULT_BLEND, u); },
    6: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER + DEFAULT_ADD + DEFAULT_BLEND + DEFAULT_UPGRADE, u); },
    7: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER + DEFAULT_ADD + DEFAULT_BLEND + DEFAULT_UPGRADE + CAREER_PRELUDE, u); }
  },

  steps: [
    {
      num: 1,
      title: 'Draw the Shop',
      goal: 'Draw the pink counter and a customer.',
      checkpoint: 'A pink counter should be drawn with a customer waiting at it.',
      engine: {
        name: 'Roblox Studio',
        file: 'roblox-smoothie-shop-workshop.html',
        intro: 'Open the full workshop beside this canvas and follow Step 1.',
        do: [
          'Open the full workshop Step 1.',
          'Build the floor, walls, Counter part and SpawnLocation.',
          'Rebuild the counter in Roblox Studio with the same pink colour.',
          'Press Play and check the shop loads.'
        ],
        check: 'Draw the pink counter and a customer.'
      },
      points: [
        'A pink counter sits near the bottom of the screen',
        'A customer emoji stands behind it',
        'CWArt.roundRect draws a rounded rectangle'
      ],
      challenge: 'Write drawShop() to draw a pink counter and a customer:',
      starter: '// Draw the shop counter and the customer\nfunction drawShop() {\n  ctx.font = "64px serif";\n  ctx.textAlign = "center";\n  ctx.fillText("???", W / 2, H - 210);\n  ctx.fillStyle = "???";\n  CWArt.roundRect(ctx, W / 2 - 200, H - 200, 400, 120, 20);\n  ctx.fill();\n}',
      solution: 'function drawShop() {\n  ctx.font = "64px serif";\n  ctx.textAlign = "center";\n  ctx.fillText("🧑", W / 2, H - 210);\n  ctx.fillStyle = "#ec4899";\n  CWArt.roundRect(ctx, W / 2 - 200, H - 200, 400, 120, 20);\n  ctx.fill();\n}',
      checks: ['#ec4899', '🧑', 'cwart.roundrect'],
      height: 250,
      fills: {
        text: 'The counter colour is set with ctx.___, then CWArt.roundRect draws the shape. The customer is drawn with ctx.___.',
        answers: ['fillStyle', 'fillText']
      },
      quiz: {
        question: 'In Roblox Studio, which part becomes the serving desk?',
        options: ['The part named Counter', 'The SpawnLocation', 'The Baseplate'],
        correct: 0
      }
    },
    {
      num: 2,
      title: 'Show the Order',
      goal: 'Return the text that goes on the order board.',
      checkpoint: 'The order board should show the text for the customer\'s order.',
      engine: {
        name: 'Roblox Studio',
        file: 'roblox-smoothie-shop-workshop.html',
        intro: 'Open the full workshop beside this canvas and follow Step 3 and Step 4.',
        do: [
          'Open the full workshop Step 3 and Step 4.',
          'Add the recipe list and the order board.',
          'Rebuild the board so it shows the name and the fruit.',
          'Press Play and take an order.'
        ],
        check: 'Return the text that goes on the order board.'
      },
      points: [
        'The order board shows the smoothie name',
        'It also lists the fruit it needs',
        'In Roblox this text lives on a TextLabel'
      ],
      challenge: 'Write orderText() so the board shows the name and the fruit:',
      starter: '// Return the text for the order board\nfunction orderText(order) {\n  return order.??? + " · " + order.???;\n}',
      solution: 'function orderText(order) {\n  return order.name + " · " + order.ingredients.join(" + ");\n}',
      checks: ['order.name', 'order.ingredients', 'join'],
      height: 150,
      fills: {
        text: 'The order board shows the smoothie ___ and the list of ___.',
        answers: ['name', 'ingredients']
      },
      quiz: {
        question: 'In Roblox, which GUI object floats above the counter to show the order?',
        options: ['A BillboardGui', 'A ScreenGui', 'A TextButton'],
        correct: 0
      }
    },
    {
      num: 3,
      title: 'Add an Ingredient',
      goal: 'Add a fruit to the blender mix, once.',
      checkpoint: 'Add a fruit and it should enter the blender mix only once.',
      engine: {
        name: 'Roblox Studio',
        file: 'roblox-smoothie-shop-workshop.html',
        intro: 'Open the full workshop beside this canvas and follow Step 5.',
        do: [
          'Open the full workshop Step 5.',
          'Create the mix list and the blender board.',
          'Add a prompt to each ingredient station.',
          'Press Play and add fruit to the blender.'
        ],
        check: 'Add a fruit to the blender mix, once.'
      },
      points: [
        'Each fruit button adds one ingredient',
        'The same fruit is not added twice',
        'The blender line shows the mix'
      ],
      challenge: 'Write addIngredient() so a fruit is added once:',
      starter: '// Add a fruit to the mix\nfunction addIngredient(name) {\n  if (mix.??? (name) !== -1) return;\n  mix.??? (name);\n  updateHUD();\n}',
      solution: 'function addIngredient(name) {\n  if (mix.indexOf(name) !== -1) return;\n  mix.push(name);\n  updateHUD();\n}',
      checks: ['mix.indexof', 'mix.push', 'updatehud'],
      height: 160,
      fills: {
        text: 'We check the mix with ___, then add the fruit with ___.',
        answers: ['indexOf', 'push']
      },
      quiz: {
        question: 'Why does the blender ignore an ingredient you already added?',
        options: ['So the mix stays a set of ingredients', 'To make it glow', 'To delete the blender'],
        correct: 0
      }
    },
    {
      num: 4,
      title: 'Blend and Match',
      goal: 'Turn the mix into a smoothie and pay for it.',
      checkpoint: 'Blend the mix into a smoothie and it should pay out for a match.',
      engine: {
        name: 'Roblox Studio',
        file: 'roblox-smoothie-shop-workshop.html',
        intro: 'Open the full workshop beside this canvas and follow Step 6.',
        do: [
          'Open the full workshop Step 6.',
          'Add the blend and clear prompts.',
          'Match the mix to a recipe and pay the player.',
          'Press Play and blend a smoothie.'
        ],
        check: 'Turn the mix into a smoothie and pay for it.'
      },
      points: [
        'findRecipe() matches the mix to a smoothie',
        'A perfect order grows your combo streak',
        'The daily special pays double and the LuckyPad can double again',
        'Every 5, 10, 25 and 50 served pays a milestone bonus'
      ],
      challenge: 'Write blend() so the mix becomes a smoothie:',
      starter: '// Blend the mix and pay for the smoothie\nfunction blend() {\n  if (mix.length === 0) return;\n  var recipe = ???(mix);\n  var earned = 5;\n  if (recipe) {\n    var base = recipe.price;\n    if (recipe.name === special.name) { base = base * ???; specialMade = true; }\n    earned = base + tipBonus;\n    if (currentOrder && currentOrder.name === recipe.name) {\n      combo++;\n      earned = earned + 10 + Math.min(combo, 5) * 5;\n      currentOrder = null;\n      makeOrder();\n    } else {\n      combo = 0;\n    }\n  } else {\n    combo = 0;\n  }\n  if (lucky && Math.random() < 0.25) earned = earned * 2;\n  if (job === "Blender") earned = earned + 3;\n  cash += earned;\n  served++;\n  shiftServed++;\n  shiftCash += earned;\n  checkMilestone();\n  checkAchievements();\n  mix = ???;\n  updateHUD();\n}',
      solution: 'function blend() {\n  if (mix.length === 0) return;\n  var recipe = findRecipe(mix);\n  var earned = 5;\n  if (recipe) {\n    var base = recipe.price;\n    if (recipe.name === special.name) { base = base * 2; specialMade = true; }\n    earned = base + tipBonus;\n    if (currentOrder && currentOrder.name === recipe.name) {\n      combo++;\n      earned = earned + 10 + Math.min(combo, 5) * 5;\n      currentOrder = null;\n      makeOrder();\n    } else {\n      combo = 0;\n    }\n  } else {\n    combo = 0;\n  }\n  if (lucky && Math.random() < 0.25) earned = earned * 2;\n  if (job === "Blender") earned = earned + 3;\n  cash += earned;\n  served++;\n  shiftServed++;\n  shiftCash += earned;\n  checkMilestone();\n  checkAchievements();\n  mix = [];\n  updateHUD();\n  if (typeof spawnSparkles === "function") spawnSparkles(W / 2, H - 120, "#f472b6");\n}',
      checks: ['findrecipe', 'recipe.price', 'mix = []', 'special'],
      height: 380,
      fills: {
        text: 'The mix is matched with ___. The daily special doubles the price, and a perfect order grows your ___ streak.',
        answers: ['findRecipe', 'combo']
      },
      quiz: {
        question: 'What does the daily special do?',
        options: ['Pays double for that smoothie', 'Deletes the blender', 'Changes the wall colour'],
        correct: 0
      }
    },
    {
      num: 5,
      title: 'Upgrade Tips',
      goal: 'Spend $50 to raise the tip by $5.',
      checkpoint: 'Spend $50 and the tip should rise by $5.',
      engine: {
        name: 'Roblox Studio',
        file: 'roblox-smoothie-shop-workshop.html',
        intro: 'Open the full workshop beside this canvas and follow Step 7.',
        do: [
          'Open the full workshop Step 7.',
          'Add the BuyPad part and its Touched script.',
          'Make the pad spend cash and raise TipBonus.',
          'Press Play and walk onto the pad.'
        ],
        check: 'Spend $50 to raise the tip by $5.'
      },
      points: [
        'The tip pad costs $50 and adds $5',
        'The LuckyPad costs $150 for a 1 in 4 double pay',
        'In Roblox a Touched event on a pad does this'
      ],
      challenge: 'Write buyUpgrade() to spend cash and raise the tip:',
      starter: '// Buy a bigger tip for every smoothie\nfunction buyUpgrade() {\n  if (cash < ???) return;\n  cash -= 50;\n  tipBonus += ???;\n  updateHUD();\n}',
      solution: 'function buyUpgrade() {\n  if (cash < 50) return;\n  cash -= 50;\n  tipBonus += 5;\n  updateHUD();\n}',
      checks: ['cash < 50', 'cash -= 50', 'tipbonus += 5'],
      height: 160,
      fills: {
        text: 'The upgrade costs $___ and adds $___ to every tip.',
        answers: ['50', '5']
      },
      quiz: {
        question: 'In the Roblox buy pad, what does return do inside Touched?',
        options: ['Restarts the whole script', 'Exits the function early so nothing else runs', 'Prints a message to the output'],
        correct: 1
      }
    },
    {
      num: 6,
      title: 'Sparkle Polish',
      goal: 'Spawn sparkle particles when a smoothie is blended.',
      checkpoint: 'Blend a smoothie and sparkle particles should burst around it.',
      engine: {
        name: 'Roblox Studio',
        file: 'roblox-smoothie-shop-workshop.html',
        intro: 'Open the full workshop beside this canvas and follow Step 7.',
        do: [
          'Open the full workshop Step 7.',
          'Test the whole loop with two players.',
          'Add a sign or a new recipe to make it yours.',
          'Publish when it works.'
        ],
        check: 'Spawn sparkle particles when a smoothie is blended.'
      },
      points: [
        'Sparkles burst from the blender on blend',
        'Particles fade over time',
        'In Roblox a ParticleEmitter does the same job'
      ],
      challenge: 'Write spawnSparkles() to create a burst of particles:',
      starter: '// Spawn a burst of sparkles at a position\nfunction spawnSparkles(x, y, color) {\n  for (var i = 0; i < ???; i++) {\n    sparkles.push({\n      x: x, y: y,\n      vx: (Math.random() - 0.5) * 4,\n      vy: (Math.random() - 0.5) * 4 - 1,\n      life: 20 + Math.random() * 15,\n      maxLife: ???,\n      size: 2 + Math.random() * 3,\n      color: color\n    });\n  }\n}',
      solution: 'function spawnSparkles(x, y, color) {\n  for (var i = 0; i < 8; i++) {\n    sparkles.push({\n      x: x, y: y,\n      vx: (Math.random() - 0.5) * 4,\n      vy: (Math.random() - 0.5) * 4 - 1,\n      life: 20 + Math.random() * 15,\n      maxLife: 35,\n      size: 2 + Math.random() * 3,\n      color: color\n    });\n  }\n}',
      checks: ['sparkles.push', 'maxlife: 35', 'i < 8'],
      height: 300,
      fills: {
        text: 'Particles fade by lowering their ___ over time. In Roblox the same effect uses a ___ on a part.',
        answers: ['opacity', 'ParticleEmitter']
      },
      quiz: {
        question: 'Which of these did you NOT build in this workshop?',
        options: ['A racing system with checkpoints', 'A blender that makes smoothies', 'A cash leaderboard'],
        correct: 0
      }
    },
    {
      num: 7,
      title: 'Pick a Career Shop',
      goal: 'Add a shop selector so the player can switch between two shops.',
      checkpoint: 'Two shop buttons switch the active shop and the HUD shows it.',
      engine: {
        name: 'Roblox Studio',
        file: 'roblox-smoothie-shop-workshop.html',
        intro: 'Open the full workshop beside this canvas and follow Step 13.',
        do: [
          'Open the full workshop Step 13.',
          'Add the Config.SHOPS list and the SelectShop remote.',
          'Make the server switch the shared shop and send the new state.',
          'Press Play and switch shops during Get ready.'
        ],
        check: 'Pick a shop from the selector and the HUD shows it.'
      },
      points: [
        'SHOPS is a small list of shop objects',
        'selectShop finds the matching shop by id',
        'The HUD shows the active shop and your career stars'
      ],
      challenge: 'Write selectShop() so it finds the matching shop by id:',
      starter: '// Pick a career shop by id\nfunction selectShop(id){\n  for (var i = 0; i < SHOPS.length; i++){\n    if (SHOPS[i].id === id){ activeShop = ???; updateHUD(); }\n  }\n}',
      solution: 'function selectShop(id){\n  for (var i = 0; i < SHOPS.length; i++){\n    if (SHOPS[i].id === id){ activeShop = SHOPS[i]; updateHUD(); }\n  }\n}',
      checks: ['function selectshop', 'shops[i].id', 'activeshop', 'updatehud'],
      height: 180,
      fills: {
        text: 'Each shop has an ___ we match, and the HUD shows the active shop and your career ___.',
        answers: ['id', 'stars']
      },
      quiz: {
        question: 'What should switching a shop keep the same?',
        options: ['The rest of the loop and the player progress', 'The whole server', 'Only the colour'],
        correct: 0
      }
    }
  ]
};

/* ===================================================
   School/Home shell: phase tabs, design form, take-home card
   =================================================== */
(function () {
  var DESIGN_KEY = 'cw_design_roblox_smoothie_shop';

  var tabs = document.querySelectorAll('.cw-phase-tab');
  var panels = document.querySelectorAll('.cw-phase-panel');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
      panels.forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      var panel = document.getElementById('phase-' + tab.dataset.phase);
      if (panel) panel.classList.add('active');
    });
  });

  document.querySelectorAll('.cw-swatch').forEach(function (s) {
    s.addEventListener('click', function () {
      var qid = s.dataset.qid;
      document.querySelectorAll('.cw-swatch[data-qid="' + qid + '"]').forEach(function (x) {
        x.classList.remove('selected');
        x.setAttribute('aria-pressed', 'false');
      });
      s.classList.add('selected');
      s.setAttribute('aria-pressed', 'true');
    });
  });

  document.querySelectorAll('.cw-speed-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.cw-speed-btn').forEach(function (x) { x.classList.remove('selected'); });
      b.classList.add('selected');
    });
  });

  var startBtn = document.getElementById('designStartBtn');
  if (startBtn) startBtn.addEventListener('click', function () {
    var design = {};
    design['designColour'] = (document.querySelector('.cw-swatch[data-qid="designColour"].selected') || {}).dataset && document.querySelector('.cw-swatch[data-qid="designColour"].selected').dataset.colour || '';
    design['designName'] = (document.getElementById('designName') || {}).value || '';
    design['designSpeed'] = (document.querySelector('.cw-speed-btn.selected') || {}).dataset && document.querySelector('.cw-speed-btn.selected').dataset.speed || 'normal';
    design.date = new Date().toLocaleDateString();
    try { localStorage.setItem(DESIGN_KEY, JSON.stringify(design)); } catch (e) {}
    var form = document.getElementById('designForm');
    var build = document.getElementById('buildCanvas');
    if (form) form.style.display = 'none';
    if (build) build.style.display = '';
  });

  try {
    var d = JSON.parse(localStorage.getItem(DESIGN_KEY) || 'null');
    if (d) {
      if (d['designColour']) {
        document.querySelectorAll('.cw-swatch[data-qid="designColour"]').forEach(function (s) {
          var on = s.dataset.colour === d['designColour'];
          s.classList.toggle('selected', on);
          s.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }
      if (d['designName']) { var el = document.getElementById('designName'); if (el) el.value = d['designName']; }
      if (d['designSpeed']) { document.querySelectorAll('.cw-speed-btn').forEach(function (b) { b.classList.toggle('selected', b.dataset.speed === d['designSpeed']); }); }
    }
  } catch (e) {}

  function showTakeHome() {
    var card = document.getElementById('takeHomeCard');
    if (!card || card.style.display === 'block') return;
    try {
      var d = JSON.parse(localStorage.getItem(DESIGN_KEY) || '{}') || {};
      var c = document.getElementById('th-designColour'); if (c) c.textContent = d['designColour'] || '';
      var n = document.getElementById('th-designName'); if (n) n.textContent = d['designName'] || '';
      var sp = document.getElementById('th-designSpeed'); if (sp) sp.textContent = d['designSpeed'] || '';
      var dt = document.getElementById('th-date'); if (dt) dt.textContent = d.date || new Date().toLocaleDateString();
    } catch (e) {}
    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    try { localStorage.setItem(DESIGN_KEY + '_done', '1'); } catch (e) {}
    var homeTab = document.getElementById('tab-home');
    if (homeTab) homeTab.style.fontWeight = '800';
  }

  var observer = new MutationObserver(function (mutations) {
    mutations.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType === 1 && n.classList && n.classList.contains('cw-remix')) showTakeHome();
      });
    });
  });
  var cp = document.getElementById('canvasPanel');
  if (cp) observer.observe(cp, { childList: true });

  var dl = document.getElementById('thDownloadBtn');
  if (dl) dl.addEventListener('click', function () {
    try {
      var d = JSON.parse(localStorage.getItem(DESIGN_KEY) || '{}') || {};
      var txt = [
        'Your Shop Plan',
        'Made at school on ' + (d.date || new Date().toLocaleDateString()),
        '',
        '  Colour: ' + (d['designColour'] || ''),
        '  Shop name: ' + (d['designName'] || ''),
        '  Difficulty: ' + (d['designSpeed'] || 'normal'),
        '',
        'Next step at home:',
        '1. Download Roblox Studio (free): https://www.roblox.com/create',
        '2. Open the full workshop: https://jvdesignstudio.co.uk/workshops/roblox-smoothie-shop-workshop.html',
        '3. Use your design decisions above when the workshop asks for names, colours and settings.'
      ].join('\n');
      var a = document.createElement('a');
      a.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(txt);
      a.download = 'shop-plan.txt';
      a.click();
    } catch (e) {}
  });

  var pr = document.getElementById('thPrintBtn');
  if (pr) pr.addEventListener('click', function () { window.print(); });
})();

