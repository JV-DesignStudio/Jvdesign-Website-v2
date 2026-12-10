/* ============================================================
   shared-modal.js , JVDesignStudio
   Standard welcome modal + toast component.
   Include after style-shared.css in tool pages.
   ============================================================ */
(function(){
  'use strict';

  // ── Toast ──────────────────────────────────────────────────
  // Ensure #toast element exists
  if(!document.getElementById('toast')){
    var t=document.createElement('div');
    t.id='toast';
    t.setAttribute('role','status');
    t.setAttribute('aria-live','polite');
    document.body.appendChild(t);
  }

  var _toastTimer=null;
  function showToast(msg,duration){
    var el=document.getElementById('toast');
    if(!el)return;
    el.textContent=msg;
    el.style.opacity='1';
    clearTimeout(_toastTimer);
    _toastTimer=setTimeout(function(){el.style.opacity='0';},duration||2600);
  }
  window.showToast=showToast;

  // ── Welcome Modal ──────────────────────────────────────────
  // Standard pattern: .modal-overlay#xxxWelcomeModal with .open class
  // Expected HTML structure:
  //   <div class="modal-overlay" id="xxxWelcomeModal" role="dialog" aria-modal="true">
  //     <div class="modal"> ... content ... </div>
  //   </div>
  //
  // Expected CSS (already in style-shared.css or tool's inline styles):
  //   .modal-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:500;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(6px);}
  //   .modal-overlay.open{display:flex;}
  //   .modal{background:var(--panel2);border:1px solid var(--border2);border-radius:16px;padding:20px;width:min(460px,94vw);max-height:82vh;overflow:auto;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.6);}
  //   .modal h3{font-family:'Fredoka',cursive;font-size:1.05rem;margin-bottom:10px;}
  //   .modal-btns{display:flex;gap:8px;margin-top:12px;}
  //   .m-ok{flex:1;padding:9px;border-radius:9px;border:none;cursor:pointer;font-family:'Fredoka',cursive;font-weight:700;}
  //   .m-cancel{flex:1;padding:9px;border-radius:9px;border:1px solid var(--border2);cursor:pointer;font-family:'Fredoka',cursive;background:rgba(255,255,255,.06);}

  function setupWelcome(config){
    // config: { modalId, seenKey, onReady }
    var modal=document.getElementById(config.modalId);
    if(!modal)return;

    function close(){
      try{localStorage.setItem(config.seenKey,'1');}catch(e){}
      modal.classList.remove('open');
      if(window.JVDSStudio&&window.JVDSStudio.overlay&&window.JVDSStudio.overlay.release)window.JVDSStudio.overlay.release();
    }

    function open(){
      if(!modal.classList.contains('open')&&window.JVDSStudio&&window.JVDSStudio.overlay&&window.JVDSStudio.overlay.blocking()){
        window.JVDSStudio.overlay.queue(function(){open();});
        return;
      }
      modal.classList.add('open');
    }

    function shouldShow(){
      try{return localStorage.getItem(config.seenKey)!=='1';}catch(e){return true;}
    }

    // Close on overlay click
    modal.addEventListener('click',function(e){if(e.target===modal)close();});

    // Close on Escape
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&modal.classList.contains('open')){close();e.preventDefault();}
    });

    // ? key opens modal (always, even after dismissed)
    document.addEventListener('keydown',function(e){
      if(e.key==='?'&&!e.ctrlKey&&!e.metaKey){
        var tag=(e.target.tagName||'').toLowerCase();
        if(tag==='input'||tag==='textarea'||tag==='select')return;
        e.preventDefault();
        open();
      }
    });

    // Expose for manual use
    window.openWelcome=open;
    window.closeWelcome=close;

    // Auto-show on first visit
    if(shouldShow()){
      // Small delay to let page render
      setTimeout(function(){open();},300);
    }

    if(config.onReady)config.onReady({open:open,close:close});
  }
  window.setupWelcome=setupWelcome;

  // ── Accessible prompt / confirm ─────────────────────────────
  // One shared, self-styled dialog so tools never call native
  // prompt()/confirm() on a school device. Fully keyboard usable.
  var DIALOG_STYLE_ID='jvds-dialog-style';
  function ensureDialogStyle(){
    if(document.getElementById(DIALOG_STYLE_ID))return;
    var st=document.createElement('style');
    st.id=DIALOG_STYLE_ID;
    st.textContent=
      '.jvds-dlg-ov{position:fixed;inset:0;background:rgba(12,10,8,.72);z-index:100000;display:flex;align-items:center;justify-content:center;padding:18px;backdrop-filter:blur(4px)}'+
      '.jvds-dlg{width:min(440px,94vw);max-height:86vh;overflow:auto;background:#28241e;color:#f5efe0;border:1px solid rgba(240,234,214,.18);border-radius:16px;padding:20px;box-shadow:0 24px 70px rgba(0,0,0,.55);font:16px/1.5 Inter,system-ui,sans-serif}'+
      '.jvds-dlg h2{font-size:1.05rem;margin:0 0 8px;font-family:Fredoka,system-ui,sans-serif}'+
      '.jvds-dlg p{font-size:.86rem;color:#d8cfc0;margin:0 0 12px;line-height:1.55}'+
      '.jvds-dlg input{width:100%;padding:10px 12px;border-radius:9px;border:1px solid rgba(240,234,214,.22);background:#1e1c18;color:#f5efe0;font:inherit;margin:2px 0 4px}'+
      '.jvds-dlg .btns{display:flex;gap:8px;margin-top:14px}'+
      '.jvds-dlg button{flex:1;padding:10px 14px;border-radius:9px;font:inherit;font-weight:700;cursor:pointer;border:1px solid transparent}'+
      '.jvds-dlg .cancel{background:rgba(255,255,255,.08);color:#f5efe0;border-color:rgba(240,234,214,.22)}'+
      '.jvds-dlg .ok{background:#4e7d80;color:#fff}.jvds-dlg .ok.danger{background:#bc4749}'+
      '@media(prefers-color-scheme:light){.jvds-dlg{background:#fff;color:#1a1208;border-color:rgba(64,59,51,.18)}.jvds-dlg p{color:#5b5040}.jvds-dlg input{background:#fbf8f2;color:#1a1208;border-color:rgba(64,59,51,.22)}.jvds-dlg .cancel{background:#f0ead6;color:#1a1208;border-color:rgba(64,59,51,.22)}}';
    document.head.appendChild(st);
  }
  function dialogAsk(opts){
    opts=opts||{};
    ensureDialogStyle();
    return new Promise(function(resolve){
      var hasInput=Object.prototype.hasOwnProperty.call(opts,'value');
      var ov=document.createElement('div');ov.className='jvds-dlg-ov';
      var box=document.createElement('div');box.className='jvds-dlg';
      box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
      var title=document.createElement('h2');title.textContent=opts.title||'Are you sure?';box.appendChild(title);
      if(opts.message){var p=document.createElement('p');p.textContent=opts.message;box.appendChild(p);}
      var input=null;
      if(hasInput){
        input=document.createElement('input');input.type='text';input.value=opts.value||'';
        if(opts.placeholder)input.placeholder=opts.placeholder;
        input.setAttribute('aria-label',opts.inputLabel||opts.title||'Name');
        box.appendChild(input);
      }
      var btns=document.createElement('div');btns.className='btns';
      var cancel=document.createElement('button');cancel.type='button';cancel.className='cancel';cancel.textContent=opts.cancelLabel||'Cancel';
      var ok=document.createElement('button');ok.type='button';ok.className='ok'+(opts.danger?' danger':'');ok.textContent=opts.okLabel||(hasInput?'Save':'Yes');
      btns.appendChild(cancel);btns.appendChild(ok);box.appendChild(btns);ov.appendChild(box);document.body.appendChild(ov);
      var prev=document.activeElement;
      function close(v){
        document.removeEventListener('keydown',onKey,true);
        if(ov.parentNode)ov.parentNode.removeChild(ov);
        if(prev&&prev.focus){try{prev.focus();}catch(e){}}
        resolve(v);
      }
      function submit(){
        var v=hasInput?input.value.trim():true;
        if(hasInput&&opts.required!==false&&!v){input.focus();return;}
        close(v);
      }
      function onKey(e){
        if(e.key==='Escape'){e.preventDefault();close(hasInput?null:false);}
        else if(e.key==='Enter'&&(e.target===input||e.target===ok)){e.preventDefault();submit();}
      }
      cancel.addEventListener('click',function(){close(hasInput?null:false);});
      ok.addEventListener('click',submit);
      ov.addEventListener('click',function(e){if(e.target===ov)close(hasInput?null:false);});
      document.addEventListener('keydown',onKey,true);
      if(input){input.focus();input.select();}else{ok.focus();}
    });
  }
  function dialogConfirm(message,opts){
    opts=opts||{};
    return dialogAsk({title:opts.title||'Are you sure?',message:message,okLabel:opts.okLabel||'Yes',cancelLabel:opts.cancelLabel||'Cancel',danger:!!opts.danger});
  }
  function dialogPrompt(message,value,opts){
    opts=opts||{};
    return dialogAsk({title:opts.title||message,message:opts.message||'',value:value==null?'':value,placeholder:opts.placeholder,inputLabel:opts.inputLabel||message,okLabel:opts.okLabel||'Save'});
  }
  function dialogCopyFallback(text,msg){
    var ta=document.createElement('textarea');
    ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);ta.select();
    var ok=false;try{ok=document.execCommand('copy');}catch(e){}
    document.body.removeChild(ta);
    if(ok){
      if(typeof window.showToast==='function')window.showToast(msg||'Copied!');
      else if(typeof window.toast==='function')window.toast(msg||'Copied!');
      return Promise.resolve(true);
    }
    return dialogAsk({title:'Copy this link',message:'Select the text and copy it.',value:text,okLabel:'Done',cancelLabel:'Close'}).then(function(){return false;});
  }
  window.JVDSDialog={ask:dialogAsk,confirm:dialogConfirm,prompt:dialogPrompt,copyFallback:dialogCopyFallback};

})();
