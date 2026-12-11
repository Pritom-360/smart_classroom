import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '.env');
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2].trim();
}

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const headers = {
  'X-Appwrite-Project': PROJECT,
  'X-Appwrite-Key': KEY,
  'Content-Type': 'application/json',
};
const q = encodeURIComponent(JSON.stringify({ method: 'equal', attribute: 'pageKey', values: ['home'] }));
const page = await (await fetch(`${ENDPOINT}/databases/${DB}/collections/seo_entries/documents?queries[]=${q}`, { headers })).json();
const id = page.documents?.[0]?.$id;
if (id) {
  const res = await fetch(`${ENDPOINT}/databases/${DB}/collections/seo_entries/documents/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      data: {
        title: 'SRLeague (SRL) | Student Rise League | Free Notes, Labs & Competitions',
        description: 'SRLeague (SRL, Student Rise League) helps Bangladesh students rise with free notes, labs, and competitions.',
        keywords: 'SRLeague, SRL, Student Rise League, Catalyst Smart Classroom, NoteLab, university notes Bangladesh, CSE103 notes, ভর্তি প্রস্তুতি',
        h1: 'SRLeague',
      },
    }),
  });
  console.log('seo', res.status);
}
const brand = await fetch(`${ENDPOINT}/databases/${DB}/collections/portal_settings/documents/site`, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({ data: { brandName: 'SRLeague' } }),
});
console.log('brand', brand.status);
