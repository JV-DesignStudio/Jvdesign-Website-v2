(function(){
  // A2233: a page may load this early so the banner reserves space before the
  // first paint, then the shared footer partial loads it again. Run once.
  if (window.__jvdsCookieConsentLoaded) return;
  window.__jvdsCookieConsentLoaded = true;

  var CONSENT_KEY = 'jvds-cookie-consent';
  var MAX_AGE = 365 * 24 * 60 * 60;

  /* UK GDPR requires withdrawing consent to be as easy as giving it. Before this,
     the choice was stored once and the banner never returned, with no control
     anywhere to change it. Any page can now offer a "Cookie settings" link:
       <a href="#" onclick="JVDSCookies.reopen();return false">Cookie settings</a> */
  window.JVDSCookies = {
    status: function(){ return readCookie(CONSENT_KEY) || 'unset'; },
    reopen: function(){
      document.cookie = CONSENT_KEY + '=;path=/;max-age=0';
      try{ localStorage.removeItem(CONSENT_KEY); }catch(e){}
      if(typeof gtag === 'function'){ gtag('consent','update',{analytics_storage:'denied'}); }
      if(document.getElementById('cookie-banner')) return;
      location.reload();
    }
  };

  function readCookie(name){
    var m = document.cookie.match(new RegExp('(?:^|; )'+name+'=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function writeCookie(name, value, maxAge){
    document.cookie = name+'='+encodeURIComponent(value)+';path=/;max-age='+maxAge+';SameSite=Lax;Secure';
  }

  var saved = readCookie(CONSENT_KEY);
  if(!saved){ try{ saved = localStorage.getItem(CONSENT_KEY); }catch(e){ saved = null; } }
  if(saved === 'accepted'){ grant(); return; }
  if(saved === 'declined'){ return; }

  // Build banner
  var banner = document.createElement('div');
  banner.id = 'cookie-banner';
  banner.setAttribute('role', 'dialog');
  banner.setAttribute('aria-label', 'Cookie consent');
  banner.setAttribute('aria-live', 'polite');
  banner.innerHTML = [
    '<div style="max-width:900px;margin:0 auto;display:flex;align-items:center;gap:16px;flex-wrap:wrap;">',
    '<p style="flex:1;min-width:220px;margin:0;font-size:.85rem;line-height:1.5;color:#403B33;">',
    '🍪 We use anonymous <a href="/pages/privacy-policy.html" style="color:#9b3a3c;font-weight:700;">cookies</a> (Google Analytics) to see which pages are popular. No names, emails or personal data are collected. Decline and analytics won\'t load at all.',
    '</p>',
    '<div style="display:flex;gap:8px;flex-shrink:0;">',
    '<button id="cookie-accept" style="background:#BC4749;color:white;border:none;border-radius:10px;padding:9px 20px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:.85rem;cursor:pointer;box-shadow:0 3px 0 #9b3a3c;">Accept</button>',
    '<button id="cookie-decline" style="background:transparent;color:#5a5449;border:1.5px solid #D2B48C;border-radius:10px;padding:9px 18px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;font-weight:600;font-size:.85rem;cursor:pointer;">Decline</button>',
    '</div>',
    '</div>'
  ].join('');

  Object.assign(banner.style, {
    position:'fixed', bottom:'0', left:'0', right:'0', zIndex:'9999',
    background:'#F0EAD6', borderTop:'2px solid #D2B48C',
    padding:'14px 24px', boxShadow:'0 -4px 20px rgba(64,59,51,.12)',
    fontFamily:'"Inter",sans-serif', boxSizing:'border-box', maxWidth:'100vw', overflow:'hidden'
  });

  var compact = document.createElement('style');
  compact.textContent = '@media(max-width:560px){#cookie-banner{padding:8px 10px!important}#cookie-banner>div{gap:8px!important}#cookie-banner p{font-size:.74rem!important;line-height:1.35!important;min-width:0!important}#cookie-banner button{min-height:44px!important;min-width:44px!important;padding:6px 12px!important;font-size:.78rem!important}}';
  (document.head || document.documentElement).appendChild(compact);

  document.body.appendChild(banner);
  document.body.classList.add('jvds-consent-open');

  banner.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){
      e.preventDefault();
      document.getElementById('cookie-decline').click();
    }
  });

  // Reserve space at the bottom of the page so the fixed banner never covers
  // footer links or a page's last interactive elements.
  var prevPad = document.body.style.paddingBottom;
  function reserveSpace(){
    document.body.style.paddingBottom = (banner.offsetHeight + 8) + 'px';
    document.body.style.setProperty('--jvds-consent-h', banner.offsetHeight + 'px');
  }
  function releaseSpace(){
    document.body.style.paddingBottom = prevPad;
    document.body.style.removeProperty('--jvds-consent-h');
  }
  reserveSpace();
  window.addEventListener('resize', reserveSpace);

  function dismiss(){
    window.removeEventListener('resize', reserveSpace);
    releaseSpace();
    document.body.classList.remove('jvds-consent-open');
    banner.remove();
  }

  document.getElementById('cookie-accept').addEventListener('click', function(){
    writeCookie(CONSENT_KEY, 'accepted', MAX_AGE);
    try{ localStorage.removeItem(CONSENT_KEY); }catch(e){}
    grant();
    dismiss();
  });

  document.getElementById('cookie-decline').addEventListener('click', function(){
    writeCookie(CONSENT_KEY, 'declined', MAX_AGE);
    try{ localStorage.removeItem(CONSENT_KEY); }catch(e){}
    dismiss();
  });

  function grant(){
    if(typeof gtag === 'function'){
      gtag('consent', 'update', {analytics_storage: 'granted'});
    }
    if(typeof window._loadGtag === 'function') window._loadGtag();
  }
})();
