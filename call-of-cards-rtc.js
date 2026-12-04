/* Call of the Cards direct play (WebRTC).
 *
 * The site is static, so this is the serverless transport for Online Friend:
 * a direct peer-to-peer data channel between two browsers. The connection is
 * set up with a manual offer/answer exchange, so it works across browsers,
 * profiles and devices with no relay and no accounts.
 *
 * API:
 *   CocRtc.supported()
 *   CocRtc.host(room, handlers)              -> session
 *   CocRtc.guest(room, offerCode, handlers)  -> session
 *
 * A session is:
 *   { role, transport, ready, pc, acceptAnswer(code) }
 * where `transport` matches the CallOfCardsOnline transport shape
 * ({ send, close, isOpen, kind }), `ready` resolves to the code to hand over
 * (the offer for the host, the reply for the guest), and `acceptAnswer` is
 * host-only.
 *
 * The codes are base64url-encoded JSON so they survive being pasted into a URL
 * hash or a chat message.
 */
(function (global) {
  'use strict';

  var LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\])$/i;

  function supported() {
    return typeof global.RTCPeerConnection === 'function';
  }

  function iceServers() {
    if (Array.isArray(global.COC_RTC_ICE)) return global.COC_RTC_ICE;
    if (typeof global.COC_RTC_ICE === 'string' && global.COC_RTC_ICE) {
      return global.COC_RTC_ICE.split(',').map(function (url) { return { urls: url.trim() }; }).filter(function (s) { return s.urls; });
    }
    // Same machine (localhost) needs no STUN, so tests and local play stay quick.
    try { if (LOCAL_HOSTS.test(global.location.hostname)) return []; } catch (e) {}
    return [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ];
  }

  function bytesToBase64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return global.btoa(bin);
  }

  function base64ToBytes(text) {
    var bin = global.atob(text);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function encode(obj) {
    var json = JSON.stringify(obj);
    var bytes = new global.TextEncoder().encode(json);
    return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decode(code) {
    if (!code || typeof code !== 'string') throw new Error('That code is empty.');
    var b64 = code.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var json = new global.TextDecoder().decode(base64ToBytes(b64));
    return JSON.parse(json);
  }

  function waitForIce(pc, timeoutMs) {
    return new Promise(function (resolve) {
      if (pc.iceGatheringState === 'complete') return resolve();
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        try { pc.removeEventListener('icegatheringstatechange', check); } catch (e) {}
        resolve();
      }
      function check() {
        if (pc.iceGatheringState === 'complete') finish();
      }
      pc.addEventListener('icegatheringstatechange', check);
      setTimeout(finish, timeoutMs || 3000);
    });
  }

  function session(role, room, handlers, offerCode) {
    handlers = handlers || {};
    var pc = new global.RTCPeerConnection({ iceServers: iceServers() });
    var channel = null;
    var queue = [];
    var closed = false;

    function flush() {
      while (queue.length && channel && channel.readyState === 'open') {
        try { channel.send(queue.shift()); } catch (e) { return; }
      }
    }

    function wire(ch) {
      channel = ch;
      ch.onopen = function () {
        if (handlers.onStatus) handlers.onStatus('open');
        flush();
      };
      ch.onclose = function () {
        if (!closed && handlers.onStatus) handlers.onStatus('closed');
      };
      ch.onerror = function () {
        if (handlers.onStatus) handlers.onStatus('error');
      };
      ch.onmessage = function (event) {
        var data;
        try { data = JSON.parse(event.data); } catch (e) { return; }
        if (handlers.onMessage) handlers.onMessage(data);
      };
    }

    if (role === 'host') wire(pc.createDataChannel('coc', { ordered: true }));
    else pc.ondatachannel = function (event) { wire(event.channel); };

    pc.onconnectionstatechange = function () {
      var state = pc.connectionState;
      if (state === 'failed' && handlers.onStatus) handlers.onStatus('error');
    };

    var transport = {
      kind: 'webrtc',
      send: function (msg) {
        var text = JSON.stringify(msg);
        if (channel && channel.readyState === 'open') {
          try { channel.send(text); return; } catch (e) {}
        }
        queue.push(text);
      },
      close: function () {
        closed = true;
        queue.length = 0;
        try { if (channel) channel.close(); } catch (e) {}
        try { pc.close(); } catch (e) {}
      },
      isOpen: function () { return !!(channel && channel.readyState === 'open'); }
    };

    var ready;
    if (role === 'host') {
      ready = pc.createOffer()
        .then(function (offer) { return pc.setLocalDescription(offer); })
        .then(function () { return waitForIce(pc); })
        .then(function () {
          return encode({ v: 1, type: 'offer', room: room, sdp: pc.localDescription.sdp });
        });
    } else {
      if (!offerCode) throw new Error('This invite link is missing its connect code. Ask your friend for a fresh link.');
      var offer = decode(offerCode);
      if (!offer || offer.type !== 'offer' || !offer.sdp) throw new Error('That invite link is missing its connect code.');
      if (offer.room && String(offer.room) !== String(room)) throw new Error('That invite link is for a different room.');
      ready = pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp })
        .then(function () { return pc.createAnswer(); })
        .then(function (answer) { return pc.setLocalDescription(answer); })
        .then(function () { return waitForIce(pc); })
        .then(function () {
          return encode({ v: 1, type: 'answer', room: room, sdp: pc.localDescription.sdp });
        });
    }

    return {
      role: role,
      transport: transport,
      ready: ready,
      pc: pc,
      acceptAnswer: function (code) {
        if (role !== 'host') return Promise.reject(new Error('Only the host accepts a reply code.'));
        var answer;
        try { answer = decode(code); } catch (e) { return Promise.reject(new Error('That reply code is not valid.')); }
        if (!answer || answer.type !== 'answer' || !answer.sdp) return Promise.reject(new Error('That is not a reply code.'));
        return pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
      }
    };
  }

  global.CocRtc = {
    supported: supported,
    encode: encode,
    decode: decode,
    host: function (room, handlers) { return session('host', room, handlers); },
    guest: function (room, offerCode, handlers) { return session('guest', room, handlers, offerCode); }
  };
})(window);
