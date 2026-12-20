import { fail, requireAdmin } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { clip, listAll } from '../lib/league.js';
import { safeHttpUrl } from '../lib/safe.js';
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
      const [posts, comments, squads, reports, profiles, members] = await Promise.all([
        listAll('community_posts').catch(() => []),
        listAll('community_comments').catch(() => []),
        listAll('squads').catch(() => []),
        listAll('content_reports').catch(() => []),
        listAll('member_profiles').catch(() => []),
        listAll('squad_members').catch(() => []),
      ]);
      res.status(200).json({ posts, comments, squads, reports, profiles, members });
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
    if (body.op === 'squad.create') {
      const name = clip(body.name, 80);
      if (!name) {
        fail(res, 400, 'Squad name is required');
        return;
      }
      const created = await aw(`/databases/${DB}/collections/squads/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            name,
            description: clip(body.description, 600),
            category: clip(body.category, 40),
            interests: '',
            university: clip(body.university, 120),
            inviteUrl: safeHttpUrl(body.inviteUrl, 500),
            visibility: body.visibility === 'request' ? 'request' : 'open',
            ownerId: admin.userId,
            memberCount: 0,
            official: false,
            createdAt: Date.now(),
          },
        },
      });
      res.status(200).json({ ok: true, id: created.$id });
      return;
    }
    if (body.op === 'squad.save') {
      const name = clip(body.name, 80);
      if (!body.id || !name) {
        fail(res, 400, 'Squad name is required');
        return;
      }
      await aw(`/databases/${DB}/collections/squads/documents/${body.id}`, {
        method: 'PATCH',
        body: {
          data: {
            name,
            description: clip(body.description, 600),
            category: clip(body.category, 40),
            university: clip(body.university, 120),
            inviteUrl: safeHttpUrl(body.inviteUrl, 500),
            visibility: body.visibility === 'request' ? 'request' : 'open',
          },
        },
      });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'squad.member.remove') {
      await aw(`/databases/${DB}/collections/squad_members/documents/${body.id}`, { method: 'DELETE' });
      if (body.squadId) {
        const members = (await listAll('squad_members').catch(() => [])).filter((row) => row.squadId === body.squadId && row.status === 'active');
        await aw(`/databases/${DB}/collections/squads/documents/${body.squadId}`, { method: 'PATCH', body: { data: { memberCount: members.length } } }).catch(() => {});
      }
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'squad.delete') {
      const members = (await listAll('squad_members').catch(() => [])).filter((row) => row.squadId === body.id);
      for (const member of members) {
        await aw(`/databases/${DB}/collections/squad_members/documents/${member.$id}`, { method: 'DELETE' }).catch(() => {});
      }
      await aw(`/databases/${DB}/collections/squads/documents/${body.id}`, { method: 'DELETE' });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'profile.save') {
      const patch = {};
      if (body.displayName) patch.displayName = clip(body.displayName, 80);
      if (body.university != null) patch.university = clip(body.university, 120);
      if (body.headline != null) patch.headline = clip(body.headline, 140);
      if (!body.id || !Object.keys(patch).length) {
        fail(res, 400, 'Choose a profile to edit');
        return;
      }
      await aw(`/databases/${DB}/collections/member_profiles/documents/${body.id}`, { method: 'PATCH', body: { data: patch } });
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
      const status = body.status === 'dismissed' ? 'dismissed' : 'closed';
      await aw(`/databases/${DB}/collections/content_reports/documents/${body.id}`, { method: 'PATCH', body: { data: { status } } });
      res.status(200).json({ ok: true });
      return;
    }
    fail(res, 400, 'Unknown action');
  } catch (error) {
    console.error('admin-league', error.detail || error.message);
    fail(res, 500, 'Admin league request failed');
  }
}
