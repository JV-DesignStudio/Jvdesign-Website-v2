const gameSystem = new GameSystem('dough-dash','Dough Dash','squirt');
const audioEffects = new AudioEffects(0.55); if(localStorage.getItem('soundEnabled')==='false') audioEffects.setMasterVolume(0);
const canvas=document.getElementById('gameCanvas'), ctx=canvas.getContext('2d');
if(window.JVDS_DPR){const _r=canvas.getBoundingClientRect();window.JVDS_DPR(canvas,ctx,960,620,_r.width,_r.height);addEventListener('resize',function(){const _r2=canvas.getBoundingClientRect();window.JVDS_DPR(canvas,ctx,960,620,_r2.width,_r2.height)});}
const W=960,H=620, keys={}, modes=[{id:'easy',label:'Little Roll',speed:220,target:4},{id:'rush',label:'Bakery Rush',speed:265,target:5},{id:'chef',label:'Head Chef',speed:310,target:6}];
const ingredients=[{id:'flour',emoji:'🌾',color:'#f7d78a'},{id:'sugar',emoji:'🍬',color:'#ff8ed1'},{id:'berry',emoji:'🍓',color:'#ff4966'},{id:'choc',emoji:'🍫',color:'#8b4a2f'},{id:'cream',emoji:'🍦',color:'#fff4d9'}];
const recipes=[{name:'Jam Twist',need:{flour:2,berry:2,sugar:1}},{name:'Choco Bun',need:{flour:2,choc:2,cream:1}},{name:'Party Doughnut',need:{flour:2,sugar:2,cream:1}},{name:'Berry Crown',need:{berry:3,cream:1,sugar:1}},{name:'Cookie Roll',need:{flour:2,choc:1,sugar:2}}];
let modeId='rush', running=false, paused=false, last=0, score=0, hearts=3, combo=1, orders=0, best=gameSystem.state.highScore||(window.GameSystem?window.GameSystem.getBestScore('dough-dash'):0), player, items=[], hazards=[], oven, recipe, got={}, heat=100, particles=[], startX=0,startY=0;
const $=id=>document.getElementById(id); function mode(){return modes.find(m=>m.id===modeId)||modes[1]} function rand(a,b){return a+Math.random()*(b-a)} function pick(a){return a[Math.floor(Math.random()*a.length)]}
const storyRun = window.__storyRun || (window.__storyRun = new StoryRun({
  id:'dough-dash', gameSystem:gameSystem,
  title:"Ember's Bakery Rush", character:'Ember',
  open:"Ember's dough is rolling and the kitchen is on fire with orders.",
  objective:'Deliver the batch of orders before the heat runs out.',
  beats:[{at:0,text:'First order lands on the pass.'},{at:0.45,text:'The rush doubles up and the heat climbs.'},{at:0.82,text:'Last call, the ovens are glowing.'}],
  cap:300,
  result:{
    success:'The last oven opens, the orders are served and Ember high-fives you.',
    partial:'Most orders land, one burns, and the shift still ends on its feet.',
    fail:'The kitchen wins this round, but the dough is still warm for tomorrow.'
  },
  onFinish:function(){ running=false; if(score>best){best=score;if(window.GameSystem&&window.GameSystem.saveScore)window.GameSystem.saveScore('dough-dash',best)} },
  onRestart:function(){ startGame(); }
}));
var savedVol=parseFloat(localStorage.getItem('jvds_volume'));if(isNaN(savedVol))savedVol=55;audioEffects.setMasterVolume(savedVol/100);
function applyVol(v){savedVol=v;localStorage.setItem('jvds_volume',v);audioEffects.setMasterVolume(v/100);$('volSlider').value=v;$('volVal').textContent=v+'%';$('soundBtn').textContent=v>0?'🔊':'🔇'}
function toggleSound(){applyVol(savedVol>0?0:55)}
function showPauseMenu(){if(!running)return;paused=true;$('pauseBtn').textContent='▶';var m=$('pauseMenu');if(m){m.setAttribute('aria-hidden','false');$('volSlider').value=savedVol;$('volVal').textContent=savedVol+'%';var rb=$('resumeBtn');if(rb)rb.focus()}}
function hidePauseMenu(){paused=false;$('pauseBtn').textContent='⏸';var m=$('pauseMenu');if(m)m.setAttribute('aria-hidden','true');last=performance.now();requestAnimationFrame(loop)}
function togglePause(){if(paused)hidePauseMenu();else showPauseMenu()}
function newRecipe(){recipe=recipes[orders%recipes.length];got={}; Object.keys(recipe.need).forEach(k=>got[k]=0); heat=100; renderRecipe(); toast(recipe.name+' order!')}
function spawn(){items=[];hazards=[];oven={x:W-92,y:H/2-58,w:72,h:116,pulse:0}; for(let i=0;i<18;i++){const ing=pick(ingredients);items.push({type:'ing',id:ing.id,x:rand(90,W-170),y:rand(90,H-90),r:22,bob:rand(0,6)});} for(let i=0;i<8+(modeId==='chef'?3:0);i++)hazards.push({x:rand(130,W-230),y:rand(80,H-80),r:24,vx:rand(-80,80),vy:rand(-70,70),kind:i%2?'spill':'mixer'});}
function startGame(){gameSystem.beginRun(); running=true; score=0; hearts=3; combo=1; orders=0; player={x:72,y:H/2,r:24,vx:0,vy:0,inv:0,trail:[]}; newRecipe(); spawn(); last=performance.now(); $('startModal').classList.remove('show');$('endModal').classList.remove('show'); updateHud(); if(!storyRun.running)storyRun.begin(); requestAnimationFrame(loop)}
function updateHud(){$('scoreHud').textContent=score;$('ordersHud').textContent=orders+'/'+mode().target;$('heartsHud').textContent='❤️'.repeat(Math.max(0,hearts));$('comboHud').textContent='x'+combo.toFixed(combo%1?1:0);storyRun.setScore(score)}
function renderRecipe(){$('recipeName').textContent=recipe.name;$('recipeList').innerHTML=Object.entries(recipe.need).map(([id,n])=>{const ing=ingredients.find(i=>i.id===id);return '<span class="need '+((got[id]||0)>=n?'done':'')+'"><i>'+ing.emoji+'</i><b>'+Math.min(got[id]||0,n)+'/'+n+'</b></span>'}).join('')}
function complete(){return Object.entries(recipe.need).every(([id,n])=>(got[id]||0)>=n)}
function loop(t){if(!running||paused)return; const dt=Math.min(.033,(t-last)/1000); last=t; update(dt); draw(t/1000); requestAnimationFrame(loop)}
function update(dt){let ax=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0), ay=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0); if(ax||ay){const l=Math.hypot(ax,ay);ax/=l;ay/=l} player.x=Math.max(28,Math.min(W-28,player.x+ax*mode().speed*dt)); player.y=Math.max(28,Math.min(H-28,player.y+ay*mode().speed*dt)); player.inv=Math.max(0,player.inv-dt); player.trail.unshift({x:player.x,y:player.y}); if(player.trail.length>12)player.trail.pop(); heat=Math.max(0,heat-(complete()?3.5:2.2)*dt); if(heat<=0)hurt('Cold dough!'); hazards.forEach(h=>{h.x+=h.vx*dt;h.y+=h.vy*dt;if(h.x<80||h.x>W-150)h.vx*=-1;if(h.y<55||h.y>H-55)h.vy*=-1;if(dist(player,h)<player.r+h.r&&player.inv<=0)hurt(h.kind==='spill'?'Slip!':'Mixer hit!')}); for(let i=items.length-1;i>=0;i--){const it=items[i];it.bob+=dt*5;if(dist(player,it)<player.r+it.r){collect(it);items.splice(i,1)}} if(items.length<14){const ing=pick(ingredients);items.push({type:'ing',id:ing.id,x:rand(90,W-170),y:rand(90,H-90),r:22,bob:0})} oven.pulse+=dt; if(complete()&&player.x>oven.x&&player.x<oven.x+oven.w&&player.y>oven.y&&player.y<oven.y+oven.h)deliver(); particles=particles.filter(p=>(p.life-=dt)>0); particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt}); $('heatBar').style.width=heat+'%'}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function collect(it){const need=recipe.need[it.id]; if(need){got[it.id]=(got[it.id]||0)+1;score+=Math.round(90*combo);combo=Math.min(5,combo+.15);audioEffects.playTap(700);toast('+'+ingredients.find(i=>i.id===it.id).emoji);renderRecipe()} else {score+=20; combo=Math.max(1,combo-.1)} burst(it.x,it.y,ingredients.find(i=>i.id===it.id).color); updateHud()}
function deliver(){orders++; const bonus=Math.round(600*combo+heat*8);score+=bonus;combo=Math.min(6,combo+.7);audioEffects.playSuccess(850);ParticleSystem.confetti(innerWidth/2,innerHeight/3,14);toast('Oven combo +'+bonus,true); if(orders>=mode().target){endGame(true);return} newRecipe(); spawn(); player.x=72;player.y=H/2; updateHud()}
function hurt(msg){hearts--;combo=1;player.inv=1.2;heat=Math.max(35,heat-12);audioEffects.playError();toast(msg); if(hearts<=0)endGame(false); updateHud()}
function burst(x,y,color){for(let i=0;i<10;i++)particles.push({x,y,vx:rand(-140,140),vy:rand(-140,140),life:rand(.25,.6),color})}
function toast(txt,big){const el=$('toast');el.textContent=txt;el.classList.toggle('big',!!big);el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),900)}
function drawKitchen(t){
  const bg=ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#4a2c1c');bg.addColorStop(.5,'#321d13');bg.addColorStop(1,'#22120c');
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  // tiled backsplash
  ctx.fillStyle='#5a3520';ctx.fillRect(0,0,W,54);
  for(let x=0;x<W;x+=56){ctx.fillStyle=(x/56)%2?'#6b4027':'#74482c';ctx.fillRect(x+2,2,52,50);ctx.strokeStyle='rgba(255,220,180,.09)';ctx.lineWidth=1;ctx.strokeRect(x+2,2,52,50);}
  ctx.fillStyle='#3f2417';ctx.fillRect(0,54,W,8);ctx.fillRect(0,H-34,W,34);const floor=ctx.createRadialGradient(W*.5,H*.95,20,W*.5,H*.95,W*.7);floor.addColorStop(0,'rgba(255,170,100,.12)');floor.addColorStop(1,'rgba(255,170,100,0)');ctx.fillStyle=floor;ctx.fillRect(0,H*.55,W,H*.45);
  // warm hanging lamps
  for(const lx of [W*0.16,W*0.84]){
    const g=ctx.createRadialGradient(lx,-20,0,lx,240,320);
    g.addColorStop(0,'rgba(255,200,120,.32)');g.addColorStop(1,'rgba(255,200,120,0)');
    ctx.fillStyle=g;ctx.fillRect(lx-320,0,640,340);
  }
  // faint counter grid
  ctx.strokeStyle='rgba(255,220,180,.07)';ctx.lineWidth=2;
  for(let x=0;x<W;x+=80){ctx.beginPath();ctx.moveTo(x,62);ctx.lineTo(x,H-34);ctx.stroke();}
  for(let y=86;y<H-34;y+=70){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  // flour dust
  ctx.fillStyle='rgba(255,240,210,.55)';
  for(let i=0;i<28;i++){
    const x=(i*173+Math.sin(t*.6+i)*30)%W,y=72+((i*97+t*20)%(H-120));
    ctx.globalAlpha=.05+Math.sin(t+i)*.035;
    ctx.beginPath();ctx.arc(x,y,1.1+Math.sin(i)*.8,0,7);ctx.fill();
  }
  ctx.globalAlpha=1;
}
function draw(t){ctx.clearRect(0,0,W,H);drawKitchen(t);drawOven(t);drawSteam(t);items.forEach(drawItem);hazards.forEach(drawHazard);drawPlayer();particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life*2);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,5,0,7);ctx.fill();ctx.globalAlpha=1});const v=ctx.createRadialGradient(W/2,H/2,H*.32,W/2,H/2,H*.85);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.3)');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);}
function drawSteam(t){if(!oven)return;ctx.save();for(let i=0;i<3;i++){const ph=(t*.5+i*.33)%1,y=oven.y+6-ph*80,x=oven.x+oven.w/2+Math.sin(t*2+i*2)*10;ctx.globalAlpha=(1-ph)*.2;ctx.strokeStyle='#ffe6c0';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+12,y-14,x-12,y-26,x+4,y-40);ctx.stroke();}ctx.restore();}
function drawOven(t){
  if(!oven)return;
  const done=complete();
  ctx.save();
  if(done){
    const g=ctx.createRadialGradient(oven.x+oven.w/2,oven.y+oven.h/2,10,oven.x+oven.w/2,oven.y+oven.h/2,150);
    g.addColorStop(0,'rgba(255,180,90,.45)');g.addColorStop(1,'rgba(255,180,90,0)');
    ctx.fillStyle=g;ctx.fillRect(oven.x-90,oven.y-90,oven.w+180,oven.h+180);
  }
  const body=ctx.createLinearGradient(oven.x,oven.y,oven.x+oven.w,oven.y+oven.h);
  body.addColorStop(0,done?'#b05a2b':'#3d2419');body.addColorStop(1,done?'#7a3418':'#24140e');
  ctx.fillStyle=body;roundRect(oven.x,oven.y,oven.w,oven.h,18);ctx.fill();
  ctx.strokeStyle=done?'rgba(255,207,122,.85)':'rgba(255,220,180,.16)';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#0d0705';roundRect(oven.x+12,oven.y+18,oven.w-24,oven.h-44,12);ctx.fill();
  const wg=ctx.createLinearGradient(0,oven.y+18,0,oven.y+oven.h-26);
  wg.addColorStop(0,done?'#ffd27a':'#24140e');wg.addColorStop(1,done?'#e2604f':'#120a07');
  ctx.fillStyle=wg;roundRect(oven.x+16,oven.y+22,oven.w-32,oven.h-52,10);ctx.fill();
  if(done){ctx.globalAlpha=.5+Math.sin(t*3)*.2;ctx.fillStyle='#ffe6b0';roundRect(oven.x+22,oven.y+30,oven.w-44,oven.h-68,8);ctx.fill();ctx.globalAlpha=1;}
  ctx.fillStyle=done?'#ffe6b0':'#8a5a3a';ctx.fillRect(oven.x+18,oven.y+oven.h-26,oven.w-36,6);
  ctx.fillStyle=done?'#2a1604':'#c9a98f';ctx.font='800 12px Inter,system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
  ctx.fillText(done?'DELIVER':'OVEN',oven.x+oven.w/2,oven.y+oven.h-8);
  ctx.restore();
}
function drawIngredientIcon(id,x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  if(id==='flour'){
    ctx.fillStyle='#f2dfb8';ctx.beginPath();ctx.moveTo(-13,-9);ctx.lineTo(13,-9);ctx.lineTo(15,15);ctx.lineTo(-15,15);ctx.closePath();ctx.fill();
    ctx.fillStyle='#e2c48c';ctx.fillRect(-13,-16,26,8);
    ctx.strokeStyle='#b98a4e';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-7,-1);ctx.lineTo(7,-1);ctx.moveTo(-7,4);ctx.lineTo(7,4);ctx.stroke();
    ctx.strokeStyle='#c99a4a';ctx.beginPath();ctx.moveTo(0,13);ctx.lineTo(0,-2);ctx.stroke();
    ctx.fillStyle='#d9b56a';for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(-4+i*4,-3,2,4,-.4,0,7);ctx.fill();}
  }else if(id==='sugar'){
    ctx.fillStyle='#fff7ea';ctx.beginPath();ctx.roundRect(-12,-9,24,20,4);ctx.fill();
    ctx.fillStyle='#e8d3b8';ctx.beginPath();ctx.moveTo(-12,-9);ctx.lineTo(-4,-15);ctx.lineTo(20,-5);ctx.lineTo(12,-9);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#e0cbb0';ctx.lineWidth=1.5;ctx.strokeRect(-12,-5,24,9);
    ctx.fillStyle='#fff';for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(6+i*3,-11-i*2,1.2,0,7);ctx.fill();}
  }else if(id==='berry'){
    ctx.fillStyle='#e2604f';ctx.beginPath();ctx.arc(-4,2,8,0,7);ctx.arc(5,0,8,0,7);ctx.arc(0,-7,8,0,7);ctx.fill();
    ctx.fillStyle='#ffb3a8';ctx.beginPath();ctx.arc(-6,-4,2.5,0,7);ctx.fill();
    ctx.fillStyle='#5bbd6a';ctx.beginPath();ctx.ellipse(4,-11,6,3,-.5,0,7);ctx.fill();
  }else if(id==='choc'){
    ctx.fillStyle='#7a3f26';ctx.beginPath();ctx.roundRect(-13,-9,26,18,3);ctx.fill();
    ctx.strokeStyle='#4e2516';ctx.lineWidth=1.5;for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(i*7-2,-9);ctx.lineTo(i*7-2,9);ctx.stroke();}
    ctx.fillStyle='#a05a36';ctx.fillRect(-13,-9,26,3);
  }else{
    ctx.fillStyle='#fff3df';ctx.beginPath();ctx.arc(0,4,10,0,7);ctx.fill();
    ctx.beginPath();ctx.arc(-5,-4,7,0,7);ctx.arc(5,-4,7,0,7);ctx.fill();
    ctx.strokeStyle='#e8c9a0';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,4,6,.4,2.7);ctx.stroke();
  }
  ctx.restore();
}
function drawItem(it){
  const ing=ingredients.find(i=>i.id===it.id);
  ctx.save();ctx.translate(it.x,it.y+Math.sin(it.bob)*4);
  const glow=ctx.createRadialGradient(0,0,4,0,0,it.r*1.7);
  glow.addColorStop(0,ing.color+'66');glow.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,it.r*1.7,0,7);ctx.fill();
  ctx.fillStyle='rgba(20,11,8,.82)';ctx.beginPath();ctx.arc(0,0,it.r,0,7);ctx.fill();
  ctx.strokeStyle=ing.color;ctx.lineWidth=3;ctx.stroke();
  drawIngredientIcon(it.id,0,1,.92);
  ctx.restore();
}
function drawHazard(h){
  ctx.save();ctx.translate(h.x,h.y);
  if(h.kind==='spill'){
    ctx.fillStyle='rgba(80,200,255,.75)';ctx.beginPath();ctx.ellipse(0,0,h.r,h.r*.58,0,0,7);ctx.fill();
    ctx.fillStyle='rgba(190,240,255,.55)';ctx.beginPath();ctx.ellipse(-h.r*.28,-h.r*.16,h.r*.34,h.r*.16,-.3,0,7);ctx.fill();
    ctx.fillStyle='rgba(80,200,255,.55)';for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(h.r*(.7+i*.25),h.r*.3,4-i,0,7);ctx.fill();}
  }else{
    ctx.rotate(performance.now()/140);
    ctx.fillStyle='#6b6b76';ctx.beginPath();ctx.arc(0,0,h.r*.72,0,7);ctx.fill();
    ctx.fillStyle='#c9c9d4';
    for(let i=0;i<6;i++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(h.r*.62,-6);ctx.lineTo(h.r*1.12,0);ctx.lineTo(h.r*.62,6);ctx.closePath();ctx.fill();}
    ctx.fillStyle='#4a4a54';ctx.beginPath();ctx.arc(0,0,h.r*.3,0,7);ctx.fill();
  }
  ctx.restore();
}
function drawPlayer(){
  if(!player)return;
  player.trail.forEach((p,i)=>{ctx.globalAlpha=(12-i)/48;ctx.fillStyle='#f1c27d';ctx.beginPath();ctx.arc(p.x,p.y,player.r*(1-i/18),0,7);ctx.fill()});
  ctx.globalAlpha=1;
  ctx.save();ctx.translate(player.x,player.y);
  if(player.inv>0&&Math.floor(player.inv*12)%2)ctx.globalAlpha=.45;
  const wob=1+Math.sin(performance.now()/180)*.04;
  const body=ctx.createRadialGradient(-6,-8,4,0,0,player.r*1.25);
  body.addColorStop(0,'#ffe6b8');body.addColorStop(1,'#e8b96f');
  ctx.fillStyle=body;ctx.beginPath();ctx.ellipse(0,0,player.r*wob,player.r/wob,0,0,7);ctx.fill();
  ctx.fillStyle='#fff8ea';ctx.beginPath();ctx.arc(-7,-player.r-3,7,0,7);ctx.arc(0,-player.r-8,9,0,7);ctx.arc(7,-player.r-3,7,0,7);ctx.fill();ctx.fillRect(-9,-player.r-1,18,7);ctx.fill();
  ctx.fillStyle='#4a2a16';ctx.beginPath();ctx.arc(-7,-3,2.5,0,7);ctx.arc(7,-3,2.5,0,7);ctx.fill();
  ctx.fillStyle='rgba(226,96,79,.35)';ctx.beginPath();ctx.arc(-12,3,3,0,7);ctx.arc(12,3,3,0,7);ctx.fill();
  ctx.strokeStyle='#4a2a16';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,2,6,0,Math.PI);ctx.stroke();
  ctx.restore();ctx.globalAlpha=1;
}
function roundRect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function endGame(won){running=false; if(score>best){best=score;if(window.GameSystem&&window.GameSystem.saveScore)window.GameSystem.saveScore('dough-dash',best)} if(won)gameSystem.unlockAchievement('ovenHero');$('endModal').classList.remove('show');storyRun.finish(won?'success':'fail',score)}
function renderModes(){$('modeRow').innerHTML=modes.map(m=>'<button class="'+(m.id===modeId?'sel':'')+'" data-mode="'+m.id+'" type="button">'+m.label+'</button>').join('');document.querySelectorAll('#modeRow button').forEach(b=>b.onclick=()=>{modeId=b.dataset.mode;renderModes()})}
document.addEventListener('keydown',e=>{if(e.code==='Escape'){e.preventDefault();if(running||paused)togglePause();return}keys[e.key]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault()});document.addEventListener('keyup',e=>keys[e.key]=false);canvas.addEventListener('pointerdown',e=>{startX=e.clientX;startY=e.clientY});canvas.addEventListener('pointermove',e=>{if(!startX)return;const dx=e.clientX-startX,dy=e.clientY-startY;keys.ArrowRight=dx>18;keys.ArrowLeft=dx<-18;keys.ArrowDown=dy>18;keys.ArrowUp=dy<-18});canvas.addEventListener('pointerup',()=>{startX=0;keys.ArrowRight=keys.ArrowLeft=keys.ArrowDown=keys.ArrowUp=false});document.querySelectorAll('.touch-pad button').forEach(b=>{const map={up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'};b.onpointerdown=()=>keys[map[b.dataset.dir]]=true;b.onpointerup=b.onpointerleave=()=>keys[map[b.dataset.dir]]=false});
$('soundBtn').onclick=toggleSound;$('pauseBtn').onclick=togglePause;$('playBtn').onclick=startGame;$('againBtn').onclick=startGame;
$('resumeBtn').onclick=hidePauseMenu;$('restartPause').onclick=function(){hidePauseMenu();startGame()};
$('volSlider').oninput=function(){applyVol(+this.value)};
addEventListener('blur',function(){if(running&&!paused)showPauseMenu()});
applyVol(savedVol);renderModes();newRecipe();updateHud();draw(0);
