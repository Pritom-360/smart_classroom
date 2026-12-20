import { cronAuthorized, fail } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { findOne } from '../lib/league.js';
import { mailTokenOk, runAllReminders } from '../lib/reminders.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const email = String(req.query?.email || '').trim().toLowerCase();
  const token = String(req.query?.token || '');
  const kind = String(req.query?.kind || 'profile');
  if (req.method === 'GET' && email && token) {
    if (!mailTokenOk(email, token)) {
      fail(res, 403, 'Invalid link');
      return;
    }
    const profile = await findOne('profiles', 'email', email).catch(() => null);
    const member = profile ? await findOne('member_profiles', 'userId', profile.userId).catch(() => null) : null;
    if (member) {
      const data = kind === 'event' ? { eventMailOptOut: true, updatedAt: Date.now() } : { nudgeOptOut: true, updatedAt: Date.now() };
      await aw(`/databases/${DB}/collections/member_profiles/documents/${member.$id}`, { method: 'PATCH', body: { data } });
    }
    res.status(200).json({ ok: true, unsubscribed: kind === 'event' ? 'event' : 'profile' });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  if (!cronAuthorized(req)) {
    fail(res, 401, 'Unauthorized');
    return;
  }
  const dryRun = String(req.query?.dry || '') === '1';
  res.status(200).json({ ok: true, dryRun, ...(await runAllReminders({ dryRun })) });
}
