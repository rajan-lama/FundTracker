import AsyncStorage from '@react-native-async-storage/async-storage';
import { uuid } from './util';

const nowIso = () => new Date().toISOString();

const MOCK_TRANSACTIONS = [
  {
    id: 1,
    uuid: uuid(),
    title: 'Initial Deposit',
    category: 'Salary',
    amount: 5000,
    type: 'income',
    date: nowIso(),
    updated_at: nowIso(),
    dirty: 0,
    deleted: 0,
  },
];

const normalizeTx = (log) => {
  if (log.updated_at !== undefined) return log;
  return { ...log, uuid: `legacy-${log.id}`, updated_at: log.date, dirty: 1, deleted: 0 };
};

async function readLogs() {
  const raw = await AsyncStorage.getItem('@transactions');
  const logs = raw ? JSON.parse(raw) : MOCK_TRANSACTIONS;
  return logs.map(normalizeTx);
}

async function writeLogs(logs) {
  await AsyncStorage.setItem('@transactions', JSON.stringify(logs));
}

async function readSettings() {
  const raw = await AsyncStorage.getItem('@settings');
  return raw ? JSON.parse(raw) : {};
}

async function writeSettings(settings) {
  await AsyncStorage.setItem('@settings', JSON.stringify(settings));
}

export async function initDB() {
  const raw = await AsyncStorage.getItem('@transactions');
  if (!raw) {
    await writeLogs(MOCK_TRANSACTIONS);
  } else {
    const logs = JSON.parse(raw).map(normalizeTx);
    await writeLogs(logs);
  }

  const settings = await readSettings();
  let changed = false;
  Object.keys(settings).forEach((k) => {
    if (typeof settings[k] !== 'object') {
      settings[k] = { value: settings[k], updated_at: nowIso(), dirty: 1 };
      changed = true;
    } else if (!settings[k].updated_at) {
      settings[k].updated_at = nowIso();
      settings[k].dirty = 1;
      changed = true;
    }
  });
  if (changed) await writeSettings(settings);
}

export async function addTransaction(title, category, amount, type = 'expense') {
  const now = nowIso();
  const logs = await readLogs();
  const tx = {
    id: Date.now(),
    uuid: uuid(),
    title,
    category,
    amount: Number(amount),
    type,
    date: now,
    updated_at: now,
    dirty: 1,
    deleted: 0,
  };
  logs.push(tx);
  await writeLogs(logs);
  return tx.id;
}

export async function updateTransaction(id, title, category, amount, type) {
  const logs = await readLogs();
  const idx = logs.findIndex((l) => l.id === id);
  if (idx >= 0) {
    logs[idx] = { ...logs[idx], title, category, amount: Number(amount), type, updated_at: nowIso(), dirty: 1 };
    await writeLogs(logs);
  }
}

export async function deleteTransaction(id) {
  const logs = await readLogs();
  const idx = logs.findIndex((l) => l.id === id);
  if (idx >= 0) {
    logs[idx] = { ...logs[idx], deleted: 1, dirty: 1, updated_at: nowIso() };
    await writeLogs(logs);
  }
}

export async function getTransactions() {
  const logs = await readLogs();
  return logs.filter((l) => !l.deleted).sort((a, b) => new Date(b.date) - new Date(a.date));
}

export async function getDirtyTransactions() {
  const logs = await readLogs();
  return logs.filter((l) => l.dirty);
}

export async function markTransactionsSynced(uuids) {
  if (!uuids.length) return;
  const set = new Set(uuids);
  let logs = await readLogs();
  logs = logs
    .map((l) => (set.has(l.uuid) ? { ...l, dirty: 0 } : l))
    .filter((l) => !(l.deleted === 1 && l.dirty === 0));
  await writeLogs(logs);
}

export async function applyRemoteTransactions(changes) {
  if (!changes.length) return;
  let logs = await readLogs();
  for (const c of changes) {
    const idx = logs.findIndex((l) => l.uuid === c.uuid);
    const remote = {
      uuid: c.uuid,
      title: c.title,
      category: c.category,
      amount: c.amount,
      type: c.type,
      date: c.date,
      updated_at: c.updated_at,
      dirty: 0,
      deleted: c.deleted ? 1 : 0,
    };
    if (idx < 0) {
      if (!c.deleted) logs.push(remote);
    } else {
      const local = logs[idx];
      const localNewer = local.dirty === 1 && new Date(local.updated_at) > new Date(c.updated_at);
      if (!localNewer) {
        if (c.deleted) logs.splice(idx, 1);
        else logs[idx] = { ...logs[idx], ...remote };
      }
    }
  }
  await writeLogs(logs);
}

export async function getSetting(key, fallback) {
  const settings = await readSettings();
  const entry = settings[key];
  return entry && entry.value !== undefined ? entry.value : fallback;
}

export async function setSetting(key, value) {
  const settings = await readSettings();
  settings[key] = { value: String(value), updated_at: nowIso(), dirty: 1 };
  await writeSettings(settings);
}

export async function getDirtySettings() {
  const settings = await readSettings();
  return Object.entries(settings)
    .filter(([, e]) => e && e.dirty)
    .map(([key, e]) => ({ key, value: e.value, updated_at: e.updated_at }));
}

export async function markSettingsSynced(keys) {
  const set = new Set(keys);
  const settings = await readSettings();
  Object.keys(settings).forEach((k) => {
    if (set.has(k) && settings[k]) settings[k].dirty = 0;
  });
  await writeSettings(settings);
}

export async function applyRemoteSettings(changes) {
  if (!changes.length) return;
  const settings = await readSettings();
  for (const c of changes) {
    const local = settings[c.key];
    const localNewer = local && local.dirty && new Date(local.updated_at) > new Date(c.updated_at);
    if (!localNewer) {
      settings[c.key] = { value: c.value, updated_at: c.updated_at, dirty: 0 };
    }
  }
  await writeSettings(settings);
}

export async function getSyncMeta(key, fallback) {
  const raw = await AsyncStorage.getItem('@sync_meta');
  const meta = raw ? JSON.parse(raw) : {};
  return meta[key] !== undefined ? meta[key] : fallback;
}

export async function setSyncMeta(key, value) {
  const raw = await AsyncStorage.getItem('@sync_meta');
  const meta = raw ? JSON.parse(raw) : {};
  meta[key] = String(value);
  await AsyncStorage.setItem('@sync_meta', JSON.stringify(meta));
}
