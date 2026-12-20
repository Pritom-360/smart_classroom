import { fail, requireUser, rateLimit } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { academicEmail, getEntitlement } from '../lib/platform.js';
import { upsertDoc } from '../lib/portal-data.js';
import { findOne, listAll } from '../lib/league.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const user = await requireUser(req);
  if (!user.ok) {
    fail(res, user.status, user.error);
    return;
  }
  if (!rateLimit(`verify:${user.userId}`, 8, 10 * 60 * 1000)) {
    fail(res, 429, 'Too many requests');
    return;
  }
  try {
    const entitlement = await getEntitlement(user.userId);
    if (req.method === 'GET') {
      const requests = (await listAll('student_verifications').catch(() => [])).filter((row) => row.userId === user.userId);
      res.status(200).json({
        verifiedStudent: Boolean(entitlement.verifiedStudent),
        academicEmail: academicEmail(user.email),
        requests: requests.map((row) => ({ id: row.$id, method: row.method, status: row.status })),
      });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    if (entitlement.verifiedStudent) {
      res.status(200).json({ ok: true, verifiedStudent: true });
      return;
    }
    if (academicEmail(user.email)) {
      await upsertDoc('member_entitlements', entitlement.$id, {
        verifiedStudent: true,
        verifyMethod: 'email',
        updatedAt: Date.now(),
      });
      const member = await findOne('member_profiles', 'userId', user.userId).catch(() => null);
      if (member) await upsertDoc('member_profiles', member.$id, { verified: true });
      res.status(200).json({ ok: true, verifiedStudent: true, method: 'email' });
      return;
    }
    const note = String(req.body?.note || '').trim().slice(0, 400);
    if (note.length < 8) {
      fail(res, 400, 'Add your university name and student ID for review');
      return;
    }
    await upsertDoc('student_verifications', '', {
      userId: user.userId,
      email: user.email,
      method: 'student_id',
      note,
      status: 'pending',
      createdAt: Date.now(),
      reviewedAt: 0,
    });
    res.status(200).json({ ok: true, status: 'pending' });
  } catch (error) {
    fail(res, 500, 'Verification failed');
  }
}
