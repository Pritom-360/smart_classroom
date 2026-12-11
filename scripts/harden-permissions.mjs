/**
 * Lock write access on public NoteLab collections.
 * Changes permission metadata only. Aborts if any document field changes.
 *
 * Usage: node scripts/harden-permissions.mjs --apply
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APPLY = process.argv.includes('--apply');

for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  if (!process.env[m[1]]) process.env[m[1]] = v;
}

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
if (!KEY) {
  console.error('APPWRITE_API_KEY missing');
  process.exit(1);
}

const CONTENT = [
  'courses',
  'materials',
  'software',
  'donors',
  'resource_contributors',
  'updates',
  'jobs',
  'simulators',
  'competitions',
];
const ADMIN_ONLY = ['read("any")', 'update("label:admin")', 'delete("label:admin")'];
const COLLECTION_ADMIN = [
  'read("any")',
  'create("label:admin")',
  'update("label:admin")',
  'delete("label:admin")',
];
const SERVER_ONLY = [
  'read("label:admin")',
  'create("label:admin")',
  'update("label:admin")',
  'delete("label:admin")',
];

function q(obj) {
  return encodeURIComponent(JSON.stringify(obj));
}

async function aw(urlPath, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${urlPath}`, {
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
    const err = new Error(data.message || `${method} ${res.status} ${urlPath}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function sig(doc) {
  const copy = {};
  for (const [k, v] of Object.entries(doc)) {
    if (!k.startsWith('$')) copy[k] = v;
  }
  return JSON.stringify(copy);
}

function samePerms(doc, next) {
  const cur = (doc.$permissions || []).slice().sort().join('|');
  return cur === next.slice().sort().join('|');
}

async function listDocs(collectionId) {
  const docs = [];
  let offset = 0;
  while (true) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&` +
        `queries[]=${q({ method: 'offset', values: [offset] })}`
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= page.total) break;
    offset += 100;
  }
  return docs;
}

async function setDocPerms(collectionId, doc, permissions) {
  const before = sig(doc);
  await aw(`/databases/${DB}/collections/${collectionId}/documents/${doc.$id}`, {
    method: 'PATCH',
    body: { permissions },
  });
  const after = await aw(`/databases/${DB}/collections/${collectionId}/documents/${doc.$id}`);
  if (sig(after) !== before) {
    await aw(`/databases/${DB}/collections/${collectionId}/documents/${doc.$id}`, {
      method: 'PATCH',
      body: { permissions: doc.$permissions || [] },
    }).catch(() => null);
    throw new Error(`Document fields changed in ${collectionId}/${doc.$id}; restored permissions and stopped`);
  }
}

async function setCollection(collectionId, permissions) {
  const col = await aw(`/databases/${DB}/collections/${collectionId}`);
  const cur = (col.$permissions || col.permissions || []).slice().sort().join('|');
  const next = permissions.slice().sort().join('|');
  console.log(`collection ${collectionId}: ${cur || '(see $permissions)'} -> ${next}`);
  if (!APPLY || cur === next) return;
  await aw(`/databases/${DB}/collections/${collectionId}`, {
    method: 'PUT',
    body: {
      name: col.name,
      permissions,
      documentSecurity: true,
      enabled: col.enabled !== false,
    },
  });
}

async function lockDocs(collectionId, permissions) {
  const docs = await listDocs(collectionId);
  let changed = 0;
  for (const doc of docs) {
    if (samePerms(doc, permissions)) continue;
    changed += 1;
    if (APPLY) await setDocPerms(collectionId, doc, permissions);
  }
  console.log(`  docs ${docs.length}, permission updates ${changed}${APPLY ? '' : ' (dry-run)'}`);
}

console.log(APPLY ? 'APPLY' : 'DRY RUN');

for (const id of CONTENT) {
  await setCollection(id, COLLECTION_ADMIN);
  await lockDocs(id, ADMIN_ONLY);
}

await setCollection('profiles', [
  'read("users")',
  'create("users")',
  'update("users")',
  'delete("label:admin")',
]);
await lockDocs('profiles', [
  'read("users")',
  'update("label:admin")',
  'delete("label:admin")',
]);

for (const id of ['otp_codes', 'mail_campaigns', 'mail_logs']) {
  await setCollection(id, SERVER_ONLY);
}

try {
  if (APPLY) {
    await aw(`/databases/${DB}/collections/otp_codes/attributes/integer`, {
      method: 'POST',
      body: { key: 'attempts', required: false, min: 0, max: 20, default: 0 },
    });
    console.log('otp attempts attribute created');
  } else {
    console.log('would add otp attempts attribute');
  }
} catch (e) {
  if (e.status === 409 || /already exists/i.test(e.message)) console.log('otp attempts attribute exists');
  else console.log('otp attempts attribute:', e.message);
}

const buckets = await aw('/storage/buckets');
for (const bucket of buckets.buckets || []) {
  const perms = (bucket.$permissions || bucket.permissions || []).slice().sort();
  console.log(`bucket ${bucket.$id}: ${perms.join(' | ') || '(none)'}`);
  if (bucket.$id !== 'course-files') continue;
  if (!APPLY) continue;
  await aw(`/storage/buckets/${bucket.$id}`, {
    method: 'PUT',
    body: {
      name: bucket.name,
      permissions: COLLECTION_ADMIN,
      fileSecurity: bucket.fileSecurity !== false,
      enabled: bucket.enabled !== false,
      maximumFileSize: bucket.maximumFileSize,
      allowedFileExtensions: bucket.allowedFileExtensions || [],
      compression: bucket.compression || 'none',
      encryption: Boolean(bucket.encryption),
      antivirus: Boolean(bucket.antivirus),
    },
  });
  console.log('  course-files bucket locked to admin label');
}

console.log(APPLY ? 'done' : 'dry-run complete');
