import http from 'node:http';
import { existsSync, statSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { loadJson, saveJson } from './store.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, 'data');
const DIST_DIR = resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 4000);
const MAX_BODY = 5 * 1024 * 1024;

mkdirSync(DATA_DIR, { recursive: true });

const USERS_FILE = join(DATA_DIR, 'users.json');
const TOKENS_FILE = join(DATA_DIR, 'tokens.json');

let users = loadJson(USERS_FILE, {});
let tokens = loadJson(TOKENS_FILE, {});

const saveUsers = () => saveJson(USERS_FILE, users);
const saveTokens = () => saveJson(TOKENS_FILE, tokens);

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolvePromise, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolvePromise({});
      try {
        resolvePromise(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolvePromise({});
      }
    });
    req.on('error', reject);
  });
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email };
}

function issueToken(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  tokens[token] = userId;
  saveTokens();
  return token;
}

function authUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token || !tokens[token]) return null;
  return tokens[token];
}

function userDir(userId) {
  const dir = join(DATA_DIR, userId);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function loadUserData(userId) {
  const dir = userDir(userId);
  return {
    transactions: loadJson(join(dir, 'transactions.json'), {}),
    settings: loadJson(join(dir, 'settings.json'), {}),
  };
}

function saveUserData(userId, data) {
  const dir = userDir(userId);
  saveJson(join(dir, 'transactions.json'), data.transactions);
  saveJson(join(dir, 'settings.json'), data.settings);
}

function toMs(value) {
  const ts = new Date(value).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

async function handleApi(req, res, url, body) {
  const path = url.pathname;

  if (req.method === 'POST' && path === '/api/auth/register') {
    const { name, email, password } = body || {};
    if (!email || !password) {
      return json(res, 400, { error: 'Email and password are required.' });
    }
    const key = String(email).trim().toLowerCase();
    if (users[key]) {
      return json(res, 409, { error: 'An account with that email already exists.' });
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const user = {
      id: crypto.randomUUID(),
      name: String(name || 'User').trim(),
      email: key,
      salt,
      passwordHash: hashPassword(String(password), salt),
    };
    users[key] = user;
    saveUsers();
    const token = issueToken(user.id);
    return json(res, 201, { token, user: publicUser(user) });
  }

  if (req.method === 'POST' && path === '/api/auth/login') {
    const { email, password } = body || {};
    const key = String(email || '').trim().toLowerCase();
    const user = users[key];
    if (!user || user.passwordHash !== hashPassword(String(password || ''), user.salt)) {
      return json(res, 401, { error: 'Invalid email or password.' });
    }
    const token = issueToken(user.id);
    return json(res, 200, { token, user: publicUser(user) });
  }

  if (req.method === 'POST' && path === '/api/sync') {
    const userId = authUser(req);
    if (!userId) return json(res, 401, { error: 'Not authenticated.' });

    const data = loadUserData(userId);
    const sinceTs = body && body.since ? toMs(body.since) : 0;

    (Array.isArray(body?.transactions) ? body.transactions : []).forEach((t) => {
      if (!t || typeof t.uuid !== 'string' || typeof t.updated_at !== 'string') return;
      const existing = data.transactions[t.uuid];
      if (!existing || toMs(t.updated_at) >= toMs(existing.updated_at)) {
        data.transactions[t.uuid] = t;
      }
    });

    (Array.isArray(body?.settings) ? body.settings : []).forEach((s) => {
      if (!s || typeof s.key !== 'string' || typeof s.updated_at !== 'string') return;
      const existing = data.settings[s.key];
      if (!existing || toMs(s.updated_at) >= toMs(existing.updated_at)) {
        data.settings[s.key] = s;
      }
    });

    saveUserData(userId, data);

    const serverTime = new Date().toISOString();
    const changedTxs = Object.values(data.transactions)
      .filter((t) => toMs(t.updated_at) > sinceTs);
    const changedSettings = Object.values(data.settings)
      .filter((s) => toMs(s.updated_at) > sinceTs);

    return json(res, 200, {
      changes: { transactions: changedTxs, settings: changedSettings },
      serverTime,
    });
  }

  if (req.method === 'GET' && path === '/api/health') {
    return json(res, 200, { ok: true, time: new Date().toISOString() });
  }

  return json(res, 404, { error: 'Not found.' });
}

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function serveStatic(req, res, url) {
  if (!existsSync(DIST_DIR)) {
    return json(res, 404, { error: 'Web build not found. Run: npx expo export --platform web' });
  }
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  let file = join(DIST_DIR, rel);
  if (!existsSync(file) || !statSync(file).isFile()) {
    file = join(DIST_DIR, 'index.html');
  }
  const type = MIME[extname(file)] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  return res.end(readFileSync(file));
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      const body = req.method === 'POST' ? await readBody(req) : null;
      return await handleApi(req, res, url, body);
    }
    return serveStatic(req, res, url);
  } catch (e) {
    console.error(e);
    return json(res, 500, { error: 'Server error.' });
  }
});

server.listen(PORT, () => {
  console.log(`Naturalist Finance server running on http://localhost:${PORT}`);
});
