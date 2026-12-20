import { aw, DB, q } from './guard.js';
import { safeHttpUrl } from './safe.js';

export function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value || '');
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function clip(value, max) {
  return String(value || '').trim().slice(0, max);
}

export function tags(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(list.map((item) => clip(item, 32)).filter(Boolean))].slice(0, 12);
}

export async function listAll(collectionId, queries = []) {
  const docs = [];
  let offset = 0;
  while (docs.length < 1000) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?` +
        [`queries[]=${q({ method: 'limit', values: [100] })}`, `queries[]=${q({ method: 'offset', values: [offset] })}`, ...queries.map((query) => `queries[]=${q(query)}`)].join('&')
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= (page.total || 0)) break;
    offset += 100;
  }
  return docs;
}

export async function findOne(collectionId, attribute, value) {
  const page = await aw(
    `/databases/${DB}/collections/${collectionId}/documents?queries[]=${q({ method: 'equal', attribute, values: [value] })}&queries[]=${q({ method: 'limit', values: [1] })}`
  );
  return page.documents?.[0] || null;
}

export function completeness(profile) {
  const checks = [
    profile.displayName,
    profile.headline,
    profile.university,
    profile.department,
    profile.academicYear,
    profile.city,
    profile.bio,
    profile.skills,
    profile.openTo,
    profile.projects && profile.projects !== '[]',
    profile.cvUrl,
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
}

function socialHref(url) {
  return safeHttpUrl(url, 300);
}

export function publicMember(doc, squads = [], account = null) {
  if (!doc) return null;
  const privacy = parseJson(doc.privacy, { isPublicInLeague: true, showEmail: false, showAge: false });
  if (privacy.isPublicInLeague === false) return null;
  const socials = Object.fromEntries(
    Object.entries(parseJson(doc.socials, {})).map(([key, url]) => [key, socialHref(url)]).filter(([, url]) => url)
  );
  return {
    userId: doc.userId,
    displayName: doc.displayName || account?.fullName || 'Student',
    headline: doc.headline || '',
    university: doc.university || '',
    department: doc.department || '',
    academicYear: doc.academicYear || '',
    city: doc.city || '',
    bio: doc.bio || '',
    skills: tags(doc.skills),
    interests: tags(doc.interests),
    openTo: tags(doc.openTo),
    socials,
    cvUrl: safeHttpUrl(doc.cvUrl, 1000),
    projects: parseJson(doc.projects, []).filter((item) => item && item.title).map((item) => ({
      title: item.title,
      description: item.description || '',
      url: safeHttpUrl(item.url, 500),
    })),
    profileCompleteness: Number(doc.profileCompleteness || 0),
    verified: Boolean(doc.verified),
    featured: Boolean(doc.featured),
    squads: squads.slice(0, 4),
    age: privacy.showAge ? doc.age || null : null,
    email: privacy.showEmail ? account?.email || '' : '',
    avatarUrl: account?.avatarUrl || '',
    createdAt: Number(doc.createdAt || 0),
    slug: doc.slug || '',
    allowSearchIndex: doc.allowSearchIndex !== false,
  };
}

export function scoreMatch(me, other) {
  if (!me || !other) return Number(other?.profileCompleteness || 0);
  const mine = new Set([...(me.skills || []), ...(me.interests || [])].map((item) => item.toLowerCase()));
  const theirs = [...(other.skills || []), ...(other.interests || [])];
  const overlap = theirs.filter((item) => mine.has(String(item).toLowerCase())).length;
  const open = (other.openTo || []).filter((item) => (me.openTo || []).includes(item)).length;
  const uni = me.university && other.university && me.university.toLowerCase() === other.university.toLowerCase() ? 8 : 0;
  return overlap * 12 + open * 6 + uni + Number(other.profileCompleteness || 0) / 5 + (other.featured ? 6 : 0);
}

export async function notify(email, message, link) {
  if (!email) return;
  try {
    await aw(`/databases/${DB}/collections/notifications/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: { userEmail: String(email).toLowerCase(), message: clip(message, 900), link: link || '', isRead: false },
        permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
      },
    });
  } catch {
    /* bell is best effort */
  }
}
