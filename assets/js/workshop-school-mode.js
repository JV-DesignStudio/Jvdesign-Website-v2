/* Prominent "works here" offer for the workshop hub.
 *
 * The hub already has a No install filter and remembers the choice, but it was
 * buried in the age row. This adds a one-tap callout under the search, keeps it
 * in sync with the filter, and makes it more prominent on a device that looks
 * like a locked-down school laptop (ChromeOS). It never forces filtering on.
 */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    var callout = document.getElementById('worksHereCallout');
    var toggle = document.getElementById('worksHereToggle');
    var filter = document.getElementById('noInstallFilter');
    if (!callout || !toggle || !filter) return;

    var sub = callout.querySelector('.ws-school-sub');
    var baseSub = sub ? sub.textContent : '';
    var schoolSub = 'This looks like a school computer. One tap shows only workshops with no install and no account.';
    var onSub = 'Showing only workshops with no install and no account. Tap again to see everything.';

    var ua = navigator.userAgent || '';
    var platform = (navigator.userAgentData && navigator.userAgentData.platform) || '';
    var isSchool = /CrOS/i.test(ua) || /Chrome OS/i.test(platform);
    var offSub = isSchool ? schoolSub : baseSub;

    if (isSchool) callout.classList.add('is-school');

    function isOn() {
      return filter.getAttribute('aria-pressed') === 'true';
    }

    function sync() {
      var on = isOn();
      callout.classList.toggle('is-on', on);
      toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
      toggle.textContent = on ? 'Show everything' : 'Show no-install, no-account';
      if (sub) sub.textContent = on ? onSub : offSub;
    }

    toggle.addEventListener('click', function () {
      // The hub filter owns the state, persistence and re-filtering. Toggle it
      // through its own button so there is one source of truth.
      if (filter) filter.click();
      sync();
    });

    if (window.MutationObserver) {
      new MutationObserver(sync).observe(filter, {
        attributes: true,
        attributeFilter: ['aria-pressed', 'class']
      });
    }

    sync();
  });
})();
