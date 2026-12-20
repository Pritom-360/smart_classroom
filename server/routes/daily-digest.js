import { createHmac, timingSafeEqual } from 'crypto';
import { cronAuthorized, fail, requireAdmin, requireUser } from '../lib/guard.js';
import { aw, DB, q } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { renderEmail, formatEmail, isValidEmail } from '../../lib/email/template.js';
import { courseProgress, lessonsFor, listAll, progressFor, C } from '../lib/portal-data.js';
import { mentorLimits } from '../lib/ai-budget.js';
import { sendGovernedMail } from '../lib/mail-governor.js';
import { renderEmail as renderNudgeEmail } from '../../lib/email/template.js';
import { siteContext } from '../lib/site-context.js';

const SITE = 'https://www.catalyst-smart-classroom.me';

function secret() {
  return process.env.DIGEST_CRON_SECRET || process.env.CRON_SECRET || '';
}

function sign(email) {
  const key = secret();
  if (String(key).length < 16) return '';
  return createHmac('sha256', key).update(String(email).toLowerCase()).digest('hex').slice(0, 32);
}

function tokenOk(email, token) {
  const expected = sign(email);
  if (!expected) return false;
  const left = Buffer.from(String(token || ''));
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function weekday() {
  return new Date().getUTCDay();
}

function cadenceDue(cadence) {
  const day = weekday();
  if (cadence === 'off') return false;
  if (cadence === 'weekly') return day === 5;
  if (cadence === 'thrice') return day === 0 || day === 2 || day === 4;
  return true;
}

async function findPref(email) {
  try {
    const page = await aw(
      `/databases/${DB}/collections/digest_prefs/documents?queries[]=${q({ method: 'equal', attribute: 'email', values: [email] })}&queries[]=${q({ method: 'limit', values: [1] })}`
    );
    return page.documents?.[0] || null;
  } catch {
    return null;
  }
}

async function savePref(existing, data) {
  if (existing?.$id) {
    const patch = { ...data };
    try {
      return await aw(`/databases/${DB}/collections/digest_prefs/documents/${existing.$id}`, { method: 'PATCH', body: { data: patch } });
    } catch {
      return aw(`/databases/${DB}/collections/digest_prefs/documents/${existing.$id}`, {
        method: 'PATCH',
        body: { data: { weeklyDigest: data.cadence !== 'off' } },
      });
    }
  }
  try {
    return await aw(`/databases/${DB}/collections/digest_prefs/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data,
        permissions: ['read("label:admin")', 'update("label:admin")'],
      },
    });
  } catch {
    return aw(`/databases/${DB}/collections/digest_prefs/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: { userId: data.userId, email: data.email, weeklyDigest: data.cadence !== 'off' },
        permissions: ['read("label:admin")', 'update("label:admin")'],
      },
    });
  }
}

export async function buildDigest(user) {
  const catalog = await siteContext();
  let plan = null;
  let tasks = [];
  let streak = 0;
  let language = 'en';
  try {
    const page = await aw(
      `/databases/${DB}/collections/study_plans/documents?queries[]=${q({ method: 'equal', attribute: 'userId', values: [user.userId] })}&queries[]=${q({ method: 'limit', values: [1] })}`
    );
    const doc = page.documents?.[0];
    if (doc) {
      plan = JSON.parse(doc.planJson || 'null');
      tasks = JSON.parse(doc.tasksJson || '[]');
      streak = Number(doc.streak || 0);
      const intake = JSON.parse(doc.intakeJson || '{}');
      language = intake.tone === 'bn' ? 'bn' : 'en';
    }
  } catch {
    /* plan collection optional */
  }

  let learnLine = 'No Learn course in progress.';
  try {
    const enrollments = (await listAll(C.enrollments, [{ method: 'equal', attribute: 'userEmail', values: [user.email] }]))
      .filter((row) => row.status === 'active');
    if (enrollments[0]) {
      const lessons = await lessonsFor(enrollments[0].courseCode);
      const done = await progressFor(user.email, enrollments[0].courseCode);
      const progress = courseProgress(lessons, done);
      const next = progress.lessons.find((lesson) => !progress.completedNumbers.includes(Number(lesson.lessonNumber)));
      learnLine = `${enrollments[0].courseCode} — ${progress.percent}% done${next ? `, continue lesson ${progress.lessons.indexOf(next) + 1}` : ''}`;
    }
  } catch {
    /* optional */
  }

  const open = (Array.isArray(tasks) ? tasks : []).filter((task) => !task.done).slice(0, 3);
  const doneCount = (Array.isArray(tasks) ? tasks : []).filter((task) => task.done).length;
  const total = Array.isArray(tasks) ? tasks.length : 0;
  const weekly = total ? Math.round((doneCount / total) * 100) : 0;
  const greeting = language === 'bn' ? `Shuvo sokal, ${user.name || 'student'}` : `Good morning, ${user.name || 'student'}`;
  const taskLines = open.length
    ? open.map((task, index) => `${index + 1}. ${task.title}${task.href ? ` — ${SITE}${task.href}` : ''}`).join('\n')
    : 'No open tasks. Open My Plan and add today’s block.';
  const pick = catalog.courses[0] ? `Today’s pick: ${catalog.courses[0]} notes — ${SITE}/course.html?id=${catalog.courses[0]}` : `Today’s pick: browser labs — ${SITE}/simulators.html`;
  const body = [
    greeting,
    '',
    `Study streak: ${streak} day${streak === 1 ? '' : 's'}`,
    `Weekly tasks: ${weekly}%`,
    learnLine,
    '',
    'Today’s top tasks',
    taskLines,
    '',
    plan?.exam || '',
    pick,
    '',
    `Manage digest: ${SITE}/app/#/welcome?tab=settings`,
  ].filter((line) => line !== '').join('\n');

  return {
    subject: language === 'bn' ? 'আজকের পড়ার প্ল্যান' : 'Your study plan for today',
    html: renderEmail({
      title: 'Today on SRLeague',
      subtitle: 'A short plan, built from your own progress.',
      bodyText: body,
      ctaLabel: 'Open My Study Plan',
      ctaUrl: `${SITE}/app/#/welcome`,
      name: user.name || 'student',
    }),
    body,
  };
}

async function sendOne(to, subject, html) {
  const result = await sendGovernedMail({ to, subject, html, tier: 'RETENTION' });
  return result.ok;
}

async function logMail(to, subject, status) {
  try {
    await aw(`/databases/${DB}/collections/mail_logs/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: { toEmail: to, subject: String(subject).slice(0, 255), status, kind: 'daily-digest', error: '' },
        permissions: ['read("label:admin")', 'update("label:admin")'],
      },
    });
  } catch {
    /* optional */
  }
}

async function runProfileNudges() {
  const limits = await mentorLimits();
  let enabled = false;
  try {
    const doc = await aw(`/databases/${DB}/collections/mentor_settings/documents/default`);
    enabled = Boolean(doc.profileNudgeEnabled);
  } catch {
    enabled = false;
  }
  if (!enabled) return { sent: 0, skipped: 0, reason: 'Profile nudges are off' };

  const profiles = await listAll('profiles').catch(() => []);
  const members = await listAll('member_profiles').catch(() => []);
  const byUser = new Map(members.map((row) => [row.userId, row]));
  const now = Date.now();
  const candidates = [];
  for (const profile of profiles) {
    const member = byUser.get(profile.userId);
    const completeness = Number(member?.profileCompleteness || 0);
    const created = Date.parse(profile.$createdAt || 0) || Number(member?.createdAt || 0);
    const ageDays = created ? (now - created) / 86400000 : 0;
    const nudges = Number(member?.nudgeCount || 0);
    const last = Number(member?.lastRetentionMailAt || 0);
    if (!profile.email || completeness >= 65 || ageDays < 2 || member?.nudgeOptOut || nudges >= 3) continue;
    if (last && now - last < 5 * 86400000) continue;
    candidates.push({ profile, member, last });
  }
  candidates.sort((a, b) => a.last - b.last);

  let sent = 0;
  let skipped = 0;
  for (const row of candidates) {
    const missing = [];
    if (!row.member?.skills) missing.push('skills');
    if (!row.member?.university) missing.push('university');
    if (!row.member?.projects || row.member.projects === '[]') missing.push('projects');
    const html = renderNudgeEmail({
      title: 'Finish your League profile',
      subtitle: 'Peers can find you faster when these are filled in.',
      bodyText: `Hi ${row.profile.fullName || 'student'},\n\nYour League profile is ${Number(row.member?.profileCompleteness || 0)}% complete. Add ${missing.join(', ') || 'a few details'} so classmates can match with you.\n\nYou can turn these reminders off from your profile.`,
      ctaLabel: 'Complete my profile',
      ctaUrl: `${SITE}/app/#/profile/edit`,
      name: row.profile.fullName || 'student',
    });
    const result = await sendGovernedMail({
      to: row.profile.email,
      subject: 'Finish your SRLeague profile',
      html,
      tier: 'RETENTION',
    });
    if (!result.ok) {
      skipped += 1;
      if (result.deferred) break;
      continue;
    }
    sent += 1;
    const data = {
      userId: row.profile.userId,
      displayName: row.member?.displayName || row.profile.fullName || '',
      lastRetentionMailAt: now,
      nudgeCount: Number(row.member?.nudgeCount || 0) + 1,
      updatedAt: now,
    };
    try {
      if (row.member?.$id) {
        await aw(`/databases/${DB}/collections/member_profiles/documents/${row.member.$id}`, { method: 'PATCH', body: { data } });
      } else {
        await aw(`/databases/${DB}/collections/member_profiles/documents`, {
          method: 'POST',
          body: { documentId: row.profile.userId, data: { ...data, profileCompleteness: 0, createdAt: now, privacy: JSON.stringify({ isPublicInLeague: true, showEmail: false, showAge: false }) } },
        });
      }
    } catch {
      /* profile write is best effort */
    }
  }
  return { sent, skipped, eligible: candidates.length, digestCapIgnored: limits.digestDailyCap };
}

async function runDigest({ previewOnly = false, onlyEmail = '' } = {}) {
  const limits = await mentorLimits();
  const cap = limits.digestDailyCap;
  const prefs = await listAll('digest_prefs').catch(() => []);
  const plans = await listAll('study_plans').catch(() => []);
  const planUsers = new Set(plans.map((row) => row.userId));
  const today = todayKey();
  const ranked = prefs
    .filter((row) => isValidEmail(row.email))
    .sort((a, b) => Number(planUsers.has(b.userId)) - Number(planUsers.has(a.userId)));

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  const preview = [];

  for (const pref of ranked) {
    if (onlyEmail && formatEmail(pref.email) !== formatEmail(onlyEmail)) continue;
    const cadence = pref.cadence || (pref.weeklyDigest ? 'weekly' : 'daily');
    const last = pref.lastDigestSentAt ? new Date(Number(pref.lastDigestSentAt)).toISOString().slice(0, 10) : '';
    if (!onlyEmail && (!cadenceDue(cadence) || last === today)) {
      skipped += 1;
      continue;
    }
    if (!previewOnly && sent >= cap) {
      skipped += 1;
      continue;
    }
    const digest = await buildDigest({ userId: pref.userId, email: pref.email, name: '' });
    if (previewOnly) {
      preview.push({ email: pref.email, subject: digest.subject, body: digest.body });
      if (preview.length >= 1) break;
      continue;
    }
    const ok = await sendOne(pref.email, digest.subject, digest.html);
    await logMail(pref.email, digest.subject, ok ? 'sent' : 'failed');
    if (ok) {
      sent += 1;
      await savePref(pref, {
        userId: pref.userId,
        email: pref.email,
        weeklyDigest: cadence !== 'off',
        cadence,
        lastDigestSentAt: Date.now(),
        language: pref.language || 'en',
        unsubToken: pref.unsubToken || sign(pref.email),
      });
    } else {
      failed += 1;
    }
  }

  return { sent, skipped, failed, remainingQuota: Math.max(0, cap - sent), cap, preview };
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;

  const url = new URL(req.url || '/', SITE);
  const unsubEmail = formatEmail(req.query?.email || url.searchParams.get('email') || '');
  const unsubToken = String(req.query?.token || url.searchParams.get('token') || '');
  if (req.method === 'GET' && unsubEmail && unsubToken) {
    if (!tokenOk(unsubEmail, unsubToken)) {
      fail(res, 403, 'Invalid link');
      return;
    }
    const pref = await findPref(unsubEmail);
    if (pref) await savePref(pref, { userId: pref.userId, email: pref.email, weeklyDigest: false, cadence: 'off', lastDigestSentAt: pref.lastDigestSentAt || 0 });
    res.status(200).json({ ok: true, cadence: 'off' });
    return;
  }

  if (req.method === 'GET' && cronAuthorized(req)) {
    const limits = await mentorLimits();
    const { runAllReminders } = await import('../lib/reminders.js');
    const reminders = await runAllReminders();
    const digest = limits.digestEnabled ? await runDigest() : { sent: 0, skipped: 0, failed: 0, remainingQuota: 0, reason: 'Digest is off' };
    res.status(200).json({ ok: true, reminders, digest, nudges: reminders.profile });
    return;
  }

  const user = await requireUser(req);
  if (user.ok && req.method === 'GET') {
    const pref = await findPref(user.email);
    res.status(200).json({
      cadence: pref?.cadence || (pref?.weeklyDigest ? 'weekly' : 'daily'),
      language: pref?.language || 'en',
    });
    return;
  }
  if (user.ok && req.method === 'POST' && req.body?.op === 'prefs') {
    const cadence = ['daily', 'thrice', 'weekly', 'off'].includes(req.body.cadence) ? req.body.cadence : 'daily';
    const pref = await findPref(user.email);
    await savePref(pref, {
      userId: user.userId,
      email: user.email,
      weeklyDigest: cadence !== 'off',
      cadence,
      language: req.body.language === 'bn' ? 'bn' : 'en',
      lastDigestSentAt: pref?.lastDigestSentAt || 0,
      unsubToken: sign(user.email),
    });
    res.status(200).json({ ok: true, cadence });
    return;
  }

  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status || 401, admin.error || 'Unauthorized');
    return;
  }
  if (req.method === 'POST' && req.body?.op === 'preview') {
    const digest = await buildDigest({ userId: admin.userId, email: admin.email, name: admin.name });
    res.status(200).json({ subject: digest.subject, html: digest.html, body: digest.body });
    return;
  }
  if (req.method === 'POST' && req.body?.op === 'test') {
    const digest = await buildDigest({ userId: admin.userId, email: admin.email, name: admin.name });
    const ok = await sendOne(admin.email, `[Test] ${digest.subject}`, digest.html);
    res.status(ok ? 200 : 502).json({ ok, to: admin.email });
    return;
  }
  if (req.method === 'POST' && req.body?.op === 'run') {
    const result = await runDigest();
    res.status(200).json({ ok: true, sent: result.sent, skipped: result.skipped, failed: result.failed, remainingQuota: result.remainingQuota });
    return;
  }
  fail(res, 400, 'Unknown digest action');
}
