#!/usr/bin/env node
/*
 * Local Call of the Cards relay.
 *
 * Serves the website and the WebSocket room on one origin, so two devices on
 * the same network can play without any extra configuration:
 *
 *   npm run relay:cards
 *   open http://<host-ip>:8788/games/call_of_the_cards.html?relay=auto
 *
 * The invite link keeps ?relay=auto, so the guest joins over WebSocket too.
 * The game falls back to BroadcastChannel when this relay is not used.
 *
 * Environment:
 *   COC_RELAY_PORT  default 8788
 *   COC_RELAY_HOST  default 0.0.0.0
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { WebSocketServer } = require('ws');

const ROOT = path.resolve(__dirname, '..');
const MAX_ROOM_CLIENTS = 4;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8'
};

function lanAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach((name) => {
    (nets[name] || []).forEach((net) => {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    });
  });
  return out;
}

function startRelay(opts) {
  opts = opts || {};
  const root = path.resolve(opts.root || ROOT);
  const port = opts.port == null ? Number(process.env.COC_RELAY_PORT || 8788) : opts.port;
  const host = opts.host || process.env.COC_RELAY_HOST || '0.0.0.0';
  const quiet = !!opts.quiet;
  const rooms = new Map();

  function getRoom(code) {
    if (!rooms.has(code)) rooms.set(code, { clients: new Set() });
    return rooms.get(code);
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname === '/relay-health') {
      let clients = 0;
      rooms.forEach((room) => { clients += room.clients.size; });
      const body = JSON.stringify({ ok: true, rooms: rooms.size, clients: clients });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end('Method not allowed');
      return;
    }
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); res.end('Bad path'); return; }
    let file = path.normalize(path.join(root, rel));
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end('Forbidden'); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  server.on('upgrade', (req, socket, head) => {
    let url;
    try { url = new URL(req.url || '/', 'http://localhost'); } catch (e) { socket.destroy(); return; }
    if (url.pathname !== '/' && url.pathname !== '/ws') { socket.destroy(); return; }
    const code = (url.searchParams.get('room') || '').toUpperCase();
    if (!/^[A-Z0-9_-]{2,32}$/.test(code)) { socket.destroy(); return; }

    const room = getRoom(code);
    if (room.clients.size >= MAX_ROOM_CLIENTS) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        try { ws.send(JSON.stringify({ type: 'busy', from: 'relay' })); } catch (e) {}
        setTimeout(() => { try { ws.close(); } catch (e) {} }, 120);
      });
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      room.clients.add(ws);
      ws.roomCode = code;
      if (!quiet) console.log('[room ' + code + '] connected (' + room.clients.size + ')');
      try { ws.send(JSON.stringify({ type: 'hello', clients: room.clients.size })); } catch (e) {}
      for (const peer of room.clients) {
        if (peer !== ws) {
          try { peer.send(JSON.stringify({ type: 'presence', clients: room.clients.size })); } catch (e) {}
        }
      }

      ws.on('message', (raw) => {
        const text = String(raw);
        for (const peer of room.clients) {
          if (peer !== ws) {
            try { peer.send(text); } catch (e) {}
          }
        }
      });

      ws.on('close', () => {
        room.clients.delete(ws);
        if (!quiet) console.log('[room ' + code + '] disconnected (' + room.clients.size + ')');
        for (const peer of room.clients) {
          try { peer.send(JSON.stringify({ type: 'presence', clients: room.clients.size })); } catch (e) {}
          if (room.clients.size === 1) {
            try { peer.send(JSON.stringify({ type: 'bye', from: 'relay' })); } catch (e) {}
          }
        }
        if (room.clients.size === 0) rooms.delete(code);
      });

      ws.on('error', () => {
        try { ws.close(); } catch (e) {}
      });
    });
  });

  server.on('listening', () => {
    if (quiet) return;
    const address = server.address();
    const actualPort = address && address.port ? address.port : port;
    console.log('');
    console.log('Call of the Cards relay');
    console.log('  Local:   http://localhost:' + actualPort + '/games/call_of_the_cards.html?relay=auto');
    lanAddresses().forEach((ip) => {
      console.log('  Network: http://' + ip + ':' + actualPort + '/games/call_of_the_cards.html?relay=auto');
    });
    console.log('  Health:  http://localhost:' + actualPort + '/relay-health');
    console.log('  Press Ctrl+C to stop.');
    console.log('');
  });

  server.listen(port, host);
  server.relayRooms = rooms;
  return server;
}

if (require.main === module) {
  const server = startRelay({});
  const stop = () => {
    try { server.close(); } catch (e) {}
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

module.exports = { startRelay };
