export const PROFILE_COMPLETE = 80;

export function parseProjects(value) {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value || '[]') : value;
    return Array.isArray(parsed) ? parsed.filter((item) => item && (item.title || item.url)) : [];
  } catch {
    return [];
  }
}

export function missingFields(profile = {}) {
  const missing = [];
  if (!profile.university) missing.push('university');
  if (!profile.department) missing.push('department');
  if (!profile.academicYear) missing.push('academic year');
  if (!profile.skills) missing.push('skills');
  if (!profile.openTo) missing.push('open-to goals');
  if (!profile.cvUrl && !parseProjects(profile.projects).length) missing.push('CV or a project');
  if (!profile.headline && !profile.bio) missing.push('headline or bio');
  return missing;
}

export function profileProgress(profile = {}) {
  const checks = [
    profile.displayName,
    profile.headline || profile.bio,
    profile.university,
    profile.department,
    profile.academicYear,
    profile.city,
    profile.skills,
    profile.openTo,
    profile.cvUrl || parseProjects(profile.projects).length,
  ];
  const percent = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const projects = parseProjects(profile.projects);
  const unlocks = [
    { id: 'gigs', label: 'Earn via Micro-Gigs', ready: Boolean(profile.skills && (profile.cvUrl || projects.length)), hint: 'Clients hire complete profiles with skills and proof of work.' },
    { id: 'match', label: 'Get discovered by AI Matchmaker', ready: Boolean((profile.skills || profile.interests) && profile.openTo), hint: 'Find hackathon, startup, coding, and content teammates.' },
    { id: 'portfolio', label: 'Shareable student portfolio', ready: Boolean(profile.cvUrl || projects.length), hint: 'Public profile with CV, projects, badges, and ratings.' },
    { id: 'oneclick', label: '1-click registration', ready: Boolean(profile.university && profile.department && profile.academicYear), hint: 'Join competitions, workshops, and squads without retyping.' },
    { id: 'verified', label: 'Verified Student badge', ready: Boolean(profile.verified), hint: 'Builds trust with clients and classmates.', href: '/verify' },
  ];
  return {
    percent,
    complete: percent >= PROFILE_COMPLETE,
    missing: missingFields(profile),
    unlocks,
    next: unlocks.find((item) => !item.ready) || null,
  };
}
