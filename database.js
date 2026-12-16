const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const databasePath = process.env.DATABASE_PATH || path.join(__dirname, 'data', 'projects.sqlite');

function openDatabase(filename = databasePath) {
  if (filename !== ':memory:') {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    db.function('casefold', { deterministic: true }, (value) => value.toLowerCase());
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

module.exports = { openDatabase };
