import { listAll } from './league.js';

const SOCIAL_KEYS = new Set(['github', 'linkedin', 'facebook', 'youtube', 'portfolio']);

export function safeHttpUrl(url, max = 500) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  let href = raw;
  if (!/^https?:\/\//i.test(href) && /^[\w.-]+\.[a-z]{2,}/i.test(href)) href = `https://${href}`;
  try {
    const parsed = new URL(href);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.toString().slice(0, max);
  } catch {
    return '';
  }
}

export function sanitizeSocials(input) {
  const source = input && typeof input === 'object' ? input : {};
  const next = {};
  for (const key of SOCIAL_KEYS) {
    const url = safeHttpUrl(source[key], 300);
    if (url) next[key] = url;
  }
  return next;
}

export function publicError(error, fallback) {
  const status = Number(error?.status || 500);
  if (status >= 400 && status < 500 && error?.message && !/appwrite|fetch|econn|jwt|api[_-]?key/i.test(error.message)) {
    return { status, error: error.message };
  }
  return { status: status >= 400 && status < 600 ? status : 500, error: fallback };
}

export async function trxTaken(transactionId) {
  const id = String(transactionId || '').trim().toUpperCase();
  if (!id || id.startsWith('FREE-')) return false;
  const [billing, learn] = await Promise.all([
    listAll('billing_orders').catch(() => []),
    listAll('learn_orders').catch(() => []),
  ]);
  return [...billing, ...learn].some((row) => String(row.transactionId || '').trim().toUpperCase() === id && row.status !== 'REJECTED');
}

export function safeMemoryPatch(patch) {
  const source = patch && typeof patch === 'object' ? patch : {};
  const next = {};
  for (const key of ['courses', 'goals', 'examDate', 'weakAreas', 'preferences', 'preferredLang', 'rollingChatSummary', 'recentProgress']) {
    if (source[key] == null) continue;
    if (Array.isArray(source[key])) next[key] = source[key].map((item) => String(item).slice(0, 40)).slice(0, 8);
    else next[key] = String(source[key]).slice(0, 280);
  }
  return next;
}
