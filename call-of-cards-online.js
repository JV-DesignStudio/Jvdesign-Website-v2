/* Call of the Cards online helpers.
 *
 * The game rules live in call-of-cards-engine.js. This file only knows about
 * rooms and transports, so the same game can run over BroadcastChannel (the
 * default, same-browser tabs), a WebSocket room relay, or a custom WebRTC /
 * Trystero factory supplied by the host page.
 *
 * The bundled relay (scripts/coc-online-relay.cjs) serves the site and the
 * WebSocket on the same origin. Open the game with ?relay=auto, or run the
 * relay on port 8788, and WebSocket is used automatically. Otherwise the
 * default is BroadcastChannel for tabs on the same browser.
 *
 * Optional configuration before this file loads:
 *   window.COC_ONLINE_WS = 'wss://example.com/coc-room';
 *   window.COC_ONLINE_TRANSPORT = function (room, handlers) {
 *     return { kind: 'trystero', send: function (msg) {}, close: function () {} };
 *   };
 */
(function (global) {
  'use strict';

  var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function roomFromUrl() {
    try {
      return new URL(global.location.href).searchParams.get('room') || '';
    } catch (e) {
      return '';
    }
  }

  function makeRoomCode() {
    var out = '';
    var cryptoObj = global.crypto || global.msCrypto;
    if (cryptoObj && cryptoObj.getRandomValues) {
      var values = new Uint32Array(6);
      cryptoObj.getRandomValues(values);
      for (var i = 0; i < values.length; i++) out += ALPHABET[values[i] % ALPHABET.length];
    } else {
      for (var j = 0; j < 6; j++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    }
    return out;
  }

  function inviteLink(room) {
    var url = new URL(global.location.href);
    url.searchParams.set('room', room);
    // Keep the relay choice when the host is using ?relay=auto or a custom URL.
    var relay = url.searchParams.get('relay');
    if (!relay && typeof global.COC_ONLINE_WS === 'string' && global.COC_ONLINE_WS) relay = global.COC_ONLINE_WS;
    if (relay) url.searchParams.set('relay', relay);
    url.hash = '';
    return url.toString();
  }

  function relayFromQuery() {
    try {
      var relay = new URL(global.location.href).searchParams.get('relay');
      if (!relay) return '';
      if (relay === '1' || relay === 'auto') {
        var proto = global.location.protocol === 'https:' ? 'wss://' : 'ws://';
        return proto + global.location.host;
      }
      if (/^wss?:\/\//i.test(relay)) return relay;
    } catch (e) {}
    return '';
  }

  function defaultRelayUrl() {
    if (typeof global.COC_ONLINE_WS === 'string' && global.COC_ONLINE_WS) return global.COC_ONLINE_WS;
    var fromQuery = relayFromQuery();
    if (fromQuery) return fromQuery;
    if (global.location.port === '8788') {
      var proto = global.location.protocol === 'https:' ? 'wss://' : 'ws://';
      return proto + global.location.host;
    }
    return '';
  }

  function seedFromRoom(room) {
    var h = 2166136261 >>> 0;
    var s = String(room || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeTransport(room, handlers) {
    handlers = handlers || {};

    if (typeof global.COC_ONLINE_TRANSPORT === 'function') {
      var custom = global.COC_ONLINE_TRANSPORT(room, handlers);
      if (custom && typeof custom.send === 'function') return custom;
    }

    var wsUrl = defaultRelayUrl();
    if (wsUrl) {
      var socket;
      var closed = false;
      var queue = [];
      var connect = function () {
        try {
          socket = new global.WebSocket(wsUrl + (wsUrl.indexOf('?') >= 0 ? '&' : '?') + 'room=' + encodeURIComponent(room));
        } catch (e) {
          if (handlers.onStatus) handlers.onStatus('error');
          return;
        }
        socket.onopen = function () {
          if (handlers.onStatus) handlers.onStatus('open');
          while (queue.length) socket.send(queue.shift());
        };
        socket.onmessage = function (event) {
          var data;
          try { data = JSON.parse(event.data); } catch (e) { return; }
          if (handlers.onMessage) handlers.onMessage(data);
        };
        socket.onclose = function () {
          if (!closed && handlers.onStatus) handlers.onStatus('closed');
        };
        socket.onerror = function () {
          if (handlers.onStatus) handlers.onStatus('error');
        };
      };
      connect();
      return {
        kind: 'websocket',
        send: function (msg) {
          var text = JSON.stringify(msg);
          if (socket && socket.readyState === 1) socket.send(text);
          else queue.push(text);
        },
        close: function () {
          closed = true;
          if (socket) socket.close();
        },
        isOpen: function () { return !!socket && socket.readyState === 1; }
      };
    }

    if (typeof global.BroadcastChannel === 'undefined') {
      if (handlers.onStatus) handlers.onStatus('unsupported');
      return {
        kind: 'unsupported',
        send: function () {},
        close: function () {},
        isOpen: function () { return false; }
      };
    }

    var channel = new global.BroadcastChannel('coc-online-' + room);
    channel.onmessage = function (event) {
      if (handlers.onMessage) handlers.onMessage(event.data);
    };
    channel.onmessageerror = function () {
      if (handlers.onStatus) handlers.onStatus('error');
    };
    if (handlers.onStatus) {
      setTimeout(function () { handlers.onStatus('open'); }, 0);
    }
    return {
      kind: 'broadcast',
      send: function (msg) {
        try { channel.postMessage(msg); } catch (e) {}
      },
      close: function () {
        try { channel.close(); } catch (e) {}
      },
      isOpen: function () { return true; }
    };
  }

  global.CocOnline = {
    roomFromUrl: roomFromUrl,
    makeRoomCode: makeRoomCode,
    inviteLink: inviteLink,
    seedFromRoom: seedFromRoom,
    relayUrl: defaultRelayUrl,
    makeTransport: makeTransport
  };
})(window);
