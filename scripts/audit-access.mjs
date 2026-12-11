/**
 * Read-only Appwrite access audit.
 * Prints counts, permission sets, and attribute keys — never document values or emails.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

for (const p of [path.join(__dirname, '.env'), path.join(ROOT, '.env')]) {
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
}

const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID || '6b1be164000c1e461f95';
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';

if (!KEY) {
  console.error('APPWRITE_API_KEY missing');
  process.exit(1);
}

function q(obj) {
  return encodeURIComponent(JSON.stringify(obj));
}

async function aw(urlPath) {
  const res = await fetch(`${ENDPOINT}${urlPath}`, {
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Appwrite ${res.status} ${urlPath}`);
  return data;
}

async function listPerms(collectionId) {
  const sets = new Map();
  let offset = 0;
  let total = 0;
  while (true) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&` +
        `queries[]=${q({ method: 'offset', values: [offset] })}&` +
        `queries[]=${q({ method: 'select', values: ['$id', '$permissions'] })}`
    );
    total = page.total || 0;
    for (const doc of page.documents || []) {
      const sig = (doc.$permissions || []).slice().sort().join(' | ') || '(none)';
      sets.set(sig, (sets.get(sig) || 0) + 1);
    }
    offset += (page.documents || []).length;
    if (!page.documents?.length || offset >= total) break;
  }
  return { total, sets };
}

const cols = await aw(`/databases/${DB}/collections?queries[]=${q({ method: 'limit', values: [100] })}`);
console.log('collections', (cols.collections || []).map((c) => c.$id).join(', '));

for (const col of cols.collections || []) {
  try {
    const { total, sets } = await listPerms(col.$id);
    console.log(`\n# ${col.$id} total=${total} documentSecurity=${col.documentSecurity}`);
    for (const [sig, n] of sets) console.log(`  ${n}  ${sig}`);
  } catch (e) {
    console.log(`\n# ${col.$id} ERR ${e.message}`);
  }
}

const attrs = await aw(`/databases/${DB}/collections/otp_codes/attributes`);
console.log(
  '\notp attributes',
  (attrs.attributes || []).map((a) => a.key).join(', ')
);

const admins = await aw(
  `/databases/${DB}/collections/profiles/documents?` +
    `queries[]=${q({ method: 'equal', attribute: 'role', values: ['admin'] })}&` +
    `queries[]=${q({ method: 'limit', values: [25] })}&` +
    `queries[]=${q({ method: 'select', values: ['userId', 'role'] })}`
);
console.log('\nadmin profiles', admins.total, (admins.documents || []).map((d) => d.userId));

const guest = await fetch(
  `${ENDPOINT}/databases/${DB}/collections/profiles/documents?queries[]=${q({ method: 'limit', values: [1] })}`,
  { headers: { 'X-Appwrite-Project': PROJECT } }
);
const guestBody = await guest.json().catch(() => ({}));
const sample = guestBody.documents?.[0];
console.log(
  '\nguest profiles',
  guest.status,
  'total',
  guestBody.total ?? null,
  'hasEmailField',
  Boolean(sample && Object.prototype.hasOwnProperty.call(sample, 'email') && sample.email)
);
