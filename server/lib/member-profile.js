import { aw, DB } from './guard.js';
import { completeness, findOne, listAll } from './league.js';

const DEFAULT_PRIVACY = JSON.stringify({ isPublicInLeague: true, showEmail: false, showAge: false });

export function starterProfile(account) {
  return {
    userId: account.userId,
    displayName: String(account.fullName || account.name || 'Student').slice(0, 80),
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
    privacy: DEFAULT_PRIVACY,
    profileCompleteness: 10,
    verified: false,
    featured: false,
    lastRetentionMailAt: 0,
    nudgeCount: 0,
    nudgeOptOut: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function ensureMemberProfile(userId, fallback = {}) {
  const existing = await findOne('member_profiles', 'userId', userId).catch(() => null);
  if (existing) return existing;
  const account = await findOne('profiles', 'userId', userId).catch(() => null);
  const data = starterProfile({
    userId,
    fullName: account?.fullName || fallback.name || 'Student',
  });
  data.profileCompleteness = completeness(data);
  try {
    return await aw(`/databases/${DB}/collections/member_profiles/documents`, {
      method: 'POST',
      body: {
        documentId: userId,
        data,
        permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
      },
    });
  } catch {
    return findOne('member_profiles', 'userId', userId).catch(() => null);
  }
}

export async function ensureLeagueDirectory() {
  const [accounts, members] = await Promise.all([
    listAll('profiles').catch(() => []),
    listAll('member_profiles').catch(() => []),
  ]);
  const have = new Set(members.map((row) => row.userId));
  const created = [];
  for (const account of accounts) {
    if (!account.userId || have.has(account.userId)) continue;
    const row = await ensureMemberProfile(account.userId, { name: account.fullName });
    if (row) created.push(row);
  }
  return created.length ? [...members, ...created] : members;
}

export async function syncAccountName(userId, displayName) {
  const account = await findOne('profiles', 'userId', userId).catch(() => null);
  if (!account || !displayName || account.fullName === displayName) return;
  await aw(`/databases/${DB}/collections/profiles/documents/${account.$id}`, {
    method: 'PATCH',
    body: { data: { fullName: String(displayName).slice(0, 120) } },
  }).catch(() => null);
}
