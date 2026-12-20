import { parseJson, publicMember, tags } from './league.js';
import { safeHttpUrl } from './safe.js';

export const SITE = 'https://www.catalyst-smart-classroom.me';
const IMAGE = `${SITE}/assets/icon/srleague.png?v=2`;

export function esc(value) {
  return String(value || '')
    .replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

export function profileHandle(doc) {
  return slugify(doc?.slug) || slugify(doc?.displayName) || String(doc?.userId || '');
}

export function gigSlug(doc) {
  const base = slugify(doc?.title) || 'gig';
  return `${base}-${String(doc?.$id || '').slice(-6)}`;
}

export function squadSlug(doc) {
  const base = slugify(doc?.name) || 'squad';
  return `${base}-${String(doc?.$id || '').slice(-6)}`;
}

export function postSlug(doc) {
  const base = slugify(doc?.title) || 'post';
  return `${base}-${String(doc?.$id || '').slice(-6)}`;
}

export function profileIsPublic(doc) {
  const privacy = parseJson(doc?.privacy, { isPublicInLeague: true });
  return privacy.isPublicInLeague !== false;
}

export function profileAllowsSearch(doc) {
  if (doc?.allowSearchIndex === false) return false;
  const privacy = parseJson(doc?.privacy, {});
  if (privacy.allowSearchIndex === false) return false;
  return true;
}

export function profileIsQuality(doc) {
  const person = publicMember(doc) || {};
  return Boolean(
    person.headline || person.bio || person.university || person.department
    || (person.skills || []).length || (person.projects || []).length
    || Object.values(person.socials || {}).some(Boolean)
  );
}

export function profileIndexable(doc) {
  return profileIsPublic(doc) && profileAllowsSearch(doc) && profileIsQuality(doc);
}

export function gigIsOpen(doc) {
  if (!doc || doc.status !== 'open') return false;
  if (doc.deadline) {
    const end = Date.parse(doc.deadline);
    if (Number.isFinite(end) && end + 86400000 < Date.now()) return false;
  }
  return true;
}

function lastmod(doc) {
  const raw = doc?.updatedAt || doc?.createdAt || doc?.$updatedAt;
  const date = raw ? new Date(Number(raw) > 1e12 ? Number(raw) : raw) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

export function layout({ title, description, canonical, robots, ogType = 'website', jsonLd = [], body }) {
  const schemas = jsonLd.map((item) => `<script type="application/ld+json">${JSON.stringify(item)}</script>`).join('\n  ');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="${esc(robots)}">
  <link rel="canonical" href="${esc(canonical)}">
  <meta property="og:type" content="${esc(ogType)}">
  <meta property="og:site_name" content="SRLeague">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${IMAGE}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${IMAGE}">
  ${schemas}
  <style>
    body{margin:0;font:16px/1.55 system-ui,sans-serif;background:#F3F7F6;color:#0F1C1A}
    main{max-width:760px;margin:0 auto;padding:28px 18px 48px}
    a{color:#0F766E}
    .card{background:#fff;border:1px solid rgba(15,28,26,.08);border-radius:16px;padding:18px;margin:14px 0}
    .muted{color:#4A5C58}
    .pill{display:inline-block;margin:0 6px 6px 0;padding:4px 10px;border-radius:999px;background:#E8F0EE;font-size:13px}
  </style>
</head>
<body>
  <main>
    <p><a href="/">SRLeague</a> · <a href="/s">Study pages</a> · <a href="/gigs">Gigs</a></p>
    ${body}
  </main>
</body>
</html>`;
}

export function crumbs(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function profileHtml(doc, account) {
  const person = publicMember(doc, [], account);
  if (!person) return null;
  const handle = profileHandle(doc);
  const canonical = `${SITE}/u/${encodeURIComponent(handle)}`;
  const indexable = profileIndexable(doc);
  const title = `${person.displayName}${person.headline ? ` — ${person.headline}` : ''} | SRLeague`;
  const description = (person.bio || person.headline || `${person.displayName} on SRLeague, a public student portfolio for Bangladesh.`).slice(0, 180);
  const sameAs = Object.values(person.socials || {}).map((url) => safeHttpUrl(url)).filter(Boolean);
  const jsonLd = [
    crumbs([
      { name: 'SRLeague', url: `${SITE}/` },
      { name: 'People', url: `${SITE}/s` },
      { name: person.displayName, url: canonical },
    ]),
  ];
  if (indexable) {
    jsonLd.unshift({
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      url: canonical,
      mainEntity: {
        '@type': 'Person',
        name: person.displayName,
        jobTitle: person.headline || undefined,
        description: person.bio || undefined,
        url: canonical,
        affiliation: person.university ? { '@type': 'CollegeOrUniversity', name: person.university } : undefined,
        knowsAbout: [...(person.skills || []), ...(person.interests || [])].slice(0, 12),
        sameAs: sameAs.length ? sameAs : undefined,
        address: person.city ? { '@type': 'PostalAddress', addressLocality: person.city, addressCountry: 'BD' } : undefined,
      },
    });
  }
  const skills = [...(person.skills || []), ...(person.interests || [])].map((item) => `<span class="pill">${esc(item)}</span>`).join('');
  const projects = (person.projects || []).map((project) => `<article class="card"><h2>${esc(project.title)}</h2><p>${esc(project.description)}</p>${project.url ? `<p><a href="${esc(project.url)}">Open project</a></p>` : ''}</article>`).join('');
  const socials = sameAs.map((url) => `<li><a href="${esc(url)}" rel="noopener noreferrer">${esc(url)}</a></li>`).join('');
  return layout({
    title,
    description,
    canonical,
    robots: indexable ? 'index, follow' : 'noindex, nofollow',
    ogType: 'profile',
    jsonLd,
    body: `
      <article class="card">
        <h1>${esc(person.displayName)}</h1>
        ${person.headline ? `<p>${esc(person.headline)}</p>` : ''}
        <p class="muted">${esc([person.university, person.department, person.academicYear, person.city].filter(Boolean).join(' · '))}</p>
        ${person.bio ? `<p>${esc(person.bio)}</p>` : '<p class="muted">This student is still filling their public portfolio.</p>'}
        ${skills ? `<p>${skills}</p>` : ''}
        ${person.cvUrl ? `<p><a href="${esc(person.cvUrl)}">CV</a></p>` : ''}
        <p><a href="/app/#/u/${encodeURIComponent(person.userId)}">Open interactive profile</a></p>
      </article>
      ${projects}
      ${socials ? `<section class="card"><h2>Public links</h2><ul>${socials}</ul></section>` : ''}
    `,
  });
}

export function gigHtml(doc) {
  const open = gigIsOpen(doc);
  const slug = gigSlug(doc);
  const canonical = `${SITE}/gigs/${encodeURIComponent(slug)}`;
  const budget = Number(doc.budget || 0);
  const title = `${doc.title}${budget ? ` (৳${budget.toLocaleString('en-BD')})` : ''} — SRLeague Gigs`;
  const description = String(doc.scope || doc.title || 'Student gig on SRLeague').slice(0, 180);
  const jsonLd = [
    crumbs([
      { name: 'SRLeague', url: `${SITE}/` },
      { name: 'Gigs', url: `${SITE}/gigs` },
      { name: doc.title, url: canonical },
    ]),
  ];
  if (open) {
    jsonLd.unshift({
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: doc.title,
      description: doc.scope || doc.title,
      datePosted: new Date(Number(doc.createdAt || Date.now())).toISOString(),
      validThrough: doc.deadline ? new Date(doc.deadline).toISOString() : undefined,
      hiringOrganization: { '@type': 'Organization', name: 'SRLeague', sameAs: SITE },
      jobLocationType: 'TELECOMMUTE',
      applicantLocationRequirements: { '@type': 'Country', name: 'Bangladesh' },
      employmentType: 'CONTRACTOR',
      baseSalary: budget ? { '@type': 'MonetaryAmount', currency: 'BDT', value: { '@type': 'QuantitativeValue', value: budget, unitText: doc.budgetType === 'hourly' ? 'HOUR' : 'PROJECT' } } : undefined,
    });
  }
  return layout({
    title,
    description,
    canonical,
    robots: open ? 'index, follow' : 'noindex, follow',
    jsonLd,
    body: `
      <article class="card">
        <h1>${esc(doc.title)}</h1>
        <p class="muted">${esc(doc.category || 'Campus gig')} · ${esc(doc.budgetType || 'fixed')} · ৳${esc(budget)}</p>
        <p>${esc(doc.scope)}</p>
        <p>${tags(doc.skills).map((item) => `<span class="pill">${esc(item)}</span>`).join('')}</p>
        ${doc.deadline ? `<p>Deadline: ${esc(doc.deadline)}</p>` : ''}
        <p>${open ? 'This gig is open.' : 'This gig is closed.'}</p>
        <p><a href="/app/#/gigs/${encodeURIComponent(doc.$id)}">Apply in SRLeague</a></p>
      </article>
    `,
  });
}

export function simpleHtml({ title, description, canonical, robots = 'index, follow', heading, body, jsonLd = [] }) {
  return layout({
    title,
    description,
    canonical,
    robots,
    jsonLd: [
      crumbs([
        { name: 'SRLeague', url: `${SITE}/` },
        { name: heading, url: canonical },
      ]),
      ...jsonLd,
    ],
    body: `<article class="card"><h1>${esc(heading)}</h1>${body}</article>`,
  });
}

export function sitemapEntry(href, doc) {
  return { href, lastmod: lastmod(doc) };
}
