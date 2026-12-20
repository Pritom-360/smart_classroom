/**
 * Creates a League profile for every registered account that does not have one.
 * Does not overwrite existing member_profiles. Does not delete anything.
 *
 *   node scripts/backfill-member-profiles.mjs
 */
import fs from 'fs';

for (const file of ['.env', 'scripts/.env']) {
  if (!fs.existsSync(file)) continue;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '');
  }
}

const endpoint = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const project = process.env.APPWRITE_PROJECT_ID;
const key = process.env.APPWRITE_API_KEY;
const db = process.env.APPWRITE_DATABASE_ID || 'notelab';
const headers = { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key, 'Content-Type': 'application/json' };

async function listAll(collection) {
  const docs = [];
  let offset = 0;
  while (docs.length < 1000) {
    const url = `${endpoint}/databases/${db}/collections/${collection}/documents?queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [100] }))}&queries[]=${encodeURIComponent(JSON.stringify({ method: 'offset', values: [offset] }))}`;
    const page = await fetch(url, { headers }).then((res) => res.json());
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= (page.total || 0)) break;
    offset += 100;
  }
  return docs;
}

const accounts = await listAll('profiles');
const members = await listAll('member_profiles');
const have = new Set(members.map((row) => row.userId));
let created = 0;
for (const account of accounts) {
  if (!account.userId || have.has(account.userId)) continue;
  const data = {
    userId: account.userId,
    displayName: String(account.fullName || 'Student').slice(0, 80),
    headline: '',
    university: '',
    department: '',
    academicYear: '',
    city: '',
    bio: '',
    interests: '',
    skills: '',
    openTo: '',
    socials: '{}',
    cvUrl: '',
    projects: '[]',
    privacy: JSON.stringify({ isPublicInLeague: true, showEmail: false, showAge: false }),
    profileCompleteness: 10,
    verified: false,
    featured: false,
    lastRetentionMailAt: 0,
    nudgeCount: 0,
    nudgeOptOut: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  const res = await fetch(`${endpoint}/databases/${db}/collections/member_profiles/documents`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ documentId: account.userId, data }),
  });
  if (res.ok || res.status === 409) created += 1;
  else {
    const body = await res.json().catch(() => ({}));
    console.error('create failed', res.status, body.message || '');
  }
}
const after = await listAll('member_profiles');
console.log('accounts', accounts.length, 'member_profiles_before', members.length, 'created', created, 'member_profiles_after', after.length);
