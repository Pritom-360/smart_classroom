import { fail, requireAdmin } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { C, createEnrollment, enrollmentFor, listAll } from '../lib/portal-data.js';
import { aw, DB } from '../lib/guard.js';
import { getEntitlement } from '../lib/platform.js';
import { upsertDoc } from '../lib/portal-data.js';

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
      const [profiles, enrollments, plans, members, entitlements] = await Promise.all([
        listAll('profiles'),
        listAll(C.enrollments).catch(() => []),
        listAll('study_plans').catch(() => []),
        listAll('member_profiles').catch(() => []),
        listAll('member_entitlements').catch(() => []),
      ]);
      const planByUser = new Set(plans.map((row) => row.userId));
      const memberByUser = new Map(members.map((row) => [row.userId, row]));
      const trustByUser = new Map(entitlements.map((row) => [row.userId, row]));
      let rows = profiles.map((doc) => {
        const member = memberByUser.get(doc.userId) || {};
        const trust = trustByUser.get(doc.userId) || {};
        return {
          id: doc.$id,
          userId: doc.userId,
          memberId: member.$id || '',
          name: doc.fullName || member.displayName || '',
          email: doc.email || '',
          university: member.university || '',
          role: doc.role || 'student',
          completeness: Number(member.profileCompleteness || 0),
          verified: Boolean(member.verified || trust.verifiedStudent),
          featured: Boolean(member.featured),
          pro: Number(trust.proUntil || 0) > Date.now(),
          credits: Number(trust.paidCredits || 0),
          suspended: Boolean(trust.suspended),
          warningCount: Number(trust.warningCount || 0),
          courses: enrollments.filter((row) => row.userEmail === String(doc.email || '').toLowerCase() && row.status === 'active').map((row) => row.courseCode),
          hasPlan: planByUser.has(doc.userId),
        };
      });
      if (search) {
        rows = rows.filter((row) => `${row.name} ${row.email} ${row.university}`.toLowerCase().includes(search));
      }
      const university = String(req.query?.university || '').trim();
      const verified = String(req.query?.verified || '');
      const pro = String(req.query?.pro || '');
      if (university) rows = rows.filter((row) => row.university === university);
      if (verified === '1') rows = rows.filter((row) => row.verified);
      if (pro === '1') rows = rows.filter((row) => row.pro);
      res.status(200).json({ users: rows.slice(0, 200), total: rows.length });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const courseCode = String(req.body?.courseCode || '').trim().toUpperCase();
    const userId = String(req.body?.userId || '');
    if (['verify', 'unverify', 'grantPro', 'revokePro', 'grantCredits', 'setCredits', 'warn', 'suspend', 'unsuspend', 'feature', 'profile'].includes(req.body?.op)) {
      if (!userId) {
        fail(res, 400, 'Choose a student');
        return;
      }
      if (req.body.op === 'feature' || req.body.op === 'profile') {
        const members = await listAll('member_profiles').catch(() => []);
        const member = members.find((row) => row.userId === userId);
        if (!member) {
          fail(res, 404, 'League profile not found');
          return;
        }
        const patch = {};
        if (req.body.op === 'feature') patch.featured = Boolean(req.body.featured);
        if (req.body.op === 'profile') {
          if (req.body.displayName) patch.displayName = String(req.body.displayName).slice(0, 80);
          if (req.body.university != null) patch.university = String(req.body.university).slice(0, 120);
        }
        await aw(`/databases/${DB}/collections/member_profiles/documents/${member.$id}`, { method: 'PATCH', body: { data: patch } });
        res.status(200).json({ ok: true });
        return;
      }
      const entitlement = await getEntitlement(userId);
      const patch = { updatedAt: Date.now() };
      if (req.body.op === 'verify') patch.verifiedStudent = true;
      if (req.body.op === 'unverify') patch.verifiedStudent = false;
      if (req.body.op === 'grantPro') patch.proUntil = Date.now() + 30 * 86400000;
      if (req.body.op === 'revokePro') patch.proUntil = 0;
      if (req.body.op === 'grantCredits') patch.paidCredits = Number(entitlement.paidCredits || 0) + Math.max(1, Number(req.body.credits || 10));
      if (req.body.op === 'setCredits') patch.paidCredits = Math.max(0, Number(req.body.credits || 0));
      if (req.body.op === 'warn') patch.warningCount = Number(entitlement.warningCount || 0) + 1;
      if (req.body.op === 'suspend') patch.suspended = true;
      if (req.body.op === 'unsuspend') patch.suspended = false;
      await upsertDoc('member_entitlements', entitlement.$id, patch);
      if (req.body.op === 'verify' || req.body.op === 'unverify') {
        const members = await listAll('member_profiles').catch(() => []);
        const member = members.find((row) => row.userId === userId);
        if (member) {
          await aw(`/databases/${DB}/collections/member_profiles/documents/${member.$id}`, {
            method: 'PATCH',
            body: { data: { verified: req.body.op === 'verify' } },
          });
        }
      }
      res.status(200).json({ ok: true });
      return;
    }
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
