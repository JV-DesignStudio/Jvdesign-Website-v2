/* A3165: Call of the Cards fullscreen shell.
 *
 * The card table owns the screen like Nova Siege. The long rules and marketing
 * copy are not inline: the rules section is reused as a fixed help panel, opened
 * from a floating button or the in-game "Back to rules" actions. Loaded as an
 * external file so the page CSP keeps working without inline scripts.
 */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  ready(function () {
    var board = document.getElementById('gameBoard');
    var rules = document.getElementById('rules');
    if (!board || !rules) return;

    var openBtn = document.getElementById('cocHelpBtn');
    if (!openBtn) {
      openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.id = 'cocHelpBtn';
      openBtn.className = 'coc-help-btn';
      openBtn.textContent = '? How to play';
      openBtn.setAttribute('aria-haspopup', 'dialog');
      document.body.appendChild(openBtn);
    }

    var closeBtn = document.getElementById('cocHelpClose');
    if (!closeBtn) {
      closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.id = 'cocHelpClose';
      closeBtn.className = 'coc-help-close';
      closeBtn.textContent = '\u2715 Close';
      document.body.appendChild(closeBtn);
    }

    rules.setAttribute('role', 'dialog');
    rules.setAttribute('aria-modal', 'true');
    rules.setAttribute('aria-label', 'How to play Call of the Cards');

    if (!document.getElementById('cocHelpDownload')) {
      var dl = document.createElement('a');
      dl.id = 'cocHelpDownload';
      dl.href = '../The_Card_of_the_Rings_Full_Playtest.pdf';
      dl.target = '_blank';
      dl.rel = 'noopener noreferrer';
      dl.className = 'btn-ghost-gold';
      dl.textContent = 'Download the rules (PDF)';
      dl.style.cssText = 'display:inline-block;margin:4px 0 12px';
      rules.insertBefore(dl, rules.firstChild);
    }

    function openRules() {
      rules.classList.add('coc-help-open');
      document.body.classList.add('coc-help-shown');
      try { closeBtn.focus({ preventScroll: true }); } catch (e) { closeBtn.focus(); }
    }
    function closeRules() {
      rules.classList.remove('coc-help-open');
      document.body.classList.remove('coc-help-shown');
      try { openBtn.focus({ preventScroll: true }); } catch (e) { openBtn.focus(); }
    }

    openBtn.addEventListener('click', openRules);
    closeBtn.addEventListener('click', closeRules);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && rules.classList.contains('coc-help-open')) closeRules();
    });

    /* "Back to rules" and the game-over exit now open the help panel instead of
       scrolling to a section that is no longer in the page flow. */
    window.closeGame = function () {
      if (typeof window.launchGame === 'function') window.launchGame();
      openRules();
    };

    /* Start on the rival picker so the game owns the screen at load. */
    if (typeof window.launchGame === 'function') window.launchGame();
    else board.style.display = 'block';
  });
})();
