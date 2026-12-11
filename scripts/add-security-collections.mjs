/**
 * Add WAF settings and logs. Does not change existing collections.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match) continue;
  let value = match[2].trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
  if (!process.env[match[1]]) process.env[match[1]] = value;
}

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const PERMS = ['read("label:admin")', 'create("label:admin")', 'update("label:admin")', 'delete("label:admin")'];

async function aw(urlPath, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${urlPath}`, {
    method,
    headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || String(res.status));
    err.status = res.status;
    throw err;
  }
  return data;
}

async function ignoreExists(fn) {
  try {
    return await fn();
  } catch (error) {
    if (error.status === 409) return null;
    throw error;
  }
}

const collections = {
  security_settings: [
    ['isLockdownEnabled', 'boolean'],
    ['isDataShieldEnabled', 'boolean'],
    ['blockedIps', 'string', 8000],
    ['allowedIps', 'string', 8000],
  ],
  security_logs: [
    ['ipAddress', 'string', 64],
    ['userAgent', 'string', 400],
    ['threatType', 'string', 64],
    ['severity', 'string', 16],
    ['targetUrl', 'string', 500],
    ['payloadSnippet', 'string', 300],
    ['actionTaken', 'string', 16],
  ],
};

for (const [id, attrs] of Object.entries(collections)) {
  console.log(id);
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections`, {
      method: 'POST',
      body: { collectionId: id, name: id, permissions: PERMS, documentSecurity: true, enabled: true },
    })
  );
  const existing = await aw(`/databases/${DB}/collections/${id}`);
  const have = new Set((existing.attributes || []).map((attr) => attr.key));
  for (const [key, type, size] of attrs) {
    if (have.has(key)) continue;
    const body = { key, required: false, array: false };
    if (type === 'string') body.size = size;
    await ignoreExists(() => aw(`/databases/${DB}/collections/${id}/attributes/${type}`, { method: 'POST', body }));
  }
}

for (let i = 0; i < 30; i++) {
  const col = await aw(`/databases/${DB}/collections/security_settings`);
  const pending = (col.attributes || []).filter((attr) => attr.status && attr.status !== 'available');
  if (!pending.length) break;
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

await ignoreExists(() =>
  aw(`/databases/${DB}/collections/security_settings/documents`, {
    method: 'POST',
    body: {
      documentId: 'default',
      data: {
        isLockdownEnabled: false,
        isDataShieldEnabled: true,
        blockedIps: '[]',
        allowedIps: '[]',
      },
      permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
    },
  })
);
console.log('security collections ready');
