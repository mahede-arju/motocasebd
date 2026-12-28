// Saved data: orders, messages, mailing list, the owner's settings, sign-ins and backups.
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { applySettings } from './public/catalog.js';

export function openStore(dir) {
  const uploads = path.join(dir, 'uploads'), backups = path.join(dir, 'backups');
  for (const d of [dir, uploads, backups]) mkdirSync(d, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'store.db'));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, created TEXT, status TEXT, name TEXT, phone TEXT, address TEXT, zone TEXT, note TEXT, items TEXT, subtotal INT, discount INT, delivery INT, total INT);
CREATE TABLE IF NOT EXISTS subscribers(email TEXT PRIMARY KEY, created TEXT);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, created TEXT, name TEXT, contact TEXT, body TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INT);
CREATE TABLE IF NOT EXISTS prebookings(id TEXT PRIMARY KEY, created TEXT, status TEXT, name TEXT, phone TEXT, zone TEXT, bike TEXT, design TEXT, words TEXT, source TEXT, note TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS orders_created ON orders(created);
CREATE INDEX IF NOT EXISTS prebook_phone ON prebookings(phone);`);
  // columns added after the first version
  const add = (table, column, type) => { if (!db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`); };
  for (const c of ['private_note', 'courier', 'tracking']) add('orders', c, "TEXT DEFAULT ''");
  add('orders', 'log', "TEXT DEFAULT '[]'");
  add('messages', 'done', 'INT DEFAULT 0');

  const get = (key, fallback) => { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key); return r ? JSON.parse(r.value) : fallback; };
  const set = (key, value) => db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value));
  const drop = key => db.prepare('DELETE FROM settings WHERE key=?').run(key);
  applySettings(get('shop', {}));

  /* ---------- password and sign-ins ---------- */
  const hash = (pass, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(pass, salt, 32).toString('hex')}`;
  const digest = s => createHash('sha256').update(s).digest(), same = (a, b) => timingSafeEqual(digest(a), digest(b));
  const fixed = process.env.ADMIN_PASSWORD, temporary = randomBytes(9).toString('base64url');
  const key = t => digest(t).toString('hex'), DAYS = 14;
  const auth = {
    // where the password comes from: the server's own settings, one the owner chose, or a temporary one for this run
    source: () => (fixed ? 'server' : get('password') ? 'chosen' : 'temporary'),
    temporary,
    check(pass) { pass = String(pass ?? '').slice(0, 200); if (fixed) return same(pass, fixed); const h = get('password'); return h ? same(hash(pass, h.split(':')[0]), h) : same(pass, temporary); },
    change(pass) { set('password', hash(pass)); db.exec('DELETE FROM sessions'); },
    reset() { drop('password'); db.exec('DELETE FROM sessions'); },
    start() { db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now()); const token = randomBytes(32).toString('base64url'); db.prepare('INSERT INTO sessions VALUES(?,?)').run(key(token), Date.now() + DAYS * 864e5); return { token, age: DAYS * 86400 }; },
    valid: t => !!t && !!db.prepare('SELECT 1 FROM sessions WHERE token=? AND expires>?').get(key(t), Date.now()),
    end(t) { db.prepare('DELETE FROM sessions WHERE token=?').run(key(t)); },
  };

  /* ---------- backups: one a day, the last 14 are kept ---------- */
  const copyTo = file => { rmSync(file, { force: true }); db.prepare('VACUUM INTO ?').run(file); return file; };
  function daily() {
    const name = `store-${new Date().toISOString().slice(0, 10)}.db`, have = () => readdirSync(backups).filter(f => /^store-\d{4}-\d\d-\d\d\.db$/.test(f)).sort();
    if (!have().includes(name)) copyTo(path.join(backups, name));
    for (const old of have().slice(0, -14)) rmSync(path.join(backups, old), { force: true });
  }
  return { db, get, set, drop, auth, daily, uploads, snapshot: () => copyTo(path.join(dir, `download-${randomBytes(4).toString('hex')}.db`)) };
}
