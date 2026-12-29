    // A2692: keep track of the UI control the learner came from, so Escape can
    // hand focus back after a canvas playtest instead of leaving it stranded.
    let _canvasReturnFocus = null;
    function _rememberCanvasReturnFocus() {
        const active = document.activeElement;
        if (active && active !== document.body && !(active.closest && active.closest('#game-container'))) {
            _canvasReturnFocus = active;
        }
    }
    function _restoreFocusAfterCanvas() {
        const target = (_canvasReturnFocus && document.contains(_canvasReturnFocus))
            ? _canvasReturnFocus
            : (document.getElementById('runGameBtn') || document.getElementById('studioPanel'));
        _canvasReturnFocus = null;
        try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
        try { if (target && target.focus) target.focus(); } catch (e) {}
        return target;
    }
    function _exitCanvasPlay() {
        const gc = document.getElementById('game-container');
        const active = document.activeElement;
        const inside = !!(gc && active && gc.contains(active));
        if (!inside) return false;
        if (!_gamePaused && typeof togglePause === 'function') {
            try { togglePause(); } catch (e) {}
        }
        _restoreFocusAfterCanvas();
        return true;
    }
    // Bulletproof click-to-play hardware focus hook
document.getElementById('game-container')?.addEventListener('mousedown', function() {
  _rememberCanvasReturnFocus();
  const canvas = this.querySelector('canvas');
  if (canvas) {
    canvas.setAttribute('tabindex', '0'); 
    canvas.focus();
  }
});
// A2692: while the game owns focus, Escape exits to the UI and Tab stays on the
// canvas. Once focus leaves, Tab reaches the panel controls again.
document.getElementById('game-container')?.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    _exitCanvasPlay();
    return;
  }
  if (e.key === 'Tab' && currentPhaserGame && !_gamePaused) {
    e.preventDefault();
  }
}, true);
// ── SW UPDATE BANNER ─────────────────────────────────────────────────────────
function _showUpdateBanner() {
    let b = document.getElementById('swUpdateBanner');
    if (b) return; // already showing
    b = document.createElement('div');
    b.id = 'swUpdateBanner';
    b.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#7c3aed;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:10px 16px;font-size:.82rem;font-weight:700;gap:12px;box-shadow:0 -3px 16px rgba(0,0,0,.4);';
    b.innerHTML = '<span>🔄 New version available</span><button data-on="window.location.reload" data-on-plain style="background:#fff;color:#7c3aed;border:none;border-radius:6px;padding:6px 16px;font-weight:800;cursor:pointer;font-size:.82rem;">Update Now</button>';
    document.body.appendChild(b);
}

// ── SERVICE WORKER + PWA ──────────────────────────────────────────────────────//

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
    .then(reg => {
      // When new SW activates, reload so fresh files are used
      navigator.serviceWorker.addEventListener('message', e => {
        if (e.data && e.data.type === 'SW_UPDATED') {
          if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
            window.location.reload();
          } else {
            _showUpdateBanner();
          }
        }
      });
      if (reg.waiting) { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); }
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            _showUpdateBanner();
          }
        });
      });
    })
    .catch(() => {});
  // Offline / online status indicator
  const _setOnline = () => {
    const bar = document.getElementById('mobile-run-bar');
    if (!navigator.onLine && bar) {
      const tag = document.getElementById('mrb-offline-tag') ||
        Object.assign(document.createElement('span'), { id:'mrb-offline-tag', textContent:'📴 Offline', style:'font-size:.65rem;color:rgba(251,191,36,.9);margin-left:auto;flex-shrink:0;' });
      if (!document.getElementById('mrb-offline-tag')) bar.appendChild(tag);
    } else {
      const tag = document.getElementById('mrb-offline-tag');
      if (tag) tag.remove();
    }
  };
  window.addEventListener('online',  _setOnline);
  window.addEventListener('offline', _setOnline);
  _setOnline();
}

// ── INSTALL PROMPT ────────────────────────────────────────────────────────────
let _pwaPrompt = null;
const _pwaBanner = () => document.getElementById('pwa-install-banner');

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  _pwaPrompt = e;
  // Only show if user hasn't dismissed in this session
  if (!sessionStorage.getItem('pwa_banner_dismissed')) {
    setTimeout(() => _pwaBanner()?.classList.add('show'), 3000);
  }
});

function triggerPwaInstall() {
  if (!_pwaPrompt) return;
  _pwaPrompt.prompt();
  _pwaPrompt.userChoice.then(r => {
    if (r.outcome === 'accepted') showToast('🎉 App installed! Play offline anytime.', 'success');
    _pwaPrompt = null;
  });
  _pwaBanner()?.classList.remove('show');
}

function dismissPwaBanner() {
  _pwaBanner()?.classList.remove('show');
  sessionStorage.setItem('pwa_banner_dismissed', '1');
}

window.addEventListener('appinstalled', () => {
  _pwaBanner()?.classList.remove('show');
  showToast('🎉 App installed! Play offline anytime.', 'success');
  _pwaPrompt = null;
});

// ── OFFLINE / ONLINE TOASTS ───────────────────────────────────────────────────
window.addEventListener('offline', () => {
  showToast('📡 You\'re offline, your saved games still work!', 'warn');
});

window.addEventListener('online', () => {
  showToast('✅ Back online!', 'success');
});
