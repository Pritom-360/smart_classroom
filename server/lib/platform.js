import { aw, DB } from './guard.js';
import { clip, findOne, listAll, parseJson, tags } from './league.js';
import { notifyOne, saveImage, upsertDoc } from './portal-data.js';

export const GIG_CATEGORIES = [
  'Presentations & Pitch Decks',
  'Graphic, Poster & Thumbnail Design',
  'Video & Reels Editing',
  'Web, App Fixes & Landing Pages',
  'UI/UX in Figma',
  'Automation, Excel & LaTeX',
  '1-on-1 Concept Tutoring',
  'Campus Photography & Content',
];

const BLOCK = [
  'exam proxy', 'sit my exam', 'take my exam', 'online exam for me', 'quiz for me',
  'write my assignment', 'do my assignment', 'assignment ghost', 'ghostwrite',
  'write my thesis', 'thesis ghost', 'full thesis', 'homework for me',
  'impersonat', 'fake id', 'spam bot', 'buy followers',
];

const WARN = ['assignment', 'thesis', 'exam', 'quiz', 'homework', 'proxy'];

export function monthKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit' }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  return `${year}-${month}`;
}

export function academicEmail(email) {
  return /\.(edu|edu\.bd|ac\.bd)$/i.test(String(email || '').trim());
}

export function integrityCheck(text) {
  const hay = String(text || '').toLowerCase();
  const blocked = BLOCK.find((phrase) => hay.includes(phrase));
  if (blocked) return { ok: false, error: 'This gig looks like prohibited academic or spam work. SRLeague does not allow exam help, quiz taking, or ghostwriting.' };
  const warned = WARN.find((phrase) => hay.includes(phrase));
  return { ok: true, warning: warned ? 'Keep this gig to tutoring or original creative work. Exam help and ghostwriting are not allowed.' : '' };
}

export async function billingSettings() {
  const defaults = {
    proMonthPrice: 99,
    proSemesterPrice: 249,
    creditPackPrice: 50,
    creditPackSize: 10,
    boostPrice: 49,
    freeProposals: 3,
    proProposalCredits: 8,
  };
  try {
    const doc = await aw(`/databases/${DB}/collections/billing_settings/documents/default`);
    return {
      proMonthPrice: Number(doc.proMonthPrice || defaults.proMonthPrice),
      proSemesterPrice: Number(doc.proSemesterPrice || defaults.proSemesterPrice),
      creditPackPrice: Number(doc.creditPackPrice || defaults.creditPackPrice),
      creditPackSize: Number(doc.creditPackSize || defaults.creditPackSize),
      boostPrice: Number(doc.boostPrice || defaults.boostPrice),
      freeProposals: Number(doc.freeProposals || defaults.freeProposals),
      proProposalCredits: Number(doc.proProposalCredits || defaults.proProposalCredits),
    };
  } catch {
    return defaults;
  }
}

export async function getEntitlement(userId) {
  const month = monthKey();
  let doc = await findOne('member_entitlements', 'userId', userId).catch(() => null);
  if (!doc) {
    doc = await upsertDoc('member_entitlements', '', {
      userId,
      verifiedStudent: false,
      verifyMethod: '',
      proUntil: 0,
      proPlan: '',
      proposalMonth: month,
      freeUsed: 0,
      paidCredits: 0,
      proCredits: 0,
      trustScore: 70,
      gigsCompleted: 0,
      gigsOnTime: 0,
      ratingSum: 0,
      ratingCount: 0,
      warningCount: 0,
      suspended: false,
      updatedAt: Date.now(),
    });
  }
  if (doc.proposalMonth !== month) {
    const settings = await billingSettings();
    doc = await upsertDoc('member_entitlements', doc.$id, {
      proposalMonth: month,
      freeUsed: 0,
      proCredits: isPro(doc) ? settings.proProposalCredits : 0,
      updatedAt: Date.now(),
    });
  }
  return doc;
}

export function isPro(doc) {
  return Number(doc?.proUntil || 0) > Date.now();
}

export function publicTrust(doc) {
  const ratingCount = Number(doc?.ratingCount || 0);
  return {
    verifiedStudent: Boolean(doc?.verifiedStudent),
    pro: isPro(doc),
    trustScore: Number(doc?.trustScore || 70),
    gigsCompleted: Number(doc?.gigsCompleted || 0),
    onTimeRate: Number(doc?.gigsCompleted || 0) ? Math.round((Number(doc?.gigsOnTime || 0) / Number(doc.gigsCompleted)) * 100) : 100,
    ratingAvg: ratingCount ? Math.round((Number(doc.ratingSum || 0) / ratingCount) * 10) / 10 : 0,
    ratingCount,
    suspended: Boolean(doc?.suspended),
  };
}

export async function identityFor(user) {
  const [profile, member, survey] = await Promise.all([
    findOne('profiles', 'userId', user.userId).catch(() => null),
    findOne('member_profiles', 'userId', user.userId).catch(() => null),
    findOne('onboarding_surveys', 'userId', user.userId).catch(() => null),
  ]);
  const socials = parseJson(member?.socials, {});
  return {
    name: member?.displayName || profile?.fullName || user.name || '',
    email: user.email || profile?.email || '',
    university: member?.university || survey?.university || '',
    department: member?.department || '',
    academicYear: member?.academicYear || survey?.academicYear || '',
    cvUrl: member?.cvUrl || socials.portfolio || '',
    socials,
    skills: member?.skills || '',
  };
}

export function fieldKey(field) {
  return `${field?.id || ''} ${field?.label || ''}`.toLowerCase();
}

export function prefillValue(field, identity) {
  const key = fieldKey(field);
  if (key.includes('university') || key.includes('varsity')) return identity.university;
  if (key.includes('department') || key.includes('dept')) return identity.department;
  if (key.includes('year') || key.includes('semester')) return identity.academicYear;
  if (key.includes('email')) return identity.email;
  if (key.includes('name')) return identity.name;
  if (key.includes('cv') || key.includes('portfolio')) return identity.cvUrl;
  return '';
}

export async function consumeProposal(userId) {
  const settings = await billingSettings();
  const row = await getEntitlement(userId);
  if (row.suspended) {
    const err = new Error('This account is paused from gig proposals.');
    err.status = 403;
    throw err;
  }
  const latest = await getEntitlement(userId);
  if (Number(latest.freeUsed || 0) < settings.freeProposals) {
    await upsertDoc('member_entitlements', latest.$id, { freeUsed: Number(latest.freeUsed || 0) + 1, updatedAt: Date.now() });
    return { source: 'free' };
  }
  if (isPro(latest) && Number(latest.proCredits || 0) > 0) {
    await upsertDoc('member_entitlements', latest.$id, { proCredits: Number(latest.proCredits || 0) - 1, updatedAt: Date.now() });
    return { source: 'pro' };
  }
  if (Number(latest.paidCredits || 0) > 0) {
    await upsertDoc('member_entitlements', latest.$id, { paidCredits: Number(latest.paidCredits || 0) - 1, updatedAt: Date.now() });
    return { source: 'paid' };
  }
  const err = new Error('You have used this month’s free proposals. Buy a credit pack or Pro Pass to apply again.');
  err.status = 402;
  throw err;
}

export async function grantOrder(order) {
  const settings = await billingSettings();
  const row = await getEntitlement(order.userId);
  const now = Date.now();
  if (order.kind === 'pro_month' || order.kind === 'pro_semester') {
    const days = order.kind === 'pro_semester' ? 180 : 30;
    const base = Math.max(now, Number(row.proUntil || 0));
    await upsertDoc('member_entitlements', row.$id, {
      proUntil: base + days * 86400000,
      proPlan: order.kind,
      proCredits: Math.max(Number(row.proCredits || 0), settings.proProposalCredits),
      updatedAt: now,
    });
  }
  if (order.kind === 'credits') {
    await upsertDoc('member_entitlements', row.$id, {
      paidCredits: Number(row.paidCredits || 0) + settings.creditPackSize,
      updatedAt: now,
    });
  }
  if (order.kind === 'boost' && order.gigId) {
    const gig = await aw(`/databases/${DB}/collections/gigs/documents/${order.gigId}`).catch(() => null);
    if (gig) {
      await upsertDoc('gigs', gig.$id, { boostedUntil: now + 3 * 86400000, urgency: 'urgent' });
    }
  }
}

export async function matchStudents(gig, limit = 8) {
  const members = await listAll('member_profiles').catch(() => []);
  const entitlements = await listAll('member_entitlements').catch(() => []);
  const byUser = new Map(entitlements.map((row) => [row.userId, row]));
  const need = tags(gig.skills).map((item) => item.toLowerCase());
  return members
    .filter((row) => row.userId !== gig.posterId)
    .map((row) => {
      const trust = publicTrust(byUser.get(row.userId));
      const skills = tags(row.skills).map((item) => item.toLowerCase());
      const hit = need.filter((skill) => skills.includes(skill)).length;
      const score = hit * 20 + (trust.verifiedStudent ? 15 : 0) + (trust.pro ? 8 : 0) + trust.trustScore / 10 + Number(row.profileCompleteness || 0) / 10;
      return { userId: row.userId, email: '', displayName: row.displayName || 'Student', score, trust };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export async function notifyMatches(gig) {
  const matches = await matchStudents(gig, gig.urgency === 'urgent' || Number(gig.boostedUntil || 0) > Date.now() ? 12 : 6);
  const profiles = await listAll('profiles').catch(() => []);
  const emailByUser = new Map(profiles.map((row) => [row.userId, row.email]));
  for (const match of matches) {
    const email = emailByUser.get(match.userId);
    if (!email) continue;
    await notifyOne(email, `New gig match: ${gig.title}`, `/gigs/${gig.$id}`).catch(() => null);
  }
  return matches.length;
}

export async function saveGigImage(dataUrl) {
  if (!dataUrl) return '';
  return saveImage(dataUrl);
}

export { clip, tags };
