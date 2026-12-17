/* Stormcrest Royale direct P2P transport (WebRTC data channels, no relay server).
 *
 * One host browser can hold up to three guest browsers (four players total) in
 * a host-star. Each guest connects with its own manual invite/reply code pair.
 * The codes are base64url JSON so they survive copy and paste.
 *
 * API (synchronous; async work updates state for poll()):
 *   StormcrestP2P.supported()
 *   StormcrestP2P.host()                 -> true (host starts peer slot 1)
 *   StormcrestP2P.invite()               -> true (host adds the next guest slot, max 3)
 *   StormcrestP2P.join(offerCode)        -> true (guest)
 *   StormcrestP2P.acceptAnswer(code)     -> true (host, for the latest invite)
 *   StormcrestP2P.send(text)             -> bool (guest to host; host broadcasts)
 *   StormcrestP2P.sendTo(slot, text)     -> bool (host to one guest slot)
 *   StormcrestP2P.poll()                 -> JSON string
 *   StormcrestP2P.close()
 *
 * poll() returns { state, code, error, messages, opened, peers } where:
 *   state is idle, offering, offer-ready, joining, answer-ready, connecting,
 *   open, closed or error
 *   messages are parsed incoming objects; on the host each has __peer = slot
 *   opened lists guest slots whose channel opened since the last poll
 */
(function (global) {
  'use strict';

  var LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\])$/i;
  var MAX_GUESTS = 3;

  var role = null;
  var peers = [];
  var pendingSlot = 0;
  var inbox = [];
  var opened = [];
  var lastCode = '';
  var lastError = '';
  var forceError = false;

  function supported() {
    return typeof global.RTCPeerConnection === 'function';
  }

  function iceServers() {
    if (Array.isArray(global.STORMCREST_RTC_ICE)) return global.STORMCREST_RTC_ICE;
    if (typeof global.STORMCREST_RTC_ICE === 'string' && global.STORMCREST_RTC_ICE) {
      return global.STORMCREST_RTC_ICE.split(',').map(function (url) { return { urls: url.trim() }; }).filter(function (s) { return s.urls; });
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

  function decode(text) {
    if (!text || typeof text !== 'string' || !text.trim()) throw new Error('That code is empty.');
    var b64 = text.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var json = new global.TextDecoder().decode(base64ToBytes(b64));
    return JSON.parse(json);
  }

  function waitForIce(connection) {
    return new Promise(function (resolve) {
      if (connection.iceGatheringState === 'complete') return resolve();
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        try { connection.removeEventListener('icegatheringstatechange', check); } catch (e) {}
        resolve();
      }
      function check() {
        if (connection.iceGatheringState === 'complete') finish();
      }
      connection.addEventListener('icegatheringstatechange', check);
      setTimeout(finish, 4000);
    });
  }

  function findPeer(slot) {
    for (var i = 0; i < peers.length; i++) {
      if (peers[i].slot === slot) return peers[i];
    }
    return null;
  }

  function failPeer(peer, message) {
    peer.state = 'error';
    peer.error = message || 'Could not make a direct connection.';
    lastError = peer.error;
  }

  function failFrom(peer, err) {
    failPeer(peer, err && err.message ? err.message : String(err || 'Could not make a direct connection.'));
  }

  function teardownPeer(peer) {
    if (peer.channel) {
      peer.channel.onopen = null;
      peer.channel.onclose = null;
      peer.channel.onerror = null;
      peer.channel.onmessage = null;
      try { peer.channel.close(); } catch (e) {}
    }
    peer.channel = null;
    if (peer.pc) {
      peer.pc.ondatachannel = null;
      peer.pc.onconnectionstatechange = null;
      try { peer.pc.close(); } catch (e) {}
    }
    peer.pc = null;
  }

  function reset() {
    for (var i = 0; i < peers.length; i++) teardownPeer(peers[i]);
    peers = [];
    role = null;
    pendingSlot = 0;
    inbox = [];
    opened = [];
    lastCode = '';
    lastError = '';
    forceError = false;
  }

  function flush(peer) {
    while (peer.queue.length && peer.channel && peer.channel.readyState === 'open') {
      try { peer.channel.send(peer.queue.shift()); } catch (e) { return; }
    }
  }

  function wireChannel(peer, ch) {
    peer.channel = ch;
    ch.onopen = function () {
      if (peer.channel !== ch) return;
      peer.state = 'open';
      peer.error = '';
      opened.push(peer.slot);
      flush(peer);
    };
    ch.onclose = function () {
      if (peer.channel !== ch) return;
      if (peer.state !== 'error') peer.state = 'closed';
    };
    ch.onerror = function () {
      if (peer.channel !== ch) return;
      if (peer.state === 'open') peer.state = 'closed';
      else if (peer.state !== 'closed') failPeer(peer, 'Connection error. Check the codes and try again.');
    };
    ch.onmessage = function (event) {
      var data;
      try { data = JSON.parse(event.data); } catch (e) { return; }
      if (!data || typeof data !== 'object') return;
      if (role === 'host') data.__peer = peer.slot;
      inbox.push(data);
    };
  }

  function makeConnection(peer) {
    var connection = new global.RTCPeerConnection({ iceServers: iceServers() });
    connection.onconnectionstatechange = function () {
      if (peer.pc !== connection) return;
      if (connection.connectionState === 'failed') failPeer(peer, 'Could not connect. Check the codes and try again.');
      else if (connection.connectionState === 'disconnected' && peer.state === 'open') peer.state = 'closed';
    };
    return connection;
  }

  function addHostPeer() {
    var replaceIndex = -1;
    var slot = 0;
    for (var i = 0; i < peers.length; i++) {
      if (peers[i].state === 'closed' || peers[i].state === 'error') {
        replaceIndex = i;
        slot = peers[i].slot;
        break;
      }
    }
    if (replaceIndex < 0) {
      if (peers.length >= MAX_GUESTS) return null;
      slot = peers.length + 1;
    }
    var peer = { slot: slot, pc: null, channel: null, offerCode: '', state: 'offering', error: '', queue: [] };
    if (replaceIndex >= 0) {
      teardownPeer(peers[replaceIndex]);
      peers[replaceIndex] = peer;
    } else {
      peers.push(peer);
    }
    pendingSlot = slot;
    var connection = makeConnection(peer);
    peer.pc = connection;
    try {
      wireChannel(peer, connection.createDataChannel('stormcrest', { ordered: true }));
    } catch (e) {
      failFrom(peer, e);
      return peer;
    }
    connection.createOffer()
      .then(function (offer) { return connection.setLocalDescription(offer); })
      .then(function () { return waitForIce(connection); })
      .then(function () {
        if (peer.pc !== connection) return;
        peer.offerCode = encode({ v: 1, type: 'offer', sdp: connection.localDescription.sdp });
        peer.state = 'offer-ready';
        lastCode = peer.offerCode;
      })
      .catch(function (err) { if (peer.pc === connection) failFrom(peer, err); });
    return peer;
  }

  function host() {
    reset();
    if (!supported()) {
      lastError = 'This browser cannot make a direct peer-to-peer connection.';
      return false;
    }
    role = 'host';
    return !!addHostPeer();
  }

  function invite() {
    if (role !== 'host' || !supported()) return false;
    return !!addHostPeer();
  }

  function acceptAnswer(text) {
    if (role !== 'host') {
      lastError = 'Create an invite code first.';
      return false;
    }
    var peer = findPeer(pendingSlot);
    if (!peer || !peer.pc || (peer.state !== 'offer-ready' && peer.state !== 'connecting')) {
      lastError = 'Create an invite code first.';
      return false;
    }
    var answer;
    try {
      answer = decode(text);
      if (!answer || answer.type !== 'answer' || !answer.sdp) throw new Error('bad reply code');
    } catch (e) {
      failPeer(peer, 'That is not a reply code.');
      return false;
    }
    var connection = peer.pc;
    peer.state = 'connecting';
    peer.error = '';
    lastError = '';
    connection.setRemoteDescription({ type: 'answer', sdp: answer.sdp }).catch(function (err) {
      if (peer.pc === connection) failFrom(peer, err);
    });
    return true;
  }

  function join(offerText) {
    reset();
    if (!supported()) {
      lastError = 'This browser cannot make a direct peer-to-peer connection.';
      return false;
    }
    var offer;
    try {
      offer = decode(offerText);
      if (!offer || offer.type !== 'offer' || !offer.sdp) throw new Error('bad invite code');
    } catch (e) {
      lastError = 'That is not an invite code.';
      forceError = true;
      return false;
    }
    role = 'guest';
    var peer = { slot: 0, pc: null, channel: null, offerCode: '', state: 'joining', error: '', queue: [] };
    peers.push(peer);
    var connection = makeConnection(peer);
    peer.pc = connection;
    connection.ondatachannel = function (event) {
      if (peer.pc === connection) wireChannel(peer, event.channel);
    };
    connection.setRemoteDescription({ type: 'offer', sdp: offer.sdp })
      .then(function () { return connection.createAnswer(); })
      .then(function (answer) { return connection.setLocalDescription(answer); })
      .then(function () { return waitForIce(connection); })
      .then(function () {
        if (peer.pc !== connection) return;
        lastCode = encode({ v: 1, type: 'answer', sdp: connection.localDescription.sdp });
        peer.state = 'answer-ready';
      })
      .catch(function (err) { if (peer.pc === connection) failFrom(peer, err); });
    return true;
  }

  function sendTo(slot, text) {
    var peer = findPeer(slot);
    if (!peer) return false;
    var value = String(text == null ? '' : text);
    if (peer.channel && peer.channel.readyState === 'open') {
      try { peer.channel.send(value); return true; } catch (e) {}
    }
    if (peer.state === 'offer-ready' || peer.state === 'answer-ready' || peer.state === 'connecting' || peer.state === 'open') {
      peer.queue.push(value);
    }
    return false;
  }

  function send(text) {
    var value = String(text == null ? '' : text);
    if (role === 'host') {
      var sent = false;
      for (var i = 0; i < peers.length; i++) {
        if (sendTo(peers[i].slot, value)) sent = true;
      }
      return sent;
    }
    return sendTo(0, value);
  }

  function computeState() {
    if (forceError) return 'error';
    if (role === null) return 'idle';
    if (role === 'host') {
      if (pendingSlot) {
        var pending = findPeer(pendingSlot);
        if (pending && (pending.state === 'offering' || pending.state === 'offer-ready' || pending.state === 'connecting')) return pending.state;
      }
      var hasOpen = false;
      var hasError = false;
      for (var i = 0; i < peers.length; i++) {
        if (peers[i].state === 'open') hasOpen = true;
        if (peers[i].state === 'error') hasError = true;
      }
      if (hasOpen) return 'open';
      if (hasError) return 'error';
      if (peers.length === 0) return 'idle';
      for (var j = 0; j < peers.length; j++) {
        if (peers[j].state === 'offering' || peers[j].state === 'offer-ready' || peers[j].state === 'connecting' || peers[j].state === 'joining') return peers[j].state;
      }
      return 'closed';
    }
    if (!peers.length) return 'idle';
    return peers[0].state;
  }

  function poll() {
    var state = computeState();
    var code = '';
    if (role === 'host') {
      var pending = pendingSlot ? findPeer(pendingSlot) : null;
      code = pending && pending.offerCode ? pending.offerCode : lastCode;
    } else {
      code = lastCode;
    }
    var error = lastError;
    if (!error) {
      for (var i = 0; i < peers.length; i++) {
        if (peers[i].state === 'error' && peers[i].error) { error = peers[i].error; break; }
      }
    }
    return JSON.stringify({
      state: state,
      code: code,
      error: error,
      messages: inbox.splice(0),
      opened: opened.splice(0),
      peers: peers.map(function (p) { return { slot: p.slot, state: p.state }; })
    });
  }

  function close() {
    reset();
    lastError = '';
    lastCode = '';
    forceError = false;
  }

  global.StormcrestP2P = {
    supported: supported,
    host: host,
    invite: invite,
    join: join,
    acceptAnswer: acceptAnswer,
    send: send,
    sendTo: sendTo,
    poll: poll,
    close: close
  };
})(window);
