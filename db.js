const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'data.json');

function ensureDb() {
  if (!fs.existsSync(dbPath)) {
    const initial = { rooms: {} };
    fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
}

function writeDb(data) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

module.exports = { readDb, writeDb };
