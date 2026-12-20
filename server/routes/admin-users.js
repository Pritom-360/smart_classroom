import { fail, requireAdmin } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { C, createEnrollment, enrollmentFor, listAll } from '../lib/portal-data.js';
import { aw, DB } from '../lib/guard.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    if (req.method === 'GET') {
      const search = String(req.query?.q || '').trim().toLowerCase();
      const [profiles, enrollments, plans] = await Promise.all([
        listAll('profiles'),
        listAll(C.enrollments).catch(() => []),
        listAll('study_plans').catch(() => []),
      ]);
      const planByUser = new Set(plans.map((row) => row.userId));
      let rows = profiles.map((doc) => ({
        id: doc.$id,
        userId: doc.userId,
        name: doc.fullName || '',
        email: doc.email || '',
        courses: enrollments.filter((row) => row.userEmail === String(doc.email || '').toLowerCase() && row.status === 'active').map((row) => row.courseCode),
        hasPlan: planByUser.has(doc.userId),
      }));
      if (search) {
        rows = rows.filter((row) => `${row.name} ${row.email}`.toLowerCase().includes(search));
      }
      res.status(200).json({ users: rows.slice(0, 200), total: rows.length });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const courseCode = String(req.body?.courseCode || '').trim().toUpperCase();
    if (!email || !courseCode) {
      fail(res, 400, 'Email and course code are required');
      return;
    }
    if (req.body?.op === 'revoke') {
      const row = await enrollmentFor(email, courseCode);
      if (row) {
        await aw(`/databases/${DB}/collections/${C.enrollments}/documents/${row.$id}`, {
          method: 'PATCH',
          body: { data: { status: 'revoked' } },
        });
      }
      res.status(200).json({ ok: true });
      return;
    }
    await createEnrollment({ userId: email, email }, courseCode);
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('admin-users', error.detail || error.message);
    fail(res, 500, 'Could not load users');
  }
}
