import fs from 'fs';
import path from 'path';
import { fail, rateLimit, clientIp } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { listAll, publicMember } from '../lib/league.js';

function readSimulators() {
  const file = path.join(process.cwd(), 'js', 'simulators.js');
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8');
  const blocks = text.split(/\n\s*\{\n/).slice(1);
  const sims = [];
  for (const block of blocks) {
    const id = (block.match(/id:\s*'([^']+)'/) || [])[1];
    const title = (block.match(/title:\s*'([^']+)'/) || [])[1];
    if (!id || !title) continue;
    sims.push({ id, title, category: (block.match(/category:\s*'([^']+)'/) || [])[1] || 'Lab' });
  }
  return sims;
}

function hit(query, ...parts) {
  const hay = parts.join(' ').toLowerCase();
  return query.split(/\s+/).filter(Boolean).every((word) => hay.includes(word));
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'GET') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  if (!rateLimit(`search:${clientIp(req)}`, 40, 60 * 1000)) {
    fail(res, 429, 'Too many searches');
    return;
  }
  const query = String(req.query?.q || '').trim().toLowerCase().slice(0, 80);
  if (query.length < 2) {
    res.status(200).json({ results: [] });
    return;
  }
  try {
    const [courses, learn, workshops, competitions, people, squads, gigs] = await Promise.all([
      listAll('courses').catch(() => []),
      listAll('learn_courses').catch(() => []),
      listAll('workshops').catch(() => []),
      listAll('competitions').catch(() => []),
      listAll('member_profiles').catch(() => []),
      listAll('squads').catch(() => []),
      listAll('gigs').catch(() => []),
    ]);
    const results = [];
    for (const doc of courses) {
      if (doc.courseCode === '__SUBJECTS__' || doc.published === false || doc.role === 'candidate') continue;
      if (!hit(query, doc.courseCode, doc.title, doc.subject, doc.longDescription)) continue;
      results.push({ kind: 'Notes', title: `${doc.courseCode} ${doc.title}`.trim(), href: `/subjects.html`, external: true });
    }
    for (const sim of readSimulators()) {
      if (!hit(query, sim.title, sim.category, sim.id)) continue;
      results.push({ kind: 'Lab', title: sim.title, href: `/simulators.html`, external: true });
    }
    for (const doc of learn) {
      if (doc.status && doc.status !== 'active') continue;
      if (!hit(query, doc.title, doc.courseCode, doc.description)) continue;
      results.push({ kind: 'Learn', title: doc.title, href: `/courses` });
    }
    for (const doc of workshops) {
      if (!hit(query, doc.title, doc.description)) continue;
      results.push({ kind: 'Workshop', title: doc.title, href: `/workshops` });
    }
    for (const doc of competitions) {
      if (!hit(query, doc.title, doc.description)) continue;
      results.push({ kind: 'Competition', title: doc.title, href: `/compete/${doc.$id}` });
    }
    for (const doc of people) {
      const person = publicMember(doc);
      if (!person || !hit(query, person.displayName, person.headline, person.university, (person.skills || []).join(' '))) continue;
      results.push({ kind: 'People', title: person.displayName, href: `/u/${person.userId}` });
    }
    for (const doc of squads) {
      if (!hit(query, doc.name, doc.description, doc.category)) continue;
      results.push({ kind: 'Squad', title: doc.name, href: `/league?tab=squads` });
    }
    for (const doc of gigs) {
      if (doc.status !== 'open' && doc.status !== 'hired') continue;
      if (!hit(query, doc.title, doc.category, doc.scope, doc.skills)) continue;
      results.push({ kind: 'Microjob', title: doc.title, href: `/microjobs/${doc.$id}` });
    }
    res.status(200).json({ results: results.slice(0, 24) });
  } catch {
    fail(res, 500, 'Search failed');
  }
}
