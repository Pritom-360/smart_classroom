/**
 * SEO entries + learner goals. Does not modify existing course or profile rows.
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
  try { return await fn(); } catch (error) { if (error.status === 409) return null; throw error; }
}

const collections = {
  seo_entries: [
    ['pageKey', 'string', 64, true],
    ['title', 'string', 180, false],
    ['description', 'string', 320, false],
    ['keywords', 'string', 1000, false],
    ['tags', 'string', 500, false],
    ['h1', 'string', 180, false],
  ],
  learner_goals: [
    ['userId', 'string', 64, true],
    ['userEmail', 'string', 255, true],
    ['track', 'string', 16, true],
    ['focus', 'string', 200, false],
    ['problems', 'string', 200, false],
    ['language', 'string', 8, true],
  ],
};

for (const [id, attrs] of Object.entries(collections)) {
  await ignoreExists(() => aw(`/databases/${DB}/collections`, {
    method: 'POST',
    body: { collectionId: id, name: id, permissions: PERMS, documentSecurity: true, enabled: true },
  }));
  const existing = await aw(`/databases/${DB}/collections/${id}`);
  const have = new Set((existing.attributes || []).map((attr) => attr.key));
  for (const [key, type, size, required] of attrs) {
    if (have.has(key)) continue;
    await ignoreExists(() => aw(`/databases/${DB}/collections/${id}/attributes/${type}`, {
      method: 'POST',
      body: { key, required: Boolean(required), array: false, ...(type === 'string' ? { size } : {}) },
    }));
  }
  console.log(id);
}

for (let i = 0; i < 25; i++) {
  const col = await aw(`/databases/${DB}/collections/seo_entries`);
  const pending = (col.attributes || []).filter((attr) => attr.status && attr.status !== 'available');
  if (!pending.length) break;
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

const seeds = [
  ['home', 'NoteLab | Free University Notes & Labs Bangladesh', 'Free university notes, admission prep, browser labs, and student competitions for Bangladesh. CSE103, PHY109, MATH101 and more.', 'university notes Bangladesh, ভর্তি প্রস্তুতি, CSE103 notes, free lab simulator, NoteLab', 'notes, admission, labs, certificate', 'Notes, labs, and competitions for BD students'],
  ['subjects', 'University Notes by Course Code | NoteLab', 'Lecture notes sorted by course code for Bangladesh university students and admission candidates.', 'CSE103 notes, PHY109 pdf, EWU notes, বিশ্ববিদ্যালয় নোট', 'course code, pdf, playlist', 'Notes by course code'],
  ['labs', 'Free Browser Labs for BD Students | NoteLab', 'Physics and math simulators that open in the browser. No installation, works on a phone.', 'physics simulator Bangladesh, free virtual lab, PhET', 'lab, simulator, phone', 'Practice labs without installing software'],
  ['compete', 'Student Research Competition Bangladesh | NoteLab', 'Join a student research challenge, get a participant badge, and add it to your CV.', 'student competition Bangladesh, research challenge, certificate', 'competition, badge, cv', 'A competition you can put on your CV'],
  ['learn', 'Free and Paid Short Courses | NoteLab', 'Short courses in taka. Free courses enroll instantly. Paid courses use bKash.', 'online course Bangladesh, ফ্রি কোর্স, bKash course', 'course, bKash, certificate', 'Short courses priced for students'],
  ['workshops', 'Live Student Workshops | NoteLab', 'Upcoming and recorded workshops for Bangladesh students.', 'student workshop Bangladesh, live class', 'workshop, recording', 'Live workshops and recordings'],
];

for (const [pageKey, title, description, keywords, tags, h1] of seeds) {
  const page = await aw(`/databases/${DB}/collections/seo_entries/documents?queries[]=${encodeURIComponent(JSON.stringify({ method: 'equal', attribute: 'pageKey', values: [pageKey] }))}&queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [1] }))}`);
  if (page.documents?.[0]) continue;
  await ignoreExists(() => aw('/databases/' + DB + '/collections/seo_entries/documents', {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: { pageKey, title, description, keywords, tags, h1 },
      permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
    },
  }));
}
console.log('seo ready');
