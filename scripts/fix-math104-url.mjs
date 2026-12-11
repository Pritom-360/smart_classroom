import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
require('dotenv').config({ path: path.join(__dirname, '.env') });

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const q = (o) => encodeURIComponent(JSON.stringify(o));

async function listAll(col) {
  const docs = [];
  let offset = 0;
  for (;;) {
    const page = await fetch(
      `${ENDPOINT}/databases/${DB}/collections/${col}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&` +
        `queries[]=${q({ method: 'offset', values: [offset] })}`,
      {
        headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY },
      }
    ).then((r) => r.json());
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= page.total) break;
    offset += 100;
  }
  return docs;
}

const materials = await listAll('materials');
const bad = materials.filter((m) => (m.url || '').startsWith('hhttps://'));
console.log('bad urls', bad.length);
for (const m of bad) {
  const fixed = m.url.replace(/^hhttps:\/\//, 'https://');
  await fetch(`${ENDPOINT}/databases/${DB}/collections/materials/documents/${m.$id}`, {
    method: 'PATCH',
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ data: { url: fixed } }),
  }).then(async (r) => {
    const j = await r.json();
    if (!r.ok) throw new Error(j.message || r.status);
    console.log('fixed', m.title, '→', fixed.slice(0, 60));
  });
}
