import { account } from '../lib/appwrite';

export async function authHeaders() {
  const { jwt } = await account.createJWT();
  return { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' };
}

export async function api(path, { auth = false, method = 'GET', body, timeoutMs = 20000 } = {}) {
  const headers = auth ? await authHeaders() : { 'Content-Type': 'application/json' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('This is taking too long. Check your connection and try again.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function taka(amount) {
  return `৳${Number(amount || 0).toLocaleString('en-BD')}`;
}
