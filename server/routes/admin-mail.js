import { fail, requireAdmin } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { sendGovernedMail, readMailBudget } from '../lib/mail-governor.js';
import { competitionEmail, profileEmail, reminderQueueStatus, workshopEmail } from '../lib/reminders.js';
import { findOne, listAll } from '../lib/league.js';
import { buildDigest } from './daily-digest.js';

async function mentorDoc() {
  try {
    return await aw(`/databases/${DB}/collections/mentor_settings/documents/default`);
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    if (req.method === 'GET') {
      res.status(200).json(await reminderQueueStatus());
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const body = req.body || {};
    if (body.op === 'settings') {
      const existing = await mentorDoc();
      const data = {
        profileNudgeEnabled: Boolean(body.profileNudgeEnabled),
        workshopReminderEnabled: Boolean(body.workshopReminderEnabled),
        competitionReminderEnabled: Boolean(body.competitionReminderEnabled),
        digestEnabled: Boolean(body.digestEnabled),
      };
      if (existing) {
        await aw(`/databases/${DB}/collections/mentor_settings/documents/default`, { method: 'PATCH', body: { data } });
      }
      res.status(200).json({ ok: true, ...data });
      return;
    }

    const profile = await findOne('profiles', 'userId', admin.userId).catch(() => null);
    const member = await findOne('member_profiles', 'userId', admin.userId).catch(() => null);
    let mail = null;
    if (body.kind === 'profile') mail = profileEmail({ ...(profile || {}), email: admin.email, fullName: admin.name }, member || {});
    if (body.kind === 'workshop') {
      const workshop = (await listAll('workshops').catch(() => []))[0] || { title: 'Sample workshop', workshopDate: new Date(Date.now() + 86400000).toISOString(), description: 'A sample SRLeague workshop.' };
      mail = workshopEmail(workshop, admin.email);
    }
    if (body.kind === 'competition') {
      const comp = (await listAll('competitions').catch(() => []))[0] || { title: 'Sample challenge', submissionEnd: new Date(Date.now() + 86400000).toISOString() };
      mail = competitionEmail(comp, body.results ? 'results' : 'deadline-24h', admin.email);
    }
    if (body.kind === 'digest') {
      const digest = await buildDigest({ userId: admin.userId, email: admin.email, name: admin.name });
      mail = { subject: digest.subject, html: digest.html, bodyText: digest.body };
    }
    if (!mail) {
      fail(res, 400, 'Unknown mail type');
      return;
    }
    if (body.op === 'preview') {
      res.status(200).json({ subject: mail.subject, html: mail.html, body: mail.bodyText });
      return;
    }
    if (body.op === 'test') {
      const result = await sendGovernedMail({ to: admin.email, subject: `[Test] ${mail.subject}`, html: mail.html, tier: 'CRITICAL' });
      res.status(result.ok ? 200 : 502).json({ ok: result.ok, reason: result.reason || '' });
      return;
    }
    fail(res, 400, 'Unknown mail action');
  } catch (error) {
    fail(res, 500, 'Mail admin request failed');
  }
}
