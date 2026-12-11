import { account } from '../lib/appwrite';

export async function authHeaders() {
  const { jwt } = await account.createJWT();
  return { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' };
}

export async function api(path, { auth = false, method = 'GET', body } = {}) {
  const headers = auth ? await authHeaders() : { 'Content-Type': 'application/json' };
  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export function taka(amount) {
  return `৳${Number(amount || 0).toLocaleString('en-BD')}`;
}
