/* Traffic Dash workshop (A3369).
   Keeps a small checklist in localStorage and adds Copy buttons to the code
   samples. The page works without this script; the checklist is an extra. */
(function () {
  'use strict';

  var STORAGE_KEY = 'jvds-traffic-dash-workshop';
  var boxes = Array.prototype.slice.call(document.querySelectorAll('[data-td-step]'));
  var countEl = document.getElementById('tdProgressCount');
  var fillEl = document.getElementById('tdProgressFill');

  function readSaved() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch (error) {
      return [];
    }
  }

  function save(done) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(done));
    } catch (error) {
      /* Private mode or a full store. The checklist still works for this visit. */
    }
  }

  function updateProgress() {
    var total = boxes.length;
    var done = boxes.filter(function (box) { return box.checked; }).length;
    if (countEl) countEl.textContent = done + ' / ' + total + ' steps';
    if (fillEl) fillEl.style.width = total ? Math.round((done / total) * 100) + '%' : '0%';
    boxes.forEach(function (box) {
      var step = box.closest('.td-step');
      if (step) step.classList.toggle('completed', box.checked);
    });
  }

  function currentDone() {
    return boxes.filter(function (box) { return box.checked; }).map(function (box) {
      return String(box.getAttribute('data-td-step'));
    });
  }

  function setStep(step, done) {
    var box = boxes.filter(function (item) {
      return String(item.getAttribute('data-td-step')) === String(step);
    })[0];
    if (!box) return;
    box.checked = !!done;
    updateProgress();
    save(currentDone());
  }

  window.toggleStep = function (step) {
    var box = boxes.filter(function (item) {
      return String(item.getAttribute('data-td-step')) === String(step);
    })[0];
    if (box) setStep(step, !box.checked);
  };

  window.completeStep = function (step, done) {
    setStep(step, done !== false);
  };

  if (boxes.length) {
    var saved = readSaved();
    boxes.forEach(function (box) {
      box.checked = saved.indexOf(String(box.getAttribute('data-td-step'))) !== -1;
      box.addEventListener('change', function () {
        updateProgress();
        save(currentDone());
      });
    });
    updateProgress();
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', 'readonly');
        field.style.position = 'fixed';
        field.style.left = '-9999px';
        document.body.appendChild(field);
        field.select();
        var ok = document.execCommand('copy');
        field.remove();
        if (ok) resolve();
        else reject(new Error('copy blocked'));
      } catch (error) {
        reject(error);
      }
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.td-code-wrap'), function (wrap) {
    var pre = wrap.querySelector('pre.td-code');
    if (!pre) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'td-copy';
    button.textContent = 'Copy';
    button.setAttribute('aria-label', 'Copy this code sample');
    button.addEventListener('click', function () {
      copyText(pre.textContent).then(function () {
        button.textContent = 'Copied';
        setTimeout(function () { button.textContent = 'Copy'; }, 1600);
      }).catch(function () {
        button.textContent = 'Select it';
        setTimeout(function () { button.textContent = 'Copy'; }, 1600);
      });
    });
    wrap.appendChild(button);
  });
})();
