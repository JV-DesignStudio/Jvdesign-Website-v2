/* JVDSCert: path-certificate support (A800). Pure helpers are exposed for tests. */
window.JVDSCert = {
 parse: function(search) {
  var q = new URLSearchParams(search || '');
  var items = (q.get('items') || '').split(',').map(function(s){ return s.trim(); }).filter(Boolean);
  return { title: q.get('title') || '', name: q.get('name') || '', path: q.get('path') || '', items: items };
 },
 resolve: function(params, paths, workshops) {
  var byId = {};
  (workshops || []).forEach(function(w){ byId[w.id] = w; });
  var path = null;
  (paths || []).forEach(function(p){ if (p.id === params.path) path = p; });
  var certTitle = params.title;
  var items = params.items.slice();
  if (path) {
   if (path.certificate) certTitle = path.certificate;
   if (!params.items.length) {
    path.levels.forEach(function(l){ (l.workshops || []).forEach(function(w){ items.push(w); }); });
   }
  }
  var itemTitles = items.map(function(id){ return byId[id] ? byId[id].title : id; });
  return { name: params.name, title: certTitle, pathId: params.path, items: items, itemTitles: itemTitles };
 }
};
(function(){
 function $(id){ return document.getElementById(id); }
 var nameInput = $('certName');
 var seriesSelect = $('certSeries');
 var dateInput = $('certDate');
 var nameDisplay = $('certNameDisplay');
 var seriesDisplay = $('certSeriesDisplay');
 var dateDisplay = $('certDateDisplay');
 var itemsWrap = $('certItemsWrap');
 var itemsList = $('certItemsList');
 var statusEl = $('certStatus');
 var progressDisplay = $('certProgressDisplay');

 var pathsData = [];
 var workshopsData = [];

 /* Auto-fill today's date */
 var today = new Date();
 var yyyy = today.getFullYear();
 var mm = String(today.getMonth()+1).padStart(2,'0');
 var dd = String(today.getDate()).padStart(2,'0');
 if (dateInput) dateInput.value = yyyy+'-'+mm+'-'+dd;
 if (dateDisplay) dateDisplay.textContent = 'Date: '+dd+'/'+mm+'/'+yyyy;

 function renderItems(titles) {
  if (!itemsWrap || !itemsList) return;
  itemsList.innerHTML = '';
  titles.forEach(function(t){
   var li = document.createElement('li');
   li.textContent = t;
   itemsList.appendChild(li);
  });
  itemsWrap.hidden = titles.length === 0;
 }

 function applyParams(params, paths, workshops) {
  var data = window.JVDSCert.resolve(params, paths, workshops);
  var name = data.name;
  if (!name) { try { name = localStorage.getItem('jvds-player-name') || ''; } catch (e) { name = ''; } }
  if (name) {
   if (nameInput) nameInput.value = name;
   if (nameDisplay) nameDisplay.textContent = name;
  }
  if (data.title) {
   if (seriesDisplay) seriesDisplay.textContent = data.title;
   if (seriesSelect) {
    var match = Array.prototype.some.call(seriesSelect.options, function(o){ return o.value === data.title; });
    if (match) seriesSelect.value = data.title;
   }
  }
  renderItems(data.itemTitles);
  return data;
 }

 /* A2300: read what the learner has actually passed. player-profile folds
    per-workshop progress keys into one completedWorkshops ledger, so the
    certificate can depend on it instead of printing for anyone. */
 function completedSet() {
  var set = {};
  try {
   var pp = window.playerProfile;
   if (pp && typeof pp.syncWorkshopCompletions === 'function') { try { pp.syncWorkshopCompletions(); } catch (e) {} }
   var list = (pp && pp.state && Array.isArray(pp.state.completedWorkshops)) ? pp.state.completedWorkshops : [];
   list.forEach(function(id){ if (id) set[id] = true; });
  } catch (e) {}
  return set;
 }

 function normalizeEngine(s) {
  return String(s || '').toLowerCase().replace(/[\s\-_\/]+/g, '');
 }

 function courseFor(pathId, series) {
  if (pathId) {
   var p = null;
   pathsData.forEach(function(x){ if (x.id === pathId) p = x; });
   if (p) {
    var ids = [];
    (p.levels || []).forEach(function(l){
     (l.workshops || []).forEach(function(w){ if (ids.indexOf(w) === -1) ids.push(w); });
    });
    return { title: p.certificate || p.title || '', engine: p.engine || '', ids: ids };
   }
  }
  if (series) {
   var key = normalizeEngine(series);
   var ids2 = workshopsData.filter(function(w){ return normalizeEngine(w.engine) === key; }).map(function(w){ return w.id; });
   return { title: series, engine: series, ids: ids2 };
  }
  return { title: '', engine: '', ids: [] };
 }

 /* A2032: scan skill dimensions for the workshops in this course */
 function courseSkills(courseIds) {
  var d = { knowledge: 0, application: 0, independence: 0, independenceTotal: 0 };
  try {
   var keyToId = window.WORKSHOP_KEY_TO_ID || {};
   var idToKey = {};
   for (var k in keyToId) if (keyToId.hasOwnProperty(k)) idToKey[keyToId[k]] = k;
   courseIds.forEach(function(id) {
    var key = idToKey[id];
    if (!key) return;
    var w = null;
    try { w = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { w = null; }
    if (!w) return;
    if (Array.isArray(w.quizzesPassed)) d.knowledge += w.quizzesPassed.length;
    if (Array.isArray(w.fillsPassed)) d.knowledge += w.fillsPassed.length;
    if (Array.isArray(w.challengesPassed)) d.application += w.challengesPassed.length;
    if (typeof w.correctFirst === 'number') d.independence += w.correctFirst;
    if (typeof w.totalQuizzes === 'number') d.independenceTotal += w.totalQuizzes;
   });
  } catch (e) {}
  return d;
 }

 function renderSkillLine(dims) {
  var parts = [];
  if (dims.knowledge > 0) parts.push(dims.knowledge + ' concept check' + (dims.knowledge !== 1 ? 's' : '') + ' passed');
  if (dims.application > 0) parts.push(dims.application + ' code challenge' + (dims.application !== 1 ? 's' : '') + ' completed');
  if (dims.independenceTotal > 0) {
   var pct = Math.round(100 * dims.independence / dims.independenceTotal);
   parts.push(pct + '% first-try success');
  }
  return parts.length ? 'Demonstrated skill: ' + parts.join(', ') + '.' : '';
 }

 function updateStatus(course, done, total, complete) {
  var known = total > 0;
  var msg = '', cls = '';
  if (!known) {
   msg = 'No tested steps found for this course on this device yet. Finish a workshop and its passed steps will appear here.';
   cls = 'is-incomplete';
  } else if (complete) {
   msg = 'All ' + total + ' workshops in this course are finished. Ready to print.';
   cls = 'is-complete';
  } else {
   msg = 'Incomplete: ' + done + ' of ' + total + ' workshops finished. This certificate lists only the steps you have actually passed.';
   cls = 'is-incomplete';
  }
  // A2032: append demonstrated skill line
  var dims = courseSkills(course.ids || []);
  var skillLine = renderSkillLine(dims);
  if (skillLine) msg += ' ' + skillLine;
  var skillEl = $('certSkillLine');
  if (skillEl) { skillEl.textContent = skillLine; skillEl.hidden = !skillLine; }
  if (statusEl) {
   statusEl.hidden = false;
   statusEl.className = 'cert-status no-print ' + cls;
   statusEl.textContent = msg;
  }
  if (progressDisplay) {
   if (known) {
    progressDisplay.hidden = false;
    progressDisplay.textContent = 'Completed ' + done + ' of ' + total + ' workshops in this course.';
   } else {
    progressDisplay.hidden = true;
    progressDisplay.textContent = '';
   }
  }
 }

 function applyProgress(course, params) {
  if (course && course.engine && seriesSelect) {
   var m = Array.prototype.some.call(seriesSelect.options, function(o){ return o.value === course.engine; });
   if (m) seriesSelect.value = course.engine;
  }
  if (course && course.title && seriesDisplay) seriesDisplay.textContent = course.title;

  var set = completedSet();
  var byId = {};
  workshopsData.forEach(function(w){ byId[w.id] = w; });

  var fromProfile = course.ids.filter(function(id){ return set[id]; });
  var fallback = (params && params.items && params.items.length) ? params.items : [];
  var useIds = fromProfile.length ? fromProfile : fallback;

  var titles = useIds.map(function(id){
   var w = byId[id];
   if (!w) return id;
   return (set[id] && w.steps) ? (w.title + ' (' + w.steps + ' tested steps)') : w.title;
  });
  renderItems(titles);

  var total = course.ids.length || useIds.length;
  var done = useIds.length;
  updateStatus(course, done, total, total > 0 && done >= total);
 }

 function fetchJSON(url) {
  if (typeof fetch !== 'function') return Promise.resolve([]);
  return fetch(url).then(function(r){ return r.json(); }).catch(function(){ return []; });
 }

 /* Prefill the learner name from this device, so a returning learner does not
    retype it. The certificate still prints for anyone who types a name. */
 try { if (nameInput && !nameInput.value) { var saved = localStorage.getItem('jvds-player-name'); if (saved) { nameInput.value = saved; if (nameDisplay) nameDisplay.textContent = saved; } } } catch (e) {}

 var params = window.JVDSCert.parse(window.location.search);
 var hadParams = !!(params.title || params.name || params.path || params.items.length);
 if (hadParams) applyParams(params, [], []);

 Promise.all([ fetchJSON('../content/paths.json'), fetchJSON('../content/workshops.json') ]).then(function(arr){
  pathsData = Array.isArray(arr[0]) ? arr[0] : [];
  workshopsData = Array.isArray(arr[1]) ? arr[1] : [];
  if (hadParams) applyParams(params, pathsData, workshopsData);
  if (params.path) {
   applyProgress(courseFor(params.path, null), params);
  } else if (!params.title) {
   applyProgress(courseFor(null, seriesSelect ? seriesSelect.value : ''), params);
  }
 });

 if (nameInput) nameInput.addEventListener('input', function(){
  if (nameDisplay) nameDisplay.textContent = nameInput.value || 'Your Name';
 });
 if (seriesSelect) seriesSelect.addEventListener('change', function(){
  if (seriesDisplay) seriesDisplay.textContent = seriesSelect.value;
  applyProgress(courseFor(null, seriesSelect.value), { items: [] });
 });
 if (dateInput) dateInput.addEventListener('change', function(){
  var d = new Date(dateInput.value+'T00:00:00');
  var dd2 = String(d.getDate()).padStart(2,'0');
  var mm2 = String(d.getMonth()+1).padStart(2,'0');
  if (dateDisplay) dateDisplay.textContent = 'Date: '+dd2+'/'+mm2+'/'+d.getFullYear();
 });
})();
