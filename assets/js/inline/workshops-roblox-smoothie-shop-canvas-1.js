'use strict';

/* ===================================================
   IFRAME BUILDING BLOCKS (Roblox Smoothie Shop simulation)
   A shift-based shop: customers queue, you add fruit,
   the blend decides the smoothie, and upgrades/achievements
   keep the loop going.
   =================================================== */

var CSS_SMOOTHIE = `<style>
body{display:flex;flex-direction:column;align-items:center;background:#1a0b2e;padding:8px;margin:0;font-family:system-ui,sans-serif;color:#ffe6f2;gap:6px;overflow:hidden}
canvas{background:#12061c;border:2px solid #4a1a3a;border-radius:10px;touch-action:none;max-width:100%}
.row{display:flex;gap:8px;align-items:center;font-size:.8rem;flex-wrap:wrap;justify-content:center}
.btn{background:#3a1a4a;border:1px solid #6b2a6b;color:#ffe6f2;padding:5px 10px;border-radius:6px;cursor:pointer;font-size:.75rem;transition:background .2s}
.btn:hover{background:#4a2a5a}
b{color:#f472b6}
details{font-size:.72rem;max-width:520px;text-align:left;color:#ffd9ec;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:6px;padding:4px 8px}
summary{cursor:pointer;font-weight:700;color:#f472b6}
#recipeList div,#achievementList div{padding:1px 0;border-bottom:1px solid rgba(255,255,255,.08)}
</style>`;

var CANVAS_SMOOTHIE = `<div class="row"><span>Cash: <b id="cash">$0</b></span><span>Served: <b id="served">0</b></span><span>Tip: <b id="tip">+$0</b></span><span>Shift: <b id="shift">2:00</b></span><span>Queue: <b id="queue">3</b></span></div>
<canvas id="game" width="600" height="400"></canvas>
<div class="row" id="ingredients"></div>
<div class="row"><button class="btn" id="orderBtn">Take Order</button><button class="btn" id="blendBtn">Blend Smoothie</button><button class="btn" id="upgradeBtn">Tip +$5 ($50)</button><button class="btn" id="luckyBtn">Lucky x2 ($150)</button></div>
<div class="row"><span>Job: <select id="jobSelect"><option>Cashier</option><option>Blender</option><option>Fruit Fetcher</option><option>Cleaner</option></select></span><button class="btn" id="restockBtn">Restock Fruit</button><button class="btn" id="cleanBtn">Clean Spill</button></div>
<details id="recipeBook"><summary>Recipe book</summary><div id="recipeList"></div></details>
<details id="achievementBook"><summary>Achievements</summary><div id="achievementList"></div></details>`;

var BASE = `
var canvas=document.getElementById("game"),ctx=canvas.getContext("2d");
var W=600,H=400;
var cash=0,tipBonus=0,served=0;
var mix=[];
var currentOrder=null;
var sparkles=[];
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
function drawBase(){
  CWArt.bg(ctx,W,H,"#2a1040","#12061c");
  ctx.fillStyle="rgba(255,255,255,.05)";ctx.fillRect(0,H-90,W,90);
}
function drawOrderBubble(){
  if(!currentOrder)return;
  var text=(typeof orderText==="function")?orderText(currentOrder):currentOrder.name;
  ctx.save();ctx.fillStyle="rgba(255,255,255,.95)";CWArt.roundRect(ctx,W/2-170,26,340,66,14);ctx.fill();ctx.restore();
  ctx.fillStyle="#3b0764";ctx.font="bold 16px system-ui";ctx.textAlign="center";
  ctx.fillText(text,W/2,66,320);
}
function drawMix(){
  ctx.fillStyle="rgba(255,255,255,.85)";ctx.font="bold 13px system-ui";ctx.textAlign="center";
  var text=mix.length?("Blender: "+mix.join(" + ")):"Blender: empty";
  ctx.fillText(text,W/2,H-18,W-40);
}
function drawCashHUD(){
  ctx.fillStyle="rgba(244,114,182,.95)";ctx.font="bold 18px system-ui";ctx.textAlign="left";
  ctx.fillText("$"+cash,14,26);
  ctx.fillStyle="rgba(255,255,255,.5)";ctx.font="11px system-ui";
  ctx.fillText("Served: "+served+"  Tip +$"+tipBonus+"  Combo x"+combo+(lucky?"  Lucky":""),14,44);
  if(Date.now()<milestoneUntil){ctx.fillStyle="rgba(255,209,102,.95)";ctx.font="bold 15px system-ui";ctx.textAlign="center";ctx.fillText(milestoneMsg,W/2,H-42);}
  if(Date.now()<shiftUntil){ctx.fillStyle="rgba(255,209,102,.95)";ctx.font="bold 16px system-ui";ctx.textAlign="center";ctx.fillText(shiftMsg,W/2,H/2);}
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
    b.className="btn";
    b.textContent=name;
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
setInterval(function(){if(running&&queue<MAX_QUEUE){queue++;updateHUD();}},6000);
setInterval(function(){
  if(!running)return;
  shiftTime--;
  if(shiftTime<=0){
    running=false;
    shiftMsg="Shift over! Served "+shiftServed+"  Earned $"+shiftCash;
    shiftUntil=Date.now()+6000;
    setTimeout(function(){
      shiftTime=SHIFT_TIME;shiftServed=0;shiftCash=0;queue=3;running=true;currentOrder=null;mix=[];combo=0;updateHUD();
    },6000);
  }
  updateHUD();
},1000);
`;

var DEFAULT_SHOP = `
function drawShop(){
  ctx.save();ctx.fillStyle="#ec4899";CWArt.roundRect(ctx,120,H-165,360,85,14);ctx.fill();ctx.restore();
  ctx.save();ctx.fillStyle="rgba(255,255,255,.14)";CWArt.roundRect(ctx,120,H-165,360,12,6);ctx.fill();ctx.restore();
  ctx.font="54px serif";ctx.textAlign="center";ctx.fillText("🧑",W/2,H-170);
  ctx.font="bold 12px system-ui";ctx.fillStyle="rgba(255,255,255,.75)";ctx.fillText("SMOOTHIE COUNTER",W/2,H-98);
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

var AFTER = `
updateHUD();
function loop(){
  ctx.clearRect(0,0,W,H);
  drawBase();
  if(typeof drawShop==="function")drawShop();
  drawOrderBubble();
  drawMix();
  drawCashHUD();
  drawSparkles();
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
    'Buy the tip pad and the LuckyPad to earn more'
  ],

  templates: {
    1: function (u) { return makeStep(BASE, u); },
    2: function (u) { return makeStep(BASE + DEFAULT_SHOP, u); },
    3: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER, u); },
    4: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER + DEFAULT_ADD, u); },
    5: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER + DEFAULT_ADD + DEFAULT_BLEND, u); },
    6: function (u) { return makeStep(BASE + DEFAULT_SHOP + DEFAULT_ORDER + DEFAULT_ADD + DEFAULT_BLEND + DEFAULT_UPGRADE, u); }
  },

  steps: [
    {
      num: 1,
      title: 'Draw the Shop',
      goal: 'Draw the pink counter and a customer.',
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
      starter: '// Draw the shop counter and the customer\nfunction drawShop() {\n  ctx.fillStyle = "???";\n  CWArt.roundRect(ctx, 120, H - 165, 360, 85, 14);\n  ctx.fill();\n  ctx.font = "54px serif";\n  ctx.textAlign = "center";\n  ctx.fillText("???", W / 2, H - 170);\n}',
      solution: 'function drawShop() {\n  ctx.fillStyle = "#ec4899";\n  CWArt.roundRect(ctx, 120, H - 165, 360, 85, 14);\n  ctx.fill();\n  ctx.font = "54px serif";\n  ctx.textAlign = "center";\n  ctx.fillText("🧑", W / 2, H - 170);\n}',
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
