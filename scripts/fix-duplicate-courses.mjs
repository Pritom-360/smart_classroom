/**
 * Find duplicate courses (same role+courseCode) and orphan materials,
 * keep the richest course doc, delete extras, then re-verify against JSON.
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
const DATA = path.join(__dirname, '..', 'data');

function q(obj) {
  return encodeURIComponent(JSON.stringify(obj));
}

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

function scoreCourse(course, mats) {
  let score = mats.length * 10;
  for (const m of mats) {
    if ((m.url || '').trim()) score += 3;
    if ((m.youtubeId || '').trim()) score += 3;
    if ((m.content || '').trim()) score += 2;
  }
  return score;
}

const courses = await listAll('courses');
const materials = await listAll('materials');

const byKey = new Map();
for (const c of courses) {
  const key = `${c.role}::${c.courseCode}`;
  if (!byKey.has(key)) byKey.set(key, []);
  byKey.get(key).push(c);
}

const matsByCourse = new Map();
for (const m of materials) {
  if (!matsByCourse.has(m.courseId)) matsByCourse.set(m.courseId, []);
  matsByCourse.get(m.courseId).push(m);
}

let deletedCourses = 0;
let deletedMats = 0;

for (const [key, group] of byKey) {
  if (group.length < 2) continue;
  const ranked = group
    .map((c) => ({
      c,
      mats: matsByCourse.get(c.$id) || [],
      score: scoreCourse(c, matsByCourse.get(c.$id) || []),
    }))
    .sort((a, b) => b.score - a.score || a.c.$createdAt.localeCompare(b.c.$createdAt));

  const keep = ranked[0];
  console.log(`Duplicate ${key}: keep ${keep.c.$id} (score ${keep.score}, mats ${keep.mats.length})`);
  for (const extra of ranked.slice(1)) {
    console.log(`  delete course ${extra.c.$id} (score ${extra.score}, mats ${extra.mats.length})`);
    for (const m of extra.mats) {
      await aw(`/databases/${DB}/collections/materials/documents/${m.$id}`, { method: 'DELETE' });
      deletedMats += 1;
    }
    await aw(`/databases/${DB}/collections/courses/documents/${extra.c.$id}`, { method: 'DELETE' });
    deletedCourses += 1;
  }
}

// Also delete materials that point at missing courses
const courseIds = new Set((await listAll('courses')).map((c) => c.$id));
const allMats = await listAll('materials');
for (const m of allMats) {
  if (!courseIds.has(m.courseId)) {
    await aw(`/databases/${DB}/collections/materials/documents/${m.$id}`, { method: 'DELETE' });
    deletedMats += 1;
    console.log('orphan material deleted', m.title);
  }
}

console.log({ deletedCourses, deletedMats });

// Compare counts to local JSON
const students = JSON.parse(fs.readFileSync(path.join(DATA, 'subjects_students.json'), 'utf8')).students || [];
const candidates = JSON.parse(fs.readFileSync(path.join(DATA, 'subjects_candidates.json'), 'utf8')).candidates || [];
const localCourses = students.length + candidates.length;
const localMats = [...students, ...candidates].reduce((n, c) => n + (c.materials || []).length, 0);

const finalCourses = await listAll('courses');
const finalMats = await listAll('materials');
console.log({
  localCourses,
  awCourses: finalCourses.length,
  localMats,
  awMats: finalMats.length,
});

// Ensure every local material link exists on the kept course
const PUBLIC = ['read("any")', 'update("label:admin")', 'delete("label:admin")'];
let patched = 0;
let created = 0;

function payload(m, courseId, sortOrder) {
  let type = m.type || 'link';
  if (type === 'youtube_playlist') type = 'youtube';
  const url = m.url || '';
  if (type === 'pdf' && url.includes('drive.google.com')) type = 'drive';
  return {
    courseId,
    type,
    title: m.title || '',
    url,
    youtubeId: m.youtubePlaylistId || m.youtubeId || '',
    content: m.content || '',
    sortOrder,
    contributorId: '',
    showContributor: false,
    status: 'approved',
  };
}

const finalByKey = new Map(finalCourses.map((c) => [`${c.role}::${c.courseCode}`, c]));
const finalMatsByCourse = new Map();
for (const m of finalMats) {
  if (!finalMatsByCourse.has(m.courseId)) finalMatsByCourse.set(m.courseId, []);
  finalMatsByCourse.get(m.courseId).push(m);
}

for (const role of ['student', 'candidate']) {
  const list = role === 'student' ? students : candidates;
  let order = 0;
  for (const course of list) {
    order += 1;
    const code = course.courseCode || course.code;
    let courseDoc = finalByKey.get(`${role}::${code}`);
    if (!courseDoc) {
      courseDoc = await aw(`/databases/${DB}/collections/courses/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            courseCode: code,
            title: course.title || code,
            subject: course.subject || 'General',
            role,
            longDescription: course.longDescription || '',
            sortOrder: order,
            published: true,
          },
          permissions: PUBLIC,
        },
      });
      finalByKey.set(`${role}::${code}`, courseDoc);
      created += 1;
      console.log('created missing course', role, code);
    }

    const remoteMats = finalMatsByCourse.get(courseDoc.$id) || [];
    let mOrder = 0;
    for (const m of course.materials || []) {
      mOrder += 1;
      const p = payload(m, courseDoc.$id, mOrder);
      const soft = remoteMats.find(
        (rm) =>
          (rm.title || '').trim().toLowerCase() === (p.title || '').trim().toLowerCase() &&
          rm.type === p.type
      );
      if (!soft) {
        await aw(`/databases/${DB}/collections/materials/documents`, {
          method: 'POST',
          body: { documentId: 'unique()', data: p, permissions: PUBLIC },
        });
        created += 1;
        console.log('  + material', code, p.title || p.type);
      } else {
        const needs =
          ((p.url || '') && soft.url !== p.url) ||
          ((p.youtubeId || '') && soft.youtubeId !== p.youtubeId) ||
          ((p.content || '') && soft.content !== p.content);
        if (needs) {
          await aw(`/databases/${DB}/collections/materials/documents/${soft.$id}`, {
            method: 'PATCH',
            body: { data: p },
          });
          patched += 1;
          console.log('  ~ patch', code, p.title || p.type);
        }
      }
    }
  }
}

console.log({ created, patched });

const endCourses = await listAll('courses');
const endMats = await listAll('materials');
const blank = endMats.filter(
  (m) => !(m.url || '').trim() && !(m.youtubeId || '').trim() && !(m.content || '').trim()
);
console.log('FINAL', {
  courses: endMats && endCourses.length,
  materials: endMats.length,
  blankPlaceholders: blank.length,
  blankTitles: blank.map((b) => b.title),
});
