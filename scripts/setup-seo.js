/**
 * Additive SEO attributes for public profile URLs.
 * Does not delete documents or existing attributes.
 *
 *   node scripts/setup-seo.js
 */
const fs = require('fs');
const path = require('path');

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }
}

loadEnv(path.join(__dirname, '.env'));
loadEnv(path.join(__dirname, '..', '.env'));

const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';

async function aw(urlPath, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${urlPath}`, {
    method,
    headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `${res.status}`);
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

async function ensureAttr(collectionId, key, type, size) {
  const col = await aw(`/databases/${DB}/collections/${collectionId}`);
  const have = new Set((col.attributes || []).map((attr) => attr.key));
  if (have.has(key)) return;
  const body = { key, required: false, array: false };
  if (type === 'string') body.size = size;
  if (type === 'boolean') body.default = true;
  await ignoreExists(() => aw(`/databases/${DB}/collections/${collectionId}/attributes/${type}`, { method: 'POST', body }));
}

async function waitReady(collectionId) {
  for (let i = 0; i < 40; i++) {
    const col = await aw(`/databases/${DB}/collections/${collectionId}`);
    const pending = (col.attributes || []).filter((attr) => attr.status && attr.status !== 'available');
    if (!pending.length) return;
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
}

async function main() {
  if (!PROJECT || !KEY) {
    console.error('Missing APPWRITE_PROJECT_ID or APPWRITE_API_KEY');
    process.exit(1);
  }
  await ensureAttr('member_profiles', 'slug', 'string', 80);
  await ensureAttr('member_profiles', 'allowSearchIndex', 'boolean');
  await waitReady('member_profiles');
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections/member_profiles/indexes`, {
      method: 'POST',
      body: { key: 'slug_idx', type: 'key', attributes: ['slug'] },
    })
  );
  console.log('SEO attributes ready');
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
