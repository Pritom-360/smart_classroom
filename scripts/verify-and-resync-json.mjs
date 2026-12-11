/**
 * Compare data/*.json (+ iframe simulators) against Appwrite and
 * re-upload missing/incomplete rows. Clears courses/materials first
 * when --force is passed, otherwise upserts by natural keys.
 *
 * Usage: node scripts/verify-and-resync-json.mjs [--force] [--fix-only]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');

// Load dotenv from scripts package if present
try {
  const require = createRequire(import.meta.url);
  require('dotenv').config({ path: path.join(__dirname, '.env') });
  require('dotenv').config({ path: path.join(ROOT, '.env') });
} catch {
  for (const p of [path.join(__dirname, '.env'), path.join(ROOT, '.env')]) {
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
      if (!m) continue;
      let v = m[2].trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      ) {
        v = v.slice(1, -1);
      }
      if (!process.env[m[1]]) process.env[m[1]] = v;
    }
  }
}

const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID || '6b1be164000c1e461f95';
const KEY = process.env.APPWRITE_API_KEY;
const DB_ID = process.env.APPWRITE_DATABASE_ID || 'notelab';
const PUBLIC_PERMS = ['read("any")', 'update("label:admin")', 'delete("label:admin")'];

const FORCE = process.argv.includes('--force');
const VERIFY_ONLY = process.argv.includes('--verify-only');

if (!KEY) {
  console.error('APPWRITE_API_KEY missing (scripts/.env)');
  process.exit(1);
}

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
  if (!res.ok) {
    const err = new Error(data.message || `${method} ${pathname} → ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function listAll(collectionId) {
  const docs = [];
  let offset = 0;
  for (;;) {
    const page = await aw(
      `/databases/${DB_ID}/collections/${collectionId}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&` +
        `queries[]=${q({ method: 'offset', values: [offset] })}`
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= page.total) break;
    offset += 100;
  }
  return docs;
}

async function deleteAll(collectionId) {
  const docs = await listAll(collectionId);
  for (const d of docs) {
    await aw(`/databases/${DB_ID}/collections/${collectionId}/documents/${d.$id}`, {
      method: 'DELETE',
    });
  }
  return docs.length;
}

async function createDoc(collectionId, data, perms = PUBLIC_PERMS) {
  return aw(`/databases/${DB_ID}/collections/${collectionId}/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data,
      permissions: perms,
    },
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
}

function materialKey(m) {
  return [
    m.type || '',
    (m.title || '').trim().toLowerCase(),
    (m.url || '').trim(),
    (m.youtubePlaylistId || m.youtubeId || '').trim(),
    (m.content || '').slice(0, 80),
  ].join('|');
}

function localMaterialPayload(m, courseId, sortOrder) {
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

function countLocal() {
  const students = readJson('subjects_students.json').students || [];
  const candidates = readJson('subjects_candidates.json').candidates || [];
  const courses = [...students.map((c) => ({ ...c, role: 'student' })), ...candidates.map((c) => ({ ...c, role: 'candidate' }))];
  let materials = 0;
  let withLink = 0;
  const linkSamples = [];
  for (const c of courses) {
    for (const m of c.materials || []) {
      materials += 1;
      const has =
        Boolean(m.url) ||
        Boolean(m.youtubePlaylistId || m.youtubeId) ||
        Boolean(m.content);
      if (has) withLink += 1;
      if (linkSamples.length < 5 && (m.url || m.youtubePlaylistId)) {
        linkSamples.push({
          course: c.courseCode,
          type: m.type,
          title: m.title,
          url: m.url || null,
          youtube: m.youtubePlaylistId || m.youtubeId || null,
        });
      }
    }
  }
  const software = readJson('software.json').software || [];
  const contrib = readJson('contributions.json');
  const updates = readJson('updates.json');
  const updatesList = Array.isArray(updates) ? updates : updates.updates || [];
  let jobs = [];
  try {
    jobs = readJson('jobs.json').jobs || [];
  } catch {
    jobs = [];
  }

  // iframe simulators from js
  const simPath = path.join(ROOT, 'js', 'simulators.js');
  let simulators = 0;
  if (fs.existsSync(simPath)) {
    const src = fs.readFileSync(simPath, 'utf8');
    const re = /type:\s*['"]iframe['"]/g;
    simulators = (src.match(re) || []).length;
  }

  return {
    courses: courses.length,
    materials,
    materialsWithPayload: withLink,
    software: software.length,
    donors: (contrib.financial_donors || []).length,
    resource_contributors: (contrib.resource_contributors || []).length,
    updates: updatesList.length,
    jobs: jobs.length,
    simulators,
    linkSamples,
    _raw: { students, candidates, software, contrib, updatesList, jobs },
  };
}

async function countRemote() {
  const collections = [
    'courses',
    'materials',
    'software',
    'donors',
    'resource_contributors',
    'updates',
    'jobs',
    'simulators',
  ];
  const out = {};
  for (const id of collections) {
    try {
      const docs = await listAll(id);
      out[id] = docs;
    } catch (e) {
      out[id] = [];
      out[`${id}_error`] = e.message;
    }
  }
  return out;
}

function auditLinks(local, remoteCourses, remoteMaterials) {
  const issues = [];
  const courseByKey = new Map();
  for (const c of remoteCourses) {
    courseByKey.set(`${c.role}::${c.courseCode}`, c);
  }

  const matsByCourse = new Map();
  for (const m of remoteMaterials) {
    if (!matsByCourse.has(m.courseId)) matsByCourse.set(m.courseId, []);
    matsByCourse.get(m.courseId).push(m);
  }

  let missingCourses = 0;
  let missingMaterials = 0;
  let blankRemoteLinks = 0;
  const blankExamples = [];

  for (const role of ['student', 'candidate']) {
    const list = role === 'student' ? local._raw.students : local._raw.candidates;
    for (const course of list) {
      const code = course.courseCode || course.code;
      const remote = courseByKey.get(`${role}::${code}`);
      if (!remote) {
        missingCourses += 1;
        issues.push(`Missing course ${role}/${code}`);
        continue;
      }
      const remoteMats = matsByCourse.get(remote.$id) || [];
      const remoteKeys = new Set(
        remoteMats.map((m) =>
          [
            m.type || '',
            (m.title || '').trim().toLowerCase(),
            (m.url || '').trim(),
            (m.youtubeId || '').trim(),
            (m.content || '').slice(0, 80),
          ].join('|')
        )
      );

      for (const m of course.materials || []) {
        let type = m.type || 'link';
        if (type === 'youtube_playlist') type = 'youtube';
        const url = m.url || '';
        if (type === 'pdf' && url.includes('drive.google.com')) type = 'drive';
        const key = [
          type,
          (m.title || '').trim().toLowerCase(),
          url.trim(),
          (m.youtubePlaylistId || m.youtubeId || '').trim(),
          (m.content || '').slice(0, 80),
        ].join('|');

        if (!remoteKeys.has(key)) {
          // softer match: title+type
          const soft = remoteMats.find(
            (rm) =>
              (rm.title || '').trim().toLowerCase() === (m.title || '').trim().toLowerCase() &&
              rm.type === type
          );
          if (!soft) {
            missingMaterials += 1;
            if (missingMaterials <= 15) {
              issues.push(`Missing material ${role}/${code}: ${m.title || m.type}`);
            }
          } else {
            const localHasLink = Boolean(url || m.youtubePlaylistId || m.youtubeId || m.content);
            const remoteHasLink = Boolean(soft.url || soft.youtubeId || soft.content);
            if (localHasLink && !remoteHasLink) {
              blankRemoteLinks += 1;
              if (blankExamples.length < 10) {
                blankExamples.push(`${role}/${code}: ${m.title}`);
              }
            }
          }
        }
      }
    }
  }

  // remote materials with neither url nor youtubeId nor content
  for (const m of remoteMaterials) {
    if (!m.url && !m.youtubeId && !m.content) {
      blankRemoteLinks += 1;
      if (blankExamples.length < 10) blankExamples.push(`remote blank ${m.title || m.$id}`);
    }
  }

  return { missingCourses, missingMaterials, blankRemoteLinks, blankExamples, issues };
}

async function resyncCourses(local) {
  console.log('\nRe-uploading courses + materials…');
  if (FORCE) {
    console.log('  clearing materials…', await deleteAll('materials'));
    console.log('  clearing courses…', await deleteAll('courses'));
  }

  const existingCourses = FORCE ? [] : await listAll('courses');
  const byKey = new Map(existingCourses.map((c) => [`${c.role}::${c.courseCode}`, c]));
  const existingMats = FORCE ? [] : await listAll('materials');
  const matsByCourse = new Map();
  for (const m of existingMats) {
    if (!matsByCourse.has(m.courseId)) matsByCourse.set(m.courseId, []);
    matsByCourse.get(m.courseId).push(m);
  }

  let courseCreated = 0;
  let matCreated = 0;
  let matUpdated = 0;

  for (const role of ['student', 'candidate']) {
    const list = role === 'student' ? local._raw.students : local._raw.candidates;
    let order = 0;
    for (const course of list) {
      order += 1;
      const code = course.courseCode || course.code;
      const key = `${role}::${code}`;
      let courseDoc = byKey.get(key);
      if (!courseDoc) {
        courseDoc = await createDoc('courses', {
          courseCode: code,
          title: course.title || code,
          subject: course.subject || 'General',
          role,
          longDescription: course.longDescription || '',
          sortOrder: order,
          published: true,
        });
        courseCreated += 1;
        byKey.set(key, courseDoc);
        console.log('  + course', role, code);
      }

      const remoteMats = matsByCourse.get(courseDoc.$id) || [];
      let mOrder = 0;
      for (const m of course.materials || []) {
        mOrder += 1;
        const payload = localMaterialPayload(m, courseDoc.$id, mOrder);
        const soft = remoteMats.find(
          (rm) =>
            (rm.title || '').trim().toLowerCase() === (payload.title || '').trim().toLowerCase() &&
            rm.type === payload.type
        );

        if (!soft) {
          await createDoc('materials', payload);
          matCreated += 1;
          await sleep(40);
        } else {
          const needsUpdate =
            (payload.url && soft.url !== payload.url) ||
            (payload.youtubeId && soft.youtubeId !== payload.youtubeId) ||
            (payload.content && soft.content !== payload.content) ||
            soft.sortOrder !== payload.sortOrder;
          if (needsUpdate) {
            await aw(`/databases/${DB_ID}/collections/materials/documents/${soft.$id}`, {
              method: 'PATCH',
              body: { data: payload },
            });
            matUpdated += 1;
            await sleep(40);
          }
        }
      }
    }
  }

  return { courseCreated, matCreated, matUpdated };
}

async function resyncSimple(collectionId, localRows, mapRow, keyFn) {
  const existing = FORCE ? [] : await listAll(collectionId);
  if (FORCE) {
    console.log(`  clearing ${collectionId}…`, await deleteAll(collectionId));
  }
  const have = new Set(existing.map(keyFn));
  let created = 0;
  for (const row of localRows) {
    const mapped = mapRow(row);
    const key = keyFn({ ...mapped, ...row });
    if (have.has(key)) continue;
    await createDoc(collectionId, mapped);
    created += 1;
    await sleep(30);
  }
  return created;
}

async function resyncSimulators() {
  const simPath = path.join(ROOT, 'js', 'simulators.js');
  if (!fs.existsSync(simPath)) return 0;
  if (FORCE) {
    console.log('  clearing simulators…', await deleteAll('simulators'));
  }
  const existing = FORCE ? [] : await listAll('simulators');
  const have = new Set(existing.map((s) => s.simId));
  const src = fs.readFileSync(simPath, 'utf8');
  const re =
    /\{\s*id:\s*['"]([^'"]+)['"]\s*,\s*title:\s*['"]([^'"]*)['"][\s\S]*?type:\s*['"]iframe['"][\s\S]*?src:\s*['"]([^'"]+)['"]/g;
  let match;
  let created = 0;
  while ((match = re.exec(src))) {
    const [, id, title, simSrc] = match;
    if (have.has(id)) continue;
    const cat =
      (src.slice(match.index, match.index + 400).match(/category:\s*['"]([^'"]*)['"]/) || [])[1] ||
      '';
    const source =
      (src.slice(match.index, match.index + 400).match(/source:\s*['"]([^'"]*)['"]/) || [])[1] ||
      '';
    await createDoc('simulators', {
      simId: id,
      title,
      category: cat,
      source,
      description: '',
      tags: '',
      embedType: 'iframe',
      src: simSrc,
    });
    created += 1;
    await sleep(30);
  }
  return created;
}

async function main() {
  console.log('Appwrite', ENDPOINT, PROJECT, DB_ID);
  const local = countLocal();
  console.log('\n=== LOCAL data/ ===');
  console.log({
    courses: local.courses,
    materials: local.materials,
    materialsWithPayload: local.materialsWithPayload,
    software: local.software,
    donors: local.donors,
    resource_contributors: local.resource_contributors,
    updates: local.updates,
    jobs: local.jobs,
    simulators_iframe: local.simulators,
  });

  const remote = await countRemote();
  console.log('\n=== APPWRITE counts ===');
  const remoteCounts = Object.fromEntries(
    Object.entries(remote)
      .filter(([k, v]) => Array.isArray(v))
      .map(([k, v]) => [k, v.length])
  );
  console.log(remoteCounts);

  const linkAudit = auditLinks(local, remote.courses || [], remote.materials || []);
  console.log('\n=== LINK AUDIT ===');
  console.log({
    missingCourses: linkAudit.missingCourses,
    missingMaterials: linkAudit.missingMaterials,
    blankRemoteLinks: linkAudit.blankRemoteLinks,
    blankExamples: linkAudit.blankExamples,
  });
  if (linkAudit.issues.length) {
    console.log('Issues (sample):');
    linkAudit.issues.slice(0, 20).forEach((i) => console.log(' -', i));
  }

  // Soft count diffs for other collections
  const otherGaps = {
    software: local.software - (remote.software || []).length,
    donors: local.donors - (remote.donors || []).length,
    resource_contributors:
      local.resource_contributors - (remote.resource_contributors || []).length,
    updates: local.updates - (remote.updates || []).length,
    jobs: local.jobs - (remote.jobs || []).length,
    simulators: local.simulators - (remote.simulators || []).length,
  };
  console.log('\n=== OTHER GAPS (local - remote) ===');
  console.log(otherGaps);

  const needsResync =
    FORCE ||
    linkAudit.missingCourses > 0 ||
    linkAudit.missingMaterials > 0 ||
    linkAudit.blankRemoteLinks > 0 ||
    Object.values(otherGaps).some((n) => n > 0);

  if (VERIFY_ONLY) {
    console.log(needsResync ? '\nVERIFY: gaps found' : '\nVERIFY: OK — all local data present');
    process.exit(needsResync ? 2 : 0);
  }

  if (!needsResync) {
    console.log('\nAll local JSON data appears present in Appwrite. No upload needed.');
    return;
  }

  console.log('\nResyncing missing data' + (FORCE ? ' (FORCE clear+reload)' : '') + '…');

  const courseStats = await resyncCourses(local);
  console.log('Courses/materials:', courseStats);

  const softwareCreated = await resyncSimple(
    'software',
    local._raw.software,
    (item) => ({
      name: item.name,
      description: item.description || '',
      category: item.category || '',
      icon: item.icon || '',
      keywords: item.keywords || '',
      downloadLink: item.downloadLink || '',
      featured: Boolean(item.featured),
      legacyId: String(item.id || ''),
    }),
    (d) => String(d.legacyId || d.id || d.name)
  );
  console.log('software +', softwareCreated);

  const donorsCreated = await resyncSimple(
    'donors',
    local._raw.contrib.financial_donors || [],
    (d) => ({
      name: d.name,
      email: d.email || '',
      amount: String(d.amount ?? ''),
      method: d.method || '',
      date: d.date || '',
    }),
    (d) => `${d.name}|${d.date}|${d.amount}`
  );
  console.log('donors +', donorsCreated);

  const rcCreated = await resyncSimple(
    'resource_contributors',
    local._raw.contrib.resource_contributors || [],
    (d) => ({
      name: d.name,
      email: d.email || '',
      resource: d.resource || '',
      date: d.date || '',
      userId: '',
    }),
    (d) => `${d.name}|${d.resource}|${d.date}`
  );
  console.log('resource_contributors +', rcCreated);

  const updatesCreated = await resyncSimple(
    'updates',
    local._raw.updatesList,
    (u) => ({
      type: u.type || 'appreciation',
      title: u.title || '',
      date: u.date || '',
      description: u.description || '',
      image: u.image || '',
      author: u.author || '',
      legacyId: String(u.id || ''),
    }),
    (d) => String(d.legacyId || d.id || `${d.title}|${d.date}`)
  );
  console.log('updates +', updatesCreated);

  const jobsCreated = await resyncSimple(
    'jobs',
    local._raw.jobs,
    (j) => ({
      title: j.title || '',
      company: j.company || '',
      location: j.location || '',
      applyLink: j.apply_link || j.applyLink || '',
      legacyId: String(j.id || ''),
    }),
    (d) => String(d.legacyId || d.id || `${d.title}|${d.company}`)
  );
  console.log('jobs +', jobsCreated);

  const simsCreated = await resyncSimulators();
  console.log('simulators +', simsCreated);

  // Final verify
  const remote2 = await countRemote();
  const linkAudit2 = auditLinks(local, remote2.courses || [], remote2.materials || []);
  console.log('\n=== FINAL APPWRITE COUNTS ===');
  console.log(
    Object.fromEntries(
      Object.entries(remote2)
        .filter(([, v]) => Array.isArray(v))
        .map(([k, v]) => [k, v.length])
    )
  );
  console.log('=== FINAL LINK AUDIT ===');
  console.log({
    missingCourses: linkAudit2.missingCourses,
    missingMaterials: linkAudit2.missingMaterials,
    blankRemoteLinks: linkAudit2.blankRemoteLinks,
  });

  // Spot-check CSE103
  const cse = (remote2.courses || []).find(
    (c) => c.courseCode === 'CSE103' && c.role === 'student'
  );
  if (cse) {
    const mats = (remote2.materials || []).filter((m) => m.courseId === cse.$id);
    console.log('\nCSE103 materials in Appwrite:');
    mats
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .forEach((m) =>
        console.log(
          `  [${m.type}] ${m.title} | url=${m.url ? 'yes' : 'no'} yt=${m.youtubeId || '-'}`.slice(
            0,
            120
          )
        )
      );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
