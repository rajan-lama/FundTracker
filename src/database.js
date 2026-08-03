import * as SQLite from "expo-sqlite";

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
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL
    );
  `);
}

export async function addTransaction(title, category, amount) {
  if (!db) return;
  const dateStr = new Date().toISOString();

  const result = db.runSync(
    "INSERT INTO transactions (title, category, amount, date) VALUES (?, ?, ?, ?)",
    title,
    category,
    amount,
    dateStr,
  );
  return result.lastInsertRowId;
}

export async function getTransactions() {
  if (!db) return [];
  const allRows = db.getAllSync(
    "SELECT * FROM transactions ORDER BY date DESC",
  );
  return allRows;
}
