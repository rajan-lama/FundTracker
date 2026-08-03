import * as SQLite from "expo-sqlite";
import { uuid } from "./util";

let db = null;
try {
  db = SQLite.openDatabaseSync("budgetapp.db");
} catch (e) {
  console.warn("Native SQLite Init Map Failed", e);
}

export async function initDB() {
  if (!db) return;
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uuid TEXT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL DEFAULT 'expense',
      date TEXT NOT NULL,
      updated_at TEXT,
      dirty INTEGER NOT NULL DEFAULT 1,
      deleted INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT,
      dirty INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  migrate();
}

function columnNames(table) {
  return db.getAllSync(`PRAGMA table_info(${table})`).map((c) => c.name);
}

function migrate() {
  if (!db) return;

  const txCols = columnNames("transactions");
  const addTx = [];
  if (!txCols.includes("type")) addTx.push("type TEXT NOT NULL DEFAULT 'expense'");
  if (!txCols.includes("uuid")) addTx.push("uuid TEXT");
  if (!txCols.includes("updated_at")) addTx.push("updated_at TEXT");
  if (!txCols.includes("dirty")) addTx.push("dirty INTEGER NOT NULL DEFAULT 1");
  if (!txCols.includes("deleted")) addTx.push("deleted INTEGER NOT NULL DEFAULT 0");
  addTx.forEach((col) => db.execSync(`ALTER TABLE transactions ADD COLUMN ${col}`));

  db.execSync(`
    UPDATE transactions
    SET uuid = 'legacy-' || id, updated_at = date, dirty = 1
    WHERE uuid IS NULL OR uuid = ''
  `);

  const sCols = columnNames("settings");
  if (!sCols.includes("updated_at")) db.execSync("ALTER TABLE settings ADD COLUMN updated_at TEXT");
  if (!sCols.includes("dirty")) db.execSync("ALTER TABLE settings ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1");
  db.execSync("UPDATE settings SET updated_at = datetime('now') WHERE updated_at IS NULL");
  db.execSync("UPDATE settings SET dirty = 1 WHERE dirty IS NULL");
}

export async function addTransaction(title, category, amount, type = "expense") {
  if (!db) return;
  const now = new Date().toISOString();
  const result = db.runSync(
    "INSERT INTO transactions (uuid, title, category, amount, type, date, updated_at, dirty, deleted) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)",
    uuid(),
    title,
    category,
    amount,
    type,
    now,
    now,
  );
  return result.lastInsertRowId;
}

export async function updateTransaction(id, title, category, amount, type) {
  if (!db) return;
  db.runSync(
    "UPDATE transactions SET title = ?, category = ?, amount = ?, type = ?, updated_at = ?, dirty = 1 WHERE id = ? AND deleted = 0",
    title,
    category,
    amount,
    type,
    new Date().toISOString(),
    id,
  );
}

export async function deleteTransaction(id) {
  if (!db) return;
  db.runSync(
    "UPDATE transactions SET deleted = 1, updated_at = ?, dirty = 1 WHERE id = ?",
    new Date().toISOString(),
    id,
  );
}

export async function getTransactions() {
  if (!db) return [];
  return db.getAllSync("SELECT * FROM transactions WHERE deleted = 0 ORDER BY date DESC");
}

export async function getDirtyTransactions() {
  if (!db) return [];
  return db.getAllSync("SELECT * FROM transactions WHERE dirty = 1");
}

export async function markTransactionsSynced(uuids) {
  if (!db || !uuids.length) return;
  const placeholders = uuids.map(() => "?").join(",");
  db.runSync(`UPDATE transactions SET dirty = 0 WHERE uuid IN (${placeholders})`, ...uuids);
  db.runSync("DELETE FROM transactions WHERE deleted = 1 AND dirty = 0");
}

export async function applyRemoteTransactions(changes) {
  if (!db || !changes.length) return;
  for (const c of changes) {
    const rows = db.getAllSync(
      "SELECT id, updated_at, dirty FROM transactions WHERE uuid = ?",
      c.uuid,
    );
    if (!rows.length) {
      db.runSync(
        "INSERT INTO transactions (uuid, title, category, amount, type, date, updated_at, dirty, deleted) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)",
        c.uuid,
        c.title,
        c.category,
        c.amount,
        c.type,
        c.date,
        c.updated_at,
        c.deleted ? 1 : 0,
      );
    } else {
      const local = rows[0];
      const localNewer =
        local.dirty === 1 && new Date(local.updated_at) > new Date(c.updated_at);
      if (!localNewer) {
        if (c.deleted) {
          db.runSync("DELETE FROM transactions WHERE uuid = ?", c.uuid);
        } else {
          db.runSync(
            "UPDATE transactions SET title = ?, category = ?, amount = ?, type = ?, date = ?, updated_at = ?, dirty = 0, deleted = 0 WHERE uuid = ?",
            c.title,
            c.category,
            c.amount,
            c.type,
            c.date,
            c.updated_at,
            c.uuid,
          );
        }
      }
    }
  }
}

export async function getSetting(key, fallback) {
  if (!db) return fallback;
  const rows = db.getAllSync("SELECT value FROM settings WHERE key = ?", key);
  return rows.length ? rows[0].value : fallback;
}

export async function setSetting(key, value) {
  if (!db) return;
  const now = new Date().toISOString();
  db.runSync(
    "INSERT INTO settings (key, value, updated_at, dirty) VALUES (?, ?, ?, 1) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, dirty = 1",
    key,
    String(value),
    now,
  );
}

export async function getDirtySettings() {
  if (!db) return [];
  return db.getAllSync("SELECT key, value, updated_at FROM settings WHERE dirty = 1");
}

export async function markSettingsSynced(keys) {
  if (!db || !keys.length) return;
  const placeholders = keys.map(() => "?").join(",");
  db.runSync(`UPDATE settings SET dirty = 0 WHERE key IN (${placeholders})`, ...keys);
}

export async function applyRemoteSettings(changes) {
  if (!db || !changes.length) return;
  for (const c of changes) {
    const rows = db.getAllSync(
      "SELECT updated_at, dirty FROM settings WHERE key = ?",
      c.key,
    );
    if (!rows.length) {
      db.runSync(
        "INSERT INTO settings (key, value, updated_at, dirty) VALUES (?, ?, ?, 0)",
        c.key,
        c.value,
        c.updated_at,
      );
    } else {
      const local = rows[0];
      const localNewer =
        local.dirty === 1 && new Date(local.updated_at) > new Date(c.updated_at);
      if (!localNewer) {
        db.runSync(
          "UPDATE settings SET value = ?, updated_at = ?, dirty = 0 WHERE key = ?",
          c.value,
          c.updated_at,
          c.key,
        );
      }
    }
  }
}

export async function getSyncMeta(key, fallback) {
  if (!db) return fallback;
  const rows = db.getAllSync("SELECT value FROM sync_meta WHERE key = ?", key);
  return rows.length ? rows[0].value : fallback;
}

export async function setSyncMeta(key, value) {
  if (!db) return;
  db.runSync(
    "INSERT INTO sync_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    key,
    String(value),
  );
}
