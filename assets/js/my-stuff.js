// A2274: My Stuff shelf - localStorage library across tools
(function(){
  'use strict';
  var TOOLS = [
    {key:'jvds_pixel', tool:'Pixel Studio', icon:'🎨', href:'../tools/pixel-studio.html', type:'sprite',
     label:function(d){return (d.cW||'?')+'×'+(d.cH||'?')+' sprite, '+(d.frames?d.frames.length:1)+' frame'+(d.frames&&d.frames.length!==1?'s':'');}},
    {key:'jvds_sound_auto', tool:'Sound Studio', icon:'🎵', href:'../tools/sound-studio.html', type:'sound',
     label:function(d){return (d.bpm||120)+' BPM, '+(d.tracks?d.tracks.length:0)+' track'+(d.tracks&&d.tracks.length!==1?'s':'');}},
    {key:'jv_arcade_autosave', tool:'Arcade Game Maker', icon:'🕹️', href:'../tools/arcade-game-maker.html', type:'game',
     label:function(d){return '“'+(d.title||'Untitled')+'” - '+(d.genre||'custom');}},
    {key:'jvds-tabletop-v1', tool:'Tabletop Studio', icon:'🎲', href:'../tools/tabletop-studio.html', type:'board',
     label:function(d){return (d.name?String(d.name)+', ':'')+(d.cols||'?')+'×'+(d.rows||'?')+' board, '+(d.tokens?d.tokens.length:0)+' piece'+(d.tokens&&d.tokens.length!==1?'s':'');}},
    {key:'jvds_palettes', tool:'Palette Studio', icon:'🎨', href:'../tools/colour-palette.html', type:'palette',
     has:function(d){return Array.isArray(d)&&d.length>0;},
     label:function(d){var n=Array.isArray(d)?d.length:0;return n+' saved palette'+(n===1?'':'s');}},
    {key:'jvds_bitmapfont', tool:'Bitmap Font Maker', icon:'🔤', href:'../tools/bitmap-font-maker.html', type:'font',
     label:function(d){var n=d&&d.chars?Object.keys(d.chars).length:0;return n?n+' glyph'+(n===1?'':'s')+' drawn':'Custom font';}},
    {key:'jvds_minecraft_skin', tool:'Minecraft Skin Editor', icon:'🧱', href:'../tools/minecraft-skin-editor.html', type:'skin',
     label:function(d){return 'Custom Minecraft skin';}},
    {key:'jvds_trading_card_library', tool:'Trading Card Designer', icon:'🃏', href:'../tools/trading-card-designer.html', type:'cards',
     has:function(d){return Array.isArray(d)&&d.length>0;},
     label:function(d){var n=Array.isArray(d)?d.length:0;return n+' card'+(n===1?'':'s')+' in library';}},
    {key:'jvds_icon_gen', tool:'Icon Generator', icon:'⭐', href:'../tools/icon-generator.html', type:'icon',
     label:function(d){return 'Icon design';}},
    {key:'jvds_gdd', tool:'Game Design Studio', icon:'📋', href:'../tools/gdd-builder.html', type:'doc',
     label:function(d){return (d&&d.gameTitle)?('“'+d.gameTitle+'”'):'Game design doc';}},
    {key:'jvds_story_editor_autosave_v1', tool:'Story Editor', icon:'📖', href:'../tools/story-editor.html', type:'story',
     label:function(d){var n=d&&Array.isArray(d.nodes)?d.nodes.length:0;return (d&&d.storyName?d.storyName+' · ':'')+n+' node'+(n===1?'':'s');}},
    {key:'jvds_level_autosave', tool:'World Builder', icon:'🗺️', href:'../tools/level-designer.html', type:'level',
     label:function(d){if(!d)return 'Level';var w=d.gridW||(d.meta&&d.meta.width)||'?';var h=d.gridH||(d.meta&&d.meta.height)||'?';return (d.name?d.name+' · ':'')+w+'×'+h+' level';}},
    {key:'jvds_pd_saves_v1', tool:'Particle Designer', icon:'✨', href:'../tools/particle-designer.html', type:'effect',
     has:function(d){return Array.isArray(d)&&d.length>0;},
     label:function(d){var n=Array.isArray(d)?d.length:0;return n+' saved effect'+(n===1?'':'s');}},
    {key:'qb-data-v1', tool:'Game Planner', icon:'🗓️', href:'../tools/quest-board.html', type:'plan',
     has:function(d){return !!(d&&Array.isArray(d.cards)&&d.cards.length);},
     label:function(d){var n=d&&Array.isArray(d.cards)?d.cards.length:0;return n+' quest'+(n===1?'':'s')+' planned';}},
    {key:'jvds_store_page', tool:'Launch Studio', icon:'🚀', href:'../tools/store-page-builder.html', type:'store',
     label:function(d){return (d&&d.gameTitle)?('Store page: '+d.gameTitle):'Store page draft';}}
  ];

  var BOARD_COLORS = {
    grass:'#8FBF6A', water:'#6FA9C9', sand:'#E3CD8F', forest:'#5E8C5A',
    stone:'#B9B4A8', path:'#C9A97D', lava:'#D46A4A', snow:'#EDF2F4', wall:'#6B6257'
  };

  function boardThumb(d){
    try{
      var cols=Math.max(1,Number(d.cols)||12), rows=Math.max(1,Number(d.rows)||9);
      var c=document.createElement('canvas'); c.width=96; c.height=72;
      var x=c.getContext('2d'); if(!x) return '';
      x.fillStyle='#F0EAD6'; x.fillRect(0,0,96,72);
      var cw=96/cols, ch=72/rows;
      for(var r=0;r<rows;r++){
        for(var col=0;col<cols;col++){
          var t=Array.isArray(d.tiles)?d.tiles[r*cols+col]:null;
          if(!t||!BOARD_COLORS[t]) continue;
          x.fillStyle=BOARD_COLORS[t];
          x.fillRect(Math.floor(col*cw), Math.floor(r*ch), Math.ceil(cw)+1, Math.ceil(ch)+1);
        }
      }
      return c.toDataURL();
    }catch(e){ return ''; }
  }

  function readItem(t){
    try{
      var raw=localStorage.getItem(t.key);
      if(!raw) return null;
      try{return JSON.parse(raw);}catch(e){return {__raw:raw};}
    }catch(e){return null;}
  }

  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

  function renderCard(t,d){
    var li=document.createElement('li');
    li.className='my-stuff-card';
    li.setAttribute('data-type',t.type);
    var thumbHtml='<span class="my-stuff-card-icon" aria-hidden="true">'+t.icon+'</span>';
    if(t.type==='sprite' && d && d.frames && d.frames[0]){
      try{
        var w=d.cW||8, h=d.cH||8;
        var cv=document.createElement('canvas'); cv.width=w; cv.height=h;
        var ctx=cv.getContext('2d');
        var id=ctx.createImageData(w,h);
        id.data.set(new Uint8ClampedArray(d.frames[0][0].slice(0,w*h*4)));
        ctx.putImageData(id,0,0);
        thumbHtml='<img class="my-stuff-card-thumb" src="'+cv.toDataURL()+'" alt="Sprite preview" width="48" height="48">';
      }catch(e){}
    }
    if(t.type==='game' && d && d.sprite){
      thumbHtml='<img class="my-stuff-card-thumb" src="'+esc(d.sprite)+'" alt="Game sprite" width="48" height="48">';
    }
    if(t.type==='board' && d && Array.isArray(d.tiles)){
      var boardImg=boardThumb(d);
      if(boardImg) thumbHtml='<img class="my-stuff-card-thumb" src="'+boardImg+'" alt="Board preview" width="48" height="48">';
    }
    if(t.type==='palette' && Array.isArray(d) && d[0] && Array.isArray(d[0].cols)){
      try{
        var pc=document.createElement('canvas'); pc.width=48; pc.height=48;
        var pctx=pc.getContext('2d');
        var cols=d[0].cols.slice(0,5), bw=48/Math.max(1,cols.length);
        cols.forEach(function(c,i){pctx.fillStyle=c;pctx.fillRect(Math.floor(i*bw),0,Math.ceil(bw)+1,48);});
        thumbHtml='<img class="my-stuff-card-thumb" src="'+pc.toDataURL()+'" alt="Palette preview" width="48" height="48">';
      }catch(e){}
    }
    if(t.type==='cards' && Array.isArray(d) && d[0] && typeof d[0].thumb==='string' && d[0].thumb.indexOf('data:image')===0){
      thumbHtml='<img class="my-stuff-card-thumb" src="'+esc(d[0].thumb)+'" alt="Card preview" width="48" height="48">';
    }
    if(t.type==='skin' && d && typeof d.__raw==='string' && d.__raw.indexOf('data:image')===0){
      thumbHtml='<img class="my-stuff-card-thumb" src="'+esc(d.__raw)+'" alt="Skin preview" width="48" height="48">';
    }
    li.innerHTML=thumbHtml+
      '<div class="my-stuff-card-body">'+
        '<strong class="my-stuff-card-name">'+esc(t.tool)+'</strong>'+
        '<span class="my-stuff-card-meta">'+esc(t.label(d))+'</span>'+
      '</div>'+
      '<div class="my-stuff-card-btns">'+
        '<a href="'+t.href+'" class="my-stuff-btn my-stuff-btn--open">Open</a>'+
        '<button class="my-stuff-btn my-stuff-btn--export" data-on="myStuffExportItem" data-on-args="'+t.key+'">Export</button>'+
      '</div>';
    return li;
  }

  function buildShelf(){
    var grid=document.getElementById('myStuffGrid');
    var section=document.getElementById('my-stuff');
    if(!grid||!section) return;
    grid.innerHTML='';
    var count=0;
    TOOLS.forEach(function(t){
      var d=readItem(t);
      if(!d) return;
      if(t.has && !t.has(d)) return;
      grid.appendChild(renderCard(t,d));
      count++;
    });
    if(count>0) section.removeAttribute('hidden');
    else section.setAttribute('hidden','');
  }

  window.myStuffExportItem=function(key){
    try{
      var raw=localStorage.getItem(key);
      if(!raw) return;
      var blob=new Blob([raw],{type:'application/json'});
      var a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='my-stuff-'+key.replace(/^jvds_|^jv_/,'')+'.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }catch(e){}
  };

  function ensureAssetStore(){
    return new Promise(function(resolve){
      if(window.JVDS_AssetStore) return resolve(window.JVDS_AssetStore);
      var existing=document.querySelector('script[src="/jvds-asset-store.js"]');
      if(existing){
        existing.addEventListener('load',function(){resolve(window.JVDS_AssetStore||null);},{once:true});
        existing.addEventListener('error',function(){resolve(null);},{once:true});
        return;
      }
      var s=document.createElement('script');
      s.src='/jvds-asset-store.js';
      s.onload=function(){resolve(window.JVDS_AssetStore||null);};
      s.onerror=function(){resolve(null);};
      document.head.appendChild(s);
    });
  }

  window.myStuffExportAll=function(){
    try{
      var items={};
      TOOLS.forEach(function(t){
        var d=readItem(t);
        if(d) items[t.key]=d;
      });
      function download(storeBundle){
        var bundle={v:1,app:'jvds-my-stuff',exported:new Date().toISOString(),items:items};
        if(storeBundle) bundle.store=storeBundle;
        var hasStore=storeBundle && ((storeBundle.handoff && Object.keys(storeBundle.handoff).length) || (storeBundle.assets && storeBundle.assets.length));
        if(!Object.keys(items).length && !hasStore) return;
        var blob=new Blob([JSON.stringify(bundle)],{type:'application/json'});
        var a=document.createElement('a');
        a.href=URL.createObjectURL(blob);
        a.download='my-stuff-bundle.jvds';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(a.href);
      }
      ensureAssetStore().then(function(store){
        if(store && store.exportBundle) return store.exportBundle().then(function(sb){ download(sb); });
        download(null);
      }).catch(function(){ download(null); });
    }catch(e){}
  };

  window.myStuffImportFile=function(input){
    if(!input||!input.files||!input.files[0]) return;
    var reader=new FileReader();
    reader.onload=function(){
      (async function(){
        try{
          var bundle=JSON.parse(reader.result);
          if(bundle && bundle.store){
            var assetStore=await ensureAssetStore();
            if(assetStore && assetStore.importBundle) await assetStore.importBundle(bundle.store);
          }
          function writeItem(k,v){
            try{
              if(v&&typeof v==='object'&&typeof v.__raw==='string') localStorage.setItem(k,v.__raw);
              else localStorage.setItem(k,JSON.stringify(v));
            }catch(e2){
              if(window.JVDS_AssetStore && JVDS_AssetStore.notifyQuota) JVDS_AssetStore.notifyQuota(e2,'import');
            }
          }
          if(bundle.v===1 && bundle.items){
            Object.keys(bundle.items).forEach(function(k){ writeItem(k,bundle.items[k]); });
          } else {
            TOOLS.forEach(function(t){
              if(bundle[t.key]!==undefined) writeItem(t.key,bundle[t.key]);
            });
          }
          buildShelf();
          if(window.showToast) showToast('Imported');
        }catch(e){if(window.showToast) showToast('Import failed','error');}
      })();
    };
    reader.readAsText(input.files[0]);
    input.value='';
  };

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',buildShelf);
  else buildShelf();
})();
