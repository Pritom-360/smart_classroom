import { fail, requireAdmin } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { listAll } from '../lib/league.js';
import { readMailBudget } from '../lib/mail-governor.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    if (req.method === 'GET') {
      const view = String(req.query?.view || 'surveys');
      if (view === 'budget') {
        res.status(200).json(await readMailBudget());
        return;
      }
      if (view === 'surveys') {
        const rows = await listAll('onboarding_surveys').catch(() => []);
        res.status(200).json({ surveys: rows });
        return;
      }
      const [posts, comments, squads, reports, profiles] = await Promise.all([
        listAll('community_posts').catch(() => []),
        listAll('community_comments').catch(() => []),
        listAll('squads').catch(() => []),
        listAll('content_reports').catch(() => []),
        listAll('member_profiles').catch(() => []),
      ]);
      res.status(200).json({ posts, comments, squads, reports, profiles });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const body = req.body || {};
    if (body.op === 'post.delete') {
      await aw(`/databases/${DB}/collections/community_posts/documents/${body.id}`, { method: 'PATCH', body: { data: { status: 'removed' } } });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'comment.delete') {
      await aw(`/databases/${DB}/collections/community_comments/documents/${body.id}`, { method: 'PATCH', body: { data: { status: 'removed' } } });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'squad.delete') {
      await aw(`/databases/${DB}/collections/squads/documents/${body.id}`, { method: 'DELETE' });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'profile.feature') {
      const doc = await aw(`/databases/${DB}/collections/member_profiles/documents/${body.id}`);
      await aw(`/databases/${DB}/collections/member_profiles/documents/${doc.$id}`, {
        method: 'PATCH',
        body: { data: { featured: Boolean(body.featured), verified: Boolean(body.verified) } },
      });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'report.close') {
      await aw(`/databases/${DB}/collections/content_reports/documents/${body.id}`, { method: 'PATCH', body: { data: { status: 'closed' } } });
      res.status(200).json({ ok: true });
      return;
    }
    fail(res, 400, 'Unknown action');
  } catch (error) {
    console.error('admin-league', error.detail || error.message);
    fail(res, 500, 'Admin league request failed');
  }
}
