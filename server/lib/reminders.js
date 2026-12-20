import { createHmac, timingSafeEqual } from 'crypto';
import { aw, DB } from './guard.js';
import { findOne, listAll } from './league.js';
import { sendGovernedMail, readMailBudget } from './mail-governor.js';
import { renderEmail } from '../../lib/email/template.js';
import { missingFields, profileProgress, PROFILE_COMPLETE } from './profile-progress.js';
import { C } from './portal-data.js';

const SITE = 'https://www.catalyst-smart-classroom.me';
const CADENCE_DAYS = [2, 7, 14, 28];

function secret() {
  const value = process.env.DIGEST_CRON_SECRET || process.env.CRON_SECRET || '';
  if (String(value).length < 16) return '';
  return value;
}

export function mailToken(email) {
  const key = secret();
  if (!key) return '';
  return createHmac('sha256', key).update(String(email).toLowerCase()).digest('hex').slice(0, 32);
}

export function mailTokenOk(email, token) {
  const expected = mailToken(email);
  if (!expected) return false;
  const left = Buffer.from(String(token || ''));
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

function dhakaDate(value = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}

async function reminderFlags() {
  try {
    const doc = await aw(`/databases/${DB}/collections/mentor_settings/documents/default`);
    return {
      profile: Boolean(doc.profileNudgeEnabled),
      workshop: Boolean(doc.workshopReminderEnabled),
      competition: Boolean(doc.competitionReminderEnabled),
      digest: Boolean(doc.digestEnabled),
    };
  } catch {
    return { profile: false, workshop: false, competition: false, digest: false };
  }
}

async function hasReceipt(receiptKey) {
  return Boolean(await findOne('mail_receipts', 'receiptKey', receiptKey).catch(() => null));
}

async function writeReceipt(kind, targetId, email) {
  const receiptKey = `${kind}:${targetId}:${String(email).toLowerCase()}`.slice(0, 180);
  if (await hasReceipt(receiptKey)) return false;
  await aw(`/databases/${DB}/collections/mail_receipts/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: { receiptKey, kind, targetId: String(targetId).slice(0, 64), email: String(email).toLowerCase(), sentAt: Date.now() },
      permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
    },
  });
  return true;
}

function unsubUrl(email, kind) {
  return `${SITE}/api/reminders?email=${encodeURIComponent(email)}&token=${mailToken(email)}&kind=${encodeURIComponent(kind)}`;
}

export function profileEmail(profile, member) {
  const progress = profileProgress(member || {});
  const missing = missingFields(member || {});
  const bodyText = [
    `Hi ${profile.fullName || 'student'},`,
    '',
    `Your SRLeague profile is ${progress.percent}% complete.`,
    missing.length ? `Still missing: ${missing.join(', ')}.` : 'A few details will make your card stronger.',
    '',
    'Completing it unlocks:',
    '- Micro-Gigs, because clients hire profiles with skills and proof of work',
    '- AI teammate matching for hackathons, startups, coding, and content teams',
    '- A shareable student portfolio with CV, projects, and badges',
    '- 1-click registration for competitions, workshops, and squads',
    '',
    'This reminder stops automatically when your profile is complete. You can also turn these emails off.',
  ].join('\n');
  return {
    subject: 'Unlock gigs, teammates, and 1-click entry on SRLeague',
    html: renderEmail({
      title: 'Your profile can open real opportunities',
      subtitle: `${progress.percent}% complete`,
      bodyText: `${bodyText}\n\nTurn off profile reminders: ${unsubUrl(profile.email, 'profile')}`,
      ctaLabel: 'Complete my profile',
      ctaUrl: `${SITE}/app/#/profile/edit`,
      name: profile.fullName || 'student',
    }),
    bodyText,
  };
}

export function workshopEmail(workshop, email) {
  const when = workshop.workshopDate ? new Date(workshop.workshopDate).toLocaleString('en-BD', { timeZone: 'Asia/Dhaka' }) : 'soon';
  const bodyText = [
    `${workshop.title} is coming up.`,
    `When: ${when} Bangladesh time.`,
    workshop.description ? `Topic: ${String(workshop.description).slice(0, 280)}` : '',
    'Open SRLeague to join from your workshop page. The live link stays inside the site.',
    '',
    `Turn off workshop and competition reminders: ${unsubUrl(email, 'event')}`,
  ].filter(Boolean).join('\n');
  return {
    subject: `Workshop reminder: ${workshop.title}`,
    html: renderEmail({
      title: workshop.title,
      subtitle: when,
      bodyText,
      ctaLabel: 'Open workshops',
      ctaUrl: `${SITE}/app/#/workshops`,
    }),
    bodyText,
  };
}

export function competitionEmail(comp, kind, email) {
  const deadline = comp.submissionEnd || comp.deadline || '';
  const when = deadline ? new Date(deadline).toLocaleString('en-BD', { timeZone: 'Asia/Dhaka' }) : 'soon';
  const results = kind === 'results';
  const bodyText = results
    ? [`Results for ${comp.title} are published.`, 'Open your dashboard to download your certificate and share it.', '', `Turn off workshop and competition reminders: ${unsubUrl(email, 'event')}`].join('\n')
    : [`${comp.title} submission closes ${when} Bangladesh time.`, 'If you have not submitted yet, upload your work from the dashboard.', '', `Turn off workshop and competition reminders: ${unsubUrl(email, 'event')}`].join('\n');
  return {
    subject: results ? `Results are ready: ${comp.title}` : `Submission reminder: ${comp.title}`,
    html: renderEmail({
      title: results ? 'Your certificate is ready' : 'Submission deadline is near',
      subtitle: comp.title,
      bodyText,
      ctaLabel: results ? 'Open dashboard' : 'Submit from dashboard',
      ctaUrl: `${SITE}/app/#/dashboard`,
    }),
    bodyText,
  };
}

async function sendTracked({ email, subject, html, tier, kind, targetId, dryRun }) {
  const receiptKey = `${kind}:${targetId}:${String(email).toLowerCase()}`.slice(0, 180);
  if (await hasReceipt(receiptKey)) return { ok: false, duplicate: true };
  if (dryRun) return { ok: true, dryRun: true };
  const result = await sendGovernedMail({ to: email, subject, html, tier });
  if (!result.ok) return result;
  await writeReceipt(kind, targetId, email);
  return { ok: true };
}

export async function runWorkshopReminders({ dryRun = false, force = false } = {}) {
  const flags = await reminderFlags();
  if (!flags.workshop && !force && !dryRun) return { sent: 0, skipped: 0, reason: 'Workshop reminders are off' };
  const now = Date.now();
  const today = dhakaDate(now);
  const workshops = (await listAll(C.workshops).catch(() => [])).filter((doc) => doc.status === 'active');
  const members = await listAll('member_profiles').catch(() => []);
  const optOut = new Set(members.filter((row) => row.eventMailOptOut).map((row) => row.userId));
  const profiles = await listAll('profiles').catch(() => []);
  const userByEmail = new Map(profiles.map((row) => [String(row.email || '').toLowerCase(), row.userId]));
  let sent = 0;
  let skipped = 0;
  let deferred = 0;
  for (const workshop of workshops) {
    const start = Date.parse(workshop.workshopDate);
    if (!start || start <= now) continue;
    const hours = (start - now) / 3600000;
    const morning = dhakaDate(start) === today;
    const dayBefore = hours >= 12 && hours <= 36;
    if (!morning && !dayBefore) continue;
    const kind = morning ? 'workshop-morning' : 'workshop-24h';
    const regs = await listAll(C.regs, [{ method: 'equal', attribute: 'workshopId', values: [workshop.$id] }]).catch(() => []);
    for (const reg of regs) {
      const email = String(reg.email || '').toLowerCase();
      if (!email || optOut.has(userByEmail.get(email))) {
        skipped += 1;
        continue;
      }
      const mail = workshopEmail(workshop, email);
      const result = await sendTracked({ email, subject: mail.subject, html: mail.html, tier: 'EVENT', kind, targetId: workshop.$id, dryRun });
      if (result.duplicate) skipped += 1;
      else if (result.deferred) {
        deferred += 1;
        break;
      } else if (result.ok) sent += 1;
      else skipped += 1;
    }
  }
  return { sent, skipped, deferred };
}

export async function runCompetitionReminders({ dryRun = false, force = false } = {}) {
  const flags = await reminderFlags();
  if (!flags.competition && !force && !dryRun) return { sent: 0, skipped: 0, reason: 'Competition reminders are off' };
  const now = Date.now();
  const competitions = await listAll('competitions').catch(() => []);
  const registrations = await listAll('registrations').catch(() => []);
  const profiles = await listAll('profiles').catch(() => []);
  const members = await listAll('member_profiles').catch(() => []);
  const emailByUser = new Map(profiles.map((row) => [row.userId, String(row.email || '').toLowerCase()]));
  const optOut = new Set(members.filter((row) => row.eventMailOptOut).map((row) => row.userId));
  let sent = 0;
  let skipped = 0;
  let deferred = 0;

  for (const comp of competitions) {
    const deadline = Date.parse(comp.submissionEnd || comp.deadline || '');
    const hours = deadline ? (deadline - now) / 3600000 : null;
    const window = hours != null && hours > 0 && hours <= 84 ? (hours <= 36 ? 'deadline-24h' : 'deadline-3d') : '';
    const regs = registrations.filter((row) => row.competitionId === comp.$id);
    for (const reg of regs) {
      const email = emailByUser.get(reg.userId);
      if (!email || optOut.has(reg.userId)) {
        skipped += 1;
        continue;
      }
      if (window && !reg.submissionUrl && comp.status !== 'completed') {
        const mail = competitionEmail(comp, window, email);
        const result = await sendTracked({ email, subject: mail.subject, html: mail.html, tier: 'EVENT', kind: window, targetId: comp.$id, dryRun });
        if (result.duplicate) skipped += 1;
        else if (result.deferred) {
          deferred += 1;
          break;
        } else if (result.ok) sent += 1;
        else skipped += 1;
      }
      if (comp.status === 'completed' && (reg.certificateIssued || reg.placement || reg.status === 'winner' || reg.status === 'runner_up')) {
        const mail = competitionEmail(comp, 'results', email);
        const result = await sendTracked({ email, subject: mail.subject, html: mail.html, tier: 'EVENT', kind: 'results', targetId: comp.$id, dryRun });
        if (result.duplicate) skipped += 1;
        else if (result.deferred) {
          deferred += 1;
          break;
        } else if (result.ok) sent += 1;
        else skipped += 1;
      }
    }
  }
  return { sent, skipped, deferred };
}

export async function runProfileReminders({ dryRun = false, force = false } = {}) {
  const flags = await reminderFlags();
  if (!flags.profile && !force && !dryRun) return { sent: 0, skipped: 0, reason: 'Profile reminders are off' };
  const profiles = await listAll('profiles').catch(() => []);
  const members = await listAll('member_profiles').catch(() => []);
  const byUser = new Map(members.map((row) => [row.userId, row]));
  const now = Date.now();
  const candidates = [];
  for (const profile of profiles) {
    const member = byUser.get(profile.userId);
    const progress = profileProgress(member || { displayName: profile.fullName });
    const created = Date.parse(profile.$createdAt || 0) || Number(member?.createdAt || 0);
    const ageDays = created ? (now - created) / 86400000 : 99;
    const nudges = Number(member?.nudgeCount || 0);
    const waitDays = CADENCE_DAYS[Math.min(nudges, CADENCE_DAYS.length - 1)];
    const last = Number(member?.lastRetentionMailAt || 0);
    if (!profile.email || progress.complete || progress.percent >= PROFILE_COMPLETE || member?.nudgeOptOut || nudges >= CADENCE_DAYS.length) continue;
    if (ageDays < waitDays) continue;
    if (last && now - last < waitDays * 86400000) continue;
    candidates.push({ profile, member, last });
  }
  candidates.sort((a, b) => a.last - b.last);

  let sent = 0;
  let skipped = 0;
  let deferred = 0;
  for (const row of candidates) {
    const mail = profileEmail(row.profile, row.member);
    if (dryRun) {
      sent += 1;
      continue;
    }
    const result = await sendGovernedMail({ to: row.profile.email, subject: mail.subject, html: mail.html, tier: 'RETENTION' });
    if (!result.ok) {
      if (result.deferred) {
        deferred += candidates.length - sent - skipped;
        break;
      }
      skipped += 1;
      continue;
    }
    sent += 1;
    const data = {
      lastRetentionMailAt: now,
      nudgeCount: Number(row.member?.nudgeCount || 0) + 1,
      updatedAt: now,
    };
    if (row.member?.$id) {
      await aw(`/databases/${DB}/collections/member_profiles/documents/${row.member.$id}`, { method: 'PATCH', body: { data } }).catch(() => null);
    }
  }
  return { sent, skipped, deferred, eligible: candidates.length, remaining: Math.max(0, candidates.length - sent) };
}

export async function reminderQueueStatus() {
  const budget = await readMailBudget();
  const flags = await reminderFlags();
  const profile = await runProfileReminders({ dryRun: true, force: true });
  const workshop = await runWorkshopReminders({ dryRun: true, force: true });
  const competition = await runCompetitionReminders({ dryRun: true, force: true });
  return {
    budget,
    flags,
    pending: {
      profile: profile.eligible || 0,
      workshop: workshop.sent || 0,
      competition: competition.sent || 0,
    },
  };
}

export async function runAllReminders(options = {}) {
  const workshop = await runWorkshopReminders(options);
  const competition = await runCompetitionReminders(options);
  const profile = await runProfileReminders(options);
  return { workshop, competition, profile };
}
