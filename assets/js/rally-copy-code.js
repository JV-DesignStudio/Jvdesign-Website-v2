(function () {
  'use strict';
  var COPY = 'Copy';
  var COPIED = 'Copied';

  var live = document.createElement('span');
  live.className = 'sr-only';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  document.body.appendChild(live);

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', '');
        field.style.cssText = 'position:fixed;top:-1000px;opacity:0';
        document.body.appendChild(field);
        field.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(field);
        if (ok) resolve(); else reject(new Error('copy failed'));
      } catch (error) {
        reject(error);
      }
    });
  }

  function enhance(block) {
    if (!block || block.querySelector('.rcode-copy')) return;
    var pre = block.querySelector('pre');
    var code = block.querySelector('pre code') || pre;
    if (!code) return;

    var bar = document.createElement('div');
    bar.className = 'rcode-bar';

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'rcode-copy';
    button.textContent = COPY;
    button.setAttribute('aria-label', 'Copy this code block');

    button.addEventListener('click', function () {
      copyText(code.innerText || code.textContent || '').then(function () {
        button.textContent = COPIED;
        button.classList.add('copied');
        live.textContent = 'Code copied to the clipboard.';
        setTimeout(function () {
          button.textContent = COPY;
          button.classList.remove('copied');
        }, 2000);
      }).catch(function () {
        live.textContent = 'Copy did not work. Select the code and copy it by hand.';
      });
    });

    bar.appendChild(button);
    block.insertBefore(bar, pre || block.firstChild);
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('.rcode'), enhance);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();
