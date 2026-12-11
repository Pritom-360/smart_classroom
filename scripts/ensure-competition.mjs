/**
 * Ensure the Supabase-backed competition exists in Appwrite with full fields.
 * Idempotent: updates the existing doc matched by legacyId.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
require('dotenv').config({ path: path.join(__dirname, '.env') });

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const ROOT = path.join(__dirname, '..');
const q = (o) => encodeURIComponent(JSON.stringify(o));

async function aw(pathname, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${pathname}`, {
    method,
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `${method} ${pathname} ${res.status}`);
  return data;
}

const dumpDirs = fs
  .readdirSync(path.join(ROOT, 'backups'))
  .filter((d) => d.startsWith('supabase-'))
  .sort();
const latest = dumpDirs[dumpDirs.length - 1];
const comps = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'backups', latest, 'competitions.json'), 'utf8')
);
console.log('Using dump', latest, 'competitions', comps.length);

for (const c of comps) {
  const legacyId = String(c.id);
  const listed = await aw(
    `/databases/${DB}/collections/competitions/documents?` +
      `queries[]=${q({ method: 'equal', attribute: 'legacyId', values: [legacyId] })}&` +
      `queries[]=${q({ method: 'limit', values: [1] })}`
  );

  const payload = {
    title: c.title || '',
    description: c.description || '',
    rules: c.rules || '',
    prizes: c.prizes || '',
    type: c.type || 'solo',
    maxTeamSize: c.max_team_size || 1,
    deadline: c.deadline || '',
    registrationDeadline: c.registration_deadline || '',
    submissionStart: c.submission_start || '',
    submissionEnd: c.submission_end || '',
    customFields: JSON.stringify(c.custom_fields || []),
    sponsors: JSON.stringify(c.sponsors || []),
    signatureUrl: c.signature_url || '',
    rankingStructure: JSON.stringify(c.ranking_structure || []),
    status: c.status || 'active',
    legacyId,
  };

  if (listed.documents?.[0]) {
    const id = listed.documents[0].$id;
    await aw(`/databases/${DB}/collections/competitions/documents/${id}`, {
      method: 'PATCH',
      body: { data: payload },
    });
    console.log('updated', id, c.title);
  } else {
    const doc = await aw(`/databases/${DB}/collections/competitions/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: payload,
        permissions: ['read("any")', 'update("label:admin")', 'delete("label:admin")'],
      },
    });
    console.log('created', doc.$id, c.title);
  }
}

const all = await aw(
  `/databases/${DB}/collections/competitions/documents?` +
    `queries[]=${q({ method: 'limit', values: [20] })}`
);
console.log(
  'competitions now',
  all.documents.map((d) => ({ id: d.$id, legacyId: d.legacyId, title: d.title, status: d.status }))
);
