/* Known Issues page (pages/known-issues.html)
   Refreshes the checked date, site version and link-health note from the
   same board-data.json the studio already publishes, then powers the
   "Copy my details" report helper. No network calls beyond this site and
   nothing is stored. */
(function () {
  'use strict';

  var dateEl = document.getElementById('kiLastChecked');
  var versionEl = document.getElementById('kiVersion');
  var versionWrap = document.getElementById('kiVersionWrap');
  var banner = document.getElementById('kiStatusBanner');
  var detailsEl = document.getElementById('kiDetails');
  var copyBtn = document.getElementById('kiCopyDetails');
  var copyStatus = document.getElementById('kiCopyStatus');
  var version = '';

  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    try {
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) {
      return d.toDateString();
    }
  }

  function buildDetails() {
    var bits = [
      'Page: ' + location.pathname,
      'Browser: ' + navigator.userAgent,
      'Screen: ' + window.innerWidth + 'x' + window.innerHeight
    ];
    if (version) bits.push('Site version: ' + version);
    return bits.join('\n');
  }

  function updateDetails() {
    if (detailsEl) detailsEl.textContent = buildDetails();
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { legacyCopy(text, done); });
    } else {
      legacyCopy(text, done);
    }
  }

  function legacyCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      done(ok);
    } catch (e) {
      done(false);
    }
  }

  updateDetails();

  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      copyText(buildDetails(), function (ok) {
        if (!copyStatus) return;
        copyStatus.textContent = ok
          ? 'Copied. Paste it into the contact form.'
          : 'Could not copy. Select the details below and copy them by hand.';
      });
    });
  }

  fetch('/board-data.json', { cache: 'no-store' })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      if (!data) return;

      if (data.sw && data.sw.version) {
        version = data.sw.version;
        if (versionEl) versionEl.textContent = version;
        if (versionWrap) versionWrap.hidden = false;
      }

      if (data.generated && dateEl) {
        var nice = formatDate(data.generated);
        if (nice) {
          dateEl.textContent = nice;
          dateEl.setAttribute('datetime', String(data.generated).slice(0, 10));
        }
      }

      var broken = data.validate && typeof data.validate.broken === 'number' ? data.validate.broken : 0;
      if (broken > 0 && banner) {
        banner.classList.remove('all-clear');
        banner.classList.add('issues');
        var label = banner.querySelector('.ki-status-label');
        var sub = banner.querySelector('.ki-status-sub');
        if (label) label.textContent = 'Some links need a check';
        if (sub) {
          sub.textContent = broken + ' link' + (broken === 1 ? '' : 's') +
            ' need attention. If a page will not open, tell us which one.';
        }
      }

      updateDetails();
    })
    .catch(function () {
      updateDetails();
    });
})();
