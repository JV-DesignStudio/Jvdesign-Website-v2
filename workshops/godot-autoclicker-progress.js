(function(){
  var KEY = 'jvds-godot-autoclicker-v1';
  var TOTAL = 7;
  var fill = document.getElementById('gsProgressFill');
  var count = document.getElementById('gsProgressCount');
  var jumps = document.querySelectorAll('.gs-jump a');

  function load(){
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){ return {}; }
  }
  function save(d){ try { localStorage.setItem(KEY, JSON.stringify(d)); } catch(e){} }
  function update(){
    var d = load(), n = 0;
    for(var i = 1; i <= TOTAL; i++) if(d['step-' + i]) n++;
    if(fill) fill.style.width = (n / TOTAL * 100) + '%';
    if(count) count.textContent = n + ' / ' + TOTAL + ' steps done';
    var track = fill ? fill.parentElement : null;
    if(track) track.setAttribute('aria-valuenow', n);
    jumps.forEach(function(a, idx){
      if(d['step-' + (idx + 1)]) a.classList.add('is-done');
      else a.classList.remove('is-done');
    });
    document.querySelectorAll('.gs-stage').forEach(function(stage){
      var s = stage.dataset.step;
      if(d['step-' + s]) stage.classList.add('is-done');
      else stage.classList.remove('is-done');
    });
  }
  document.querySelectorAll('[data-step-check]').forEach(function(cb){
    var d = load(), s = cb.dataset.stepCheck;
    cb.checked = !!d['step-' + s];
    cb.addEventListener('change', function(){
      var d = load();
      d['step-' + s] = cb.checked;
      save(d);
      update();
    });
  });
  var reset = document.getElementById('gsProgressReset');
  if(reset) reset.addEventListener('click', function(){
    try { localStorage.removeItem(KEY); } catch(e){}
    document.querySelectorAll('[data-step-check]').forEach(function(cb){ cb.checked = false; });
    update();
  });

  /* Quiz handler */
  document.querySelectorAll('.gs-checkpoint').forEach(function(cp){
    var answer = cp.dataset.answer;
    var fb = cp.querySelector('.gs-quiz-fb');
    cp.querySelectorAll('input[type="radio"]').forEach(function(r){
      r.addEventListener('change', function(){
        if(r.value === answer){
          fb.textContent = 'Correct!';
          fb.className = 'gs-quiz-fb ok';
          cp.classList.add('is-solved');
        } else {
          fb.textContent = 'Not quite. Try again.';
          fb.className = 'gs-quiz-fb bad';
        }
      });
    });
  });

  update();
})();
