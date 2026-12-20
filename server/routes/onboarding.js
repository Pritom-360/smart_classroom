import { fail, requireUser } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { clip, findOne, tags } from '../lib/league.js';
import { ensureMemberProfile } from '../lib/member-profile.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const user = await requireUser(req);
  if (!user.ok) {
    fail(res, user.status, user.error);
    return;
  }
  try {
    const existing = await findOne('onboarding_surveys', 'userId', user.userId).catch(() => null);
    if (req.method === 'GET') {
      res.status(200).json({ done: Boolean(existing), status: existing?.status || '' });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const status = req.body?.skip ? 'skipped' : 'completed';
    const data = {
      userId: user.userId,
      userEmail: user.email,
      source: clip(req.body?.source, 40),
      sourceOther: clip(req.body?.sourceOther, 160),
      goals: tags(req.body?.goals).slice(0, 2).join(', '),
      university: clip(req.body?.university, 120),
      academicYear: clip(req.body?.academicYear, 40),
      improveNote: clip(req.body?.improveNote, 240),
      status,
      createdAt: existing?.createdAt || Date.now(),
    };
    if (existing) {
      await aw(`/databases/${DB}/collections/onboarding_surveys/documents/${existing.$id}`, { method: 'PATCH', body: { data } });
    } else {
      await aw(`/databases/${DB}/collections/onboarding_surveys/documents`, {
        method: 'POST',
        body: { documentId: 'unique()', data },
      });
    }
    const member = await ensureMemberProfile(user.userId, { name: user.name });
    if (member && (data.university || data.academicYear)) {
      await aw(`/databases/${DB}/collections/member_profiles/documents/${member.$id}`, {
        method: 'PATCH',
        body: {
          data: {
            university: member.university || data.university,
            academicYear: member.academicYear || data.academicYear,
            updatedAt: Date.now(),
          },
        },
      }).catch(() => null);
    }
    res.status(200).json({ ok: true, status });
  } catch (error) {
    console.error('onboarding', error.detail || error.message);
    fail(res, 500, 'Could not save onboarding');
  }
}
