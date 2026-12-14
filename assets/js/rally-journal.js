(function () {
  'use strict';

  var body = document.getElementById('journal-body');
  var pre = document.getElementById('journal-markdown');
  var copyBtn = document.getElementById('journal-copy');
  var printBtn = document.getElementById('journal-print');
  var refreshBtn = document.getElementById('journal-refresh');
  var status = document.getElementById('journal-status');
  var dateEl = document.getElementById('journal-date');
  if (!body || !pre || !copyBtn) return;

  var STORE = 'jvds_rally_explain_v1';
  var LABELS = {
    1: 'Stage design',
    2: 'Low-poly car',
    3: 'Engine force',
    4: 'Handbrake',
    5: 'Camera rig',
    6: 'The sprint'
  };

  function escapeHtml(text) {
    return String(text).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function readTune() {
    var source = document.getElementById('tune-source');
    var out = {};
    if (!source) return out;
    String(source.value).split(/\r?\n/).forEach(function (line) {
      var match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*(?::=|=)\s*(-?\d+(?:\.\d+)?)/);
      if (match) out[match[1]] = match[2];
    });
    return out;
  }

  function readAnswers() {
    try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (error) { return {}; }
  }

  function garage() {
    var total = document.querySelectorAll('.garage-card[data-challenge], .garage-card[data-fill], .garage-card[data-signals]').length;
    var solved = document.querySelectorAll('.garage-card.solved').length;
    return { solved: solved, total: total };
  }

  function setStatus(text, kind) {
    if (!status) return;
    status.textContent = text;
    status.className = 'journal-status' + (kind ? ' ' + kind : '');
  }

  function build() {
    var tune = readTune();
    var answers = readAnswers();
    var stats = garage();
    var date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    if (dateEl) dateEl.textContent = date;

    var md = '# My Low-Poly Rally build\n\n';
    md += '## My car\n';
    ['mass', 'engine_power', 'brake_power', 'reverse_power', 'handbrake_grip', 'base_grip'].forEach(function (key) {
      if (tune[key] !== undefined) md += '- ' + key + ': ' + tune[key] + '\n';
    });

    md += '\n## What I understand\n';
    var wrote = false;
    Object.keys(LABELS).forEach(function (step) {
      var answer = String(answers[step] || '').trim();
      if (answer) {
        md += '- ' + LABELS[step] + ': ' + answer + '\n';
        wrote = true;
      }
    });
    if (!wrote) md += '(No answers yet. Try the explain-it-back questions.)\n';

    md += '\n## Garage\n- ' + stats.solved + ' of ' + stats.total + ' challenges cleared\n';
    md += '\nBuilt with JVDesignStudio. Free to keep, change and share.\n';

    pre.querySelector('code').textContent = md;
    body.innerHTML = '<pre class="journal-md"><code>' + escapeHtml(md) + '</code></pre>';
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var field = document.createElement('textarea');
        field.value = text;
        field.style.cssText = 'position:fixed;top:-1000px;opacity:0';
        document.body.appendChild(field);
        field.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(field);
        if (ok) resolve(); else reject(new Error('copy failed'));
      } catch (error) { reject(error); }
    });
  }

  copyBtn.addEventListener('click', function () {
    var text = pre.querySelector('code').textContent;
    copyText(text).then(function () {
      setStatus('Copied. Paste it into your dev log.', 'good');
    }).catch(function () {
      pre.removeAttribute('hidden');
      setStatus('Select the text and copy it by hand.', 'bad');
    });
  });

  if (refreshBtn) refreshBtn.addEventListener('click', function () { build(); setStatus('Journal refreshed.', 'good'); });
  if (printBtn) printBtn.addEventListener('click', function () { build(); window.print(); });

  build();
})();
