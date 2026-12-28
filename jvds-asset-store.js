/* jvds-asset-store.js - A3175
   Centralised IndexedDB store for cross-tool handoff assets.

   Every Create studio used to pass sprites, sounds, levels and docs through
   tiny localStorage keys. A 5 MB quota on a school profile silently broke the
   handoff. This store keeps the same synchronous localStorage API for the
   tools, but saves the real value in IndexedDB (JVDS_AssetStore) and mirrors
   small values back to localStorage so older readers keep working.

   API:
     JVDS_AssetStore.ready                         Promise resolved after hydration
     JVDS_AssetStore.getItem(key)                  async string|null
     JVDS_AssetStore.getItemSync(key)              sync string|null (memory/localStorage)
     JVDS_AssetStore.setItem(key, value)           caches, mirrors, persists to IndexedDB
     JVDS_AssetStore.removeItem(key)
     JVDS_AssetStore.putAsset(item) / getAssets() / listAssets(kind) / removeAsset(id) / clearAssets()
     JVDS_AssetStore.exportBundle()                plain object for a .jvds backup
     JVDS_AssetStore.downloadBundle(name?)         downloads a .jvds backup
     JVDS_AssetStore.importBundle(dataOrText)      restores keys and assets
     JVDS_AssetStore.flush()                       waits for pending writes
     JVDS_AssetStore.notifyQuota(err, context)     shows the recoverable storage prompt
     JVDS_AssetStore.showQuotaPrompt(kind, err)
*/
(function () {
  'use strict';
  if (window.JVDS_AssetStore) return;

  var DB_NAME = 'jvds_asset_store';
  var DB_VERSION = 1;
  var STORE_KV = 'kv';
  var STORE_ASSETS = 'assets';
  var MIRROR_MAX = 180000;
  var MAX_ASSET_BYTES = 25000000;

  var HANDOFF_KEYS = {
    jvds_sprite_player: true,
    jvds_sprite_bg: true,
    jvds_sprite_anim: true,
    jvds_sprite_anim_player: true,
    jvds_quest_sprite: true,
    jvds_character: true,
    jvds_char: true,
    jvds_music_last: true,
    jvds_sfx_last: true,
    jvds_level_handoff: true,
    jvds_level_autosave: true,
    jvds_palette_last: true,
    jvds_gdd_last: true,
    jvds_story_last: true,
    jvds_tool_bundle: true,
    jvds_tool_bundle_to: true,
    jvds_import_slot: true,
    jvds_pixel_buffer: true,
    particle_export_temp: true
  };

  var memoryKv = {};
  var memoryAssets = [];
  var initialLs = {};
  var dbPromise = null;
  var pendingChain = Promise.resolve();
  var promptEl = null;
  var hydrated = false;

  var proto = null;
  var origSetItem = null;
  var origGetItem = null;
  var origRemoveItem = null;
  var origClear = null;

  try {
    proto = window.Storage && window.Storage.prototype;
    if (proto) {
      origSetItem = proto.setItem;
      origGetItem = proto.getItem;
      origRemoveItem = proto.removeItem;
      origClear = proto.clear;
    }
  } catch (e) { proto = null; }

  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
  function isHandoff(key) { return has(HANDOFF_KEYS, String(key)); }
  function isQuota(err) {
    return !!(err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 || err.code === 1014 || /quota/i.test(String(err.message || ''))));
  }
  function byteLen(value) {
    try { return typeof value === 'string' ? value.length : JSON.stringify(value).length; }
    catch (e) { return 0; }
  }
  function safeStorage() {
    try { return window.localStorage; } catch (e) { return null; }
  }
  function readNative(key) {
    try {
      if (!origGetItem) return null;
      var st = safeStorage();
      return st ? origGetItem.call(st, key) : null;
    } catch (e) { return null; }
  }
  function writeNative(key, value) {
    if (!origSetItem) throw new Error('localStorage unavailable');
    var st = safeStorage();
    if (!st) throw new Error('localStorage unavailable');
    origSetItem.call(st, key, value);
  }
  function removeNative(key) {
    try {
      if (!origRemoveItem) return;
      var st = safeStorage();
      if (st) origRemoveItem.call(st, key);
    } catch (e) {}
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      var req;
      try { req = window.indexedDB.open(DB_NAME, DB_VERSION); }
      catch (e) { return reject(e); }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(STORE_ASSETS)) {
          var s = db.createObjectStore(STORE_ASSETS, { keyPath: 'id' });
          if (s.createIndex) { try { s.createIndex('at', 'at', { unique: false }); } catch (e) {} }
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('IndexedDB open failed')); };
      req.onblocked = function () { reject(new Error('IndexedDB blocked')); };
    });
    dbPromise.catch(function () { dbPromise = null; });
    return dbPromise;
  }

  function getAllStore(name) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(name, 'readonly');
        var store = tx.objectStore(name);
        var req = store.getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error || new Error('IndexedDB read failed')); };
        tx.onerror = function () { reject(tx.error || new Error('IndexedDB read failed')); };
      });
    });
  }

  function putRecord(storeName, record) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, 'readwrite');
        var req = tx.objectStore(storeName).put(record);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || req.error || new Error('IndexedDB write failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IndexedDB write aborted')); };
      });
    });
  }

  function deleteRecord(storeName, key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, 'readwrite');
        var req = tx.objectStore(storeName).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || req.error || new Error('IndexedDB delete failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IndexedDB delete aborted')); };
      });
    });
  }

  function clearStore(name) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(name, 'readwrite');
        var req = tx.objectStore(name).clear();
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || req.error || new Error('IndexedDB clear failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IndexedDB clear aborted')); };
      });
    });
  }

  function trackPending(promise) {
    var p = Promise.resolve(promise).catch(function () { return false; });
    pendingChain = pendingChain.then(function () { return p; }, function () { return p; });
    return p;
  }

  function putKvRecord(key, value) {
    var record = { key: String(key), value: value, updatedAt: Date.now(), bytes: byteLen(value) };
    return putRecord(STORE_KV, record).catch(function (err) {
      if (isQuota(err)) showQuotaPrompt('save', err);
      return false;
    });
  }

  function emitKeyChange(key, value) {
    try {
      window.dispatchEvent(new CustomEvent('jvds-asset-store-change', { detail: { key: key, value: value } }));
    } catch (e) {}
  }

  function mirrorKey(key, value) {
    var text = String(value);
    if (text.length > MIRROR_MAX) {
      removeNative(key);
      return false;
    }
    try { writeNative(key, text); return true; }
    catch (err) {
      if (isQuota(err)) showQuotaPrompt('mirror', err);
      return false;
    }
  }

  function setItem(key, value) {
    key = String(key);
    var text = typeof value === 'string' ? value : JSON.stringify(value);
    memoryKv[key] = text;
    mirrorKey(key, text);
    var p = putKvRecord(key, text);
    trackPending(p);
    emitKeyChange(key, text);
    return p;
  }

  function getItemSync(key) {
    key = String(key);
    if (has(memoryKv, key)) return memoryKv[key];
    var raw = readNative(key);
    if (raw != null) {
      memoryKv[key] = raw;
      if (hydrated) trackPending(putKvRecord(key, raw));
      return raw;
    }
    return null;
  }

  function getItem(key) {
    return ready.then(function () { return getItemSync(key); });
  }

  function removeItem(key) {
    key = String(key);
    delete memoryKv[key];
    removeNative(key);
    trackPending(deleteRecord(STORE_KV, key).catch(function () { return false; }));
    emitKeyChange(key, null);
  }

  function clearLocalState() {
    memoryKv = {};
    memoryAssets = [];
    trackPending(Promise.all([
      clearStore(STORE_KV).catch(function () { return false; }),
      clearStore(STORE_ASSETS).catch(function () { return false; })
    ]));
    emitKeyChange(null, null);
    try { if (window.JVDSAssetBus && window.JVDSAssetBus.reloadFromStore) window.JVDSAssetBus.reloadFromStore(); } catch (e) {}
  }

  function validAsset(item) {
    return !!(item && typeof item === 'object' && typeof item.id === 'string' && item.id && item.payload && typeof item.payload === 'object');
  }

  function sortAssets(list) {
    return list.slice().sort(function (a, b) {
      return String(b.at || '').localeCompare(String(a.at || ''));
    });
  }

  function putAsset(item) {
    if (!validAsset(item)) return Promise.resolve(false);
    if (byteLen(item) > MAX_ASSET_BYTES) {
      showQuotaPrompt('size', { name: 'QuotaExceededError', message: 'Asset is too large' });
      return Promise.resolve(false);
    }
    memoryAssets = sortAssets([item].concat(memoryAssets.filter(function (x) { return x.id !== item.id; })));
    return trackPending(putRecord(STORE_ASSETS, item).catch(function (err) {
      if (isQuota(err)) showQuotaPrompt('assets', err);
      return false;
    }));
  }

  function removeAsset(id) {
    memoryAssets = memoryAssets.filter(function (x) { return x.id !== id; });
    return trackPending(deleteRecord(STORE_ASSETS, id).catch(function () { return false; }));
  }

  function clearAssets() {
    memoryAssets = [];
    return trackPending(clearStore(STORE_ASSETS).catch(function () { return false; }));
  }

  function listAssets(kind) {
    var items = memoryAssets.slice();
    if (kind) items = items.filter(function (x) { return x.kind === kind; });
    return sortAssets(items);
  }

  function getAssets() {
    return ready.then(function () { return listAssets(); });
  }

  function stamp() {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
  }

  function exportBundle() {
    return ready.then(function () {
      return Promise.all([
        getAllStore(STORE_KV).catch(function () { return []; }),
        getAllStore(STORE_ASSETS).catch(function () { return []; })
      ]).then(function (res) {
        var handoff = {};
        Object.keys(memoryKv).forEach(function (k) { handoff[k] = memoryKv[k]; });
        (res[0] || []).forEach(function (rec) {
          if (rec && rec.key) handoff[rec.key] = rec.value;
        });
        var assets = (res[1] || []).filter(validAsset);
        memoryAssets = sortAssets(assets);
        return {
          app: 'jvds-asset-store',
          v: 1,
          exportedAt: new Date().toISOString(),
          handoff: handoff,
          assets: assets
        };
      });
    });
  }

  function exportBundleSync() {
    var handoff = {};
    Object.keys(memoryKv).forEach(function (k) { handoff[k] = memoryKv[k]; });
    return {
      app: 'jvds-asset-store',
      v: 1,
      exportedAt: new Date().toISOString(),
      ready: hydrated,
      handoff: handoff,
      assets: memoryAssets.slice()
    };
  }

  function downloadBundle(name) {
    return exportBundle().then(function (bundle) {
      var filename = name || ('jvds-studio-backup-' + stamp() + '.jvds');
      var text = JSON.stringify(bundle);
      var blob = new Blob([text], { type: 'application/json' });
      if (typeof window.downloadBlob === 'function') {
        window.downloadBlob(blob, filename);
      } else {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      }
      return filename;
    });
  }

  function importBundle(input) {
    return ready.then(function () {
      var data = input;
      if (typeof input === 'string') {
        try { data = JSON.parse(input); } catch (e) { return Promise.reject(new Error('Backup file is not valid JSON')); }
      }
      if (!data || data.app !== 'jvds-asset-store' || (!data.handoff && !data.assets)) {
        return Promise.reject(new Error('That file is not a JVDS backup'));
      }
      var keyWrites = [];
      var assetWrites = [];
      var keys = 0;
      var handoff = data.handoff || {};
      Object.keys(handoff).forEach(function (k) {
        var v = handoff[k];
        if (v == null) return;
        var text = typeof v === 'string' ? v : JSON.stringify(v);
        memoryKv[k] = text;
        mirrorKey(k, text);
        keyWrites.push(putKvRecord(k, text));
        keys++;
      });
      var assets = Array.isArray(data.assets) ? data.assets.filter(validAsset) : [];
      assets.forEach(function (item) {
        memoryAssets = sortAssets([item].concat(memoryAssets.filter(function (x) { return x.id !== item.id; })));
        assetWrites.push(putRecord(STORE_ASSETS, item).catch(function (err) {
          if (isQuota(err)) showQuotaPrompt('assets', err);
          return false;
        }));
      });
      return Promise.all([Promise.all(keyWrites), Promise.all(assetWrites)]).then(function (res) {
        try { if (window.JVDSAssetBus && window.JVDSAssetBus.reloadFromStore) window.JVDSAssetBus.reloadFromStore(); } catch (e) {}
        var keysFailed = res[0].filter(function (ok) { return ok === false; }).length;
        var assetsFailed = res[1].filter(function (ok) { return ok === false; }).length;
        var failed = keysFailed + assetsFailed;
        return { ok: failed === 0, keys: keys, assets: assets.length, keysFailed: keysFailed, assetsFailed: assetsFailed, failed: failed };
      });
    });
  }

  function pruneOld() {
    return ready.then(function () {
      var keep = {};
      memoryAssets.forEach(function (a) { if (!keep[a.kind]) keep[a.kind] = a; });
      var remove = memoryAssets.filter(function (a) { return keep[a.kind] !== a; });
      memoryAssets = Object.keys(keep).map(function (k) { return keep[k]; });
      var ps = remove.map(function (a) {
        return deleteRecord(STORE_ASSETS, a.id).catch(function () { return false; });
      });
      return Promise.all(ps).then(function () {
        removeNative('jvds_asset_bus_v1');
        try { if (window.JVDSAssetBus && window.JVDSAssetBus.reloadFromStore) window.JVDSAssetBus.reloadFromStore(); } catch (e) {}
        return remove.length;
      });
    });
  }

  function buildPrompt(kind) {
    if (typeof document === 'undefined') return;
    if (document.getElementById('jvds-quota-prompt')) return;
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', function () { buildPrompt(kind); }, { once: true });
      return;
    }
    var box = document.createElement('div');
    box.id = 'jvds-quota-prompt';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'false');
    box.setAttribute('aria-labelledby', 'jvds-quota-title');
    box.setAttribute('data-kind', kind || '');
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:100000;max-width:640px;margin:0 auto;padding:16px 18px;background:#fff8e8;color:#2b2113;border:2px solid #c98a2e;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.22);font-family:Inter,system-ui,sans-serif;font-size:15px;line-height:1.45;text-align:left';
    box.innerHTML = '<h2 id="jvds-quota-title" style="margin:0 0 6px;font-size:1rem">Storage is almost full</h2>' +
      '<p style="margin:0 0 10px">Your latest piece was kept, but this device\'s small storage is full. Save a backup file (.jvds) so you do not lose it, then free some old pieces.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
      '<button type="button" data-quota-action="backup" style="min-height:40px;padding:8px 14px;border:0;border-radius:999px;background:#4e7d80;color:#fff;font:inherit;font-weight:700;cursor:pointer">Save .jvds backup</button>' +
      '<button type="button" data-quota-action="free" style="min-height:40px;padding:8px 14px;border:1.5px solid #c98a2e;border-radius:999px;background:#fff;color:#2b2113;font:inherit;font-weight:700;cursor:pointer">Free old pieces</button>' +
      '<button type="button" data-quota-action="retry" style="min-height:40px;padding:8px 14px;border:1.5px solid #c98a2e;border-radius:999px;background:#fff;color:#2b2113;font:inherit;font-weight:700;cursor:pointer">Try again</button>' +
      '<button type="button" data-quota-action="dismiss" style="min-height:40px;padding:8px 12px;border:0;border-radius:999px;background:none;color:#5b4a2c;font:inherit;font-weight:700;cursor:pointer;text-decoration:underline">Dismiss</button>' +
      '</div><p data-quota-status role="status" aria-live="polite" style="margin:8px 0 0;font-size:.82rem;color:#5b4a2c"></p>';
    document.body.appendChild(box);
    promptEl = box;
    box.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-quota-action]') : null;
      if (!btn) return;
      var action = btn.getAttribute('data-quota-action');
      var status = box.querySelector('[data-quota-status]');
      if (action === 'dismiss') { box.remove(); promptEl = null; return; }
      if (action === 'backup') {
        if (status) status.textContent = 'Saving backup...';
        downloadBundle().then(function (name) {
          if (status) status.textContent = 'Saved ' + name;
        }).catch(function () {
          if (status) status.textContent = 'Could not save the backup. Use Export in the tool.';
        });
        return;
      }
      if (action === 'free') {
        if (status) status.textContent = 'Freeing old pieces...';
        pruneOld().then(function (n) {
          if (status) status.textContent = n ? ('Freed ' + n + ' old piece' + (n === 1 ? '' : 's') + '.') : 'Nothing old to remove.';
        }).catch(function () { if (status) status.textContent = 'Could not free space.'; });
        return;
      }
      if (action === 'retry') {
        if (status) status.textContent = 'Trying again...';
        flush().then(function () { if (status) status.textContent = 'Saved what fits. Save a backup if it still looks full.'; });
      }
    });
  }

  function showQuotaPrompt(kind, err) {
    var detail = {
      kind: kind || '',
      name: err && err.name ? String(err.name) : '',
      message: err && err.message ? String(err.message) : '',
      at: Date.now()
    };
    try { window.__jvdsAssetQuotaLast = detail; } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('jvds-asset-quota', { detail: detail })); } catch (e) {}
    buildPrompt(kind);
  }

  function notifyQuota(err, context) {
    showQuotaPrompt(context || 'quota', err);
  }

  function flush() {
    return ready.then(function () { return pendingChain; }).then(function () { return true; });
  }

  function hydrate() {
    var keys = Object.keys(HANDOFF_KEYS);
    keys.forEach(function (k) {
      var raw = readNative(k);
      if (raw != null) { initialLs[k] = raw; memoryKv[k] = raw; }
    });
    return Promise.all([
      getAllStore(STORE_KV).catch(function () { return []; }),
      getAllStore(STORE_ASSETS).catch(function () { return []; })
    ]).then(function (res) {
      var records = res[0] || [];
      var byKey = {};
      records.forEach(function (rec) {
        if (!rec || !rec.key) return;
        byKey[rec.key] = rec;
        var val = rec.value;
        if (typeof val !== 'string') { try { val = JSON.stringify(val); } catch (e) { val = String(val); } }
        var hadLs = has(initialLs, rec.key);
        if (!hadLs || initialLs[rec.key] !== val) {
          memoryKv[rec.key] = val;
          mirrorKey(rec.key, val);
          if (!hadLs || initialLs[rec.key] !== val) {
            trackPending(Promise.resolve().then(function () {
              try {
                window.dispatchEvent(new StorageEvent('storage', { key: rec.key, newValue: val, oldValue: hadLs ? initialLs[rec.key] : null }));
              } catch (e) {}
              emitKeyChange(rec.key, val);
            }));
          }
        }
      });
      Object.keys(initialLs).forEach(function (k) {
        if (!byKey[k]) trackPending(putKvRecord(k, initialLs[k]));
      });
      memoryAssets = sortAssets((res[1] || []).filter(validAsset));
      hydrated = true;
      try {
        window.dispatchEvent(new CustomEvent('jvds-asset-store-ready', { detail: { keys: Object.keys(memoryKv).length, assets: memoryAssets.length } }));
      } catch (e) {}
      return true;
    }).catch(function (err) {
      if (isQuota(err)) showQuotaPrompt('hydrate', err);
      hydrated = true;
      return false;
    });
  }

  var readyResolve;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });
  hydrate().then(function () { readyResolve(true); });

  // Transparent localStorage bridge for known handoff keys, so every studio
  // and every old reader uses IndexedDB without needing a rewrite.
  try {
    if (proto && !proto.__jvdsAssetStorePatched) {
      var nativeSet = proto.setItem;
      var nativeGet = proto.getItem;
      var nativeRemove = proto.removeItem;
      var nativeClear = proto.clear;
      proto.setItem = function (key, value) {
        if (isHandoff(key)) {
          setItem(key, value);
          return;
        }
        return nativeSet.apply(this, arguments);
      };
      proto.getItem = function (key) {
        if (isHandoff(key)) return getItemSync(key);
        return nativeGet.apply(this, arguments);
      };
      proto.removeItem = function (key) {
        if (isHandoff(key)) { removeItem(key); return; }
        return nativeRemove.apply(this, arguments);
      };
      proto.clear = function () {
        var r = nativeClear.apply(this, arguments);
        try { clearLocalState(); } catch (e) {}
        return r;
      };
      proto.__jvdsAssetStorePatched = true;
    }
  } catch (e) {}

  window.JVDS_AssetStore = {
    DB_NAME: DB_NAME,
    STORE_KV: STORE_KV,
    STORE_ASSETS: STORE_ASSETS,
    MAX_ASSET_BYTES: MAX_ASSET_BYTES,
    HANDOFF_KEYS: Object.keys(HANDOFF_KEYS),
    ready: ready,
    getItem: getItem,
    getItemSync: getItemSync,
    setItem: setItem,
    removeItem: removeItem,
    putAsset: putAsset,
    getAssets: getAssets,
    listAssets: listAssets,
    removeAsset: removeAsset,
    clearAssets: clearAssets,
    exportBundle: exportBundle,
    exportBundleSync: exportBundleSync,
    downloadBundle: downloadBundle,
    importBundle: importBundle,
    flush: flush,
    notifyQuota: notifyQuota,
    showQuotaPrompt: showQuotaPrompt,
    pruneOld: pruneOld,
    isQuota: isQuota
  };
})();
