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
      server_id TEXT,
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
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'tag',
      color TEXT NOT NULL DEFAULT '#6B7280',
      type TEXT NOT NULL DEFAULT 'EXPENSE',
      is_default INTEGER NOT NULL DEFAULT 0,
      dirty INTEGER NOT NULL DEFAULT 0,
      deleted INTEGER NOT NULL DEFAULT 0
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
  if (!txCols.includes("server_id")) addTx.push("server_id TEXT");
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
    "INSERT INTO transactions (uuid, server_id, title, category, amount, type, date, updated_at, dirty, deleted) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 1, 0)",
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

export async function markTransactionSynced(uuid, serverId) {
  if (!db) return;
  db.runSync(
    "UPDATE transactions SET dirty = 0, server_id = ? WHERE uuid = ? AND deleted = 0",
    serverId ?? null,
    uuid,
  );
}

export async function purgeSyncedTombstones() {
  if (!db) return;
  db.runSync("DELETE FROM transactions WHERE deleted = 1 AND dirty = 0");
}

export async function deleteTransactionByUuid(uuid) {
  if (!db) return;
  db.runSync("DELETE FROM transactions WHERE uuid = ?", uuid);
}

export async function deleteTransactionByServerId(serverId) {
  if (!db) return;
  db.runSync("DELETE FROM transactions WHERE server_id = ?", serverId);
}

// Applies transactions fetched from the server. Local dirty rows are left
// untouched (they are pushed on the next sync), everything else is mirrored.
export async function applyServerTransactions(items) {
  if (!db || !items.length) return;
  for (const item of items) {
    const local = db.getAllSync(
      "SELECT id, dirty, deleted FROM transactions WHERE server_id = ?",
      item.id,
    );
    if (local.length && local[0].dirty === 1) continue;

    const category = item.category || {};
    const row = {
      uuid: `srv-${item.id}`,
      server_id: item.id,
      title: item.note || category.name || "Transaction",
      category: category.name || "Uncategorized",
      amount: Number(item.amountCents) / 100,
      type: String(item.type).toLowerCase(),
      date: item.date || item.updatedAt,
      updated_at: item.updatedAt || item.createdAt || item.date,
      deleted: 0,
    };

    if (local.length) {
      db.runSync(
        "UPDATE transactions SET uuid = ?, title = ?, category = ?, amount = ?, type = ?, date = ?, updated_at = ?, dirty = 0, deleted = 0 WHERE id = ?",
        row.uuid,
        row.title,
        row.category,
        row.amount,
        row.type,
        row.date,
        row.updated_at,
        local[0].id,
      );
    } else {
      db.runSync(
        "INSERT INTO transactions (uuid, server_id, title, category, amount, type, date, updated_at, dirty, deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)",
        row.uuid,
        row.server_id,
        row.title,
        row.category,
        row.amount,
        row.type,
        row.date,
        row.updated_at,
      );
    }
  }
}

// After a full pull, drop local (non-dirty) copies that no longer exist on the
// server — they were deleted on another device.
export async function reconcileServerDeletes(serverIds) {
  if (!db) return;
  if (!serverIds.length) {
    db.runSync("DELETE FROM transactions WHERE dirty = 0 AND server_id IS NOT NULL");
    return;
  }
  const placeholders = serverIds.map(() => "?").join(",");
  db.runSync(
    `DELETE FROM transactions WHERE dirty = 0 AND server_id IS NOT NULL AND server_id NOT IN (${placeholders})`,
    ...serverIds,
  );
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

// Writes a setting that mirrors server state (never marked dirty).
export async function setSyncedSetting(key, value) {
  if (!db) return;
  const now = new Date().toISOString();
  db.runSync(
    "INSERT INTO settings (key, value, updated_at, dirty) VALUES (?, ?, ?, 0) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, dirty = 0",
    key,
    String(value),
    now,
  );
}

// ---- Categories ----

export async function getCategories() {
  if (!db) return [];
  return db.getAllSync("SELECT * FROM categories WHERE deleted = 0 ORDER BY type, name");
}

export async function getCategoriesByType(type) {
  if (!db) return [];
  return db.getAllSync(
    "SELECT * FROM categories WHERE deleted = 0 AND type = ? ORDER BY name",
    type,
  );
}

export async function getDirtyCategories() {
  if (!db) return [];
  return db.getAllSync("SELECT * FROM categories WHERE dirty = 1");
}

export async function findCategory(name, type) {
  if (!db) return null;
  const rows = db.getAllSync(
    "SELECT * FROM categories WHERE name = ? AND type = ? AND deleted = 0",
    name,
    type,
  );
  return rows.length ? rows[0] : null;
}

export async function addLocalCategory(name, icon, color, type) {
  if (!db) return null;
  const id = uuid();
  db.runSync(
    "INSERT OR IGNORE INTO categories (id, name, icon, color, type, is_default, dirty, deleted) VALUES (?, ?, ?, ?, ?, 0, 1, 0)",
    id,
    name,
    icon,
    color,
    type,
  );
  return findCategory(name, type);
}

// Marks a locally-created category as pushed and adopts the server id.
export async function markCategorySynced(localId, serverId) {
  if (!db) return;
  db.runSync(
    "UPDATE categories SET id = ?, dirty = 0 WHERE id = ?",
    serverId,
    localId,
  );
}

export async function markCategoriesSynced(ids) {
  if (!db || !ids.length) return;
  const placeholders = ids.map(() => "?").join(",");
  db.runSync(`UPDATE categories SET dirty = 0 WHERE id IN (${placeholders})`, ...ids);
}

export async function deleteCategoryByServerId(serverId) {
  if (!db) return;
  db.runSync("DELETE FROM categories WHERE id = ?", serverId);
}

export async function purgeDeletedCategories() {
  if (!db) return;
  db.runSync("DELETE FROM categories WHERE deleted = 1 AND dirty = 0");
}

// Mirrors server categories into the local table.
export async function applyServerCategories(items) {
  if (!db || !items.length) return;
  for (const item of items) {
    const local = db.getAllSync(
      "SELECT id, dirty FROM categories WHERE id = ?",
      item.id,
    );
    if (local.length && local[0].dirty === 1) continue;
    db.runSync(
      "INSERT INTO categories (id, name, icon, color, type, is_default, dirty, deleted) VALUES (?, ?, ?, ?, ?, ?, 0, 0) ON CONFLICT(id) DO UPDATE SET name = excluded.name, icon = excluded.icon, color = excluded.color, type = excluded.type, is_default = excluded.is_default, dirty = 0, deleted = 0",
      item.id,
      item.name,
      item.icon,
      item.color,
      item.type,
      item.isDefault ? 1 : 0,
    );
  }
}
