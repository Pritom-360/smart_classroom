import { createHash, timingSafeEqual } from 'crypto';

export const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
export const PROJECT = process.env.APPWRITE_PROJECT_ID || '6b1be164000c1e461f95';
export const KEY = process.env.APPWRITE_API_KEY;
export const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';

export function q(obj) {
  return encodeURIComponent(JSON.stringify(obj));
}

export async function aw(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${path}`, {
    method,
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error('Appwrite request failed');
    err.status = res.status;
    err.detail = data.message || '';
    throw err;
  }
  return data;
}

const hits = new Map();

export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const prev = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (prev.length >= limit) {
    hits.set(key, prev);
    return false;
  }
  prev.push(now);
  hits.set(key, prev);
  return true;
}

export function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xf) ? xf[0] : xf || '';
  return String(raw).split(',')[0].trim() || 'unknown';
}

export function escapeHtml(value) {
  return String(value || '')
    .replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))
    .slice(0, 80);
}

export function hashCode(code) {
  return createHash('sha256').update(String(code)).digest('hex');
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}

export async function requireAdmin(req) {
  const header = req.headers.authorization || '';
  const jwt = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!jwt || jwt.length < 20 || jwt.length > 4000) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }
  const res = await fetch(`${ENDPOINT}/account`, {
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-JWT': jwt,
    },
  });
  if (!res.ok) return { ok: false, status: 401, error: 'Unauthorized' };
  const account = await res.json().catch(() => null);
  if (!account?.$id) return { ok: false, status: 401, error: 'Unauthorized' };
  try {
    const user = await aw(`/users/${account.$id}`);
    if (!(user.labels || []).includes('admin')) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
  } catch {
    return { ok: false, status: 403, error: 'Forbidden' };
  }
  return { ok: true, userId: account.$id, email: String(account.email || '').toLowerCase(), name: account.name || '' };
}

export async function requireUser(req) {
  const header = req.headers.authorization || '';
  const jwt = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!jwt || jwt.length < 20 || jwt.length > 4000) {
    return { ok: false, status: 401, error: 'Sign in required' };
  }
  const res = await fetch(`${ENDPOINT}/account`, {
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-JWT': jwt,
    },
  });
  if (!res.ok) return { ok: false, status: 401, error: 'Sign in required' };
  const account = await res.json().catch(() => null);
  if (!account?.$id) return { ok: false, status: 401, error: 'Sign in required' };
  return {
    ok: true,
    userId: account.$id,
    email: String(account.email || '').toLowerCase(),
    name: account.name || '',
  };
}

export function cronAuthorized(req) {
  const secrets = [process.env.DIGEST_CRON_SECRET, process.env.CRON_SECRET]
    .map((value) => String(value || ''))
    .filter((value) => value.length >= 16);
  if (!secrets.length) return false;
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const alt = String(req.headers['x-cron-secret'] || '');
  return secrets.some((secret) => safeEqual(bearer, secret) || safeEqual(alt, secret));
}

export function fail(res, status, error) {
  res.status(status).json({ error });
}
