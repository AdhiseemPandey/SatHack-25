const { DatabaseSync } = require('node:sqlite');
const { randomBytes, createHmac } = require('node:crypto');
const path = require('node:path');
const db = new DatabaseSync(process.env.GUARDIAN_DB || path.join(__dirname, '../guardian.sqlite'));
db.exec(`
  PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE, username TEXT, password TEXT, preferences TEXT DEFAULT '{}');
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, userId TEXT, expires INTEGER);
  CREATE TABLE IF NOT EXISTS conversions(network TEXT, created INTEGER);
  CREATE INDEX IF NOT EXISTS usage_idx ON conversions(network,created);
  CREATE TABLE IF NOT EXISTS settings(name TEXT PRIMARY KEY,value TEXT);
`);
db.prepare("INSERT OR IGNORE INTO settings VALUES ('salt',?)").run(randomBytes(32).toString('hex'));
const salt = db.prepare("SELECT value FROM settings WHERE name='salt'").get().value;
const digest = value => createHmac('sha256', salt).update(value).digest('hex');
module.exports = { db, digest };
