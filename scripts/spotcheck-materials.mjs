import { createRequire } from 'module';
const require = createRequire(import.meta.url);
require('dotenv').config({ path: new URL('./.env', import.meta.url) });

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';

function q(obj) {
  return encodeURIComponent(JSON.stringify(obj));
}

async function aw(path) {
  const res = await fetch(`${ENDPOINT}${path}`, {
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
    },
  });
  return res.json();
}

async function listAll(col) {
  const docs = [];
  let offset = 0;
  for (;;) {
    const page = await aw(
      `/databases/${DB}/collections/${col}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&` +
        `queries[]=${q({ method: 'offset', values: [offset] })}`
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= page.total) break;
    offset += 100;
  }
  return docs;
}

const courses = await listAll('courses');
const materials = await listAll('materials');

for (const code of ['CSE209', 'PHY109', 'CHEM109', 'CSE110', 'CSE103']) {
  const c = courses.find((x) => x.courseCode === code && x.role === 'student');
  if (!c) {
    console.log(code, 'NOT FOUND');
    continue;
  }
  const mats = materials.filter((m) => m.courseId === c.$id);
  console.log('\n' + code);
  mats.forEach((m) =>
    console.log(
      JSON.stringify({
        title: m.title,
        type: m.type,
        url: m.url || '',
        youtubeId: m.youtubeId || '',
      })
    )
  );
}

// Count materials that have usable links
const withSomething = materials.filter(
  (m) => (m.url || '').trim() || (m.youtubeId || '').trim() || (m.content || '').trim()
);
const blank = materials.filter(
  (m) => !(m.url || '').trim() && !(m.youtubeId || '').trim() && !(m.content || '').trim()
);
console.log('\nTotals: materials', materials.length, 'with payload', withSomething.length, 'blank', blank.length);
blank.forEach((m) => console.log(' blank:', m.title, m['$id']));

const dup = materials.filter((m) => (m.title || '').includes('CSE 209 Lecture'));
console.log(
  'CSE209 lecture rows',
  dup.map((m) => ({ id: m['$id'], yt: m.youtubeId, courseId: m.courseId }))
);
