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
        headers: {
          'X-Appwrite-Project': PROJECT,
          'X-Appwrite-Key': KEY,
        },
      }
    ).then((r) => r.json());
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= page.total) break;
    offset += 100;
  }
  return docs;
}

const courses = await listAll('courses');
const materials = await listAll('materials');

const lecture = materials.filter((m) => (m.title || '').includes('CSE 209 Lecture'));
for (const m of lecture) {
  const c = courses.find((x) => x.$id === m.courseId);
  console.log({
    materialId: m.$id,
    yt: m.youtubeId,
    course: c && {
      id: c.$id,
      code: c.courseCode,
      role: c.role,
      title: c.title,
    },
  });
}

// any duplicate codes?
const map = new Map();
for (const c of courses) {
  const k = `${c.role}::${c.courseCode}`;
  map.set(k, (map.get(k) || 0) + 1);
}
console.log(
  'dup keys',
  [...map.entries()].filter(([, n]) => n > 1)
);

// blank material parent courses
const blank = materials.filter(
  (m) => !(m.url || '').trim() && !(m.youtubeId || '').trim() && !(m.content || '').trim()
);
for (const m of blank) {
  const c = courses.find((x) => x.$id === m.courseId);
  console.log('blank parent', {
    title: m.title,
    code: c?.courseCode,
    role: c?.role,
    courseId: m.courseId,
  });
}
