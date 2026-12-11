import 'dotenv/config';

export const ENDPOINT = process.env.APPWRITE_ENDPOINT;
export const PROJECT = process.env.APPWRITE_PROJECT_ID;
export const KEY = process.env.APPWRITE_API_KEY;
export const DB_ID = process.env.APPWRITE_DATABASE_ID || 'notelab';

export async function aw(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${path}`, {
    method,
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
      'X-Appwrite-Response-Format': '1.6.0',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const msg = data?.message || data?.raw || res.statusText;
    const err = new Error(`${method} ${path} → ${res.status}: ${msg}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function ignoreExists(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e.status === 409) return null;
    throw e;
  }
}

export async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
