/* Workshop explain-it-back.
   Saves each answer in localStorage per workshop page and reveals a model
   answer on demand. Pages add .ws-explain[data-explain-store="<slug>"] and a
   .explain block (data-explain="<step>") with .explain-input, .explain-show,
   .explain-status and .explain-model children. */
(function () {
  'use strict';

  var roots = document.querySelectorAll('.ws-explain');
  if (!roots.length) return;

  function storeName(root) {
    var key = root.getAttribute('data-explain-store');
    if (!key) {
      key = location.pathname.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
    }
    return 'jvds_explain_' + key;
  }

  Array.prototype.forEach.call(roots, function (root) {
    var key = storeName(root);
    var answers = {};
    try {
      answers = JSON.parse(localStorage.getItem(key) || '{}') || {};
    } catch (error) {
      answers = {};
    }

    function save() {
      try {
        localStorage.setItem(key, JSON.stringify(answers));
      } catch (error) {
        /* private mode, nothing to save */
      }
    }

    Array.prototype.forEach.call(root.querySelectorAll('.explain'), function (block) {
      var step = block.getAttribute('data-explain');
      var input = block.querySelector('.explain-input');
      var show = block.querySelector('.explain-show');
      var model = block.querySelector('.explain-model');
      var status = block.querySelector('.explain-status');
      if (!input) return;

      if (answers[step]) input.value = answers[step];

      var timer = null;
      input.addEventListener('input', function () {
        answers[step] = input.value;
        if (status) status.textContent = 'Saving...';
        clearTimeout(timer);
        timer = setTimeout(function () {
          save();
          if (status) status.textContent = 'Saved on this device.';
        }, 500);
      });

      if (show && model) {
        show.addEventListener('click', function () {
          var hidden = model.hasAttribute('hidden');
          if (hidden) model.removeAttribute('hidden');
          else model.setAttribute('hidden', '');
          show.setAttribute('aria-expanded', hidden ? 'true' : 'false');
          show.textContent = hidden ? 'Hide model answer' : 'Model answer';
        });
      }
    });
  });
})();
