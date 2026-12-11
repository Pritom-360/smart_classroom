/**
 * Strict 1:1 check: every local material URL / youtubeId / content
 * must exist on the matching Appwrite course.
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

function normType(m) {
  let type = m.type || 'link';
  if (type === 'youtube_playlist') type = 'youtube';
  const url = m.url || '';
  if (type === 'pdf' && url.includes('drive.google.com')) type = 'drive';
  return type;
}

function fingerprint(m, fromLocal = true) {
  const type = fromLocal ? normType(m) : m.type;
  const url = (m.url || '').trim();
  const yt = fromLocal
    ? (m.youtubePlaylistId || m.youtubeId || '').trim()
    : (m.youtubeId || '').trim();
  const content = (m.content || '').trim();
  const title = (m.title || '').trim().toLowerCase();
  return `${type}||${title}||${url}||${yt}||${content.slice(0, 120)}`;
}

const students = JSON.parse(fs.readFileSync(path.join(DATA, 'subjects_students.json'), 'utf8')).students || [];
const candidates = JSON.parse(fs.readFileSync(path.join(DATA, 'subjects_candidates.json'), 'utf8')).candidates || [];
const software = JSON.parse(fs.readFileSync(path.join(DATA, 'software.json'), 'utf8')).software || [];
const contrib = JSON.parse(fs.readFileSync(path.join(DATA, 'contributions.json'), 'utf8'));
const updatesRaw = JSON.parse(fs.readFileSync(path.join(DATA, 'updates.json'), 'utf8'));
const updates = Array.isArray(updatesRaw) ? updatesRaw : updatesRaw.updates || [];
const jobs = JSON.parse(fs.readFileSync(path.join(DATA, 'jobs.json'), 'utf8')).jobs || [];

const courses = await listAll('courses');
const materials = await listAll('materials');
const awSoftware = await listAll('software');
const awDonors = await listAll('donors');
const awRC = await listAll('resource_contributors');
const awUpdates = await listAll('updates');
const awJobs = await listAll('jobs');
const awSims = await listAll('simulators');

const courseMap = new Map(courses.map((c) => [`${c.role}::${c.courseCode}`, c]));
const matsByCourse = new Map();
for (const m of materials) {
  if (!matsByCourse.has(m.courseId)) matsByCourse.set(m.courseId, []);
  matsByCourse.get(m.courseId).push(m);
}

const missing = [];
const mismatched = [];
let checked = 0;
let matched = 0;

for (const role of ['student', 'candidate']) {
  const list = role === 'student' ? students : candidates;
  for (const course of list) {
    const code = course.courseCode || course.code;
    const remote = courseMap.get(`${role}::${code}`);
    if (!remote) {
      missing.push(`COURSE ${role}/${code}`);
      continue;
    }
    const remoteMats = matsByCourse.get(remote.$id) || [];
    const remoteFp = new Map(remoteMats.map((m) => [fingerprint(m, false), m]));

    for (const m of course.materials || []) {
      checked += 1;
      const fp = fingerprint(m, true);
      if (remoteFp.has(fp)) {
        matched += 1;
        continue;
      }
      // try title+type soft
      const soft = remoteMats.find(
        (rm) =>
          (rm.title || '').trim().toLowerCase() === (m.title || '').trim().toLowerCase() &&
          rm.type === normType(m)
      );
      if (!soft) {
        missing.push(`${role}/${code} :: ${m.title || m.type}`);
      } else {
        mismatched.push({
          where: `${role}/${code}`,
          title: m.title,
          local: {
            url: m.url || '',
            yt: m.youtubePlaylistId || m.youtubeId || '',
            content: (m.content || '').slice(0, 40),
          },
          remote: {
            url: soft.url || '',
            yt: soft.youtubeId || '',
            content: (soft.content || '').slice(0, 40),
          },
        });
      }
    }
  }
}

console.log('=== COURSES / MATERIALS ===');
console.log({
  localCourses: students.length + candidates.length,
  awCourses: courses.length,
  localMaterials: checked,
  awMaterials: materials.length,
  fingerprintMatched: matched,
  missing: missing.length,
  mismatched: mismatched.length,
});
if (missing.length) console.log('MISSING', missing);
if (mismatched.length) console.log('MISMATCHED', JSON.stringify(mismatched, null, 2));

console.log('\n=== OTHER COLLECTIONS ===');
console.log({
  software: { local: software.length, aw: awSoftware.length },
  donors: { local: (contrib.financial_donors || []).length, aw: awDonors.length },
  resource_contributors: {
    local: (contrib.resource_contributors || []).length,
    aw: awRC.length,
  },
  updates: { local: updates.length, aw: awUpdates.length },
  jobs: { local: jobs.length, aw: awJobs.length },
  simulators: { aw: awSims.length },
});

// software download links
const softMissing = [];
for (const s of software) {
  const hit = awSoftware.find(
    (a) => a.legacyId === String(s.id) || a.name === s.name
  );
  if (!hit) softMissing.push(s.name);
  else if ((hit.downloadLink || '') !== (s.downloadLink || '')) {
    softMissing.push(`${s.name} downloadLink mismatch`);
  }
}
console.log('software link check', softMissing.length ? softMissing : 'OK');

const ok =
  missing.length === 0 &&
  mismatched.length === 0 &&
  softMissing.length === 0 &&
  courses.length === students.length + candidates.length &&
  materials.length === checked;

console.log(ok ? '\nPASS: all data/ links are in Appwrite' : '\nFAIL: gaps remain');
process.exit(ok ? 0 : 2);
