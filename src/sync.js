import { loadSession } from './auth';
import {
  getDirtyTransactions,
  getDirtySettings,
  markTransactionsSynced,
  markSettingsSynced,
  applyRemoteTransactions,
  applyRemoteSettings,
  getSyncMeta,
  setSyncMeta,
} from './database';
import { api } from './api';

export async function syncNow() {
  const session = await loadSession();
  if (!session || !session.token) {
    return { status: 'offline', reason: 'not-authenticated' };
  }
  try {
    const dirtyTransactions = await getDirtyTransactions();
    const dirtySettings = await getDirtySettings();
    const lastSyncedAt = await getSyncMeta('last_synced_at', null);

    const res = await api('/sync', {
      method: 'POST',
      body: {
        since: lastSyncedAt,
        transactions: dirtyTransactions,
        settings: dirtySettings,
      },
      token: session.token,
    });

    await applyRemoteTransactions(res.changes.transactions);
    await applyRemoteSettings(res.changes.settings);
    await markTransactionsSynced(dirtyTransactions.map((t) => t.uuid));
    await markSettingsSynced(dirtySettings.map((s) => s.key));
    await setSyncMeta('last_synced_at', res.serverTime);

    return { status: 'synced', serverTime: res.serverTime };
  } catch (e) {
    return { status: 'offline', error: e.message };
  }
}
