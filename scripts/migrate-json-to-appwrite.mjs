import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { aw, DB_ID, sleep } from './appwrite-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');

const PUBLIC_PERMS = ['read("any")', 'update("label:admin")', 'delete("label:admin")'];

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

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
}

async function migrateCourses(list, role) {
  let order = 0;
  for (const course of list) {
    order += 1;
    const courseDoc = await createDoc('courses', {
      courseCode: course.courseCode || course.code,
      title: course.title || course.courseCode,
      subject: course.subject || 'General',
      role,
      longDescription: course.longDescription || '',
      sortOrder: order,
      published: true,
    });
    console.log('course', role, courseDoc.courseCode);

    const materials = course.materials || [];
    let mOrder = 0;
    for (const m of materials) {
      mOrder += 1;
      let type = m.type || 'link';
      if (type === 'youtube_playlist') type = 'youtube';
      if (type === 'pdf' && m.url && String(m.url).includes('drive.google.com')) {
        type = 'drive';
      }
      await createDoc('materials', {
        courseId: courseDoc.$id,
        type,
        title: m.title || '',
        url: m.url || '',
        youtubeId: m.youtubePlaylistId || m.youtubeId || '',
        content: m.content || '',
        sortOrder: mOrder,
        contributorId: '',
        showContributor: false,
        status: 'approved',
      });
      await sleep(50);
    }
  }
}

async function migrateSoftware() {
  const data = readJson('software.json');
  for (const item of data.software || []) {
    await createDoc('software', {
      name: item.name,
      description: item.description || '',
      category: item.category || '',
      icon: item.icon || '',
      keywords: item.keywords || '',
      downloadLink: item.downloadLink || '',
      featured: Boolean(item.featured),
      legacyId: String(item.id || ''),
    });
  }
}

async function migrateContributions() {
  const data = readJson('contributions.json');
  for (const d of data.financial_donors || []) {
    await createDoc('donors', {
      name: d.name,
      email: d.email || '',
      amount: String(d.amount ?? ''),
      method: d.method || '',
      date: d.date || '',
    });
  }
  for (const d of data.resource_contributors || []) {
    await createDoc('resource_contributors', {
      name: d.name,
      email: d.email || '',
      resource: d.resource || '',
      date: d.date || '',
      userId: '',
    });
  }
}

async function migrateUpdates() {
  const updates = readJson('updates.json');
  for (const u of updates) {
    await createDoc('updates', {
      type: u.type || 'appreciation',
      title: u.title || '',
      date: u.date || '',
      description: u.description || '',
      image: u.image || '',
      author: u.author || '',
      legacyId: String(u.id || ''),
    });
  }
}

async function migrateJobs() {
  try {
    const data = readJson('jobs.json');
    for (const j of data.jobs || []) {
      await createDoc('jobs', {
        title: j.title || '',
        company: j.company || '',
        location: j.location || '',
        applyLink: j.apply_link || j.applyLink || '',
        legacyId: String(j.id || ''),
      });
    }
  } catch (e) {
    console.warn('jobs skip', e.message);
  }
}

async function migrateSimulators() {
  const simPath = path.join(ROOT, 'js', 'simulators.js');
  if (!fs.existsSync(simPath)) return;
  const src = fs.readFileSync(simPath, 'utf8');
  // Pull iframe simulator object blocks without evaluating p5 factories.
  const re =
    /\{\s*id:\s*['"]([^'"]+)['"]\s*,\s*title:\s*['"]([^'"]*)['"][\s\S]*?type:\s*['"]iframe['"][\s\S]*?src:\s*['"]([^'"]+)['"]/g;
  let match;
  let count = 0;
  while ((match = re.exec(src))) {
    const [, id, title, simSrc] = match;
    const cat = (src.slice(match.index, match.index + 400).match(/category:\s*['"]([^'"]*)['"]/) || [])[1] || '';
    const source = (src.slice(match.index, match.index + 400).match(/source:\s*['"]([^'"]*)['"]/) || [])[1] || '';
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
    count += 1;
    await sleep(30);
  }
  console.log('simulators imported', count);
}

async function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = path.join(ROOT, 'backups', `data-${stamp}`);
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(DATA)) {
    if (f.endsWith('.json') || f.endsWith('.txt')) {
      fs.copyFileSync(path.join(DATA, f), path.join(dest, f));
    }
  }
  console.log('Backup →', dest);
}

async function main() {
  await backup();
  const students = readJson('subjects_students.json');
  const candidates = readJson('subjects_candidates.json');
  await migrateCourses(students.students || [], 'student');
  await migrateCourses(candidates.candidates || [], 'candidate');
  await migrateSoftware();
  await migrateContributions();
  await migrateUpdates();
  await migrateJobs();
  await migrateSimulators();
  console.log('JSON migration complete');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
