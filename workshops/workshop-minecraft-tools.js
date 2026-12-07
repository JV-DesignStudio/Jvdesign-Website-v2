/* JVDesignStudio Minecraft workshop helpers
   Dependency-free enhancements for the Minecraft mod + datapack workshops:
   1. "Check my JSON" validator with an editable / paste area, saved edits,
      schema hints and common-fix tips.
   2. Finished-mod file tree with tickable, persisted rows, copy-path buttons,
      a progress counter and a downloadable checklist.
   3. Setup-check checklist that remembers ticks in localStorage.
   Loaded with defer on the relevant workshops so it never blocks the page. */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function codeText(el) {
    if (!el) return '';
    var clone = el.cloneNode(true);
    clone.querySelectorAll('.copy-btn,.code-copy,.copy,.copy-button,button').forEach(function (n) { n.remove(); });
    return clone.textContent || '';
  }

  function looksLikeJson(text) {
    var t = (text || '').replace(/^\s+/, '');
    return t.charAt(0) === '{' || t.charAt(0) === '[';
  }

  function locateError(text, message) {
    var pos = /position\s+(\d+)/i.exec(message);
    if (pos) {
      var p = parseInt(pos[1], 10);
      if (isNaN(p) || p < 0) p = 0;
      if (p > text.length) p = text.length;
      var before = text.slice(0, p);
      return { line: before.split('\n').length, column: p - before.lastIndexOf('\n'), pos: p };
    }
    var line = /line\s+(\d+)/i.exec(message);
    if (line) {
      var col = /column\s+(\d+)/i.exec(message);
      var lineNo = parseInt(line[1], 10);
      var colNo = col ? parseInt(col[1], 10) : null;
      var parts = text.split('\n');
      var at = 0;
      for (var i = 0; i < lineNo - 1 && i < parts.length; i++) at += parts[i].length + 1;
      if (colNo) at += colNo - 1;
      return { line: lineNo, column: colNo, pos: Math.min(at, text.length) };
    }
    return null;
  }

  function tidyMessage(message) {
    return String(message || '')
      .replace(/\s+in JSON at position[\s\S]*$/i, '')
      .replace(/\s+at line[\s\S]*$/i, '')
      .trim();
  }

  function jsonHint(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return '';
    if (obj.schemaVersion !== undefined && obj.id) return 'Looks like fabric.mod.json.';
    if (obj.pools) return 'Looks like a loot table.';
    if (obj.parent && obj.textures) return 'Looks like a model.';
    if (obj.type && (obj.pattern || obj.ingredients || obj.result || obj.key)) return 'Looks like a recipe.';
    if (obj.variants || obj.multipart) return 'Looks like a blockstate.';
    return '';
  }

  function analyzeJson(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { kind: '', missing: [] };
    var kind = '', missing = [];
    if (obj.schemaVersion !== undefined && obj.id) {
      kind = 'fabric.mod.json';
      ['schemaVersion', 'id', 'version', 'entrypoints'].forEach(function (k) { if (obj[k] === undefined) missing.push(k); });
    } else if (obj.pools) {
      kind = 'loot table';
      if (!Array.isArray(obj.pools)) missing.push('pools as a list');
    } else if (obj.parent || obj.textures || obj.elements) {
      kind = 'model';
      if (!obj.parent && !obj.textures && !obj.elements) missing.push('parent, textures or elements');
    } else if (obj.variants || obj.multipart) {
      kind = 'blockstate';
    } else if (obj.type && (obj.pattern || obj.ingredients || obj.result || obj.key)) {
      kind = 'recipe';
      if (obj.result === undefined) missing.push('result');
      if (obj.pattern !== undefined) {
        if (obj.key === undefined) missing.push('key');
      } else if (obj.ingredients === undefined) {
        missing.push('pattern or ingredients');
      }
    }
    return { kind: kind, missing: missing };
  }

  function errorTip(message, text) {
    var m = String(message || '');
    if (/[\u201C\u201D\u2018\u2019]/.test(text)) return ' Tip: replace the curly quotes with straight " quotes.';
    if (/Unexpected end of JSON input/i.test(m)) return ' Tip: a closing } or ] is missing.';
    if (/Expected double-quoted property name/i.test(m)) return ' Tip: check for a missing comma between entries, or a trailing comma before a closing } or ].';
    if (/Expected ',' or '[}\]]'/i.test(m)) return ' Tip: a comma is missing between two entries.';
    if (/Unexpected non-whitespace character/i.test(m)) return ' Tip: paste a complete object, not one line from the file.';
    if (/control character/i.test(m)) return ' Tip: a line break may be inside a string. Keep strings on one line.';
    return '';
  }

  function legacyCopy(text) {
    return new Promise(function (resolve) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
      resolve();
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function slug(value) {
    return String(value || '').split('/').filter(Boolean).pop().replace(/\.html?$/i, '') || 'minecraft';
  }

  function downloadText(filename, text) {
    try {
      var blob = new Blob([text], { type: 'text/markdown' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    } catch (e) {}
  }

  /* ---- 1. JSON validator ---- */
  function initJsonChecks() {
    var blocks = [];

    document.querySelectorAll('.code-wrap').forEach(function (wrap) {
      var body = wrap.querySelector('.code-body');
      if (!body) return;
      var text = codeText(body);
      if (looksLikeJson(text)) blocks.push({ anchor: wrap, text: text });
    });

    document.querySelectorAll('pre.code-block').forEach(function (pre) {
      var text = codeText(pre);
      if (looksLikeJson(text)) blocks.push({ anchor: pre, text: text });
    });

    blocks.forEach(function (block, index) {
      if (block.anchor.getAttribute('data-json-check') === 'ready') return;
      block.anchor.setAttribute('data-json-check', 'ready');

      var storeKey = 'jvds-json-edit:' + location.pathname + ':' + index;
      var example = block.text.replace(/\s+$/, '');
      var saved = null;
      try { saved = localStorage.getItem(storeKey); } catch (e) {}

      var box = document.createElement('div');
      box.className = 'callout tip json-check';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'json-check-btn';
      btn.textContent = 'Check my JSON';

      var out = document.createElement('span');
      out.className = 'json-check-result';
      out.setAttribute('role', 'status');
      out.setAttribute('aria-live', 'polite');

      var edit = document.createElement('details');
      edit.className = 'json-edit';
      var summary = document.createElement('summary');
      summary.textContent = 'Edit or paste your own JSON';
      var area = document.createElement('textarea');
      area.className = 'json-edit-area';
      area.setAttribute('aria-label', 'JSON editor');
      area.spellcheck = false;
      area.value = saved !== null ? saved : example;
      var reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'json-reset-btn';
      reset.textContent = 'Reset to example';
      reset.addEventListener('click', function () {
        area.value = example;
        try { localStorage.removeItem(storeKey); } catch (e) {}
        out.className = 'json-check-result';
        out.textContent = '';
      });

      var saveTimer = null;
      area.addEventListener('input', function () {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(function () {
          try { localStorage.setItem(storeKey, area.value); } catch (e) {}
        }, 300);
      });

      edit.appendChild(summary);
      edit.appendChild(area);
      edit.appendChild(reset);

      var useExample = document.createElement('button');
      useExample.type = 'button';
      useExample.className = 'json-use-example';
      useExample.textContent = 'Use example';
      useExample.addEventListener('click', function () {
        area.value = example;
        try { localStorage.removeItem(storeKey); } catch (e) {}
        btn.click();
      });

      box.appendChild(btn);
      box.appendChild(useExample);
      box.appendChild(out);
      box.appendChild(edit);
      block.anchor.insertAdjacentElement('afterend', box);

      btn.addEventListener('click', function () {
        var src = area.value;
        try {
          var parsed = JSON.parse(src);
          var hint = jsonHint(parsed);
          var analysis = analyzeJson(parsed);
          if (analysis.missing.length) {
            out.className = 'json-check-result warn';
            out.textContent = '\u2713 Valid JSON, but a ' + (analysis.kind || 'Minecraft JSON file') +
              ' usually needs: ' + analysis.missing.join(', ') + '.';
          } else {
            out.className = 'json-check-result ok';
            out.textContent = '\u2713 Valid JSON!' + (hint ? ' ' + hint : '');
          }
        } catch (err) {
          var message = (err && err.message) || String(err);
          var loc = locateError(src, message);
          out.className = 'json-check-result err';
          out.textContent = '\u2717 Invalid JSON' +
            (loc ? ' on line ' + loc.line + (loc.column ? ', column ' + loc.column : '') : '') +
            '. ' + tidyMessage(message) + errorTip(message, src);
          if (loc && loc.pos !== undefined) {
            try {
              area.focus();
              area.setSelectionRange(loc.pos, Math.min(loc.pos + 1, src.length));
            } catch (e) {}
          }
          box.classList.add('json-error-flash');
          setTimeout(function () { box.classList.remove('json-error-flash'); }, 1200);
        }
      });
    });
  }

  /* ---- 2. File tree ---- */
  function treeRowPaths(rows) {
    var stack = {};
    return rows.map(function (row) {
      var depth = parseInt(row.getAttribute('data-depth') || '0', 10);
      var el = row.querySelector('.folder,.file');
      var label = el ? el.textContent.trim() : '';
      var isFolder = !!el && el.classList.contains('folder');
      var parts = [];
      for (var d = 0; d < depth; d++) if (stack[d]) parts.push(stack[d]);
      var full = parts.slice(1).concat(label).join('/').replace(/\/+/g, '/');
      if (isFolder) {
        stack[depth] = label.replace(/\/$/, '');
        Object.keys(stack).forEach(function (k) { if (parseInt(k, 10) > depth) delete stack[k]; });
      }
      return full.replace(/\/$/, '');
    });
  }

  function initModTrees() {
    var KEY = 'jvds-mod-tree:' + location.pathname;
    document.querySelectorAll('.mod-tree').forEach(function (tree) {
      var rows = [].slice.call(tree.querySelectorAll('.mod-row'));
      if (!rows.length) return;
      var paths = treeRowPaths(rows);
      var saved = {};
      try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
      var checked = Array.isArray(saved.checked) ? saved.checked : [];
      var inputs = [];

      rows.forEach(function (row, index) {
        var label = paths[index] || ('row ' + index);
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'mod-check';
        cb.setAttribute('aria-label', 'Mark ' + label + ' done');
        cb.checked = checked.indexOf(index) !== -1;
        row.insertBefore(cb, row.firstChild);
        row.classList.toggle('mod-done', cb.checked);

        var copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'mod-copy';
        copy.textContent = 'Copy path';
        copy.setAttribute('aria-label', 'Copy path ' + label);
        row.appendChild(copy);

        cb.addEventListener('change', function () {
          row.classList.toggle('mod-done', cb.checked);
          persist();
        });
        copy.addEventListener('click', function () {
          copyText(label).then(function () {
            copy.textContent = 'Copied';
            setTimeout(function () { copy.textContent = 'Copy path'; }, 1200);
          });
        });
        inputs.push(cb);
      });

      var list = tree.querySelector('.mod-tree-list');
      var note = tree.querySelector('.mod-tree-note');
      var tools = document.createElement('div');
      tools.className = 'mod-tree-tools';
      var progress = document.createElement('span');
      progress.className = 'mod-tree-progress';
      var exportBtn = document.createElement('button');
      exportBtn.type = 'button';
      exportBtn.className = 'mod-export';
      exportBtn.textContent = 'Download checklist';
      var resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'mod-reset';
      resetBtn.textContent = 'Reset ticks';
      tools.appendChild(progress);
      tools.appendChild(exportBtn);
      tools.appendChild(resetBtn);
      if (note && note.parentNode) note.parentNode.insertBefore(tools, note.nextSibling);
      else if (list && list.parentNode) list.parentNode.insertBefore(tools, list);

      function updateProgress() {
        var count = inputs.filter(function (cb) { return cb.checked; }).length;
        var complete = count === inputs.length && count > 0;
        tree.classList.toggle('mod-tree--done', complete);
        progress.textContent = complete ? 'All ' + inputs.length + ' files ticked!'
          : count + ' of ' + inputs.length + ' files ticked';
        if (complete && !tree.getAttribute('data-complete')) {
          tree.setAttribute('data-complete', '1');
          try {
            window.dispatchEvent(new CustomEvent('jvds:mod-tree-complete', {
              detail: { page: location.pathname, files: paths }
            }));
          } catch (e) {}
        } else if (!complete) {
          tree.removeAttribute('data-complete');
        }
      }

      function persist() {
        var done = [];
        inputs.forEach(function (cb, i) { if (cb.checked) done.push(i); });
        try { localStorage.setItem(KEY, JSON.stringify({ checked: done })); } catch (e) {}
        updateProgress();
      }

      exportBtn.addEventListener('click', function () {
        var title = (document.title.split('|')[0] || 'Minecraft mod').trim();
        var lines = ['# ' + title + ' file checklist', ''];
        rows.forEach(function (row, i) {
          lines.push('- [' + (inputs[i].checked ? 'x' : ' ') + '] ' + paths[i]);
        });
        downloadText(slug(location.pathname) + '-checklist.md', lines.join('\n'));
      });

      resetBtn.addEventListener('click', function () {
        inputs.forEach(function (cb) { cb.checked = false; });
        rows.forEach(function (row) { row.classList.remove('mod-done'); });
        try { localStorage.removeItem(KEY); } catch (e) {}
        updateProgress();
      });

      updateProgress();
    });
  }

  /* ---- 3. Setup checklist ---- */
  function initSetupChecklists() {
    var KEY = 'jvds-minecraft-setup-check';
    var items = [].slice.call(document.querySelectorAll('.sc-checklist li'));
    if (!items.length) return;

    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
    var checked = Array.isArray(saved.checked) ? saved.checked : [];
    var inputs = [];

    items.forEach(function (li, index) {
      var cb = li.querySelector('input[type="checkbox"]');
      if (!cb) {
        cb = document.createElement('input');
        cb.type = 'checkbox';
        var icon = li.querySelector('.sc-icon');
        if (icon && icon.nextSibling) li.insertBefore(cb, icon.nextSibling);
        else li.insertBefore(cb, li.firstChild);
      }
      cb.classList.add('sc-check-input');
      var strong = li.querySelector('strong');
      if (strong) cb.setAttribute('aria-label', strong.textContent);
      cb.checked = checked.indexOf(index) !== -1;
      li.classList.toggle('sc-done', cb.checked);
      cb.addEventListener('change', function () {
        li.classList.toggle('sc-done', cb.checked);
        persist();
      });
      inputs.push(cb);
    });

    var progress = null;
    var list = document.querySelector('.sc-checklist');
    if (list && list.parentNode) {
      progress = document.createElement('p');
      progress.className = 'sc-check-progress';
      list.parentNode.insertBefore(progress, list.nextSibling);
    }

    function persist() {
      var done = [];
      inputs.forEach(function (cb) { if (cb.checked) done.push(items.indexOf(cb.parentNode)); });
      try { localStorage.setItem(KEY, JSON.stringify({ checked: done })); } catch (e) {}
      updateProgress();
    }

    function updateProgress() {
      if (!progress) return;
      var count = inputs.filter(function (cb) { return cb.checked; }).length;
      progress.textContent = count + ' of ' + inputs.length + ' checked';
    }

    updateProgress();
  }

  ready(function () {
    initJsonChecks();
    initModTrees();
    initSetupChecklists();
  });
})();
