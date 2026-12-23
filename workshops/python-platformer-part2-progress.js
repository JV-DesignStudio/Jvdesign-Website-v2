(function(){
  var KEY='jvds-python-platformer-part2-v1',TOTAL=6;
  function load(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}}
  function save(d){localStorage.setItem(KEY,JSON.stringify(d))}
  function refresh(){
    var d=load(),done=0;
    document.querySelectorAll('.step-check').forEach(function(cb,i){
      var k='s'+(i+1);cb.checked=!!d[k];if(d[k])done++;
    });
    var pct=Math.round(done/TOTAL*100);
    var bar=document.querySelector('.progress-fill');if(bar)bar.style.width=pct+'%';
    var txt=document.querySelector('.progress-text');if(txt)txt.textContent=done+'/'+TOTAL+' steps';
    if(done===TOTAL){var f=document.getElementById('wsFinish');if(f)f.hidden=false;}
  }
  document.addEventListener('DOMContentLoaded',function(){
    document.querySelectorAll('.step-check').forEach(function(cb,i){
      cb.addEventListener('change',function(){var d=load();d['s'+(i+1)]=cb.checked;save(d);refresh();});
    });
    document.querySelectorAll('.gs-quiz-form').forEach(function(form){
      form.addEventListener('change',function(){
        var radios=form.querySelectorAll('input[type=radio]');
        radios.forEach(function(r){
          var li=r.closest('li');if(!li)return;
          li.classList.remove('correct','wrong');
          if(r.checked)li.classList.add(r.dataset.correct==='true'?'correct':'wrong');
        });
      });
    });
    var resetBtn=document.querySelector('.progress-reset');
    if(resetBtn)resetBtn.addEventListener('click',function(){localStorage.removeItem(KEY);refresh();});
    refresh();
  });
})();
