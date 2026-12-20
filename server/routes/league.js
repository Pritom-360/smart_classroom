import { fail, requireUser, rateLimit } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { clip, completeness, findOne, listAll, notify, parseJson, publicMember, scoreMatch, tags } from '../lib/league.js';
import { ensureLeagueDirectory, ensureMemberProfile, syncAccountName } from '../lib/member-profile.js';
import { safeHttpUrl, sanitizeSocials } from '../lib/safe.js';
import { slugify } from '../lib/seo-pages.js';

async function squadMap() {
  const [squads, members] = await Promise.all([
    listAll('squads').catch(() => []),
    listAll('squad_members').catch(() => []),
  ]);
  const byUser = new Map();
  for (const member of members.filter((row) => row.status === 'active')) {
    const squad = squads.find((item) => item.$id === member.squadId);
    if (!squad) continue;
    const list = byUser.get(member.userId) || [];
    list.push({ id: squad.$id, name: squad.name });
    byUser.set(member.userId, list);
  }
  return { squads, members, byUser };
}

async function emailFor(userId) {
  try {
    const profile = await findOne('profiles', 'userId', userId);
    return profile?.email || '';
  } catch {
    return '';
  }
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  try {
    const view = String(req.query?.view || req.body?.view || '');
    if (req.method === 'GET') {
      if (view === 'people' || !view) {
        const members = await ensureLeagueDirectory();
        const accounts = await listAll('profiles').catch(() => []);
        const accountByUser = new Map(accounts.map((row) => [row.userId, row]));
        const entitlements = await listAll('member_entitlements').catch(() => []);
        const trustByUser = new Map(entitlements.map((row) => [row.userId, row]));
        const { byUser } = await squadMap();
        const people = members.map((doc) => {
          const person = publicMember(doc, byUser.get(doc.userId) || [], accountByUser.get(doc.userId));
          if (!person) return null;
          const trust = trustByUser.get(doc.userId);
          return {
            ...person,
            verified: Boolean(person.verified || trust?.verifiedStudent),
            pro: Number(trust?.proUntil || 0) > Date.now(),
            gigsCompleted: Number(trust?.gigsCompleted || 0),
            ratingAvg: Number(trust?.ratingCount || 0) ? Math.round((Number(trust.ratingSum || 0) / Number(trust.ratingCount)) * 10) / 10 : 0,
          };
        }).filter(Boolean).sort((a, b) => Number(b.pro) - Number(a.pro) || Number(b.verified) - Number(a.verified) || b.profileCompleteness - a.profileCompleteness);
        res.status(200).json({ people });
        return;
      }
      if (view === 'profile') {
        const userId = String(req.query?.userId || '');
        const doc = await ensureMemberProfile(userId);
        const account = await findOne('profiles', 'userId', userId).catch(() => null);
        const { byUser } = await squadMap();
        const person = publicMember(doc, byUser.get(userId) || [], account);
        if (!person) {
          fail(res, 404, 'Profile is not public');
          return;
        }
        const trust = await findOne('member_entitlements', 'userId', userId).catch(() => null);
        const [registrations, competitions, gigs, reviews, posts] = await Promise.all([
          listAll('registrations').catch(() => []),
          listAll('competitions').catch(() => []),
          listAll('gigs').catch(() => []),
          listAll('gig_reviews').catch(() => []),
          listAll('community_posts').catch(() => []),
        ]);
        const badges = registrations
          .filter((row) => row.userId === userId && (row.placement || row.status === 'winner' || row.status === 'runner_up' || row.certificateIssued))
          .map((row) => ({
            competition: competitions.find((item) => item.$id === row.competitionId)?.title || 'Competition',
            placement: row.placement || null,
            status: row.status,
          }));
        const gigHistory = gigs
          .filter((row) => row.hiredUserId === userId && row.status === 'completed')
          .map((row) => ({ id: row.$id, title: row.title, category: row.category }));
        const gigReviews = reviews
          .filter((row) => row.toUserId === userId)
          .map((row) => ({ stars: row.stars, body: row.body }));
        const recentPosts = posts
          .filter((row) => row.userId === userId && row.status === 'published')
          .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
          .slice(0, 4)
          .map((row) => ({ id: row.$id, title: row.title, body: row.body, flair: row.flair }));
        res.status(200).json({
          person: {
            ...person,
            verified: Boolean(person.verified || trust?.verifiedStudent),
            pro: Number(trust?.proUntil || 0) > Date.now(),
            gigsCompleted: Number(trust?.gigsCompleted || 0),
            ratingAvg: Number(trust?.ratingCount || 0) ? Math.round((Number(trust.ratingSum || 0) / Number(trust.ratingCount)) * 10) / 10 : 0,
            badges,
            gigHistory,
            gigReviews,
            recentPosts,
          },
        });
        return;
      }
      if (view === 'feed') {
        const page = Math.max(1, Number(req.query?.page || 1));
        const limit = Math.min(20, Math.max(5, Number(req.query?.limit || 12)));
        const posts = (await listAll('community_posts').catch(() => []))
          .filter((post) => post.status === 'published')
          .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
        const slice = posts.slice((page - 1) * limit, page * limit);
        res.status(200).json({
          page,
          pages: Math.max(1, Math.ceil(posts.length / limit)),
          posts: slice.map((post) => ({
            id: post.$id,
            userId: post.userId,
            displayName: post.displayName,
            title: post.title,
            body: post.body,
            flair: post.flair,
            tags: tags(post.tags),
            university: post.university,
            city: post.city,
            linkUrl: safeHttpUrl(post.linkUrl, 500),
            imageUrls: parseJson(post.imageUrls, []).map((url) => safeHttpUrl(url, 1000)).filter(Boolean),
            score: Number(post.score || 0),
            commentCount: Number(post.commentCount || 0),
            createdAt: post.createdAt,
          })),
        });
        return;
      }
      if (view === 'comments') {
        const postId = String(req.query?.postId || '');
        const comments = (await listAll('community_comments').catch(() => []))
          .filter((row) => row.postId === postId && row.status === 'published')
          .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
        res.status(200).json({ comments });
        return;
      }
      if (view === 'squads') {
        const { squads, members } = await squadMap();
        res.status(200).json({
          squads: squads.map((squad) => ({
            id: squad.$id,
            name: squad.name,
            description: squad.description,
            category: squad.category,
            university: squad.university,
            visibility: squad.visibility,
            memberCount: members.filter((row) => row.squadId === squad.$id && row.status === 'active').length,
            official: Boolean(squad.official),
            ownerId: squad.ownerId,
          })),
        });
        return;
      }
    }

    const user = await requireUser(req);
    if (!user.ok) {
      fail(res, user.status, user.error);
      return;
    }
    if (req.method === 'POST' && !rateLimit(`league:${user.userId}`, 30, 10 * 60 * 1000)) {
      fail(res, 429, 'Too many requests');
      return;
    }

    if (req.method === 'GET' && view === 'me') {
      const doc = await ensureMemberProfile(user.userId, { name: user.name });
      const account = await findOne('profiles', 'userId', user.userId).catch(() => null);
      const trust = await findOne('member_entitlements', 'userId', user.userId).catch(() => null);
      res.status(200).json({
        profile: doc ? {
          ...doc,
          email: account?.email || user.email || '',
          fullName: account?.fullName || user.name || '',
          verified: Boolean(doc.verified || trust?.verifiedStudent),
        } : null,
      });
      return;
    }
    if (req.method === 'GET' && view === 'collabs') {
      const rows = (await listAll('collab_requests').catch(() => []))
        .filter((row) => row.toUserId === user.userId || row.fromUserId === user.userId)
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
      const squads = await listAll('squads').catch(() => []);
      const inbox = [];
      for (const row of rows) {
        const otherId = row.fromUserId === user.userId ? row.toUserId : row.fromUserId;
        const item = {
          id: row.$id,
          fromUserId: row.fromUserId,
          toUserId: row.toUserId,
          fromName: row.fromName,
          toName: row.toName,
          type: row.type,
          squadId: row.squadId || '',
          squadName: squads.find((squad) => squad.$id === row.squadId)?.name || '',
          message: row.message,
          status: row.status,
          createdAt: row.createdAt,
          incoming: row.toUserId === user.userId,
        };
        if (row.status === 'accepted') item.contact = await contactCard(otherId);
        inbox.push(item);
      }
      res.status(200).json({
        inbox,
        unread: inbox.filter((row) => row.incoming && row.status === 'pending').length,
      });
      return;
    }
    if (req.method === 'GET' && view === 'messages') {
      const squadId = String(req.query?.squadId || '');
      const membership = (await listAll('squad_members').catch(() => [])).find((row) => row.squadId === squadId && row.userId === user.userId && row.status === 'active');
      if (!membership) {
        fail(res, 403, 'Join this squad to read messages');
        return;
      }
      const before = Number(req.query?.before || 0);
      const messages = (await listAll('squad_messages').catch(() => []))
        .filter((row) => row.squadId === squadId && !row.deleted && (!before || Number(row.createdAt) < before))
        .sort((a, b) => Number(a.createdAt) - Number(b.createdAt))
        .slice(-40);
      res.status(200).json({ messages });
      return;
    }

    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const body = req.body || {};
    const op = String(body.op || '');

    if (op === 'profile.save') {
      const existing = await findOne('member_profiles', 'userId', user.userId).catch(() => null);
      const privacy = {
        isPublicInLeague: body.privacy?.isPublicInLeague !== false,
        showEmail: Boolean(body.privacy?.showEmail),
        showAge: Boolean(body.privacy?.showAge),
        allowSearchIndex: body.privacy?.allowSearchIndex !== false,
      };
      const data = {
        userId: user.userId,
        displayName: clip(body.displayName || user.name, 80),
        headline: clip(body.headline, 140),
        university: clip(body.university, 120),
        department: clip(body.department, 80),
        academicYear: clip(body.academicYear, 40),
        city: clip(body.city, 40),
        bio: clip(body.bio, 800),
        interests: tags(body.interests).join(', '),
        skills: tags(body.skills).join(', '),
        openTo: tags(body.openTo).join(', '),
        socials: JSON.stringify(sanitizeSocials(body.socials)).slice(0, 1500),
        cvUrl: '',
        projects: JSON.stringify(Array.isArray(body.projects) ? body.projects.slice(0, 5).map((item) => ({
          title: clip(item.title, 80),
          description: clip(item.description, 240),
          url: safeHttpUrl(item.url, 500),
        })) : []).slice(0, 6000),
        privacy: JSON.stringify(privacy),
        nudgeOptOut: Boolean(body.nudgeOptOut),
        eventMailOptOut: Boolean(body.eventMailOptOut),
        updatedAt: Date.now(),
        createdAt: existing?.createdAt || Date.now(),
        verified: Boolean(existing?.verified),
        featured: Boolean(existing?.featured),
        lastRetentionMailAt: Number(existing?.lastRetentionMailAt || 0),
        nudgeCount: Number(existing?.nudgeCount || 0),
        allowSearchIndex: privacy.allowSearchIndex,
      };
      const wanted = slugify(body.slug || data.displayName) || slugify(user.userId) || user.userId;
      const taken = (await listAll('member_profiles').catch(() => [])).some((row) => row.userId !== user.userId && (row.slug === wanted || slugify(row.displayName) === wanted));
      data.slug = taken ? `${wanted}-${String(user.userId).slice(-4)}` : wanted;
      if (body.age) data.age = Math.min(80, Math.max(16, Number(body.age)));
      if (body.cvData) {
        const { saveCv } = await import('../lib/portal-data.js');
        data.cvUrl = await saveCv(body.cvData);
      } else if (safeHttpUrl(body.cvUrl, 1000)) {
        data.cvUrl = safeHttpUrl(body.cvUrl, 1000);
      } else {
        data.cvUrl = existing?.cvUrl || '';
      }
      data.profileCompleteness = completeness(data);
      await syncAccountName(user.userId, data.displayName);
      if (existing) {
        await aw(`/databases/${DB}/collections/member_profiles/documents/${existing.$id}`, { method: 'PATCH', body: { data } });
      } else {
        await aw(`/databases/${DB}/collections/member_profiles/documents`, {
          method: 'POST',
          body: { documentId: user.userId, data },
        });
      }
      res.status(200).json({ ok: true, profileCompleteness: data.profileCompleteness });
      return;
    }

    if (op === 'collab.create') {
      if (!rateLimit(`collab:${user.userId}`, 8, 60 * 60 * 1000)) {
        fail(res, 429, 'Too many proposals. Try again later.');
        return;
      }
      const toUserId = clip(body.toUserId, 64);
      if (!toUserId || toUserId === user.userId) {
        fail(res, 400, 'Choose another student');
        return;
      }
      const created = await aw(`/databases/${DB}/collections/collab_requests/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            fromUserId: user.userId,
            toUserId,
            fromName: clip(user.name, 80),
            toName: clip(body.toName, 80),
            type: clip(body.type || 'Project', 32),
            squadId: clip(body.squadId, 64),
            message: clip(body.message, 300),
            status: 'pending',
            createdAt: Date.now(),
          },
        },
      });
      await notify(await emailFor(toUserId), `${user.name || 'A student'} proposed a collaboration.`, '/league?tab=proposals');
      res.status(200).json({ ok: true, id: created.$id });
      return;
    }

    if (op === 'collab.decide') {
      const row = await aw(`/databases/${DB}/collections/collab_requests/documents/${body.id}`);
      if (row.toUserId !== user.userId) {
        fail(res, 403, 'Only the recipient can decide');
        return;
      }
      if (row.status !== 'pending') {
        fail(res, 400, 'This proposal is already closed');
        return;
      }
      const status = body.status === 'accepted' ? 'accepted' : 'declined';
      await aw(`/databases/${DB}/collections/collab_requests/documents/${row.$id}`, { method: 'PATCH', body: { data: { status } } });
      if (status === 'accepted' && row.squadId) {
        await joinSquad(row.fromUserId, row.fromName, row.squadId, 'active');
        await joinSquad(row.toUserId, row.toName || user.name, row.squadId, 'active');
      }
      const note = status === 'accepted'
        ? `${user.name || 'A student'} accepted your collab proposal!`
        : `${user.name || 'A student'} declined your collab proposal.`;
      await notify(await emailFor(row.fromUserId), note, '/league?tab=proposals');
      res.status(200).json({
        ok: true,
        status,
        contact: status === 'accepted' ? await contactCard(row.fromUserId) : null,
      });
      return;
    }

    if (op === 'collab.cancel') {
      const row = await aw(`/databases/${DB}/collections/collab_requests/documents/${body.id}`);
      if (row.fromUserId !== user.userId) {
        fail(res, 403, 'Only the sender can cancel');
        return;
      }
      if (row.status !== 'pending') {
        fail(res, 400, 'Only a pending proposal can be cancelled');
        return;
      }
      await aw(`/databases/${DB}/collections/collab_requests/documents/${row.$id}`, { method: 'PATCH', body: { data: { status: 'cancelled' } } });
      res.status(200).json({ ok: true, status: 'cancelled' });
      return;
    }

    if (op === 'squad.create') {
      const created = await aw(`/databases/${DB}/collections/squads/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            name: clip(body.name, 80),
            description: clip(body.description, 600),
            category: clip(body.category, 40),
            interests: tags(body.interests).join(', '),
            university: clip(body.university, 120),
            inviteUrl: safeHttpUrl(body.inviteUrl, 500),
            visibility: body.visibility === 'request' ? 'request' : 'open',
            ownerId: user.userId,
            memberCount: 1,
            official: false,
            createdAt: Date.now(),
          },
        },
      });
      await joinSquad(user.userId, user.name, created.$id, 'active', 'owner');
      res.status(200).json({ ok: true, id: created.$id });
      return;
    }

    if (op === 'squad.join') {
      const squad = await aw(`/databases/${DB}/collections/squads/documents/${body.squadId}`);
      const status = squad.visibility === 'request' ? 'pending' : 'active';
      await joinSquad(user.userId, user.name, squad.$id, status);
      res.status(200).json({ ok: true, status });
      return;
    }

    if (op === 'squad.leave') {
      const membership = (await listAll('squad_members')).find((row) => row.squadId === body.squadId && row.userId === user.userId);
      if (membership) await aw(`/databases/${DB}/collections/squad_members/documents/${membership.$id}`, { method: 'DELETE' });
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'squad.message') {
      if (!rateLimit(`squad:${user.userId}`, 40, 10 * 60 * 1000)) {
        fail(res, 429, 'Too many messages');
        return;
      }
      const membership = (await listAll('squad_members')).find((row) => row.squadId === body.squadId && row.userId === user.userId && row.status === 'active');
      if (!membership) {
        fail(res, 403, 'Join this squad to send a message');
        return;
      }
      const text = clip(body.body, 600);
      if (!text) {
        fail(res, 400, 'Write a short message');
        return;
      }
      const created = await aw(`/databases/${DB}/collections/squad_messages/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            squadId: body.squadId,
            userId: user.userId,
            displayName: clip(user.name, 80),
            body: text,
            createdAt: Date.now(),
            deleted: false,
          },
        },
      });
      res.status(200).json({ ok: true, message: created });
      return;
    }

    if (op === 'post.create') {
      if (!rateLimit(`feed:${user.userId}`, 8, 60 * 60 * 1000)) {
        fail(res, 429, 'Too many posts. Try again later.');
        return;
      }
      const { saveImage } = await import('../lib/portal-data.js');
      const images = [];
      for (const item of (Array.isArray(body.images) ? body.images : []).slice(0, 2)) {
        const raw = String(item || '');
        if (/^data:video\//i.test(raw) || /\.(mp4|webm|mov)(\?|$)/i.test(raw)) {
          fail(res, 400, 'Videos are not allowed—share a link or up to 2 images');
          return;
        }
        if (safeHttpUrl(raw, 1000)) images.push(safeHttpUrl(raw, 1000));
        else if (/^data:image\/(jpeg|png|webp);base64,/i.test(raw)) {
          const url = await saveImage(raw);
          if (url) images.push(url);
        }
      }
      const created = await aw(`/databases/${DB}/collections/community_posts/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            userId: user.userId,
            displayName: clip(user.name, 80),
            title: clip(body.title, 140),
            body: clip(body.body, 2000),
            flair: clip(body.flair || 'Campus Life & Thoughts', 40),
            tags: tags(body.tags).join(', '),
            university: clip(body.university, 120),
            city: clip(body.city, 40),
            linkUrl: safeHttpUrl(body.linkUrl, 500),
            imageUrls: JSON.stringify(images),
            score: 0,
            commentCount: 0,
            status: 'published',
            createdAt: Date.now(),
          },
        },
      });
      res.status(200).json({ ok: true, id: created.$id });
      return;
    }

    if (op === 'post.vote') {
      const existing = (await listAll('community_votes')).find((row) => row.postId === body.postId && row.userId === user.userId);
      const post = await aw(`/databases/${DB}/collections/community_posts/documents/${body.postId}`);
      if (existing) {
        await aw(`/databases/${DB}/collections/community_votes/documents/${existing.$id}`, { method: 'DELETE' });
        await aw(`/databases/${DB}/collections/community_posts/documents/${post.$id}`, { method: 'PATCH', body: { data: { score: Math.max(0, Number(post.score || 0) - 1) } } });
        res.status(200).json({ ok: true, voted: false });
        return;
      }
      await aw(`/databases/${DB}/collections/community_votes/documents`, {
        method: 'POST',
        body: { documentId: 'unique()', data: { postId: body.postId, userId: user.userId, createdAt: Date.now() } },
      });
      await aw(`/databases/${DB}/collections/community_posts/documents/${post.$id}`, { method: 'PATCH', body: { data: { score: Number(post.score || 0) + 1 } } });
      res.status(200).json({ ok: true, voted: true });
      return;
    }

    if (op === 'comment.create') {
      await aw(`/databases/${DB}/collections/community_comments/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            postId: clip(body.postId, 64),
            userId: user.userId,
            displayName: clip(user.name, 80),
            body: clip(body.body, 600),
            status: 'published',
            createdAt: Date.now(),
          },
        },
      });
      const post = await aw(`/databases/${DB}/collections/community_posts/documents/${body.postId}`);
      await aw(`/databases/${DB}/collections/community_posts/documents/${post.$id}`, {
        method: 'PATCH',
        body: { data: { commentCount: Number(post.commentCount || 0) + 1 } },
      });
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'report') {
      await aw(`/databases/${DB}/collections/content_reports/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            reporterId: user.userId,
            targetType: clip(body.targetType, 24),
            targetId: clip(body.targetId, 64),
            reason: clip(body.reason, 300),
            status: 'open',
            createdAt: Date.now(),
          },
        },
      });
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'match.local') {
      const members = await listAll('member_profiles').catch(() => []);
      const meDoc = members.find((row) => row.userId === user.userId);
      const me = publicMember(meDoc) || { skills: [], interests: [], openTo: [], university: '' };
      const ranked = members
        .filter((row) => row.userId !== user.userId)
        .map((row) => publicMember(row))
        .filter(Boolean)
        .map((person) => ({ ...person, score: scoreMatch(me, person) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      res.status(200).json({ matches: ranked, fallback: true });
      return;
    }

    fail(res, 400, 'Unknown action');
  } catch (error) {
    console.error('league', error.detail || error.message);
    fail(res, 500, 'League request failed');
  }
}

async function contactCard(userId) {
  const profile = await findOne('member_profiles', 'userId', userId).catch(() => null);
  const privacy = parseJson(profile?.privacy, { showEmail: false });
  const account = await findOne('profiles', 'userId', userId).catch(() => null);
  return {
    userId,
    displayName: profile?.displayName || account?.fullName || 'Student',
    socials: sanitizeSocials(parseJson(profile?.socials, {})),
    email: privacy.showEmail ? account?.email || '' : '',
  };
}

async function joinSquad(userId, displayName, squadId, status, role = 'member') {
  const existing = (await listAll('squad_members')).find((row) => row.squadId === squadId && row.userId === userId);
  if (existing) {
    await aw(`/databases/${DB}/collections/squad_members/documents/${existing.$id}`, { method: 'PATCH', body: { data: { status } } });
    return;
  }
  await aw(`/databases/${DB}/collections/squad_members/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: { squadId, userId, displayName: clip(displayName, 80), role, status, createdAt: Date.now() },
    },
  });
}
