import { API_URL } from './config';
import { loadSession, refreshSession } from './auth';

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const REQUEST_TIMEOUT = 15000;

async function raw(path, { method = 'GET', body, token, headers } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers || {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data.message || data.error || `Request failed (${res.status})`,
      res.status,
      data.error,
    );
  }
  return data;
}

// api() attaches the current session's access token and transparently retries
// once after refreshing the token when the API returns 401.
export async function api(path, options = {}, _retried = false) {
  try {
    const session = await loadSession();
    const token = options.token || session?.accessToken;
    return await raw(path, { ...options, token });
  } catch (e) {
    if (
      !_retried &&
      e instanceof ApiError &&
      e.status === 401 &&
      !options.token
    ) {
      const refreshed = await refreshSession();
      if (refreshed) {
        return api(path, { ...options, token: refreshed.accessToken }, true);
      }
    }
    throw e;
  }
}
