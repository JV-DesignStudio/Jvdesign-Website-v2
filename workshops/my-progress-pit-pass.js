(function () {
  var host = document.getElementById('pitPassProgress');
  if (!host) return;
  var link = document.getElementById('pitPassLink');
  var STOPS = [
    { id: 'jump', label: 'Jump', step: 4 },
    { id: 'coin', label: 'Coin', step: 5 },
    { id: 'finish', label: 'Win', step: 6 }
  ];
  var pass = {};
  try {
    pass = JSON.parse(window.localStorage.getItem('jvds_pit_pass') || '{}') || {};
  } catch (error) {
    pass = {};
  }
  var done = STOPS.filter(function (stop) { return pass[stop.id] === true; }).length;
  host.innerHTML = STOPS.map(function (stop) {
    var isDone = pass[stop.id] === true;
    var href = isDone ? 'scratch-platformer-workshop.html?step=' + stop.step : '../pages/workshop.html#try-the-loop';
    return '<a class="pit-pass-stamp' + (isDone ? ' is-done' : '') + '" href="' + href + '">' +
      '<span class="pit-pass-stamp-num">' + stop.step + '</span>' +
      '<strong>' + stop.label + '</strong>' +
      '<span class="pit-pass-stamp-state">' + (isDone ? 'Stamped' : 'Not yet') + '</span>' +
      '</a>';
  }).join('');
  var summary = document.createElement('p');
  summary.className = 'pit-pass-summary';
  if (done === STOPS.length) {
    var best = pass.best ? ' Best jump: pvy ' + pass.best.jump + ', gravity ' + pass.best.gravity + ', peak ' + pass.best.peak + ' px.' : '';
    summary.textContent = 'Pass complete. Three stamps. Build it in the workshop or tune the jump in the lab.' + best;
  } else if (done) {
    var next = STOPS.filter(function (stop) { return pass[stop.id] !== true; })[0];
    summary.textContent = done + ' of 3 stamps. Next stop: ' + next.label + '.';
  } else {
    summary.textContent = 'No stamps yet. Start with the jump.';
  }
  host.parentNode.insertBefore(summary, link);
  if (link) {
    link.textContent = done === STOPS.length ? 'Open the Pit Pass lab \u2192' : (done ? 'Finish the Pit Pass \u2192' : 'Start the Pit Pass \u2192');
    link.href = '../pages/workshop.html#try-the-loop';
  }
})();
