import { fail, q, requireUser } from './_lib/guard.js';
import { aw, DB } from './_lib/guard.js';
import { guardRequest } from './_lib/shield.js';

const COL = 'learner_goals';
const PROBLEMS = new Set(['admission', 'notes', 'labs', 'exam', 'certificate', 'budget', 'bangla', 'phone']);

function row(doc) {
  if (!doc) return null;
  return {
    track: doc.track || 'university',
    focus: doc.focus || '',
    problems: String(doc.problems || '').split(',').filter((item) => PROBLEMS.has(item)),
    language: doc.language === 'en' ? 'en' : 'bn',
  };
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const user = await requireUser(req);
  if (!user.ok) {
    fail(res, user.status, user.error);
    return;
  }
  try {
    const found = await aw(
      `/databases/${DB}/collections/${COL}/documents?queries[]=${q({ method: 'equal', attribute: 'userEmail', values: [user.email] })}&queries[]=${q({ method: 'limit', values: [1] })}`
    );
    const existing = found.documents?.[0];
    if (req.method === 'GET') {
      res.status(200).json({ goal: row(existing) });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const problems = (Array.isArray(req.body?.problems) ? req.body.problems : []).filter((item) => PROBLEMS.has(item)).slice(0, 8);
    const data = {
      userId: user.userId,
      userEmail: user.email,
      track: req.body?.track === 'admission' ? 'admission' : 'university',
      focus: String(req.body?.focus || '').slice(0, 180),
      problems: problems.join(','),
      language: req.body?.language === 'en' ? 'en' : 'bn',
    };
    if (existing) {
      await aw(`/databases/${DB}/collections/${COL}/documents/${existing.$id}`, { method: 'PATCH', body: { data } });
    } else {
      await aw(`/databases/${DB}/collections/${COL}/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data,
          permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
        },
      });
    }
    res.status(200).json({ ok: true, goal: row(data) });
  } catch (error) {
    console.error('personalize', error.detail || error.message);
    fail(res, 500, 'Could not save your plan');
  }
}
