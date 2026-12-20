import fs from 'fs';
import path from 'path';
import { aw, DB, q } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';

const SITE = 'https://www.catalyst-smart-classroom.me';

function esc(value) {
  return String(value || '')
    .replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function slug(value) {
  return String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

async function listAll(collectionId) {
  const docs = [];
  let offset = 0;
  while (docs.length < 2000) {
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
    const category = (block.match(/category:\s*'([^']+)'/) || [])[1] || 'STEM';
    const description = (block.match(/description:\s*'([^']*)'/) || [])[1] || '';
    sims.push({ id, title, category, description });
  }
  return sims;
}

async function inventory() {
  const [courses, materials, competitions, workshops, learn, software] = await Promise.all([
    safeList('courses'),
    safeList('materials'),
    safeList('competitions'),
    safeList('workshops'),
    safeList('learn_courses'),
    safeList('software'),
  ]);
  const courseDocs = courses.filter((doc) => doc.courseCode !== '__SUBJECTS__' && doc.published !== false);
  const courseById = new Map(courseDocs.map((doc) => [doc.$id, doc]));
  const items = [];

  for (const doc of courseDocs) {
    const id = slug(doc.courseCode) || doc.$id;
    items.push({
      kind: 'course',
      id,
      title: `${doc.courseCode} ${doc.title}`.trim(),
      summary: doc.longDescription || `${doc.subject || 'University'} course materials for Bangladesh students.`,
      extra: `${doc.subject || ''} ${doc.role || ''} lecture notes lab sheets`.trim(),
      href: `/s/course/${encodeURIComponent(id)}`,
    });
  }
  for (const doc of materials) {
    if (doc.status && doc.status !== 'approved') continue;
    const parent = courseById.get(doc.courseId);
    const id = doc.$id;
    items.push({
      kind: 'material',
      id,
      title: doc.title || 'Course material',
      summary: `${doc.type || 'material'} for ${parent ? `${parent.courseCode} ${parent.title}` : 'a university course'}.`,
      extra: `${parent?.subject || ''} ${parent?.courseCode || ''} ${doc.type || ''}`.trim(),
      href: `/s/material/${encodeURIComponent(id)}`,
    });
  }
  for (const doc of competitions) {
    const id = slug(doc.legacyId || doc.$id);
    items.push({
      kind: 'competition',
      id,
      title: doc.title || 'Student competition',
      summary: doc.description || 'Student research competition on SRLeague.',
      extra: 'competition Bangladesh students research',
      href: `/s/competition/${encodeURIComponent(id)}`,
    });
  }
  for (const doc of workshops) {
    items.push({
      kind: 'workshop',
      id: doc.$id,
      title: doc.title || 'Workshop',
      summary: doc.description || 'Student workshop on SRLeague.',
      extra: doc.status || '',
      href: `/s/workshop/${encodeURIComponent(doc.$id)}`,
    });
  }
  for (const doc of learn) {
    if (doc.status && doc.status !== 'active') continue;
    const id = slug(doc.courseCode) || doc.$id;
    items.push({
      kind: 'learn',
      id,
      title: doc.title || doc.courseCode,
      summary: doc.description || 'SRLeague course.',
      extra: doc.courseCode || '',
      href: `/s/learn/${encodeURIComponent(id)}`,
    });
  }
  for (const doc of software) {
    const id = slug(doc.legacyId || doc.$id);
    items.push({
      kind: 'tool',
      id,
      title: doc.name || 'Study tool',
      summary: doc.description || 'Free study tool on SRLeague.',
      extra: doc.category || '',
      href: `/s/tool/${encodeURIComponent(id)}`,
    });
  }
  for (const sim of readSimulators()) {
    items.push({
      kind: 'lab',
      id: sim.id,
      title: sim.title,
      summary: sim.description || `${sim.category} simulator`,
      extra: `${sim.category} simulator lab Bangladesh`,
      href: `/s/lab/${encodeURIComponent(sim.id)}`,
    });
  }
  return items;
}

function pageHtml(item, related) {
  const title = `${item.title} | SRLeague`;
  const description = `${item.summary} Free on SRLeague (Student Rise League) for Bangladesh students.`.slice(0, 180);
  const more = related
    .slice(0, 8)
    .map((row) => `<li><a href="${row.href}">${esc(row.title)}</a></li>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${item.href}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}${item.href}">
  <meta property="og:image" content="${SITE}/assets/icon/srleague.png?v=2">
</head>
<body>
  <main>
    <p><a href="/">SRLeague</a> · <a href="/s">All study pages</a></p>
    <h1>${esc(item.title)}</h1>
    <p>${esc(item.summary)}</p>
    <p>${esc(item.extra)} university materials, notes, labs, workshops, and competitions for Bangladesh students.</p>
    <p><a href="/subjects.html">Browse all courses</a> · <a href="/simulators.html">Open labs</a> · <a href="/app/#/compete">Competitions</a></p>
    ${more ? `<h2>Related</h2><ul>${more}</ul>` : ''}
  </main>
</body>
</html>`;
}

function indexHtml(items) {
  const groups = {};
  for (const item of items) {
    groups[item.kind] = groups[item.kind] || [];
    groups[item.kind].push(item);
  }
  const sections = Object.entries(groups)
    .map(([kind, rows]) => {
      const links = rows.map((row) => `<li><a href="${row.href}">${esc(row.title)}</a></li>`).join('');
      return `<section><h2>${esc(kind)}</h2><ul>${links}</ul></section>`;
    })
    .join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>All courses, labs, workshops, and competitions | SRLeague</title>
  <meta name="description" content="Every SRLeague course, material, physics lab, workshop, tool, and competition. Updated from the live database.">
  <link rel="canonical" href="${SITE}/s">
</head>
<body>
  <main>
    <p><a href="/">SRLeague home</a></p>
    <h1>Courses, labs, workshops, and competitions</h1>
    <p>University physics, math, CSE, and admission materials, plus simulators and student competitions.</p>
    ${sections}
  </main>
</body>
</html>`;
}

function sitemapXml(items) {
  const fixed = ['/', '/subjects.html', '/simulators.html', '/products.html', '/about.html', '/contact.html', '/s'];
  const urls = [...fixed.map((href) => ({ href })), ...items];
  const body = urls
    .map((item) => `  <url><loc>${SITE}${item.href}</loc><changefreq>weekly</changefreq></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'GET') {
    res.status(405).end('Method not allowed');
    return;
  }
  const url = new URL(req.url || '/', SITE);
  const forwarded = String(req.headers?.['x-forwarded-uri'] || req.headers?.['x-invoke-path'] || '');
  let publicPath = url.pathname;
  try {
    if (forwarded) publicPath = new URL(forwarded, SITE).pathname;
  } catch {
    /* keep req.url path */
  }
  let view = req.query?.view || url.searchParams.get('view') || '';
  let kind = req.query?.kind || url.searchParams.get('kind') || '';
  let id = decodeURIComponent(req.query?.id || url.searchParams.get('id') || '');
  if (publicPath === '/sitemap.xml' || url.pathname === '/sitemap.xml') view = view || 'sitemap';
  if (publicPath === '/s' || publicPath === '/s/' || url.pathname === '/s') view = view || 'index';
  const pageMatch = (publicPath.startsWith('/s/') ? publicPath : url.pathname).match(/^\/s\/([^/]+)\/([^/]+)\/?$/);
  if (pageMatch) {
    view = 'page';
    kind = kind || decodeURIComponent(pageMatch[1]);
    id = id || decodeURIComponent(pageMatch[2]);
  }
  if (!view) view = 'sitemap';
  try {
    const items = await inventory();
    res.setHeader('Cache-Control', 'public, max-age=1800');
    if (view === 'index') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(indexHtml(items));
      return;
    }
    if (view === 'page') {
      const item = items.find((row) => row.kind === kind && row.id === id);
      if (!item) {
        res.status(404).send('Not found');
        return;
      }
      const related = items.filter((row) => row.kind === item.kind && row.id !== item.id);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(pageHtml(item, related));
      return;
    }
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.status(200).send(sitemapXml(items));
  } catch (error) {
    console.error('catalog', error.detail || error.message);
    res.status(500).send('Catalog unavailable');
  }
}
