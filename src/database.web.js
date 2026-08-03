import AsyncStorage from '@react-native-async-storage/async-storage';
import { uuid } from './util';

const nowIso = () => new Date().toISOString();

const MOCK_TRANSACTIONS = [
  {
    id: 1,
    uuid: uuid(),
    server_id: null,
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
  return { ...log, uuid: `legacy-${log.id}`, server_id: null, updated_at: log.date, dirty: 1, deleted: 0 };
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

async function readCategories() {
  const raw = await AsyncStorage.getItem('@categories');
  return raw ? JSON.parse(raw) : [];
}

async function writeCategories(categories) {
  await AsyncStorage.setItem('@categories', JSON.stringify(categories));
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
    server_id: null,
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

export async function markTransactionSynced(txUuid, serverId) {
  const logs = await readLogs();
  const idx = logs.findIndex((l) => l.uuid === txUuid && !l.deleted);
  if (idx >= 0) {
    logs[idx] = { ...logs[idx], dirty: 0, server_id: serverId ?? null };
    await writeLogs(logs);
  }
}

export async function purgeSyncedTombstones() {
  const logs = await readLogs();
  await writeLogs(logs.filter((l) => !(l.deleted === 1 && l.dirty === 0)));
}

export async function deleteTransactionByUuid(txUuid) {
  const logs = await readLogs();
  await writeLogs(logs.filter((l) => l.uuid !== txUuid));
}

export async function deleteTransactionByServerId(serverId) {
  const logs = await readLogs();
  await writeLogs(logs.filter((l) => l.server_id !== serverId));
}

export async function applyServerTransactions(items) {
  if (!items.length) return;
  let logs = await readLogs();
  for (const item of items) {
    const existing = logs.find((l) => l.server_id === item.id);
    if (existing && existing.dirty === 1) continue;
    const category = item.category || {};
    const row = {
      id: existing ? existing.id : Date.now() + Math.floor(Math.random() * 1000),
      uuid: `srv-${item.id}`,
      server_id: item.id,
      title: item.note || category.name || 'Transaction',
      category: category.name || 'Uncategorized',
      amount: Number(item.amountCents) / 100,
      type: String(item.type).toLowerCase(),
      date: item.date || item.updatedAt,
      updated_at: item.updatedAt || item.createdAt || item.date,
      dirty: 0,
      deleted: 0,
    };
    if (existing) {
      const idx = logs.indexOf(existing);
      logs[idx] = { ...logs[idx], ...row };
    } else {
      logs.push(row);
    }
  }
  await writeLogs(logs);
}

export async function reconcileServerDeletes(serverIds) {
  let logs = await readLogs();
  logs = logs.filter(
    (l) => !(l.server_id != null && l.dirty === 0 && !serverIds.includes(l.server_id)),
  );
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

export async function setSyncedSetting(key, value) {
  const settings = await readSettings();
  settings[key] = { value: String(value), updated_at: nowIso(), dirty: 0 };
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

// ---- Categories ----

export async function getCategories() {
  const categories = await readCategories();
  return categories.filter((c) => !c.deleted).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCategoriesByType(type) {
  const categories = await getCategories();
  return categories.filter((c) => c.type === type);
}

export async function getDirtyCategories() {
  const categories = await readCategories();
  return categories.filter((c) => c.dirty);
}

export async function findCategory(name, type) {
  const categories = await readCategories();
  return categories.find((c) => c.name === name && c.type === type && !c.deleted) || null;
}

export async function addLocalCategory(name, icon, color, type) {
  const categories = await readCategories();
  if (!categories.some((c) => c.name === name && c.type === type && !c.deleted)) {
    categories.push({
      id: uuid(),
      name,
      icon,
      color,
      type,
      is_default: false,
      dirty: 1,
      deleted: 0,
    });
    await writeCategories(categories);
  }
  return findCategory(name, type);
}

export async function markCategorySynced(localId, serverId) {
  const categories = await readCategories();
  const idx = categories.findIndex((c) => c.id === localId);
  if (idx >= 0) {
    categories[idx] = { ...categories[idx], id: serverId, dirty: 0 };
    await writeCategories(categories);
  }
}

export async function markCategoriesSynced(ids) {
  const set = new Set(ids);
  const categories = await readCategories();
  let changed = false;
  const next = categories.map((c) => {
    if (set.has(c.id) && c.dirty) {
      changed = true;
      return { ...c, dirty: 0 };
    }
    return c;
  });
  if (changed) await writeCategories(next);
}

export async function deleteCategoryByServerId(serverId) {
  const categories = await readCategories();
  await writeCategories(categories.filter((c) => c.id !== serverId));
}

export async function purgeDeletedCategories() {
  const categories = await readCategories();
  await writeCategories(categories.filter((c) => !(c.deleted === 1 && c.dirty === 0)));
}

export async function applyServerCategories(items) {
  if (!items.length) return;
  let categories = await readCategories();
  for (const item of items) {
    const existing = categories.find((c) => c.id === item.id);
    if (existing && existing.dirty === 1) continue;
    const row = {
      id: item.id,
      name: item.name,
      icon: item.icon,
      color: item.color,
      type: item.type,
      is_default: !!item.isDefault,
      dirty: 0,
      deleted: 0,
    };
    if (existing) {
      const idx = categories.indexOf(existing);
      categories[idx] = row;
    } else {
      categories.push(row);
    }
  }
  await writeCategories(categories);
}
