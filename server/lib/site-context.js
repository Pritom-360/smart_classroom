import fs from 'fs';
import path from 'path';
import { aw, DB, q } from './guard.js';

const TTL = 30 * 60 * 1000;
let cache = { at: 0, text: '', courses: [] };

async function listAll(collectionId) {
  const docs = [];
  let offset = 0;
  while (docs.length < 400) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&queries[]=${q({ method: 'offset', values: [offset] })}`
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= (page.total || 0)) break;
    offset += 100;
  }
  return docs;
}

async function safeList(collectionId) {
  try {
    return await listAll(collectionId);
  } catch {
    return [];
  }
}

function clip(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function readSimCategories() {
  try {
    const file = path.join(process.cwd(), 'js', 'simulators.js');
    if (!fs.existsSync(file)) return [];
    const text = fs.readFileSync(file, 'utf8');
    const cats = [...text.matchAll(/category:\s*'([^']+)'/g)].map((match) => match[1]);
    return [...new Set(cats)].slice(0, 8);
  } catch {
    return [];
  }
}

export function invalidateSiteContext() {
  cache = { at: 0, text: '', courses: [] };
}

export async function siteContext() {
  if (cache.text && Date.now() - cache.at < TTL) return cache;
  const [courses, learn, workshops, competitions, software] = await Promise.all([
    safeList('courses'),
    safeList('learn_courses'),
    safeList('workshops'),
    safeList('competitions'),
    safeList('software'),
  ]);
  const notes = courses
    .filter((doc) => doc.courseCode !== '__SUBJECTS__' && doc.published !== false && doc.role !== 'candidate')
    .slice(0, 40)
    .map((doc) => `${doc.courseCode} ${clip(doc.title, 40)} /course.html?id=${doc.courseCode}`);
  const learnRows = learn
    .filter((doc) => doc.status === 'active')
    .slice(0, 12)
    .map((doc) => `${doc.courseCode} ${clip(doc.title, 36)} /app/#/classroom?id=${doc.courseCode}`);
  const workshopRows = workshops
    .slice(0, 8)
    .map((doc) => `${clip(doc.title, 40)} ${doc.status || ''} /app/#/workshops`);
  const competitionRows = competitions
    .filter((doc) => doc.status === 'active' || doc.status === 'completed')
    .slice(0, 6)
    .map((doc) => `${clip(doc.title, 40)} /app/#/compete/${doc.$id}`);
  const tools = software.slice(0, 8).map((doc) => clip(doc.name, 28));
  const labs = readSimCategories();
  const text = [
    'SRLeague live catalog. Use only these URLs.',
    'Home /',
    'Notes /subjects.html',
    'Labs /simulators.html',
    'Tools /products.html',
    'Learn /app/#/courses',
    'Workshops /app/#/workshops',
    'Compete /app/#/compete',
    'My plan /app/#/welcome',
    notes.length ? `Notes courses: ${notes.join(' | ')}` : 'Notes courses: none published',
    learnRows.length ? `Learn courses: ${learnRows.join(' | ')}` : 'Learn courses: none active',
    workshopRows.length ? `Workshops: ${workshopRows.join(' | ')}` : 'Workshops: none',
    competitionRows.length ? `Competitions: ${competitionRows.join(' | ')}` : 'Competitions: none listed',
    labs.length ? `Lab categories: ${labs.join(', ')}` : '',
    tools.length ? `Tools: ${tools.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 2800);

  cache = {
    at: Date.now(),
    text,
    courses: notes.map((line) => line.split(' ')[0]).filter(Boolean),
  };
  return cache;
}
