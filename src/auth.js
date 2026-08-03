import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from './config';

const SESSION_KEY = '@session';

export async function saveSession(session) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function loadSession() {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
}

// Returns true when the stored session can talk to the API (has accessToken)
// or is an explicit offline session.
export function sessionUsable(session) {
  return !!(session && (session.offline || session.accessToken));
}

// Rotates the refresh token and persists the new session.
// Returns the new session, or null when the refresh token is invalid/expired
// (in which case the stored session is cleared).
export async function refreshSession() {
  const session = await loadSession();
  if (!session || !session.refreshToken) return null;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      await clearSession();
      return null;
    }
    const next = { ...data };
    await saveSession(next);
    return next;
  } catch (e) {
    return null;
  }
}
