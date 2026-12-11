import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  if (!process.env[m[1]]) process.env[m[1]] = v;
}

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const q = encodeURIComponent(JSON.stringify({ method: 'limit', values: [1] }));

async function guest(collection) {
  const res = await fetch(
    `${ENDPOINT}/databases/${process.env.APPWRITE_DATABASE_ID || 'notelab'}/collections/${collection}/documents?queries[]=${q}`,
    { headers: { 'X-Appwrite-Project': PROJECT } }
  );
  const data = await res.json().catch(() => ({}));
  const doc = data.documents?.[0];
  return {
    collection,
    status: res.status,
    total: data.total ?? null,
    sampleCode: doc?.courseCode || doc?.title || null,
  };
}

const courses = await guest('courses');
const profiles = await guest('profiles');
const comps = await guest('competitions');
console.log(JSON.stringify({ courses, profiles, comps }, null, 2));
