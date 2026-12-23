window.WORKSHOP_KEY='jvds-my-first-3d-prints-fidget-toy-v2';
(function(){
var c=document.getElementById('tolCanvas');
if(!c)return;
var ctx=c.getContext('2d');
var slider=document.getElementById('tolSlider');
var valEl=document.getElementById('tolValue');
var statusEl=document.getElementById('tolStatus');
var W=c.width,H=c.height;
var cx=W/2,cy=H/2+10;

function draw(clearance){
  ctx.clearRect(0,0,W,H);
  var axleR=20,wallT=22;
  var gap=clearance*12;
  var rotorInner=axleR+gap;
  var rotorOuter=rotorInner+wallT;

  ctx.beginPath();
  ctx.arc(cx,cy,rotorOuter,0,Math.PI*2);
  ctx.fillStyle='#a855f7';
  ctx.fill();

  if(gap>0){
    ctx.beginPath();
    ctx.arc(cx,cy,rotorInner,0,Math.PI*2);
    ctx.fillStyle='rgba(74,222,128,.15)';
    ctx.fill();
    ctx.strokeStyle='#4ade80';
    ctx.lineWidth=1.5;
    ctx.setLineDash([4,3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.beginPath();
  ctx.arc(cx,cy,axleR,0,Math.PI*2);
  ctx.fillStyle='#60a5fa';
  ctx.fill();

  if(gap<=0){
    ctx.beginPath();
    ctx.arc(cx,cy,axleR,0,Math.PI*2);
    ctx.strokeStyle='#f87171';
    ctx.lineWidth=2;
    ctx.setLineDash([3,3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for(var a=0;a<3;a++){
    var angle=(a*120-90)*Math.PI/180;
    var armLen=rotorOuter+28;
    var ex=cx+Math.cos(angle)*armLen;
    var ey=cy+Math.sin(angle)*armLen;
    ctx.beginPath();
    ctx.moveTo(cx+Math.cos(angle)*rotorOuter,cy+Math.sin(angle)*rotorOuter);
    ctx.lineTo(ex,ey);
    ctx.strokeStyle='#a855f7';
    ctx.lineWidth=16;
    ctx.lineCap='round';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex,ey,12,0,Math.PI*2);
    ctx.fillStyle='#7c3aed';
    ctx.fill();
  }

  ctx.font='bold 10px JetBrains Mono,monospace';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  var la=45*Math.PI/180;
  var midR=(rotorInner+rotorOuter)/2;
  ctx.fillStyle='rgba(255,255,255,.7)';
  ctx.fillText('wall',cx+Math.cos(la)*midR,cy+Math.sin(la)*midR-6);
  ctx.fillText('1.2mm',cx+Math.cos(la)*midR,cy+Math.sin(la)*midR+6);

  if(gap>2){
    var gapR=(axleR+rotorInner)/2;
    ctx.fillStyle='#4ade80';
    ctx.fillText(clearance.toFixed(1)+'mm',cx+Math.cos(-la)*gapR,cy+Math.sin(-la)*gapR);
  }

  ctx.fillStyle='rgba(255,255,255,.5)';
  ctx.fillText('axle',cx,cy);
  ctx.font='bold 11px Inter,sans-serif';
  ctx.fillStyle='rgba(255,255,255,.35)';
  ctx.fillText('Cross-section view',W/2,16);
}

function update(){
  var step=parseInt(slider.value,10);
  var mm=step*0.05;
  valEl.textContent=mm.toFixed(1);
  draw(mm);
  if(mm===0){
    statusEl.textContent='Parts overlap - will not spin';
    statusEl.className='tol-status fail';
  }else if(mm<0.3){
    statusEl.textContent='Tight fit - may bind after printing';
    statusEl.className='tol-status warn';
  }else{
    statusEl.textContent='Good clearance - spins freely';
    statusEl.className='tol-status ok';
  }
}

slider.addEventListener('input',update);
update();
})();