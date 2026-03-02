const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { readDb, writeDb } = require('./db');

const PORT = process.env.PORT || 3000;

function modeToMax(mode) {
  if (mode === 'easy') return 8;
  if (mode === 'hard') return 24;
  return 48;
}

function generateBoard(maxNumber) {
  const arr = Array.from({ length: maxNumber }, (_, idx) => idx + 1);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function sendJson(res, code, payload) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

function getContentType(filePath) {
  if (filePath.endsWith('.html')) return 'text/html';
  if (filePath.endsWith('.css')) return 'text/css';
  if (filePath.endsWith('.js')) return 'application/javascript';
  if (filePath.endsWith('.png')) return 'image/png';
  return 'text/plain';
}

function createRoom(mode) {
  const db = readDb();
  let code = generateCode();
  while (db.rooms[code]) code = generateCode();

  const maxNumber = modeToMax(mode);
  db.rooms[code] = {
    code,
    mode,
    maxNumber,
    board: generateBoard(maxNumber),
    players: {},
    updatedAt: Date.now(),
  };

  writeDb(db);
  return db.rooms[code];
}

function roomState(room) {
  return {
    roomCode: room.code,
    mode: room.mode,
    maxNumber: room.maxNumber,
    board: room.board,
    players: Object.keys(room.players).map((id) => ({
      playerId: id,
      progress: room.players[id].progress,
      status: room.players[id].status,
    })),
  };
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/api/create-room' && req.method === 'POST') {
    const body = await parseBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { error: 'Invalid JSON payload.' });

    const room = createRoom(body.mode || 'easy');
    return sendJson(res, 201, { roomCode: room.code });
  }

  if (req.url === '/api/join-room' && req.method === 'POST') {
    const body = await parseBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { error: 'Invalid JSON payload.' });

    const roomCode = String(body.roomCode || '').toUpperCase().trim();
    const playerId = String(body.playerId || crypto.randomUUID());
    const db = readDb();
    const room = db.rooms[roomCode];

    if (!room) return sendJson(res, 404, { error: 'Room not found.' });

    if (!room.players[playerId]) {
      room.players[playerId] = { progress: 0, status: 'playing' };
      room.updatedAt = Date.now();
      writeDb(db);
    }

    return sendJson(res, 200, { roomCode, playerId });
  }

  if (req.url === '/api/progress' && req.method === 'POST') {
    const body = await parseBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { error: 'Invalid JSON payload.' });

    const roomCode = String(body.roomCode || '').toUpperCase().trim();
    const playerId = String(body.playerId || '');
    const db = readDb();
    const room = db.rooms[roomCode];
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    if (!room.players[playerId]) return sendJson(res, 404, { error: 'Player not found in room.' });

    room.players[playerId].progress = Number(body.progress || 0);
    room.players[playerId].status = body.status || 'playing';
    room.updatedAt = Date.now();
    writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  if (req.url.startsWith('/api/room-state') && req.method === 'GET') {
    const reqUrl = new URL(req.url, `http://${req.headers.host}`);
    const roomCode = String(reqUrl.searchParams.get('roomCode') || '').toUpperCase().trim();
    const db = readDb();
    const room = db.rooms[roomCode];
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    return sendJson(res, 200, roomState(room));
  }

  let filePath = path.join(__dirname, req.url === '/' ? '/index.html' : req.url);
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': getContentType(filePath) });
    res.end(content);
  });
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on http://localhost:${PORT}`);
});
