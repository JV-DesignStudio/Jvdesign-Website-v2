// rally-track.js - measure the Low Poly Rally workshop funnel.
// Fires GA4 events through the shared JVDSFunnel helper when a visitor opens
// the playable demo, downloads the starter project, or opens the Godot Lab.
// No PII. Delivery stays consent-gated by analytics-loader.js.
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  function track(name, params) {
    var payload = params || {};
    payload.section = 'workshops';
    payload.page_path = location.pathname;
    payload.page_id = 'godot-rally-workshop';
    try {
      if (window.JVDSFunnel && typeof window.JVDSFunnel.raw === 'function') {
        window.JVDSFunnel.raw(name, payload);
        return;
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', name, payload);
        return;
      }
      if (window.dataLayer && typeof window.dataLayer.push === 'function') {
        window.dataLayer.push(['event', name, payload]);
      }
    } catch (e) {}
  }

  document.addEventListener('click', function (event) {
    var link = event.target && event.target.closest ? event.target.closest('a') : null;
    if (!link) return;
    var href = link.getAttribute('href') || '';
    var label = (link.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48);
    if (href.indexOf('demos/low-poly-rally/') !== -1) {
      track('rally_play', { target: 'browser-demo', label: label });
    } else if (href.indexOf('low-poly-rally-starter.zip') !== -1) {
      track('rally_download', { target: 'starter-zip', label: label });
    } else if (href.indexOf('godot-lab/index.html') !== -1 && href.indexOf('low-poly-rally') !== -1) {
      track('rally_lab', { target: 'godot-lab', label: label });
    }
  }, true);
}());
