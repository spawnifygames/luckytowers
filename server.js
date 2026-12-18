#!/usr/bin/env node
/* ==========================================================================
   LUCKY TOWERS — tiny zero-dependency room server
   --------------------------------------------------------------------------
   Serves the static game files and relays room messages over WebSockets.
   Usage:
     node server.js            (port 8080)
     node server.js 3000       (custom port)
     PORT=3000 node server.js
   No npm packages needed — the WebSocket upgrade + framing is hand-rolled.
   ========================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = (() => {
  const arg = process.argv.slice(2).find((a) => /^\d+$/.test(a));
  const n = parseInt(process.env.PORT || arg || '8080', 10);
  return (n > 0 && n < 65536) ? n : 8080;
})();

const MAX_GUESTS_PER_ROOM = 7;        // host + 7 guests = 8 humans max
const MAX_WS_PAYLOAD = 1024 * 1024;   // 1 MB safety cap
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I/O to avoid typos
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/* --------------------------------- static -------------------------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const server = http.createServer((req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', 'Allow': 'GET, HEAD' });
      res.end('Method not allowed');
      return;
    }
    const rawUrl = req.url || '/';
    const pathname = decodeURIComponent(rawUrl.split('?')[0].split('#')[0]);
    let rel = pathname === '/' ? '/index.html' : pathname;
    // resolve inside ROOT and refuse anything that escapes the game folder
    const filePath = path.resolve(ROOT, '.' + rel);
    if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    fs.stat(filePath, (err, st) => {
      if (err || !st.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const type = MIME[ext] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': st.size,
        'Cache-Control': ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff'
      });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(filePath).pipe(res);
    });
  } catch (err) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
  }
});

/* -------------------------------- websocket ------------------------------- */
function makeAcceptKey(key) {
  return crypto.createHash('sha1').update(String(key).trim() + WS_GUID).digest('base64');
}

function encodeFrame(opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload || '', 'utf8');
  const len = data.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len <= 0xffff) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeUInt32BE(Math.floor(len / 0x100000000), 2);
    header.writeUInt32BE(len >>> 0, 6);
  }
  return Buffer.concat([header, data]);
}

function wsSend(conn, obj) {
  if (!conn || conn.closed || conn.socket.destroyed || !conn.upgraded) return false;
  try {
    conn.socket.write(encodeFrame(0x1, JSON.stringify(obj)));
    return true;
  } catch (err) {
    return false;
  }
}

function wsClose(conn, code, reason) {
  if (!conn || conn.closed) return;
  try {
    let payload = Buffer.alloc(0);
    if (code) {
      const r = Buffer.from(String(reason || ''), 'utf8').slice(0, 120);
      payload = Buffer.alloc(2 + r.length);
      payload.writeUInt16BE(code, 0);
      r.copy(payload, 2);
    }
    conn.socket.write(encodeFrame(0x8, payload));
  } catch (err) { /* ignore */ }
  try { conn.socket.end(); } catch (err) { /* ignore */ }
  conn.closed = true;
}

const rooms = new Map();

function genRoomCode() {
  for (let attempt = 0; attempt < 50; attempt++) {
    const bytes = crypto.randomBytes(4);
    let code = '';
    for (let i = 0; i < 4; i++) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    if (!rooms.has(code)) return code;
  }
  // extremely unlikely fallback
  let code;
  do {
    code = CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)] +
      CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)] +
      CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)] +
      CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  } while (rooms.has(code));
  return code;
}

function cleanupConn(conn) {
  if (!conn || conn.cleaned) return;
  conn.cleaned = true;
  const code = conn.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  conn.roomCode = null;
  if (!room) return;
  if (conn.isHost) {
    // tell every guest the room is gone, then release them
    for (const guest of room.guests.values()) {
      wsSend(guest, { t: 'host-left' });
      guest.roomCode = null;
      guest.isHost = false;
      guest.peerId = null;
      guest.hostLeft = true;
      // end the socket shortly after the notice has flushed
      setTimeout(() => { try { wsClose(guest, 1001, 'host-left'); } catch (e) {} }, 30);
    }
    room.guests.clear();
    if (rooms.get(code) === room) rooms.delete(code);
  } else if (conn.peerId !== null && conn.peerId !== undefined) {
    if (room.guests.get(conn.peerId) === conn) {
      room.guests.delete(conn.peerId);
      wsSend(room.host, { t: 'peer-leave', peerId: conn.peerId });
    }
    conn.peerId = null;
  }
}

function handleText(conn, text) {
  let msg;
  try { msg = JSON.parse(text); } catch (err) { return; }
  if (!msg || typeof msg !== 'object') return;
  const t = msg.t;

  if (t === 'create') {
    if (conn.roomCode) { wsSend(conn, { t: 'error', msg: 'Already in a room.' }); return; }
    const code = genRoomCode();
    const room = { code, host: conn, guests: new Map(), nextPeerId: 1, createdAt: Date.now() };
    rooms.set(code, room);
    conn.roomCode = code;
    conn.isHost = true;
    wsSend(conn, { t: 'created', code });
    return;
  }

  if (t === 'join') {
    if (conn.roomCode || conn.hostLeft) return;
    const code = String(msg.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    const room = rooms.get(code);
    if (!room) { wsSend(conn, { t: 'error', msg: 'No room with that code. Double-check the 4 letters!' }); return; }
    if (room.guests.size >= MAX_GUESTS_PER_ROOM) {
      wsSend(conn, { t: 'error', msg: 'That room is full (8 players max).' });
      return;
    }
    const peerId = room.nextPeerId++;
    conn.roomCode = code;
    conn.isHost = false;
    conn.peerId = peerId;
    room.guests.set(peerId, conn);
    wsSend(conn, { t: 'joined', code, peerId });
    wsSend(room.host, { t: 'peer-join', peerId });
    return;
  }

  if (t === 'relay') {
    const room = conn.roomCode ? rooms.get(conn.roomCode) : null;
    if (!room) return;
    if (conn.isHost) {
      if (msg.to === 'all') {
        for (const guest of room.guests.values()) wsSend(guest, { t: 'relay', d: msg.d });
      } else {
        const guest = room.guests.get(msg.to);
        if (guest) wsSend(guest, { t: 'relay', d: msg.d });
      }
    } else if (conn.peerId !== null && conn.peerId !== undefined) {
      wsSend(room.host, { t: 'relay', from: conn.peerId, d: msg.d });
    }
    return;
  }

  if (t === 'leave') {
    cleanupConn(conn);
    try { wsClose(conn, 1000, 'bye'); } catch (err) { /* ignore */ }
    return;
  }
}

function handleUpgrade(req, socket) {
  const url = (req.url || '').split('?')[0];
  if (url !== '/ws') {
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const key = req.headers['sec-websocket-key'];
  const upgrade = String(req.headers['upgrade'] || '').toLowerCase();
  const version = req.headers['sec-websocket-version'];
  if (!key || upgrade !== 'websocket' || String(version) !== '13') {
    socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const accept = makeAcceptKey(key);
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  );
  socket.setNoDelay(true);

  const conn = {
    socket, upgraded: true, closed: false, cleaned: false,
    buf: Buffer.alloc(0), roomCode: null, isHost: false, peerId: null,
    fragOpcode: 0, fragChunks: [], fragLen: 0, alive: true, hostLeft: false
  };

  function fail(code, reason) {
    cleanupConn(conn);
    wsClose(conn, code, reason);
  }

  function onFrame(opcode, payload, fin) {
    if (opcode === 0x8) { // close
      cleanupConn(conn);
      wsClose(conn, 1000, 'bye');
      return;
    }
    if (opcode === 0x9) { // ping
      if (!conn.closed) { try { socket.write(encodeFrame(0xA, payload)); } catch (err) { /* ignore */ } }
      return;
    }
    if (opcode === 0xA) { conn.alive = true; return; }
    if (opcode === 0x1 || opcode === 0x2) {
      if (fin) {
        if (opcode === 0x1) handleText(conn, payload.toString('utf8'));
        return;
      }
      conn.fragOpcode = opcode;
      conn.fragChunks = [payload];
      conn.fragLen = payload.length;
      return;
    }
    if (opcode === 0x0) { // continuation
      if (!conn.fragOpcode) return;
      conn.fragLen += payload.length;
      if (conn.fragLen > MAX_WS_PAYLOAD) { fail(1009, 'too big'); return; }
      conn.fragChunks.push(payload);
      if (fin) {
        const full = Buffer.concat(conn.fragChunks);
        const op = conn.fragOpcode;
        conn.fragOpcode = 0; conn.fragChunks = []; conn.fragLen = 0;
        if (op === 0x1) handleText(conn, full.toString('utf8'));
      }
      return;
    }
    // unknown opcode
    fail(1002, 'bad opcode');
  }

  socket.on('data', (chunk) => {
    if (conn.closed) return;
    conn.buf = conn.buf.length ? Buffer.concat([conn.buf, chunk]) : chunk;
    try {
      while (conn.buf.length >= 2) {
        const b0 = conn.buf[0], b1 = conn.buf[1];
        const fin = (b0 & 0x80) !== 0;
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let len = b1 & 0x7f;
        let offset = 2;
        if (!masked) { fail(1002, 'mask required'); return; }
        if (len === 126) {
          if (conn.buf.length < 4) return;
          len = conn.buf.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (conn.buf.length < 10) return;
          const hi = conn.buf.readUInt32BE(2);
          const lo = conn.buf.readUInt32BE(6);
          if (hi !== 0 || lo > MAX_WS_PAYLOAD) { fail(1009, 'too big'); return; }
          len = lo;
          offset = 10;
        }
        if (len > MAX_WS_PAYLOAD) { fail(1009, 'too big'); return; }
        if (conn.buf.length < offset + 4 + len) return;
        const mask = conn.buf.subarray(offset, offset + 4);
        offset += 4;
        const payload = Buffer.allocUnsafe(len);
        for (let i = 0; i < len; i++) payload[i] = conn.buf[offset + i] ^ mask[i & 3];
        conn.buf = conn.buf.subarray(offset + len);
        conn.alive = true;
        onFrame(opcode, payload, fin);
        if (conn.closed) return;
      }
    } catch (err) {
      fail(1011, 'server error');
    }
  });

  socket.on('close', () => { cleanupConn(conn); conn.closed = true; });
  socket.on('error', () => { cleanupConn(conn); conn.closed = true; });
}

server.on('upgrade', (req, socket) => {
  try {
    handleUpgrade(req, socket);
  } catch (err) {
    try { socket.destroy(); } catch (e) { /* ignore */ }
  }
});

// keep-alive ping so abandoned rooms do not linger forever
const allSockets = new Set();
// (tracked lightly via the upgrade handler below)
server.on('connection', (socket) => {
  allSockets.add(socket);
  socket.on('close', () => allSockets.delete(socket));
});
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.host) {
      try { room.host.socket.write(encodeFrame(0x9, Buffer.alloc(0))); } catch (err) { /* ignore */ }
    }
    for (const g of room.guests.values()) {
      try { g.socket.write(encodeFrame(0x9, Buffer.alloc(0))); } catch (err) { /* ignore */ }
    }
    // drop rooms whose host socket is gone without a clean close
    if (room.host.closed || room.host.socket.destroyed) cleanupConn(room.host);
  }
}, 25000).unref();

/* --------------------------------- listen -------------------------------- */
function lanAddresses() {
  const out = [];
  try {
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const info of ifaces[name] || []) {
        if (info.family === 'IPv4' && !info.internal) out.push(info.address);
      }
    }
  } catch (err) { /* ignore */ }
  return out;
}

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Try: node server.js ${PORT + 1}`);
  } else {
    console.error('Server error:', err && err.message ? err.message : err);
  }
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  LUCKY TOWERS — room server');
  console.log('  --------------------------');
  console.log(`  Local:    http://localhost:${PORT}`);
  const ips = lanAddresses();
  for (const ip of ips) console.log(`  Network:  http://${ip}:${PORT}   (friends on your Wi-Fi open this)`);
  console.log('');
  console.log('  Open the page, pick "Host room" to get a 4-letter code,');
  console.log('  then friends pick "Join room" and type it in.');
  console.log('  Press Ctrl+C to stop.');
  console.log('');
});
