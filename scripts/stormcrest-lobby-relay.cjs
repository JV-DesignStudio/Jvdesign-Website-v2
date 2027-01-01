#!/usr/bin/env node
/*
 * Local classroom relay for Stormcrest Royale.
 *
 * Serves the static site and a WebSocket lobby on one origin so learners on the
 * same network can join a room by code. No accounts, no database: player names,
 * ready state and match results live in memory only and disappear with the room.
 *
 *   npm run relay:stormcrest
 *   Open http://<teacher-ip>:8789/workshops/demos/stormcrest-royale/index.html?relay=auto
 *
 * Pass ?relay=auto on the printed LAN link (or ?relay=<url>) to point the demo
 * at this relay or another one. The demo also has a direct P2P mode with no
 * relay server at all.
 *
 * Environment:
 *   STORMCREST_RELAY_PORT  default 8789
 *   STORMCREST_RELAY_HOST  default 0.0.0.0
 */
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');
const { WebSocketServer } = require('ws');

const ROOT = path.resolve(__dirname, '..');
const MAX_ROOM_CLIENTS = 32;
const GM_ACTIONS = ['cargo', 'beacon', 'storm_surge', 'reveal', 'lightning', 'supply_drop', 'undo'];
const GM_COOLDOWN_MS = 3000;
const DEFAULT_DATA_FILE = process.env.STORMCREST_RELAY_DATA || path.join(os.tmpdir(), 'stormcrest-relay-boards.json');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.pck': 'application/octet-stream',
  '.zip': 'application/zip', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg'
};

function lanScore(name, address) {
  let score = 0;
  if (/^192\.168\./.test(address)) score += 60;
  else if (/^10\./.test(address)) score += 50;
  else if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) score += 45;
  else if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(address)) score += 5;
  if (/tailscale|zerotier|wsl|vethernet|hyper-v|vmware|virtualbox|vbox|docker|loopback|tun|tap/i.test(name)) score -= 40;
  if (/wi-?fi|wlan|wireless|ethernet|eth|en\d|lan/i.test(name)) score += 15;
  return score;
}

function lanAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach((name) => {
    (nets[name] || []).forEach((net) => {
      if (net.family === 'IPv4' && !net.internal) out.push({ name, address: net.address });
    });
  });
  out.sort((a, b) => lanScore(b.name, b.address) - lanScore(a.name, a.address));
  return out.map((entry) => entry.address);
}

function cleanName(value, fallback) {
  const text = String(value == null ? '' : value).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20);
  return text || fallback;
}

function startRelay(opts) {
  opts = opts || {};
  const root = path.resolve(opts.root || ROOT);
  const port = opts.port == null ? Number(process.env.STORMCREST_RELAY_PORT || 8789) : opts.port;
  const host = opts.host || process.env.STORMCREST_RELAY_HOST || '0.0.0.0';
  const quiet = !!opts.quiet;
  const rooms = new Map();
  const dataFile = opts.dataFile === undefined ? DEFAULT_DATA_FILE : opts.dataFile;
  let saved = {};
  if (dataFile) {
    try {
      const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      if (parsed && typeof parsed === 'object') saved = parsed;
    } catch (e) {}
  }

  function persistBoards() {
    if (!dataFile) return;
    try {
      const out = {};
      for (const [code, entry] of Object.entries(saved)) {
        const boards = (entry && entry.seedBoards) || {};
        const points = (entry && entry.bracketPoints) || {};
        if (Object.keys(boards).length || Object.keys(points).length) out[code] = entry;
      }
      fs.writeFileSync(dataFile, JSON.stringify(out));
    } catch (e) {}
  }

  function remember(room) {
    saved[room.code] = {
      seedBoards: room.seedBoards, bracketPoints: room.bracketPoints,
      bracketRound: room.bracketRound || 0, bracketRounds: room.bracketRounds || 3
    };
    persistBoards();
  }

  function roomFor(code) {
    if (!rooms.has(code)) {
      const prior = saved[code] || {};
      rooms.set(code, {
        code, clients: new Map(), nextId: 1, hostId: null, status: 'lobby', seed: 0,
        bracketActive: false, bracketRound: prior.bracketRound || 0,
        bracketRounds: prior.bracketRounds || 3, bracketComplete: false, bracketChampion: '',
        bracketPoints: prior.bracketPoints || {}, seedBoards: prior.seedBoards || {},
        gmLast: 0, nextTeam: 0
      });
    }
    return rooms.get(code);
  }

  function maybeAutoAdvanceBracket(room) {
    if (!room.bracketActive || room.clients.size === 0) return false;
    const allDone = [...room.clients.values()].every((p) => !!p.result);
    if (!allDone) return false;
    const rounds = Math.max(1, room.bracketRounds || 3);
    const round = Math.max(1, room.bracketRound || 1);
    if (round >= rounds) {
      if (!room.bracketComplete) {
        room.bracketComplete = true;
        const top = bracketPointsList(room)[0];
        room.bracketChampion = top ? top.name : '';
        remember(room);
        broadcast(room, {
          type: 'bracket_done', round, champion: room.bracketChampion,
          points: bracketPointsList(room)
        });
        broadcastState(room);
      }
      return true;
    }
    room.bracketRound = round + 1;
    room.status = 'lobby';
    room.seed = 0;
    for (const p of room.clients.values()) { p.result = null; p.sync = null; p.rematchVote = false; }
    remember(room);
    broadcast(room, { type: 'reset', room: room.code, bracket: true, auto: true, round: room.bracketRound });
    broadcastState(room);
    return true;
  }

  function listStandings(room) {
    return [...room.clients.values()]
      .filter((p) => p.result)
      .map((p) => ({
        id: p.id, name: p.name, placement: p.result.placement,
        kills: p.result.kills, damage: p.result.damage,
        time: p.result.time, accuracy: p.result.accuracy, victory: p.result.victory,
        seed: p.result.seed || 0
      }))
      .sort((a, b) => a.placement - b.placement || b.kills - a.kills);
  }

  function bracketPointsList(room) {
    return Object.values(room.bracketPoints || {})
      .sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name));
  }

  function stateFor(room, viewer) {
    return {
      type: 'state', room: room.code, you: viewer ? viewer.id : -1,
      hostId: room.hostId, status: room.status,
      players: [...room.clients.values()].map((p) => ({
        id: p.id, name: p.name, character: p.character, look: p.look, hat: p.hat, banner: p.banner,
        team: p.team || 0, teamName: (p.team || 0) === 0 ? 'Red' : 'Blue',
        hasResult: !!p.result, rematch: !!p.rematchVote
      })),
      standings: listStandings(room),
      rematchVotes: [...room.clients.values()].filter((p) => p.rematchVote).length,
      rematchNeeded: Math.floor(room.clients.size / 2) + 1,
      bracketActive: !!room.bracketActive,
      bracketRound: room.bracketRound || 0,
      bracketRounds: room.bracketRounds || 3,
      bracketComplete: !!room.bracketComplete,
      bracketChampion: room.bracketChampion || '',
      bracketPoints: bracketPointsList(room),
      seedBoards: room.seedBoards || {}
    };
  }

  function send(ws, obj) {
    try { ws.send(JSON.stringify(obj)); } catch (e) {}
  }

  function broadcast(room, obj, except) {
    for (const ws of room.clients.keys()) {
      if (ws === except) continue;
      send(ws, obj);
    }
  }

  function broadcastState(room) {
    for (const [ws, viewer] of room.clients.entries()) send(ws, stateFor(room, viewer));
  }

  function listRooms() {
    return [...rooms.values()]
      .map((room) => ({
        code: room.code,
        players: room.clients.size,
        capacity: MAX_ROOM_CLIENTS,
        status: room.status,
        host: (() => { const h = [...room.clients.values()].find((p) => p.id === room.hostId); return h ? h.name : ''; })(),
        names: [...room.clients.values()].slice(0, 8).map((p) => p.name)
      }))
      .filter((room) => room.players > 0)
      .sort((a, b) => b.players - a.players || a.code.localeCompare(b.code));
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return;
    }
    if (url.pathname === '/stormcrest-rooms') {
      const body = JSON.stringify({ ok: true, rooms: listRooms() });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if (url.pathname === '/relay-health' || url.pathname === '/stormcrest-relay-health' || url.pathname === '/stormcrest-health') {
      let clients = 0;
      rooms.forEach((room) => { clients += room.clients.size; });
      const body = JSON.stringify({ ok: true, rooms: rooms.size, clients });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }); res.end('Method not allowed'); return;
    }
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); res.end('Bad path'); return; }
    let file = path.normalize(path.join(root, rel));
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end('Forbidden'); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return;
    }
    const relPath = '/' + path.relative(root, file).split(path.sep).join('/');
    if (path.extname(file).toLowerCase() === '.html' && relPath.includes('stormcrest-royale')) {
      let html = fs.readFileSync(file, 'utf8');
      if (!html.includes('stormcrest-lan-origin')) {
        const lan = lanAddresses()[0] || '127.0.0.1';
        const actualPort = server.address() && server.address().port ? server.address().port : port;
        const origin = 'http://' + lan + ':' + actualPort;
        const meta = '<meta name="stormcrest-lan-origin" content="' + origin + '">';
        html = html.includes('</head>') ? html.replace('</head>', '\t' + meta + '\n</head>') : meta + '\n' + html;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      if (req.method === 'HEAD') { res.end(); return; }
      res.end(html);
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });

  server.on('upgrade', (req, socket, head) => {
    let url;
    try { url = new URL(req.url || '/', 'http://localhost'); } catch (e) { socket.destroy(); return; }
    if (url.pathname !== '/stormcrest-lobby') { socket.destroy(); return; }
    const code = (url.searchParams.get('room') || '').toUpperCase();
    if (!/^[A-Z0-9_-]{2,12}$/.test(code)) {
      wss.handleUpgrade(req, socket, head, (ws) => { send(ws, { type: 'error', message: 'Invalid room code' }); setTimeout(() => ws.close(), 100); });
      return;
    }
    const room = roomFor(code);
    if (room.clients.size >= MAX_ROOM_CLIENTS) {
      wss.handleUpgrade(req, socket, head, (ws) => { send(ws, { type: 'error', message: 'Room is full' }); setTimeout(() => ws.close(), 100); });
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      const team = room.nextTeam || 0;
      room.nextTeam = team === 0 ? 1 : 0;
      const player = { id: room.nextId++, name: 'Ranger', character: 'Ranger', look: 'classic', hat: 'auto', banner: 'default', team, result: null, sync: null, rematchVote: false };
      if (room.hostId == null) room.hostId = player.id;
      room.clients.set(ws, player);
      ws.room = room;
      ws.player = player;
      if (!quiet) console.log('[stormcrest ' + code + '] connected (' + room.clients.size + ')');
      send(ws, { type: 'welcome', id: player.id, room: room.code, hostId: room.hostId });
      broadcastState(room);

      ws.on('message', (raw) => {
        let msg;
        try { msg = JSON.parse(String(raw)); } catch (e) { return; }
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'join') {
          player.name = cleanName(msg.name, 'Ranger ' + player.id);
          player.character = cleanName(msg.character, 'Ranger');
          player.look = cleanName(msg.look, 'classic');
          player.hat = cleanName(msg.hat, 'auto');
          player.banner = cleanName(msg.banner, 'default');
          broadcastState(room);
        } else if (msg.type === 'start') {
          if (player.id !== room.hostId) { send(ws, { type: 'error', message: 'Only the host can start' }); return; }
          const seed = Number.isFinite(Number(msg.seed)) ? Math.abs(Math.trunc(Number(msg.seed))) : 12345;
          room.status = 'playing';
          room.seed = seed;
          for (const p of room.clients.values()) { p.result = null; p.sync = null; p.rematchVote = false; }
          broadcast(room, { type: 'start', seed, room: room.code });
          broadcastState(room);
        } else if (msg.type === 'sync') {
          if (room.status !== 'playing') return;
          const px = Number(msg.x), py = Number(msg.y), pz = Number(msg.z), yaw = Number(msg.yaw);
          if (![px, py, pz, yaw].every(Number.isFinite)) return;
          const state = {
            x: Math.max(-500, Math.min(500, px)), y: Math.max(-100, Math.min(200, py)),
            z: Math.max(-500, Math.min(500, pz)), yaw,
            health: Math.max(0, Math.min(100, Number(msg.health) || 0)),
            weapon: cleanName(msg.weapon, 'pistol'),
            character: cleanName(msg.character || player.character, 'Ranger'),
            look: cleanName(msg.look || player.look, 'classic'),
            hat: cleanName(msg.hat || player.hat, 'auto'),
            banner: cleanName(msg.banner || player.banner, 'default'),
            kills: Math.max(0, Math.min(999, Number(msg.kills) || 0))
          };
          player.sync = state;
          for (const [otherWs, otherPlayer] of room.clients.entries()) {
            if (otherWs === ws || otherPlayer.id === player.id) continue;
            send(otherWs, Object.assign({ type: 'sync', id: player.id, name: player.name }, state));
          }
        } else if (msg.type === 'gm') {
          if (player.id !== room.hostId) { send(ws, { type: 'error', message: 'Only the host can use Game Master' }); return; }
          const action = cleanName(msg.action, '', 24).toLowerCase();
          if (!GM_ACTIONS.includes(action)) return;
          if (room.status !== 'playing') { send(ws, { type: 'error', message: 'Game Master runs during a match' }); return; }
          const waitLeft = GM_COOLDOWN_MS - (Date.now() - (room.gmLast || 0));
          if (waitLeft > 0) {
            send(ws, { type: 'error', message: 'Game Master cooling down (' + Math.ceil(waitLeft / 1000) + 's)' });
            return;
          }
          room.gmLast = Date.now();
          broadcast(room, { type: 'gm', action, id: player.id, name: player.name }, ws);
        } else if (msg.type === 'bracket_start') {
          if (player.id !== room.hostId) { send(ws, { type: 'error', message: 'Only the host can start the bracket' }); return; }
          const rounds = Math.max(1, Math.min(9, Math.trunc(Number(msg.rounds)) || 3));
          room.bracketActive = true;
          room.bracketRound = 1;
          room.bracketRounds = rounds;
          room.bracketComplete = false;
          room.bracketChampion = '';
          room.bracketPoints = {};
          for (const p of room.clients.values()) { p.result = null; p.sync = null; p.rematchVote = false; }
          remember(room);
          broadcast(room, { type: 'bracket', active: true, round: 1, rounds, points: [] });
          broadcastState(room);
        } else if (msg.type === 'bracket_next') {
          if (player.id !== room.hostId) { send(ws, { type: 'error', message: 'Only the host can advance the bracket' }); return; }
          room.bracketActive = true;
          room.bracketRound = Math.max(1, room.bracketRound || 0) + 1;
          room.status = 'lobby';
          room.seed = 0;
          for (const p of room.clients.values()) { p.result = null; p.sync = null; p.rematchVote = false; }
          remember(room);
          broadcast(room, { type: 'reset', room: room.code, bracket: true, round: room.bracketRound });
          broadcastState(room);
        } else if (msg.type === 'boards_reset') {
          if (player.id !== room.hostId) { send(ws, { type: 'error', message: 'Only the host can clear the seed boards' }); return; }
          room.seedBoards = {};
          remember(room);
          broadcast(room, { type: 'boards_reset' });
          broadcastState(room);
        } else if (msg.type === 'bracket_reset') {
          if (player.id !== room.hostId) { send(ws, { type: 'error', message: 'Only the host can reset the bracket' }); return; }
          room.bracketActive = false;
          room.bracketRound = 0;
          room.bracketComplete = false;
          room.bracketChampion = '';
          room.bracketPoints = {};
          room.status = 'lobby';
          room.seed = 0;
          for (const p of room.clients.values()) { p.result = null; p.sync = null; p.rematchVote = false; }
          remember(room);
          broadcast(room, { type: 'bracket_reset', active: false, round: 0, points: [] });
          broadcastState(room);
        } else if (msg.type === 'event') {
          if (room.status !== 'playing') return;
          const kind = cleanName(msg.event, '', 24);
          if (!kind) return;
          const ev = {
            type: 'event', event: kind, id: player.id, name: player.name,
            x: Math.max(-500, Math.min(500, Number(msg.x) || 0)),
            y: Math.max(-100, Math.min(200, Number(msg.y) || 0)),
            z: Math.max(-500, Math.min(500, Number(msg.z) || 0)),
            dx: Math.max(-1, Math.min(1, Number(msg.dx) || 0)),
            dy: Math.max(-1, Math.min(1, Number(msg.dy) || 0)),
            dz: Math.max(-1, Math.min(1, Number(msg.dz) || 0)),
            weapon: cleanName(msg.weapon, 'pistol', 24),
            target: Math.max(0, Math.min(64, Math.trunc(Number(msg.target) || 0))),
            damage: Math.max(0, Math.min(500, Number(msg.damage) || 0)),
            headshot: !!msg.headshot
          };
          broadcast(room, ev, ws);
        } else if (msg.type === 'result') {
          const resultSeed = Number.isFinite(Number(msg.seed)) && Number(msg.seed) > 0 ? Math.abs(Math.trunc(Number(msg.seed))) : (room.seed || 0);
          player.result = {
            placement: Math.max(1, Number(msg.placement) || 1),
            kills: Math.max(0, Number(msg.kills) || 0),
            damage: Math.max(0, Number(msg.damage) || 0),
            time: Math.max(0, Number(msg.time) || 0),
            accuracy: Math.max(0, Number(msg.accuracy) || 0),
            victory: !!msg.victory,
            seed: resultSeed
          };
          const boardRow = {
            name: player.name, placement: player.result.placement, kills: player.result.kills,
            damage: player.result.damage, time: player.result.time, accuracy: player.result.accuracy,
            victory: player.result.victory, seed: resultSeed
          };
          if (!room.seedBoards[resultSeed]) room.seedBoards[resultSeed] = [];
          room.seedBoards[resultSeed].push(boardRow);
          room.seedBoards[resultSeed].sort((a, b) => a.placement - b.placement || b.kills - a.kills);
          if (room.seedBoards[resultSeed].length > 100) room.seedBoards[resultSeed].length = 100;
          if (room.bracketActive) {
            if (!room.bracketPoints[player.name]) room.bracketPoints[player.name] = { name: player.name, points: 0, wins: 0, rounds: 0 };
            const entry = room.bracketPoints[player.name];
            entry.points += Math.max(1, room.clients.size - player.result.placement + 1);
            if (player.result.victory) entry.wins += 1;
            entry.rounds += 1;
          }
          remember(room);
          broadcast(room, { type: 'standings', standings: listStandings(room) });
          broadcastState(room);
          maybeAutoAdvanceBracket(room);
        } else if (msg.type === 'rematch_vote') {
          if (room.status === 'lobby') return;
          player.rematchVote = true;
          const voters = [...room.clients.values()].filter((p) => p.rematchVote).length;
          const needed = Math.floor(room.clients.size / 2) + 1;
          if (voters >= needed) {
            room.status = 'lobby';
            room.seed = 0;
            for (const p of room.clients.values()) {
              p.result = null;
              p.sync = null;
              p.rematchVote = false;
            }
            broadcast(room, { type: 'reset', room: room.code, rematch: true });
          }
          broadcastState(room);
        } else if (msg.type === 'reset') {
          if (player.id !== room.hostId) return;
          room.status = 'lobby';
          room.seed = 0;
          for (const p of room.clients.values()) {
            p.result = null;
            p.sync = null;
            p.rematchVote = false;
          }
          broadcast(room, { type: 'reset', room: room.code });
          broadcastState(room);
        } else if (msg.type === 'ping') {
          send(ws, { type: 'pong' });
        }
      });

      ws.on('close', () => {
        room.clients.delete(ws);
        if (!quiet) console.log('[stormcrest ' + code + '] disconnected (' + room.clients.size + ')');
        if (room.clients.size === 0) {
          rooms.delete(code);
          return;
        }
        if (room.hostId === player.id) {
          room.hostId = room.clients.values().next().value.id;
        }
        if (room.status !== 'lobby') {
          const voters = [...room.clients.values()].filter((p) => p.rematchVote).length;
          if (voters >= Math.floor(room.clients.size / 2) + 1) {
            room.status = 'lobby';
            room.seed = 0;
            for (const p of room.clients.values()) { p.result = null; p.sync = null; p.rematchVote = false; }
            broadcast(room, { type: 'reset', room: room.code, rematch: true });
          }
        }
        broadcastState(room);
      });
      ws.on('error', () => { try { ws.close(); } catch (e) {} });
    });
  });

  server.on('listening', () => {
    if (quiet) return;
    const actualPort = server.address() && server.address().port ? server.address().port : port;
    console.log('\nStormcrest Royale classroom relay');
    console.log('  Teacher: http://localhost:' + actualPort + '/workshops/demos/stormcrest-royale/index.html?relay=auto&host=1');
    lanAddresses().forEach((ip) => {
      console.log('  Teacher LAN: http://' + ip + ':' + actualPort + '/workshops/demos/stormcrest-royale/index.html?relay=auto&host=1');
    });
    console.log('  Students: open the class link copied in the lobby (ends ?room=CODE) or the teacher code.');
    console.log('  Health:  http://localhost:' + actualPort + '/stormcrest-health');
    console.log('  Rooms:   http://localhost:' + actualPort + '/stormcrest-rooms');
    console.log('  Class flow: open the teacher link (it makes a room), send the class link to students, then press Start Match.');
    console.log('  Press Ctrl+C to stop.\n');
    if (opts.open) {
      const localUrl = 'http://localhost:' + actualPort + '/workshops/demos/stormcrest-royale/index.html?relay=auto&host=1';
      const command = process.platform === 'win32' ? 'start "" "' + localUrl + '"'
        : process.platform === 'darwin' ? 'open "' + localUrl + '"' : 'xdg-open "' + localUrl + '"';
      setTimeout(() => exec(command, () => {}), 250);
    }
  });

  server.listen(port, host);
  server.relayRooms = rooms;
  return server;
}

if (require.main === module) startRelay({ open: process.argv.includes('--open') });
module.exports = { startRelay };
