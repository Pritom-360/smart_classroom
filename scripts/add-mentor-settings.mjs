/**
 * Mentor settings + SRL brand on existing settings/SEO. Does not touch course rows.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  let value = match[2].trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
  process.env[match[1]] = value;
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
  try { return await fn(); } catch (error) { if (error.status === 409) return null; throw error; }
}

await ignoreExists(() => aw(`/databases/${DB}/collections`, {
  method: 'POST',
  body: { collectionId: 'mentor_settings', name: 'mentor_settings', permissions: PERMS, documentSecurity: true, enabled: true },
}));
const existing = await aw(`/databases/${DB}/collections/mentor_settings`);
const have = new Set((existing.attributes || []).map((attr) => attr.key));
const attrs = [
  ['enabled', 'boolean'],
  ['mentorName', 'string', 32],
  ['welcome', 'string', 500],
  ['dailyLimit', 'integer'],
  ['contextLimit', 'integer'],
];
for (const [key, type, size] of attrs) {
  if (have.has(key)) continue;
  const body = { key, required: false, array: false };
  if (type === 'string') body.size = size;
  await ignoreExists(() => aw(`/databases/${DB}/collections/mentor_settings/attributes/${type}`, { method: 'POST', body }));
}
for (let i = 0; i < 20; i++) {
  const col = await aw(`/databases/${DB}/collections/mentor_settings`);
  const pending = (col.attributes || []).filter((attr) => attr.status && attr.status !== 'available');
  if (!pending.length) break;
  await new Promise((resolve) => setTimeout(resolve, 800));
}
await ignoreExists(() => aw(`/databases/${DB}/collections/mentor_settings/documents`, {
  method: 'POST',
  body: {
    documentId: 'default',
    data: {
      enabled: true,
      mentorName: 'Ria',
      welcome: 'আমি রিয়া। নোট, ল্যাব, ভর্তি, বা কম্পিটিশন — যেটা লাগবে, ছোট করে বলব।',
      dailyLimit: 20,
      contextLimit: 6,
    },
    permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
  },
}));
await aw(`/databases/${DB}/collections/portal_settings/documents/site`, {
  method: 'PATCH',
  body: { data: { brandName: 'Student Rise League' } },
}).catch((error) => console.log('brand', error.message));

const q = encodeURIComponent(JSON.stringify({ method: 'equal', attribute: 'pageKey', values: ['home'] }));
const home = await aw(`/databases/${DB}/collections/seo_entries/documents?queries[]=${q}&queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [1] }))}`);
if (home.documents?.[0]) {
  await aw(`/databases/${DB}/collections/seo_entries/documents/${home.documents[0].$id}`, {
    method: 'PATCH',
    body: {
      data: {
        title: 'Student Rise League (SRL) | Notes, Labs & Competitions Bangladesh',
        description: 'Student Rise League helps Bangladesh students rise with free notes, admission prep, browser labs, and competitions.',
        keywords: 'Student Rise League, SRL, university notes Bangladesh, ভর্তি প্রস্তুতি, CSE103 notes, free physics simulator',
        h1: 'Student Rise League',
      },
    },
  });
}
console.log('mentor ready');
