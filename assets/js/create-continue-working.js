/* A3177: merge the separate session widgets into one Continue working panel.
 *
 * My Stuff, the resume-last card and the Stardust saved-ideas strip used to sit
 * in three different places. They now live inside #continue-working, which stays
 * hidden until at least one of them has something to show.
 */
(function () {
  'use strict';

  function byId(id) { return document.getElementById(id); }

  function init() {
    var panel = byId('continue-working');
    var body = byId('continueWorkingBody');
    if (!panel || !body) return;

    var myStuff = byId('my-stuff');
    var resume = byId('resumeLast');
    var strip = document.querySelector('.continue-strip');
    var list = byId('continueList');

    [resume, strip, myStuff].forEach(function (el) {
      if (el && el.parentNode !== body) body.appendChild(el);
    });

    function hasData() {
      if (myStuff && !myStuff.hidden) return true;
      if (resume && !resume.hidden) return true;
      if (list && !list.hidden && list.children.length) return true;
      return false;
    }

    function sync() {
      panel.hidden = !hasData();
    }

    sync();

    var mo = new MutationObserver(sync);
    [myStuff, resume].forEach(function (el) {
      if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden'] });
    });
    if (list) mo.observe(list, { attributes: true, attributeFilter: ['hidden'], childList: true });

    // Deferred scripts can finish a moment later than this one.
    window.setTimeout(sync, 150);
    window.setTimeout(sync, 600);
  }

  function start() { window.setTimeout(init, 50); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
