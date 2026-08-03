import { loadSession } from './auth';
import { api } from './api';
import {
  getDirtyTransactions,
  getDirtyCategories,
  getDirtySettings,
  findCategory,
  markCategorySynced,
  deleteCategoryByServerId,
  applyServerCategories,
  markTransactionSynced,
  deleteTransactionByUuid,
  purgeSyncedTombstones,
  applyServerTransactions,
  reconcileServerDeletes,
  setSyncedSetting,
  markSettingsSynced,
  setSyncMeta,
} from './database';
import { defaultCategory, refreshCategoryCache } from './categories';

const PAGE_SIZE = 100;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let syncPromise = null;

const monthKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const isLocalId = (id) => typeof id === 'string' && UUID_RE.test(id);

// Resolves a local category name to a server category id, creating the
// category on the server (and mirroring it locally) when it does not exist.
async function resolveCategoryId(name, type) {
  const upperType = String(type).toUpperCase();
  const local = await findCategory(name, upperType);
  if (local) return local.id;
  const fallback = defaultCategory(name, upperType);
  const data = await api('/categories', {
    method: 'POST',
    body: {
      name,
      icon: fallback.icon,
      color: fallback.color,
      type: upperType,
    },
  });
  await applyServerCategories([data.category]);
  return data.category.id;
}

async function pullCategories() {
  const data = await api('/categories');
  await applyServerCategories(data.items);
  refreshCategoryCache(data.items);
}

async function pushCategories() {
  const dirty = await getDirtyCategories();
  for (const cat of dirty) {
    if (cat.deleted) {
      if (!isLocalId(cat.id)) {
        try {
          await api(`/categories/${cat.id}`, { method: 'DELETE' });
        } catch (e) {
          if (e.status !== 404) throw e;
        }
      }
      await deleteCategoryByServerId(cat.id);
      continue;
    }
    const data = await api('/categories', {
      method: 'POST',
      body: { name: cat.name, icon: cat.icon, color: cat.color, type: cat.type },
    });
    await markCategorySynced(cat.id, data.category.id);
  }
  await purgeSyncedTombstones();
}

async function pushTransactions() {
  const dirty = await getDirtyTransactions();
  for (const t of dirty) {
    if (t.deleted) {
      if (t.server_id) {
        try {
          await api(`/transactions/${t.server_id}`, { method: 'DELETE' });
        } catch (e) {
          if (e.status !== 404) throw e;
        }
      }
      await deleteTransactionByUuid(t.uuid);
      continue;
    }

    const categoryId = await resolveCategoryId(t.category, t.type);
    const payload = {
      type: String(t.type).toUpperCase(),
      categoryId,
      amountCents: Math.round(Number(t.amount) * 100),
      note: t.title,
      date: String(t.date).slice(0, 10),
    };

    if (t.server_id) {
      try {
        await api(`/transactions/${t.server_id}`, { method: 'PATCH', body: payload });
      } catch (e) {
        if (e.status === 404) {
          await deleteTransactionByUuid(t.uuid);
          continue;
        }
        throw e;
      }
      await markTransactionSynced(t.uuid, t.server_id);
    } else {
      const data = await api('/transactions', {
        method: 'POST',
        body: payload,
        headers: { 'x-client-uuid': t.uuid },
      });
      await markTransactionSynced(t.uuid, data.transaction.id);
    }
  }
  await purgeSyncedTombstones();
}

async function pushBudget() {
  const dirty = await getDirtySettings();
  const budgetSetting = dirty.find((s) => s.key === 'daily_budget');
  if (budgetSetting) {
    const amountCents = Math.round(parseFloat(budgetSetting.value) * 100);
    if (Number.isFinite(amountCents) && amountCents > 0) {
      await api('/budgets', {
        method: 'PUT',
        body: { month: monthKey(), amountCents },
      });
    }
  }
  // daily_budget maps to the API; remaining settings are local-only. Mark them
  // all synced so they stop being re-uploaded.
  const keys = dirty.map((s) => s.key);
  if (keys.length) await markSettingsSynced(keys);
}

async function pullTransactions() {
  const items = [];
  let page = 1;
  let total = Infinity;
  while (items.length < total) {
    const data = await api(`/transactions?page=${page}&pageSize=${PAGE_SIZE}`);
    items.push(...data.items);
    total = data.total;
    if (!data.items.length) break;
    page += 1;
  }
  await applyServerTransactions(items);
  await reconcileServerDeletes(items.map((i) => i.id));
}

async function pullBudget() {
  const data = await api(`/budgets/status?month=${monthKey()}`);
  const overall = data.overall;
  if (overall && overall.budget) {
    await setSyncedSetting(
      'daily_budget',
      String(Number(overall.budget.amountCents) / 100),
    );
  }
}

export async function syncNow() {
  if (syncPromise) return syncPromise;
  syncPromise = (async () => {
    try {
      return await runSync();
    } finally {
      emitSyncComplete();
    }
  })().finally(() => {
    syncPromise = null;
  });
  return syncPromise;
}

// Screens subscribe to reload their data after any sync finishes.
const listeners = new Set();

export function onSyncComplete(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function emitSyncComplete() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch (e) {
      console.warn('sync listener error', e);
    }
  });
}

async function runSync() {
  const session = await loadSession();
  if (!session || !session.accessToken) {
    return { status: 'offline', reason: 'not-authenticated' };
  }
  try {
    await pullCategories();
    await pushCategories();
    await pushTransactions();
    await pushBudget();
    await pullTransactions();
    await pullBudget();
    const now = new Date().toISOString();
    await setSyncMeta('last_synced_at', now);
    return { status: 'synced', serverTime: now };
  } catch (e) {
    console.warn('sync failed', e);
    return { status: 'offline', error: e.message };
  }
}
