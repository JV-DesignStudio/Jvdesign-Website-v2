#!/usr/bin/env node
// scripts/build-archetype-demos.js (A3850 Phase 1)
// Generates archetype demo HTML files in workshops/demos/ from game definitions.
// Each archetype is a generic playable demo that any engine's workshop can share.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DEMOS = path.join(ROOT, 'workshops', 'demos');
const shellCSS = fs.readFileSync(path.join(DEMOS, 'demo-shell.css'), 'utf8');
const shellJS = fs.readFileSync(path.join(DEMOS, 'demo-shell.js'), 'utf8');

function minCSS(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,])\s*/g, '$1').trim();
}

function buildDemo(def) {
  const padKeys = def.keys || [];
  const padHTML = padKeys.length ? `<div class="demo-pad">${padKeys.map(k =>
    `<button type="button" class="demo-key" data-key="${k.code}">${k.label}</button>`
  ).join('')}<p class="demo-pad-note">or use ${def.keyboardHint || 'your keyboard'}</p></div>` : '';

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Finished build: ${def.id}</title><style>${minCSS(shellCSS)}</style></head><body><main class="demo-shell"><header class="demo-top"><div><a class="demo-back" href="/workshops/${def.id}.html">&larr; Back to the workshop</a><p class="demo-kicker">Pip's finished build</p><h1>${def.title}</h1><p class="demo-tip">${def.tip}</p></div></header><div class="demo-stage"><div class="demo-loading"><div class="demo-loading-spinner"></div><p class="demo-loading-text">Loading your game…</p></div><div class="demo-hint"><span class="demo-hint-text">${def.hint}</span></div><button type="button" class="demo-fs-corner" aria-label="Fullscreen" title="Fullscreen"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg></button><div class="demo-score-pop"></div><div class="demo-new-best">⭐ NEW BEST!</div><canvas class="demo-confetti"></canvas><canvas id="game" width="${def.w || 600}" height="${def.h || 400}"></canvas></div>${padHTML}</main><script>${def.gameJS}</script><script>${shellJS}</script></body></html>`;
}

// ---- ARCHETYPE GAME DEFINITIONS ---- //

const archetypes = [];

// 1. PONG
archetypes.push({
  id: 'archetype-pong',
  title: 'Pong',
  tip: 'First to 7 wins! Try adding spin or a speed-up after each rally.',
  hint: 'W/S or Arrow keys to move your paddle!',
  keyboardHint: 'W/S or Arrow keys',
  keys: [
    { code: 'ArrowUp', label: '▲ Up' },
    { code: 'ArrowDown', label: '▼ Down' }
  ],
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var p1=165,p2=165,pH=70,pW=10,pS=5;var bx=295,by=195,bs=10,bvx=4,bvy=3;var s1=0,s2=0,state="play",flash=0;var up=false,dn=false;document.addEventListener("keydown",function(e){if(e.code==="KeyW"||e.code==="ArrowUp")up=true;if(e.code==="KeyS"||e.code==="ArrowDown")dn=true;if(e.code==="KeyR"&&state==="over"){s1=0;s2=0;flash=0;serve(1);state="play";}e.preventDefault();});document.addEventListener("keyup",function(e){if(e.code==="KeyW"||e.code==="ArrowUp")up=false;if(e.code==="KeyS"||e.code==="ArrowDown")dn=false;});function serve(d){bx=295;by=195;bvx=4*d;bvy=Math.random()<.5?3:-3;}function loop(){if(state==="play"){if(up)p1-=pS;if(dn)p1+=pS;p1=Math.max(0,Math.min(330,p1));bx+=bvx;by+=bvy;if(by<=0||by+bs>=400)bvy=-bvy;if(bx<=25&&bx+bs>=15&&by+bs>=p1&&by<=p1+pH&&bvx<0){bvx=-(bvx-1);bvy=((by+bs/2)-(p1+35))/5;}if(bx+bs>=575&&bx<=585&&by+bs>=p2&&by<=p2+pH&&bvx>0){bvx=-(bvx+1);bvy=((by+bs/2)-(p2+35))/5;}bvx=Math.max(-10,Math.min(10,bvx));var ac=p2+35,bc=by+bs/2;if(ac<bc-10)p2+=4;if(ac>bc+10)p2-=4;p2=Math.max(0,Math.min(330,p2));if(bx<-10){s2++;flash=12;serve(-1);}if(bx>610){s1++;flash=12;serve(1);}if(s1>=7||s2>=7)state="over";if(flash>0)flash--;}X.fillStyle="#0c0e18";X.fillRect(0,0,600,400);if(flash>0){X.fillStyle="rgba(255,255,255,"+(flash/12*.15)+")";X.fillRect(0,0,600,400);}X.fillStyle="#3c4260";for(var i=0;i<400;i+=20)X.fillRect(297,i,6,12);X.fillStyle="#fff";X.fillRect(15,p1,pW,pH);X.fillRect(575,p2,pW,pH);X.fillRect(bx,by,bs,bs);X.font="bold 48px monospace";X.textAlign="center";X.fillText(s1,220,60);X.fillText(s2,380,60);if(state==="over"){X.font="bold 36px monospace";X.fillText(s1>=7?"YOU WIN!":"CPU WINS!",300,200);X.font="18px monospace";X.fillText("Press R to play again",300,240);}requestAnimationFrame(loop);}requestAnimationFrame(loop);})();`
});

// 2. SNAKE
archetypes.push({
  id: 'archetype-snake',
  title: 'Snake',
  tip: 'Eat the apples and grow. How long can you get before you crash?',
  hint: 'Arrow keys to steer!',
  keyboardHint: 'Arrow keys',
  keys: [
    { code: 'ArrowUp', label: '▲' },
    { code: 'ArrowLeft', label: '◀' },
    { code: 'ArrowDown', label: '▼' },
    { code: 'ArrowRight', label: '▶' }
  ],
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var G=20,cols=30,rows=20;var snake=[{x:5,y:10}],dir={x:1,y:0},next=null;var food={x:15,y:10};var score=0,best=0,dead=false,tick=0,speed=8;function place(){do{food.x=Math.floor(Math.random()*cols);food.y=Math.floor(Math.random()*rows);}while(snake.some(function(s){return s.x===food.x&&s.y===food.y;}));}document.addEventListener("keydown",function(e){if(e.code==="ArrowUp"&&dir.y!==1)next={x:0,y:-1};if(e.code==="ArrowDown"&&dir.y!==-1)next={x:0,y:1};if(e.code==="ArrowLeft"&&dir.x!==1)next={x:-1,y:0};if(e.code==="ArrowRight"&&dir.x!==-1)next={x:1,y:0};if(e.code==="KeyR"&&dead){snake=[{x:5,y:10}];dir={x:1,y:0};next=null;score=0;dead=false;speed=8;place();}e.preventDefault();});function step(){if(dead)return;if(next){dir=next;next=null;}var h={x:snake[0].x+dir.x,y:snake[0].y+dir.y};if(h.x<0||h.x>=cols||h.y<0||h.y>=rows)return die();for(var i=0;i<snake.length;i++)if(snake[i].x===h.x&&snake[i].y===h.y)return die();snake.unshift(h);if(h.x===food.x&&h.y===food.y){score++;if(speed<14)speed+=0.3;place();}else snake.pop();}function die(){dead=true;if(score>best){best=score;if(window._demoNewBest)window._demoNewBest();}if(window._demoConfetti)window._demoConfetti();}function draw(){X.fillStyle="#0c0e18";X.fillRect(0,0,600,400);X.fillStyle="#1a1e2e";for(var r=0;r<rows;r++)for(var c=0;c<cols;c++)if((r+c)%2)X.fillRect(c*G,r*G,G,G);X.fillStyle="#ef4444";X.beginPath();X.arc(food.x*G+G/2,food.y*G+G/2,G/2-2,0,Math.PI*2);X.fill();for(var i=0;i<snake.length;i++){X.fillStyle=i===0?"#22c55e":"#16a34a";X.fillRect(snake[i].x*G+1,snake[i].y*G+1,G-2,G-2);}X.fillStyle="#fff";X.font="bold 16px monospace";X.textAlign="left";X.fillText("Score: "+score,10,392);X.textAlign="right";X.fillText("Best: "+best,590,392);if(dead){X.fillStyle="rgba(0,0,0,.6)";X.fillRect(0,0,600,400);X.fillStyle="#fff";X.font="bold 32px monospace";X.textAlign="center";X.fillText("GAME OVER",300,180);X.font="18px monospace";X.fillText("Score: "+score,300,220);X.fillText("Press R to play again",300,260);}}function loop(){tick++;if(tick%Math.max(2,Math.floor(16-speed))===0)step();draw();requestAnimationFrame(loop);}requestAnimationFrame(loop);})();`
});

// 3. BREAKOUT
archetypes.push({
  id: 'archetype-breakout',
  title: 'Breakout',
  tip: 'Clear all the bricks! Try angling the ball with the paddle edges.',
  hint: 'Arrow keys or A/D to move the paddle!',
  keyboardHint: 'Arrow keys or A/D',
  keys: [
    { code: 'ArrowLeft', label: '◀ Left' },
    { code: 'ArrowRight', label: '▶ Right' }
  ],
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var pw=80,ph=12,px=260,py=380;var bx=300,by=370,br=6,bvx=4,bvy=-4;var left=false,right=false,score=0,lives=3,state="play";var rows=5,cols=10,bw=56,bh=18,bp=2,bricks=[];var colors=["#ef4444","#f97316","#eab308","#22c55e","#3b82f6"];function makeBricks(){bricks=[];for(var r=0;r<rows;r++)for(var c=0;c<cols;c++)bricks.push({x:c*(bw+bp)+5,y:r*(bh+bp)+40,w:bw,h:bh,alive:true,color:colors[r]});}makeBricks();document.addEventListener("keydown",function(e){if(e.code==="ArrowLeft"||e.code==="KeyA")left=true;if(e.code==="ArrowRight"||e.code==="KeyD")right=true;if(e.code==="KeyR"&&state!=="play"){score=0;lives=3;makeBricks();serve();state="play";}e.preventDefault();});document.addEventListener("keyup",function(e){if(e.code==="ArrowLeft"||e.code==="KeyA")left=false;if(e.code==="ArrowRight"||e.code==="KeyD")right=false;});function serve(){bx=px+pw/2;by=py-br-2;bvx=(Math.random()<.5?1:-1)*4;bvy=-4;}function loop(){if(state==="play"){if(left)px-=6;if(right)px+=6;px=Math.max(0,Math.min(600-pw,px));bx+=bvx;by+=bvy;if(bx-br<=0||bx+br>=600)bvx=-bvx;if(by-br<=0)bvy=-bvy;if(by+br>=py&&by+br<=py+ph&&bx>=px&&bx<=px+pw){bvy=-Math.abs(bvy);bvx=((bx-(px+pw/2))/(pw/2))*5;}if(by>410){lives--;if(lives<=0)state="lost";else serve();}for(var i=0;i<bricks.length;i++){var b=bricks[i];if(!b.alive)continue;if(bx+br>b.x&&bx-br<b.x+b.w&&by+br>b.y&&by-br<b.y+b.h){b.alive=false;bvy=-bvy;score++;}}if(!bricks.some(function(b){return b.alive;})){state="won";}}X.fillStyle="#0c0e18";X.fillRect(0,0,600,400);for(var i=0;i<bricks.length;i++){var b=bricks[i];if(!b.alive)continue;X.fillStyle=b.color;X.fillRect(b.x,b.y,b.w,b.h);}X.fillStyle="#fff";X.fillRect(px,py,pw,ph);X.beginPath();X.arc(bx,by,br,0,Math.PI*2);X.fill();X.fillStyle="#fff";X.font="bold 14px monospace";X.textAlign="left";X.fillText("Score: "+score,10,25);X.textAlign="right";X.fillText("Lives: "+lives,590,25);if(state==="won"){X.fillStyle="#22c55e";X.font="bold 32px monospace";X.textAlign="center";X.fillText("YOU WIN!",300,200);X.font="18px monospace";X.fillStyle="#fff";X.fillText("Press R to play again",300,240);}if(state==="lost"){X.fillStyle="#ef4444";X.font="bold 32px monospace";X.textAlign="center";X.fillText("GAME OVER",300,200);X.font="18px monospace";X.fillStyle="#fff";X.fillText("Press R to play again",300,240);}requestAnimationFrame(loop);}requestAnimationFrame(loop);})();`
});

// 4. PLATFORMER
archetypes.push({
  id: 'archetype-platformer',
  title: 'Platformer',
  tip: 'Collect all the coins and reach the flag! Try wall-jumping for a challenge.',
  hint: 'Arrow keys to move, Space to jump!',
  keyboardHint: 'Arrow keys + Space',
  keys: [
    { code: 'ArrowLeft', label: '◀' },
    { code: 'Space', label: 'Jump' },
    { code: 'ArrowRight', label: '▶' }
  ],
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var T=30;var map=[
"....................","....................","..........c.........","........####........","....c...............","...###.....c........",".........####.......","....................","..c.............c..F","##..##..####..####.#"
];var tiles=[],coins=[],flagX=0,flagY=0;for(var r=0;r<map.length;r++)for(var c=0;c<map[r].length;c++){if(map[r][c]==="#")tiles.push({x:c*T,y:r*T,w:T,h:T});if(map[r][c]==="c")coins.push({x:c*T+8,y:r*T+8,r:7,got:false});if(map[r][c]==="F"){flagX=c*T;flagY=r*T;}}var px=30,py=240,pvx=0,pvy=0,pw=20,ph=28,onG=false;var score=0,won=false;var kl=false,kr=false,kj=false;document.addEventListener("keydown",function(e){if(e.code==="ArrowLeft")kl=true;if(e.code==="ArrowRight")kr=true;if(e.code==="Space"||e.code==="ArrowUp")kj=true;if(e.code==="KeyR"&&won){px=30;py=240;pvx=0;pvy=0;score=0;won=false;coins.forEach(function(c){c.got=false;});}e.preventDefault();});document.addEventListener("keyup",function(e){if(e.code==="ArrowLeft")kl=false;if(e.code==="ArrowRight")kr=false;if(e.code==="Space"||e.code==="ArrowUp")kj=false;});function collide(ax,ay,aw,ah,bx,by,bw,bh){return ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by;}function loop(){if(!won){if(kl)pvx=-4;else if(kr)pvx=4;else pvx=0;if(kj&&onG){pvy=-9;onG=false;}pvy+=.5;px+=pvx;for(var i=0;i<tiles.length;i++){var t=tiles[i];if(collide(px,py,pw,ph,t.x,t.y,t.w,t.h)){if(pvx>0)px=t.x-pw;else if(pvx<0)px=t.x+t.w;}}py+=pvy;onG=false;for(var i=0;i<tiles.length;i++){var t=tiles[i];if(collide(px,py,pw,ph,t.x,t.y,t.w,t.h)){if(pvy>0){py=t.y-ph;onG=true;}else if(pvy<0)py=t.y+t.h;pvy=0;}}if(py>400){py=240;px=30;pvy=0;}for(var i=0;i<coins.length;i++){var c=coins[i];if(!c.got&&Math.abs(px+pw/2-c.x)<16&&Math.abs(py+ph/2-c.y)<16){c.got=true;score++;}}if(collide(px,py,pw,ph,flagX,flagY,T,T)&&coins.every(function(c){return c.got;}))won=true;}X.fillStyle="#0c0e18";X.fillRect(0,0,600,400);X.fillStyle="#2d3252";for(var i=0;i<tiles.length;i++){var t=tiles[i];X.fillRect(t.x,t.y,t.w,t.h);}X.fillStyle="#fbbf24";for(var i=0;i<coins.length;i++){var c=coins[i];if(c.got)continue;X.beginPath();X.arc(c.x,c.y,c.r,0,Math.PI*2);X.fill();}X.fillStyle="#22c55e";X.fillRect(flagX+10,flagY,4,T);X.fillRect(flagX+14,flagY,12,10);X.fillStyle="#3b82f6";X.fillRect(px,py,pw,ph);X.fillStyle="#60a5fa";X.fillRect(px+5,py+4,4,4);X.fillRect(px+11,py+4,4,4);X.fillStyle="#fff";X.font="bold 14px monospace";X.textAlign="left";X.fillText("Coins: "+score+"/"+coins.length,10,25);if(won){X.fillStyle="rgba(0,0,0,.5)";X.fillRect(0,0,600,400);X.fillStyle="#22c55e";X.font="bold 32px monospace";X.textAlign="center";X.fillText("LEVEL CLEAR!",300,180);X.fillStyle="#fff";X.font="18px monospace";X.fillText("Press R to play again",300,220);}requestAnimationFrame(loop);}requestAnimationFrame(loop);})();`
});

// 5. CLICKER / TYCOON
archetypes.push({
  id: 'archetype-clicker',
  title: 'Biscuit Clicker',
  tip: 'Tap to earn biscuits. Buy auto-tappers and upgrades to go faster!',
  hint: 'Click the biscuit!',
  w: 600, h: 400,
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var score=0,perClick=1,auto=0,autoLvl=0,clickLvl=0;var autoC=10,clickC=25;var anim=0,clickPop=[];var mx=300,my=200;C.addEventListener("click",function(e){var r=C.getBoundingClientRect();var cx=((e.clientX-r.left)/r.width)*600;var cy=((e.clientY-r.top)/r.height)*400;var dx=cx-300,dy=cy-180;if(dx*dx+dy*dy<60*60){score+=perClick;anim=1;clickPop.push({x:cx,y:cy,t:1});}if(cy>=310&&cy<=345){if(cx>=30&&cx<=200&&score>=autoC){score-=autoC;autoLvl++;auto=autoLvl;autoC=Math.floor(autoC*1.6);}if(cx>=220&&cx<=420&&score>=clickC){score-=clickC;clickLvl++;perClick=1+clickLvl*2;clickC=Math.floor(clickC*1.8);}}});var lastAuto=0;function loop(t){if(t-lastAuto>1000&&auto>0){score+=auto;lastAuto=t;}anim*=.9;X.fillStyle="#0c0e18";X.fillRect(0,0,600,400);X.fillStyle="#fbbf24";X.beginPath();X.arc(300,180,55+anim*8,0,Math.PI*2);X.fill();X.fillStyle="#d97706";X.beginPath();X.arc(285,170,6,0,Math.PI*2);X.fill();X.beginPath();X.arc(315,185,5,0,Math.PI*2);X.fill();X.beginPath();X.arc(295,200,4,0,Math.PI*2);X.fill();X.fillStyle="#fff";X.font="bold 28px monospace";X.textAlign="center";X.fillText(Math.floor(score)+" biscuits",300,60);X.font="14px monospace";X.fillStyle="rgba(255,255,255,.6)";X.fillText(perClick+"/click    "+auto+"/sec",300,85);X.fillStyle="#1e293b";X.fillRect(30,310,170,35);X.fillRect(220,310,200,35);X.fillStyle="#fff";X.font="bold 13px monospace";X.textAlign="center";X.fillText("Auto-Tapper ("+autoC+")",115,332);X.fillText("Click Power x"+(clickLvl+1)+" ("+clickC+")",320,332);for(var i=clickPop.length-1;i>=0;i--){var p=clickPop[i];p.t-=.025;if(p.t<=0){clickPop.splice(i,1);continue;}X.globalAlpha=p.t;X.fillStyle="#fbbf24";X.font="bold 18px monospace";X.textAlign="center";X.fillText("+"+perClick,p.x,p.y-30*(1-p.t));X.globalAlpha=1;}requestAnimationFrame(loop);}requestAnimationFrame(loop);})();`
});

// 6. RPG / DUNGEON
archetypes.push({
  id: 'archetype-rpg',
  title: 'Dungeon Crawler',
  tip: 'Explore the dungeon, collect the key and find the exit! Watch out for enemies.',
  hint: 'Arrow keys to move!',
  keyboardHint: 'Arrow keys',
  keys: [
    { code: 'ArrowUp', label: '▲' },
    { code: 'ArrowLeft', label: '◀' },
    { code: 'ArrowDown', label: '▼' },
    { code: 'ArrowRight', label: '▶' }
  ],
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var T=30;var map=[
"####################","#....#.....#.......#","#.##.#.###.#.#####.#","#.#..........#.....#","#.#.####.###.#.###.#","#.#....#...#.#...#.#","#.####.###.#.###.#.#","#..........#.....#.#","#.###.####.#####.#.#","#.#...#..........#.#","#.#.###.####.###.#.#","#...#........#.....#","####################"
];var tiles=[];for(var r=0;r<map.length;r++)for(var c=0;c<map[r].length;c++)if(map[r][c]==="#")tiles.push({x:c,y:r});var px=1,py=1,hp=3,hasKey=false,won=false;var keyPos={x:18,y:11};var exitPos={x:18,y:1};var enemies=[{x:10,y:3,dx:1,dy:0},{x:5,y:8,dx:0,dy:1},{x:14,y:6,dx:-1,dy:0}];var gems=[{x:4,y:1},{x:9,y:5},{x:16,y:9},{x:3,y:11},{x:12,y:3}];var score=0,tick=0;function blocked(x,y){return tiles.some(function(t){return t.x===x&&t.y===y;});}document.addEventListener("keydown",function(e){if(won||hp<=0)return;var nx=px,ny=py;if(e.code==="ArrowUp")ny--;if(e.code==="ArrowDown")ny++;if(e.code==="ArrowLeft")nx--;if(e.code==="ArrowRight")nx++;if(!blocked(nx,ny)){px=nx;py=ny;}if(px===keyPos.x&&py===keyPos.y&&!hasKey)hasKey=true;if(px===exitPos.x&&py===exitPos.y&&hasKey)won=true;for(var i=gems.length-1;i>=0;i--)if(gems[i].x===px&&gems[i].y===py){gems.splice(i,1);score++;}e.preventDefault();if(e.code==="KeyR"&&(won||hp<=0)){px=1;py=1;hp=3;hasKey=false;won=false;score=0;gems=[{x:4,y:1},{x:9,y:5},{x:16,y:9},{x:3,y:11},{x:12,y:3}];enemies=[{x:10,y:3,dx:1,dy:0},{x:5,y:8,dx:0,dy:1},{x:14,y:6,dx:-1,dy:0}];}});function moveEnemies(){for(var i=0;i<enemies.length;i++){var e=enemies[i];var nx=e.x+e.dx,ny=e.y+e.dy;if(blocked(nx,ny)){e.dx=-e.dx;e.dy=-e.dy;}else{e.x=nx;e.y=ny;}if(e.x===px&&e.y===py)hp--;}}var oX=0,oY=0;function draw(){tick++;if(tick%12===0&&!won&&hp>0)moveEnemies();oX=Math.max(0,Math.min(px*T-270,20*T-600));oY=Math.max(0,Math.min(py*T-180,13*T-400));X.fillStyle="#0c0e18";X.fillRect(0,0,600,400);X.save();X.translate(-oX,-oY);for(var r=0;r<13;r++)for(var c=0;c<20;c++){if(map[r]&&map[r][c]==="#"){X.fillStyle="#374151";X.fillRect(c*T,r*T,T,T);X.fillStyle="#4b5563";X.fillRect(c*T+2,r*T+2,T-4,T-4);}else{X.fillStyle="#1a1e2e";X.fillRect(c*T,r*T,T,T);}}X.fillStyle=hasKey?"#22c55e":"#ef4444";X.fillRect(exitPos.x*T+4,exitPos.y*T+2,T-8,T-4);if(!hasKey){X.fillStyle="#fbbf24";X.fillRect(keyPos.x*T+8,keyPos.y*T+8,14,14);}for(var i=0;i<gems.length;i++){X.fillStyle="#8b5cf6";X.beginPath();X.arc(gems[i].x*T+T/2,gems[i].y*T+T/2,6,0,Math.PI*2);X.fill();}for(var i=0;i<enemies.length;i++){X.fillStyle="#ef4444";X.fillRect(enemies[i].x*T+4,enemies[i].y*T+4,T-8,T-8);}X.fillStyle="#3b82f6";X.fillRect(px*T+4,py*T+2,T-8,T-4);X.fillStyle="#60a5fa";X.fillRect(px*T+8,py*T+6,4,4);X.fillRect(px*T+18,py*T+6,4,4);X.restore();X.fillStyle="#fff";X.font="bold 14px monospace";X.textAlign="left";X.fillText("HP: "+"\\u2764".repeat(hp),10,25);X.textAlign="center";X.fillText(hasKey?"\\ud83d\\udd11 KEY":"Find the key!",300,25);X.textAlign="right";X.fillText("Gems: "+score,590,25);if(won){X.fillStyle="rgba(0,0,0,.6)";X.fillRect(0,0,600,400);X.fillStyle="#22c55e";X.font="bold 32px monospace";X.textAlign="center";X.fillText("ESCAPED!",300,180);X.fillStyle="#fff";X.font="18px monospace";X.fillText("Gems: "+score+"   Press R to replay",300,220);}if(hp<=0){X.fillStyle="rgba(0,0,0,.6)";X.fillRect(0,0,600,400);X.fillStyle="#ef4444";X.font="bold 32px monospace";X.textAlign="center";X.fillText("DEFEATED!",300,180);X.fillStyle="#fff";X.font="18px monospace";X.fillText("Press R to try again",300,220);}requestAnimationFrame(draw);}requestAnimationFrame(draw);})();`
});

// 7. MATCH-3
archetypes.push({
  id: 'archetype-match3',
  title: 'Match Three',
  tip: 'Swap gems to make rows of 3 or more. Chain matches for bonus points!',
  hint: 'Click two neighbours to swap!',
  w: 400, h: 400,
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var SZ=48,COLS=8,ROWS=8,PAD=4;var colors=["#ef4444","#3b82f6","#22c55e","#fbbf24","#a855f7","#f97316"];var grid=[];var score=0,sel=null,animating=false;function rnd(){return Math.floor(Math.random()*colors.length);}function init(){grid=[];for(var r=0;r<ROWS;r++){grid[r]=[];for(var c=0;c<COLS;c++){do{grid[r][c]=rnd();}while((c>=2&&grid[r][c]===grid[r][c-1]&&grid[r][c]===grid[r][c-2])||(r>=2&&grid[r][c]===grid[r-1][c]&&grid[r][c]===grid[r-2][c]));}}}init();function findMatches(){var matched=[];for(var r=0;r<ROWS;r++)for(var c=0;c<COLS-2;c++){if(grid[r][c]>=0&&grid[r][c]===grid[r][c+1]&&grid[r][c]===grid[r][c+2]){var len=3;while(c+len<COLS&&grid[r][c+len]===grid[r][c])len++;for(var k=0;k<len;k++)matched.push(r+","+( c+k));}}for(var c=0;c<COLS;c++)for(var r=0;r<ROWS-2;r++){if(grid[r][c]>=0&&grid[r][c]===grid[r+1][c]&&grid[r][c]===grid[r+2][c]){var len=3;while(r+len<ROWS&&grid[r+len][c]===grid[r][c])len++;for(var k=0;k<len;k++)matched.push((r+k)+","+c);}}return[...new Set(matched)];}function clear(matches){matches.forEach(function(m){var p=m.split(",");grid[+p[0]][+p[1]]=-1;});score+=matches.length;}function drop(){var moved=false;for(var c=0;c<COLS;c++){for(var r=ROWS-1;r>=0;r--){if(grid[r][c]===-1){for(var a=r-1;a>=0;a--){if(grid[a][c]>=0){grid[r][c]=grid[a][c];grid[a][c]=-1;moved=true;break;}}}}for(var r=0;r<ROWS;r++)if(grid[r][c]===-1){grid[r][c]=rnd();moved=true;}}return moved;}function resolve(){var m=findMatches();if(m.length>0){clear(m);setTimeout(function(){drop();setTimeout(resolve,120);},100);}else animating=false;}C.addEventListener("click",function(e){if(animating)return;var rect=C.getBoundingClientRect();var cx=Math.floor(((e.clientX-rect.left)/rect.width)*C.width/SZ);var cy=Math.floor(((e.clientY-rect.top)/rect.height)*C.height/SZ);if(cx<0||cx>=COLS||cy<0||cy>=ROWS)return;if(!sel){sel={x:cx,y:cy};return;}var dx=Math.abs(sel.x-cx),dy=Math.abs(sel.y-cy);if((dx===1&&dy===0)||(dx===0&&dy===1)){var tmp=grid[sel.y][sel.x];grid[sel.y][sel.x]=grid[cy][cx];grid[cy][cx]=tmp;var m=findMatches();if(m.length===0){grid[cy][cx]=grid[sel.y][sel.x];grid[sel.y][sel.x]=tmp;}else{animating=true;clear(m);setTimeout(function(){drop();setTimeout(resolve,120);},100);}}sel=null;});function draw(){X.fillStyle="#0c0e18";X.fillRect(0,0,C.width,C.height);for(var r=0;r<ROWS;r++)for(var c=0;c<COLS;c++){var v=grid[r][c];if(v<0)continue;X.fillStyle=colors[v];X.beginPath();X.arc(c*SZ+SZ/2,r*SZ+SZ/2,SZ/2-PAD,0,Math.PI*2);X.fill();if(sel&&sel.x===c&&sel.y===r){X.strokeStyle="#fff";X.lineWidth=2;X.stroke();}}X.fillStyle="#fff";X.font="bold 14px monospace";X.textAlign="center";X.fillText("Score: "+score,C.width/2,C.height-6);requestAnimationFrame(draw);}requestAnimationFrame(draw);})();`
});

// 8. CATCH / DODGE
archetypes.push({
  id: 'archetype-catch',
  title: 'Catch and Dodge',
  tip: 'Catch the green apples, dodge the red bombs! How many can you get?',
  hint: 'Arrow keys or A/D to move!',
  keyboardHint: 'Arrow keys or A/D',
  keys: [
    { code: 'ArrowLeft', label: '◀ Left' },
    { code: 'ArrowRight', label: '▶ Right' }
  ],
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var px=280,pw=40,py=370;var items=[],score=0,lives=3,tick=0,spd=2,dead=false;var kl=false,kr=false;document.addEventListener("keydown",function(e){if(e.code==="ArrowLeft"||e.code==="KeyA")kl=true;if(e.code==="ArrowRight"||e.code==="KeyD")kr=true;if(e.code==="KeyR"&&dead){score=0;lives=3;items=[];spd=2;tick=0;dead=false;}e.preventDefault();});document.addEventListener("keyup",function(e){if(e.code==="ArrowLeft"||e.code==="KeyA")kl=false;if(e.code==="ArrowRight"||e.code==="KeyD")kr=false;});function spawn(){var bad=Math.random()<.3;items.push({x:Math.random()*(600-20),y:-20,w:20,h:20,bad:bad,vy:spd+Math.random()*2});}function loop(){tick++;if(!dead){if(kl)px-=5;if(kr)px+=5;px=Math.max(0,Math.min(560,px));if(tick%30===0)spawn();if(tick%300===0&&spd<6)spd+=.5;for(var i=items.length-1;i>=0;i--){var it=items[i];it.y+=it.vy;if(it.y>400){items.splice(i,1);continue;}if(it.y+it.h>=py&&it.x+it.w>=px&&it.x<=px+pw){if(it.bad){lives--;if(lives<=0)dead=true;}else score++;items.splice(i,1);}}}X.fillStyle="#0c0e18";X.fillRect(0,0,600,400);X.fillStyle="#3b82f6";X.fillRect(px,py,pw,20);X.fillRect(px-5,py,pw+10,6);for(var i=0;i<items.length;i++){var it=items[i];X.fillStyle=it.bad?"#ef4444":"#22c55e";X.beginPath();X.arc(it.x+10,it.y+10,10,0,Math.PI*2);X.fill();}X.fillStyle="#fff";X.font="bold 14px monospace";X.textAlign="left";X.fillText("Score: "+score,10,25);X.textAlign="right";X.fillText("Lives: "+lives,590,25);if(dead){X.fillStyle="rgba(0,0,0,.6)";X.fillRect(0,0,600,400);X.fillStyle="#fff";X.font="bold 32px monospace";X.textAlign="center";X.fillText("GAME OVER",300,180);X.font="18px monospace";X.fillText("Score: "+score+"    Press R to retry",300,220);}requestAnimationFrame(loop);}requestAnimationFrame(loop);})();`
});

// 9. ADVENTURE / POINT-AND-CLICK
archetypes.push({
  id: 'archetype-adventure',
  title: 'Mini Adventure',
  tip: 'Click to explore the rooms. Find the three items and escape!',
  hint: 'Click on objects and doors to explore!',
  w: 600, h: 400,
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var room=0,inv=[],msg="",msgT=0;var rooms=[{name:"Entrance Hall",bg:"#1a1e2e",items:[{id:"torch",x:100,y:200,w:30,h:60,color:"#f97316",label:"Torch",got:false}],doors:[{x:500,y:120,w:60,h:140,to:1,label:"North Door"}]},{name:"Library",bg:"#1e1a2e",items:[{id:"key",x:300,y:280,w:25,h:25,color:"#fbbf24",label:"Golden Key",got:false}],doors:[{x:500,y:120,w:60,h:140,to:2,label:"East Door"},{x:40,y:120,w:60,h:140,to:0,label:"Back"}]},{name:"Treasure Room",bg:"#1a2e1e",items:[{id:"gem",x:280,y:180,w:40,h:40,color:"#8b5cf6",label:"Magic Gem",got:false}],doors:[{x:40,y:120,w:60,h:140,to:1,label:"Back"},{x:270,y:340,w:80,h:40,to:3,label:"Escape!",need:"key"}]},{name:"Freedom!",bg:"#0c2e1e",items:[],doors:[]}];function showMsg(t){msg=t;msgT=120;}C.addEventListener("click",function(e){var rect=C.getBoundingClientRect();var cx=((e.clientX-rect.left)/rect.width)*600;var cy=((e.clientY-rect.top)/rect.height)*400;var R=rooms[room];for(var i=0;i<R.items.length;i++){var it=R.items[i];if(!it.got&&cx>=it.x&&cx<=it.x+it.w&&cy>=it.y&&cy<=it.y+it.h){it.got=true;inv.push(it.id);showMsg("Got "+it.label+"!");return;}}for(var i=0;i<R.doors.length;i++){var d=R.doors[i];if(cx>=d.x&&cx<=d.x+d.w&&cy>=d.y&&cy<=d.y+d.h){if(d.need&&inv.indexOf(d.need)===-1){showMsg("You need the "+d.need+"!");return;}room=d.to;showMsg(rooms[d.to].name);return;}}});function draw(){if(msgT>0)msgT--;var R=rooms[room];X.fillStyle=R.bg;X.fillRect(0,0,600,400);X.fillStyle="rgba(255,255,255,.08)";X.fillRect(0,350,600,50);X.fillStyle="#fff";X.font="bold 16px monospace";X.textAlign="center";X.fillText(R.name,300,30);for(var i=0;i<R.doors.length;i++){var d=R.doors[i];X.fillStyle="#4b3821";X.fillRect(d.x,d.y,d.w,d.h);X.fillStyle="#8b6f47";X.fillRect(d.x+4,d.y+4,d.w-8,d.h-8);X.fillStyle="#fff";X.font="bold 11px monospace";X.textAlign="center";X.fillText(d.label,d.x+d.w/2,d.y+d.h/2+4);}for(var i=0;i<R.items.length;i++){var it=R.items[i];if(it.got)continue;X.fillStyle=it.color;X.fillRect(it.x,it.y,it.w,it.h);X.fillStyle="#fff";X.font="10px monospace";X.textAlign="center";X.fillText(it.label,it.x+it.w/2,it.y-5);}X.fillStyle="#fff";X.font="12px monospace";X.textAlign="left";X.fillText("Inventory: "+(inv.length?inv.join(", "):"empty"),10,385);if(msgT>0){X.globalAlpha=Math.min(1,msgT/30);X.fillStyle="rgba(0,0,0,.7)";X.fillRect(150,160,300,50);X.fillStyle="#fbbf24";X.font="bold 16px monospace";X.textAlign="center";X.fillText(msg,300,192);X.globalAlpha=1;}if(room===3){X.fillStyle="rgba(0,0,0,.5)";X.fillRect(0,0,600,400);X.fillStyle="#22c55e";X.font="bold 32px monospace";X.textAlign="center";X.fillText("YOU ESCAPED!",300,180);X.fillStyle="#fbbf24";X.font="18px monospace";X.fillText("Items: "+inv.length+"/3",300,220);}requestAnimationFrame(draw);}requestAnimationFrame(draw);})();`
});

// 10. MAZE
archetypes.push({
  id: 'archetype-maze',
  title: 'Maze Runner',
  tip: 'Find your way through the maze to the exit! Collect stars for a perfect score.',
  hint: 'Arrow keys to move!',
  keyboardHint: 'Arrow keys',
  keys: [
    { code: 'ArrowUp', label: '▲' },
    { code: 'ArrowLeft', label: '◀' },
    { code: 'ArrowDown', label: '▼' },
    { code: 'ArrowRight', label: '▶' }
  ],
  gameJS: `(function(){var C=document.getElementById("game"),X=C.getContext("2d");var T=30;var map=[
"####################","#..*...#...........#","#.####.#.#######.#.#","#.#....#.#.......#.#","#.#.####.#.#####.#.#","#.#....#...#..*..#.#","#.####.#####.###.#.#","#......#.....#...#.#","#.####.#.#####.###.#","#.*..#.#.........#.#","#.##.#.#########.#.#","#....#...........#E#","####################"
];var tiles=[];var stars=[];var exitPos=null;for(var r=0;r<map.length;r++)for(var c=0;c<map[r].length;c++){if(map[r][c]==="#")tiles.push({x:c,y:r});if(map[r][c]==="*")stars.push({x:c,y:r,got:false});if(map[r][c]==="E")exitPos={x:c,y:r};}var px=1,py=1,score=0,moves=0,won=false;function blocked(x,y){return tiles.some(function(t){return t.x===x&&t.y===y;});}document.addEventListener("keydown",function(e){if(won){if(e.code==="KeyR"){px=1;py=1;score=0;moves=0;won=false;stars.forEach(function(s){s.got=false;});}return;}var nx=px,ny=py;if(e.code==="ArrowUp")ny--;if(e.code==="ArrowDown")ny++;if(e.code==="ArrowLeft")nx--;if(e.code==="ArrowRight")nx++;if(!blocked(nx,ny)){px=nx;py=ny;moves++;}for(var i=0;i<stars.length;i++)if(!stars[i].got&&stars[i].x===px&&stars[i].y===py){stars[i].got=true;score++;}if(exitPos&&px===exitPos.x&&py===exitPos.y)won=true;e.preventDefault();});function draw(){X.fillStyle="#0c0e18";X.fillRect(0,0,600,400);for(var r=0;r<13;r++)for(var c=0;c<20;c++){if(map[r]&&map[r][c]==="#"){X.fillStyle="#374151";X.fillRect(c*T,r*T,T,T);X.fillStyle="#4b5563";X.fillRect(c*T+1,r*T+1,T-2,T-2);}else{X.fillStyle=(r+c)%2?"#141828":"#161a2c";X.fillRect(c*T,r*T,T,T);}}if(exitPos){X.fillStyle="#22c55e";X.fillRect(exitPos.x*T+4,exitPos.y*T+4,T-8,T-8);}for(var i=0;i<stars.length;i++){var s=stars[i];if(s.got)continue;X.fillStyle="#fbbf24";X.beginPath();X.arc(s.x*T+T/2,s.y*T+T/2,7,0,Math.PI*2);X.fill();}X.fillStyle="#3b82f6";X.fillRect(px*T+5,py*T+3,T-10,T-6);X.fillStyle="#60a5fa";X.fillRect(px*T+9,py*T+7,4,4);X.fillRect(px*T+17,py*T+7,4,4);X.fillStyle="#fff";X.font="bold 14px monospace";X.textAlign="left";X.fillText("Stars: "+score+"/"+stars.length,10,398);X.textAlign="right";X.fillText("Moves: "+moves,590,398);if(won){X.fillStyle="rgba(0,0,0,.6)";X.fillRect(0,0,600,400);X.fillStyle="#22c55e";X.font="bold 32px monospace";X.textAlign="center";X.fillText("MAZE CLEAR!",300,170);X.fillStyle="#fff";X.font="18px monospace";X.fillText("Stars: "+score+"/"+stars.length+"   Moves: "+moves,300,210);X.fillText("Press R to play again",300,245);}requestAnimationFrame(draw);}requestAnimationFrame(draw);})();`
});

// ---- BUILD ---- //
let built = 0;
for (const def of archetypes) {
  const html = buildDemo(def);
  const out = path.join(DEMOS, def.id + '.html');
  fs.writeFileSync(out, html);
  built++;
  console.log('  ' + def.id + '.html (' + Math.round(html.length / 1024) + ' KB)');
}
console.log('Built ' + built + ' archetype demos in workshops/demos/');
