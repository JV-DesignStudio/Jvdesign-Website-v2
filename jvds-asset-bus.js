/* jvds-asset-bus.js - A2589, A3175
   A tiny in-browser memory bus so the last thing a learner made in one studio
   can be used in the next one without a download, an upload or an account.

   A3175: large assets now persist in the shared IndexedDB store
   (JVDS_AssetStore). Small items still write a localStorage mirror so old
   synchronous readers and the legacy key keep working; once the store is ready
   the bus merges any IndexedDB-only items back in.

   Kinds: 'sprite', 'sound', 'level', 'palette', 'doc', 'story'.

   API:
     JVDSAssetBus.publish({ kind, name, tool, payload, meta })
     JVDSAssetBus.publishSprite({ name, tool, dataUrl, frameW, frameH, frameCount })
     JVDSAssetBus.publishSound({ name, tool, dataUrl, slot })
     JVDSAssetBus.publishLevel({ name, tool, data })
     JVDSAssetBus.list(kind?)        newest first
     JVDSAssetBus.latest(kind)
     JVDSAssetBus.get(id)
     JVDSAssetBus.remove(id)
     JVDSAssetBus.clear()
     JVDSAssetBus.subscribe(fn)      returns an unsubscribe function
     JVDSAssetBus.ready              Promise resolved after IndexedDB hydration
     JVDSAssetBus.reloadFromStore()  re-read IndexedDB assets

   Everything fails safely: a blocked or corrupt store reads as an empty list.
*/
(function () {
  'use strict';

  var KEY = 'jvds_asset_bus_v1';
  var CHANNEL = 'jvds-asset-bus';
  var MAX_ITEMS = 12;
  var MAX_BYTES = 25000000;
  var LEGACY_ITEM_MAX = 180000;
  var LEGACY_TOTAL_MAX = 240000;
  var KINDS = ['sprite', 'sound', 'level', 'palette', 'doc', 'story'];

  var store = window.JVDS_AssetStore || null;
  var idbCache = [];
  var listeners = [];
  var channel = null;
  var readyResolve;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = function () { notify('channel'); };
    }
  } catch (e) { channel = null; }

  function isKind(k) { return KINDS.indexOf(k) !== -1; }

  function validItem(o) {
    return !!(o && typeof o === 'object' && typeof o.id === 'string' && o.id &&
      isKind(o.kind) && o.payload && typeof o.payload === 'object');
  }

  function itemSize(x) {
    try { return JSON.stringify(x).length; } catch (e) { return Infinity; }
  }

  function readLegacy() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return { items: [], corrupt: false }; }
    if (!raw) return { items: [], corrupt: false };
    try {
      var arr = JSON.parse(raw);
      return { items: Array.isArray(arr) ? arr.filter(validItem) : [], corrupt: false };
    } catch (e) {
      return { items: [], corrupt: true };
    }
  }

  function mergeItems() {
    var seen = {};
    var out = [];
    for (var i = 0; i < arguments.length; i++) {
      var list = arguments[i] || [];
      for (var j = 0; j < list.length; j++) {
        var it = list[j];
        if (!validItem(it) || seen[it.id]) continue;
        seen[it.id] = true;
        out.push(it);
      }
    }
    out.sort(function (a, b) {
      var ta = Date.parse(a.at) || 0;
      var tb = Date.parse(b.at) || 0;
      return tb - ta;
    });
    return out;
  }

  function read() {
    var leg = readLegacy();
    return mergeItems(leg.corrupt ? [] : leg.items, idbCache);
  }

  function notify(reason) {
    var items = read();
    listeners.slice().forEach(function (fn) {
      try { fn(items, reason); } catch (e) {}
    });
    if (channel) {
      try { channel.postMessage({ type: 'changed', reason: reason, at: Date.now() }); } catch (e) {}
    }
  }

  function writeLegacy(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_ITEMS)));
      return true;
    } catch (e) {
      if (store && store.notifyQuota) store.notifyQuota(e, 'asset-bus');
      // Keep the newest few and retry once.
      try {
        localStorage.setItem(KEY, JSON.stringify(list.slice(0, Math.max(1, Math.floor(MAX_ITEMS / 2)))));
        return true;
      } catch (e2) {
        if (store && store.notifyQuota) store.notifyQuota(e2, 'asset-bus');
        return false;
      }
    }
  }

  function newId() {
    return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function publish(opts) {
    opts = opts || {};
    if (!isKind(opts.kind) || !opts.payload || typeof opts.payload !== 'object') return null;
    var size = 0;
    try { size = JSON.stringify(opts.payload).length; } catch (e) { return null; }
    if (size > MAX_BYTES) {
      if (store && store.showQuotaPrompt) {
        store.showQuotaPrompt('size', { name: 'QuotaExceededError', message: 'Piece is too large' });
      }
      return null;
    }
    var item = {
      id: newId(),
      kind: opts.kind,
      name: String(opts.name || 'Untitled').slice(0, 60),
      tool: String(opts.tool || '').slice(0, 40),
      at: new Date().toISOString(),
      meta: (opts.meta && typeof opts.meta === 'object') ? opts.meta : {},
      payload: opts.payload
    };
    // The same art/sound/level made again replaces the old copy instead of
    // filling the list with duplicates.
    var compare = JSON.stringify(item.payload);
    var list = read().filter(function (x) {
      if (x.kind !== item.kind || x.name !== item.name) return true;
      try { return JSON.stringify(x.payload) !== compare; } catch (e) { return true; }
    });
    list.unshift(item);

    var shouldMirror = size <= LEGACY_ITEM_MAX;
    var legacyOk = false;
    if (shouldMirror) {
      var small = list.filter(function (x) { return itemSize(x) <= LEGACY_ITEM_MAX; }).slice(0, MAX_ITEMS);
      var json = '';
      try { json = JSON.stringify(small); } catch (e) { json = ''; }
      if (json && json.length <= LEGACY_TOTAL_MAX) legacyOk = writeLegacy(small);
    }
    if (!legacyOk) {
      idbCache = mergeItems(list);
    } else {
      // Drop any old in-memory copy now that the mirror has the new version.
      idbCache = idbCache.filter(function (x) { return x.id !== item.id; });
    }

    if (store && store.putAsset) {
      try {
        var p = store.putAsset(item);
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
    notify('publish');
    return item;
  }

  function publishSprite(o) {
    o = o || {};
    if (!o.dataUrl) return null;
    return publish({
      kind: 'sprite',
      name: o.name || 'Pixel Studio sprite',
      tool: o.tool || 'pixel-studio',
      payload: { dataUrl: o.dataUrl, frameW: o.frameW || 0, frameH: o.frameH || 0, frameCount: o.frameCount || 1 }
    });
  }

  function publishSound(o) {
    o = o || {};
    if (!o.dataUrl) return null;
    return publish({
      kind: 'sound',
      name: o.name || 'Sound Studio sound',
      tool: o.tool || 'sound-studio',
      meta: { slot: o.slot === 'sfx' ? 'sfx' : 'music' },
      payload: { dataUrl: o.dataUrl, slot: o.slot === 'sfx' ? 'sfx' : 'music' }
    });
  }

  function publishLevel(o) {
    o = o || {};
    if (!o.data || typeof o.data !== 'object') return null;
    return publish({
      kind: 'level',
      name: o.name || 'Level Designer level',
      tool: o.tool || 'level-designer',
      payload: o.data
    });
  }

  function publishPalette(o) {
    o = o || {};
    if (!o.data || typeof o.data !== 'object') return null;
    return publish({ kind: 'palette', name: o.name || 'Palette', tool: o.tool || 'colour-palette', payload: o.data });
  }

  function publishDoc(o) {
    o = o || {};
    if (!o.data || typeof o.data !== 'object') return null;
    return publish({ kind: 'doc', name: o.name || 'Game design', tool: o.tool || 'gdd-builder', payload: o.data });
  }

  function publishStory(o) {
    o = o || {};
    if (!o.data || typeof o.data !== 'object') return null;
    return publish({ kind: 'story', name: o.name || 'Story', tool: o.tool || 'story-editor', payload: o.data });
  }

  function list(kind) {
    var items = read();
    if (kind) items = items.filter(function (x) { return x.kind === kind; });
    return items;
  }

  function latest(kind) { return list(kind)[0] || null; }

  function get(id) {
    return list().filter(function (x) { return x.id === id; })[0] || null;
  }

  function remove(id) {
    var before = read();
    var legacy = readLegacy();
    var nextLegacy = legacy.corrupt ? [] : legacy.items.filter(function (x) { return x.id !== id; });
    if (!legacy.corrupt && nextLegacy.length !== legacy.items.length) writeLegacy(nextLegacy);
    idbCache = idbCache.filter(function (x) { return x.id !== id; });
    if (store && store.removeAsset) { try { store.removeAsset(id); } catch (e) {} }
    mergeItems(before);
    notify('remove');
    return true;
  }

  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    idbCache = [];
    if (store && store.clearAssets) { try { store.clearAssets(); } catch (e) {} }
    notify('clear');
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      var i = listeners.indexOf(fn);
      if (i !== -1) listeners.splice(i, 1);
    };
  }

  function reloadFromStore() {
    if (!store || !store.getAssets) return Promise.resolve(false);
    return store.ready.then(function () { return store.getAssets(); }).then(function (items) {
      var leg = readLegacy();
      var legacyIds = {};
      if (!leg.corrupt) leg.items.forEach(function (x) { legacyIds[x.id] = x.id; });
      var extra = (items || []).filter(function (x) {
        return validItem(x) && !legacyIds[x.id];
      });
      var merged = mergeItems(idbCache, extra);
      var changed = merged.length !== idbCache.length ||
        merged.some(function (x, i) { return !idbCache[i] || idbCache[i].id !== x.id; });
      idbCache = merged;
      if (changed) notify('hydrate');
      return true;
    }).catch(function () { return false; });
  }

  try {
    window.addEventListener('storage', function (e) {
      if (e.key === KEY) notify('storage');
    });
  } catch (e) {}

  // Hydrate IndexedDB-only items once the shared store is ready.
  var start = function () {
    if (!store || !store.ready || !store.getAssets) { readyResolve(true); return; }
    store.ready.then(function () { return reloadFromStore(); }).then(function () {
      readyResolve(true);
    }).catch(function () { readyResolve(true); });
  };
  start();

  window.JVDSAssetBus = {
    KEY: KEY,
    KINDS: KINDS.slice(),
    MAX_ITEMS: MAX_ITEMS,
    MAX_BYTES: MAX_BYTES,
    publish: publish,
    publishSprite: publishSprite,
    publishSound: publishSound,
    publishLevel: publishLevel,
    publishPalette: publishPalette,
    publishDoc: publishDoc,
    publishStory: publishStory,
    list: list,
    latest: latest,
    get: get,
    remove: remove,
    clear: clear,
    subscribe: subscribe,
    read: read,
    ready: ready,
    reloadFromStore: reloadFromStore
  };
})();
