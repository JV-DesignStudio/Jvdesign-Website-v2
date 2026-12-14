(function () {
  if (!/^\/workshops\/[^/]+\.html$/.test(location.pathname)) return;
  var params = new URLSearchParams(location.search);
  var raw = params.get('step');
  var n = parseInt(raw, 10);
  if (!n) {
    var match = (location.hash || '').match(/^#card-(\d+)$/);
    if (match) n = parseInt(match[1], 10);
  }
  if (!n) return;

  function addNote() {
    var panel = document.getElementById('stepsPanel');
    if (!panel || document.getElementById('pitPassHandoff')) return;
    var parts = { 4: ['jump', 'jump'], 5: ['coin', 'coin'], 6: ['win', 'finish'] };
    var part = parts[n] || ['Pit Pass part', ''];
    var pass = {};
    try { pass = JSON.parse(window.localStorage.getItem('jvds_pit_pass') || '{}') || {}; } catch (error) { pass = {}; }
    var done = pass[part[1]] === true;
    var note = document.createElement('p');
    note.id = 'pitPassHandoff';
    note.className = 'cw-pitpass-note';
    note.setAttribute('role', 'status');
    note.innerHTML = done
      ? 'Pit Pass handoff: you already wired the ' + part[0] + ' on the hub. Build it here, then change one thing. <a href="../pages/workshop.html#try-the-loop">Back to the Pit Pass &rarr;</a>'
      : 'Pit Pass handoff: this is the ' + part[0] + ' part. Build it here, then change one thing. <a href="../pages/workshop.html#try-the-loop">Open the Pit Pass &rarr;</a>';
    panel.parentNode.insertBefore(note, panel);
  }

  function focusStep() {
    var card = document.getElementById('card-' + n);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var editor = card.querySelector('textarea');
    if (editor) {
      window.setTimeout(function () {
        try { editor.focus({ preventScroll: true }); } catch (error) { /* no-op */ }
      }, 220);
    }
  }

  function apply() {
    if (!window.CW || typeof window.CW.goToStep !== 'function') return false;
    if (!window.CW.goToStep(n)) return false;
    addNote();
    window.setTimeout(focusStep, 80);
    return true;
  }

  if (apply()) return;
  document.addEventListener('DOMContentLoaded', apply, { once: true });
  window.addEventListener('load', apply, { once: true });
  window.setTimeout(apply, 900);
})();
