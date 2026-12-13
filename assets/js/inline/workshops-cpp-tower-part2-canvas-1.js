'use strict';

function wbWrap(presetup, blobSrc, afterBlob) {
  return cwBlobWrap(CSS_GAME, CANVAS_TAG, presetup, blobSrc, afterBlob);
}


/* ===================================================
   C++-to-JS transpiler (light transform so C+
   syntax runs in the canvas iframe)
   =================================================== */
function cppToJs(code) {
  return code
    .replace(/->/g, '.')
    .replace(/\bfor\s*\(\s*(?:const\s+)?(?:auto|int|float|double|bool|char|unsigned|long)(?:&|\*)?\s+(\w+)\s*:\s*([^)]+)\)/g, 'for (const $1 of $2)')
    .replace(/\b[A-Z]\w*\s*\*\s*(\w+)\s*=/g, 'let $1 =')
    .replace(/\b(int|float|double|bool|char|auto|unsigned|long)\s+/g, 'let ')
    .replace(/\bconst\s+let\s+/g, 'const ')
    .replace(/\bstd::string\s+/g, 'let ')
    .replace(/\bstd::cout\s*<<\s*/g, 'console.log(')
    .replace(/\bstd::endl/g, '"\\n")')
    .replace(/\bstd::abs\(/g, 'Math.abs(')
    .replace(/\bstd::max\(/g, 'Math.max(')
    .replace(/\bstd::min\(/g, 'Math.min(')
    .replace(/\bstd::sqrt\(/g, 'Math.sqrt(')
    .replace(/\.f\b/g, '')
    .replace(/\bfor\s*\(\s*let\s+(\w+)\s*:\s*(\w+)\s*\)/g, 'for (const $1 of $2)')
    .replace(/\.size\(\)/g, '.length')
    .replace(/\.push_back\(/g, '.push(');
}

/* ===================================================
   IFRAME BUILDING BLOCKS (C++ Tower Defence Part 2)
   =================================================== */

var CSS_GAME = '<style>body{display:flex;flex-direction:column;align-items:center;background:#18281c;margin:0;overflow:hidden}canvas{display:block;cursor:crosshair}</style>';

var CANVAS_TAG = '<canvas id="game" width="600" height="400"></canvas>';

var SETUP = 'const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");';

var PATH_DEF = 'const path=[{x:-20,y:120},{x:200,y:120},{x:200,y:280},{x:420,y:280},{x:420,y:120},{x:620,y:120}];';

var DRAW_PATH = 'function drawPath(){ctx.strokeStyle="#463e30";ctx.lineWidth=36;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);for(var i=1;i<path.length;i++)ctx.lineTo(path[i].x,path[i].y);ctx.stroke();ctx.strokeStyle="#5a5040";ctx.lineWidth=30;ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);for(var i=1;i<path.length;i++)ctx.lineTo(path[i].x,path[i].y);ctx.stroke()}';

var ENEMY_CLASS = 'function makeEnemy(hp,speed,bounty,isBoss){return{x:path[0].x,y:path[0].y,wp:1,hp:hp,maxHp:hp,speed:speed,bounty:bounty,alive:true,isBoss:isBoss||false}}';

var TOWER_CLASS = 'function makeTower(x,y){return{x:x,y:y,range:110,damage:5,cooldown:0,maxCd:0.7,level:1}}';

var GAME_VARS = 'var enemies=[],towers=[],bullets=[];var gold=150,lives=20,wave=0,toSpawn=0,spawnGap=0,restTimer=3;var gameState="play",lastTime=0;';

var NEAR_PATH = 'function nearPath(px,py,r){for(var i=0;i<path.length-1;i++){var ax=path[i].x,ay=path[i].y,bx=path[i+1].x,by=path[i+1].y;var abx=bx-ax,aby=by-ay,apx=px-ax,apy=py-ay;var t=Math.max(0,Math.min(1,(abx*apx+aby*apy)/(abx*abx+aby*aby)));var cx=ax+abx*t,cy=ay+aby*t;var dx=px-cx,dy=py-cy;if(Math.sqrt(dx*dx+dy*dy)<r)return true}return false}';

var NEAREST_IN_RANGE = 'function nearestInRange(t){var best=null,bd=t.range;for(var i=0;i<enemies.length;i++){var e=enemies[i];if(!e.alive)continue;var dx=e.x-t.x,dy=e.y-t.y,d=Math.sqrt(dx*dx+dy*dy);if(d<bd){bd=d;best=e}}return best}';

var PLACE_TOWER = 'canvas.addEventListener("click",function(ev){if(gameState!=="play")return;var rect=canvas.getBoundingClientRect();var mx=ev.clientX-rect.left,my=ev.clientY-rect.top;var gx=Math.floor(mx/40)*40+20,gy=Math.floor(my/40)*40+20;if(nearPath(gx,gy,35))return;if(gold<50)return;for(var i=0;i<towers.length;i++){var dx=towers[i].x-gx,dy=towers[i].y-gy;if(Math.sqrt(dx*dx+dy*dy)<30)return}towers.push(makeTower(gx,gy));gold-=50});';

var MOVE_ENEMIES = 'function moveEnemies(dt){for(var i=0;i<enemies.length;i++){var e=enemies[i];if(!e.alive)continue;if(e.wp>=path.length){e.alive=false;lives--;if(e.isBoss)lives=0;continue}var tx=path[e.wp].x,ty=path[e.wp].y;var dx=tx-e.x,dy=ty-e.y;var len=Math.sqrt(dx*dx+dy*dy);if(len<4){e.wp++}else{e.x+=dx/len*e.speed*dt;e.y+=dy/len*e.speed*dt}}}';

var DRAW_BG = 'ctx.fillStyle="#18281c";ctx.fillRect(0,0,600,400);';

var DRAW_TOWERS = 'function drawTowers(){for(var i=0;i<towers.length;i++){var t=towers[i];ctx.beginPath();ctx.arc(t.x,t.y,t.range,0,Math.PI*2);ctx.fillStyle="rgba(96,165,250,0.06)";ctx.fill();var colors=["#60a5fa","#3b82f6","#2563eb"];ctx.fillStyle=colors[Math.min(t.level-1,2)];ctx.fillRect(t.x-15,t.y-15,30,30);if(t.level>1){ctx.fillStyle="#fff";for(var p=0;p<t.level-1;p++)ctx.fillRect(t.x-8+p*10,t.y+10,6,4)}}}';

var DRAW_ENEMIES_FN = 'function drawEnemies(){for(var i=0;i<enemies.length;i++){var e=enemies[i];if(!e.alive)continue;var r=e.isBoss?18:10;ctx.beginPath();ctx.arc(e.x,e.y,r,0,Math.PI*2);ctx.fillStyle=e.isBoss?"#c83cc8":"#e65046";ctx.fill();var bw=e.isBoss?36:20;var bh=4;var bx=e.x-bw/2,by=e.y-r-8;ctx.fillStyle="#611";ctx.fillRect(bx,by,bw,bh);ctx.fillStyle="#4ade80";ctx.fillRect(bx,by,bw*(e.hp/e.maxHp),bh)}}';

var DRAW_BULLETS_FN = 'function drawBullets(){ctx.fillStyle="#facc15";for(var i=0;i<bullets.length;i++){var b=bullets[i];ctx.beginPath();ctx.arc(b.x,b.y,4,0,Math.PI*2);ctx.fill()}}';

var DRAW_HUD = 'function drawHud(){ctx.fillStyle="#fff";ctx.font="bold 14px monospace";ctx.textAlign="left";ctx.fillText("Gold: "+gold,10,20);ctx.fillText("Lives: "+lives,10,38);ctx.fillText("Wave: "+wave,10,56);if(toSpawn===0&&wave>0){var alive=0;for(var i=0;i<enemies.length;i++)if(enemies[i].alive)alive++;if(alive===0&&restTimer>0)ctx.fillText("Next wave in "+Math.ceil(restTimer)+"s",10,74)}}';

var DRAW_END = 'function drawEnd(){if(gameState==="won"){ctx.fillStyle="#4ade80";ctx.font="bold 36px monospace";ctx.textAlign="center";ctx.fillText("VICTORY!",300,180);ctx.font="18px monospace";ctx.fillStyle="#fff";ctx.fillText("Boss defeated! Press R to restart",300,220)}if(gameState==="lost"){ctx.fillStyle="#ef4444";ctx.font="bold 36px monospace";ctx.textAlign="center";ctx.fillText("DEFEAT",300,180);ctx.font="18px monospace";ctx.fillStyle="#fff";ctx.fillText("Wave "+wave+" - Press R to restart",300,220)}}';

var RESTART_KEY = 'document.addEventListener("keydown",function(ev){if(ev.code==="KeyR"&&gameState!=="play"){enemies=[];towers=[];bullets=[];gold=150;lives=20;wave=0;toSpawn=0;spawnGap=0;restTimer=3;gameState="play"}});';

function wrap(code) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8">' + CSS_GAME +
    '<\/head><body>' + CANVAS_TAG + '<script>' + code + '<\/script><\/body><\/html>';
}

/* ===================================================
   CW_CONFIG - C++ Tower Defence Part 2 steps + templates
   =================================================== */

window.CW_CONFIG = {
  storageKey: 'jvds-cpp-tower-p2-canvas',
  downloadName: 'my-cpp-tower-defence-2.html',
engineProject: { href: '/downloads/cpp-tower-part2-workshop-reference.zip', label: 'Download the reference project' },

  hints: [
    'Towers firing yellow bullets at enemies on a winding path',
    'Bullets homing toward enemies; dead enemies pay gold bounties',
    'Enemies arriving in numbered waves with growing strength',
    'Upgraded towers glow deeper blue with level pips below them',
    'A large purple boss with a health bar leads the final wave',
    'Victory or defeat screen with restart  -  the full game loop'
  ],

  templates: {
    1: function(u) {
      return wbWrap(
        
        SETUP + PATH_DEF + DRAW_PATH + ENEMY_CLASS + TOWER_CLASS + GAME_VARS +
        NEAR_PATH + NEAREST_IN_RANGE + PLACE_TOWER + MOVE_ENEMIES +
        DRAW_TOWERS + DRAW_ENEMIES_FN + DRAW_BULLETS_FN + DRAW_HUD +
        // Step 1: user writes the tower firing logic
        // Pre-seed a wave so there are enemies to shoot
        'wave=1;toSpawn=0;enemies.push(makeEnemy(30,60,10));enemies.push(makeEnemy(30,60,10));enemies.push(makeEnemy(30,60,10));enemies[0].x=200;enemies[0].y=200;enemies[1].x=300;enemies[1].y=280;enemies[2].x=100;enemies[2].y=120;' +
        'towers.push(makeTower(300,180));towers.push(makeTower(140,200));' +
        'function loop(ts){var dt=(ts-lastTime)/1000;if(dt>0.05)dt=0.05;lastTime=ts;' +
        'moveEnemies(dt);',
        cppToJs(u),
        // move bullets even if user hasn't written that yet
        'for(var i=0;i<bullets.length;i++){var b=bullets[i];if(!b.target||!b.target.alive){b.dead=true;continue}var dx=b.target.x-b.x,dy=b.target.y-b.y;var len=Math.sqrt(dx*dx+dy*dy);if(len<8){b.target.hp-=b.damage;if(b.target.hp<=0){b.target.alive=false;gold+=b.target.bounty}b.dead=true}else{b.x+=dx/len*b.speed*dt;b.y+=dy/len*b.speed*dt}}' +
        'bullets=bullets.filter(function(b){return!b.dead});' +
        // respawn dead enemies for demo
        'for(var i=0;i<enemies.length;i++){if(!enemies[i].alive){enemies[i]=makeEnemy(30,60,10);enemies[i].x=50+Math.random()*400;enemies[i].y=100+Math.random()*200}}' +
        DRAW_BG + 'drawPath();drawTowers();drawEnemies();drawBullets();drawHud();' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    2: function(u) {
      return wbWrap(
        
        SETUP + PATH_DEF + DRAW_PATH + ENEMY_CLASS + TOWER_CLASS + GAME_VARS +
        NEAR_PATH + NEAREST_IN_RANGE + PLACE_TOWER + MOVE_ENEMIES +
        DRAW_TOWERS + DRAW_ENEMIES_FN + DRAW_BULLETS_FN + DRAW_HUD +
        'wave=1;toSpawn=0;' +
        'enemies.push(makeEnemy(40,55,10));enemies.push(makeEnemy(40,55,10));enemies.push(makeEnemy(40,55,10));enemies.push(makeEnemy(40,55,10));' +
        'enemies[0].x=180;enemies[0].y=120;enemies[1].x=200;enemies[1].y=260;enemies[2].x=350;enemies[2].y=280;enemies[3].x=420;enemies[3].y=200;' +
        'towers.push(makeTower(300,180));towers.push(makeTower(140,200));' +
        // Tower firing built-in now
        'function fireTowers(dt){for(var i=0;i<towers.length;i++){var t=towers[i];t.cooldown-=dt;if(t.cooldown<=0){var target=nearestInRange(t);if(target){bullets.push({x:t.x,y:t.y,target:target,speed:340,damage:t.damage,dead:false});t.cooldown=t.maxCd}}}}' +
        'function loop(ts){var dt=(ts-lastTime)/1000;if(dt>0.05)dt=0.05;lastTime=ts;' +
        'moveEnemies(dt);fireTowers(dt);' +
        // Step 2: user writes bullet homing + damage + cleanup,
        cppToJs(u),
        'bullets=bullets.filter(function(b){return!b.dead});' +
        // respawn for demo
        'for(var i=0;i<enemies.length;i++){if(!enemies[i].alive){enemies[i]=makeEnemy(40,55,10);enemies[i].x=-20;enemies[i].y=120;enemies[i].wp=1}}' +
        DRAW_BG + 'drawPath();drawTowers();drawEnemies();drawBullets();drawHud();' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    3: function(u) {
      return wbWrap(
        
        SETUP + PATH_DEF + DRAW_PATH + ENEMY_CLASS + TOWER_CLASS + GAME_VARS +
        NEAR_PATH + NEAREST_IN_RANGE + PLACE_TOWER + MOVE_ENEMIES +
        DRAW_TOWERS + DRAW_ENEMIES_FN + DRAW_BULLETS_FN + DRAW_HUD +
        // Firing + homing built-in
        'function fireTowers(dt){for(var i=0;i<towers.length;i++){var t=towers[i];t.cooldown-=dt;if(t.cooldown<=0){var target=nearestInRange(t);if(target){bullets.push({x:t.x,y:t.y,target:target,speed:340,damage:t.damage,dead:false});t.cooldown=t.maxCd}}}}' +
        'function moveBullets(dt){for(var i=0;i<bullets.length;i++){var b=bullets[i];if(!b.target||!b.target.alive){b.dead=true;continue}var dx=b.target.x-b.x,dy=b.target.y-b.y;var len=Math.sqrt(dx*dx+dy*dy);if(len<8){b.target.hp-=b.damage;if(b.target.hp<=0){b.target.alive=false;gold+=b.target.bounty}b.dead=true}else{b.x+=dx/len*b.speed*dt;b.y+=dy/len*b.speed*dt}}bullets=bullets.filter(function(b){return!b.dead})}' +
        // Step 3: user writes wave system
        'function loop(ts){var dt=(ts-lastTime)/1000;if(dt>0.05)dt=0.05;lastTime=ts;' +
        'if(gameState==="play"){',
        cppToJs(u),
        'moveEnemies(dt);fireTowers(dt);moveBullets(dt);' +
        'if(lives<=0)gameState="lost";' +
        '}' +
        DRAW_BG + 'drawPath();drawTowers();drawEnemies();drawBullets();drawHud();' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    4: function(u) {
      return wrap(
        SETUP + PATH_DEF + DRAW_PATH + ENEMY_CLASS + TOWER_CLASS + GAME_VARS +
        NEAR_PATH + NEAREST_IN_RANGE + PLACE_TOWER + MOVE_ENEMIES +
        DRAW_TOWERS + DRAW_ENEMIES_FN + DRAW_BULLETS_FN + DRAW_HUD +
        'function fireTowers(dt){for(var i=0;i<towers.length;i++){var t=towers[i];t.cooldown-=dt;if(t.cooldown<=0){var target=nearestInRange(t);if(target){bullets.push({x:t.x,y:t.y,target:target,speed:340,damage:t.damage,dead:false});t.cooldown=t.maxCd}}}}' +
        'function moveBullets(dt){for(var i=0;i<bullets.length;i++){var b=bullets[i];if(!b.target||!b.target.alive){b.dead=true;continue}var dx=b.target.x-b.x,dy=b.target.y-b.y;var len=Math.sqrt(dx*dx+dy*dy);if(len<8){b.target.hp-=b.damage;if(b.target.hp<=0){b.target.alive=false;gold+=b.target.bounty}b.dead=true}else{b.x+=dx/len*b.speed*dt;b.y+=dy/len*b.speed*dt}}bullets=bullets.filter(function(b){return!b.dead})}' +
        // Wave system built-in
        'function waveSystem(dt){var cleared=true;for(var i=0;i<enemies.length;i++)if(enemies[i].alive)cleared=false;if(toSpawn===0&&cleared){restTimer-=dt;if(restTimer<=0){wave++;toSpawn=4+wave*2;restTimer=5}}else if(toSpawn>0){spawnGap-=dt;if(spawnGap<=0){enemies.push(makeEnemy(20+wave*8,70+wave*4,5+wave*2));toSpawn--;spawnGap=0.8}}}' +
        // Step 4: user writes upgrade logic; right-click handler
        'canvas.addEventListener("contextmenu",function(ev){ev.preventDefault();if(gameState!=="play")return;var rect=canvas.getBoundingClientRect();var mx=ev.clientX-rect.left,my=ev.clientY-rect.top;for(var i=0;i<towers.length;i++){var t=towers[i];var dx=t.x-mx,dy=t.y-my;if(Math.sqrt(dx*dx+dy*dy)<20){try{' + cppToJs(u) + '}catch(e){}break}}});' +
        'function loop(ts){var dt=(ts-lastTime)/1000;if(dt>0.05)dt=0.05;lastTime=ts;' +
        'if(gameState==="play"){' +
        'waveSystem(dt);moveEnemies(dt);fireTowers(dt);moveBullets(dt);' +
        'if(lives<=0)gameState="lost";' +
        '}' +
        DRAW_BG + 'drawPath();drawTowers();drawEnemies();drawBullets();drawHud();' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      )
    },
    5: function(u) {
      return wbWrap(
        
        SETUP + PATH_DEF + DRAW_PATH + ENEMY_CLASS + TOWER_CLASS + GAME_VARS +
        NEAR_PATH + NEAREST_IN_RANGE + PLACE_TOWER + MOVE_ENEMIES +
        DRAW_TOWERS + DRAW_ENEMIES_FN + DRAW_BULLETS_FN + DRAW_HUD +
        'function fireTowers(dt){for(var i=0;i<towers.length;i++){var t=towers[i];t.cooldown-=dt;if(t.cooldown<=0){var target=nearestInRange(t);if(target){bullets.push({x:t.x,y:t.y,target:target,speed:340,damage:t.damage,dead:false});t.cooldown=t.maxCd}}}}' +
        'function moveBullets(dt){for(var i=0;i<bullets.length;i++){var b=bullets[i];if(!b.target||!b.target.alive){b.dead=true;continue}var dx=b.target.x-b.x,dy=b.target.y-b.y;var len=Math.sqrt(dx*dx+dy*dy);if(len<8){b.target.hp-=b.damage;if(b.target.hp<=0){b.target.alive=false;gold+=b.target.bounty}b.dead=true}else{b.x+=dx/len*b.speed*dt;b.y+=dy/len*b.speed*dt}}bullets=bullets.filter(function(b){return!b.dead})}' +
        // Upgrades built-in
        'canvas.addEventListener("contextmenu",function(ev){ev.preventDefault();if(gameState!=="play")return;var rect=canvas.getBoundingClientRect();var mx=ev.clientX-rect.left,my=ev.clientY-rect.top;for(var i=0;i<towers.length;i++){var t=towers[i];var dx=t.x-mx,dy=t.y-my;if(Math.sqrt(dx*dx+dy*dy)<20){var cost=40*t.level;if(gold>=cost&&t.level<3){gold-=cost;t.level++;t.damage+=4;t.range+=25;t.maxCd*=0.8}break}}});' +
        // Step 5: user writes boss wave spawning
        'var MAX_WAVE=5;' +
        'function waveSystem(dt){var cleared=true;for(var i=0;i<enemies.length;i++)if(enemies[i].alive)cleared=false;if(toSpawn===0&&cleared){restTimer-=dt;if(restTimer<=0){wave++;if(wave>MAX_WAVE){gameState="won";return}toSpawn=4+wave*2;restTimer=5}}else if(toSpawn>0){spawnGap-=dt;if(spawnGap<=0){',
        cppToJs(u),
        'toSpawn--;spawnGap=0.8}}}' +
        DRAW_END + RESTART_KEY +
        'function loop(ts){var dt=(ts-lastTime)/1000;if(dt>0.05)dt=0.05;lastTime=ts;' +
        'if(gameState==="play"){' +
        'waveSystem(dt);moveEnemies(dt);fireTowers(dt);moveBullets(dt);' +
        'if(lives<=0)gameState="lost";' +
        '}' +
        DRAW_BG + 'drawPath();drawTowers();drawEnemies();drawBullets();drawHud();drawEnd();' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    },
    6: function(u) {
      return wbWrap(
        
        SETUP + PATH_DEF + DRAW_PATH + ENEMY_CLASS + TOWER_CLASS + GAME_VARS +
        NEAR_PATH + NEAREST_IN_RANGE + PLACE_TOWER + MOVE_ENEMIES +
        DRAW_TOWERS + DRAW_ENEMIES_FN + DRAW_BULLETS_FN + DRAW_HUD +
        'function fireTowers(dt){for(var i=0;i<towers.length;i++){var t=towers[i];t.cooldown-=dt;if(t.cooldown<=0){var target=nearestInRange(t);if(target){bullets.push({x:t.x,y:t.y,target:target,speed:340,damage:t.damage,dead:false});t.cooldown=t.maxCd}}}}' +
        'function moveBullets(dt){for(var i=0;i<bullets.length;i++){var b=bullets[i];if(!b.target||!b.target.alive){b.dead=true;continue}var dx=b.target.x-b.x,dy=b.target.y-b.y;var len=Math.sqrt(dx*dx+dy*dy);if(len<8){b.target.hp-=b.damage;if(b.target.hp<=0){b.target.alive=false;gold+=b.target.bounty}b.dead=true}else{b.x+=dx/len*b.speed*dt;b.y+=dy/len*b.speed*dt}}bullets=bullets.filter(function(b){return!b.dead})}' +
        'canvas.addEventListener("contextmenu",function(ev){ev.preventDefault();if(gameState!=="play")return;var rect=canvas.getBoundingClientRect();var mx=ev.clientX-rect.left,my=ev.clientY-rect.top;for(var i=0;i<towers.length;i++){var t=towers[i];var dx=t.x-mx,dy=t.y-my;if(Math.sqrt(dx*dx+dy*dy)<20){var cost=40*t.level;if(gold>=cost&&t.level<3){gold-=cost;t.level++;t.damage+=4;t.range+=25;t.maxCd*=0.8}break}}});' +
        'var MAX_WAVE=5;' +
        'function waveSystem(dt){var cleared=true;for(var i=0;i<enemies.length;i++)if(enemies[i].alive)cleared=false;if(toSpawn===0&&cleared){restTimer-=dt;if(restTimer<=0){wave++;if(wave>MAX_WAVE){gameState="won";return}toSpawn=4+wave*2;restTimer=5}}else if(toSpawn>0){spawnGap-=dt;if(spawnGap<=0){if(wave===MAX_WAVE&&toSpawn===1){enemies.push(makeEnemy(600,40,200,true))}else{enemies.push(makeEnemy(20+wave*8,70+wave*4,5+wave*2))}toSpawn--;spawnGap=0.8}}}' +
        // Step 6: user writes defeat + victory + restart
        RESTART_KEY +
        'function loop(ts){var dt=(ts-lastTime)/1000;if(dt>0.05)dt=0.05;lastTime=ts;' +
        'if(gameState==="play"){' +
        'waveSystem(dt);moveEnemies(dt);fireTowers(dt);moveBullets(dt);',
        cppToJs(u),
        '}' +
        DRAW_BG + 'drawPath();drawTowers();drawEnemies();drawBullets();drawHud();' +
        // draw end screens
        'if(gameState==="won"){ctx.fillStyle="#4ade80";ctx.font="bold 36px monospace";ctx.textAlign="center";ctx.fillText("VICTORY!",300,180);ctx.font="18px monospace";ctx.fillStyle="#fff";ctx.fillText("Boss defeated! Press R to restart",300,220)}' +
        'if(gameState==="lost"){ctx.fillStyle="#ef4444";ctx.font="bold 36px monospace";ctx.textAlign="center";ctx.fillText("DEFEAT",300,180);ctx.font="18px monospace";ctx.fillStyle="#fff";ctx.fillText("Wave "+wave+" - Press R to restart",300,220)}' +
        'requestAnimationFrame(loop)}requestAnimationFrame(loop);'
      
      )
    }
  },

  steps: [
    {
      num: 1,
      title: 'Towers Open Fire',
      goal: 'Make towers spawn bullets at the nearest enemy on a cooldown timer. Click the canvas to place towers.',
      checkpoint: 'Placed towers should fire bullets at nearby enemies on a timer, and clicking empty ground still builds.',
      engine: {
        name: 'C++17 with SFML',
        file: 'tower.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open tower.cpp in C++17 with SFML.',
          'Find the code that does: Write the tower firing loop with cooldown.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Make towers spawn bullets at the nearest enemy on a cooldown timer. Click the canvas to place towers.'
        ],
        check: 'Make towers spawn bullets at the nearest enemy on a cooldown timer. Click the canvas to place towers.'
      },
      points: [
        'Each tower has a <code>float cooldown</code> that counts down by <code>dt</code> every frame',
        'When cooldown hits zero AND <code>nearestInRange(t)</code> returns a target, push a new bullet',
        'The bullet copies the tower\'s position, target pointer, speed 340, and the tower\'s damage',
        'Reset the cooldown to 0.7 seconds after each shot  -  in real C++ you would use <code>sf::Clock</code>'
      ],
      challenge: '⚙️ Write the tower firing loop with cooldown:',
      starter: '// Each tower counts down and fires\nfor (auto& t : towers) {\n    t.cooldown -= ___;\n    if (t.cooldown <= 0) {\n        Enemy* target = nearestInRange(t);\n        if (target) {\n            bullets.push_back({ t.x, t.y,\n                target, 340, t.___ });\n            t.cooldown = ___;\n        }\n    }\n}',
      solution: '// Each tower counts down and fires\nfor (auto& t : towers) {\n    t.cooldown -= dt;\n    if (t.cooldown <= 0) {\n        Enemy* target = nearestInRange(t);\n        if (target) {\n            bullets.push_back({ t.x, t.y,\n                target, 340, t.damage });\n            t.cooldown = 0.7;\n        }\n    }\n}',
      checks: ['cooldown', 'dt', 'nearestinrange', 'damage', '0.7'],
      height: 260,
      fills: {
        text: 'A tower may fire when its ___ reaches zero AND nearestInRange returns a target instead of ___.',
        answers: ['cooldown', 'nullptr']
      },
      quiz: {
        question: 'Why does the cooldown only reset when a shot is actually fired?',
        options: [
          'To save memory',
          'So a tower with no targets fires the INSTANT one appears, rather than being mid-cooldown for nothing',
          'Cooldowns cannot reset twice'
        ],
        correct: 1
      }
    },
    {
      num: 2,
      title: 'Homing Bullets',
      goal: 'Bullets home in on their target, deal damage on hit, and pay gold bounties on kills.',
      checkpoint: 'Bullets should curve toward their target, damage it on contact, and award gold when it dies.',
      engine: {
        name: 'C++17 with SFML',
        file: 'tower.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open tower.cpp in C++17 with SFML.',
          'Find the code that does: Write the bullet homing, damage, and bounty logic.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Bullets home in on their target, deal damage on hit, and pay gold bounties on kills.'
        ],
        check: 'Bullets home in on their target, deal damage on hit, and pay gold bounties on kills.'
      },
      points: [
        'Each frame: normalise <code>(target.pos - bullet.pos)</code> and move by <code>speed * dt</code>',
        'Within 8 px of the target: apply <code>b.damage</code> to the enemy\'s hp, mark bullet dead',
        'When enemy hp drops to zero: set <code>alive = false</code> and <code>gold += bounty</code>',
        'If the bullet\'s target is already dead, kill the bullet too  -  its pointer is stale and dangerous'
      ],
      challenge: '⚙️ Write the bullet homing, damage, and bounty logic:',
      starter: '// Move bullets toward their target\nfor (auto& b : bullets) {\n    if (!b.target->alive) { b.dead = true; continue; }\n    float dx = b.target->x - b.x;\n    float dy = b.target->y - b.y;\n    float len = std::sqrt(dx*dx + dy*dy);\n    if (len < 8) {\n        b.target->hp -= b.___;\n        if (b.target->hp <= ___) {\n            b.target->alive = false;\n            gold += b.target->___;\n        }\n        b.dead = true;\n    } else {\n        b.x += dx/len * b.speed * dt;\n        b.y += dy/len * b.speed * dt;\n    }\n}',
      solution: '// Move bullets toward their target\nfor (auto& b : bullets) {\n    if (!b.target->alive) { b.dead = true; continue; }\n    float dx = b.target->x - b.x;\n    float dy = b.target->y - b.y;\n    float len = std::sqrt(dx*dx + dy*dy);\n    if (len < 8) {\n        b.target->hp -= b.damage;\n        if (b.target->hp <= 0) {\n            b.target->alive = false;\n            gold += b.target->bounty;\n        }\n        b.dead = true;\n    } else {\n        b.x += dx/len * b.speed * dt;\n        b.y += dy/len * b.speed * dt;\n    }\n}',
      checks: ['damage', 'bounty', 'alive', 'dead', 'sqrt'],
      height: 340,
      fills: {
        text: 'Normalising the direction vector means dividing by its ___. A dead target\'s pointer is ___ to chase.',
        answers: ['length', 'dangerous']
      },
      quiz: {
        question: 'Why must a bullet die when its target dies?',
        options: [
          'Bullets are expensive',
          'Its target pointer now refers to a dead enemy  -  chasing it is meaningless and using it after removal is dangerous',
          'SFML limits bullets'
        ],
        correct: 1
      }
    },
    {
      num: 3,
      title: 'The Wave System',
      goal: 'Spawn enemies in numbered waves with growing difficulty, separated by rest periods.',
      checkpoint: 'Enemies should arrive in numbered waves, with a short rest between each and a wave label on screen.',
      engine: {
        name: 'C++17 with SFML',
        file: 'tower.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open tower.cpp in C++17 with SFML.',
          'Find the code that does: Write the wave spawning system.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Spawn enemies in numbered waves with growing difficulty, separated by rest periods.'
        ],
        check: 'Spawn enemies in numbered waves with growing difficulty, separated by rest periods.'
      },
      points: [
        'Wave state: <code>int wave, toSpawn</code>, a spawn-gap timer (0.8 s), and a between-waves rest (5 s)',
        'Wave n spawns <code>4 + n*2</code> enemies with hp <code>20 + n*8</code> and speed <code>70 + n*4</code>',
        'All spawned AND all dead or escaped? Start the rest timer, then advance to the next wave',
        'The rest period is where TD strategy lives  -  players spend bounty gold on new towers and upgrades'
      ],
      challenge: '⚙️ Write the wave spawning system:',
      starter: '// Wave director\nif (toSpawn == 0 && enemiesCleared) {\n    restTimer -= dt;\n    if (restTimer <= 0) {\n        wave++;\n        toSpawn = 4 + wave * ___;\n        restTimer = ___;\n    }\n} else if (toSpawn > 0) {\n    spawnGap -= dt;\n    if (spawnGap <= 0) {\n        int hp = 20 + wave * ___;\n        float speed = 70 + wave * 4;\n        enemies.push_back(makeEnemy(hp, speed, 5+wave*2));\n        toSpawn--;\n        spawnGap = ___;\n    }\n}',
      solution: '// Wave director\nif (toSpawn == 0 && enemiesCleared) {\n    restTimer -= dt;\n    if (restTimer <= 0) {\n        wave++;\n        toSpawn = 4 + wave * 2;\n        restTimer = 5;\n    }\n} else if (toSpawn > 0) {\n    spawnGap -= dt;\n    if (spawnGap <= 0) {\n        int hp = 20 + wave * 8;\n        float speed = 70 + wave * 4;\n        enemies.push_back(makeEnemy(hp, speed, 5+wave*2));\n        toSpawn--;\n        spawnGap = 0.8;\n    }\n}',
      checks: ['tospawn', 'wave', 'resttimer', '0.8'],
      height: 320,
      fills: {
        text: 'Wave n spawns 4 + n*___ enemies with a ___ second gap between them, followed by a 5 second rest before the next wave.',
        answers: ['2', '0.8']
      },
      quiz: {
        question: 'The rest period between waves exists so players can:',
        options: [
          'Get snacks',
          'Spend their bounty gold, build and upgrade between assaults  -  tension, release, decision is the TD loop',
          'Let the CPU cool down'
        ],
        correct: 1
      }
    },
    {
      num: 4,
      title: 'Tower Upgrades',
      goal: 'Right-click a tower to upgrade it: more damage, wider range, faster firing.',
      checkpoint: 'Right-click a tower and it should upgrade: more damage, a wider range circle and faster shots.',
      engine: {
        name: 'C++17 with SFML',
        file: 'tower.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open tower.cpp in C++17 with SFML.',
          'Find the code that does: Write the upgrade logic (runs on right-click near tower t).',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Right-click a tower to upgrade it: more damage, wider range, faster firing.'
        ],
        check: 'Right-click a tower to upgrade it: more damage, wider range, faster firing.'
      },
      points: [
        'Tower gains <code>int level = 1</code>. Right-click within 20 px of a tower to upgrade it',
        'Cost: <code>40 * level</code> gold. Effects: damage +4, range +25, cooldown * 0.8',
        'Max level 3  -  show level pips on the tower and deepen its colour each level',
        'Strategy: three level-1 towers or one level-3? Focused fire usually wins  -  let players discover it'
      ],
      challenge: '⚙️ Write the upgrade logic (runs on right-click near tower t):',
      starter: '// Upgrade tower t on right-click\nint cost = 40 * t.___;\nif (gold >= cost && t.level < ___) {\n    gold -= cost;\n    t.level++;\n    t.damage += ___;\n    t.range  += 25;\n    t.maxCd *= ___;\n}',
      solution: '// Upgrade tower t on right-click\nint cost = 40 * t.level;\nif (gold >= cost && t.level < 3) {\n    gold -= cost;\n    t.level++;\n    t.damage += 4;\n    t.range  += 25;\n    t.maxCd *= 0.8;\n}',
      checks: ['level', 'gold', 'damage', '0.8'],
      height: 220,
      fills: {
        text: 'Multiplying cooldown by 0.8 means each upgrade makes the tower fire ___% faster. The maximum level is ___.',
        answers: ['20', '3']
      },
      quiz: {
        question: 'Multiplying cooldown by 0.8 per level (instead of subtracting a fixed amount) means:',
        options: [
          'Upgrades get weaker',
          'Compounding: 0.7s then 0.56s then 0.45s  -  each level stays a meaningful % boost without ever hitting zero',
          'The tower jams'
        ],
        correct: 1
      }
    },
    {
      num: 5,
      title: 'The Boss Wave',
      goal: 'Wave 5 spawns a boss: massive HP, slow speed, instant defeat if it escapes.',
      checkpoint: 'Wave 5 should bring one large, slow boss. Let it escape and you lose instantly.',
      engine: {
        name: 'C++17 with SFML',
        file: 'tower.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open tower.cpp in C++17 with SFML.',
          'Find the code that does: Write the boss spawn logic (runs when spawning each enemy).',
          'Type the same code from the canvas into the file.',
          'Run the project and check: Wave 5 spawns a boss: massive HP, slow speed, instant defeat if it escapes.'
        ],
        check: 'Wave 5 spawns a boss: massive HP, slow speed, instant defeat if it escapes.'
      },
      points: [
        'Enemy gains <code>bool isBoss = false</code> to distinguish boss from regular enemies',
        'The last spawn of the final wave is a boss: hp 600, speed 40, bounty 200, drawn larger with a purple tint',
        'Boss health bar: red background + green fill scaled by <code>hp / maxHp</code>, floating above',
        'Boss escapes: <code>lives = 0</code>, instant defeat. Boss dies: VICTORY!'
      ],
      challenge: '⚙️ Write the boss spawn logic (runs when spawning each enemy):',
      starter: '// Spawn logic inside the wave system\nif (wave == MAX_WAVE && toSpawn == 1) {\n    // Last spawn of the final wave = BOSS\n    enemies.push_back(\n        makeEnemy(___, 40, ___, true));\n} else {\n    int hp = 20 + wave * 8;\n    float speed = 70 + wave * ___;\n    enemies.push_back(\n        makeEnemy(hp, speed, 5+wave*2));\n}',
      solution: '// Spawn logic inside the wave system\nif (wave == MAX_WAVE && toSpawn == 1) {\n    // Last spawn of the final wave = BOSS\n    enemies.push_back(\n        makeEnemy(600, 40, 200, true));\n} else {\n    int hp = 20 + wave * 8;\n    float speed = 70 + wave * 4;\n    enemies.push_back(\n        makeEnemy(hp, speed, 5+wave*2));\n}',
      checks: ['600', '200', 'true', 'max_wave'],
      height: 260,
      fills: {
        text: 'The boss has ___ hp but only speed 40. If it escapes, lives drops instantly to ___.',
        answers: ['600', '0']
      },
      quiz: {
        question: 'A good final boss tests:',
        options: [
          'Reaction speed only',
          'Everything the game taught  -  economy, placement, upgrades. A slow tank is an exam on total damage output',
          'The pause button'
        ],
        correct: 1
      }
    },
    {
      num: 6,
      title: 'Victory, Defeat & Restart',
      goal: 'End the game on defeat or victory, show the result, and let the player restart with R.',
      checkpoint: 'Clearing every wave shows a victory screen. Losing shows defeat. Press R to restart.',
      engine: {
        name: 'C++17 with SFML',
        file: 'tower.cpp',
        intro: 'The reference project is the finished game. Open it to compare after each step.',
        do: [
          'Open tower.cpp in C++17 with SFML.',
          'Find the code that does: Write the defeat check and victory/restart state logic.',
          'Type the same code from the canvas into the file.',
          'Run the project and check: End the game on defeat or victory, show the result, and let the player restart with R.'
        ],
        check: 'End the game on defeat or victory, show the result, and let the player restart with R.'
      },
      points: [
        'DEFEAT when <code>lives <= 0</code>  -  freeze gameplay, show wave reached',
        'VICTORY when the boss dies and all waves are cleared  -  you built the whole game!',
        'Press R to restart: reset all arrays, gold, lives, wave counters, and set state back to "play"',
        'This is the same state-machine pattern you would use with <code>enum GameState</code> in real C++'
      ],
      challenge: '⚙️ Write the defeat check and victory/restart state logic:',
      starter: '// Check for defeat\nif (lives <= ___) {\n    gameState = "___";\n}\n\n// Check for victory (all waves done,\n// no enemies alive)\nif (wave > MAX_WAVE) {\n    bool cleared = true;\n    for (auto& e : enemies)\n        if (e.alive) cleared = false;\n    if (cleared)\n        gameState = "___";\n}',
      solution: '// Check for defeat\nif (lives <= 0) {\n    gameState = "lost";\n}\n\n// Check for victory (all waves done,\n// no enemies alive)\nif (wave > MAX_WAVE) {\n    bool cleared = true;\n    for (auto& e : enemies)\n        if (e.alive) cleared = false;\n    if (cleared)\n        gameState = "won";\n}',
      checks: ['lives', 'lost', 'won', 'gamestate'],
      height: 280,
      fills: {
        text: 'In C++ you would typically use an ___ for game states instead of strings. The R key triggers a full ___ of all game variables.',
        answers: ['enum', 'reset']
      },
      quiz: {
        question: 'Which pattern from this tower defence appears in almost every commercial game?',
        options: [
          'The winding path shape',
          'The state machine (PLAY / WON / LOST) with reset  -  every game has states and transitions between them',
          'The exact gold amounts'
        ],
        correct: 1
      }
    }
  ]
};
