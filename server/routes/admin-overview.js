import { fail, requireAdmin } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { usageToday, mentorLimits } from '../lib/ai-budget.js';
import { readMailBudget } from '../lib/mail-governor.js';
import { listAll } from '../lib/league.js';
import { profileIndexable, gigIsOpen } from '../lib/seo-pages.js';
import { readSettings } from '../lib/shield.js';

function rangeStart(range) {
  if (range === '7d') return Date.now() - 7 * 86400000;
  if (range === '30d') return Date.now() - 30 * 86400000;
  return 0;
}

function stamp(doc) {
  const raw = doc?.createdAt || doc?.$createdAt;
  const value = typeof raw === 'number' ? raw : Date.parse(raw || 0);
  return Number.isFinite(value) ? value : 0;
}

function inRange(doc, start) {
  return !start || stamp(doc) >= start;
}

function dayKey(value) {
  return new Date(value).toISOString().slice(0, 10);
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  if (req.method !== 'GET') {
    fail(res, 405, 'Method not allowed');
    return;
  }

  const range = ['7d', '30d', 'all'].includes(String(req.query?.range || '')) ? String(req.query.range) : '30d';
  const start = rangeStart(range);

  const [
    profiles,
    members,
    surveys,
    entitlements,
    plans,
    learnOrders,
    billingOrders,
    proposals,
    verifications,
    gigs,
    gigReports,
    contentReports,
    squads,
    posts,
    comments,
    registrations,
    courses,
  ] = await Promise.all([
    listAll('profiles').catch(() => []),
    listAll('member_profiles').catch(() => []),
    listAll('onboarding_surveys').catch(() => []),
    listAll('member_entitlements').catch(() => []),
    listAll('study_plans').catch(() => []),
    listAll('learn_orders').catch(() => []),
    listAll('billing_orders').catch(() => []),
    listAll('contribution_requests').catch(() => []),
    listAll('student_verifications').catch(() => []),
    listAll('gigs').catch(() => []),
    listAll('gig_reports').catch(() => []),
    listAll('content_reports').catch(() => []),
    listAll('squads').catch(() => []),
    listAll('community_posts').catch(() => []),
    listAll('community_comments').catch(() => []),
    listAll('registrations').catch(() => []),
    listAll('learn_courses').catch(() => []),
  ]);

  const rangedProfiles = profiles.filter((row) => inRange(row, start));
  const signupMap = {};
  rangedProfiles.forEach((row) => {
    const key = dayKey(stamp(row) || Date.now());
    signupMap[key] = (signupMap[key] || 0) + 1;
  });
  const signupTrend = Object.entries(signupMap).sort(([a], [b]) => a.localeCompare(b)).map(([day, count]) => ({ day, count }));

  const onboarded = new Set(surveys.filter((row) => row.status === 'completed' || row.status === 'skipped').map((row) => row.userId));
  const complete = members.filter((row) => Number(row.profileCompleteness || 0) >= 80);
  const verified = entitlements.filter((row) => row.verifiedStudent);
  const paying = entitlements.filter((row) => Number(row.proUntil || 0) > Date.now());

  const sources = {};
  surveys.forEach((row) => {
    const key = row.source || 'Unknown';
    sources[key] = (sources[key] || 0) + 1;
  });

  const approvedLearn = learnOrders.filter((row) => row.status === 'APPROVED' || row.status === 'approved');
  const approvedBilling = billingOrders.filter((row) => row.status === 'APPROVED');
  const pendingLearn = learnOrders.filter((row) => row.status === 'PENDING' || row.status === 'pending');
  const pendingBilling = billingOrders.filter((row) => row.status === 'PENDING');
  const revenueLearn = approvedLearn.reduce((sum, row) => sum + Number(row.totalPaid || 0), 0);
  const revenueByKind = { learn: revenueLearn, pro: 0, credits: 0, boost: 0 };
  approvedBilling.forEach((row) => {
    if (row.kind === 'credits') revenueByKind.credits += Number(row.amount || 0);
    else if (row.kind === 'boost') revenueByKind.boost += Number(row.amount || 0);
    else revenueByKind.pro += Number(row.amount || 0);
  });
  const pendingRevenue = pendingLearn.reduce((sum, row) => sum + Number(row.totalPaid || 0), 0)
    + pendingBilling.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  const trxCount = {};
  [...learnOrders, ...billingOrders].forEach((row) => {
    const id = String(row.transactionId || '').toUpperCase();
    if (!id || id.startsWith('FREE-')) return;
    trxCount[id] = (trxCount[id] || 0) + 1;
  });

  const aiGlobal = await usageToday('global');
  const limits = await mentorLimits();
  const mailBudget = await readMailBudget();
  const security = await readSettings();

  res.status(200).json({
    range,
    users: profiles.length,
    newUsers: rangedProfiles.length,
    signupTrend,
    funnel: {
      registered: profiles.length,
      onboarded: onboarded.size,
      completeProfile: complete.length,
      verified: verified.length,
      paying: paying.length,
    },
    acquisition: Object.entries(sources).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
    revenue: {
      total: revenueLearn + revenueByKind.pro + revenueByKind.credits + revenueByKind.boost,
      pending: pendingRevenue,
      bySource: revenueByKind,
      approvedOrders: approvedLearn.length + approvedBilling.length,
      pendingOrders: pendingLearn.length + pendingBilling.length,
    },
    activity: {
      plans: plans.length,
      openGigs: gigs.filter((row) => row.status === 'open').length,
      completedGigs: gigs.filter((row) => row.status === 'completed').length,
      squads: squads.length,
      posts: posts.filter((row) => row.status === 'published').length,
      comments: comments.length,
      enrollments: registrations.length,
      learnCourses: courses.length,
    },
    queue: {
      pendingLearn: pendingLearn.length,
      pendingBilling: pendingBilling.length,
      pendingVerify: verifications.filter((row) => row.status === 'pending').length,
      pendingProposals: proposals.filter((row) => row.status === 'pending').length,
      openReports: gigReports.filter((row) => row.status === 'open').length + contentReports.filter((row) => row.status === 'open').length,
      duplicateTrx: Object.values(trxCount).filter((count) => count > 1).length,
    },
    health: {
      mail: mailBudget,
      ai: { calls: aiGlobal.calls, tokens: aiGlobal.tokens, budget: limits.globalDailyAiBudget },
      seo: {
        profilesIndexed: members.filter(profileIndexable).length,
        profilesExcluded: members.filter((row) => !profileIndexable(row)).length,
        gigsIndexed: gigs.filter(gigIsOpen).length,
        gigsExcluded: gigs.filter((row) => !gigIsOpen(row)).length,
      },
      security: {
        lockdown: Boolean(security.isLockdownEnabled),
        shield: security.isDataShieldEnabled !== false,
        blocked: (security.blockedIps || []).length,
      },
    },
    plans: plans.length,
    courses: courses.length,
    enrollments: registrations.length,
    pendingOrders: pendingLearn.length,
    pendingProposals: proposals.filter((row) => row.status === 'pending').length,
    pendingBilling: pendingBilling.length,
    revenueApproved: revenueLearn + revenueByKind.pro + revenueByKind.credits + revenueByKind.boost,
    aiCallsToday: aiGlobal.calls,
    emailsSentToday: mailBudget.totalSent || 0,
    mailBudget,
  });
}
